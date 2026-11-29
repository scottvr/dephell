# Avatars and player classes (planned)

Started 2026-11-29. Stages 0 to 2 are built, except that Mary has not tried them yet. Tick tasks off as they land, and move finished rules
into `docs/design.md`, which describes only what exists.

The goal is for players to choose who they are. At first that is only how they look, which some
players will enjoy for its own sake. Later, a class can change how a run plays. Each stage is worth
shipping alone, and we can stop after any of them.

The owner's reference point is the original arcade *Gauntlet*. The idea to borrow is that each
choice is recognizable at a glance and makes the same room play differently. The characters, names
and art are our own, from the sources below, not Gauntlet's. Likewise, no real mascots or logos
(Tux, Octocat, Reddit's Snoo, the BSD daemon).

## Where this came from

| Source | What it says |
| --- | --- |
| `docs/vision.md`, Player Role | An engineer, a tiny process, a cursor, a daemon or a terminal prompt. Names: On-Call Engineer, Maintainer, Resolver, Last SRE, Build Shepherd, Release Goblin, PID 1, UID 0. "Simple and readable in combat." |
| `docs/vision.md`, Long-Term Expansion Ideas | Classes: SRE, Staff Engineer, Security Goblin, Release Manager, Ancient Unix Wizard, Frontend Alchemist. |
| `docs/archived/MVP_Product_Plan.md` | "One playable character: The Resolver." Multiple classes and meta-progression: deferred. |
| `docs/archived/` (open questions, sprint plan, art brief) | Never finished: choosing the player's name, a first player sprite and animation. The art brief also says to back color with shape. |
| `docs/content-model.md` (planned sections) | Named synergies and dependency tags. Stage 4 depends on synergies. |

Selectable or customizable avatars were not written down anywhere before this document.

## Rules for every stage

1. **Looks never change the rules.** `js/sim.js` never knows which look is chosen. The hitbox stays
   `r: 5`, and every body stays 12x13 with two walk frames. Headgear may extend above that without
   moving the body or hitbox.
2. **Players can always find themselves.** Enemy bullets and the hurt flash are red or orange, and
   drones and orbitals are cyan. Green, amber, red and magenta also show node states. So: a short
   list of tested colors, not a color picker. Avatars must also differ by shape, not just color.
3. **The default is today's game.** With the default look and class, bot runs must match the
   fingerprint (task 0.1), and the default must look the same as now.
4. **Choices are saved as new keys in `dephell.meta`**; existing keys never change meaning. Unknown
   values fall back to the default. Test pages already write only to memory.
5. **Keep it cheap.** Build each look once into a cached canvas, including headgear and the hurt
   flash, so drawing the player is still one `drawImage`. ASCII art only, with no image files.
6. **Every body leaves room for a class badge.** On every body and frame, pixels (6,7) to (8,9)
   are solid chest, with nothing else drawn there. Stage 3 puts the class badge in that spot, on
   any look and color. It shows the class but is too small to sway anyone's choice of one. The HUD
   and report show a larger version. Until then the spot stays plain.
   It is 3x3 because at 2x2 the sample badges could be told apart only by color.
7. **Usable by everyone.** Keyboard and mouse both work, nothing requires Esc, text is at least
   20 CSS px, and new screens get a `--minfont=16` shot.

### Why a class is not a set of multipliers

A stat profile ("+20% damage, -10% speed") is the obvious design, but it does not fit this game:

- `AGENTS.md` rules out pure stat sticks, and a hit-weight bonus alone fails the felt test in
  `docs/content-model.md`.
- Boss health is sized to your own gun: damage, shots, crits, fire rate and echo shots
  (`const dps` in `js/sim.js`). Above a minimum, a gun-damage multiplier mostly cancels out.

So a class is **one rule for the whole run, visible in fights, with a cost in the graph**. It can
still change how items behave, by changing how a *kind* of power works (stage 4). Projects already
decide what you start with, so a class should not be just a starting kit.

## Stage 0: groundwork (small)

- [x] **0.1** Add `tools/fingerprint.js`: hash bot logs, stats and reports across all projects, with
      a saved baseline and a way to update it on purpose. List it in `AGENTS.md`.
- [x] **0.2** Add `AVATARS` (id, name, one-line description) to `js/content.js`. Art stays in
      `js/sprites.js`. The first entry is today's sprite, named **The Resolver**.
- [x] **0.3** Give `js/sprites.js` one function that returns a look's frame, normal or hurt. Use it
      in `drawPlayer`.
- [x] **0.4** Self-test: every avatar has two 12x13 frames, every art character is in the palette,
      and the badge spot is solid chest.

**Done when** the fingerprint is identical and the game looks the same.

## Stage 1: choose an avatar (medium)

- [x] **1.1** (approved by the owner; Mary's feedback may still change some) Draw five more bodies, with clearly different
      outlines. Leave room for the badge (rule 6). No hats, which would clash with stage 2's
      headgear. The gun is drawn separately, so leave room for it. They are:
      - **PID 1**: a chip with pins and a "1" on its screen
      - **The Cursor**: a block whose underline blinks when idle
      - **Security Goblin**: big ears out to the sides (upright ones looked like Breaking Change's horns)
      - **Ancient Unix Wizard**: bald, with frizzy side hair, a long beard and suspenders. No robe,
        staff or horned shapes
      - **Build Shepherd**: a cloak and a crook
- [x] **1.2** Title-screen picker in the empty space at the top right: a large preview, name and
      description, with all six as thumbnails so every choice is visible. Up/Down or W/S changes it (all free there; A/D, Left/Right, digits, Enter, Space,
      K, M and N are taken). Clicking the preview also changes it. A click elsewhere on the title
      can start a run, so the picker needs its own exception.
- [x] **1.3** Save the choice as `look` and use it in the next run. Show the avatar on the report.
- [x] **1.4** Add an avatar section to the manual (chapter 2), generated from `AVATARS`. The cover keeps The Resolver.
- [x] **1.5** Add a `lineup` shot: every avatar, normal and hurt, beside every enemy, a bullet, a
      drone and an orbital. Add `--look=ID` to `tools/shots.js`. The `avatars` shot is a zoomed-in
      sheet for reviewing art, and `?look=ID` previews one in the game.
- [x] **1.6** Self-tests: keyboard and mouse both work, clicking the picker does not start a run, the
      choice survives a reload, unknown ids fall back, and records and other settings are unchanged.

**Done when** everyone in `lineup` can be told apart at normal size, the fingerprint is identical,
and Mary can change her avatar without being told how.

## Stage 2: make it yours (medium)

- [x] **2.1** Colors: six, each checked with every body (the `colors` shot). `tools/content-lint.js`
      measures each one against bullets, the real enemy art, puddles, the floor and the face, also
      under simulated color blindness. None may be easier to mistake for a bullet than cyan is. Recolor with the palette
      swap `SP.get` already supports, so art must use the body-color letters (`c`, `C`) consistently.
- [x] **2.2** Headgear as a separate layer, with a head position set for each body. Start with none,
      a headset, a hard hat, a party hat, a propeller cap and a traffic
      cone (lime: an orange one could be mistaken for a bullet).
- [x] **2.3** Wardrobe screen, opened from the picker: body, color, headgear, Randomize and Reset.
      Save each choice under its own key (`look`, `tint`, `hat`), so `look` never changes meaning.
- [x] **2.4** Optional bright outline, in case players lose sight of themselves in busy rooms.
- [x] **2.5** Extend the stage 1 tests and shots. Check every combination automatically for a missing
      head position or cut-off art, and review a sample by eye.

**Done when** every combination is readable and nothing is cut off, including in the hurt flash.

## Stage 3: one prototype class, then decide (large)

- [ ] **3.1** Add `CLASSES` to `js/content.js` and pass the class through `S.newGame`'s options, as
      the optional modes do. The default, **The Resolver**, has no special rule.
- [ ] **3.2** Build **Security Goblin** (below): a `run.cls` rule, its log entries, and bot support
      through `--class=ID`.
- [ ] **3.3** Choose a class on the title screen, with its power and cost in plain words. Show it in
      the HUD, report and manual, and draw its badge on the player (rule 6), including during the
      hurt flash. Badges must differ by shape, not just color. Every effect of its cost gets a typed log entry, so reports can
      explain it.
- [ ] **3.4** Apply decision B to records, adding new keys only.
- [ ] **3.5** Add class checks to `tools/content-lint.js`: required fields, text lengths, and both a
      power and a cost.
- [ ] **3.6** Balance: at least 100 bot runs per project against The Resolver on the same seeds. No
      stuck runs. Start from the content pipeline's limit of 10 points in win rate, but remember
      that it was set for packages and that the bot aims perfectly.
- [ ] **3.7** Felt check: the same fight with and without the class must look clearly different.
- [ ] **3.8** Playtest, then **decide whether to continue**. Can the player explain the power and
      its cost? Did it change what they installed or vetted? Do they want to play it again?

**Done when** 3.1 to 3.7 pass and the decision is recorded here. If it is no, stages 1 and 2 stand
on their own.

### Class sketches

Only Security Goblin has been checked against the current content. Treat the rest as ideas to test.

| Class | Power (seen in the fight) | Cost (in the graph) | Already exists | Open question |
| --- | --- | --- | --- | --- |
| **The Resolver** | None: today's game | None | Everything | None |
| **Security Goblin** | Each vetted node of risk 2+ adds an orbital, up to 3 | Every install brings one extra risk 2+ dependency, unvetted | `orbitals` (not counted in boss health); `G.addDep`, as `grow()` uses | Is the cost really a cost, if the extra room also feeds the power? Orbitals add to `micro-everything`'s |
| **SRE** | While anything is down, dashes recharge faster and hurt enemies | The pager goes off every 2 rooms, not 3 | `dashCd`, `dashDamage`, the high-debt pager rate | Does it reward leaving outages unfixed? |
| **Ancient Unix Wizard** | "Do one thing well": packages that add 3 rooms or fewer harden once integrated | Packages that add 4 or more never harden | Hardened powers | 10 of 18 packages qualify when installed first; shared nodes shrink later trees. Does it remove the reason to vet? |
| **Frontend Alchemist** | Once per restock, turn one package into a random other | The old package's dependencies stay behind, unvetted | Install and uninstall | Leftover nodes need new graph rules |
| **Release Manager** | Starts with the feature flag [Q] | Each use adds debt, as it does now | `flag`, `flagDebt` | Makes `launch-dorkly` mostly pointless, and is close to a starting kit. Needs a better rule |
| **Staff Engineer** | Leave one dependency out when installing | That package can never harden | Nothing yet | Not visible in a fight, so it **fails the felt test** for now |

**Why Security Goblin goes first:** orbitals are easy to see, already exist, need no new button, and
are not canceled out by boss health. The first idea used only risk-3 nodes, but the whole game has
four, and only five of the 18 packages bring one. Risk 2+ covers 17 of the 44 dependencies, and 14
of the 18 packages bring at least one such node (counting the package itself).

## Stage 4: more classes, and how they change items (large)

This is where a class can change how items work. Base these rules on kinds of power, never on
package names, as planned for named synergies, so they also work with packages added later. For
example: "Security Goblin: orbitals block one enemy bullet each per room."

- [ ] **4.1** Build named synergies first (`docs/content-model.md`).
- [ ] **4.2** Give each class one such rule, announced by name the first time it happens and logged.
- [ ] **4.3** Add the other classes one at a time, each passing tasks 3.2 to 3.8. Drop any that fail.
- [ ] **4.4** Extend the bot's `--each` to try every package with a class, and flag large win-rate
      changes. At 100+ seeds per pair it will be slow, so run it before releases, not on every change.

**Done when** each class changes which packages players want, and no pairing is clearly best.

## Stage 5: progress between runs (needs its own design)

A profile that grows between runs is meta-progression, which the early plans put off on purpose.
**Recommendation:** unlock more *choices*, such as looks, headgear and perhaps classes, but never
permanent power. Permanent power would make the same seed easier for some players, make records hard
to compare, and mean balancing for every level of progress. Don't lock the stage 1 and 2 options:
some players will enjoy those most, and shouldn't have to win first.

## Decisions (made by the owner, 2026-11-29)

| | Question | Decision | Used in |
| --- | --- | --- | --- |
| **A** | Does a class set your look, as in Gauntlet, or are they separate? | **Separate.** Any look works with any class, so nobody has to change how they play to get the look they want. A small badge, in the same spot on every look, always shows the class (rule 6). | 1.1, 3.3 |
| **B** | Are records kept per class? | **Both:** keep the current totals and project records, and add per-class records with new keys. | 3.4 |
| **C** | Does anything carry over between runs? | **Only unlocked choices, never power.** | Stage 5 |

## Suggested sprints

| Sprint | Tasks | What players get |
| --- | --- | --- |
| **1** | 0.1–0.4, 1.1–1.6 | Six avatars to choose from |
| **2** | 2.1–2.5 | Colors, headgear and the wardrobe |
| **3** | 3.1–3.8 | One class to playtest, then the decision to continue |
| **4+** | Stage 4, one class at a time | More classes that change how items work |

If sprint 1 is too big, ship it with three avatars (The Resolver, PID 1 and Security Goblin) and
add the other three later. They are only art and text, so they need no new code.
