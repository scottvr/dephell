# Playtest notes

What players reported, what it turned out to be, and what was done. Newest first. Append freely;
anything without a **Status** has not been looked at yet.

Players so far: Mary (not a gamer; criminal defense attorney; 27" iMac, Safari, a minimum font size
set; won her first run, an S, on run 33).

## 2026-11-26

### Feature flag (Q) "does nothing" (Mary)
**Status:** fixed (legibility). The flag itself works: it erases bullets and freezes enemies for
2.5s. But it only exists if you installed launch-dorkly, while the title and help listed "Q feature
flag" as a basic control, and pressing Q without it did nothing at all. Now the controls say where
Q (and R) come from, and pressing either without the item says so on screen.

### Esc closes a screen, then also exits browser full screen (Mary)
**Status:** fixed. Safari treats Esc as "leave full screen" even after the page handled it. No
screen needs Esc any more: E closes the registry and declines the deploy prompt, Tab the map, H
help, C leaves the report for the project list; the close label and the dimmed backdrop are
clickable. Esc still works; nothing asks for it.

### Tool descriptions cut off in the registry (Mary)
7 of 8 tools ended mid-sentence ("Observability +1, permanently. See more,").
**Status:** fixed in dbafe47; owner confirmed in Safari on 2026-11-27 that all text fits. Cause inferred:
most likely a Safari minimum font size, enlarging the 10px text before the stage scaling. (A text-only
zoom would look the same and the fix would not help; if her big headings are oversized too, suspect that.) The stage is now laid out at 2x so no text is under 20 CSS px; tools have short plain
descriptions plus a how-to line on hover. `tools/shots.js --minfont=16` checks it.

### Change freeze comes too soon, especially in the Starter Template (Mary)
"What was enjoyable about Standard version is that you could get all your rooms vetted and have all
of your packages built by the time the change freeze came ... I'm pretty sure doing the same in Hard
version is impossible."
**Status:** confirmed. The Template starts with 20 rooms to vet on a 14-room clock: 0 of 40 bot runs
ever finished. In progress: a clock that can be finished if you play well, and the sidebar showing
rooms left against rooms unvetted.
**Status:** done. 0a1fff6: the Template has 26 rooms (difficulty ramps over the whole clock) and the
sidebar shows "T-6 rooms · 9 unvetted", amber once finishing no longer fits. Change freeze spec
(docs/design.md): incident response is allowed during a freeze; the pager is silent from the room
that starts it.

### A way to just explore: no change freeze, no boss, not counted in the stats (Mary)
Asked for on 2026-11-29: she wants to explore without a "winning" goal.
**Status:** done, awaiting her verdict. Two independent cheat codes (the owner's idea): one
removes the clock, freeze and boss, the other makes her invincible, and they work together.
Neither touches her records. See "Cheats" in docs/design.md.

### For the next playtest: avatars, the wardrobe and the Security class (asked of Mary)
**Status:** looks started, Security not tried yet. Don't explain any of it first.
- **Avatars and the wardrobe** (live): does she notice them without being told? Who does she pick, and
  why? Do any look like enemies?
  **Update** (reported by the owner): her favorite is **The Cursor**, which nobody expected. It was
  the one we had thought of changing, so leave it as it is. Not known yet: why she likes it, and
  whether she found the picker and wardrobe on her own.
- **Security class** (preview, `?class=security`; not recorded): afterwards, can she say what it does
  and what it costs? Did she keep the agent vetted? Did it change what she installed or vetted? Would
  she play it again? Try Greenfield, and The Weekend Rewrite if she is willing, where the bot says it
  is too strong.

### Template: weak starting weapon, and "let me buy better weapons with my commits" (Mary)
"I didn't know what the container or the pin do anyway."
**Status:** done in e0946ed. create-whatever-app's shots pierce; `npm i --force` takes a second
package for commits (its tree still lands on the map); Pin/Container how-tos show on hover.
**Update 2026-11-28:** she worked out both containers and pins and has used them successfully
(reported by the owner).

### Move/aim keys swapped (Mary)
**Status:** done in 993390b. K on the title or help screen.

### Debrief after her first win
Had to get good at fighting first; what clicked: hiding behind server racks, re-doom + lowdash,
the Rollback Plan (R) as a boss heal, saving commits for Refresh Registry. Hates the "fox" (Breaking
Change) and the "lightning" (Race Condition: it phases through cover); likes the "slow circles"
(Memory Leak). Owner: disliking enemies is fine.
**Status:** done in 69196cc: cover / rollback / refresh are taught by hints and the postmortem's
"NEXT SPRINT, TRY". Enemies left as they are.

### Grades: "where is S explained?" (owner)
**Status:** done in c96405a: rubric in docs/design.md, breakdown on the release report.
