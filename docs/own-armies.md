# Each his own army in a mission

Two people, or three, play a mission of the campaign together, each with a base, money and units of his own, allied. (The other way, two to four people who lead one army, works in every mission and needs none of this.) No file of the game is changed: what a mission needs beside its map is a line of ours.

## What the map calls "the player" are two

A mission's map has one player of its own who is a person. Here he is **the first**, and the second comes beside him: same side, another color, allied with him in both directions, and to everybody else what the first is. The two are the **party**. Scripts only know the first, by his name, by "the local player" or by his
team. So each sentence of a script that means him is read for the party, by one table for all missions. Forty kinds of questions and thirty-five kinds of actions name him in all 41 maps together:

| What a script says of the player | What it means for two |
|---|---|
| he has lost everything; he has no factories any more; all of his team are dead | **both** have. Whoever has nothing left looks on, and may be given units; the mission goes on as long as one of them stands |
| how many he has, and whether there are fewer now: units of a kind, buildings, power, money, how much in an area ("at least 4", "fewer than 1") | **together**. Goals are reached together ("hold four bunkers"), and what the enemy does against many tanks he does when both together have so many |
| he has built, owns, has entered, has seen, has attacked, was attacked, has used a power, has researched | **one of them** has |
| he is outside of an area with everybody | **both** are |
| money, rank, points, sciences, what he may build, how he stands to others, what of the map he sees | **each** gets it, as much as the one would get |
| units that come for him, and what changes hands to him: reinforcements, freed prisoners, a captured base | whole teams, to **whoever has fewer** of what comes, so somebody who has lost his last one who builds gets the new one. Where they have as many of it, to whoever has less in all: a whole base to the one who has none. Somebody who builds is counted by all who build, of whatever side. He goes to whoever has the fewest of them also when the team by which he comes is another one's already: some maps send one for each that is lost, always by a team of one name. Only then **by turns,** the second first. A building that is handed over by itself goes to whoever has one of his own nearest to it, for else the supply center in the middle of one's base would be the other one's |
| somebody is sent to attack his team | one of them, and the next time another one |
| orders to a team by its name | that team, whoever has it |
| a question of a hero, a truck, a building by its name | as it stands: it does not ask whose it is. When a hero who must not die is dead, both have lost |
| the camera flies, the clock stands, a film, a text, a voice | for both, in the same step (docs of the crew) |
| won, lost | both |

**What the map has to gather** is so many times as much: each store holds for two what it held for one, so each can earn what the one alone could. Two robots that shared one's stores were both poor after twelve minutes, and the mission had no end. That was not enough by itself, for only so many trucks can load at one store: where
the map has none near the second base our line puts one beside it, like the one beside the first one's base and as full, and that one is then not doubled.

**Where the two have different sides,** as in the Challenge, scripts take the first one's for both: which opening is shown, which voice speaks. Some find it out by whose command centre he has, so the second one's is not counted there.

**What is one's already stays his.** Scripts give away a team by its name, and all others of that name go along; some bring a new one to whoever has lost one. If each time another one got it, one would lose what the other gets, and a new one would come for ever.

**Whose is it?** Each has what is his, and the friend may use what carries and shelters people:

| | |
|---|---|
| Tunnels | One net for both. Whoever goes into one of them comes out of any, and there is room for as many as in two nets. Each of the two can open each tunnel: he clicks on it and sends out one or all. Everything else with it, to sell it or to give it an upgrade, is for him who owns it |
| Transports, bunkers, palaces, and houses in which somebody sits | They take the friend's people beside one's own. Who sits in there stays his own player's, and he who owns the thing drives it and lets them out. What one has built stays his, also while only the friend's people sit in it; a house of the map is his whose people came in first |
| Power | Each has his own, and whoever has too little gets what the friend has to spare. So it does not matter who of the two has captured the plants and who has the weapon that needs them |
| What lies on the ground, money, salvage | his who drives over it |
| Money for kills | his who has shot, if he has the science |
| A vehicle that is hijacked, a car that becomes a bomb, one without a driver | his whose man got in |
| A house, a derrick, a base that is captured | his whose man has done it. What a script hands over goes by the table above |

The original lets nobody into the tunnels, bunkers and transports of an ally, and in all other games that is still so. In a mission it would shut the second one out: behind a surprise tunnel of the first one, on islands that only tunnels join, and where one ferry is all there is.

**Where the camera begins:** the map's own place, and after the opening scene each page goes to its own base.

