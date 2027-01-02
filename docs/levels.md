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

# Brutal

## What it may, and what not

It gives the orders that a player can give, at most once a second to one and the same thing.

- **No money from nowhere.** The scripts of the other levels give them money, Hard the most of all; those of Brutal do not run. It has what its trucks, its oil and its other buildings bring.
- **No sight through the fog.** It knows of an enemy what one of its own has seen, where and when that was, and forgets a soldier after two and a half minutes (`known.rs`). Two things a map shows to everybody: where players may begin, and where supplies and oil lie. How much is left of them, and who has them, it learns when one of its own gets there.
- **No faster hands.** It thinks and gives its orders in one step of each second.

`rust/start/tests/brutal.rs` holds all three.

## How it plays

- It gathers first: whoever gathers has brought what he has cost after a minute or two.
- It attacks from the third minute on and does not stop. The teams of the other levels come one after the other, and whoever presses on meets them one after the other.
- It trains what is best against those whom it has seen, and against whoever has taken the most from it (`worth.rs`). It knows no thing by its name and asks each for its weapons, armour and price, so it plays all twelve armies and those of a pack.
- It says who shoots at whom, and whoever can lock his rockets on to a vehicle does so: he reaches farther then and fires twice as fast. Left alone no soldier does that by himself.
- It buys an upgrade when that is worth more to its soldiers than it costs, repairs what is hurt, captures oil, and uses what its general has learned where it knows the most of an enemy.
- When it knows no building of an enemy any more, its soldiers part and look through the whole map.

Its numbers stand in one table, each with what it means: `rust/computer/src/ways.rs`.

**Among more than eight** it plays its own opening for three minutes and then goes by the plans of its side, as Hard does: the scripts say what is built and trained, `growth.rs` and `income.rs` build bases and what earns, and `war.rs` leads the armies ([rust.md](rust.md)). It goes on to do better what it does by itself: powers, repairs, who shoots at whom. What those scripts give Hard of money and of sight through the fog it does not take. Some of them ask how much an enemy has, and there it knows what Hard knows.

## How strong it is

`node judge/levels.ts GAME --levels BH --games 8 --sides 2,3,4 --steps 30`, without a picture, on the first five maps for two, both seats changed about, until one has won or an hour is over. Won : lost.

| | America | China | GLA | Together |
|---|---:|---:|---:|---:|
| Brutal against Hard, 240 battles | 9:70 | 39:40 | 54:25 | **102:135** |
| Brutal against Medium, 90 battles | 13:14 | 22:7 | 26:4 | 61:25 |
| Hard against Medium, 90 battles | 30:0 | 29:1 | 30:0 | 89:1 |
| Medium against Easy, 90 battles | 30:0 | 30:0 | 30:0 | 90:0 |

That was before America's rockets locked on to vehicles. With the lock plain America won 29 of 120 battles against Hard that nobody had turned a number on, and 12 of the same 120 without it.

With the nine generals on both sides, 90 battles against Hard: those of America 1:29, of China 18:12, of the GLA 24:6, together 43:47.

In games of sixteen, eight of each level, it is much weaker than Hard: in sixteen games on two maps (`--count 16 --maps Meridian,Whitehorn`) 26 of 128 were alive after thirty minutes, and 75 of 128 of Hard. Those who live have about 46 buildings each, and Hard 67. Most of those who fall do so between minute 6 and 10.

**So it is not yet what it is meant to be,** which is eight of ten against Hard. With the GLA it is stronger than Hard, with plain China as strong, and with America it does not even beat Medium; against the GLA of Hard America lost all twenty of twenty. It is being worked on. What one sees when it loses with America: its soldiers take more than they cost, and by the tenth minute Hard has earned some 75,000 and Brutal some 40,000, besides the 57,000 or so that Hard has from its scripts. But more money for what earns is not the answer by itself: with one more who gathers at each supply center America won 3 of 40 battles in place of 7, with three more none, and a larger share of its money for income changes nothing. Nor do an earlier factory, earlier guns, waiting for a larger army, or not sending anybody alone to where the last one fell.

Measure on battles that nobody has turned a number on: on the 45 for which these numbers were chosen it won 56 of 100.
