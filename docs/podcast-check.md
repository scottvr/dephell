# What the AI podcast got wrong, and what that tells us

On 2026-11-30 the owner gave the README and the operator's manual to NotebookLM and had it make a
two-host "Audio Overview". The hosts never played the game. They talk as if they had, so each claim
shows what a reader could come away believing. The owner has the
transcript, `Gemini-generated_podcast_transcript.md`, which may not be in this repo. Its speakers
aren't labelled.

**How to use it:** it tests our *words*, not the game. It can't show whether anything is fun. This
format praises everything, so ignore the praise. It also shortens and invents, so a wrong claim only
counts against us if our own text led there. Leaving something out is weak evidence.

**How claims were checked:** against the code and 240 bot runs (60 seeds in each project, vetting
everything). The bot shows what is possible, not what is likely for a person. Nothing here has been
changed in the game or the manual yet.

## The big one: the pager never goes off mid-fight

The hosts' most exciting scene is a pager outage switching off your gun in the middle of a
firefight. They got that from us: chapter 1 says "Your powers go dark mid-fight. That is the game."
It can't happen. The pager only acts when you clear a room. **All 469 pager outages in the bot runs
landed on a room clear.**

What can be off during a fight:
- **Already off when it starts:** anything offline from an earlier outage, or the losing side of a
  version conflict (picked as you enter).
- **Switched off during it:** only by production, through strikes and broken shims.

Appendix C ("My power went dark in the middle of a fight") blurs the same point. **Decision:** there
are three ways to read this, and more than one could be true:
- **The manual oversells it.** Change the words.
- **The game is missing its best moment.** See idea 1 below.
- **The moment is there, but gets lost.** The outage is announced as the room clears. Feature and
  hardened banners queue ahead of it, the next pager warning can follow, and any past four waiting
  are dropped. The player may only notice in the next fight. That fits player D's trouble with
  quick messages and with "down" (`playtest-notes.md`). It is also the cheapest to fix, so try it
  before changing the rule.

## Our text is wrong or unclear

| Claim | Where it comes from | What the game does |
| --- | --- | --- |
| Debt makes rooms physically bigger, so enemies can swarm you (hosts) | Chapter 5: "makes rooms bigger"; quick reference: "bigger rooms" | Rooms stay the same size. Debt adds enemies and elites, as `design.md` says. |
| An S needs zero debt (hosts) | Chapter 9's Field Note: "nothing owed" | Under 25, as the table just above it says. 7 of the bot's 8 Greenfield S runs had some debt. |
| There is never time to install much and vet it all (not from the podcast; found while checking) | `design.md`, which the hosts didn't have | Chapters 5 ("rarely") and 10 ("can") are right for Greenfield. 13 of 60 bot runs shipped with nothing unvetted, with 4 packages on average, and Mary has done it too. |
| Production strikes **every** unvetted node (not from the podcast; found while checking) | Help, the deploy screen and `design.md`; chapter 7 suggests it | At most **six**, riskiest first, plus shims. 33 of 60 Weekend runs had more than six unvetted as the boss fight began. |

Smaller: the Starter Template is described with 17, 18 and 20. All are right (17 dependencies; 18
rooms with the package itself; 20 with runtime and stdlib), but a reader has to work that out.

## Flavor taken as a rule

This backs up player D's point that flavor and rules are hard to tell apart (`playtest-notes.md`).
- "The ground you were standing on is being rewritten" became a floor that changes properties. The
  Rewrite drops damaging puddles. Its entry never says they hurt.
- "Spread thin" (it has less health) became a boss physically spread across the room.
- "It has been done. Legal was suspicious" may have helped make an S sound impossible.

One hint hardened into a rule in the same way: chapter 5 says you will "rarely" have time to install
much and vet it all, and the hosts made that "you physically cannot". Chapter 5 is accurate; leave it.

## The hosts' own mistakes: nothing to fix

- Memory Leak puddles are permanent. They last 7 seconds; the manual doesn't say how long.
- The dark office, "pixel perfect" dodging, and the Race Condition's random timing.
- Circular Dependencies heal each other and must die at exactly the same time. The manual says to
  kill them close together; the first one comes back after a few seconds.
- You can install create-whatever-app, and doing so always brings the Distributed Monolith. The
  manual says the registry never offers it, and other things can decide the boss.
- One Energy Drink "dooms" you. It adds 2 debt. (One could still push you over a limit.)

## Missing from the podcast

Weak evidence, but several of these match what players told us.
- **How a feature ships.** They say to ship three, but never that this means clearing the package's
  *own* room. They use "integrated" for vetting in general.
- **Deploying early.** They only describe deploying once the clock runs out, and don't say outages
  can still be fixed during a freeze.
