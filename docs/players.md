# Writing a player

A program can play Generals as a person does: it gets what a person would see and nothing else, and it gives the orders that a person could give. It plays whole matches without a picture, hundreds an hour on each processor, against itself, against another program or against the game's own computers.

```
export ZEROHOUR=<folder of Zero Hour> GENERALS=<folder of Generals>
FAST=1 rust/x run door play map=NAME players=example,easy matches=8
```

plays eight matches side by side and says of each who won, when and why, and what it took. `rust/door/src/main.rs` lists all words: armies (`sides=2,3`), the four levels of computers that one can play against (`easy`, `medium`, `hard`, [`brutal`](brutal.md)), a seed, minutes, 30 or 60 steps a second, the rules Optimized or Original, a limit, recordings (`keep=FOLDER`, which `rust/x run line again FILE` plays).

## The door

Between the game and a player there is a door, and nothing else. Out of it comes what he may know, as [seen-only.md](seen-only.md) says it: his own things in full, others as they seem and only while he sees them, buildings as he saw them last, the fog, what he would hear and read, his money and power, the clocks that everybody sees. In go his orders, by the names
that he was given for things. There is one place that decides who may know what (`seen::World`), and the same one writes the letters for a person whose machine only draws. A name is a small number, the lowest that is free when somebody comes into sight, and it goes to somebody else when he has left it. So it says nothing but what was seen.

There are three ways to sit behind it:

| | What comes | What goes in | For |
|---|---|---|---|
| **In Rust** (`rust/player`) | `Glance`: plain arrays of numbers | functions: `orders.attackTowards(x, y)` | quick, and many matches at once |
| **A program of its own** in any language | the same numbers on its standard input | a line of text for each order | Python and everything else |
| **Letters** (`seen::Guest`, `src/seen/guest.ts`) | bytes, over a line that may lose some | the bytes of a room's orders | a machine somewhere else, or a person's page |

`rust/player` depends on the form of the letters and on nothing of the engine, and a test sees that it stays so.

## In Rust

```rust
impl Player for Mine {
    fn begin(&mut self, begin: &Begin) { ... }                       // once: who I am, the ground, the rules as a book
    fn look(&mut self, seen: &Glance, orders: &mut Orders) { ... }   // again and again, `every=8`: some four times a second
}
```

- **`seen.rows`** has a row of 23 numbers for each thing, and `seen.names` its name at the same place. `F` says what stands where: `row[F::OWNER]` whose it is, `F::X` and `F::Y` in halves of a unit, `F::LOOK` what it is, `F::HEALTH` of 255 for his own and of 32 for others, `F::BUILT` in percent and 101 when it stands, `F::PROGRESS` 0 when it
  makes nothing. `seen.isSeen` says whether it is in sight or remembered.
- **`seen.cells`** is the fog: 0 never seen, 1 seen once, 2 in sight. **`seen.facts`** his money, power, points (`FACT`). **`seen.events`** what has happened since the last look (`KIND`).
- **`begin.book`** is what a person knows of the rules: of each thing its cost, time, power, health, speed, armor and weapons, what it can make and what it needs. A thing is found by its look. Ask the book what something can do, and not for its name: then the player knows all twelve armies and also those of a mod.
- **`begin.ground`** is the map as its file has it: good ground, water, cliffs, heights, and the places where somebody can begin. Who begins where nobody says.
- **Orders** are for whoever is chosen, as with the mouse: `orders.choose(&[name, ...])`, then `goTo`, `attackTowards`, `attack`, `build`, `train`, `dock`. One can build only where one sees, on flat ground, with the dozer chosen. What nobody may do is refused, and the line of the match counts how often.

`rust/player/src/example.rs` is a whole player to begin from: it builds a base, sends trucks for supplies, trains whoever can shoot and attacks in waves. How it fares against the easy computer depends on the armies: of 16 matches each it has won all as China against America, and none as GLA against China.

**A small net** can be the player: the arrays have a fixed form. `rust/player/src/net.rs` shows how they go in and orders come out, with 1.2 million numbers by chance.

## In another language

`players='run:python3 mine.py,easy'` starts a program, and `rust/player/example.py` is one of some fifty lines.

1. **The first line** of its input is JSON: `player`, `enemies`, `every`, `ground` (`wide`, `high`, `kind` as a digit for each square of 10 units, `height` as two hexadecimal digits, `starts`) and `book` (`things`, `upgrades`, `steps`).
2. **Then, for each look,** whole numbers of 32 bits, little-endian: how many follow, the frame in thirtieths of a second, and four lists, each with its length before it: the things (25 numbers: name, 1 when it is in sight, the row), the facts, the cells that have turned (which, and what it is now), the events (each with its length before it: kind, number,
   x, y, height, how many things, their names, other words).
3. **It answers** with a line for each order, `choose 4 7`, `build NAME 120 340`, `attackTowards 500 500`, with the names of the functions in Rust, and ends with a line that has only a point.

## Fair play

`limit=90,10,6,24` keeps a player to what hands can do, at the door and not by his good will. Nobody has a limit who is not given one.

| | |
|---|---|
| 90 | So many orders a minute. |
| 10 | So many in one go, when he has given few before. |
| 6 | An order counts so many thirtieths of a second after it was given. The door cannot know what it answers, so this holds for every order, and nobody answers earlier what has just happened. |
| 24 | So many units can be chosen at once. |

**What is an order?** Each message. To choose a group is one and to send it is another, however many are in it. A group that has a number can be of any size: to call it up is one order, and to give a number to a group is one for each 24 units in it. What is over the limit is refused, and not done later.

## Trying something out

- **Ahead in a fight:** `player::Trial` is a small copy, made of what the player has seen and of the book: some units on some ground, so many seconds on, and who is left. Twenty a side for ten seconds take less than a tenth of a millisecond. It has the numbers of the game and leaves out crowds, turning, ranks, healing and chance. Of fights by chance that one side
  clearly leads, it names the right side in some 83 of 100 (`rust/x run door try`).
- **The real thing:** `door::Arena` plays the same fight by all rules of the engine, in some 30 ms.
- **Whole wars in seconds:** macro mode plays a match some times as fast, to hold plans against each other ([macro.md](macro.md)).
- **Two ways on from one moment:** `Match::keep` holds a whole match, and `goBack` returns to it, as often as one likes, for other orders or other chance. For whoever trains a player: a player himself has no such thing.

## What is sure

- **The same seed, the same players, the same match,** on every machine, and out of its recording too. `twice=yes` plays each match once more and out of its recording, and compares the whole state.
- **Nothing hidden comes through.** `rust/x run door watch SETTINGS prove=yes` plays a game, and the engine itself says of each row that arrives whether the original would show it to this player; `words=FILE` and `node judge/seenrust.ts --game FILE` ask whether the letters are the same when everything that he may not see is different.
- **Between two looks:** whoever asks for arrays sees what is there when he looks, and hears everything that has happened in between, as far as he would have seen or heard it then. What was in sight only in between he does not know of.

Recordings, and what the game writes, are the player's own. The game's files are needed and are never handed on.
