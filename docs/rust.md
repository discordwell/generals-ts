# The engine in Rust

`rust/` is the engine that everybody plays: the rules of the one in `src/engine`, written anew to be fast with thousands of units. The one in TypeScript stays as its client and as the fallback: [two-engines.md](two-engines.md). This page grows with it.

## The shape

How the simulation is written. It is binding for all crates: whoever knows one of them finds his way in the others, and whoever knows the C++ finds his way in all.

### The choice

Three layouts were built side by side in a day, each with the same small fight in both orders and the same four pieces of the engine: every field in a column of its own, all of a thing in one row with its modules behind it, and the original's classes as structs in pools. All three
gave the reference's checksums. What was taken is **the original's classes as structs in pools**, with parts of the two others. Speed did not decide: what is fast are the searches, and they run over small columns in all three. What decided was how a hundred such modules are written.

Milliseconds for the middle frame, in brackets for the slow one (95 of 100), all four in the same minutes on one busy worker, natively. The last column is the same fight in TypeScript in Node, on a calmer one:

| | This shape | Pools | Rows | Columns | TypeScript |
|---|---:|---:|---:|---:|---:|
| 1,000 against 1,000, fast order, one thread | 0.65 (0.86) | 0.53 (0.73) | 0.54 (0.74) | 0.64 (0.84) | 6.2 (8.5) |
| the same, 4 threads | 0.27 (0.36) | 0.21 (0.31) | 0.23 (0.31) | 0.25 (0.32) | |
| the same, the original's order | 0.90 (1.23) | 0.79 (0.97) | 0.99 (1.28) | 1.03 (1.28) | 7.5 (10.0) |
| 4,000 against 4,000, fast order, one thread | 2.16 (2.45) | 1.71 (1.84) | 1.58 (1.74) | 2.14 (2.32) | |
| the same, 2 threads | 1.17 (1.31) | 1.05 (1.24) | 1.00 (1.11) | 1.39 (1.78) | |
| the same, 4 threads | 0.64 (0.83) | 0.77 (0.84) | 0.67 (0.73) | 0.88 (0.94) | |
| Millions of instructions of the first thread there, with 1 thread and with 8 | 31 and 3.7 | 25 and 7.9 | 24 and 5.9 | 30 | |

On one thread this shape does a third more work than the rows, since its batches are made for any class of modules. It makes up for that with threads: hardly anything is left that only one of them can do. With eight the times on workers as full as ours jump too much to be put down here.
In Chromium a frame takes about a quarter longer than natively on the same worker, on one thread, with the same checksums: 1.42 ms for the first line, where natively it was 1.10 there.

- **From the pools:** structs and names as in the C++, references that are numbers, a deed that has the whole world and reads like the original, and a translator from the TypeScript (it writes 94 of 100 statements).
- **From the rows:** what somebody is told he does himself, side by side with others, and the cells are filled by all threads. With eight threads the first one then has 12 to 19 of 100 of the work, where with the pools alone it had 31 to 51.
- **From the columns:** functions without type parameters. The order is not a type but a number that the world has, so a function is compiled once, can be a pointer, and crates call each other in circles. And the list of places that look at somebody after they have done something to him.
- **Left behind:** one table for each kind of module with one row for each object (an object has several modules of a class), a central list of letters and deeds that everybody has to change, type parameters on every function.

### Crates

```
math text enums bitflags ini xfer fields files formats rules     numbers, files, what the INI files say
bynumber                                                         a table by the numbers of things, with room for who is there and not for all that have been
world                                                            rows, turns, deeds, both orders, the heap, threads, the state as bytes
object                                                           Object and the structs that several areas look into, the interfaces of modules, the calls upwards
players                                                          whose somebody is, money, power, sciences, upgrades, who has lost
thing moving damage weapons contain ai economy air powers small  an area each: what its classes do
computer scripts                                                 who plays when nobody sits there; what the map and its maker want
paths                                                            above ai: the ways of AIPathfind.cpp
ground partition                                                 heights, water, bridges, areas; who is where, who is near, who touches whom
logic                                                            knows them all: the list of module classes, who comes and goes, the frame
fight                                                            a small fight of our own: the example, the test of both orders, what is measured
```

A crate depends on those above it in this list and on areas that lie below its own; everything else it calls through `object/src/calls.rs`. After a change in an area its tests are built in 4 seconds, after one in `object` or `world` in 6 (5,500 lines so far, on a busy worker). A change in `object` compiles all areas, so it holds structs and short questions and no rules.

### A class, its rows, a reference

```rust
fields! {
    #[derive(Clone)]
    pub struct GarrisonContain : OpenContain, state {
        /// our original team before we were garrisoned
        m_originalTeam: Option<Idx<Team>>, state;
        m_garrisonPointsInUse: i32, state;
    }
}
class!(GarrisonContain = classes::GARRISON_CONTAIN, shared, is OpenContain UpdateModule BehaviorModule);
```

- The struct is the C++ class: its fields with their names, the class above it in `base` and reached as if its fields stood here (`w[this].m_containList`). Lists are `Vec`, sets of flags are those of `bitflags`.
- **`Idx<T>` is a pointer:** a number with the class in its upper bits. `Option<Idx<T>>` is one that may be null. `up()` is a cast to a class above and gives the same number, `down::<T>()` is `dynamic_cast`. It is kept where the C++ keeps a pointer, since a row is given to somebody
  else only when its owner has gone at the end of a frame; what outlives him is an ObjectID, and `w.findObjectByID(id)` finds nobody once he has gone. `Obj` is `Idx<Object>`.
- **`Mine<T>`** is the same for a row of the one whose turn it is. Only through it a turn can write. `update` is given its own, others come from `w.mine(idx)`, which looks.
- `shared` or `private`: do others read it in their turns? What only its owner reads is private, and Rust refuses another one's look at it. Start with private.
- Its number comes from the list in `object/src/lib.rs`. A number is given once and stays: it is in the state as bytes and in the random numbers of the fast order.
- What is there once (the ground, the partition manager, the players) is a `One`: `w.the::<TerrainLogic>()`. Templates and all that comes from INI files is `rules(w)`: it can be held while the world changes. The data of a module: `data::<GarrisonContainModuleData>(w, this)`.

### A turn and a deed

A rule is an ordinary function whose first argument is the world, `w`. Its type says what it may do:

| | Reads | Writes | |
|---|---|---|---|
| `w: &W` | everybody | nobody | a question |
| `w: &mut W` | everybody: in the fast order as he was before the batch, himself as he is now | himself, `w[mine]` | a **turn**: `update` of a module, a state |
| `w: &mut Now` | everybody, as he is | everybody, `w[idx]` | a **deed**: damage, going in, whatever is made. It counts at once, in both orders, and reads like the C++ |

A `&mut Now` goes wherever a `&mut W` or a `&W` is asked for, and never the other way: so a turn cannot call a deed by mistake, it does not compile. It says when:

```rust
/// Fire the owner's weapon once and exit.
pub fn update(w: &mut W, this: Mine<AIAttackState>) -> StateReturn {
    // ... may it, can it, does the victim live?
    Weapon::fireWeapon(w, weapon, victim);                      // ends in w.then(rank::DAMAGE, me, move |w| dealDamageInternal(w, template, Some(me), victimID, &pos, false))
    w.again(move |w| chooseNextVictim(w, this, victim));        // the original goes on reading here: has it killed him?
    Success
}
```

- **`w.then(rank, whom, |w| ...)`** is a deed. In the exact order it is done when the line is over. In the fast one it waits until all have had their turn, and `rank` says when (docs/fast-order.md). So it answers nothing.
- **`w.tell(rank, whom, |w| ...)`** lets him do it himself: it is his turn there, `w.me()`, and he writes only to himself. All who are told something do it at the same time. For what is done often and touches one: the many `then` of a frame run on one thread.
- **`w.again(|w| ...)`** is the rest of a rule that has to know what came of its deeds. Some fifteen functions of the engine need it: who fires and asks whether the victim lives, who hurts himself and asks how he is, who waits for the answer to a claim.
- **Who needs an answer at each step** from somebody whom he changes has his whole turn as a deed, with a rank that says among whom he is: a jet with its airfield (`rust/air/src/jetaiupdate.rs`). `w.asDeed()` is the whole world for a function that is written for a turn, and nothing when others are at work.
- **Something made and set up** is one deed as a whole: the lines from the first `new` to the last become one function with `&mut Now`. It is the original's text, moved.
- **What one does to oneself** counts at once, in both orders.
- Inside of a deed somebody else's turn is `w.be(rider)`: `setPosition(&mut w.be(rider), &pos)`.
- **Who would only find that it is not time yet dozes:** `w.dozes(frames)` is what an `update` answers whose next turns change nothing for so long. In the original it has them all the same, and in the exact order here. In the fast one it has none, and whoever wakes it
  finds it awake, so nobody can tell. Whoever counts his turns instead of asking for the frame says in `onTurnsEnd` how many are left when his thing is disabled. `World::isThorough` takes it away for a test (`rust/logic/tests/asleep.rs`), and so does `thorough=1` of `judge/limit.ts`: 10,000 who sit and earn
  took 22 ms of a step on one thread, and dozing 2.3. `rust/x run line wild` plays each of its games on a machine on which nobody dozes, too.
  **Whoever writes to the row of a module that dozes wakes it,** by any way, so nobody has to remember to. `w.dozesBeside(frames)` is for a module that goes by the row of its own thing as well, such as a house that waits until it is finished: a write to that row wakes it too. **Only who has just had a turn that left all as it was may doze:** the first turn of somebody
  dead, or the one in which a house shuts its door, leaves something for the next one to find. And such a turn leaves no deed, not even one that does nothing: it is counted, and who does something behind it gets other random numbers. What a module reads anywhere else has to wake it by hand: `Now::stir(thing)` counts as a write to its row. Factories without work, empty houses and transports, docks at which nobody waits and drop zones doze so. An idle dozer does not: in each turn his locomotor puts off when it would brake on a short way, and who wakes him to let somebody pass would find it too early. To see that nobody can tell, `rust/x run limit ... beside=dozing` plays one game twice,
  once with nobody dozing, holds what can be seen against each other in every step, and the whole state every 300, and says who parted and in which field. Two wars of 64 for 20 minutes find more than ten of eight. With `SUMS=FILE` and `THOROUGH=1` all battles of the tests do the same at their ends.
- **Whoever asks the same of all in every frame** (who stands where, who is disabled) asks `w.touchedSince(place, frame)` first: whether the one who lies there has had a turn, was told something, or a row of his was written since that frame. What was found of all others still holds.
- **What a player has** is put in order once for all who ask (`object/src/belongings.rs`): how many of each kind, how many of those live, his buildings, his workers, who has a power. `Player::structures(w, player)` and its kin go over these lists, and a rule that looks among all that he has for something asks `belongings` first whether he has one of its kind. Who looks for things of some kinds on the whole map, as oil or supplies, asks `allLike` (`computer/src/base.rs`).
  Whoever makes something come, go, change sides, die or be finished calls `forgetCounts`; before units move, what was forgotten is worked out anew for all players side by side. Builds with debug assertions compare it there with what is found when one goes over everything.
- **A deed that has a long question** asks it on all threads: `w.ask_each(count, |w, i| ..)`, in pieces, and does what comes of it in the order of the numbers. So a building that is begun finds all whose way it bars, and an army its places. In `computer` it is `askEach`: by whose numbers a computer plays (`ways.rs`) goes along to the other threads there.
- **Chance:** `w.int(lo, hi)`, `w.real(lo, hi)`, as GameLogicRandomValue. Which numbers these are is the order's business.
- A rule never asks which order it is. `isExact` is for the partition manager, the path finder's queue and the frame.

