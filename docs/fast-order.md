# The fast order, number 1

In which order those have their effect who have it in one frame. The original goes through a heap of modules, one after the other, and each sees at once what the one before him has done. The fast order lets many have their turn at the same time.
It is a rule of the game and no property of a program: whoever builds an engine by this page comes to the same states, bit for bit, with one thread or eight. `World::new(Order::Fast(1), ..)` in Rust, `new World(start, true)` in the example in TypeScript
(`judge/fight.ts`). Whatever changes in it gets a new number, and a game, a recording and a saved game say which they have.

The rules themselves (damage, ranges, prices, what a unit decides when it sees something) are the original's in both orders and stand once. The exact order plays old recordings, and is what the judge compares with the original.

Whatever needs an order here takes it from the numbers of things (their ObjectID), from the cells of the partition manager, or from a lot. Never from where something lies in an array, and never from a thread.

## A frame

A frame is a row of batches. **In a batch everybody has his turn once, sees all others as they were before it, and himself as he is now.** So it makes no difference who is first. He writes only what is his own. What he does to others he leaves behind as a deed, and the deeds
are done when the batch is over, before the next one begins.

| Batch | In the original | Who | Sees |
|---|---|---|---|
| HEAD, before the batches | the same place | scripts, the ground, the checksum, orders of players: one after the other, each at once, in the order in which they have come to the relay | everything |
| 0 THINK | phase INITIAL of the heap | all AI: states, turrets, locomotors | the world after HEAD |
| 1 MOVE | phase PHYSICS | physics | itself and the ground, nobody else |
| 2 REST | phase NORMAL | all other modules, unit by unit, in the order in which a unit has them | the world after moving |
| 3 LAST | phase FINAL | the state of weapons, who has fired how long | |
| 4 TOUCH | the partition manager | everybody enters his cells anew, who sees what is counted, then each looks for himself who touches him | places after moving |
| 5 WAYS | the path finder's queue | those who asked for a way: the longest waiting first, then by lot | places after 3 |
| 6 PLAYERS | computer players, scripts of teams | each player gives orders to his own | the world after 5 |
| GONE, LATE HITS, TAIL | the same places | who is destroyed goes; shots that arrive in this frame; victory, the frame counts on | everything |

Those who wait for a way get it eight at a time, and eight more as long as all together have looked at fewer than 5,000 cells in a thirtieth of a second: the original's number, where one after the other has his turn.

WAYS and PLAYERS stand before TOUCH, as in the original. The numbers are only names: they go into the lots and the random numbers.

- **Due** is a module whose next frame is not after this one when its batch begins. Afterwards its next frame is this one plus what `update` gave, 1 at least and 0x3fffffff at most. Whoever wakes a module that is awake already changes nothing, as in the original.
- **Whoever is destroyed** is marked at once and goes in GONE.
- **What is made** takes part from the next batch on, if its first turn is not after this frame. What lives for a time lives a step longer for it (LifetimeUpdate, DeletionUpdate), so a field of poison or a burning spot hurts as often as in the original.

## Deeds

A deed is something that changes somebody else, or several, or what all share: damage, going in and out, orders, whatever is made. It has the whole world, nobody else is at work, and all it does counts at once, also what it causes by calling others: inside of a deed the
original's text is right as it stands.

Whoever has to know what came of his deeds goes on in a second step (`w.again`), when all that the batch has left is done and at rest. Few rules need that: fire, and then ask whether the victim lives.

The deeds of a batch are done in this order:

1. **By rank,** the lowest first, all of one rank before the next. What a deed causes in its turn for a rank that has been is done when that rank comes once more, before any higher one.

| Rank | | What |
|---:|---|---|
| 5 | PLACE | who has moved himself outside of MOVE is found where he stands now |
| 10 | CLAIM | who gets something that only one can have: a door, a runway, a place at a dock, a goal cell |
| 20 | DAMAGE | a shot: whom it hits is seen now, and all that comes of it, death too |
| 30 | CONTAIN | in and out |
| 40 | ORDER | orders and words to an AI, new owners |
| 50 | MAKE | whatever is made |
| 60 | MONEY | |
| 70 | COUNT | what is a sum: cells, sight, numbers of the lost |
| 255 | | the second step |