**Computers of a mission** choose whom they fight among all who are their enemies, as in a skirmish. What their scripts send by a path of the map goes where the map leads it, and that is the first one's base. So the second one's place is chosen beside that path or before it where that is possible, and not behind the first.

**How hard it is:** each has as much as the one alone, and the enemy does not grow. What is asked of both together (above) makes his waves come sooner. How much easier that leaves it the robots will say; the host can take the next strength.

## The line of ours

For each mission the sign of its map, and for the second one:

- **where.** A point, for most missions nothing else;
- **a store** of his own beside it, where the map has none near;
- **what he begins with,** if it is not the usual. The usual is what his side begins a skirmish with, a command centre and somebody who builds, and the money that the first has. Where two bases have no room he has only somebody who builds. Where the first one has no base either he has nothing but his part of the people:
- **a place to bring supplies to,** as the first one's, where a mission begins with that and without money;
- **his part of the people.** Either whoever stands near his point when the mission begins, with the whole of the team he is in: so the two halves of a map go to one each. Or, as soon as the opening scene is over, of each kind of unit every second one. What there is only one of, a hero, stays the first one's;
- **whose place he takes,** in the three maps that have sixteen players, the most there can be: that of a player who owns nothing and does nothing there.

That is some 60 to 120 bytes for each mission in one file, `src/engine/ownarmies.ts`. The engine in TypeScript reads it and tells the one in Rust.

## All missions

Room: a circle of 300 around the best place for the second command centre. Of its 113 points 50 apart, at how many could a command centre stand? More than 50 is wide, 30 to 50 enough, 18 to 30 narrow. Distance: from the first one's command centre, or from where he begins. An army in the original's sense that a script leads at the player's side
is there in no mission: the allies that some maps have are people of an opening scene, or hold reinforcements until they are handed over.

**Verdict.** TWO BASES: one line, a point. ONE BASE FOR TWO: one line, the second has somebody who builds and builds beside the first. SHARED OUT: the first has no base or only units to begin with, so the second gets a part of them, by a few lines. NO: nothing to share.

### Zero Hour

| Mission | The first begins with | A second place | Stores near it | What its scripts ask | Verdict |
|---|---|---|---|---|---|
| USA 1 | a base, a dozen units | wide, 500 | none for either, he lives on what is dropped | lost when nothing is left; capture a depot, a station; a team comes in phase three | TWO BASES, and his drop zone with it: 2 lines |
| USA 2 | units from a carrier; who builds comes by air later | enough, far off on land | one | trucks must arrive; lost when nothing is left; seven teams come by air | SHARED OUT: teams by turns from the start, and each his own who builds |
| USA 3 | one hero; an ally's hero in the second half | no base in the mission | | lost when the hero dies | SHARED OUT: a hero each. The second waits for the half of it: poor for two |
| USA 4 | a dozen vehicles, two who build, all by air | wide, near where the first lands | small piles | oil derricks: how many both hold; six deliveries by plane | TWO BASES, begun from nothing: who builds and half of the vehicles each. 3 lines |
| USA 5 | a command centre, two who build, three cars | wide, 350, flat | the first one's, and more on the way | a clock that starts when the enemy's base is entered; lost when nothing is left | **TWO BASES, 1 line** |
| GLA 1 | 36 units, no base; gets one on the way | enough, but only once the road is open | one | lost when one certain car is gone | SHARED OUT: half of the bikes each, the base to the second. 3 lines |
| GLA 2 | a command centre, one who builds | narrow and 1,300 off; none near the first | one | capture two command centres, each with a power for each of them | ONE BASE FOR TWO, 1 line |
| GLA 3 | units on an island, no base at first | none | | islands one after the other; an enemy weapon to take and hold | SHARED OUT, 1 line: every second one of the people, and a tunnel each on the way to the next island, which are one net for both |
| GLA 4 | two teams in two halves of the map, no money | none, no base | | each half is lost by itself, each half is sent its own new people | **SHARED OUT as if it were made for two: a half each. 2 lines** |
| GLA 5 | units of three teams; who builds comes with them | narrow until the first base is taken, then the castle | piles | lost when nothing is left | SHARED OUT, 3 lines |
| China 1 | a command centre, two who build, seven tanks | wide, 330, toward the enemy | the first one's within reach, piles beyond | lost when nothing is left; won when the enemy has no factories; everything else is talk | **TWO BASES, 1 line. The simplest of all** |
| China 2 | a full base in the middle of four enemies | wide, 500, on two sides | one within 230, others at 360 | won when all four have no factories; posts to free; lost when nothing is left | **TWO BASES, 1 line. The best for two: four fronts** |
| China 3 | a command centre, two who build, a dozen tanks | narrow, 260; wide is only behind the enemy | one within 200 | destroy, capture; lost when nothing is left | TWO BASES close together, 1 line |
| China 4 | a full base | enough, 510 | one of his own at 430 | two clocks, won and lost; the enemy comes over a long way | **TWO BASES, 1 line** |
| China 5 | a full base | wide, 400 | two of his own | lost when nothing is left | **TWO BASES, 1 line** |
| Training | nothing | | | teaches one person | NO |

