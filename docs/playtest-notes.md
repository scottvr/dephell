# Playtest notes

What players reported, what it turned out to be, and what was done. Newest first. Append freely;
anything without a **Status** has not been looked at yet.

Players so far: Mary (not a gamer; criminal defense attorney; 27" iMac, Safari, a minimum font size
set; won her first run, an S, on run 33). Players A to D (a group chat, 2026-11-29; see below).

## Asking players

**Nobody has to fill anything in.** Let people play first and explain nothing. Then ask **one or
two** of these, starting with the ones in bold. If someone is already talking, just listen. Send
whatever they say, however messy; whoever keeps these notes sorts it and adds a row to the log.

Ask what happened, not whether something is true or good. "Nothing" and "I don't know" are useful
answers.

1. **Was there a moment when you tensed up? What was happening?** (tension)
2. **What was the last thing that hurt you, and how?** (can they read the fight?)
3. **How did you choose your last package? What did it cost you, and how did it change the fights?**
   (does the strategy reach the fight?)
4. Did one of your powers ever stop working? When, and why do you think it did? (do they notice
   outages?)
5. How did you move during fights? Did you ever just stay put? (A bot that aims perfectly often got
   through Weekend's rooms without moving. That says nothing yet about people.)
6. Did you leave any rooms unvetted? Was that on purpose, and what happened because of it?
7. How do you ship a feature, and when can you deploy?
8. Why was the boss the way it was? (Only if they reached it.)
9. Did you want to play again? What would you do differently?

There are no scores and nothing to pass. Look for the same answer from different people, and don't
make the game harder or easier because of one answer. Some questions come from the old prototype's
fun tune-up protocol (`archived/v0-prototype/`). Its rubric, pass/fail limits and tools were left
behind: they were built for a different game, and its one recorded human run showed a flat run that
the automated checks had missed.

## Log

One row per playtest, newest first. Write "unknown" rather than guessing.

| Date | Who | Build | How far | What stood out |
| --- | --- | --- | --- | --- |
| 2026-11-30 | B | unknown | reached the boss | Answered from memory. Tensed up when the boss knocked out their first power. Didn't know how to ship or why the boss was the way it was. |
| 2026-11-30 or 12-01 | C | unknown | never finished a run; didn't reach the boss | Answered from memory. Hurt by YAML spike tiles, which no doc explains. Chose packages for "more rooms". Never noticed an outage. Didn't know how to ship. |
| 2026-11-29 | Mary | with avatars; exact build unknown | unknown | The Cursor is her favorite. |
| 2026-11-29 | C | first played that day; almost certainly with avatars | unknown | Help opened when they clicked away; the registry was too much at once; ended at "it's good". |
| 2026-11-29 | D | first played that day; almost certainly with avatars | unknown | Messages go too fast; "vet" and "down" took repetition; too many words, but don't cut them. |
| by 2026-11-29 | A and B | earlier; unknown | unknown | Fans. A praised the graph as the world (B agreed) and going back for upgrades. B needed a few tries to learn the game. |
| by 2026-11-28 | Mary | unknown | unknown | Worked out containers and pins, and used both. |
| 2026-11-26 | Mary | 9d55e05 | shipped with an S on run 33, after about 30 losses in a row | Learning to fight came first; then cover, the Rollback Plan and Refresh Registry. |

## 2026-11-30: B and C answer the question list

The owner asked the nine questions above. B and C answered straight away, from memory, without
playing first. "I don't remember" here is a fact about memory, not about the game. The answers
came without numbers, but each set has nine and they follow the list in order. The second set came
without a name; the owner confirmed it is C's. C answered after B and
said "as well" once, so the two sets aren't fully independent. Builds are unknown. Neither had
seen the registry or message changes of 2026-11-30.

| Q | B | C |
| --- | --- | --- |
| 1 tension | the boss fight, when they lost their first power | fighting in general: more than a few enemies, or "the environment smacking me around" |
| 2 last hurt | doesn't remember; probably the boss | "little yellow (orange?) things in the ground that flash into existence and out"; sometimes easy to dodge, sometimes "a pain", "it didn't feel bad though" |
| 3 last package | doesn't remember | "I just got more rooms cause more rooms" |
| 4 power stopped | during outages, and most of all in the boss fight | wasn't aware of it |
| 5 moving | lots of kiting | lots of kiting, "never still" |
| 6 unvetted rooms | ran out of time before shipping | yes, but only because they never finished a run |
| 7 ship, deploy | doesn't know | doesn't know; wants to finish the manual first |
| 8 the boss | doesn't know | didn't get there |
| 9 again? | yes, "pretty fun"; doesn't know what they'd change | yes; would read the manual |

### Neither could say how to ship (B, C)
This is the only answer the two gave independently, and it is the core loop: clear a package's own
room to ship its feature, and with three features the deploy door opens. B reached the boss anyway,
but how is unknown: you can deploy by choice, and at T-0 you must. The game says this in several
places: the sidebar's "features shipped 0/3", the "FEATURE SHIPPED · 1/3" message, the hint about the
deploy door, the "not ready" prompt (which says how), and "HOW TO SHIP" in help. Answering from memory
days later may explain some of it.
**Status:** open, no change. This is the same pattern as D's "vet" and "down": the text exists, but
it isn't noticed or kept. Next time, ask this question right after a run, before anything else.

### C was hurt by YAML spike tiles, which no doc explains
"Yellow (orange?) things in the ground that flash" is almost certainly the spike tiles in YAML rooms
(packages like kubernot and launch-dorkly). Every 2.6 seconds they turn dim amber for half a second, then
bright amber for 1.2s; standing on one then costs 8 stability, logged as "YAML indentation", unless you
are dashing. Neither the manual nor `docs/design.md` mentions them, or that a dash crosses them
safely. Not the Race Condition (yellow, translucent, flickering), which flies rather than sitting in
the floor. C didn't mind them: "it didn't feel bad".
**Status:** documented 2026-12-02, at the owner's request. The manual's field guide (chapter 11) has an
entry with a picture of the three states, drawn by the same code as the arena. The entry lists the
rooms that have them, and Appendix B and the troubleshooting page mention them. The game itself is
unchanged. When the spikes are flat they are barely darker than the floor, so in practice you can't
see them until they warn.

A check of every way the game takes stability found one other gap: the boss's shared moves
(rings, aimed volleys, a spiral, a charge, calling in bugs), which the manual never described; it
listed only each boss's signature. Chapter 7 now does. Everything else that hurts (enemy contact
and bullets, the Circular Dependency beam, Memory Leak and Rewrite puddles) was already in the manual.

