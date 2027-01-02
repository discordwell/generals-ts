# The levels of computer players

A computer player can be Easy, Medium, Hard or Brutal. What makes one stronger is not only how it plays: **the original's computers are given money that nobody has earned, Hard the most, and neither the game nor its manual says so.** Here it stands:

| | Is given, beside what it earns | Sees |
|---|---|---|
| **Easy** | about a twentieth on top of it | where your buildings stand, without having looked |
| **Medium** | about a tenth on top of it | the same |
| **Hard** | about as much again, and more than that in the first ten minutes | the same |
| **Brutal** | nothing | only what its own soldiers and buildings see |

- All of them begin with the same money as you.
- **The money** comes from the scripts of each side in the game's own files, at set times, and for a second base, a supply drop zone or a superweapon besides. So it is the same by the rules Original and Optimized, and in both engines. Counted in the Rust engine where it is paid out, two of one level against each other, all twelve armies on three maps for two with few, middling and many supplies, 72 players of each level: after ten minutes Hard had earned 35,000 and been given 57,000, Medium 35,000 and 5,000, Easy 25,000 and 1,300; after twenty, or when the game was over, Hard 74,000 and 83,000, Medium 62,000 and 6,700, Easy 34,000 and 1,600. It differs much between the armies of Hard: 45,000 to 96,000 in ten minutes.
- **The sight:** these scripts ask what an enemy has and how much of it stands in a place, and their superweapons and generals' powers go to where his buildings are worth the most, all without a look through the fog. By the rules Optimized with more than eight players their armies go only for what they have seen; what the scripts ask stays.
- **Brutal** is not the original's. Only the engine in Rust has it, by the rules Optimized (`rust/computer/src/brutal.rs`); anywhere else it plays like Hard and is given what Hard is given, and whoever chooses it there reads so.

## How much stronger each one is

Won of 100, by the rules Optimized, on 2 January 2027 at `5a0473899`, before repairs number 11. Behind each number stands how far it may be off by chance: in two of three cases it is less.

| | One against one | In wars of sixteen, eight of each level |
|---|---:|---:|
| **Hard against Medium** | 97 ± 1 (278:5, 5 open after an hour) | 77 ± 4 (99:29) |
| **Medium against Easy** | 99 ± 1 (285:2, 1 open) | 95 ± 2 (122:6) |

- **One against one:** all twelve armies against all twelve on twelve maps for two, both seats, 288 battles each. Hard has won after 14 minutes in the middle, Medium after 9. Every army wins at least 21 of its 24 battles, and on every map too the higher level is far ahead.
  `node judge/levels.ts GAME --levels HM --maps 12 --games 2`
- **In wars of sixteen** everybody is against everybody, so one level cannot beat the other: each army is there twice, once for each level, and the one of the two that lives longer has won, or that has more when 40 minutes are over. 16 wars each on two of our maps, all twelve armies. Alive at the end were 60 of 128 Hard ones and 13 Medium ones, and 51 Medium ones and no Easy one.
  Between Hard and Medium less is settled there than in a duel, since a strong neighbour counts as much as one's own level. `node judge/melee.ts GAME --map Reedwater --count 16 --levels HM --sides 2,2,3,3,4,4 --seeds 1-8 --minutes 40 --pairs -- deal=yes steps=30`
- **In wars of 64,** 32 of each, it goes the same way: of two such wars 59 Hard ones and 46 Medium ones lived after ten minutes, 51 and 15 after twenty, 35 and 2 after thirty.

# Brutal

## What it may, and what not

It gives the orders that a player can give, at most once a second to one and the same thing.

- **No money from nowhere.** The scripts of the other levels give them money, Hard the most of all; those of Brutal do not run. It has what its trucks, its oil and its other buildings bring.
- **No sight through the fog.** It knows of an enemy what one of its own has seen, where and when that was, and forgets a soldier after two and a half minutes (`known.rs`). Two things a map shows to everybody: where players may begin, and where supplies and oil lie. How much is left of them, and who has them, it learns when one of its own gets there.
- **No faster hands.** It thinks and gives its orders in one step of each second.

`rust/start/tests/brutal.rs` holds all three.

## How it plays

