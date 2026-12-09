// Replaces the made-up squads of the 14 newly promoted clubs with their real API-Football squads (Node 18+, run on your computer)
//   export APIFOOTBALL_KEY=your_key_here          (the key is read from the environment only, never put it in a file or in chat)
//   node tools/plan_promoted.js LL-MAL            -> test with ONE club first (writes promoted_LL-MAL.sql)
//   node tools/plan_promoted.js                   -> all 14 clubs (writes promoted.sql and promoted_report.txt)
// Cost: up to 5 requests (team lists, skipped if teams_by_country.json exists) + 1 per club (14). Free plan = ~100 per day.
// squads.json (from fetch_squads.js) is reused when it already holds the club, so those clubs cost no request.
// What is REAL: player names, ages, positions (4 groups from the API). What is ESTIMATED (the API does not give it):
//   the exact position (CB/FB, DM/CM/AM, W/ST), nationality, contract, market value, wage, rating, potential, style attributes.
//   Estimates use the same formulas as db/seed/simulated_squads.sql and are repeatable (seeded by the player id).
// Nothing is changed in the database until you run the .sql file. The .sql file runs in one transaction.
const fs = require("fs"), path = require("path");
const SRC_ID = 5; // data_sources row added by the .sql file
const MULT = { PL: 1.0, SA: 0.55, LL: 0.55, BL: 0.55, L1: 0.4 }; // fallback only; the real value is read from leagues.value_multiplier
const sleep = ms => new Promise(r => setTimeout(r, ms));
const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const STOP = new Set(["fc", "cf", "afc", "ac", "as", "sc", "ssc", "us", "sv", "vfb", "vfl", "tsg", "club", "calcio", "de", "la", "el", "1", "05", "07", "04", "1899", "1907", "1913", "09"]);
const words = t => norm(t).split(" ").filter(w => w && !STOP.has(w));
const BAD = /(\bw|\bu\d{2}|\bii|\biii|\bb|\bwomen|\breserves?|\bamateur)$/;
const ALT = { "PL-COV": "Coventry", "PL-IPS": "Ipswich" };
const GROUPS = { Goalkeeper: ["GK"], Defender: ["CB", "CB", "FB", "FB"], Midfielder: ["CM", "DM", "AM", "CM", "AM", "DM", "CM"], Attacker: ["W", "ST", "W", "ST", "W", "ST", "W"] };
const SUBPOS = { GK: "Goalkeeper", CB: "Centre-Back", FB: "Full-Back", DM: "Defensive Midfield", CM: "Central Midfield", AM: "Attacking Midfield", W: "Winger", ST: "Centre-Forward" };
const BIAS = { GK: [-15, 0, -10, 10], CB: [0, -5, -5, 12], FB: [5, 0, 10, 0], DM: [5, 5, -5, 8], CM: [5, 10, 0, 0], AM: [0, 12, 5, -8], W: [3, 0, 14, -8], ST: [2, -3, 6, 8] }; // press, passing, pace, physical
const SBIAS = { "High-Press": [8, 0, 4, 0], "Possession": [0, 9, 0, 0], "Counter-Attack": [0, 0, 8, 3], "Low-Block": [-3, 0, 0, 8] };
const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// One API player -> one players row (estimates). `sub` = chosen exact position, `club` = {id, strength, style, mult}
function estimate(p, sub, club, depthIdx, groupN) {
  const R = rng(p.id * 2654435761), ri = n => Math.floor(R() * n);
  const age = p.age, b = BIAS[sub], sb = SBIAS[club.style] || [0, 0, 0, 0];
  const lvl = club.strength - (depthIdx >= Math.ceil(groupN / 2) ? 5 : 0);
  const rating = clamp(Math.round(lvl + (ri(11) - 5) - (age < 21 ? ri(6) + 2 : 0) - (age > 32 ? ri(5) : 0)), 52, 92);
  const pot = age <= 23 ? Math.max(rating, Math.min(94, rating + ri(11) + 4)) : age <= 27 ? rating + ri(4) : rating;
  const attr = (i, aging) => clamp(ri(45) + 40 + b[i] + sb[i] - (aging && age > 30 ? ri(11) + 5 : 0), 25, 96);
  const contract = 2027 + ri(5);
  const wage = Math.round(Math.exp((rating - 60) / 8.5) * 5 * club.mult);
  const agef = age <= 21 ? 1.25 + (pot - rating) / 18 : age <= 26 ? 1.2 : age <= 29 ? 1.0 : age <= 31 ? 0.65 : 0.35;
  const cf = contract - 2026 <= 0 ? 0.55 : contract - 2026 === 1 ? 0.8 : 1;
  const val = Math.max(0.3, Math.round(Math.exp((rating - 60) / 6.2) * 0.65 * agef * cf * club.mult * 10) / 10);
  return { tm_id: -p.id, name: p.name, pos: sub, sub: SUBPOS[sub], age, nat: "Unknown", contract, val, rating, pot,
           press: attr(0, true), pass: attr(1, false), pace: attr(2, true), phys: attr(3, false), wage };
}