### Tension in the boss fight comes from powers going dark (B)
B's tense moment was the boss knocking out their first power, which is what the boss is for: it
strikes unvetted nodes, so shortcuts come due as powers going dark. Keep it. B didn't know why the
boss was the way it was, though its reason is shown when it appears ("You shipped a known CVE.").
That reason opens the boss intro and stays under the room name in the sidebar for the whole
fight. **Status:** keep the strikes. Why the boss is what it is goes unread; no change yet.

### Both kite
Both say they never stood still. C had read B's answer first. The bot often got through Weekend's
rooms without moving, but that was perfect aim, and it was only ever a lead. Nothing to change.

From a chat log the owner supplied and trimmed of unrelated talk. It is paraphrased, and replies in
it sometimes cross. Browsers, projects and how far anyone got are unknown.

| Player | Build | Where they stand |
| --- | --- | --- |
| A | an earlier one, exact build unknown (owner) | veteran sysadmin; already a fan |
| B | an earlier one, exact build unknown (owner) | veteran sysadmin; already a fan; "part of the target audience" |
| C | first played that day | some IT background; bounced off the words, replayed, ended at "it's good" |
| D | first played that day | says the dev humor is often lost on them; hadn't really tried it at first because of the words; then played and called it good, "not a slop game" |

**Which build C and D had:** almost certainly one with avatars. The picker went live at 11:09 and C
first commented at 13:45. The manual section C was reading at 15:03, "Choosing your engineer", was
only added that morning (72e33a5). The owner believes they had no avatars to choose from. Nobody in
the chat mentions the picker, so they may not have noticed it. Either way, nothing below had been
fixed between their session and these notes.

