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

says of how many pairs of plans both have the same one in front. What stands in `to=` is not played again, so more matches are added by a larger `matches=`.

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

- **Who drives or walks** is put along his way twice a second. He turns first, and nobody is in his way. Aircraft fly as always. Who can run over somebody runs over whom he meets.
- **A shot** is counted from when it was due: several are fired in one step where a gun is that quick. What flies stays at the muzzle for as long as its way takes, and is then with its victim, or where he stood if it does not follow him. Nothing shoots it down or leads it away.
- **Computers and scripts** have their turn once a second, and nobody looks around for an enemy more often than that.
- The ground for ways is made anew once a second, nobody takes a place away from another one, and debris and other things that are only seen are not there.
- There are no recordings.

## How good it is

**Plans.** Fourteen plans, from a rush to side income alone, played 2,688 matches in each mode: eight of each plan in each of 24 cases, which are pairings of the three armies on three maps, half of them against Medium and half against one of the plans. Of 492 pairs of plans that the full matches tell apart (by more than twice what chance makes) macro mode has 444 in the same order: **90 of 100**, where chance alone would give 50. Of all 1,314 pairs, also those that full matches can hardly tell apart, 80 of 100.

**Fights and money.** Of 324 fights by chance that one side clearly leads, twenty a side, macro mode names the same side in 296; at 30 steps a second it is 316 (`door try steps=60 against=5`, and `kinds=yes` says of which units it thinks too well or too little). What ten units of all kinds do to others in ten seconds is the same within 4 of 100. What an army earns in 3, 6 and 9 minutes is the same within 3 of 100.

**Speed**, by the time of one processor on the same machine, which had other work too: two Hard computers played 74 seconds of the game in a second with 60 steps and 512 in macro mode, a plan against Medium 128 and 673. So it is five to eight times as fast, and not yet twenty: what costs by the second and not by the step (decisions, ways, who is near, what is built) is two thirds of what is left.

### What it gets right, and what not

- Money, building, training, ways, what is seen, who beats whom in a fight without hands, when an attack comes: as in full matches, but for chance. Each match by itself goes another way; only many say something.
- **Too good in it:** whatever has to hit somebody who drives away, and slow missiles that are shot down in full matches (Tomahawks, Scud launchers). **Not good enough:** quick guns in the first half second (Humvees, Quad cannons by some 15 of 100), and nuclear cannons.
- **Hands are not in it:** to dodge, to crush with care, to pull back who is hurt. A plan that lives by them looks worse than it is, or better.
- Ask for differences that are large. With 8 matches a plan 15 points of 100 are chance; with 100 it is 5.
- Three steps a second are a little quicker than five, and worse.

`tools/watch/states.sh macro` plays all twelve armies on eight maps with 10 and with 5 steps, for whoever changes a rule: a number of steps a second below 30 is easily forgotten (`steps / 30` is 0). `rust/logic/tests/macromode.rs` holds guns, clips, shells, missiles and driving against 60 steps without the game's files.