### The Generals Challenge

Eight maps, seven generals whom one fights and the last one. All begin as a skirmish does, with a command centre and one who builds at the map's only start, and all ask the same: lost when nothing is left, won when the general has no factories. The second takes **a general of his own choice**, with his colors, powers and voices.

| Against | A second place | Stores | Verdict |
|---|---|---|---|
| the one with poisons | wide, 320, but 470 from the first enemies | the first one's | TWO BASES, 1 line |
| the nuclear one | wide, 330 to 450 | two, one of his own | **TWO BASES, 1 line** |
| the one with superweapons | wide, 380 | between the two | TWO BASES, 1 line |
| the one with tanks | wide, 330 to 370 | piles of his own | **TWO BASES, 1 line** |
| the hidden one | wide, 320 | the first one's and piles | TWO BASES, 1 line |
| the one with lasers | wide, 430 | the first one's | TWO BASES, 1 line |
| the one of the air force | wide, 390 | one and piles | **TWO BASES, 1 line** |
| the last one | narrow, 260 | the first one's is small, one at a third of the way | TWO BASES close together, 1 line |

The infantry and the demolition general are in the ladders only as players. Nobody fights himself: where a ladder leads to the general of the second one, it is another of that name.

### Generals, the first game

| Mission | The first begins with | A second place | Stores near it | What its scripts ask | Verdict |
|---|---|---|---|---|---|
| USA 1 | a base, a dozen units | wide, 440 | small piles for both, little in all | an enemy weapon destroyed or taken; lost when nothing is left; three platoons come, prisoners | **TWO BASES, 1 line;** money from piles is short |
| USA 2 | a full base | none near but a narrow strip | the first one's, large | lost without factories; pilots to save | ONE BASE FOR TWO, 1 line |
| USA 3 | a full base, 30 units | narrow, 400 | piles | lost without factories and who builds | TWO BASES close together, 1 line |
| USA 4 | ships; 16 teams that land | narrow, 560, behind the beach | none | two bases one after the other; lost when nothing is left | SHARED OUT: landing teams by turns, one who builds each. 2 lines |
| USA 5 | a base that is given up in phase two | wide, but where the second phase is | one | who builds must live | TWO BASES from phase two on: a line with "when" |
| USA 6 | a command centre, two who build, few units | enough, 480 | the first one's at 390 | six buildings gone for good; lost when both have no buildings | **TWO BASES, 1 line** |
| USA 7 | a base, a dozen units | wide, 370 and 470 | piles of his own | lost when nothing is left and no money | **TWO BASES, 1 line** |
| GLA 1 | three trucks with bombs; people and a base come later | narrow | piles | | SHARED OUT: people and the base by turns. 2 lines; the first minutes have little for two |
| GLA 2 | a small party; gets a base | narrow, 590 | piles | money to gather: what both have together | SHARED OUT: the base's people. 2 lines |
| GLA 4 | a command centre, one who builds, mobs | wide, but 1,100 off on the other side | two of his own | money to rob: what both have together | TWO BASES far apart, 1 line |
| GLA 5 | a command centre, three who build, few units | none | the first one's | lost when nothing is left | ONE BASE FOR TWO, 1 line |
| GLA 6 | a full base | wide, 550 | the first one's and piles at 450 | hold four bunkers together | **TWO BASES, 1 line** |
| GLA 7 | a base, 40 units | enough, 500 | piles of his own | lost when nothing is left; the enemy's buildings all gone | **TWO BASES, 1 line** |
| GLA 8 | a command centre, three who build | wide, 370 | the first one's, large | two places to take and hold: one of the two has both, or each has one | **TWO BASES, 1 line** |
| China 1 | a full base and a parade | enough, but 1,000 off, where the only store is | one | tanks to be found that change hands | TWO BASES far apart, 1 line |
| China 2 | a dozen units, two who build, no command centre | wide, 350 | one at 360 | lost when both have neither factories nor people | **TWO BASES, 1 line:** both begin with units |
| China 3 | a bunker, one who builds, two men | wide, 440 | one at 220, large | lost when both have neither buildings nor people | **TWO BASES, 1 line** |
| China 4 | three buildings on a hill, nobody who builds; people come by parachute | none | none for either | each place that falls brings new people; heroes come again when they die; lost when nothing is left | SHARED OUT: who comes by turns. 2 lines |
| China 5 | a full base | none | the first one's | lost without buildings and who builds | ONE BASE FOR TWO, 1 line |
| China 6 | six people, two factories, nobody who builds | none | two to capture | lost when the hero and the barracks are gone; money when the hero dies | SHARED OUT: a factory each. 2 lines |
| China 7 | 30 tanks and people; two who build come later | wide, 660 | piles beyond | lost when nothing is left | TWO BASES: half of the tanks each. 2 lines |
| Training | nothing | | | teaches one person | NO |

