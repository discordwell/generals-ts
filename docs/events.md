# Events

"When this happens, do that": waves that come each two minutes, a hill to hold, lives to lose, money for whoever does something. Events are a part of a [pack](packs.md), in files below `events/`, or stand in a balance set as `events: { ... }`. They play alone, against computers, in rooms and with Anti-maphack, in both engines, and lie in recordings and saved games.

```json5
{
  counters: { night: 0 },
  show: { night: "Night" },

  "Good evening": { at: 2, say: "At three minutes the dead come" },

  "The dead rise": {
    at: 180, every: 120, shows: "The next night in",       // seconds
    do: [
      { add: { night: 1 } },
      { say: "Night {night}: the dead rise" },
      { for: "each player", spawn: "Rebel", count: "3 + 2 * night", most: 30, owner: "the dead", at: "edge near his start", attack: "his start" },
    ],
  },
  "One is laid": { when: { dies: "any" }, give: 50, to: "the killer" },
  "Rich": { when: { money: 50000, has: { "Ranger": 8 } }, do: [{ say: "{player} has gold enough" }, { win: "him" }] },
}
```

- **An event** has a name, a time or a `when`, and deeds. With one deed it can stand beside the time; several stand in `do`, and are done one after the other.
- **For whom:** an event is there once for the game, or with `for: "each player"` for each of them: then "him", "his start" and a counter with `each: "player"` are that one's. An event whose `when` asks about a player is for each of them by itself. A single deed can have `for: "each player"` too.
- **`"him"`, `"his enemies"`, `"his allies"`, `"everybody"`** stand where somebody is meant, in `to`, `for`, `of`, `owner`, `win` and `lose`, and so does the name of the army.
- **The army** is who belongs to nobody and is everybody's enemy: whoever writes `owner: "the dead"` has one of this name. There is one. Who of it has nothing to do looks for somebody to fight.
- **Places** are known by themselves as `"middle"`, `"north"`, `"south"`, `"east"`, `"west"`, and for a player as `"his start"`, `"in front of his base"` and `"edge near his start"`. All others have a name in `places`. Nobody is put into water or onto a cliff.
- **Names of units, buildings, upgrades and powers** are those of [balance.md](balance.md), and those of new things of the pack.
- **Without end is nothing:** `every` and `again` have a second at least, an event brings 100 units at most at a time and all together 400, and nobody gets more by events than `most` says, which is 200 if it is not said and 500 at most.
- **A mistake says its file and line** (`node tools/pack.ts check FOLDER GAME`), and all are told at once.

## Words

These tables are written from the code (`node tools/packs.ts`).

<!-- words -->

**Beside the events**

| Word | | For example |
|---|---|---|
| `places` | Places of the map by names of one's own: a way point of the map, `["25%", "75%"]` of the map from its left and lower edge, or `[1200, 800]` in its own measure. With `wide` it is an area so wide. A list of places is a way | `places: { gate: "Gate", hill: { at: ["50%", "50%"], wide: 140 }, road: ["Gate", "Bend", "Home"] }` |
| `counters` | Numbers with a name, and what they begin with. With `each: "player"` everybody has his own | `counters: { lives: 20, points: { each: "player", begins: 0 } }` |
| `show` | Which of them stand on the screen, and with which words | `show: ["lives"]` or `{ lives: "Lives left"` |
| `army` | Who belongs to nobody: everybody's enemy. His name may stand wherever somebody is meant | `army: { name: "The dead", color: "#5f7f6f" }` |
| `beaten` | When somebody has lost: `"buildings"` as in every game, `"units"`, `"all"` when nothing at all is left to him, or `"events"` when only an event says so | `beaten: "events"` |

**An event**

| Word | | For example |
|---|---|---|
| `at` | Seconds after the beginning. With `every` the first time | `at: 180` |
| `every` | Again after so many seconds. If its `when` does not hold then, it waits for the next time | `every: 120` |
| `times` | So many times at most | `times: 10` |
| `when` | What has to hold, all of it. A list of several: one of them. Without `every` it happens once, as soon as it holds | `when: { money: 5000 }` |
| `again` | As `when`, but not once: each time that it holds, and then not for so many seconds | `again: 30` |
| `after` | The deeds come so many seconds later | `after: 5` |
| `for` | `"each player"`, `"each human"`, `"each computer"`: it is there for each of them, and "him" and "his" mean that one. `"the game"`: once for all. Without it that follows from `when` | `for: "each player"` |
| `shows` | The time until it happens stands on the screen behind these words | `shows: "The next wave in"` |
| `do` | The deeds, one or a list. One alone may stand beside `at` and `when` | `do: [{ say: "They come" }, { give: 500 }]` |

**What `when` and `if` ask**

