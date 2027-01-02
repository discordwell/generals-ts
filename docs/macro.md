# Macro mode: wars of computers in seconds

For whoever tries plans and not hands: what to build when, where to expand, how much side income, when to attack. It is the engine itself with five long steps a second, without a picture, and with a simpler form of what would break or cost much. It is a tool: nobody plays it, and nothing of it is in the page.

**A result of macro mode is never called stronger, only promising.** Full matches decide: thousands of wars in macro mode, tens in full, a few with a picture.

## Plans against each other

```
export ZEROHOUR=<folder of Zero Hour> GENERALS=<folder of Generals>
FAST=1 rust/x run door plans plans=FILE against=medium sides=2:3,3:4,4:2 maps=NAME,NAME matches=16 steps=5 every=15 to=quick.txt
```

plays each plan of the file as often, by the same seeds, and says how many points of 100 each has made, with how far that may be off by chance. Without `steps=5` the same line plays full matches, and with `to=full.txt`

```
FAST=1 rust/x run door agree full.txt quick.txt
```

says of how many pairs of plans both have the same one in front. What stands in `to=` is not played again, so more matches are added by a larger `matches=`. A file is for one number of steps, and a plan that was changed needs another name: otherwise the command says so and plays nothing.

A line of the file is `NAME: PLAYER`. A player is a plan in a few words, or `run:PROGRAM`, or whoever else sits behind the door ([players.md](players.md)); `against=` is one too, or `easy`, `medium`, `hard`. One match, with what each has after every minute: `door play players='plan:center=1 factory=2 wave=12,medium' sides=2,3 steps=5 every=15 long=yes`.

A program of one's own begins such a match with `start::startNewGame(.., steps: 5, ..)` or `door::Rule { steps: 5, .. }`: fewer than 30 steps a second are all that there is to say (15, 10, 6, 5, 3, 2). It asks its player twice a second, by `Match::ask` or `Viewer::glance` and not by letters.

### A plan in a few words

`plan:` and what is wanted, the first thing first:

| | |
|---|---|
| `center=2` `barracks=1` `factory=2` `airfield=1` `guard=3` `superweapon=1` `power=2` | So many of these buildings |
| `income=4` | So much side income: a drop zone, a black market, or four hackers each |
| `factory=3@6` | From minute 6 on |
| `trucks=4` `dozers=2` | For each supply centre, and in all |
| `arms=50` | Of 100 dollars so many for those who fight |
| `wave=12@5` | So many go out together, and not before minute 5 |
| `army=mix` | Who is trained: `dear` or `cheap` ones, `men`, `tanks`, or anybody |

Power, and what something else needs, comes by itself.

## What is different in it

Everything lasts as long and is as fast in seconds, rounded to whole steps, one at least. Beside that, where a rule asks `w.isMacro()`:

- **Who drives or walks** is put along his way twice a second. He turns first, and nobody is in his way. Aircraft do so too, and planes take off and land on their runway.
- **A shot** is counted from when it was due: several are fired in one step where a gun is that quick. What flies stays at the muzzle for as long as its way takes, and is then with its victim, or where he stood if it does not follow him. Nothing shoots it down or leads it away.
- **Computers and scripts** have their turn once a second, and nobody looks around for an enemy more often than that.
- The ground for ways is made anew once a second, and debris and other things that are only seen are not there.
- There are no recordings.

## How good it is

Measured on 1 and 2 January 2027, with five steps against the sixty of a full match.

**Plans.** Two lists, fourteen plans and twelve others, from a rush to side income alone: 4,406 matches in full, eight or sixteen of each plan in each of 33 cases, which are pairings of ten armies on six maps, against Medium or against one of the plans; and the same cases in macro mode. Of 929 pairs of plans that the full matches tell apart (by more than twice what chance makes) macro mode has 871.5 in the same order, **94 of 100**, where chance alone would give 50. All of these had been looked at while the mode was made. Six more cases, on two maps that nobody had looked at, have 174 of 188: 93 of 100. Of all 2,744 pairs, also those that full matches can hardly tell apart, it is 79 of 100. Full matches with other seeds have 91 and 99 of 100 in the order of the first ones, in the two sets of cases that were played twice; macro mode has 89 and 95 there.

**Armies.** 468 battles of two Hard computers, half an hour long at most, each of the twelve armies against each of the twelve six times (`judge/seconds/battles.ts`). Macro mode says as much of a full battle as another full battle does: of 198 battles between two different armies that were played again with another seed, 129 had the same winner in full both times, and 124 and 146 when one of the two was in macro mode. How often each army wins goes together in the same way (correlation 0.85 between two halves of the full battles, 0.83 between a full half and one in macro mode). Of the 19 pairings that one army won all six times the same one is ahead in 17. The largest differences: one army wins 36 of 100 and not 53, one 94 and not 79, one 41 and not 27, one 56 and not 70; 9 points are what chance makes as a rule.

**Fights.** Of 577 fights by chance that one side clearly leads, twenty a side, macro mode names the same side in 537: 93 of 100; at 30 steps a second it was 316 of 324 (`door try steps=60 against=5`, and `kinds=yes` says of which units it thinks too well or too little).

**Two Hard computers,** 72 matches minute by minute: what they earn is 4 to 5 of 100 less than in full matches, what they train 3 to 4 of 100 less, and what they lose in the first thirteen minutes 9 to 15 of 100 less. Over half an hour it is the same.

**Speed,** seconds of the game in a second of one processor, on one machine on which nothing else ran, each twice: two Hard computers 71 to 97 in full and 376 to 467 in macro mode, a plan against Medium 91 to 118 and 623 to 653, two plans 176 to 229 and 810 to 927. So it is four to seven times as fast, five in the middle. On another machine it was five to nine, seven in the middle, when attackers did not yet take a place each, which costs 8 of 100. **Twenty times, which was the aim, it is not.** No single thing is left that costs much: a third goes to what units decide, an eighth to who is where and touches whom, a tenth to ways, and the rest is spread over everything else. Most of that comes by the second and not by the step, so longer steps hardly help: three a second are a fifth quicker than five, and have only 60 to 65 of 100 pairs in the right order. To end a match as soon as one has three times as much as all others (`over=3`) changes the order of plans as little as chance does, and saves no more than a tenth.

### What it gets right, and what not

- **In the right order:** plans that differ much in what they build, how much they earn and when they attack. Each match by itself goes another way; only many say something.
- **Not as large as it is:** a plan that attacks a computer wins less often than in full matches (against Medium the plans made 8 points of 100 in macro mode and 13 in full). Read who is in front, and not by how much.
- **Too good in it:** whatever has to hit somebody who drives away, and slow missiles that are shot down in full matches. **Not good enough:** quick guns in their first half second, and the heaviest cannons.
- **Hands are not in it:** to dodge, to crush with care, to pull back who is hurt. A plan that lives by them looks worse than it is, or better.
- Ask for differences that are large. With 8 matches a plan 15 points of 100 are chance; with 100 it is 5.

`tools/watch/states.sh macro` plays all twelve armies on eight maps with 10 and with 5 steps, for whoever changes a rule: a number of steps a second below 30 is easily forgotten (`steps / 30` is 0). `rust/logic/tests/macromode.rs` holds guns, clips, shells, missiles and driving against 60 steps without the game's files, `air.rs` beside it a sortie, and `computer.rs` what workers bring.