### What works: keep it
- **The graph as the world.** A: the dungeon is the character you are building, and its problems
  hit your own powerups. B agreed. A also said the game "maps to something real".
- **Going back to the registry for upgrades**, instead of selection boxes popping up mid-fight
  ("the genre standard"). A called it a real innovation. D agreed, and said `app` is the best place
  to teach, because players are going there anyway.
- **You can just play.** A said so from the start. C found it out on the second try: you play first
  and the words come after. B enjoyed it more once they started reading.
- **The manual.** Partway through, C said they enjoyed it more than the game.

### Clicking away opens the whole help screen (C)
C's first impression was a wall of text that stopped the game. They had clicked out of the game to
type in chat, and thought the text was part of the game. Once they just played, their opinion turned.
In the chat this was first put down to C pressing H, but C was right.
**Status:** fixed 2026-11-30; the owner confirmed it works as expected in Chrome and Safari. The `blur` handler in `js/main.js` paused by
opening help, so anyone who switched windows mid-run got it (5d334b6 did the same). Losing focus now
shows a small PAUSED card over the frozen fight: Enter or a click resumes, H opens help. Esc, which
also opened help, shows the same card. H on its own still opens help. This does not explain C's first comment ("too many words", "just
going and going"); the log doesn't say which screen that was about.

### The first registry visit is too much at once (C; A and B agree in part)
This is separate from the help screen: C hit it on a later, serious attempt. C's point is density,
not the total: Pokemon also has a lot of words, but hands them out in small pieces.
- **Tools:** C couldn't tell whether the bottom row was for sale, what "c" meant, how many they had,
  or that tools can be bought again, short of reading the manual. B says they are easy to forget.
  The owner agrees they are a problem and has no fix yet. Among Mary's breakthroughs were finding
  Refresh Registry and the Rollback Plan, which had been there all along.
- **Packages:** C could tell they were cards, but not how to judge which was the better choice, and
  could get there by just blasting around.
- **Other views:** A agreed it is a lot at once, but said the data is all relevant. B thinks the
  screen is great and doesn't know how to improve it, but needed a few trips to learn the game.
**Status:** tools changed 2026-11-30, not yet seen by a player. Helping players compare packages is
still open. Until the first pick or the first cleared room, tools with nothing to work on are left
out (Greenfield shows five, not nine). Ones you can't afford yet stay, as something to save for, and
every tool keeps its key. Prices say "commits", with your balance in the tools heading and a note that you
can buy the same tool again. Later on, a tool you can't use says why instead of what it does. In Greenfield
that is 91 words outside the cards, down from 128. Package text is unchanged.

What we found first, in our own screenshot of the build before this change (C's isn't in the log):
all nine tools showed on the first visit. With the 3 commits in that screenshot, seven are dimmed,
including several that have no use yet. Prices say "4c", and "c" is never spelled out. Two small
lines do say tools cost commits, above the cards and below the tools, but neither is beside the
prices. The balance is in the first line and the top bar. C guessed commits were coins, but wasn't
sure.

### End-of-room messages go away too fast (D)
**Status:** banners reworked, from the owner's idea (2026-11-30); no player has seen it. D hasn't said
which message was too fast. The "VETTED" or "BACK UP" text over the player still lasts 0.9s.

Before: one banner at a time, 2.3s each however long the text was (the boss intro got 3.3s). Timers ran
on behind open screens, so a banner could expire unseen. Any past four waiting were dropped, and the
boss intro discarded the ones still waiting.

Now:
- Up to three show at once, each with its own timer, and one never moves when another ends. (It can
  shift if a new message with more or fewer lines takes the place above it, or below it in a fight.)
  The rest wait, and the waiting line drops none.
- Longer text stays up longer: 2.3 to 6 seconds. With others waiting and no free place, the least
  urgent message leaves first, then the oldest, but only after 2.3. Good news never cuts short bad
  news or a warning.
- From the same moment, bad news comes first. Bad news and warnings pass good news that is waiting,
  but not each other. A rollback counts as a warning: it answers a key press, and "restored" must
  not show up after that node has gone down again.