- It gathers first: whoever gathers has brought what he has cost after a minute or two.
- **It goes for oil before its first factories.** As soon as its barracks stands a soldier who can take a building walks to each well that it may hope for, the nearest first and up to five at a time, while the general still learns how, and waits beside it. So it has its first one after two minutes and ten seconds, where it had it after three or four, and what it holds the other one has not.
- It attacks when it is a quarter stronger than all that it knows of an enemy, guns where it goes counted once and a half, and goes home when what stands against it is much more. What it knows is half to two thirds of what he has, so that is early: in the third or fourth minute for the first time against most, and later against whoever keeps his soldiers together.
- It trains what is best against those whom it has seen, and against whoever has taken the most from it (`worth.rs`). It knows no thing by its name and asks each for its weapons, armour and price, so it plays all twelve armies and those of a pack.
- It says who shoots at whom, and whoever can lock his rockets on to a vehicle does so: he reaches farther then and fires twice as fast. Left alone no soldier does that by himself.
- It buys an upgrade when that is worth more to its soldiers than it costs, repairs what is hurt, and uses what its general has learned where it knows the most of an enemy.
- It raids (`raids.rs`): a few quick ones go for what an enemy lives on where he leaves it open.
- When it knows no building of an enemy any more, its soldiers part and look through the whole map.

Its numbers stand in one table, each with what it means: `rust/computer/src/ways.rs`. A nation can have some of its own.

**Raids** (`raids.rs`). A party of two or three quick ones stays at home between raids and guards it. It goes for supply centers, power plants, oil and who gathers where it is the stronger one by all that has been seen, round whoever is on the way, and turns round when it finds more. Two parties never go to the same place, and nobody goes when less than 1,000 in soldiers and guns would stay at home. Two to four times in a battle one sets out, half of them before minute 8, and seven of ten turn round. All twelve armies, 144 battles in each run, held against the same without raids, in points of 100:

| | Who waits | Who presses | Hard |
|---|---:|---:|---:|
| As Brutal played on 2 January before sunrise | -1 ± 3 | +2 ± 4 | -4 ± 3 |
| With oil sooner and the numbers of `ways.rs` | +10 ± 3 | +1 ± 3 | -1 ± 3 |
| The same, other beginnings, and never the last ones from home | +4 ± 3 | +4 ± 2 | -4 ± 3 |
| The same on the closed maps | +1 ± 3 | 0 ± 3 | -4 ± 3 |
| As it landed, open maps, other beginnings | +11 ± 3 | +14 ± 4 | +1 ± 3 |

All five runs together: +5 ± 1 against who waits, +4 ± 1 against who presses, and -2 ± 1 against Hard, most of that with China (-4 ± 2), whose quick ones are missing in its attacks. The runs differ by more than chance alone would have it, so the size is not sure. Raids are good against who plays as people do and cost a little against Hard, if anything. They are on since they are for people: whoever is raided sees the trucks burn at his second supply place. No person has played against them yet. The one who waits and the one who presses do not raid, so they stay what Brutal is measured by. `--ways RAIDS:0` plays without.

What a raid would be worth if it cost nothing: when Hard loses one thing of a kind every so often without a fight, each supply center brings Brutal some 5 points of 100, each power plant 4 with China and 2 with America, each dozer as much, and who gathers 1 or less. From the GLA nothing of this is worth anything: its houses stand up again by themselves, and it lives by its army. But to send whole attacks, a general's strikes and superweapons at just these things brought nothing either (-1 ± 3 and -2 ± 1 in 144 battles each).

**Among more than eight** (`rust/computer/src/many.rs`) every neighbour goes for the weakest of his, and that was Brutal: Hard has guns in its first minute and, from its scripts, twice the money in the fourth. So

- it has guns from the first minute on, five for each minute until there are forty: to whoever looks for somebody weak they count as much as soldiers, and where they stand they take two for one. Most of them are houses out of which its rocket men shoot, where its side has such a house: those take five for one, and for a seat that is free somebody is trained before all others. Who belongs to no army defends the base beside them, against whoever is nearer to it than to his own, and comes back,
- it earns first, and that is worth more than any gun: of what was tried on 2 January nothing brought more than the second supply center at once and the third soon after, and learning to take oil as soon as the first truck drives. Four soldiers at a time go for oil,
- supplies last for a quarter of an hour. So from the fifth minute on it buys what earns without them, as long as one more gives back more than it costs, and first what has to stand before it; the share for that grows with each minute (`wealth.rs`). Money that lies there becomes factories, and then superweapons,
- no army of it sets out by the clock, as those of the other levels do after three minutes, but when it has half as much again as the one for whom it goes: nobody gives it the money for another one,
- whoever has lost the building that makes his dozers puts it up again before all else.

