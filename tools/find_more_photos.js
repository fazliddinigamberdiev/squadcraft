// Finds photos for players that still have none, by searching API-Football player profiles by surname.   (Node 18+, run on your computer)
//   export APIFOOTBALL_KEY=your_new_key          (environment only, never in a file or in chat)
//   node tools/find_more_photos.js [requests_today]      default 90 (free plan allows 100 requests per day, 10 per minute)
// Most valuable players (market value) go first. Each search costs 1 request; downloading a photo costs none.
// A photo is saved only when exactly ONE search result fits our player (same first-name letter, age within 1 year, nationality when known).
// Doubtful matches are skipped, so a player without a photo shows initials and never someone else's face.
// Progress is stored in players/_search_state.json: run it again each day and it continues where it stopped.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), dir = path.join(root, "players");
const KEY = process.env.APIFOOTBALL_KEY;
if (!KEY) { console.error("Set your key first:  export APIFOOTBALL_KEY=your_new_key"); process.exit(1); }
const BUDGET = parseInt(process.argv[2] || "90", 10);
const cfg = fs.readFileSync(path.join(root, "config.js"), "utf8");
const URL_ = cfg.match(/url:\s*"([^"]+)"/)[1], ANON = cfg.match(/anonKey:\s*"([^"]+)"/)[1];
const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ø/g, "o").replace(/ł/g, "l").replace(/đ/g, "d").replace(/ß/g, "ss").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const statePath = path.join(dir, "_search_state.json");
const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, "utf8")) : {};
const hasPhoto = id => fs.existsSync(path.join(dir, id + ".png"));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function allPlayers() {
  const out = []; let from = 0;
  for (;;) {
    const r = await fetch(`${URL_}/rest/v1/players?select=tm_id,name,age,nationality,market_value_m&source_id=eq.1&order=market_value_m.desc&offset=${from}&limit=1000`, { headers: { apikey: ANON, Authorization: "Bearer " + ANON } });
    const rows = await r.json(); out.push(...rows); if (rows.length < 1000) break; from += 1000;
  }
  return out;
}
function fits(d, c) {
  const dn = norm(d.name).split(" "), cn = norm((c.firstname || "") + " " + (c.lastname || c.name)).split(" ");
  if (!dn[0] || !cn[0] || dn[0][0] !== cn[0][0]) return false;                               // first letter of the first name
  if (c.age != null && d.age != null && Math.abs(c.age - d.age) > 1) return false;
  const last = norm(d.name).split(" ").pop();
  if (!cn.includes(last) && !norm(c.name).split(" ").includes(last)) return false;
  if (c.nationality && d.nationality && d.nationality !== "Unknown" && norm(c.nationality) !== norm(d.nationality)) return false;
  return true;
}
(async () => {
  const players = await allPlayers();
  const todo = players.filter(p => !hasPhoto(p.tm_id) && !state[p.tm_id]);
  console.log(`players ${players.length}, without photo ${players.filter(p => !hasPhoto(p.tm_id)).length}, not tried yet ${todo.length}, budget ${BUDGET}`);
  let used = 0, hit = 0, miss = 0, ambig = 0;
  for (const d of todo) {
    if (used >= BUDGET) break;
    const q = norm(d.name).split(" ").pop();
    if (q.length < 3) { state[d.tm_id] = "short"; continue; }
    const r = await fetch("https://v3.football.api-sports.io/players/profiles?search=" + encodeURIComponent(q), { headers: { "x-apisports-key": KEY } }); used++;
    const j = await r.json();
    if (j.errors && Object.keys(j.errors).length && JSON.stringify(j.errors).match(/rate|limit|request/i)) { console.log("API limit reached:", JSON.stringify(j.errors)); used--; break; }
    const c = (j.response || []).map(x => x.player).filter(p => p && fits(d, p));
    if (c.length === 1 && c[0].photo) {
      const img = await fetch(c[0].photo); const buf = Buffer.from(await img.arrayBuffer());
      if (img.ok && buf.length > 500) { fs.writeFileSync(path.join(dir, d.tm_id + ".png"), buf); state[d.tm_id] = "hit"; hit++; } else { state[d.tm_id] = "nofile"; miss++; }
    } else if (c.length > 1) { state[d.tm_id] = "ambiguous"; ambig++; } else { state[d.tm_id] = "none"; miss++; }
    fs.writeFileSync(statePath, JSON.stringify(state));
    await sleep(6500);                                                                        // stay under 10 requests per minute
  }
  fs.writeFileSync(statePath, JSON.stringify(state));
  const have = fs.readdirSync(dir).filter(f => f.endsWith(".png")).length;
  console.log(`requests used ${used} | new photos ${hit} | no match ${miss} | ambiguous ${ambig}`);
  console.log(`photos now: ${have} files for ${players.length + 424} players = ${(100 * have / (players.length + 424)).toFixed(1)}%  (goal 80%)`);
})();
