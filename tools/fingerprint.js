#!/usr/bin/env node
// Did a change alter how the game plays? Hashes whole bot runs (result, stats, every log line and
// the report) and compares them with the saved baseline in tools/fingerprint.json.
//   node tools/fingerprint.js            compare; exits 1 if anything differs
//   node tools/fingerprint.js --update   save a new baseline, only after an intended rules or text change
// Rows: each project played normally, hubs first with extra packages bought, and with both optional modes on.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
globalThis.window = globalThis;
for (const f of ['rng', 'content', 'graph', 'sim', 'reports', 'bot']) require(path.join(__dirname, '..', 'js', f + '.js'));
const DH = globalThis.DH;
const file = path.join(__dirname, 'fingerprint.json');

const PLAYS = {
  normal: { n: 8, policy: {} },
  hubs: { n: 8, policy: { hubs: true, force2: true } },
  modes: { n: 2, policy: { cheats: { iddqd: true, idkfa: true } } },
};
const now = {};
for (const project of Object.keys(DH.content.PROJECTS)) {
  for (const [play, { n, policy }] of Object.entries(PLAYS)) {
    const h = crypto.createHash('sha1');
    const ends = {};
    for (let i = 0; i < n; i++) {
      const game = DH.Bot.play(1000 + i * 7919, Object.assign({ project }, policy));
      const r = game.run;
      ends[r.phase] = (ends[r.phase] || 0) + 1;
      h.update(JSON.stringify([r.phase, r.tick, r.ticksLeft, r.time.toFixed(4), r.stability, r.debt, r.commits, r.stats,
        r.log.map((e) => [e.kind, e.text, e.left, e.time])]) + DH.Reports.text(game));
    }
    now[project + ' ' + play] = h.digest('hex').slice(0, 16) + ' ' + Object.keys(ends).sort().map((k) => k + ':' + ends[k]).join(' ');
  }
}

if (process.argv.includes('--update')) {
  fs.writeFileSync(file, JSON.stringify(now, null, 2) + '\n');
  console.log(`saved ${Object.keys(now).length} rows to tools/fingerprint.json`);
  process.exit(0);
}
if (!fs.existsSync(file)) { console.error('no baseline yet: run with --update on a known-good version'); process.exit(1); }
const base = JSON.parse(fs.readFileSync(file, 'utf8'));
let bad = 0;
for (const k of new Set([...Object.keys(base), ...Object.keys(now)])) {
  if (base[k] === now[k]) continue;
  bad++;
  console.log(`DIFFERS ${k}\n  baseline ${base[k] || '(new row)'}\n  now      ${now[k] || '(row is gone)'}`);
}
console.log(bad ? `${bad} of ${Object.keys(now).length} rows differ. If that was intended, rerun with --update and say why in the commit.` : `IDENTICAL (${Object.keys(now).length} rows)`);
process.exit(bad ? 1 : 0);