Where its numbers differ from those for eight and fewer they stand in a table of their own (`AMONG_MANY` in `ways.rs`): leaving a fight, standing at the edge of the base and better armor make it stronger against one opponent and weaker here. They were found in another way than those: in 1,100 wars of four Brutal ones among twelve of Hard each Brutal played by numbers drawn by chance, and least squares over all 4,500 lives say what each number brings.

It goes by its own plans all through; `growth.rs` builds more bases beside them, and `war.rs` leads its armies, as those of all ([rust.md](rust.md)). That one knows how much somebody has, though not where, as long as nobody has seen it.

**What was tried and stays off** (`ways.rs` has a switch for each, and `judge/levels.ts --ways` sets it):

- **Who reaches farther and is faster keeps his distance** (`HAND`, `crews.rs`), as people lead a group of fast vehicles out of which soldiers shoot: it stands where it reaches the others and they do not reach it, drives back as they come, and shoots at one of them until he is gone. It gets some forty orders a minute, each to all of it or a part. In small fights against the same money of slower vehicles it takes 97 of 100 of them and loses 28; without it the group takes 55 and loses 97. The GLA's rocket buggies and battle buses gain by it as well: together with its technicals, out of which nobody shoots, they lose 39 in place of 60. Beside buildings and guns of its own three quarters of that are left.
- **Who can shoot out of a vehicle rides in it** (`RIDE`, `rides.rs`).

  In whole battles both lose. With the distance kept, 120 battles of all twelve armies against each of five: America's four -7 ± 3 of 100, China's -2 ± 3, the GLA's 0 ± 3, in all -3 ± 2, against the one who waits -5 ± 4, against the one who presses -4 ± 4 and against Hard -1 ± 4, and at minute 10 2.7 ± 0.9 of 100 less of all that stands. Led so only when he reaches farther by 60 (`LONGER:60`): 0 ± 3 against Hard, 224 battles of America and the GLA. Plain America, 112 battles each, wins 41 of 100 against Hard as it is, 33 with the distance kept and 7 with riding too, and against the one who presses 58, 50 and 45, each ± 5. A soldier who rides cannot lock his rockets on to anybody, and that is half of his fire and much of his reach; and in a whole battle most of the others shoot at buildings and do not come for the vehicles. Whether it is worth more against people, who do come for them, nobody has measured.

- **One who works unseen** (`UNSEEN`, `unseen.rs`). Who hides by nature and can lay a charge beside a building in a few seconds goes alone for what an enemy lives on: round whoever finds the hidden, as far as it has seen them, also those of whom it learns while he is on his way; from one house to the next, and off for a while when he has been found. What he needs to be trained is built from the fourth minute on, but only while three houses or more are open to him. This changes the four of America, and hardly the Demolition General (-2 ± 1). In points of 100 that America wins more with him, 96 battles of its four armies against all twelve in each run. The closed maps had been played on once before with an earlier form of him:

  | | Who waits | Who presses | Hard | Hard without gifts | Medium |
  |---|---:|---:|---:|---:|---:|
  | Closed maps | +9 ± 3 | +5 ± 4 | -4 ± 2 | -3 ± 2 | -2 ± 3 |
  | Open maps | +7 ± 3 | +5 ± 3 | -1 ± 3 | | |
  | Open maps, other beginnings | +7 ± 3 | -2 ± 3 | -4 ± 3 | | |

  He takes four to six houses in a battle from the two who play as people do, and two from Hard, whose base is full of guns that find him, and whose armies come just when he is paid for. So it is for Brutal as soon as it can tell who waits; against who presses it is not sure that he brings anything. Who needs thirteen seconds for a building, and captures it, is seen in that time and does not come away.

**What was tried and thrown away,** each in 112 whole battles against Hard, of China's four armies if nothing else is said, held against the same without it:

