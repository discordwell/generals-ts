# Balance sets

A balance set is a text that gives a game other numbers, and bans and limits things. Whoever makes a game picks one, and everybody sees what it changes before he says that he is ready. It is the smallest [pack](packs.md). It goes with both rules, Optimized and Original, and computer players keep to it.

```json5
{
  name: "Faster skies", version: 1, by: "somebody", for: "Zero Hour",
  "Raptor":       { reload: 4 },                  // seconds
  "Battle Drone": { health: "-50%" },
  "Hacker":       { speed: "+25%", price: 700 },
  "Carpet Bomb":  { rank: 4 },
  "USA Air Force General: Ranger": { time: 5 },   // his alone
  ban: ["Particle Cannon", "SCUD Storm", "Aurora"],
  limit: { "Combat Chinook": 2 },
}
```

The ready sets lie in `rules/`, and others may when their writers want it.

## How it is written

- **JSON as people write it** (JSON5): comments with `//` or `/* */`, quotes only around names with spaces, a comma too many or one missing at the end of a line does no harm, and neither do missing outermost brackets. 64 KB at most.
- **Names as they stand in the game,** in the player's language: units, buildings, upgrades, powers, and what a general chooses for his points. Small and capital letters are the same. What a name fits is all meant: "Raptor" is that of every side that has one. Where nothing is called so, a word does for all whose names have it, and the check says which: "Aurora". `"China Tank General: Battlemaster"`, or `"Tank General: Battlemaster"`, is his alone. The inner names of the INI files are understood too, and they are
  the same in every language.
- **Of two entries for one thing** both count, and where they say the same field the later one does.
- **Values:** a new number in seconds and never in frames, or a share of the game's own: `"+25%"`, `"-50%"`, `"x2"`, `"150%"`. The game's own is what the player's files say. Times are rounded to thirtieths of a second, as the original does it.
- **What belongs together goes along in proportion:** the speed of who is damaged, the cash of each rank, and the weapon that an upgrade puts in the place of the first one.
- **Several weapons:** `primary: { damage: 30 }`, `secondary`, `tertiary`. A share without one of these words is for all of them.
- **A weapon, an armor and a way to move belong to several units in the files.** Here only who is named gets the new one.
- **A mistake says its line** and what may have been meant ("There is no "Raptr": Raptor?"). All mistakes are told at once, and a set with one cannot be played. Each number has its ends.

`node judge/balance.ts <folder of Zero Hour> FILE` says the same without the page: mistakes, and what is different. With `--chance 1-20` in the place of a file computers play sets by chance, and `--broken 1-200 FILE` changes letters of a set and of its list, to see that both engines play it or refuse it and nothing stops.

### The form beside the text

"Write one…" opens the text with a form beside it. Choose a side and somebody by his picture, and his numbers stand there, each with a slider, a field and the game's own number beside it: a quarter of it on the left, four times as much on the right. "↺" goes back to the game's own. Ticks ban somebody, or say how many of him there may be at once. "A new one like this…" begins a new thing, which has the same form.

Text and form are one file, and the file is the text. What you do in the form is written there while you do it, and your comments, your order and your empty lines stay. What you write in the text stands in the form as soon as it is right. Where several sides have a thing of one name you say whether you mean all of them or that side's alone, and the entry says it too: `"Ranger"` or `"USA: Ranger"`.

Names, pictures and numbers come out of your own copy each time, and nothing of them is kept. `src/packs/form.ts` reads the form out of a text, `strokes.ts` and `pen.ts` write into it, and `src/browser/page/setform.ts` is what one sees. `node tools/formpages.ts FOLDER` plays it through.

## The words

These tables are written from the code (`node tools/packs.ts`).

<!-- fields -->

**A unit or a building**

| Word | | Ends |
|---|---|---|
| `price` | What it costs | $0 to $50000 |
| `time` | Seconds to build it, with enough power | 0.1 s to 3600 s |
| `sight` | How far it sees, and how far it uncovers the map | 0 to 1000 |
| `power` | What a building gives, or takes with a minus | -1000 to 1000 |
| `worth` | Experience for whoever destroys it: as recruit, veteran, elite, hero, as a list of 4 numbers | 0 to 100000 |
| `experience` | What it needs for each rank. The first is 0, as a list of 4 numbers | 0 to 1000000 |
| `health` | What it takes to destroy it | 1 to 1000000 |
| `speed` | How far it goes in a second | 1 to 1000 |
| `turn` | How far it turns in a second | 1 to 3600 |

`needs: ["War Factory", "Strategy Center"]` is what its owner has to have, all of them, and `[]` nothing. `atOnce: 3` is how many he may have.

**Its weapons**

