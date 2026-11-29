# Dependency Hell — design

The central joke of the original treatment: *the player is building the maze while trying to
escape it.* This design makes that literal.

## The loop

1. **Install.** The registry terminal in `app` offers three packages. Take one. Its power is
   yours immediately.
2. **The graph grows.** The package and its whole dependency tree are added to the map as rooms.
   Edges are doors: east goes deeper into the tree, west goes back toward `app`.
3. **Integrate.** Clear the package's own room. That ships a feature.
4. **Vet, or don't.** Each dependency room you clear is vetted and safe. A package whose entire
   tree is vetted is **hardened**: a stronger version of its power.
5. **Deploy.** With three features shipped you may walk into the deploy door. At T-0 you must.

## Projects

A run starts from a project, chosen on the title screen. A project is a starting graph plus a
few numbers (`PROJECTS` in `js/content.js`); every rule after that is the same.

| Project | What you start with | What it asks of you |
| --- | --- | --- |
| Greenfield | Nothing. 14 rooms on the clock. | The standard sprint. |
| The Inherited Monolith | Two packages already shipped, sharing a risk-3 node with a CVE, plus a kubernot migration installed and never finished; twelve unvetted rooms; 43 debt; 13 rooms on the clock. | You have power on day one and one feature to go. Decide how much of someone else's tree to clean up, and whether to finish their migration, before prod audits it. |
| The Starter Template | One unshipped package with a seventeen-node tree built from the dependencies other packages use (20 rooms to vet); 26 rooms on the clock; observability 2 (pager forecasts); a rollback plan and a container. | Vetting it all is possible, barely, if you waste nothing. New packages add few rooms because their tree is already there, and already fragile. Choose which hubs to protect first. |
| The Weekend Rewrite | Nothing, 9 rooms, 12 commits, registry restocks every 2 rooms. | Ship fast and buy your way out. |

The Template's clock is sized so a careful player can finish: vet everything and still ship.
Finishing is what makes Greenfield satisfying, and a playtester found the Template's 20 starting
rooms on a 14-room clock simply impossible (0 of 40 bot runs ever finished). Difficulty follows
progress through the release rather than the room number, so its 26 rooms ramp like Greenfield's 14.
Balance gauge, 80 runs: the bot wins about 55% there against about 78% in Greenfield (the
Monolith about 81%, the Weekend Rewrite about 71%), and a bot
that vets before shipping finishes everything in 14-24% of runs (Greenfield: about 22%).

Inherited packages are logged as installs at T-0, so the reports can say that a node "came with
the project and was never vetted". Starter packages (`starter: true`) never appear in the
registry. Records are kept per project.

## Pressure

- **The release train.** Every cleared room is one tick. There are 14. The registry restocks
  every 3 ticks, so there is never time to install much *and* vet all of it.
- **The pager.** Every 3 ticks (2 once debt is 50+) an unvetted node goes **down**, weighted by
  its risk. Every package that requires it — directly or transitively — is switched off until
  the node's room is cleared (an incident room: tougher) or hotfixed from the map (costs debt,
  and the node stays unvetted). The target is rolled one room ahead; with observability 2+ you
  are told which node it is and can vet it first.
- **Unpublishable nodes** (`flag: 'unpublish'`, i.e. left-pad). Its author can pull it whatever
  its code looks like, so vetting does not take it off the pager's list. A pin ("vendor a copy")
  does, at the usual pin debt per room. A one-room package would otherwise be hardened, and safe,
  the moment it ships.
- **Growing packages** (`grows`, i.e. do-not-delete.sh). A cron job nobody understands: at each
  registry restock it starts calling one more legacy dependency, unvetted, so it un-hardens until
  you go and read it again. The other tree-less package, rubber-duck, simply has a tree now: the
  duck's wisdom is a 2009 Stack Overflow answer.
- **Version conflicts.** Two packages that pull different majors of one library conflict. In
  each fight one side fails to load. Vetting both versions resolves it; a shim hides it.
- **Technical debt.** From shortcuts: shims, hotfixes, pins, flags, some packages. Every 25
  points adds enemies and elites; 50+ speeds up the pager; all of it adds boss health.
- **Observability.** 1–4 (you start at 1). Gates enemy health bars, risk markers, how much of a tree the registry
  shows, conflict warnings, pager forecasts, and whether you can even see the boss's health.

## Change freeze

At T-0 (the last room of the clock is cleared) the release train leaves.

- **Frozen:** installing, refreshing the registry, entering any unvetted room. That includes the
  room of a package you installed but never integrated, so its feature does not ship.
- **Still allowed:** incident response. A node that is down can be traveled to and its incident
  room fought; clearing it brings the node back, vetted. The clock is already at 0, so this costs
  stability and risk, not time. Hotfixes (map) and the Rollback Plan (R) work as usual, and tools
  can still be bought.
- **The pager is silent** from the room that starts the freeze on, so an outage cannot land at the
  very moment you lose the means to fight it.
- **Deploy** whenever you are ready; it is the only way forward. Each feature short of three adds
  10 debt and makes the boss 25% angrier.

A playtester read the earlier version (down rooms frozen too, pager live on the last room) as
helplessness. Real freezes stop changes, not incident response.

## Production

The boss is built from the run. Its identity comes from what dominates the architecture (debt →
The Rewrite, shipped CVEs → The Breach, pins/legacy → The Major Version Upgrade, sprawl → The
Distributed Monolith, low observability → The Unknown Unknown, whose health you cannot see, otherwise The Friday Deploy). Its health
scales to the player's damage output at deploy time. As its health drops it strikes every
unvetted node, breaks every shim and force-upgrades every pin — so each shortcut is called in
mid-fight, as powers going dark. Vetted nodes visibly hold.