- **Who waits at home waits nearer to where others come from:** at the edge of its base (`RALLY:1`) -2 ± 4 of 100, half as far again outside -4 ± 4.
- **Each group of others at its houses gets as many as beat it, and whoever is on his way elsewhere turns:** 0 ± 3. While a wave stands at its houses 22 of 100 of its own soldiers near by shoot, and 49 of the others. Most of the rest are on their way, and with this 26 shoot.
- **Guns from the second minute on,** up to six: -16 ± 4, and -11 ± 4 where they stand farther out. What they cost is missing among the first soldiers. That is so with China alone; among more than eight players early guns are what keeps Brutal alive.
- **Guns where others have come to its houses before,** with the GLA's four armies: -3 ± 2. While a wave stands there one of its guns reaches it in 17 of 100 seconds, and with this in 14.
- **Quick guns on wheels count three times only against men and aircraft,** not against tanks: -2 ± 3, and America against the GLA -1 ± 3, though these vehicles take .3 to .6 from tanks for 1 that they lose.
- **One man who can capture goes for a house that nobody guards, and it is sold then:** of 145 who went two came to it, in 216 battles against three of the computers; the others fell just before it or on the way. Nor do soldiers of an army capture a house beside them sooner than the rest have broken it.
- **Houses full of men with rockets before the supply center that is nearest to an enemy, by the second minute,** with China against the five armies that beat it most (the GLA, the Toxin and the Demolition General, the Laser and the Tank General): three of them -21 ± 5, two -21 ± 5, one -16 ± 5, one that is not built again when it has fallen -12 ± 5. The one is full at 2:42 in the middle, just before the first wave, and costs some 2,000 that the first soldiers lack. A third supply center in place of the second barracks brings 2,900 more by the fifth minute and -3 ± 5.
- **Soldiers go only where the guns that they know fall soon enough for what these take, round all others, and get out when they are too few:** +3 ± 5, China against the four of the GLA, and +4 ± 5 when nobody of them shoots while they get out. Without it guns take 14,600 of China's soldiers in such a battle and lose 1,350; with it still 10,100.
- **A share of the money for vehicles that reach farther than an enemy's guns: not really tried.** With it China won 47 of 112 as without it, and plain America 31 and 29 of 60 in place of 30. But the building that they need stands in the ninth minute or never, when most battles are decided, so hardly any were trained: of China's soldiers two in a hundred by their price, and with America one in every third battle. In small fights at a base with guns they take two to nine times what they lose, where all others lose more than they take. What a real share of them would do is open.
- **Flame tanks lay fire on the ground before men who come,** by the button that a player has for it: in 240 small fights never better than their own flame, wherever it is laid, so no whole battles were played.
- **No guns at all:** -4 ± 6 against Hard, -2 ± 6 against the one who waits, +3 ± 6 against the one who presses; the first one not before the tenth minute -2 ± 6. Nobody out before 6:30 and no guns: -14 ± 6.
- **An order of first houses,** three supply centers before the barracks, then the factory, and two flame tanks as the first ones out of it: -7 ± 6, and without guns besides -1 ± 6. It brings 2,400 more by the fifth minute, and a third fewer soldiers stand there at the third.
- **The second supply center nearer to its own base,** since most of who gathers and is lost falls at one that lies toward the other: no farther than .9 of the way that he has to it -9 ± 6, .7 -13 ± 6. Until the seventh minute 1.15 of them fall in a battle, and in 70 of 112 battles none.
- **Who builds and who gathers counts more when soldiers choose whom to shoot at:** -2 to -4 ± 1, 240 battles each in macro mode.

- **It asks whom it has before it:** whether he breaks himself on it or waits, by what of his has fallen at its houses from the fourth minute on, and against one who waits it strikes only when it is stronger. In 168 battles of all twelve armies each against the one who waits +1 ± 4, against Hard -5 ± 4. At minute 5 of Hard's 1,400 have fallen there in the middle and of his who waits 450, but a quarter of Hard's armies has lost less than 300 and a quarter of the others more than 1,650: by then one cannot tell, and the strike that costs the battle has set out before.
- **An army goes round the guns that it knows** instead of straight to where it is sent: -5 ± 4, three times in three. It comes later and deeper into the base.
- **Who stands in poison or in a fire steps out of it:** -4 ± 3 in 1,500 battles of all twelve armies. While he walks he does not shoot.
- **Who stands beside the hole of a fallen house of the GLA ends it first:** 0 ± 4, 180 battles against the GLA. Most holes end under the same fire anyhow.
- **More who gather with America:** nothing. One after the other loads at a pile, and two aircraft keep it busy.