A builder begins with `then` for everything that is not himself. Where a measurement says so it becomes `tell`.

### Functions of a class

- What a row knows of itself is a method: `w[obj].isEffectivelyDead()`.
- What needs the world is a function of the class with `w` first and then `this`: `Weapon::isWithinAttackRange(w, weapon, source, target)`.
- The struct stands in `object` when several areas look into it, and what it does in the crate of its area: `#[members] impl PhysicsBehavior { pub fn update(w: &mut W, this: Mine<PhysicsBehavior>) -> SleepTime { ... } }`. Whoever has `use moving::*` calls it as if it stood beside the struct.
- **Upwards** (damage lies above movement, and a fall hurts): the function is declared in `object/src/calls.rs`, called `Object_attemptDamage(w, victim, &mut info)`, and its area puts it into the slot. A call costs what any call costs.
- **Which of the two games it is** a rule asks by `w.isOptimized()`. A repair of a known fault that is newer than number 3 asks `w.repairs() >= 4`, since recordings and saved games go on with the number they have ([repairs.md](repairs.md)).
- **What is not written yet does not stop the game.** A slot that nobody has filled is written down by its name and gives the answer that stands behind its type (`-> Real = 0.0`), or does nothing. In the middle of a rule `notYet("turrets")` says the same. `world::missing()` has all that was asked for, and the page shows it. A slot is also the place for a stand-in.

### Modules and virtual functions

All classes of modules are there with their fields, a file for each file of the original, in the crate of their area. What the C++ has as virtual functions stands in a table of the class. A class says only what it has itself; what is not there it takes over from the class above it, as in the C++:

```rust
impl GarrisonContain {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|w, this| Self::update(w, this.cast())), contain: Some(&Self::CONTAIN), ..ModuleClass::of::<Self>() };
    const CONTAIN: ContainModuleInterface = ContainModuleInterface { isGarrisonable: |_, _| true, ..OpenContain::CONTAIN };
}
ContainModuleInterface::onContaining(w, contain, rider)         // calls the function of whatever class it is
```

`constructor` is what the C++'s constructor does with the data of the module, `destructor` gives back rows that belong to it. A function that the original's class has and nobody has written yet stands in its table as `notYet("TunnelContain.onDie")`: it says its name once, and a module without its `update` has no turn. Whoever writes it puts
it there.

An interface is written with `virtuals!` (`object/src/modules.rs`). A new class of modules is a file in its area and one line in the list of `logic` (`modules.rs`).

### States

A machine is plain numbers in the row of whoever has it: which state, until when it sleeps, its goal. What a state does and where it leads is the same for all, and stands in a table: `object/src/machine.rs` runs it, `ai/src/aistatemachine.rs` has the states that every AI has, `ai/src/aistates.rs` the attack. What a state
remembers lies in the row too, and is set back when the state is entered: no turn makes or deletes a machine.

### Saving, the judge's dump, the whole state

One declaration, `fields!` (below, "The rules, saved games and the judge"). Pointers that a saved game has as IDs, and lists in the middle of a class, are written by hand near the C++'s `xfer`. `World::put_state` gives everything as bytes, `take_state` takes it, and the other machine goes on
exactly; `World::sums` is a sum for each class, which says where two machines have parted.

Whoever saves a game, or looks at it between two steps, goes on like all the others of his room: an `xfer` writes into the game only while it loads (`rust/x run line save GAME` holds a game that is saved all the time against one that is not).

**A running game can change how many steps a second it has,** 60 or 30 (`World::goOnWith`, `rust/line/src/rate.rs`): a room does it when one machine is too slow. The rules are read anew for the other number, and whatever in the state counts steps, or is so much in a step, is turned over in place. Which fields that are says one table,
`rust/xfer/src/rate.rs`, by class and name: whoever gives a class such a field writes it in there. `test/rates.test.ts` names fields that look like one and stand nowhere, and `line late` plays a battle whose frames begin with a high number and finds whatever still has such a number after the change.
`node judge/seconds.ts <Zero Hour> --engine "<the program seconds> --flips 1" --rate 60 --rules optimized --to FILE` plays its small games so that the number changes every second, and `--compare` holds them against those with 60 steps all the way: 5,875 of 5,966 numbers of a fortieth of all are the same, and of the rest none was off by more than chance or two frames.

### Sixty-four players

