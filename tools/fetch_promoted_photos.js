// Downloads photos for the 424 API-Football players of the 14 promoted clubs.   (Node 18+, run on your computer, no API key needed)
//   node tools/fetch_promoted_photos.js
// Player ids come from db/seed/promoted_squads.sql (tm_id = -<API-Football player id>).
// Files are saved as players/-<id>.png, which is the name the page already looks for (players/<tm_id>.png).
// Photos that are already downloaded are skipped, so you can stop and re-run. A summary goes to players/_promoted_report.txt.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const sql = fs.readFileSync(path.join(root, "db/seed/promoted_squads.sql"), "utf8");
const ids = [...sql.matchAll(/^\(-(\d+),/gm)].map(m => m[1]);
const dir = path.join(root, "players");
fs.mkdirSync(dir, { recursive: true });
(async () => {
  let ok = 0, skipped = 0, missing = [];
  for (const id of ids) {
    const file = path.join(dir, "-" + id + ".png");
    if (fs.existsSync(file) && fs.statSync(file).size > 500) { skipped++; continue; }
    try {
      const r = await fetch("https://media.api-sports.io/football/players/" + id + ".png");
      const buf = Buffer.from(await r.arrayBuffer());
      if (!r.ok || buf.length < 500) { missing.push(id); continue; }
      fs.writeFileSync(file, buf); ok++;
    } catch (e) { missing.push(id); }
    await new Promise(res => setTimeout(res, 150));
  }
  const line = `players in seed: ${ids.length} | downloaded now: ${ok} | already had: ${skipped} | no photo: ${missing.length}`;
  fs.writeFileSync(path.join(dir, "_promoted_report.txt"), line + "\nno photo ids: " + missing.join(", ") + "\n");
  console.log(line);
})();