2. **Within a rank by lot.** The lot belongs to who does it: ascending by `mix(lots ^ number)`, with `lots` drawn anew for each batch of each frame. No two have the same. Several deeds of one and the same come in the order in which he has done them.
3. **MAKE is the exception:** ascending by the number of who makes it, first what the batch has left, then what deeds have. New things get the next numbers as they are made.

What somebody can do by himself when he is told (`w.tell`), writing only to himself, is done by all who are told something at the same time, each with what he was told in the order of lots of those who told him. It is a batch like any other: he sees the others as they were
before it. Where a rank has both, the deeds are done first, and what is told when they are over.

So:

- **Two shots at one victim** in one frame both count, and whose hit takes the last health, the lot decides. Two who kill each other in the same frame are both dead. In the original the one whose turn came first lives.
- **Two who want the last place** both ask, the first by lot gets it, and the second hears no, since the question is asked when it is his turn.
- **Pushes** on one unit are added up in the order of the numbers of who pushes, since adding fractions in another order gives another sum.
- **Of equals** (the same distance, the same score) the one with the lower `mix(number)` is taken.
- **A search** finds all who are in range where they stand now: from the nearest to the farthest, and of equals the one with the lower `mix(number)` first. The closest is really the closest, where the original stops at the ring of cells in which it has found the first one. That can be felt where a script sends somebody to the nearest of something: on one of three maps the first soldiers of a computer with the GLA go to another oil derrick than in TypeScript, which searches as the original does. They hold twice as many after three minutes, and it earns 19% more in five minutes and 12% more in ten, but wins no more often there (25 and 23 of 60). With the search by rings in Rust the difference is gone. Whoever is made, or
  comes out of somebody, is found from TOUCH of that frame on, as in the original. (The small fight still goes by the original's rings of cells.)
- **Whoever is found out while he hides** calls all who see that place. The places of all who were found out in the deeds of a batch are looked at together, when its orders have been given: whoever sees one of them from where he stands, and has nothing to do then, looks for a target with his next turn.
- **Who touches whom** is asked in TOUCH by everybody on the move who has moved or turned, or has touched somebody a frame ago. Both hear of it, side by side with all others, each of those who touch him by their numbers, and a shot from the nearest to the farthest.

- **Who sees what** is worked out at the beginning of TOUCH: whoever has come into another cell since he looked last looks around from there, and what he saw before goes on for a moment, as in the original. Whoever dies, goes, changes hands or sits down in a tunnel does so at once. Sums do not ask who came first. Then, if a page or a host wants to know, the set of players who see it is worked out for each thing.

## Random numbers and lots

Each unit has numbers of its own, so nobody's change when somebody else draws more. All is of 32 bits without a sign and wraps. `rust/math/src/unitrandom.rs` and `src/engine/unitrandom.ts` are held against each other by one checksum in the tests of both.

- **A number** is made of four: the seed of the game, the ObjectID of who draws, the frame and a count. `x, y, z, w = unit, frame, count, seed`, each times 1664525 plus 1013904223. Then twice `x += y * w; y += z * x; z += x * y; w += y * z`, one after the other, and
  between the two rounds `v ^= v >> 16` for each of the four. The number is `w ^ w >> 16`.
- **The count** begins at `occasion * 65536` and goes up by one with each number that is drawn. A number becomes an int or a real as in the original (`GetGameLogicRandomValue`), and where that takes none, as between equal reals, none is drawn.
- **The occasion** says what for:

| | Occasion | Whose numbers |
|---|---|---|
| the turn of a module | the number of its class, 1 to 511 (`classes` in `rust/object/src/lib.rs`: a number is given once and stays) | the unit's |
| a deed | `pass * 2048 + batch * 256 + rank`. `pass`: how often the rank has been at work in this batch, from 1, at most 15 | those of who does it |
| what somebody is told, and the second step | the same | his own |
| from outside, between batches | 32768 plus how often that was in this frame, from 0. What is done between two frames, by whoever saves the game or only looks at it, does not count for the next one | those of whom it is done to |

- **The lots:** `lots = mix(mix(seed ^ 0x9e3779b9) ^ (frame * 8 + batch))`, 7 for what is done between batches. `mix(h)` is `h ^= h >> 16; h *= 0x85ebca6b; h ^= h >> 13; h *= 0xc2b2ae35; h ^= h >> 16`, and never gives the same for two different numbers.

TestU01's Crush, 144 statistics, finds no pattern in the numbers, forwards or with their bits turned around, whether one goes from unit to unit, from frame to frame, from draw to draw, or to every 256th unit once a second.

## Where the original counts on an order

| What | In the original | Here |
|---|---|---|
| A door | whoever asks first | CLAIM: whoever has waited longest, then by lot |
| A parking place, a runway | whoever asks first. One more waits in line for a runway | CLAIM: by lot, and who is next in line stays it. Whoever rolls, takes off, lands or is loaded there, or is about to come home, does not have his turn in THINK but as a deed: he asks his airfield at each step. So do orders that may send him there or away |
| A place at a dock | whoever asks first, with the answer at once | CLAIM: whoever has come first. Who gets one asks for his way there in the same frame, as part of the deed; who gets none learns it in his next turn. What he does at the dock begins a frame later |
| What a dozer adds to a building, what a factory has finished | in its turn | one deed for all of it: health, percents, and when it is done power, upgrades and score |
| A healer for a patient, the last box of a warehouse, a goal cell, a missile that is shot down | whoever comes first | CLAIM: the nearest, then by lot. The others choose again in their second step |
| A crate that two touch in the same frame | both get it: a known fault, repaired in Optimized | CLAIM: the one with the lower number of those who touch it, since each is asked in turn |
| Capture by two players at once | the later one takes it from the first | CLAIM: by lot. The other one finds that the building is no longer whose it was when his turn began, and goes without it |
| A place to shoot from, when many attack at once ([large-battles.md](large-battles.md)) | each sees whom the one before him has sent where | CLAIM: whoever has waited longest. The others look again, up to eight times in a frame, and see then who goes where |
| Who stands in whose way | as the others stand at the moment of his turn | as all stood when THINK began. Who stands there makes room when he is told (ORDER), by the lot of those who ask |
| The last money | orders one after the other | the same: HEAD and PLAYERS |
| Stealing from one player | each up to what is left | MONEY: by lot, each up to what is left |
| Crushed and shot in one frame | shots come before crushing | the same: TOUCH is behind THINK and REST |
| Who makes way for whom | the first orders the others away | ORDER: from the player before scripts before other units, then by lot, one order each |
| A promotion | at once, also for the next shot in the frame | from the next batch on |

Whoever finds another one writes it down here, before he writes the rule.

## Free to each engine

How cells are kept and searched, how deeds are gathered, how many threads there are and who does what on them, in which order one goes through a batch. `w.backwards` in Rust and `World.backwards` in the example go through each batch from its end: the checksums have to stay.

## How it is known to be right

- The small fight stands twice, written apart: `judge/fight.ts` and `rust/fight`. Both orders give the same checksum in every frame, on one thread and on many, forwards and backwards. Its ranks are its own: splashes, damage, merit, counts, what is made (0 to 4).
- 2,600 games of it, 150 against 150, played in both orders: who wins, how long it takes and what is left agree within chance, and low numbers bring nothing. Half of the units are gone 2.5 frames of 560 later, since nobody keeps his shot when somebody else in the same batch
  has killed his victim already. The same is still to be asked of a few hundred battles of computer players.

## What an engine in one thread needs for it

A list for deeds, two sorts, and the state from before for the few things that somebody changes of himself in a batch in which others look at him: in THINK and REST his status, his place and turn, his speed. The heap falls away. In TypeScript the small fight takes a tenth
fewer instructions in the fast order than in the exact one. The engine in `src/engine` does not have this order. It would take some 60 functions there that say what they do to others as a deed, and nobody is to begin with that by himself: its rules are only the fallback.