## Which can

- **With one line, two bases: 25.** Zero Hour: China 1 to 5, USA 5; all eight battles of the Challenge, so all nine ladders; Generals: USA 1, 3, 6, 7, GLA 4, 6, 7, 8, China 1, 2, 3.
- **With one line, one base for two: 4.** Zero Hour: GLA 2; Generals: USA 2, GLA 5, China 5.
- **With two or three lines: 14.** Zero Hour: USA 1, 2, 4, GLA 1, 3, 4, 5; Generals: USA 4, 5, GLA 1, 2, China 4, 6, 7.
- **Better with one army for both: 1,** Zero Hour's USA 3. **Not at all: 2,** the two trainings.

Everything else is the one table above, which is the same for all. In this order: China 1 of Zero Hour (the simplest), USA 5 and China 2, the whole Challenge, China 3 to 5, then the eleven of the first game, then GLA 4 with its two halves. The first three missions of a campaign matter most, since everybody begins there.

**Offered now,** because two robots have won them without a picture, and each had an army of his own while it lasted: Zero Hour China 1 to 5, USA 1, 2, 4, 5 and GLA 1 to 5; the whole Generals Challenge; Generals USA 1, 3, 6, 7, GLA 1, 2, 4, 5, 7, 8, China 1, 2, 3. In real pages China 1, 3 and 4 and GLA 1 to 5 of Zero Hour and the first game's USA 1 were won so too, the GLA's fourth from the last third on.

**By the rules Optimized** two robots have won China 1, 2, 3 and 5, USA 1 and 4 and the fourth battle of the Challenge so, China 3 in two real pages too. USA 5, which they win by Original, they lost, and on Easy they stood still before the last tunnel of USA 1. The GLA's 1 they won on Normal, and 2, 3 and 5 on Easy. Its fourth they won with one army in three tries of eight on Easy, and with an army each in none of five: they ran out of people for the last part, as they often do by Original too. The others have not been played to an end by these rules.

**That it is won is not enough.** In four missions the first one won while the second had a command center, or a handful of men, and could build nothing. In the last battle of the Challenge a second base beside the first shut both armies in, and one further out was lost at once; now the second has somebody who builds and the two build one base. In Zero Hour's GLA 1 he had seven men, and now he has somebody who builds too. In the first game's GLA 4, which begins without money, he has a place to bring supplies to. In its GLA 1 there is no money either, and its one base can only go to one of the two: there the other one has somebody who builds, and robots have won it on Easy and on Normal with armies of the same size.

**Three armies: China 1 to 5 and the GLA's 1 to 5 of Zero Hour.** The table above says "both" and holds for three as it stands: all have lost, all together have so many, whoever has least gets what comes. Each store holds three times as much. The third one's line is a second point, chosen as the first one was: 300 or more from both bases, with room around it and a store
of his own. In China 3, which is narrow, he begins on the other side of the first one's base, near the town. In China 2 his place decides: three robots with the third one's base behind the other two won after 80,486 frames, and with it to the west, where two of the enemies come together, they had lost nearly everything after 120,000. All five were won so by three
robots on Normal, after 59,591, 80,486, 22,978, 58,589 and 101,182 frames, and nobody was without an army at any time.