- **Six of the nine tools:** Pin, Container, Refactor, Rollback Plan, Refresh Registry and
  `npm i --force`. B and C also struggled with the tools row, and finding two of these helped Mary.
- **Why sharing is dangerous.** They start on it, call it efficient and change the subject.
- **left-pad's catch in the game.** They tell its real history, but not that it can still be pulled
  after you vet it.
- **Dashing, fast travel, locked doors, and "Next sprint, try".**

## What came across

The power-for-dungeon trade, vetting and hardening, what commits are for, forecasts and averting
outages, racks as cover, the impostor, vetted nodes blocking strikes, and a boss built from your
choices. Most enemy descriptions are close. So the manual explains the main idea to a *reader*. It
doesn't show that a *player* will pick it up.

## Where their version is better

Being wrong doesn't make an idea good. Each one still has to be felt in the fight, be traceable, and
leave the player time to respond. Best first:

1. **A pager outage during a fight: worth a prototype.** It is the moment chapter 1 promises. It
   can't simply strike at random: a power shutting off without warning is arbitrary. Keep today's
   one-room warning, but have the outage land between waves of the next fight, with its own cue and
   log entry. Vetting the target in that room must still avert it, so it can't land there before the
   fight ends. Rooms with only one wave need a rule too. This changes balance, so compare it with
   the current game in every project. Players praised not having *upgrade choices* mid-fight. This
   isn't a choice, but it could still feel like an interruption, so playtest it.
2. **Memory Leak puddles that last until you kill it: a good small prototype.** Killing the leak
   frees everything it leaked. That is what a leak *is*, and it makes "fix it early" a rule you can
   see. It needs a limit so the room can't fill up. Mary likes this enemy as it is, so check with
   her before keeping the change.
3. **Their opening explanation: use the idea in our own words.** Buying a sword attaches five
   haunted basements to your house, and the ghosts are now your problem. No software knowledge
   needed, and the cost is clear straight away. The title screen instead uses "dependency tree",
   "pager", "release train" and "Production" in one paragraph. "Production is a mirror" is also a
   clearer way to explain the boss. Replace existing words rather than adding more.
4. **Something extra for zero debt: a good small extra.** Keep S as it is, so records still mean
   the same thing. Add a "nothing owed" mark to the release report for an S with no debt. A suggested
   achievements; this could be the first. Mary's first S had no debt.
5. **The Rewrite changes the room itself: interesting, but bigger.** Server racks could move or
   vanish, with a warning, so the architecture really is rewritten. It must never trap the player or
   remove all cover without warning.
6. **Shortcuts as a payday loan: use the framing, test before changing numbers.** It explains debt
   well, but the Energy Drink's 2 debt may be too small to feel like a loan. First find out whether
   players ever hesitate to buy one.

**Not better:** physically bigger rooms (more space to dodge could make debt *help*), an S that is
nearly impossible, or a more random Race Condition (its clear warning keeps it fair, and Mary
already hates it).

## Questions

### For us
1. Should the pager be able to hit mid-fight? If not, what should chapter 1 promise instead?
2. Is the six-strike limit intended? If so, say so. If not, what would removing it do to Weekend,
   where more than half of bot runs go over it?
3. Should Greenfield let a careful player vet everything? Chapter 10 says yes; `design.md` says
   there is never time to install much and do that.
4. Should an S be realistic in every project? The bot got 8 in Greenfield, 9 in the Template, and
   none in 49 Monolith wins or 43 Weekend wins. That doesn't prove it's impossible: the bot doesn't
   play for grades.
5. Can someone tell from a description's wording or style which parts are rules?
6. What should a new player know after 30 seconds, and what can wait until they are back in `app`?

### To test or check
1. No pager outage lands before the room is cleared. If the design changes, test the new rule.
2. The number of strikes matches what Help, the deploy screen and the manual say, with more than six
   unvetted nodes.
3. Debt changes the number of enemies and elites, not the size of the room.
4. The grade limits in the manual match `js/reports.js`. Generate them from one place if possible.
5. Numbers written out in the manual (clock, restock, pager, hotfix, debt) match `TUNE`.
6. Every enemy and boss entry that mentions a hazard says whether it hurts and how long it lasts.
7. For each project, is there a run that earns an S? Use a bot that plays for grades.

### For players
Don't play them the podcast or explain anything first. Ask what happened, not whether a claim is true.
1. Did one of your powers ever stop working? When, and why do you think it did?
2. How did you choose your last package? What did it cost you?
3. Did you leave any rooms unvetted? Was that on purpose, and what happened because of it?
4. How do you ship a feature, and when can you deploy?
5. Why was the boss the way it was? What would you do differently next time?

**Repeat this after big manual changes,** keeping the same source files each time. Different
results aren't proof of better writing: the hosts say something different every time.