// squad = API players [{id,name,age,number,position}], returns {rows, skipped, counts}
function planClub(club, squad) {
  const rows = [], skipped = [], seen = new Set(), byGroup = {}, kept = [];
  for (const p of squad) {
    if (!GROUPS[p.position]) { skipped.push(`${p.name}: unknown position "${p.position}"`); continue; }
    if (p.age == null || p.age < 15 || p.age > 50) { skipped.push(`${p.name}: no usable age`); continue; }
    if (!p.id || seen.has(p.id)) { skipped.push(`${p.name}: missing or duplicate id`); continue; }
    seen.add(p.id); kept.push(p);
  }
  // the API sometimes lists one player twice ("J. Fernandez" and "Juan Fernandez"): same surname and age and same first initial -> keep the longer name
  const key = p => { const t = norm(p.name).split(" "); return t[t.length - 1] + "|" + p.age + "|" + t[0][0]; };
  const best = {}; kept.forEach(p => { const k = key(p); if (!best[k] || p.name.length > best[k].name.length) best[k] = p; });
  for (const p of kept) { if (best[key(p)] !== p) { skipped.push(`${p.name}: duplicate of ${best[key(p)].name}`); continue; } (byGroup[p.position] = byGroup[p.position] || []).push(p); }
  for (const [g, list] of Object.entries(byGroup)) {
    list.sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.id - b.id);
    list.forEach((p, i) => rows.push(estimate(p, GROUPS[g][i % GROUPS[g].length], club, i, list.length)));
  }
  const counts = {}; rows.forEach(r => counts[r.pos] = (counts[r.pos] || 0) + 1);
  return { rows, skipped, counts };
}

function sqlFor(club, plan) {
  const out = [`-- ${club.id} ${club.name}: ${plan.rows.length} real players (estimated ratings)`];
  out.push(`delete from players where club_id = ${q(club.id)} and source_id = 4;`);
  out.push("insert into players (tm_id,name,pos,sub_position,age,nationality,contract_until,market_value_m,est_rating,est_potential,press,passing,pace,physical,est_wage_k,tm_slug,club_id,source_id) values");
  out.push(plan.rows.map(r => `(${r.tm_id},${q(r.name)},${q(r.pos)},${q(r.sub)},${r.age},${q(r.nat)},${r.contract},${r.val},${r.rating},${r.pot},${r.press},${r.pass},${r.pace},${r.phys},${r.wage},'',${q(club.id)},${SRC_ID})`).join(",\n") + ";");
  out.push(`update clubs set has_real_squad = true where id = ${q(club.id)};`);
  return out.join("\n");
}
module.exports = { planClub, sqlFor, estimate, SRC_ID };
if (require.main !== module) return;