The GLA begins four of its five without a base, so there the third one has every third of the people, and in the first, second and fifth somebody who builds. In the fourth, which has two halves, he has his part of the upper one, and the prisoners who are freed go to whoever has least. Three robots have won them after 18,246 frames (Normal), and after 115,879, 58,686, 98,743 and 149,081 (Easy), with 7 to 115 things
of each while it lasted. In the third only he who has the barracks can learn to raise flags over buildings, so the plants are his to take.

**What China's five say of their player,** as an example of the table above:

| Mission | For each | By what all have together | To one of them | The first one's alone |
|---|---|---|---|---|
| 1 | money by how hard it is | lost when nobody has anything left | the listening posts, as one team | |
| 2 | money, rank, two sciences | what the four enemies send: against so many men, tanks, cannons, buildings of all of you | the guards of each post that is freed; what flies in after twelve minutes; on Easy and Normal somebody who builds, whenever one of you has lost one | the base in the middle. The plant beside it belongs to none of you, and the mission is lost for all when it falls |
| 3 | money | lost when nobody has anything left; five tanks, five men or four aircraft of all of you call out those who hunt them | on Easy four tanks, one after the other | |
| 4 | money, on Easy and Normal mines, the shells for the nuclear cannons: each command center researches them, since the map gives the button to all | lost when so many of a wave get through | | the base with which it begins |
| 5 | money | two silos, a third one and an Internet Center each call out an answer, and so do three units near a base | pilots who are freed | the radar. The others research theirs for 500 |

So three small armies meet what one large one meets: whoever has the third silo of all brings the answer on all.

**What the GLA's five say of their player:**

| Mission | For each | By what all have together | To one of them | The first one's alone |
|---|---|---|---|---|
| 1 | | won when the leader's car comes to the airfield, lost when it is gone | the base on the way, whole, as soon as anybody is in it | the leader, and the bikes that come later |
| 2 | the two powers that the captured command centers bring | lost when nobody has a factory or somebody who builds; what the enemy sends: against so many vehicles, men, guns, derricks, so much money of all of you, and against a palace | | the command center |
| 3 | money by how hard it is, the sciences, the dark over the ship | lost when nobody stands on the islands any more, or no power plant is left; that you have the cannon and plants enough | each of the two tunnels, the hero with the palace, barracks, arms dealer, command center, black market, each vehicle that waits for an owner | the tunnel and the command center on the first island |
| 4 | no money: what a load brings is counted and taken away once a second, whoever has brought it | each half of the map is lost when none of you stands in it, and gets new people when they are fewer than five | the ferry, each group of prisoners, the trucks with the poison, all of them to one | the hero in the upper half. The lower half is the second one's |
| 5 | money by how hard it is, two sciences of a captured strategy center | lost when nobody has anything left; what the enemy sends, as in the second | the captured Chinese base, whole; the people with whom it begins; who builds, to the one who has nobody who builds; the men in the castle; the tunnels | |

In the third it was a dead end when one had the plants and the other the cannon, and nobody could get off the first island but the one who had the tunnels: so power is helped out with, and the tunnels are one net. In the fourth whoever has the ferry takes the other's people over.

## In the engines

`src/engine/party.ts` and `rust/scripts/src/party.rs` have the table above, line by line the same (`test/party.test.ts` holds them together). Whether two belong together the containers ask `areTogether`, and the tunnels lie with the first of the party (`keeperOfTunnels`). Where somebody plays alone there is no party, and nothing of this is asked. `Party.next` says who comes beside the map's person before a mission begins, and `Party.here` who of them
sits at this screen. The second is `player1`, as in a skirmish. Who "the local player" of a script is does not depend on the screen: it is always the first. A saved game of several has a block `CHUNK_Party`.

In a room `src/engine/crew.ts` says which army a seat leads: the armies are dealt out in the order of the seats, and a third and a fourth person lead one with somebody. Where somebody goes for good and nobody leads his army with him it goes to the first of them who has his own still, with the names that the map has given to its teams: a script would take a team whose name is gone for one that has fallen. From then on nothing that comes is for him who has left,
and whoever takes his seat later leads the army that has got his (`Crew.placeOf`). When nobody is left who could have it, it stands.

How to give a mission its line: `src/engine/ownarmies.ts`, with the sign of its map from `signOfMap`. Then two robots play it to its end, and `isPlayed` says so: only then is it offered in the room. `node judge/crew.ts <folder> --armies 2 --missions "china 1"` plays it over a line without a page, and holds both engines, whoever watches and whoever comes in the middle against
each other. `node tools/crew.ts <folder> --armies 2` does it with real pages.