There are two numbers and no third: `MOST_PLAYERS` (128: 64 who play, the neutral one, the map's own, who watches) is what a set of players can hold, and the length of `PlayerList::m_players` is how many this game has. A list for each player is as long as that and not longer, so a game of two costs
what it did. 16 and 8 are the original's: `MAX_PLAYER_COUNT` is how many its files have room for, `MAX_SLOTS` how many places its games have, and nothing else asks for them.

- **Places:** eight by Original, up to 64 by Optimized (`MOST_SLOTS`). The line of settings has more slots behind the eighth. Where more play than there are colors, each color is given as often as any other. What scripts and teams of a side get behind their names is the number of the place, with as many digits as the
  last place has: "A1" of place 2 and "A" of place 12 would be one name.
- **A set of players is `Players`.** Whoever asks about sight or sides gets a set and does not go over the players: who sees this cell, who knows this thing, who is an ally of this one. Who sees together counts together: for each set of players for whom somebody looks (a player and his allies, mostly) there is one
  counter for a cell, and only in the parts of the map where one of them is. So 64 players cost no more than their alliances, and a cell is two sets: `clear` for who looks at it, `explored` for who knows it. There is room for 128 sets of lookers; of those with several players, as "all but him", for 48, and what
  comes above that is counted for each of them.
- **A saved game** of more than 16 says so in a block of its own, `CHUNK_ManyPlayers`: then sets in the other blocks have 16 bytes, lists for each player are as long as it says, and what each knows of the map is written by runs of cells. All others are the original's. The page's engine
  reads and writes the same (`Xfer.m_players`), and where more than eight play what others know of the map comes from this engine alone, since the page hears only what its own player sees.
- **In the page's engine** a mask of players still has 16 bits, and whoever is the seventeenth has none: it asks for the player himself instead (`selectObjectFor`). Windows with a row for each player show eight at a time, and the wheel or the slider beside them goes on (`src/engine/rowslider.ts`). Of each
  cell it keeps what the one sees who sits here, in one column for all.
- No rule asks for the player at this screen: what is to be seen or heard leaves the logic as a row that says for whom it is.

**Who holds the memory:** `memory=yes` behind a game of `rust/x run start` says at its end who had the large blocks when most was taken, and who has them then (`rust/start/src/memory.rs`). In the page it is the peak that counts, since memory of WebAssembly grows and never gets smaller again.

`FAST=1 rust/x run start everybody count=64 map=Meridian maps=maps seed=1 levels=MH threads=8 last=54000 every=1800 long=yes things=FILE` plays so many computers, everybody against everybody, until one is left, and says each minute who lives, what he has, whom he is after, and what a frame costs. `judge/above.ts` draws `FILE`. `node judge/sixtyfour.ts <Zero Hour> --seeds 1-10` plays whole matches with other seeds on both maps for 64, with a line for
each: who has won and when, the worst second, and the memory at the end; `--same "native 1,native 8,page 4"` holds two machines against each other after every 1,000 frames.

`node tools/buttons.ts FOLDER --armies 2,3` puts one of each thing of an army on a field and presses every button of each with the mouse, in this engine and in the one in TypeScript, and says where something else comes of it: money, upgrades, units, powers, words, and the sounds and shapes that one of the two never has. What is shot or unloaded in the same moment differs by chance, so what stands out in one army only is looked at again with another seed.

What one does in a game of eight, done by somebody who is one of 64: `node tools/thin.ts FOLDER --armies 64 --play 40` goes through it with the mouse and says yes or NO. `node tools/robot.ts FOLDER --among 64 --seat 40 --side China --rust 1` plays a whole match there, and
`node judge/rusttwins.ts <Zero Hour> --many 64 --seat 40 --save 300` saves one and loads it again without a page. `node tools/together.ts <Zero Hour>` is for what people do with each
other there, in a match that a machine plays for all ([hosted.md](hosted.md)): they talk, stop somebody's words, set beacons, give up.

### Forbidden

- To read or write by the place in an array, to go over a pool as it lies, a `HashMap`, the time, an address: the order comes from numbers of things, cells or lots.
- To keep a `Mine`, or an `Idx` where the C++ has an ObjectID.
- To write to somebody else around `then` and `tell`, for example by an atomic number or a lock. The columns of the partition manager are the one place that has them, and say why.
- To look at somebody to whom the same turn has just done something. Tests with debug assertions keep a list of such places, in both orders: `world::readAgain()`. It has to be empty or explained.
- `unsafe` in an area. `world` has it, and says why at each place.
- To ask the drawing, the sound or a window for anything. What is to be seen or heard is written down and read by the picture.
- A crate of somebody else in the simulation; floats made by others (below).

### Held against the judge

- **Today:** `rust/x test fight` holds both orders against `judge/fight.ts`, the same rules in TypeScript written apart: the example of a checksum for each frame.
- **An area from its first day:** same calls, same answers (paths, searches, bones, rules), and frames with holes: both engines load the same saved game and run it with only some modules having turns and some deeds only written down (at the end of this page). Here `World::put(Holes::new(..))` says which, and a function of the list of deeds begins with `deed!(w, Object.attemptDamage, victim, ..)` (`object/src/holes.rs`).
- **The whole, turn by turn:** `node judge/rustjudge.ts <Zero Hour> recording battle:12` cuts games at some frames, lets both engines go on from there with everything that they have, and says in one table which field of which class parts first, in whose turn, which random number only one of them has drawn and whose turn only one of them had.
  The Rust engine takes the other's random numbers at the beginning of each frame, so one fault does not hide the others. Whoever has repaired something sees here whether it was the whole of it: `battle:12@6000 --span 30` takes some 20 seconds.
- **How far a whole battle goes:** `node judge/rustjudge.ts <Zero Hour> battle:12@2 --far 9000` plays it to that frame in both engines without a word, compares the random numbers of each frame and in each 30th one sum over all fields of all things and one over those who wait for their turns, and looks closely only where the two part. `--look 146@402` then says all that happens to one thing in a frame, in both.
- **One game on many machines:** `node judge/rustways.ts <Zero Hour> wild:1-16 --steps 1500` lets people press whatever is there (`rust/x run line wild`), and plays each of these games again natively on 1, 2, 3 and 8 threads, with every batch from its end, in Node and in a page; `--ways 1,arm1` adds the program of an ARM, by qemu. All have to come to the same sums. It takes a kept game or the settings of a battle too.
- **A game from its beginning,** also a mission with its camera and the orders of a player: a game that Rust has played under the other engine's client, in Node (`tools/rust/node-logic.ts`) or in a page, gives its history (`RustLogic.history`), and `judge/rustjudge.ts game:FOLDER@FRAME` looks at any of its frames in both engines.
- **What stands in two places:** `rust/x run line wild 1-40 whole=yes` asks again and again whether both say the same (who sits where, teams, power, radars, research, tunnels, ranks: `rust/line/src/whole.rs`), and whether anybody points to a row that nobody has any more.
- **What a saved game does not say:** `node judge/rustsaves.ts <Zero Hour> --states FOLDER` lets computers play, saves and loads again and again, and keeps the whole state before and behind it; `rust/x run line loaded FOLDER/900-before FOLDER/900-after` names each field that is another one then.
- **What people do:** a recording of the original's form is read natively (`rust/line/src/recording.rs`), by the rules it was made with. `rust/x run line again NAME.rep` plays it, and `node judge/rustjudge.ts GAME replay:NAME.rep --far 9000` lets both engines play it from its beginning and looks closely where they part. `judge/orders.ts --each` invents two people who press every button
  that they come by, and `judge/world.ts` a world in which they come by many. Orders call an upgrade by the number of its name, which is another one in each engine: `judge/rustturns.ts --upgrades` says the other's.
  Forty-six games of two to eight people are the same in both engines for 20 minutes or to their end, and so are six of 20 minutes in which two press every button: each sum, each random number, each turn. The judge gives a machine without a state one when it takes a sum, in both engines, as saving does: a game with sums and one without are two games. Not the same is what the original does with whoever sits in something that is taken away whole: it goes on with memory that it has given back.
- **The whole:** the exact order is compared with the original by the judge's dump, over the recording, the battles and the missions. The fast order runs through the same functions, and no other engine has it to be compared with: the one in TypeScript plays in the original's order only. What is asked of it is that every machine and every number of threads comes to the same, and that whole battles end as often and as fast as in the other order (`judge/rustbattle.ts`).
- **What is a must and what an aim:** all machines in a room come to the same, with any number of threads. To be the original bit for bit is an aim, and the best way to find mistakes: where it costs speed, or holds up a game that can be played, the engine may differ, and this page says where.
- **While one works:** debug assertions stop at a row that is nobody's, at a `Mine` of somebody else, and at a look at others in the batch in which all move.

### Threads

`Threads` cuts a batch into pieces of 64 units, and whoever is free takes the next one. What each leaves behind lies on cache lines of its own. Turns, what somebody is told, the filling of the cells, searches and sums run on all threads; deeds run on one. The result is the same with any
number, and tests run on one, three and eight, and with every batch from its end (`World::backwards`).

**Where the time of a frame goes:** `World::watch_it` begins to measure, and `w.mark("cells")` says what the time since the last mark was for. Each batch does it by itself, for its turns and for its deeds, and a new stage gets a mark of its own. `w.timed("NAME", |w| ..)` gives a part of a rule a line of its own. For each stage it says how much of it all threads could help with, for each class of modules how
long its turns take, and for each rank how many deeds there are. `march=600` of `judge-paths` prints it. What is on one thread are the deeds (`then`) and whatever goes over all objects in a loop.

`march=300 threads=1,2,4,8 runs=6` ends with a table: for each stage of each step the fastest of six runs, which do the same work, so what else the machine does falls out. 1,000 tanks on the march, natively, microseconds of a step and in brackets those on one thread:

| | 1 thread | 2 threads |
|---|--:|--:|
| all | 5115 (255) | 3747 (261) |
| THINK | 3397 (5) | 2340 (5) |
| MOVE | 452 (2) | 326 (3) |
| WAYS | 409 (0) | 316 (0) |
| who is seen (crowd, places) | 278 (8) | 192 (8) |
| who touches whom | 201 (2) | 182 (2) |
| MOVE, deeds (who stands in which cell) | 91 (91) | 95 (95) |
| sight | 79 (68) | 79 (67) |
| cells | 68 (3) | 82 (3) |
| THINK, deeds | 62 (20) | 56 (20) |
| REST | 27 (27) | 28 (28) |
| LAST | 20 (1) | 18 (1) |

**A twentieth stays on one thread,** so eight could make it six times as fast. Of 4,000 tanks it is a twenty-fifth, of a fight of 1,000 against 1,000 a fifteenth. Four and eight threads were no faster than two there, since the eight cores of that machine had more than enough other work: those columns are still to be measured on a quiet one.
On another machine, busy too, a step of 4,000 took 12.3 ms in the middle with one thread and 3.5 with eight.

`FAST=1 rust/x run fight time 1000 1000`, `rust/x node fight ...` and `rust/x page fight ...` measure a frame, on `THREADS=4`.

### Two hundred superweapons at once

Nothing forbids a player to build them, so it has to hold when all are fired in the same moment. Two tools try it: a third of each kind (particle cannon, nuclear missile, SCUD storm) stands in a ring around two armies that fight, loads, and is fired in one frame by the orders that a click gives.

- `rust/x run line hundred "SETTINGS" count=201 threads=4` does it natively, for up to 64 players, and `rust/x node line hundred ...` in Node. `node tools/hundred.ts FOLDER --count 201` does it in the page, with pictures (`--shots 0,5,10`), a saved game in the midst (`--save 8`), with the graphics card of the machine (`--card`), or among 64 computers (`--armies 64`).
- **First both count what struck:** a missile that bursts where it was sent, a beam that stands there. 201 of 201 with two players, 200 of 200 with eight, 192 of 192 with 64 (in the page 33 of them elsewhere, since a computer's scripts come before all orders and had fired them in that frame), and 201 of 201 with a saved game loaded in between. As long as one is missing no other number says anything. `rust/orders/tests/hundred.rs` has the same with things that are made up, in both orders, at 30 and 60 steps.
- **Then what each second costs,** since what counts is the worst one, and of it and of the slowest frame what for. On a worker with two or three times as much to do as it has processors, four threads, milliseconds for a thirtieth of a second (two steps): 13 in the worst second with two players and 7,200 things, 12 with eight, 16 with 64. The strike itself is the smaller part of that: what flies, burns and bursts takes some 3, the rest are the armies. Natively and in Node, on one thread and on four, it ends in the same state.
- `rust/x run line time GAME` says the same of any game that was kept.
- `rust/x run line rows FILE maps=maps/hidden` plays fights of two rows of units to their end, as the page does it for whoever writes a balance set ([balance.md](balance.md#try-it)): `node judge/rows.ts` writes such a file. Twenty-four take half a second on eight threads.

What gives way on the screen, by itself: puffs have a limit (the setting "Particle Cap"), light and round shapes go by `src/browser/stepdown.ts` when the card has too much to do, Eva says one sentence at a time and forgets what is old (7 for 201 at once, and 11 marks on the radar), the shake of the camera has an upper end, burnt places are 500 at most and the oldest goes. What a player has to see stays: every beam, every missile, every circle on the ground that says where one comes down. Two other ways to share the puffs were tried and left: with as many for each effect, or with three times as many in all (`--room 9000`), a hundred explosions become one white spot, and no beam and no cloud can be told from another. The clocks at the edge of the screen have one line for each player and kind when there are more of them than places (`src/engine/manytimers.ts`).

### What is open

What a rule leaves out, and what the original has there. Whoever writes it takes the line away.

- **Rules:** of effects and particle systems only the names are read, of weather and water nothing: the page has them from the TypeScript engine. In the first game a name has another number than in the original (`TheNameKeyGenerator`), and its recordings name upgrades by that number.
- **Base and money:** open: lines of walls end where one may not build and do not say so. **The start of a game** (crate `start`): open: a game that began in Rust alone is saved only with the blocks that Rust knows.
- **Shooting and dying** is whole: orders to attack, turrets, whom an idle unit takes by itself, weapons with all their rules, shells and missiles that fly, lasers, streams, mines, EMP, point defence, flares, friends who help, damage that arrives later, ranks, slow deaths, buildings that collapse, and what a death leaves behind (object creation lists). What is another than in the original: `Weapon.m_status` is worked out when somebody asks and not written down then, so a saved game can have another one there until the next shot (nothing goes by it); after loading a turret looks around by itself in another frame, since the original draws that by chance while it loads and keeps it nowhere. How fast all die is a setting for slow machines in the original and always 1 in a room: here it is 1 for everybody. Two equal sides win equally often in the fast order, whoever was made first (logic/tests/pieces.rs). Open: a weapon that is fired only once, without an owner who keeps it, shows no stream, and a power that sends an aircraft without a target makes one all the same, where the original makes none.
- **How things end** is whole: jets and helicopters that fall, battle buses, nuclear missiles, buildings and trees that fall over, what dies at a height, fire, poison, firestorms, avalanches, effects at the bones, crates and pilots that somebody leaves. What is another than in the original: where it takes a number of the picture for something that the state knows (when a falling building bursts next, when a bone smokes), which on each machine is another one, this engine makes one out of the number of the thing and the frame. In Optimized a rotor whose bone is not there falls where the helicopter is. `judge/seconds.ts --only die --rust 30 --first` finds 749 of 762 deaths of Zero Hour the same to the last digit, and none of the others parts by these modules. Open: a tree that falls keeps its shadow.
- **Special powers:** held against the original by `node judge/rustpowers.ts <Zero Hour> --unit NAME,NAME` (each power on each kind of target, turn by turn) and played by the mouse with `tools/thin.ts --only powers`. The two places from which a particle cannon's beams go up are those of the model's bones once it is unpacked; the original keeps where they were drawn when it first asked, which no rule asks, so `judge/rustjudge.ts` leaves them out.
- **The first game** begins, is played and won by the robot, saved and loaded, and on its 24 maps everybody finds his way (`rust/x run travel` without `GENERALS`). `judge/seconds.ts GAME/ZH_Generals --generals --first` holds all its things against the other engine to the last digit. Open: no battle of it has been held against the original turn by turn.
- **What flies:** with 30 steps 5,688 of 5,760 numbers of `judge/seconds.ts` for seven jets and helicopters are the original's. With 60 they do what they do with 30: `--only sortie` finds 192 of 192 numbers of a Raptor and 242 of 242 of a MiG the same. By Optimized, at either rate, they are home up to 0.3 s sooner than by Original, since they take the corner at the airfield in one go. Open: the sign over whom a jet aims at; the wave behind a dam has only been tried with things that are made up (`logic/tests/wave.rs`), not in the mission that has it, and not beside TypeScript, and what it floods keeps its shadow. The waves of a carrier leave in the same seconds as in TypeScript, but the ways of single jets part after some seconds, and why is not known. Who has lost his airfield looks for the nearest one that has a place. The original asks several of them, and keeps a place in each that it has asked.
- **The ground and who sees what** are as in the original. Open: water that rises and moves as a grid, which one mission has (`WaterGrid`), and the walls of a map when its border moves: nobody lays out the path finder's map anew, as in the original. In the original a building in the fog is remembered by whoever asked for it while it was in sight, and that is the player at this screen. Here all players remember what they have seen. Where a player has most (`getMostValuableLocation`, `getNearestGroupWithValue`) is added up when somebody asks, and not with every step of everybody.
- **Computer players:** what one remembers is a row (`AIPlayer`, in a skirmish `AISkirmishPlayer`, in `object/src/aiplayer.rs`), what it wants to build stands in `Player::m_pBuildList`. Its turn is in PLAYERS, and everything is a deed: a computer gives the same orders as a player, and pays. In most of its turns it finds nothing to do: such a one is left out, and only its clocks go on (`computer/src/quiet.rs`). Whoever gives `AIPlayer::update` something that comes at a time of its own says there when that is; `nobody_can_tell_which_turns_a_computer_leaves_out` finds what was forgotten. By the rules Original two of them play the same battle in both engines, with every random number, for half an hour or to its end: 20 of 20 hard against hard, 12 of 12 medium, 12 of 12 easy, 12 of 12 hard against a lower level (six sides, three maps). By Optimized no two battles are the same. Of 400 hard against hard 288 were won within half an hour in TypeScript and 290 in Rust, after 20 minutes in the mean, and none of the six sides wins more often in one of them than chance allows (each had some 133 battles, which tell a difference of 12 in 100). What they earn, build, send out and lose agrees too, but for two things that are so on purpose: whoever is sent to the nearest of something goes to the one that is really nearest ([fast-order.md](fast-order.md)), and soldiers get into houses to which the original finds no way ([large-battles.md](large-battles.md)). Scripts call it by the names of `Player.cpp`. Faults of the original that only make it play worse stay, and say so where they are. One that makes the game stand still for ever is mended by both rules and in both engines: of one kind of team that scripts order no more than 500 wait to be built (`MOST_WAITING_TEAMS`). What a game forbids (docs/pro-rules.md) stands in `object/src/prorules.rs`. A scout drone flies to where its master has asked for a way and not to the last point of it, which only the master knows.
- **Macro mode** is a game of five steps a second that nobody plays, with simpler forms of driving and shooting, to try plans in seconds ([macro.md](macro.md)). A rule asks `w.isMacro()` and never how many steps there are.
- **Brutal,** a fourth level above Hard, is not the original's: it thinks for itself, without the scripts of its side, and knows only what its own have seen ([levels.md](levels.md)). What it does otherwise among more than eight stands in `computer/src/many.rs`.
- **Computer players among many,** in a game by the rules Optimized that more than eight have begun (`isManyPlayers`); with eight or fewer they are the original's. What a level can is a row of numbers, in `computer/src/growth.rs` for what it builds and in `war.rs` for its armies. The scripts go on to say what is built and trained, and when. With money in hand it builds more of it: factories, land with supplies, superweapons. Not before its first supply center stands, though, when it has no more than a small war begins with: the original's scripts sell all that somebody has who is down to 2,000 dollars without one, and barracks bought before it put up to one in three of the Air Force General's computers out in the second minute. What earns without supplies (`computer/src/income.rs`: drop zones, markets, hackers, known by their modules) it goes on building for as long as one more pays for itself before it is likely to fall: its price, with the power that it needs, over what it brings in a minute, against how long this player's buildings have stood lately and whether one has fallen just there. A share of what comes in is put aside for it, which soldiers do not touch unless enemies stand in the base. Hackers have a barracks of their own; each thing stands apart from the others, away from the enemies and, for the higher levels, under a gun that hits planes; and single soldiers take every building of the map that pays and lies nearer to this base than to others, also back from an enemy. Only where a team goes that they send to the enemy is no longer theirs: whoever is near, weak, strikes or grows too large is the enemy, asked anew every five seconds; what has been trained gathers at home and sets out as one army, goes on from building to building and from enemy to enemy, gets help before anybody else is attacked when it is too weak, and comes home when the base falls into danger; everybody who stands in the base is seen, and not only the enemy of the day; planes that stand idle fly where an army is; an army knows only what its owner has seen (`knows` in `search.rs`), so it goes to a building that somebody has seen, or to the place where the enemy has begun as long as nobody has looked around there; of whom nobody knows where he is, squads look for him, piece by piece of the map, those first that nobody has seen for longest; superweapons strike when an army is there, and no more than three a minute the same one. A saved game does not have its armies: behind loading they come home and set out anew. `judge/melee.ts` lets computers play everybody against everybody and says who is after whom, whose armies stand still, where money lies, and when it is over; with `--same` it holds the sums of games from two builds against each other, class by class.
- **Scripts:** all 103 conditions and 343 actions are there. A sound that a script plays draws the random number with which the original picks one of its files, by the rules Original (`audioeventinfo.rs`). When the camera has come to its end the page says too whether time still stands still for it: a turn or a way lets it go on, and a zoom alone does not. Open: in a game against others nobody answers for films and the camera, and "the one who sits here has won" is another one on each machine.
- **Ways:** found and made shorter as in the original. Open: in Optimized, two who choose the same place to go to (not to shoot from) at the same time both get it; where the original runs out of infos for its cells in the middle of a search over blocks it would crash, and the one in TypeScript goes over to another way to search, which is not here; the path finder that the reference repairs for itself (`s_useFixedPathfinding`) is not here; on a bridge the first cell of `tightenPath` has zeros where the original has what the bridge has left on the stack.
- **Teams and armies** are as in the original: who is in which team, what state it is in and which scripts hang on it is the same byte for byte 100 frames after loading in four saved games. From 20 cuts out of ten battles of computers the same people are in all teams in each of 2,000 frames, and the whole block of teams is the same (`judge/rustjudge.ts` says it in its first lines; it gives Rust the other engine's random numbers in each frame). All states of an AI are there. The one difference: a team does not forget by itself a common target that it may not attack any more, whoever asks for it is told that there is none.
- **Driving, hovering and flying** are whole: `judge/seconds.ts --only drive` finds all things of the game the same that have a class of their own here. In Optimized, at 60 steps a second, a vehicle that turns on its way needs up to a tenth of a second less than at 30, since it looks twice as often where it has to go, and where a plane is on its circle when it gets an order is another place.
- **Being inside**, different: in TypeScript a vehicle that comes with a turret of its own on top gets a second one whenever a game is loaded, which belongs to nobody, stands on the map and is bumped into; here none is made.
- **What is small:** the static variable by which the original lets the first `UpgradedBoost` that is ever looked at decide for all others is left out, in Original too. The bones of a detector, the shimmer of who hides and the mark below a horde are the page's (`src/rust/small.ts`); a bomb truck does not show a new disguise by the crate that draws.
- **Saved games:** the block of what each player has seen goes on as it was read. Who the players are and which kinds of teams there are comes from the page (`src/rust/beside.ts`), since the original takes it from the map
  before it reads the file. The original makes each thing anew before it reads it, and so keeps by mistake numbers of warehouses that nobody has, a radar of the neutral player, and the mine clearers of a dozer at work: these are left out.
- **Bridges** break as in the original. Nobody can order one to be repaired there either (`ActionManager::canRepairObject` refuses every bridge, in both games), so the scaffolds for it are left out. Different: a loaded game knows at once which bridges are broken, in the original it learns that when the next one breaks, and until then units drive over them.
- **Height above the ground:** by the rules Original a thing keeps what it was for the place where it stands, as the original does: also when the ground below it is made flat for a building, so that a hole on which its building rises again is still on the ground and poison reaches it. Different: the original adds each change of height to what it has kept, and has other last digits after many steps.
- **Trains** have their turn as a whole, in one deed, since each car moves the next one. Left out: how loud a joint of the track and an impact are, which goes by speed and mass.

## Building

`rust/x` does everything, on Linux and macOS, with [rustup](https://rustup.rs) and, for WebAssembly, Node:

| | |
|---|---|
| `rust/x check` | Compiler and lints, in seconds after a change. It puts the form of the text right (rustfmt) |
| `rust/x test [CRATE...]` | Tests, natively. With `WASM=1` as WebAssembly |
| `rust/x run CRATE [WORDS...]` | The program of a crate, natively. With `FAST=1` as players get it |
| `rust/x node CRATE [WORDS...]` | The same program as WebAssembly in Node |
| `rust/x page CRATE [WORDS...]` | The same in a worker of a page, in Chromium or with `BROWSER=firefox` or `webkit` |
| `rust/x arm CRATE [WORDS...]` | As the program of an ARM of 64 bits, by qemu-aarch64 (`QEMU` says where it is): slow, and the numbers have to be the same |
| `rust/x wasm CRATE` | Only builds it, into `build/rust`: once for one thread, once for several. `FAST=1` with `web` or `drawpage` takes what is built of main already when nothing that the crate is made of is other here; `EXACT=1` compiles it in any case |
| `rust/x same CRATE WORDS...` | Whether a program says the same everywhere ("The same bits everywhere") |
| `rust/x all` | What has to go through before a change lands |

What is built lies below `~/.cache/generals-rust` (or `ENGINE_HOME`), a folder for each branch, and beside them a store in which `rust/tools/cache.rs` finds by its contents what any branch or copy of the repository has built before.
Nothing is written into the tree but `build/rust`.

`THREADS=4` runs a program on so many threads, in all three ways. `rust/x all` runs `threads` in each of them on one and on five, and compares.

To measure, set `FAST=1`, and keep what is measured in a function of its own (`#[inline(never)]`): V8 begins with slow code and takes the fast one at the next call, so a loop in `main` stays slow. On a machine with other work the
best of many rounds says more than the middle one. So measured, `threads 4000 300` on a processor with four cores: a step takes 13 ms on one thread, 6.7 on two, 3.9 on four, in Chromium and Node as natively, and work with nothing in it 0.1 to 2 microseconds.

V8, seen in Node 24, can die of a loop over `n * n` that asks for `% n` and `/ n`: its own compiler divides by 0, some hundred frames after the start, and the process ends with "Floating point exception" and no other word. `--no-wasm-loop-unrolling` keeps it alive, and `tools/rust.ts` says so to Node by itself. A browser with a V8 of that age would die too: write two loops, one within the other.

## WebAssembly

The targets are `wasm32-wasip1` and, for several threads, `wasm32-wasip1-threads`: Rust's standard library comes built for both, so `println!`, `Instant` and `std::thread` work, and one program runs in all ways. What the library asks for
is a small table of functions, `src/rust/system.ts`. `src/rust/program.ts` loads a program. Its threads are workers that wait before it begins (`helper.ts`, `thread.ts`, `waiting.ts`), since a worker that waits for its threads can start none.

Memory that threads share grows by 32 MB, and before a job begins (`rust/threads/src/memory.rs`): Node 24 tells a thread too late that another one has let it grow, and what it then copies there stops it with "memory access out of bounds". `rust/x node threads grow` shows it when that file is taken out. No browser was seen to do so.

Memory that threads share has to say at once how far it may grow. `rust/x` says 2 GB (rustc alone says 1), and `src/rust/program.ts` asks the browser for it, and for less where it refuses. For more the page would have to read addresses as numbers without a sign.

A page may share memory between workers only when it is alone in its process: with HTTPS or on the machine itself, and with the headers `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`. Elsewhere the
program for one thread runs, with the same results. SIMD is of the fixed kind, which every browser since 2023 has. In one without it the engine in TypeScript plays: [two-engines.md](two-engines.md).

There is no wasm-bindgen: what page and engine say to each other are a few functions that both sides write down by hand, and nothing has to be generated or fit by its version.

## In the page

A game in the page has this engine for its logic, under the client of the one in TypeScript: windows, control bar, pointer, camera, sound and picture are that one's. `&threads=4` says on how many threads. Without it a small game is worked out on one, and from a thousand on who move on up to four, so that four processors are left to the rest. What this game has asked
for and nobody has written yet stands in the upper right corner of the page.

- **A skirmish and a game against others begin in both.** The one in TypeScript has the map and its first frame, for the picture. `src/rust/handed.ts` hands over what the slots say, and `rust/line/src/game.rs` begins the same game by itself (`rust/start`): where there are threads on that of the rules, while the page loads the map (`Desk::expect`), and else behind it while the loading screen still stands ([loading.md](loading.md)). Every other game goes over as it stands: a saved game of this moment, and what no such file says
  (`src/rust/beside.ts`). In `src/engine/gameengine.ts` that is one line: who is called in the place of `GameLogic.UPDATE`.
- **So does a mission,** and a battle of the Generals Challenge (`src/rust/mission.ts`), with the random numbers of the other engine, and goes on in the original's order like every game by the rules Original. A saved game would not say in which order everybody has his turn, and with another order no old winning orders win. All 65 battles of the Challenge have been won on this engine, and those that were played in both with a player's kept orders are the same in every frame, to the last random number.
- **30 or 60 steps a second:** the page has 30 frames a second, and its clocks count them. A skirmish or a room by the rules Optimized has two steps in each of them (`line::stepsInFrame`), and `rust/engine/src/twins.rs` turns every number of a frame over. A game that goes over as it stands keeps 30. When the logic takes more than 20 of the 33 milliseconds of a frame the game goes on with 30
  (`src/rust/steps.ts`), and with 60 again when it has been easy for a while: alone by an order to oneself, in a room by the relay's word for all ([multiplayer.md](multiplayer.md)). That order, MSG_STEPS, stands in recordings. A saved game says how many it has in a block
  of its own, CHUNK_RustSteps.
- **Behind its first frame this engine says all that is there.** What stands at the page with the same number and of the same kind stays, and everything else goes.
- **Its objects are twins from then on:** the control bar and the pointer ask them, but none of them has a turn. In each frame the orders of the players go over (`rust/orders` is GameLogicDispatch.cpp), and what comes back is set on the twins.
- **Whoever writes to a row is seen without doing anything for it.** `rust/engine/src/twins.rs` looks at all things behind each frame and hands over what is another than before: who is new, who has gone, place, speed, health, status, model conditions, owner, level. A field that windows or pictures
  need and that is not among them gets a line there and one in `src/rust/twins.ts`. Most buttons go by what somebody is at: `deeds` there.
- **What happens and is no thing** (a shot, an effect, a sound, a line of text) a rule says with `show(w, Audience::Thing, Seen::Shot { .. })`, from a turn or a deed. `Audience` says for whom it is.
- **What nobody tells is missing without a word:** a turret that looks ahead, a gun that is not heard. Two programs ask for that. In both engines they play the same battle by the rules Original, which is the same in both for minutes: `judge/heard.ts`
  counts each sound, particle system, mark, line and decal by its name, and `judge/twinfields.ts` holds each field of each object that the client reads against the twin's. With `--zoo` both of them have one of everything that can be built, and orders for all of them: a battle has hardly any charges, drop zones or formations in it. `judge/pointer.ts` asks the buttons of each kind of thing, and the pointer with it over each other kind, in both engines.
- **The rules have a thread and a clock of their own** (`rust/engine/src/desk.rs`, `RustLogic.goes`, `news` and `rest`), wherever the browser lets a page share memory, also where only one thread is theirs. A frame is carried out when it is due, whatever the page does, and the page waits for none. Behind a frame the rules lay down what has become of whom, if the
  page has taken away what lay there; if not they go on, and the next time all of it lies there, with the head of each frame since: which orders counted in it, what the recording and the scripts of the page need of it, how long it took. So a page that needs 60 ms for a picture costs the game nothing, and a frame of the rules that takes long stops no picture,
  no camera and no click.
  - **What the picture asks of somebody between two frames** is laid down with them (`Stand` in `lean.rs`), since the world is changing meanwhile. So lending, drawing and giving back need no wait. The radar's far units, the strengths in the list and the counters of scripts are told with each frame as long as somebody asks for them (`Question`).
  - **Whatever needs the world to stand still** calls `rest()` first: a saved game, a state, a test. So does the engine of the page where each picture has its frame, as in films and when a script leads the camera, in a pause, when a game begins or ends, and in missions and recordings: there it calls for each frame as before. `rust.isCalled = true`
  does that always, for tools that look at each call.
  - **A camera that jumps** is heard of with the next frame of the rules. Whoever stands where it looks now, and was not told of in each frame, is there one or two pictures later.
  - Alone a page that says nothing for a second has a game that stands still (`ALONE`): nobody plays on whose page hangs.
  - **In a room** the line says when each frame is due. The page hands each one over as soon as it has come (`Network.ahead`), which is some frames before its time, so the others do not notice a picture of 100 ms here either. What the line asks for behind a frame, a sum or the state, the rules work out there. Whoever is healed, or has far to go, is called for each frame until he is back. `tools/netrobot.ts --free` plays rooms so, with pages in them, and compares the sums of all.
  - `node judge/rusttwins.ts FOLDER --many 6 --apart 4 --counts` plays it without a page, and the twins, and every sound, flash and voice, are the same as with a call for each frame.
- **Of several frames without a picture between them only the last one is told** (`Play::frame`, `RustLogic.UPDATE`), since that costs the page as much again as the rules. What has become of all things comes whole with it. Shots, sounds and words of the others are kept as they were sifted in their frame, and who has gone meanwhile and did something
  before goes only behind that, so that his shot still has its flash. `node judge/rusttwins.ts FOLDER --many 6 --told 6 --counts` counts them all against a page that hears of each frame: of 18,618 all are there.
- Whenever a game begins, is loaded, or is changed around this engine, all is handed over anew. What the page keeps by the numbers of things is an `ofThisGame(new Map())` (`src/rust/thisgame.ts`) and empty behind each game: the next one gives these
  numbers to others. `judge/again.ts` plays one game after the other in the same program and says what stays of each.
- What the players see of the map comes from this engine, cell by cell where it changes (`src/rust/fog.ts`), and the fog, the radar and the pointer go by it.
- Whether something may be built at a place is worked out by the twins' own path finder: it looks at its zones only while somebody looks for a place.
- **Who is out of sight sleeps** (`rust/engine/src/eyes.rs`, `src/rust/eyes.ts`), by the rules Optimized. Before each frame the page says where its camera looks. Who stands farther than some 300 from there, a soldier or a vehicle 120, is looked at in each 16th frame only, so nothing of his twin is older than half a second, and the client
  passes by him. A soldier or a vehicle that is nearer and not yet in the picture is told of in each fourth frame, and at once when the camera moves towards him. Rust keeps for each thing what the page knows of it: when he comes into sight the difference is told, as ever, and there is no second way. Whoever is chosen, under the pointer or followed by the camera, and the buildings and dozers of whoever sits there, never sleep. When the camera jumps, or the game stands still and
  the player looks around, those who are there now are told at once (`RustLogic.see`). A house out of sight is still asked now and then whether it is seen, since it is remembered as it was then.
- **A shell or a piece of debris far away has no twin at all.** What is seen of it and lasts, such as its model and its smoke, waits until it comes near (`Twins::sift`). Flashes of guns that nobody sees are not told.
- **Nobody has a twin of a unit that he does not see and that is another's** (`isLeftOut` in `eyes.rs`), by the rules Optimized and but for missions, whose scripts speak of units by name. With 64 armies these are nearly all. Whoever is seen
  gets his twin in that moment, and whom nobody has seen for a minute loses it again. Whoever sits in something is here when that is. The same holds for wrecks, for fields of fire or poison, and for lasers that begin far away: among 64 armies ten of these are new in each frame. What the page needs of the others all the same it asks Rust for, place by place (`RustLogic.forEachFar`): their points on the radar, and how many each army has. `Player.m_unseen` says
  whether somebody still has units. Code in `src/` that goes over all things finds those that have a twin, so it has to ask there too if it means everybody.
- **Who has nothing new is drawn by Rust** (`rust/engine/src/lent.rs`, `src/rust/lent.ts`). Of all that is in the picture hardly anything has something new in a frame but its place, its turn and the next moment of its movement. So when the client has drawn something once it lends the rows that it has written for the crate `draw`
  ([rust-draw.md](rust-draw.md)). From then on they go from here into the picture, and only those numbers are made anew, here: also how a vehicle leans, sways and bounces, its treads, wheels and turrets (`lean.rs`, which is the client's part of Drawable.cpp and of the draw modules). In each frame a look at some fields says whether anything else
  has become of it: another state of its model, a shot, a tint, a choice, a part that is hidden. Then the client has it back before it draws, with how far it leans by now, and may lend it again behind the next picture. Houses and rocks are lent like all others. The client keeps the dust, the tracks on the ground, the bars and the marks above
  it, and the twin stands where its thing stands. What is lent is the same picture: `tools/thin.ts` holds each row against the one that the client would write, in every picture.
- `rust.eyes.isOff = rust.lent.isOff = true` in the page lets nobody sleep and has the client draw everybody: `tools/thin.ts --all`, `tools/parts.ts --awake`.

### What a frame costs in the page

`--hackers 10000` has so many who sit and earn in the middle of the map meanwhile, and `--profile --names` names the functions of Rust too. `node tools/parts.ts FOLDER` says it part by part: a fight of two in the middle of Meridian with as many units as one wants, or `--armies 64`, first looked at from a corner of the map and then from the middle of the fight. The card is idle. `--awake` is the page before: everybody has a twin that is told of in
each frame, and the client draws them all. `--profile` and `--garbage` name the functions, `--memory` says what the page holds. Milliseconds of the processor for a thirtieth of a second in the thread of the game, in the mean of eight seconds, one game each on a rented machine with nothing else to do, without the files that are read for
the first time. In the last column stands the page before, and in brackets its logic, which is the same work: where that is another number the machine was faster or slower.

| | logic | words of Rust | twins | client | scene and rows | tape | beside the logic | before |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| 200 units, out of sight | 7.6 | 0.7 | 1.4 | 3.2 | 1.6 | 2.6 | 9.4 | |
| 200, in sight | 5.8 | 1.1 | 3.4 | 4.6 | 3.9 | 3.1 | 16.0 | |
| 500, out of sight | 11.7 | 0.8 | 1.8 | 3.8 | 2.1 | 3.5 | 12.0 | |
| 500, in sight | 12.2 | 2.2 | 6.2 | 8.9 | 4.9 | 3.9 | 26.2 | |
| 1,000, out of sight | 14.5 | 0.7 | 1.9 | 3.0 | 1.2 | 2.6 | 9.4 | 47.7 (35.2) |
| 1,000, in sight | 16.1 | 2.4 | 6.6 | 7.5 | 4.8 | 3.4 | 24.7 | 58.3 (28.7) |
| 2,000, out of sight | 20.4 | 0.8 | 1.9 | 3.5 | 1.0 | 2.1 | 9.3 | |
| 2,000, in sight | 38.7 | 4.0 | 11.1 | 11.3 | 9.1 | 6.1 | 41.7 | |
| 4,000, out of sight | 55.4 | 1.9 | 3.4 | 7.0 | 1.9 | 3.2 | 17.4 | 42.6 (50.2) |
| 4,000, in sight | 58.6 | 4.5 | 9.7 | 14.6 | 20.1 | 8.2 | 57.1 | 73.1 (48.3) |
| 64 armies with 5,000, four threads, out of sight | 58.7 | 3.0 | 7.4 | 5.2 | 1.5 | 4.9 | 22.1 | 77.1 (35.4) |
| the same, in sight | 49.6 | 3.3 | 5.4 | 6.1 | 3.4 | 5.7 | 23.9 | 85.4 (36.9) |

**Whoever is not touched is not looked at** (`Still` in `rust/engine/src/twins.rs`): of whom nothing was written since the page was told last, and nothing that it hears of him hangs on others or on the time, there is nothing to tell, and a few numbers beside each other say whether the camera sees him still. So is a
model that Rust draws and that stands (`rust/engine/src/lent.rs`). 10,000 who sit and earn, a thousand of them in the picture, four threads, the same busy kind of worker: 174 ms beside the logic before, 24 now. Two thirds of it were numbers that rise, one drawing and one list for each: `src/engine/floatingtexts.ts` has those that
say the same and stand near each other in one.

"Client" is what stands behind the twins in the frame, the loop over all drawables, the windows and the sound. With two players one's own 2,000 soldiers have a twin wherever they are, and in the middle of the fight a thousand of them stand near the picture. A new twin takes a third of a millisecond there, so a camera that jumps to an army
of 300 which nobody has seen for a minute stands still for a tenth of a second.

**One game is one throw:** 4,000 units in sight came to 35, 39, 40 and 57 ms beside the logic in four games on different workers, with versions that differ little. The table has the slowest. More games, on a worker that was busy with something else too:

| | logic | words of Rust | twins | client | scene and rows | tape | beside the logic | before |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| 300 units, out of sight, two processors (`taskset -c 0,1`) | 8.5 | 0.5 | 1.2 | 3.2 | 1.5 | 2.9 | 9.4 | 13.6 (7.1) |
| 300, in sight, two processors | 5.5 | 1.1 | 3.0 | 4.4 | 3.4 | 2.7 | 14.5 | 19.0 (5.9) |
| 1,000, out of sight, four threads | 12.7 | 0.6 | 1.6 | 2.7 | 0.7 | 2.0 | 7.7 | |
| 1,000, in sight, four threads | 18.6 | 2.9 | 7.9 | 7.9 | 5.1 | 3.4 | 27.1 | |
| 4,000, out of sight, four threads | 34.9 | 1.9 | 3.7 | 6.1 | 1.0 | 2.5 | 15.2 | |
| 4,000, in sight, four threads | 33.5 | 4.2 | 9.4 | 11.5 | 8.7 | 6.2 | 40.0 | |

**From 400 things with an AI on several threads work** (`MANY` in `rust/engine/src/play.rs`). Two armies at each other on busy machines, one thread and four, four games each, milliseconds of the logic that a quarter of the frames stay below: with 150 units 2.9 to 4.0 and 2.9 to 5.3, with 300 4.9 to 5.8 and 4.7 to 5.1, with 600 7.7 to 10.5 and 6.7 to 8.1.

`node tools/thin.ts FOLDER` plays it with the mouse, as far as it has come, with `--shots` takes a picture of each step, and holds the twins against this engine in every frame.

### A match of sixty-four

`http://localhost:8000/?armies=64` begins one at once: 64 computers, medium and hard, everybody against everybody, and whoever sits at the page watches. `&play=40&army=China` is one of them instead. `&map=Lantern City` says another of our maps, `&seed=7` always the same match, `&threads=8` on how many threads; without
it all but two that the machine has. `&level=brutal` makes all computers as strong, and with `&teams=4` those who stand beside each other belong together.

**The menu of a skirmish has it too,** under "More" (`offer.ts`): 16, 32 or 64 armies, as many as one of our maps has places, on which of these maps, how strong the computers are, and how many teams. More opens by itself when somebody takes such a map from the list, whose own window has eight rows. What he has chosen there for himself holds in the match as well: name, color, army, cash, the limit of superweapons, speed, camera, pro rules and the balance set.

- **What stands there at first is the most that this computer bears** (`strength.ts`): a piece of work of some milliseconds says how quick one processor is, the browser how many there are and how much memory, and both are held against wars of 16, 32 and 64 that were measured. Of a number that is too much one reads before how slow its largest battles would be.
- **A picture of the map has all places** (`src/browser/page/places.ts`), each with the number and the color that its army has in the match. It lies beside the list of maps too, in a skirmish as in a room, and in a room for more than eight behind "Places", where the names are. The small picture of the game's own windows has a point for each.
- `node tools/largealone.ts FOLDER --size 1440x900,1024x600` goes from the start page into such a match by clicks alone, and says yes or NO of each step.

- **The game knows nothing of it.** `src/rust/match/match.ts` puts the same settings together that the menu would, and begins a skirmish with them. The twelve armies come equally often, and the same ones live far apart.
- **A page with `&armies` has room for 64** (`src/engine/many.ts`): the lists of the engine in TypeScript are as long as its two numbers from the moment in which it is loaded. Every other page has the 8 and 16 of the original. Windows that have eight rows show eight. The sets of players of that engine end at 32, so nothing that
  counts may ask them: who sees what, who is out and who has won comes from Rust.
- **Where the camera looks** says `director.ts`, which has numbers and the time and no picture. It looks for a place where two armies meet: all who stand there but those of the strongest one, times the root of how many shoot. It stays for ten seconds at least and sees the fight through, comes lower where many fight, glides to
  what is near and cuts to what is far. As long as nobody fights it visits the bases where most is being built. When a superweapon is launched it is there before the strike (`Seen::Launch`: for whoever watches alone). Whoever scrolls, turns the wheel or clicks on the radar or on a row of the list has the camera until he presses F.
- **The director is tried over a whole war in seconds:** `node judge/melee.ts GAME --map Meridian --count 64 --to FOLDER -- track=FOLDER/war.track` plays one without a page, and `node tools/director.ts FOLDER/war.track` says how often it would fly, how long it would stay, and how many fight where it stands, beside the best place
  of the map at that moment.
- **Nobody tells 64 colours apart,** so each has a number too, at his base, at whatever the mouse points at, in the list and on the radar around the mouse (`signs.ts`).
- **What goes on** stands in a line over the picture of whoever watches, and in a window for a streaming program ([streaming.md](streaming.md)). `rust/warmap` counts for both, once in a second.
- **With its game it ends:** in the next one from the menu nothing is left of list, numbers and camera, and a saved match that is loaded has them again.
- `node tools/match.ts FOLDER --armies 64 --at 60,300` looks at it, without `--at` only says who has what and plays it as fast as it goes, and with `--end 130` until one is left. `--hands` tries with mouse and keys what somebody can do who watches.

`?rust=show` starts this engine alone, and `src/browser/page/which.ts` is the place where the page chooses between the two. It runs in a worker, and has the same letters with the page as the one in TypeScript: `src/rust/page.ts` for this one, `src/browser/page/worker.ts` for the other.

- `rust/engine` is the whole of it, and runs without a page too: `rust/x run engine 100`, or `rust/x node engine 100`, with the folders of the games in `ZEROHOUR` and `GENERALS`. `rust/web` has the functions that the page calls: `start`,
  `hear` for a letter, `picture` for each picture of the screen. `rust/page` has those that a program calls, from any thread: `say` for a letter, and the player's folders. What stands in a letter from the page are lines NAME=VALUE, and in one to it JSON, or bytes where `src/rust/page.ts` says so.
- The picture is drawn on the thread that the page calls. The logic has one of its own beside it (`threads::Beside`), and `threads::Threads` works for the logic. With one thread the same code does one after the other.
- A panic ends the game as an error of the other engine does: its words and the names of the functions stand in what the page shows. Also one of a thread beside: whoever waits for it hears no messages, so it leaves its words in the waiting room
  (`src/rust/waiting.ts`), and the one that waits looks there.

Until this engine has a client of its own, `?rust=show` shows models out of the player's files that turn round (`rust/engine/src/show.rs`). They go the way of a game: the thread of the logic reads them and writes the frames, the one of the picture draws
what is there, between two frames too.

The page is built with what lies in `build/rust` (`rust/x wasm web`, `rust/x wasm drawpage`), as long as it fits: `tools/rust/built.ts` makes a number out of the source that settles what page and crate say to each other, and takes no build
with another one. Without Rust it takes the build with that number from the branches `engine-built` and `drawpage-built`. They hold nothing but the last few builds side by side, each for one number, in a single commit without a past, and
git fetches them with the rest. Where nothing fits, whoever builds the page reads so, with what to do.

`main` is some minutes ahead of its builds: nobody who lands waits for one. Behind each landing a program builds the newest commit and puts it on the branch (`node tools/rust/built.ts publish`). Whoever takes a commit that has just landed, and has no Rust,
waits for its build when he builds the page. The rules of the game are no part of the number of `web`, so a build that fits may have older ones: it is made anew when it is half an hour old. A commit that was passed over, since a later one came too soon, has none. The branch `built` is always the newest commit that has both: whoever only wants to play, and has no Rust, takes that one.

## Crates

- A crate is a folder in `rust/`, and has its name. A new folder is all it takes: nobody has to change the workspace's `Cargo.toml`. It depends on others by `path = "../math"`, and says `[lints] workspace = true`.
- The crates of the simulation depend on nobody else's. Where another crate needs a foreign one, it is pinned (`=1.2.3`) and stands in NOTICES.md. As long as there is none, `Cargo.lock` is not kept.
- `unsafe` stands only where it was measured to be needed, and says in one line why it is right.

## The same bits everywhere

`rust/x check` refuses what gives another result on another machine: sines and powers of the standard library, `min` and `max` of floats, a fused multiply-add, the chance order of `HashMap`. `rust/clippy.toml` has the list and says what
stands there instead. A crate in which that does no harm allows it at its top. A result must not hang on the number of threads either: the crate `threads` cuts the work into the same parts however many there are.

`rust/x same CRATE WORDS...` runs a program everywhere and compares the first word that it says: natively, in Node and in browsers, on one thread and on several, and with `ARM=1` for ARM too, in qemu. A whole match, in which the number of steps a second changes twice, is
`ARM=1 BROWSERS='chromium firefox webkit' THREADS=8 rust/x same line again 'US=1;M=07maps/twilight flame;MC=0;MS=0;SD=5;C=100;SR=0;SC=20000;O=N;S=CH,-1,-1,-1,-1:CH,-1,-1,-1,-1:CM,-1,-1,-1,-1:CM,-1,-1,-1,-1:X:X:X:X:;' steps=27000 change=6000:30,12000:60`.

On real ARM processors, one with Linux and one of Apple's, the workflow `.github/workflows/same.yml` lets the tests play their invented battles, of whose things nothing stems from the game, and holds the sum of each battle against that of a PC; so it does with the small fight in Chromium, Firefox and
WebKit there. `git push origin HEAD:refs/heads/same` begins it. With `SUMS=FILE` in front of it `rust/x test logic` writes such sums anywhere. On 2027-01-01 478 battles were the same on a PC and on an ARM with Linux.

## Arithmetic

The crate `math` has what `src/engine` keeps in `gamemath.ts`, `wwmath.ts`, `matrix3d.ts`, `quat.ts`, `basetype.ts` and so on, a file for each, with the same names and endings (`Rotate_Z_float_float`). What is Rust's way here:

- The structs are plain numbers side by side, `Copy` and `repr(C)`. `a = b` copies. The C++'s operators are Rust's: `a + b`, `a * k`, `m * v`, `m[i][j]` for `Row[i][j]`, `v[i]`.
- What the C++ writes into a parameter comes back as the result: `Vector3::Cross_Product(&a, &b)`. So it never reads what it has just written. The constructors with other parameters are functions `of_...`: `Matrix3D::of_Quaternion_Vector3(&q, &p)`.
- A float becomes an int by `toInt` (`REAL_TO_INT`), or by one of the other rules of `basetype.rs`, never by `as`: `as` gives another number for what does not fit.
- Whoever looks at the bits of a float (a checksum, a file) asks `realBits` and not `to_bits`: which NaN an operation gives depends on the machine.
- `gamemath.rs` is written by `tools/gamemath-rust.ts` from the C, by way of clang's syntax tree, as `gamemath.ts` is by `tools/gamemath.ts`.
- A rule asks for a random number through the trait `RandomStream`. In the exact order `Seed` stands behind it, the original's generator, and in the fast one `UnitRandom`, which has numbers of its own for each unit. In a rule both are `w.int(lo, hi)`.
- `four` has what thousands of units need in a frame for four numbers at once: `sinCos`, `atan2`, `acos`, `toAngle`, `normalizeAngle`, square root, distance, products, the matrix of a unit from its angle and the ground,
  and random numbers in `unitrandom`. Each lane has the bits of the function for one number, so it makes no difference which of the two a rule takes, and who is left over at the end of a row goes one by one.

`node judge/rust-math.ts <GeneralsX> <GameMath> <GameEngine> --ways native,node,chromium,firefox,webkit` holds all of it against the compiled C and C++, over the inputs of `judge/numbers.ts`, `judge/wwmath.ts` and `judge/random.ts`.
With `--every 4096` the functions of one float are compared for every float there is. The tests `same:` hold the functions for four numbers against those for one. `rust/x test mathjudge` does the first block of each, without the C.

The random numbers and the lots of the fast order belong to the rules and stand in [fast-order.md](fast-order.md). `rust/math/tests/unitrandom.rs` asks what a player would: does any unit or place in the row win more often?

## The rules, saved games and the judge: one declaration

A class is declared once, with the macro `fields!` of the crate `fields`, whose head has all of its forms:

```rust
fields! {
    in Rules;
    pub struct PhysicsBehaviorModuleData : UpdateModuleData {
        m_mass: Real = DEFAULT_MASS, "Mass": INI::parsePositiveNonZeroReal;
        m_fireFXs: [FXListRef; 4], "FireFX": parseAllVetLevelsFXList, "VeterancyFireFX": parsePerVetLevelFXList;
    }
}
fields! {
    pub struct PhysicsBehavior : UpdateModule, version 2 {
        m_yawRate: Real, save;
        m_turning: PhysicsTurningType, save(since 2);
    }
}
```

The first is what a block of an INI file is read into, the second what a saved game, the checksum of a frame and the dump of the judge hold, in the order of the file. Names are the original's.

**The whole state** is more than a saved game. A field of what changes in a game says `save`, `state` (it changes, and the original forgets to save it) or `derived` (worked out again, and its comment says from what), or it does not compile.
All with `save` or `state` go into the state as bytes (`xfer::State`: `put` and `take`), with which somebody who has parted or comes late goes on, and into the sums (`xfer::sum`) that say where two machines differ.

`node tools/rustfields.ts <GeneralsMD/Code> <class>...` writes the declaration from the class in `src/engine`, its table and the header of the C++, as a beginning to go on from by hand.

### Rules

- A template is a `Ref`, a number in its store: `rules(w).TheWeaponStore[weapon]`. `rules(w).thing(it)`, `specialPower(it)` give the last override, which is what the functions of the original ask. `keyOf` gives its name back.
- The data of a module stand in `rust/rules/src/modules/`, a file for each of the original's, with the table of their tokens. `TheModuleFactory` lists all 212 kinds with the numbers of their classes. Where a constructor says more than `=` can, `module_data!(X: Base, set)` calls `X::set`.
- **What is not kept yet:** of effects and particles only the names (`names.rs`), of a sound its name, of modules that draw which model stands for which condition and its bones. Of global data what the logic asks.
- **The rules of one game** are made in this order: `Rules::load(files)`, `loadMap` for what the map says, `change(&changes.all)` for what its players have chosen (`Changes::read` has it from the settings of a game, one line after the other as in [balance.md](balance.md): new numbers, copies, bans), `finish(steps)`. After that they stay as they are.
- **Thirty or sixty steps a second:** the files are always read as the original reads them, in frames of 30 a second, and `finish(60)` turns all numbers over in one place (`rust/ini/src/rate.rs`): durations twice, so that one which the original rounds up stays as long as it was; speeds, turning and pushes half; acceleration and gravity a quarter; friction so that two steps leave as much as one frame.
  What a number counts says the function that reads it in the table. Where the file counts in frames without saying so, the table says `inFrames(..)` or `perFrame(..)`: whoever finds one more puts it there. A rule takes such a number as it is: `perStep` and `frames` are for bare numbers of the C++, and `test/rates.test.ts` finds a field that is turned over twice. What a rule multiplies in each frame (damping, a train's braking) stays in the files' form and goes through `eachStep`. A clock that goes down by one in each step and acts in the one after 0 waits a frame more than it says, and `andOneFrame` makes that as long at 60. `rust/x run judge-files rates <Zero Hour>` lists all numbers that change.
- **The first game** has the same rules with a few other names and limits: `RTS::setGenerals(true)` before `Rules::load`, and `RTS::GENERALS()` where the original has an `#if` for it. `node judge/rustrules.ts --generals <Generals>` holds them against the TypeScript's.
- A new game takes its rules fresh from the files. `Rules::reset` is there as well, since the original goes from one map to the next with what the last one has left behind: weapons, upgrades and locomotors of shared modules.

### Bones

The logic asks models for places: windows from which one shoots, doors, docks, runways, muzzles. They are those of the model that stands for the thing's condition (`Object.m_modelCondition`), at the beginning of the first animation of that condition, and never those of the picture. `rust/rules/src/bones.rs` reads them from the player's files when somebody asks for the first time. They depend on nothing but the files.

- `Object::getSingleLogicalBonePosition(w, it, b"ExitStart")`: in the world, and the thing's own place if there is no such bone. `getMultiLogicalBonePosition(w, it, b"FIREPOINT", 10, true)`: FIREPOINT01, 02 and so on. `getPristineBonePosition(s)`: seen from the thing itself. `getSingleLogicalBonePositionOnTurret`: as its turret stands.
- `Drawable_getProjectileLaunchOffset` and `Drawable_getBarrelCount`: the muzzles of a weapon.
- `node judge/rustbones.ts <Zero Hour>` holds all 137,000 bones and muzzles that the logic can ask for against those of the engine in TypeScript.

### Scripts

`rust/scripts/src/templates.rs` is one table: each condition and each action with its name, the types of its arguments and its function, `NAMED_MOVE_TO(UNIT, WAYPOINT) => Here(doNamedMoveToWaypoint)`. Whoever adds one adds a line there. `Here` is done by the rules, `Page` by whoever shows the game, `Both` by both.

- **Who has his turn when** (`ScriptTurns`): 30 times a second all of them, as in the original. With more than eight players, which is by Optimized alone, each computer has a step of his own, and while more than 32 computers live each has 15 turns a second. Clocks and counters of scripts go on as before.
- **A script does not change in a game.** Scripts lie behind an `Arc` in the order of their sides, and what changes of them (active or not, when it is looked at next, counters, names) lies in `ScriptEngine`, a One. Timers and delays are seconds, at 30 steps as at 60.
- **With the page** they speak in rows and orders. An action of the page goes out as `Seen::Script`, by its place among all scripts, with the team, the thing and the player that it means, and `PageOfScripts` in `src/rust/scripts.ts` gives it to the engine in TypeScript. `Seen::Named` says who has which name. That the camera has come to its end, a film or a piece of music is over or a button was pressed comes back as an order (`answerOf` in `rust/orders`). A counter that a mission shows the page asks for (`play_counter`).
- **Time that a script has stopped** stands still for all but the scripts: `logic::update` returns behind them, and the frame is not counted on.
- **Against the original:** `node judge/rustscripts.ts <Zero Hour> FILE.sav --last 1200` lets both engines go on from a saved game and compares, line by line, each script that was asked, what it said, and each action that was done. With `--parts scripts --turns RadarUpdate` nothing moves but the scripts. With the whole engine and a player's kept orders all 15 missions of Zero Hour and the training are the same by the rules Original from the first frame to the last, one of them lost in both. The 22 missions of Generals are the same for 20,000 frames with nobody playing, or to their own end where that comes sooner. Open: a player's orders in those, and all missions by the rules Optimized.

### Written by a tool, then by hand

`node tools/ts2rs.ts <GeneralsMD/Code> src/engine/physicsupdate.ts PhysicsBehavior` writes a class as Rust in this shape, from the syntax tree of the TypeScript, the headers of the C++ and the functions that are in `rust/` already. A method or a function alone: `PhysicsBehavior.applyForce`. What came out for `PhysicsBehavior.update` and all that it calls, 400 lines, has the TypeScript's states bit by bit; 36 places were put right by hand, all of them such that the compiler named, or a name that `rust/` has in another form.
Of 35 files of the logic (players, teams, scripts, AI, powers, aircraft) it writes 18,423 of 19,286 statements, 95.5 of 100. The struct comes from `tools/rustfields.ts`. What is left to do by hand:

- **`todo_ts!("why", r#"the text"#)`** is what it could not write. There is no such macro, so it does not compile as long as one stands there.
- **Seconds:** `LOGICFRAMES_PER_SECOND` becomes `w.steps()`, and a constant made of it `frames(w, X)`. A number that means frames without saying so (`now + 10`) stays: `frames(w, 10)` is for you to write.
- **Is it a turn or a deed?** What stands in `rust/` already says it, for the others `judge/deeds.ts` and what a function writes. Where it is wrong: `--deed onCollide,topple` or `--turn applyForce`.
- **What a deed answers.** In a turn it writes `w.then(rank::.., whom, move |w| ..)`; the lines behind it that look at the victim again have to go into `w.again`. Ranks are a proposal, from the kinds in `judge/deeds.ts`.
- **`// ALIAS`** stands where the TypeScript keeps the thing itself and Rust a copy, and something is called in between.
- **What is not there yet** is listed on stderr, with how often it is called. Calls to it stand as they would if it were: `Object::getCarrierDeckHeight(w, obj)`. What lies in an area above goes into `calls!`; `rust/orders/tests/slots.rs` sees that somebody has put each function in.

| crate | |
|---|---|
| `math` | Sines, vectors, matrices, coordinates, float to int, random numbers, checksum |
| `mathjudge` | The same over many inputs, for `judge/rust-math.ts` |
| `text` | `AsciiString`, `UnicodeString`, and names as numbers |
| `enums` | The enums and lists of names of `src/engine/enums.ts`, written by `tools/rustenums.ts` |
| `ini` | Lines, tokens and numbers of an INI file, and the parse functions of `INI.cpp` |
| `xfer` | Saving, loading, the checksum and the judge's dump |
| `fields` | The macro |
| `bitflags` | Sets of kinds, states and conditions, with their names in INI files and saved games |
| `files` | The player's folders, the archives in them and what the game writes; RefPack and zlib. `Disk` is what asks the operating system or the page |
| `formats` | Models, bones, animations and where these have the bones in a frame, pictures, pointers, texts, heads of sounds, the chunks of maps and scripts: from the bytes of a file to plain structs |
| `world` | Rows, references, turns and deeds, both orders, the heap, the whole state as bytes: what every rule stands on |
| `members` | `#[members] impl`: functions of a class whose struct stands in another crate |
| `object` | Object, the structs that several areas look into, the interfaces of modules, the calls upwards |
| `ground` | TerrainLogic: a map's own file as the logic asks for it: heights, cliffs, water, bridges, areas and waypoints of scripts, sides and teams. `w.the::<TerrainLogic>()`, or the slots `TerrainLogic_...` |
| `partition` | PartitionManager: who is where, near, in the way, who sees what, and what a player last saw of a building that lies in the fog for him now (`rememberedBy`, where `asksWhoSees` is on). Others ask it by the functions of `object/src/distance.rs` and the slots `PartitionManager_...` |
| `moving` | Locomotors of all kinds, physics, and a way as somebody follows it |
| `paths` | Pathfinder: the cells of the map and who is in them, zones, layers of bridges and walls, every kind of search, the queue of those who wait for a way. Others ask it by the slots `Pathfinder_...` |
| `large` | Large battles, which Optimized has: the ground as tiles with gates, ways read off it, places for a group, and the crowd in which everybody goes around the others ([large-battles.md](large-battles.md)). Others ask it by the slots `Large_...` and `Crowd_...`, which `paths` and `ai` do before they do what the original does |
| `judge-paths` | Gives its own answers to what the path finder in TypeScript was asked in a game, and compares: `judge/rustpaths.ts`. And lets many units march |
| `ai` | What every unit does that thinks (AIUpdateInterface: orders, its way, driving), the machine of its states, those that wait and move, and the attack |
| `damage`, `weapons` | The areas, each with its first modules: bodies, death and merit; whom a shot hits |
| `contain` | Being inside of something: houses with their windows, transports, tunnels and caves, healing places, what rides on a tank or a helicopter, bikes, parachutes, mobs; who may go in, and the door |
| `players` | Players, teams, money, power, score, ranks and sciences, upgrades and who has lost; whose somebody is, and what comes with it when he changes hands. `newGame` begins a game |
| `economy` | What one may build and where, selling, dozers and workers, production and its doors, docks, trucks and supplies, what a building spawns, and the holes out of which the GLA builds again |
| `air` | What flies: airfields with their hangars and runways, and who takes off and lands there; the helicopter that carries people and supplies; planes that come over the edge of the map with bombs, missiles or soldiers, or to circle and shoot; carriers; the wave behind a dam |
| `thing` | What every object does, so far little more than being disabled |
| `small` | What many have and is small: who hides and who finds him, healing, buildings that repair themselves, oil, speaker towers, upgrades and what each changes, crates of all kinds with saboteurs, hijackers and pilots, what happens when something is made, bridges and trains |
| `teams` | Teams of scripts and computer players: the kinds that a map has, how one is made, filled, sent off and ended, and the scripts that hang on it |
| `computer` | Computer players: where the base lies, what comes next, which dozer builds it, teams and whom they recruit, supplies and trucks, sciences and upgrades, whom they hate, what defends the base, where a superweapon goes |
| `scripts` | Scripts of maps, missions and computer players: the engine (counters, timers, flags, groups, subroutines, sequential scripts, who has which name), and one table of all conditions and actions (`templates.rs`) |
| `logic` | The list of module classes, who comes and goes, the frame |
| `start` | A skirmish, a room or a mission begins without another engine: the line of settings, sides and places by chance, the map's things, scripts and teams, command centers. `rust/x run start SETTINGS last=9000 every=900` plays it alone |
| `orders` | What an order of a player does to his units, and who of them is selected |
| `line` | A game as a room and a recording have it: how it began and the orders of each frame, its sums, and its whole state as bytes. Its program plays such a game again without a picture ([multiplayer.md](multiplayer.md)) |
| `engine`, `web`, `page` | The whole for a page or a program; what the page calls; what it calls of the page |
| `host` | The program that plays a match for all, natively and inside of `web`, for a page that plays for its room ([hosted.md](hosted.md#the-computer-of-a-player)) |
| `losses` | How the armies of computer players lose what they lose, in money: which share fell while less than a fifth of the army stood within reach of the fight, alone or left over from one, and how much each takes for what he loses. `losses=yes` behind `rust/x run start everybody` says it at the end. What counts as army, reach and fight stands at the top of `losses/src/lib.rs` |
| `limit` | What many computer players cost, minute by minute: how long a step takes in the middle, for 95 and 99 of 100 and at worst, and for what. `node judge/limit.ts <Zero Hour> --threads 1,8 --ways native,node,page -- computers=64 minutes=5,10` plays them everywhere and says whether all came to the same. On a machine that has other work `count=1 laid=8` counts instructions in place of time, and lays what threads can share on eight. What came out stands in [sixty-four.md](sixty-four.md) |
| `saves` | Saved games of the original: read (things, teams, players, water, what the scripts have said of the rules), and written again byte for byte. A block that no crate knows yet goes on as it was |
| `travel` | Units sent over every map: who does not arrive |
| `seen` | What a host tells each player, and nothing that he may not know: the same letters as `src/seen`, both ends ([seen-only.md](seen-only.md)) |
| `door` | The door between the engine and whoever plays without it: reads the running engine for all who sit behind it, writes their letters, takes their orders by the names they were given, with a limit where one is wanted. Its program plays whole matches without a picture ([players.md](players.md)) |
| `player` | What a program needs to play behind the door: the rules as a book, the ground, orders, a small copy to try out a fight, an example, a net. It knows the letters and nothing of the engine |
| `fight` | The small fight in both orders, for tests and measuring; `judge/fight.ts` has the same rules |
| `rules` | What the INI files say: things with the data of all their modules, weapons, armor, locomotors, sciences, upgrades, special powers, object creation lists, sides, ranks, crates, command buttons and sets, what is said to computer players, global data. `Rules::load` reads a player's folder as the game does, in some 10 ms. In Optimized `repairFiles` mends the faults in the files themselves, before the map's rules. `Overridables` has what a map changes until its game ends |
| `assets` | Models, animations and the pictures on them by their names, from the player's files, as `draw` takes them |
| `draw`, `drawpage` | The picture of the world in WebGL 2, made for thousands of units ([rust-draw.md](rust-draw.md)), and that alone in a page, to be tried and measured |

`node judge/rustfiles.ts <Zero Hour> [<Generals>]` reads all files of a player with both engines and compares every number; `--show NAME` finds the first one that differs, `--time` says how long each kind takes.
`node judge/rustrules.ts <Zero Hour>` (with `--repaired` as Optimized mends them) does it with the rules: every field of every template that the crate `rules` has, by its name, over the files and all maps, and every token of every module. The data of a module need no line there. A new kind of template gets one, and one in `rust/judge-files/src/templates.rs`. It also saves modules in this engine, and the Rust engine loads them and saves them again.
`node judge/rustground.ts <Zero Hour> [<file.sav> ...] --maps some` asks both engines the same of the same games: heights, normals, cliffs, water, lines of sight and areas at 100,000 places, who is near and who touches whom, in the original's order, free places, where somebody has most, and what every player sees of every cell and thing. `--rounds 20`: in so many frames in which everybody moves. `--many armies,1400` puts two armies on the map first.
`node judge/ini.ts ... --rust` holds the reader of the INI files against both C++ readers with files made by chance.

## Asking the engine that is there

What is written anew can be asked of the engine in TypeScript, by its text and in running games:

- `node tools/touches.ts read facts.json` reads it in half a minute; then `node tools/touches.ts who facts.json Object.m_team Weapon.fireWeapon weapon.ts` says who reads and who changes a field, what a function asks others, what it does to them, and where it looks again at what it has just changed.
- `node tools/touches/trace.ts build <folder>` writes the engine once more with a note at each access to a field of a unit, a player or the world. A game played with it says what the units do to each other within a frame, and whose change each of them sees.
- **Frames with holes** compare a part before the others are there. The engine in TypeScript plays a battle and saves it (`node judge/port.ts <Zero Hour> --start "skirmish ..." --save 6000 --to <folder>`). Then both load that file and run the same frames with the same parts missing:

```
node judge/port.ts <Zero Hour> --start "load 6000.sav" --last 6030 --dump a.txt --turns PhysicsBehavior --parts "" --holes damage,destroy,touch,make --deeds a.deeds
```

Here only `PhysicsBehavior` has turns, and what it would do to others is written into `a.deeds` and not done. `judge/holes.ts` has the words, `judge/deeds.ts` the list of what units do to each other. `judge/compare.ts` holds the dumps against each other.

A game from its beginning is compared with `--start` in place of the file: both engines begin the same skirmish themselves. `judge/rustblocks.ts` holds players and teams against each other, `judge/rustframes.ts` all things:

```
node judge/rustblocks.ts <Zero Hour> --start "US=1;SR=0;SC=10000;O=N;M=07maps/NAME;MC=0;MS=0;SD=7;C=100;S=HA,1,0,TT,0,2,0,-1,1:CE,1,3,1,-1:X:X:X:X:X:X:;" --last 300
```

The path finder is compared by its answers. `node judge/rustpaths.ts <Zero Hour> --start "<what>" --to FILE --chance 100` plays a game in TypeScript and writes down each question with the cells, zones and units as they stand then; `FAST=1 rust/x run judge-paths FILE <Zero Hour>` answers the same
questions, compares every node of every way and the number of cells looked at, and says how long each kind of search takes. For a saved game (`--start "load FILE.sav" --at 0`) `judge-paths cells FILE FILE.sav <Zero Hour>`
also makes the map anew and compares every cell of it: kind, layers, zones, and who stands there.

Large battles are asked the same way: a game with `R1:` in its settings, `--many gap,500 --groups 20` for orders to groups of chance, and `large=1` behind the file. Of 1,200 ways, each with what its group has told the unit, all are the same node by node, and so are the places of all groups; of 298 ways to
a place to shoot from 295. With `--many gap,500 --last 60` and then `march=6000 threads=1,8 steps=30,60` behind the file the scene of `tools/many.ts` goes on in Rust, with the same columns as in `judge/many.ts`, and the state at the end has to be the same with each number of threads. The crowd is compared as a whole: of 500
through a gap 426 are there after 6,000 frames and half of them after 1,840; in TypeScript 429 and 2,157.

`node judge/rustmaps.ts <Zero Hour>` plays all 64 maps of the game natively and in the fast order, each with as many computer players as it has places, for three minutes: which one stops, how long a frame takes, and what is asked for that nobody has written yet, the most wanted first.

`node judge/resume.ts <Zero Hour> --at 300,600 --on 180` saves a battle of computers, lets it go on, loads the file and plays the same minutes again: how everybody stands in both, side by side. Over twelve such stretches what a loaded game earns, builds and trains is the same as in the one that went on, within chance.

`rust/x run travel` sends a tank, a light vehicle and a soldier over every map to each start, each supply and each tech building, natively and in some seconds a map: who does not arrive, where he stands and what his AI does. `ours=maps` takes the maps of this repository. `node judge/travel.ts <Zero Hour>` asks both engines the same. With `places=yes` nobody goes, and each start says how far everything around it is (docs/maps.md, "Is it fair?").

`node judge/rustphysics.ts` lets 200 things in states by chance fly, fall and bounce in both engines and compares each bit of 200 frames. It needs no files of the game.

`node judge/rustgroups.ts <Zero Hour> --groups 200` puts groups by chance on a field, orders them to go, to keep a formation, to scatter, to stop, and holds each step of each unit against the other engine to the last bit. Whose turn comes first follows from all that there has ever been in the world, so not all groups can be the same: `--itself` shows how often the engine in TypeScript agrees with itself when other things stand far away, and that is the number to come near to.

`node judge/rustframes.ts <Zero Hour> 6000.sav --last 6030 --turns PhysicsBehavior --parts "" --holes damage,destroy,touch,make` does it with both engines at once: how many objects are the same after each frame, and of those that are not the first field that differs. In the Rust engine it is

In a saved battle hardly anybody sits inside of something. `node judge/rustinside.ts <Zero Hour>` makes a game with things of every class that holds others, people in them and an enemy before each, and hands it to `rustjudge.ts`. What stays different there and changes nothing: speeds and states of weapons that the original keeps when somebody asks (`m_velMag`, `m_status`), and the fire points of a model that has none.
`rust/x run saves frames FILE ...`. A recording can be saved for it too (`node judge/port.ts <Zero Hour> <recording.rep> --save 100 --to <folder>`).

`node judge/rustblocks.ts <Zero Hour> 6000.sav` lets both load the file and save it again, and compares the teams and the players field by field; with `--last 6030` after some frames. `rust/x run saves again FILE ...` says whether each file comes out byte for byte as it went in, and

`node judge/rustbattle.ts <Zero Hour> --many 1-40` lets easy computers fight forty whole battles in both engines and says of each who won and when, and how they stood in the middle after 5, 10, 20 and 30 minutes. One battle with `--map 4 --sides 4,2 --long` says what each of them has, builds and waits for. `--exact` plays Rust's in the original's order, by its rules and with the other one's random numbers: then it is the same battle in both, for half an hour too, until one of them makes a mistake. Without it they are played as Optimized; `--steps 60` with 60 steps a second.
`node judge/rustbattle.ts <Zero Hour> --many 0-35 --among 2,3,4,7,8,11 --maps 4,11,50 --levels HH --exact --keep DIR` lets each of these sides fight every other one and writes down all that each of them has done in each minute: money earned, trucks, buildings and units by kind and when the first one came, teams sent out, losses, upgrades, the flags of the scripts. What lies in DIR is not played again, so the engine in TypeScript, which takes some minutes for a battle, does its half once; `--as NAME` keeps several halves of Rust's. `node judge/hardtable.ts DIR --each` holds two halves against each other: until when each battle was the same, who wins, and what differs by more than chance. With `--optimized` in place of `--exact` both play by those rules, each in its own order, and only many battles say something. Where the same battle parts, `judge/rustjudge.ts` from just before finds the turn.
`rust/x run saves things` makes every thing of the game once and lets ten frames pass.