(async () => {
  const KEY = process.env.APIFOOTBALL_KEY;
  if (!KEY) { console.error("Set your key first:  export APIFOOTBALL_KEY=your_key_here"); process.exit(1); }
  const only = process.argv[2];
  const cfg = new Function("window", fs.readFileSync(path.join(__dirname, "..", "config.js"), "utf8") + ";return window.SC_CONFIG;")({});
  const get = async qs => { const r = await fetch(cfg.url + "/rest/v1/" + qs, { headers: { apikey: cfg.anonKey, Authorization: "Bearer " + cfg.anonKey } }); if (!r.ok) throw new Error("Database read failed: " + r.status); return r.json(); };
  const lg = Object.fromEntries((await get("leagues?select=code,value_multiplier")).map(l => [l.code, Number(l.value_multiplier)]));
  let clubs = (await get("v_club_profile?select=id,name,country,lg,style,strength,is_real&is_real=eq.false&order=id")).map(c => ({ ...c, mult: lg[c.lg] ?? MULT[c.lg] ?? 0.5 }));
  if (only) clubs = clubs.filter(c => c.id === only);
  if (!clubs.length) { console.error(only ? "No such promoted club: " + only : "No simulated clubs found (already done?)"); process.exit(1); }
  const load = f => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {};
  const save = (f, d) => fs.writeFileSync(f, JSON.stringify(d, null, 1));
  const teams = load("teams_by_country.json"), squads = load("squads.json");
  let used = 0;
  async function api(p) {
    for (let i = 0; i < 6; i++) {
      const r = await fetch("https://v3.football.api-sports.io" + p, { headers: { "x-apisports-key": KEY } }); used++;
      if (r.status === 429) { console.log("  rate limited, waiting 30s"); await sleep(30000); continue; }
      const j = await r.json();
      if (j.errors && !Array.isArray(j.errors) && Object.keys(j.errors).length) { const m = JSON.stringify(j.errors); if (/rateLimit/i.test(m)) { await sleep(30000); continue; } throw new Error(m); }
      return j;
    }
    throw new Error("rate limited");
  }
  const sql = ["-- Real squads for the newly promoted clubs (replaces made-up players). Estimated: rating, potential, style attributes, value, wage, contract, exact position, nationality.",
    "begin;", `insert into data_sources (id, name, url, as_of, notes) values (${SRC_ID}, 'API-Football squads (newly promoted clubs)', 'https://www.api-football.com', current_date, 'Real player names, ages and position groups from API-Football squads. Exact position, nationality, contract, value, wage, rating, potential and style attributes are SquadCraft estimates.') on conflict (id) do nothing;`];
  const rep = [], review = [];
  try {
    for (const c of clubs) {
      let sq = squads[c.id] && squads[c.id].players, tname = squads[c.id] && squads[c.id].team;
      if (!sq) {
        if (!teams[c.country]) { const j = await api("/teams?country=" + encodeURIComponent(c.country)); teams[c.country] = (j.response || []).map(x => ({ id: x.team.id, name: x.team.name, national: x.team.national })); save("teams_by_country.json", teams); await sleep(7000); }
        const want = words(c.name), alt = norm(ALT[c.id] || "");
        const cand = teams[c.country].filter(t => !t.national && !BAD.test(norm(t.name)))
          .map(t => ({ t, s: words(t.name).filter(w => want.includes(w) || (alt && words(alt).includes(w))).length * 2 - Math.abs(words(t.name).length - want.length) + (norm(t.name) === norm(c.name) || norm(t.name) === alt ? 5 : 0) }))
          .sort((a, b) => b.s - a.s);
        if (!cand.length || cand[0].s <= 0) { console.log("MISS ", c.id, c.name); rep.push(`${c.id}: no API team found, left simulated`); continue; }
        const t = cand[0].t; tname = t.name;
        const j = await api("/players/squads?team=" + t.id);
        sq = ((j.response && j.response[0] && j.response[0].players) || []).map(p => ({ id: p.id, name: p.name, age: p.age, number: p.number, position: p.position }));
        squads[c.id] = { team: t.name, teamId: t.id, players: sq }; save("squads.json", squads); await sleep(7000);
      }
      const plan = planClub(c, sq);
      const need = { GK: 3, CB: 4, FB: 4, DM: 2, CM: 3, AM: 2, W: 4, ST: 3 };
      const thin = Object.keys(need).filter(k => (plan.counts[k] || 0) < need[k]).map(k => `${k} ${plan.counts[k] || 0}/${need[k]}`);
      if (plan.rows.length < 18) { review.push(`${c.id} ${c.name} (API: ${tname}): only ${plan.rows.length} usable players, NOT written, check by hand`); continue; }
      sql.push(sqlFor(c, plan));
      rep.push(`${c.id} ${c.name} <- API "${tname || "squads.json (cached)"}": ${plan.rows.length} players` + (plan.skipped.length ? `, skipped ${plan.skipped.length} (${plan.skipped.join("; ")})` : "") + (thin.length ? `, below target depth: ${thin.join(", ")}` : ""));
      console.log(rep[rep.length - 1]);
    }
  } finally { console.log(`API requests used this run: ${used}`); }
  sql.push("commit;");
  const tag = only ? "_" + only : "";
  fs.writeFileSync(`promoted${tag}.sql`, sql.join("\n") + "\n");
  fs.writeFileSync(`promoted_report${tag}.txt`, rep.join("\n") + "\n\nHeld back:\n" + (review.join("\n") || "none") + "\n");
  console.log(`Wrote promoted${tag}.sql and promoted_report${tag}.txt. Check the report, then send me both. Nothing has been changed in the database yet.`);
})();