| Word | | For example |
|---|---|---|
| `has` | He has units or buildings of this kind that are finished | `has: "Barracks"` or `{ "Gold Wizard": 8 }` |
| `loses` | One of this kind is gone from him: dead, sold or taken | `loses: "War Factory"` |
| `money` | His money | `money: 5000` |
| `power` | Whether he has enough power | `power: false` |
| `buildings` | He has so many buildings at most, without walls and the like | `buildings: 3` |
| `captured` | So many things that he has captured | `captured: 2` |
| `garrisoned` | So many of his buildings with somebody in them | `garrisoned: 1` |
| `points` | So many points to spend as a general. A counter of this name goes before | `points: 3` |
| `in` | One of his units is in this place | `in: "hill"` |
| `outside` | None of his is there | `outside: "hill"` |
| `alone` | One of his is there and nobody of another side | `alone: "hill"` |
| `brings` | So many of a kind are in a place | `brings: { "Ranger": 5, to: "hill" }` |
| `upgrade` | He has just finished this upgrade | `upgrade: "Flashbang Grenades"` |
| `science` | He has chosen this for his points | `science: "Paradrop"` |
| `fires` | He uses this power | `fires: "Particle Cannon"` |
| `beaten` | He has nothing left | `beaten: true` |
| `last` | None of his enemies has anything left | `last: true` |
| `dies` | One of a kind that events have made for the army dies, or `"any"`. It happens for each of them, and `it` is the one | `dies: "Ghost King"` |
| `enters` | One of these comes into a place. It happens for each of them, and `it` is the one | `enters: "home"` |
| `gone` | Nobody of the army is left, or none of this kind | `gone: "the dead"` |
| `happened` | The event of this name has happened | `happened: "The dead rise"` |

**What is done**

| Word | | For example |
|---|---|---|
| `say` | Words on the screen, for everybody or for `to`. `{player}`, `{killer}` and the names of counters in them are filled in | `say: "Night {night}: the dead rise"` |
| `spawn` | Units or a building appear. `count`: so many, also growing: `"3 + 2 * night"`. `at`: where. `owner`: whose, him without it. `go`: a way, a place, `"hunt"`, or `"hunt for ever"`: also each time that he has nothing to do; `attack` or `guard`: a place. `most`: no more when he has so many of them. `apart`: so many seconds between two. `rows: true`: they stand in lines from north to south, and not in a heap | `spawn: "Ghost", count: 5, at: "gate", owner: "the dead", attack: "his start"` |
| `give` | Money, or `{ money: 500, upgrade: "Flashbang Grenades", science: "Paradrop", experience: 200 }` | `give: 500` |
| `take` | Money, as far as he has it | `take: 500` |
| `add` | To counters | `add: { lives: -1 }` |
| `set` | Counters | `set: { lives: 20 }` |
| `win` | `"him"`: his enemies lose all that they have. `"everybody"`: the game is won for all | `win: "him"` |
| `lose` | The same the other way round | `lose: "everybody"` |
| `remove` | `"it"`, the one that died or came in; or `"everything"` that he began with | `remove: "it"` |
| `reveal` | A place on the map, or `"everything"` | `reveal: "hill"` |
| `may` | Whether he may build and train | `may: { build: false, train: true }` |
| `sound` | A sound of the game | `sound: "SoundName"` |
<!-- /words -->

## What they cannot do yet

- **One by one** something happens only to units that events have made for the army (`dies`, `enters`): for what players have made themselves there are `loses`, `in` and `brings`, which say that it is so and not to whom. Two who are lost in the same thirtieth of a second count as one.
- **`"the killer"`** is known in the moment of the death, and not any more with `after`.
- **With `after`** an event waits once: what happens while it waits begins the waiting anew.
- **Nobody looks whether there is a way:** who is sent to a place that cannot be reached goes as near as he can. Water and cliffs are looked at, and houses are not.
- **There is one army.** Several with friends among them would need a player each.

## What becomes of them

An event is a script of the original, as its missions have them: with the conditions and actions that WorldBuilder knows, looked at thirty times a second by the same script engine. `src/packs/events.ts` makes them when a set is read, with names and seconds settled; what hangs on who plays and on the map both engines fill in when the game begins (`src/engine/events.ts`; `rust/start/src/events.rs`, `rust/ground/src/places.rs`). So they have to do the same there, and have nothing more to do from then on.

- **One more player,** `PackArmy`, behind all others, is the army and owns all of the scripts.
- **Places** become way points and areas behind those of the map, where the ground is such that somebody can stand.
- **Who comes by an event** is a team of his own, so that what happens to one of them happens once for each.
- **The lines** stand in the list of [balance.md](balance.md) behind all others:

| Line | |
|---|---|
| `event*name` | For people |
| `army*name*color` | There are events |
| `beaten*when` | `buildings`, `units`, `all`, or `events` when nobody has lost before a script has beaten him |
| `place*name*where*count*dx,dy*...`, `area*name*where*half`, `way*name*where*...` | Where: `way:NAME`, `area:NAME`, `at:X:Y`, `map:X:Y` in percent, `front:FAR:NAME` and `edge:NAME` |
| `team*name*whose*owner*things*free*born*died*idle` | A kind of team of one unit, and the scripts for when one comes, dies, and stands idle |
| `script*name*whose*how` | `once`, `again` or `called`. What belongs to it stands behind it: `if*CONDITION*...`, `or`, `do*ACTION*...`, `else*ACTION*...` |

`whose` is empty for the game, or `player`, `human`, `computer`, `alone` for who has no enemy: then there is one for each of them, with `<me>` as his number. `<enemy>`, `<ally>` and `<player>` stand for a line for each of these.

From somebody else only what `src/packs/deeds.ts` has is taken, with names that begin with `Pack.`, and whoever makes units has to ask first how many there are.