**Where a battle is decided:** between minute 3 and 10. Of 1,080 battles against Hard it won 52 of 89 when at minute 10 it had .8 to 1.25 times of what Hard had, houses and all, 70 of 74 when it had more, and 65 of 675 when it had less. Nothing is missing at the end: whoever is ahead ends it. But what makes one larger at minute 10 need not win.

## How strong it is

`node judge/levels.ts GAME --levels BH --maps all --steps 30`, without a picture, until one has won or an hour is over: all twelve armies of Brutal against all twelve of Hard, on all 23 maps for two, with both seats, 138 battles for each army, on 2 January 2027 (aefa1901d). Behind each number stands how far it may be off by chance: in two of three cases it is less.

| Brutal with | Won : lost | Of 100 | Takes for 1 lost |
|---|---:|---:|---:|
| America | 69:66 | 50 ± 4 | 1.71 ± 0.07 |
| Superweapon General | 68:67 | 49 ± 4 | 1.76 ± 0.08 |
| Laser General | 76:57 | 55 ± 4 | 1.63 ± 0.07 |
| Air Force General | 72:60 | 52 ± 4 | 1.68 ± 0.06 |
| China | 58:75 | 42 ± 4 | 1.45 ± 0.05 |
| Tank General | 82:53 | 59 ± 4 | 1.71 ± 0.09 |
| Infantry General | 65:69 | 47 ± 4 | 1.47 ± 0.06 |
| Nuclear General | 45:91 | 33 ± 4 | 1.20 ± 0.05 |
| GLA | 97:36 | 70 ± 4 | 1.64 ± 0.06 |
| Toxin General | 105:28 | 76 ± 4 | 1.70 ± 0.07 |
| Demolition General | 95:35 | 69 ± 4 | 1.65 ± 0.07 |
| Stealth General | 94:34 | 68 ± 4 | 1.69 ± 0.07 |
| The four of America | 285:250 | 52 ± 2 | 1.69 ± 0.04 |
| The four of China | 250:288 | 45 ± 2 | 1.44 ± 0.03 |
| The four of the GLA | 391:133 | 71 ± 2 | 1.67 ± 0.03 |
| **All** | 926:671 | 56 ± 1 | 1.60 ± 0.02 |

**So it beats Hard,** 926:671, without the money that Hard is handed. A night before it was 320:743, 30 of 100. On the nine maps by which nobody had chosen anything it won 57 ± 2, and on the others 55 ± 2. "Takes for 1 lost" is in money, units and buildings together. With Hard these armies are as strong against it:

| Against | Won : lost | Of 100 | Takes for 1 lost |
|---|---:|---:|---:|
| America | 113:23 | 82 ± 3 | 2.63 ± 0.12 |
| Superweapon General | 47:86 | 34 ± 4 | 1.22 ± 0.04 |
| Laser General | 89:49 | 64 ± 4 | 1.85 ± 0.08 |
| Air Force General | 122:16 | 88 ± 3 | 2.57 ± 0.20 |
| China | 82:44 | 59 ± 4 | 1.67 ± 0.05 |
| Tank General | 76:60 | 55 ± 4 | 1.60 ± 0.06 |
| Infantry General | 40:78 | 29 ± 4 | 1.79 ± 0.06 |
| Nuclear General | 74:59 | 54 ± 4 | 1.47 ± 0.06 |
| GLA | 66:68 | 48 ± 4 | 1.36 ± 0.04 |
| Toxin General | 49:89 | 36 ± 4 | 1.12 ± 0.04 |
| Demolition General | 77:58 | 56 ± 4 | 1.38 ± 0.05 |
| Stealth General | 91:41 | 66 ± 4 | 1.75 ± 0.06 |
| The four of America | 371:174 | 67 ± 2 | 1.80 ± 0.05 |
| The four of China | 272:241 | 49 ± 2 | 1.65 ± 0.03 |
| The four of the GLA | 283:256 | 51 ± 2 | 1.38 ± 0.02 |

**No American general is the weakest any more:** 49, 50, 52 and 55 of 100 cannot be told apart. The night before all four stood at 10, plain America and the Superweapon General at 7. What is missing now is China: the Nuclear General, plain China and the Infantry General are below half. Much hangs on the map: on one of the 23 it wins 11 of 100, on another 90.