- Timers stop while a screen is open, including pause.
- In a fight they are one line each, over the bottom wall, clear of the floor and the hint. The boss
  intro still shows alone. Unread bad news comes back after it; anything else is cleared.

Replaying 240 bot runs (60 seeds in each project) through both sets of rules: 95 messages dropped
became 0, and 79 discarded by the boss intro became 0. Strike warnings first shown after their strike
had already landed (a strike takes 1.7s) went from 442 of 1,134 shown to 2 of 1,225. The longest wait
went from 9.3s to 3.3s. Nearly all the dropped messages came from the boss fight. The bot
kills quickly and leaves cleared rooms almost at once, so these are not rates for a person. The
replay has no open screens, so it doesn't count messages that expired behind one. It can't show
whether anyone reads the messages.

### The terms are only learned by repetition (D)
D knows what "vet" means in general, but needed several doors to see what it means here, and about
three outages to understand "down". Nothing links these words to game ideas players already know. D
thinks learning by replaying is defensible, but extra friction that filters out casual players.
**Status:** not fixed. The game does explain these as they happen: a hint says what a down node takes
offline and how to fix it, incident rooms say clearing them brings the node back, outages get
banners, and cleared rooms say "VETTED". D still needed several tries, so the likely problem is that
the text isn't noticed or read, not that it is missing. Look at where hints sit and how long
messages stay before adding more words. Messages now stay longer (see above); hints haven't changed.
**2026-11-30:** asked whether a power ever stopped working, B named outages and above all the boss
fight. C wasn't aware of it ever happening.

### Flavor and rules look alike (D)
D suggested grey flavor text and colored mechanics, but worried it could hurt the look. D also wants
symbols in place of repeated explanations, introduced a few at a time, and a stronger visual identity
before any paid release. C also asked for things players can grasp at a glance. A suggested an icon
per upgrade type, also used on the map.
**Status:** needs a design decision. Registry cards already use dim italics for flavor, white and
cyan for powers and green for hardened; D still found the two hard to tell apart.

### The strategy can be missed (C)
C's summary was harder and harder bullet hell with an IT theme, where the words add "some sauce" but
are mostly unimportant. The owner called that reasonable, though the words matter to a strategic
player. C also said it took friends insisting before they tried hard enough for it to get fun, and
that a game needing a manual and several runs, without a quick hook, is hard to stick with. Someone
who finds it alone may just leave.
**Status:** open. Ask new players what their choices changed, not just whether they had fun.
**2026-11-30:** asked how they chose their last package, C said "I just got more rooms cause more
rooms": rooms were the reason, not the power or its cost. B didn't remember.

### Where they disagree
- **Cut words?** C: yes, fewer at a time. D: too many, but don't cut them, because "that's the joke".
  C disagreed: to a player they are the instructions. A and B mostly like them.
- **Popups the first time something appears?** A suggested them. D objected to breaking up the
  action, especially while aiming with a mouse. Both were open to teaching between fights: D in
  `app`, A with a short registry introduction on the first visit.
- **Charge for it?** D first thought it should be paid, then said not yet. B: free on Hacker News
  reaches the most people who will enjoy it; a dollar makes people give it more than 90 seconds.
  A: add achievements and it is nearly ready for early access.

### Ideas, not decided
"Reroll" instead of "Refresh Registry" (A); a collectible enemy database (A); the map as an
fsn-style window (A); achievements (A); a video or trailer (B, the owner); more pictures (B); a
novice UI (the owner). An aptitude-style registry was rejected by A and C. Suggested references:
Titanium Court for its use of words (A); Balatro and Dicey Dungeons for lots of text that doesn't
overwhelm (C). Use them to study pacing, not to copy.

### Follow-up
The owner asked C what the manual taught them that the game should make clear. C was still reading
when the log ended, so **ask again**, but C is no longer a fresh player for testing onboarding. Also
ask C and D whether they noticed the avatar picker, and D which message went by too fast.
**2026-11-30:** C answered the question list (above) and is still finishing the manual. Next time,
ask the questions right after a run.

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