| Word | | Ends |
|---|---|---|
| `damage` | Of a hit | 0 to 100000 |
| `radius` | How far around the hit that reaches. 0: only who was aimed at | 0 to 500 |
| `outerDamage` | Farther out | 0 to 100000 |
| `outerRadius` | How far that reaches | 0 to 500 |
| `reload` | Seconds until the magazine is full again, or between two shots for a weapon without one | 0.033 s to 3600 s |
| `pause` | Seconds between two shots out of the magazine | 0 to 3600 s |
| `shots` | How many are in the magazine | 1 to 1000 |
| `range` | How far it shoots | 1 to 3000 |
| `minRange` | How near is too near | 0 to 3000 |
| `aim` | Seconds that it aims: before each shot, or where the files of the game have it so only before the first one of a magazine or at somebody | 0 to 3600 s |
| `scatter` | How far it may miss | 0 to 500 |
| `scatterInfantry` | How far it may miss soldiers | 0 to 500 |
| `shell` | How far its shell or missile flies in a second. 999999 and more: it hits at once | 10 to 100000000 |
| `shove` | How hard it pushes whoever it hits, and how far around | 0 to 300 |

**Its armor**, as `armor: { flame: "50%", "small arms": "-20%" }`: how much of a hit of this kind gets through: 100% is all of it. 0% to 1000%. `all` is every kind. The kinds are those of the files: explosion, crush, armor piercing, small arms, gattling, radiation, flame, laser, sniper, poison, healing, water, melee, toxin, and so on.

**What it does by itself**, as `heals: { amount: 5, every: 1 }`. Those with a * only for things that do it already.

| Word | | Ends |
|---|---|---|
| `earns` | **Gives its owner money every so often** | |
| `earns: cash` | How much each time | $0 to $10000 |
| `earns: every` | Seconds between two times | 0.033 s to 3600 s |
| `earns: capture` | How much once for whoever captures it | $0 to $50000 |
| `hacks` * | **Earns money while it sits and hacks** | |
| `hacks: cash` | How much each time, in proportion also for each rank | $0 to $10000 |
| `hacks: every` | Seconds between two times | 0.033 s to 3600 s |
| `hacks: unpack` | Seconds to begin | 0 to 3600 s |
| `hacks: pack` | Seconds to stop | 0 to 3600 s |
| `heals` | **Heals itself, or with a range all of its owner around it** | |
| `heals: amount` | How much each time | 0 to 100000 |
| `heals: every` | Seconds between two times | 0.033 s to 3600 s |
| `heals: range` | How far. 0: only itself | 0 to 1000 |
| `heals: wait` | Seconds after a hit until it begins | 0 to 3600 s |
| `hides` | **Nobody sees it until it shoots** | |
| `hides: after` | Seconds until it is hidden again | 0 to 3600 s |
| `detects` | **Sees who hides** | |
| `detects: range` | How far. 0: as far as it sees | 0 to 1000 |
| `detects: every` | Seconds between two looks | 0.033 s to 3600 s |
| `spawns` * | **Has others around it that come back** | |
| `spawns: count` | How many | 1 to 50 |
| `spawns: every` | Seconds until one comes back | 0.033 s to 3600 s |
| `inspires` * | **Heals all around it and makes them shoot faster** | |
| `inspires: range` | How far | 0 to 1000 |
| `inspires: heals` | How much of their health in a second | 0% to 100% |
| `repairs` * | **A drone that repairs its master** | |
| `repairs: amount` | How much in a second | 0 to 100000 |
| `carries` * | **Takes others with it** | |
| `carries: places` | How many it carries | 1 to 100 |
| `holds` * | **Others go inside** | |
| `holds: places` | How many | 1 to 100 |
| `gathers` * | **Brings supplies** | |
| `gathers: boxes` | How many it carries | 1 to 100 |
| `gathers: load` | Seconds to load one | 0 to 3600 s |
| `gathers: unload` | Seconds to unload one | 0 to 3600 s |
| `airfield` * | **Aircraft land here** | |
| `airfield: repairs` | How much in a second | 0 to 100000 |
| `drops` * | **Something comes by air every so often** | |
| `drops: every` | Seconds between two times | 1 s to 3600 s |
| `lives` | **Goes by itself after a time** | |
| `lives: for` | Seconds | 0.033 s to 3600 s |

**An upgrade**

| Word | | Ends |
|---|---|---|
| `price` | What it costs | $0 to $50000 |
| `time` | Seconds to get it | 0.1 s to 3600 s |

**What a general chooses for his points**

| Word | | Ends |
|---|---|---|
| `price` | How many of a general's points it costs | 1 to 100 |
| `rank` | From how many stars on it can be chosen | 1 to 8 |

**A power**

| Word | | Ends |
|---|---|---|
| `recharge` | Seconds until it can be used again | 0.033 s to 3600 s |
<!-- /fields -->

### New things

A thing with `like` is a new one: a copy of whatever `like` names, with all of its words to be changed. Each side that has one of these gets a new one of its own. `rules/wizards.json5` has three.

```json5
"Fire Wizard": {
  like: ["Ranger", "Red Guard", "Rebel"], at: "Barracks", shoots: "Inferno Cannon", size: 1.15,
  about: "Throws fire over walls",
  price: 700, health: 120, primary: { damage: 25, reload: 3 },
  spells: { "Meteors": { like: "Artillery Barrage", recharge: 90, about: "Meteors fall where you point" } },
}
```