**What made the difference in a day,** each held against the same Brutal without it, most of it on maps by which nobody had chosen: America's rockets lock on to vehicles (12 > 29 of 120 battles with plain America); oil before the first factories (22 > 45 of 100); numbers out of some ten thousand battles (31 > 42); every house gets its men, and no point of a general goes to a power that is not his (40 > 48); and it strikes when it is stronger (+2.5 ± 1.0). Three of these were plain faults.

**With the wells** (since 2 January 2027). On the nine maps for two by which nothing had been chosen, 288 battles, all twelve armies against all twelve of Hard, and the same 288 by Brutal as it was before:

| Against Hard | Before | With the wells |
|---|---:|---:|
| The four of America | 13:78 | 35:57 |
| The four of China | 19:71 | 36:56 |
| The four of the GLA | 31:57 | 59:31 |
| **All** | **63:206** | **130:144** |

Each of the twelve wins more often than before. Against the one who waits 97:45 in place of 61:78, the one who presses 103:40 and 73:70, Medium 125:15 and 105:36 (144 battles each, on the other twelve maps). **How much it is hangs on the map:** on those twelve, where fewer wells lie, some 15 of 100 more against Hard and not 23. And the nine are hard ones: before, it won 22 of 100 there, and 30 on those twelve. By minute 5 it has earned 24,000 in place of 18,600, and Hard 1,200 less.

**A number that is won on the maps by which one has chosen is too high,** by some eight points of 100. So the maps for two fall into two lists that never touch (`mapsOf` in `judge/duel.ts`): one tries and chooses on `--maps open`, and plays once on `--maps closed` when a setting is finished.

**Who does not see what hides does not end a battle.** Of 1,080 battles of the night before 17 were open after an hour. In eight of them Brutal stood there with 105 to 627 soldiers before the last houses of somebody who had nobody left, and all eight were against the Stealth General, whose houses hide. `finders.rs` mends that, since 2 January 2027: a house that has hidden again is known until it is seen to fall, soldiers shoot at its place, and somebody who finds what hides goes with an army of fifteen and more. Of 96 battles against that general Brutal won 44 with it and 28 without, and 3 were open in place of 14.

**Against others.** Who only learns to beat Hard, which is handed money all the time and sends it in one team after the other, learns to wait for somebody who breaks himself on him. A person does not do that. So there are two more computers that no menu has, for programs that measure. They are made of the same parts as Brutal, have no more money and no more sight, and differ in the numbers by which they play (`Manner` in `ways.rs`): one **waits**, grows as fast as it can behind its guns, looks, and comes after the twelfth minute with all that it has; the other **presses**, comes early with few and does not stop. 96 battles each, all twelve armies, with the Brutal of the first hours of 2 January; how the newest one stands says the table from night to night:

| | Won : lost | Takes for 1 lost |
|---|---:|---:|
| Brutal against the one who waits | 37:54 | 0.71 |
| Brutal against the one who presses | 53:43 | 1.10 |
| Brutal against Hard without the money that its scripts hand it | 87:6 | 1.54 |
| The one who waits against Hard | 23:70 | 1.48 |
| The one who presses against Hard | 36:60 | 1.16 |
| The one who waits against Medium | 73:20 | 1.43 |
| The one who presses against Medium | 64:32 | 0.94 |

**How it plays beside people:** with `--write FOLDER` judge/levels.ts writes each battle down second by second: who stands where, in what, who hurts whom and who falls by whom. `node judge/port.ts ... --watch FILE` writes the same lines of a recording of people. So one can ask both the same questions: when the first gun stands, how many gather, when somebody goes out for the first time and with how much, who sits in a house and who walks.

**On maps by which nobody has chosen,** the nine that `--maps closed` names: all twelve armies of Brutal against all twelve of Hard, 324 whole battles with each row's numbers and the same ones for both (2 January 2027). The newer numbers are out of some ten thousand battles on the open maps, in which each of some forty numbers was drawn by chance out of two, so that one battle says something of all of them. What they change: it builds its first vehicles half a minute sooner and a second barracks late, waits at the edge of its base and not in its middle, builds up to eight guns and of these first those out of which men shoot, buys the armour that would have kept away what has hurt its soldiers lately, and sends one more to gather only where he costs little. Who is called home out of a fight comes home.