Its health scales to **your own gun** only: damage, shots, crits, fire rate, echo shots. Separate
shooters (kubernot's replicas, orbitals, the cron ring) and on-hit effects (bounce, split, blast,
redirect) are not counted, so the boss does not cancel them out. Counting replicas used to
double-punish kubernot: the boss was sized for a replica that its strikes then switched off.

The Distributed Monolith summons one linked Circular Dependency pair at a time, only after the last
pair is dead, at half health; and has three quarters of the usual health, because the pairs soak
your fire. Sprawl summons it, so before this it was the real reason big-tree packages
(enterprise-bus, micro-everything, kubernot) lost: it won 58% of its fights against the bot,
against 13–23% for the others. Now about 40%, most of the gap being prod striking more unvetted
nodes in a sprawling graph, which is the point.

## Avatars

Choosing an avatar, color, hat and outline (title screen and wardrobe) changes looks only. The sim never reads it, and the hitbox
is the same for everyone. Names and descriptions are in `AVATARS` (`js/content.js`), and art is in
`js/sprites.js` (`av_<id>0` and `av_<id>1`). The choices are saved as `look`, `tint`, `hat` and
`outline` in `dephell.meta`, and shown on the report; the manual lists the avatars. Colors are in `TINTS`; they
replace the art's `c` and `C`, and `tools/content-lint.js` rejects any that could be mistaken for a
bullet or an enemy, including under simulated color blindness. An avatar that no longer exists falls back to the first one.
The rules for the art, and what comes next, are in `docs/avatars-and-classes.md`.

`SP.avatar` builds each complete look once, on a canvas bigger than the body, so a hat or outline
never moves the body. Each body has a head position (`HEAD`), and the self-test checks that every hat
fits every body without being cut off or covering the eyes or the badge spot.

To change one, edit its two grids, look at the `avatars`, `outfits` and `lineup` shots, and run the self-test.
Keep its id, because that is what players' browsers have saved.

## Classes (preview)

A class is one rule for the whole run, separate from how you look. The default, Generalist, has no
rule. **Security** is a preview: it can only be reached with `?class=security`, and those runs are
not recorded. Its rule, test results and open decision are in `docs/avatars-and-classes.md`. Classes
are in `CLASSES` (`js/content.js`), and their rules in `js/sim.js` (`run.cls`). The log records every
power change and cost. `node tools/bot-run.js 100 --classes` compares every class with the default.

## Cheats

Two codes, independent of each other and of the project. By tradition the docs and the manual do
not say what they are; `readCheats` in `js/main.js` does. A run with either on is not
recorded (`recordEnd` in `js/main.js`) and not graded; the title, the log and the report say so.

- **Invincible** (`run.god`): nothing can hurt you. Checked at the top of `hurt()`, the only place stability is
  lost. The clock, freeze, boss and pager are untouched.
- **20% time** (`run.explore`): no goal. It stops the countdown, so T-0 and the freeze
  never come, and there is no deploy or boss. They go together: without the boss door, a freeze
  would leave nothing to do. You can still die, unless you are also invincible. The pager stays, because
  outages are what make the graph matter. The log counts rooms up (`R23`), not T-minus down.

The west door of `app` becomes **Clock Out**, which ends the run (`phase: 'done'`) with a summary.
Installing all 18 packages and vetting everything takes about 60 rooms. The game then says so; you
can clock out, or uninstall something and it goes back on offer.

A run that long outgrows what a sprint was sized for, so (`TUNE.explore`, 20% time only):

- Enemy health stops growing at 14 rooms and 5 packages (about 3.7x; uncapped, it reaches 11x), and
  debt stops making rooms harder at level 2. Debt still speeds up the pager.
- A room shows at most 6 east doors, because 19 on `app`'s wall would overlap. Down rooms come
  first, then unvetted ones, then packages that are not hardened. The room you came from always
  has a door, and the map reaches the rest.
- The map puts labels beside nodes once rows get tight, and the sidebar lists at most 9 packages,
  broken ones first.

## Grades

A run that does not ship is graded **F**. A shipped release scores up to 7 points
(`R.build` in `js/reports.js`):

| Measured at release | 2 points | 1 point | 0 points |
| --- | --- | --- | --- |
| Stability left | 60+ | 30–59 | under 30 |
| Unvetted nodes (including any that are down) | 0 | 1–3 | 4+ |
| Technical debt | under 25 | 25–49 | 50+ |
| Prod strikes that landed on an unvetted node or broke a shim | — | 0 | 1+ |

Points → grade: **S** 7 (a flawless release), **A** 6, **B** 4–5, **C** 2–3, **D** 0–1. The
release report shows the breakdown and, for every row short of full marks, what the next point
needs, so a grade always tells the player what to do differently. Records keep the best grade per
project.

## Why these choices

- The old prototype tracked consequences in ledgers the player could not feel. Here the only
  consequence that matters is immediate and in the hands: *your triple shot just stopped
  working, and the sidebar says which node did it.*
- The graph is the map, so reading the map is reading the risk. Shared nodes are visible single
  points of failure. Deep trees are visibly more rooms.
- Reports are assembled from typed log entries, so the postmortem can always name the chain:
  killing blow → what was offline → which node → when it arrived → that it was never vetted.

## Tuning

All numbers are in `js/content.js` (`TUNE`, `BASE_STATS`, `ENEMIES`, `ECO`, package `apply`
functions). Room budgets and scaling are in `planWaves` / `spawnEnemy` in `js/sim.js`.
`tools/bot-run.js` is the balance gauge: the autoplayer aims perfectly and plans badly, so its
win rate is a rough ceiling for difficulty, not a prediction of human results.
