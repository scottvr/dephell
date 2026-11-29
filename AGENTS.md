# Dependency Hell — contributor and agent guide

Read `README.md` for how to run it and `docs/design.md` for the rules. What players have reported,
and what came of it, is in `docs/playtest-notes.md`. Planned work on
avatars and classes is in `docs/avatars-and-classes.md`. `docs/vision.md` is the
original treatment and still the north star for tone. Everything under `docs/archived/` describes
an earlier prototype and is not current.

## Constraints

- Zero-build. `index.html` must work when opened from disk: plain script tags, a shared
  `window.DH` namespace, no modules, no dependencies.
- `js/sim.js`, `js/graph.js`, `js/content.js`, `js/reports.js` and `js/bot.js` must stay free of
  DOM access so the node tools can load them. `content-lint` also loads `js/sprites.js` for its
  colors, so that file may use the DOM only inside functions, never as it loads.
- The target machine is an old Intel laptop. The arena is a 320x192 canvas scaled by CSS; keep
  per-frame work to `fillRect`/`drawImage`, and keep CSS effects static (no filters, no
  per-frame DOM writes — `UI.sync` only touches the DOM when something changed).
- The DOM stage is laid out at 2560x1440 and scaled down by `fit()`: every CSS size is double what
  it looks like, and no text is under 20 CSS px. That keeps a browser minimum-font-size setting
  (common in Safari) from enlarging already-scaled text and clipping it. Text that explains a rule
  never goes in a fixed-height box with `overflow: hidden`.

## Design rules

- A package must change what the player can do, and its cost must live in the graph: tree size,
  risky nodes, shared nodes, version conflicts, debt. No pure stat sticks.
- Anything that hurts the player has to be traceable: it goes through `log()` with a typed entry,
  and the reports are built only from those entries and run state.
- Absurd is fine. Arbitrary is not.

## Verify a change

```
node tools/bot-run.js 40     # no "stuck" runs; win rate in a sane band
node tools/bot-run.js 8 --cheats   # all clocked out, no deaths, none stuck (docs/design.md, "Cheats")
node tools/selftest.js       # all PASS
node tools/fingerprint.js     # IDENTICAL, unless you meant to change rules or report text (then --update)
node tools/shots.js          # look at shots/*.png
node tools/shots.js --minfont=16   # same screens with a browser minimum font size: nothing clipped
node tools/content-lint.js    # 0 errors, when content changed (--stats for coverage)
```

There is no unit-test framework; these are the gate. Bot runs are deterministic per seed, so
keep gameplay randomness on `run.rng` (registry, pager) or `run.crng` (combat), never `Math.random`.
New content follows `docs/content-model.md` and `docs/content-pipeline.md`.

## Git

Commit freely. Push only when the owner asks; `main` is served by GitHub Pages, so a push to it is a public deploy.