| Of 100 against Hard | The four of America | The four of China | The four of the GLA | All | Takes for 1 lost |
|---|---:|---:|---:|---:|---:|
| With the numbers before | 26 ± 4 | 27 ± 4 | 41 ± 5 | **31 ± 3** | 1.22 ± 0.03 |
| With the newer ones | 34 ± 5 | 30 ± 4 | 61 ± 5 | **42 ± 3** | 1.34 ± 0.04 |

And behind that, in 324 other battles on the same nine maps, as it was with these numbers and with three things more: every house out of which men shoot gets its men, where only the first one got any; its general learns only what stands in his own menu, where three of his eight points had gone to powers that only another general can use, and keeps a point that could only buy something of little use until it buys a strike; and with the GLA 30 of 100 of what goes to men on foot goes to riflemen beside those with rockets.

| Of 100 against Hard | The four of America | The four of China | The four of the GLA | All | Takes for 1 lost |
|---|---:|---:|---:|---:|---:|
| Without the three | 31 ± 4 | 31 ± 4 | 57 ± 5 | **40 ± 3** | 1.30 ± 0.03 |
| With them | 40 ± 5 | 42 ± 5 | 62 ± 5 | **48 ± 3** | 1.45 ± 0.04 |

In the first table both rows take their wells as soon as they can. On the open maps, where the numbers were chosen, the same step is from 47 to 58, with the three plain armies alone.

**What it lacks most, by gifts:** in 2,700 battles each of fourteen things was given to Brutal or not, by chance. In the mean of all, guns of Hard that harm nobody are worth 16 points of 100, soldiers half as fast again 16, supply centers that nobody can harm 15, a third less harm in its own base 12 and elsewhere 13, 15 of 100 more money 6, who gathers or builds unharmed 3 each. Training in half the time is worth 1, and to see the whole map nothing: what it knows is not what it lacks.

**From night to night,** the newest Brutal in 96 whole battles against each of the five, all twelve armies with both seats, on four of the open maps by lot and with other beginnings each night. Won of 100, each ± 5:

| | Hard | Hard without gifts | Who waits | Who presses | Medium |
|---|---:|---:|---:|---:|---:|
| 2 January 2027, before sunrise | 54 | 94 | 31 | 58 | 83 |

**To strike when it is stronger and not always** (`CAUTION`, `PATIENCE`, `COURAGE`) was held against the same Brutal without it five times, 240 whole battles each, three times on open maps and twice on the closed ones: in points of 100 +2.5 ± 1.0 in all, against Hard +2.7 ± 2.4, against the one who waits +4 ± 3, the one who presses +3 ± 2, Medium +1 ± 1; with America's armies +1 ± 1, China's +5.5 ± 1.7, the GLA's +3 ± 2. It takes 1.3 for 1 in place of 1.15. To ask for more than twice what it knows is worse with the GLA.

**Before a change of Brutal comes in,** `node judge/gate.ts GAME` holds it against Brutal as it was, and both against these five: Hard, Hard without gifts, the one who waits, the one who presses, and Medium. Of several it first takes the one of whose side the most stands at minute 10, and then plays whole battles. It comes in when it is better in all together and worse against nobody. `--ways "HOLD:5;HOLD:8,GUARDS:1"` tries numbers in place of those of `ways.rs`, so many sets as one likes, and the best of them goes on to whole battles. It plays on the open maps, and with `--closed` on the others, once, when a piece is finished.

**What it costs,** scripts and turns of all computers together in each step, in milliseconds of one processor, at 60 steps a second (`plans=yes`, or `--costs` of the gate; the first ten minutes of the war of 64, twenty of the others):

| In one match | Brutal | the longest step | Hard | the longest step |
|---|---:|---:|---:|---:|
| 2 | 0.06 | 2.7 | 0.08 | 1.7 |
| 8 | 0.25 | 12.1 | 0.41 | 6.2 |
| 64 | 4.2 | 26 | 3.5 | 25 |

Brutal thinks once a second, each at a moment of its own. Among two and eight most of it is choosing what to buy, and among 64 two fifths of it is looking at who can be seen. What is added to it may not make 64 of them dearer than 64 of Hard.

With the three plain armies, 90 battles on the first five maps, Brutal won 61:25 against Medium (America 13:14).

In games of sixteen, eight of each level, each against all, it holds its own late, if it lives. Twelve games of an hour on three maps that had never been played while its numbers were chosen, of 96 of each level; what it has is its share of what both have together, where 50 of 100 would be as much as Hard:

| | 10 min | 20 | 30 | 40 | 60 |
|---|---:|---:|---:|---:|---:|
| Brutal alive, of 96 | 88 | 56 | 33 | 19 | 14 |
| Hard alive, of 96 | 96 | 89 | 73 | 49 | 27 |
| Brutal has of all soldiers, guns and buildings, of 100 | 33 | 30 | 27 | 31 | 36 |
| Brutal has earned, of 100 | 47 | 37 | 32 | 32 | 37 |
| The same a day before: has | 34 | 16 | 11 | 6 | 5 |

At the end a Brutal computer was the largest of all in six of the twelve games, and a day before in none. Against Hard without the money of its scripts it has 77 of 100 all through.

That was the version of the morning of 2 January. What came in the course of the day was held against it where it is hardest, four of Brutal among twelve of Hard, sixteen games of 25 minutes on four maps: 50 of 100 are alive at the end in place of 39, and the four have 17 of 100 of all soldiers, guns and buildings in place of 8, where 25 would be as much as Hard.

**Alone among fifteen of Hard it falls within the first quarter of an hour.** Each of them goes for the weakest in reach, and in the second minute that is the one to whom nobody gives money: three or four of them come between the third and the fifth minute, each with an army for which it cannot have paid by then. It is being worked on.

`node judge/melee.ts GAME --map Meridian --count 16 --levels BH --sides 2,2,3,3,4,4 --seeds 1-4 --minutes 30 --to FOLDER --falls 10 -- steps=30 falls=yes deal=yes` plays such games, and tells how each level stands from minute to minute and how the first ten fell.

**It is not yet what it is meant to be,** which is eight of ten against Hard and no side below half. More money alone is not the answer: a third and a fourth center at once earned 3,000 more by minute 10 and won nothing. Measure on battles that nobody has turned a number on.

# How they lose their soldiers

A computer player that feeds its soldiers in one by one loses more than it has to. `rust/losses` counts how, in money, and `judge/levels.ts` says it under its tables:

- **Strays:** which share of its soldiers fell while less than a fifth of its army stood within reach of the fight. Within reach is 400, or one and a half times as far as its weapon shoots; those who have just fallen there count too, and so does all that the army has lost in the last three minutes.
- **By ones and twos:** the share that fell with at most two others of the army within reach. In a war of many this says more: an army of two hundred on three fronts falls by companies of twenty, which are strays by the first number and none by this one.
- **Takes for 1 lost:** all that went by its shots, over all that it lost.

**Two players,** plain armies on both sides, all 23 maps for two, 1,035 battles, 30 steps a second:

| | Strays | until minute 10 | from then on | By ones and twos | Takes for 1 lost |
|---|---:|---:|---:|---:|---:|
| Hard | 53.0 | 42.3 | 64.6 | 33.1 | 0.67 |
| Brutal | 19.4 | 14.7 | 25.4 | 5.1 | 1.36 |

Hard is the original's here and stays so. These battles are of the evening of 1 January 2027: older than the lock of America's rockets and the other numbers by which Brutal plays now. **Brutal does not win by gathering more:** 21 sets of numbers that say when a troop goes, with how much, when it turns back, when help follows and how many answer a raid won 25 to 34 of 100, in 207 to 1,035 battles each, where the numbers that it had then won 31 and 32. The best ones are no better than chance allows, and turning back from who is a little stronger (`COURAGE:0.8`) was the worst, also when its soldiers could leave a fight (`LEAVES:1`): 173 of 621, and with the courage that it had 192 of the same 621. With `LEAVES:1,COURAGE:0.5`, which turns back from who is twice as strong, 15.9 are strays and 4.6 fall by ones and twos, it takes 1.39 and wins 187 of those 621: as often, within chance. So that is not switched on. What does help is to send home who is hurt at once: when he had to stay in the fight until a third of his health was left, it won 50 of 207 in place of 67.

**Twelve Hard ones, everybody against everybody,** 16 wars of 35 minutes in macro mode: 57.0 of 100 are strays, 33.6 until minute 10 and 60.8 from then on, they take 0.94 for 1, and some 11 of 100 fall by ones and twos. Most of these strays are no single men who are fed in. Of whoever falls so in a marching army after minute 10 the middle one, in four of such wars, has 23 comrades beside him of 238 soldiers that his player has, and against them stands about as much: it is several fronts at a time.