| Word | |
|---|---|
| `like` | What it is a copy of: a name, or a list of them for sides that have others. Of two with one name a side gives its first |
| `name`, `about` | How it is called, if not as the entry, and what its button says below that |
| `at` | Whose buttons build it. It gets the first free place on that bar. A side whose bar is full goes without it, and the check says so |
| `builds` | It has a bar of its own, and on it what stands in this list and nothing else: `["Needle", "Wall"]`, new things or those of the game. Only who builds or trains already can have it |
| `shoots` | It has the weapons of this one in the place of its own |
| `size` | How large it looks, 0.2 to 5. Nothing else goes by it |
| `picture` | Whose picture its button has, and its portrait below when it is chosen: `"Hacker"`. Without it, that of the one it is a copy of |
| `spells` | Powers of the game that it casts where its player points, each with a button and a clock of its own. `like`: a power that somebody of its side has by himself, as Emergency Repair, Ambush, Spy Satellite or Artillery Barrage. `recharge` in seconds, and the clock begins when he comes out. `about` for the button |

Other numbers of a spell than its clock, new pictures, models and events are for packs, and not here yet.

### Beside the things

`name`, `version`, `by` and `about` say what the set is. `for` is "Zero Hour", "Generals" or "both".

- `ban: ["Aurora"]`: nobody builds it, buys it, chooses it or fires it, whatever of this its name fits. Its button is not there.
- `limit: { "Humvee": 4 }`, or `atOnce: 4` with the thing: so many at once, for each player. All that one entry means count together, also what is being built, ordered, or about to rise from a hole ([pro-rules.md](pro-rules.md), "Counting").
- `pro: { noSuperweapons: true, silos: 1 }`: the rules of [pro-rules.md](pro-rules.md) by their names. They know cases that a ban does not, such as one silo that never fires.

## The list

A set is worked out once, before the game and outside of the logic: names, languages and shares are settled then. What comes of it is a plain list, which both engines take when they have read the files and the map, and before the game begins. They do what it says line by line, in its order.

It is one line of ASCII and stands in the settings of a game behind the slots, as the pro rules do, with a `:` behind it. Lines have `|` between them and words `*`. Every letter but `A-Z a-z 0-9 _ . + / = , ( ) < > & ! ? -` and the space stands as UTF-8 in the form `%2A`. Words that may be empty are `module` and the texts.

| Line | |
|---|---|
| `B1*name*version` | The first one. Another form would be B2 |
| `=*kind*name*module*field*value` | As if `field = value` stood in the block of this name in the files, so in their units: milliseconds, percent. `module` is the tag of a module of a thing, or the name of its class, and empty for the thing itself. `Prerequisites` and `WeaponSet`, blocks within that block, have their lines in one, with a comma between them, and stand in the place of all that were there |
| `+*kind*name*like` | A new one that begins as a copy |
| `>*kind*thing*old*new` | This thing has another weapon, armor or locomotor wherever it had the old one |
| `#*thing*class*tag`, `...*from*old` | One more module for a thing, with the numbers of its class or with those of the module `old` of another thing |
| `'*label*text` | What a label says. What the language has of this name stays |
| `-*kind*name` | Banned: an Object, Upgrade, SpecialPower or Science |
| `<*most*thing*thing...` | So many of these together at once |
| `~*text` | What its author has written. No engine looks at it |
| `@*author/pack*version*sum` | The [pack](packs.md) that the list comes from: where others can get it, or nothing, and the SHA-256 of its one file. Only a page looks at it |
| `^*kind*name*what*file` | The look or a sound of this thing is a file of that pack. Only a page looks at it, and what it does not have, or cannot read, stays as in the game |

`kind` is the word with which a block begins in the files: Object, Weapon, Armor, Locomotor, SpecialPower, Upgrade, Science, CommandButton, CommandSet.

- **Where:** `src/engine/changes.ts` and `rust/rules/src/changes.rs` do it, `src/packs/compile.ts` makes it. Whoever hands on the settings of a game hands on the list: recordings, the Rust engine, tools. Saved games have it in a block `CHUNK_Balance`, and lie whole with it.
- **A game without a set** has nothing of all this, and is the same byte for byte as before there were any.
- **From somebody else** a list is looked at like all that comes from a network: its size, its lines, whether a set could say each of them, and the ends of each number (`src/packs/check.ts`). The engine in Rust looks at the numbers once more, and at what a set may give a thing to do, since a machine that plays for a room has only the word of its host (`ends.rs`, written from the same table). Nothing in it is an address, a path, or something that runs. In the page its words are text and never HTML.

## In a room

The host picks the set. The room says its name and a sign made from all of it, and the list goes to everybody over the relay by itself, as a map does. Nobody can be ready before he has it. Whoever joins sees what is different: made by his own game out of its own numbers, with the set done to them and taken back, so that nothing can stay unsaid.
