# Make a game of your own

With a text you can turn this game into another one: other numbers, new units, waves that come, a hill to hold. With pictures, models and sounds beside it, it is a **pack**: a game under your name, which others open with a link. You write no program. What you need is the page, your own copy of the game, and a text.

## Your first game, in ten minutes

**1. Change a number.** Open the page, and there Solo Play and Skirmish. At the top is "More"; in it, at "Rule set", choose "Write one…". Put this in the place of what stands there, and press Test:

```json5
name: "My first game",
"Ranger": { speed: "x2", price: 50 },
```

You are in a battle, and the American army's Rangers run. (Choose America as your army first, or write the name of a unit that you like better.) Names are those on the buttons. A number is a new number; `"x2"`, `"+25%"` and `"-50%"` are shares of the old one. A mistake says its line, and often what you meant.

**2. Make somebody new.** Go back to the menu, open the text again with the button beside it, and write below:

```json5
"Giant": { like: "Ranger", at: "Barracks", size: 2.5, health: 2000, price: 1000, about: "Slow to fall" },
```

He is a copy of the Ranger, and all that you say of him is his own. The Barracks have a button for him.

**3. Let something happen.**

```json5
events: {
  army: "The giants",
  "Hello": { at: 2, say: "The giants come every minute. Hold out!" },
  "They come": {
    at: 60, every: 60, shows: "The giants come in",
    do: { spawn: "Giant", count: 2, for: "each player", owner: "the giants", at: "edge near his start", attack: "his start" },
  },
},
```

**4. Play it with somebody.** Write the same text in a room, press Use, and send the link. Your friend sees what is different before he says that he is ready. He installs nothing.

## From a text to a pack

As soon as you have a picture you want a folder:

| In it | What |
|---|---|
| `pack.json5` | Name, author, one sentence, logo and colours, and how it is played: map, people, money |
| `rules/` | Numbers and new things, as above, in as many files as you like: [all words](balance.md) |
| `events/` | What happens when: [all words](events.md) |
| `assets/` | Pictures (PNG, JPEG, WebP), sounds and music (OGG, MP3, WAV), models (`.glb`, from Blender and others): [all words](pack-brand.md) |
| `maps/` | Maps, each in a folder of its name, from the game's WorldBuilder or [from a plan](maps.md) |
| `campaign.json5` | Missions in an order, with what one reads before them: [campaigns.md](campaigns.md) |
| `traits.json5` | Who of a kind has what of your models, a hat for one in twelve: [pack-brand.md](pack-brand.md) |
| `text/` | Your texts in other languages: `de.json5` with `{ "Giant": "Riese" }` |

```json5
// pack.json5
{
  name: "Giants", author: "somebody", version: 1, for: "Zero Hour",
  says: "They come every minute.",
  map: "My Hill", players: [1, 4], allied: true, computers: false, money: 5000,   // each only if it matters
  brand: { logo: "logo.png", title: "title.jpg", colors: { mark: "#e8c04a", ink: "#eef0ff", back: "#14152c" } },
}
```

**To try it** put `?pack=mine` behind the address of the page, and choose your folder. Change a file, go back and press Play: it is read anew each time. Mistakes stand there with their file and line.

**To give it to others** it gets an address of its own, and a page with your logo, your picture and your colours: [pack-brand.md](pack-brand.md).

## From a mod for the old program

A mod that you have made for the game of 2003 goes on working as it is ([playing.md](playing.md#mods)). As a pack it opens by a link, and nobody has to install it:

    node tools/modpack.ts MOD OUT --game GAME --name "My Mod" --author somebody

`MOD` is your `.big`, or the folder with all that you put into that of Zero Hour. `GAME` is your own copy, without the mod. `OUT` is the new folder, and `?pack=mine` tries it. It wants [this repository](playing.md#from-this-repository).

- **What comes along:** new units and buildings, each as a copy of the one of the game that it is most like, with its own price, health, speed, armor, weapons, needs and place on a bar; an army's builder, and out of him all that it builds; changed numbers; what nobody builds any more; models, pictures, voices, maps, and names in other languages.
- **What does not,** `OUT.missing.txt` says by the names of your files and with numbers, those first that most of your units have. Look there before you go on by hand: some of it has another word here ([balance.md](balance.md), [events.md](events.md)).
- **Each number is held against the mod's** when the pack is done, and that file says which came out otherwise.
- **A large mod has more than a pack has room for:** rules have 64 KB, some 50 units. `--army "My Army"`, as it is called in the menu, takes the new things of one army alone.
- **A pack holds only what you have made, or may hand on.** What is the same as in the game's files, byte for byte, stays out by itself. Whose the rest is the program cannot know.

## I want ...

| I want | I write |
|---|---|
| a unit that earns money | `earns: { cash: 10, every: 2 }` |
| one that heals all around it | `heals: { amount: 4, every: 1, range: 120 }` |
| one that nobody sees | `hides: { after: 3 }` |
| one that casts something | `spells: { "Meteors": { like: "Artillery Barrage", recharge: 90 } }` |
| a builder who builds my towers and nothing else | `builds: ["Needle", "Ember"]` |
| a shot that pushes | `primary: { damage: 5, shove: 40 }` |
| a unit without a weapon | `shoots: "nothing"` |
| nobody to have a Particle Cannon | `ban: ["Particle Cannon"]` |
| waves that grow | `counters: { wave: 0 }`, and `do: [{ add: { wave: 1 } }, { spawn: "Giant", count: "2 + 3 * wave", ... }]` |
| them to walk along a road | `places: { road: [[240, 980], [780, 980], [920, 640]] }`, and `go: "road"` |
| lives | `counters: { lives: 20 }`, `show: { lives: "Lives" }`, and `{ when: { enters: "farm" }, do: [{ remove: "it" }, { add: { lives: -1 } }] }` |
| money for whoever kills one | `{ when: { dies: "Giant" }, give: 200, to: "the killer" }` |
| everybody to begin with one hero and no base | `{ for: "each player", at: 0, do: [{ remove: "everything" }, { spawn: "Hero", at: "his start" }] }`, with `beaten: "events"` |
| points for who holds a hill alone | `{ for: "each player", every: 1, when: { alone: "hill" }, add: { points: 1 } }` |
| missions that follow each other | `campaign.json5`: [campaigns.md](campaigns.md) |
| a way to win | `{ for: "each player", when: { points: 60 }, win: "him" }` |

A place is two numbers from the lower left corner of the map, or shares of it: `["50%", "50%"]` is the middle.

**What we have learned with our own:**

- **Few strong ones are better than hundreds of weak ones.** A road bears some 200 at a time. With more they stand in each other's way, and nobody gets through: then the worst player is safe.
- **Play it yourself, with the mouse.** Our robots had won, and we lost with no points: we built where people build, in the middle between two roads, and from there no tower saw over the edge. A tower sees what you would see standing beside it.
- **First play it and do nothing.** Whoever builds nothing has to lose. If he does not, something holds them up.
- **Whoever can get stuck should not live for ever:** `lives: { for: 240 }`. Else a game waits for its last one and never ends.
- **Income makes a game easy faster than anything else.** Give money for what somebody does, and count what he has left at the end.

## Four games to take apart

They lie in `packs/`, and you may copy from them what you like. Put the words behind the address of the page:

- **Wizard Wars,** `?pack=examples/wizards`: a side with new units, their models, voices and spells, and every two minutes more of the dead.
- **The Last Pass,** `?pack=examples/towers`: a tower defence for one or two. Everything that one turns to make it harder stands in two files.
- **Snow Hill,** `?pack=examples/hill`: a hill, a snowman each, and nothing to build. The shortest of the four.
- **Two Wolves,** `?pack=examples/wolves`: a mission for one or two, with a story. No rules of its own: a map, sentences and a picture, all made with [the editor](editor.md), which opens it with one press.

## What a pack cannot do

- **It holds no program.** So a pack is safe to open, comes to the same on all machines, and runs as fast as the game. What is missing for many becomes a new word for all: say what you miss.
- **It has ends:** 64 MB, 100 units at a time by an event, and so on. Whoever goes over one is told.
- **It holds what you have made yourself, or may hand on,** and nothing out of the game's own files. It is free, without advertisement, and needs the player's own copy of the game.

### What other games would still need

Five kinds of maps and mods that people play today, as one would write them with these words:

| Kind | Can be written today | Still missing |
|---|---|---|
| **Holding out** with a base against waves, alone or together | All of it: waves, great ones, lives, a clock, money for each that falls | That the players choose at the beginning how hard it is going to be |
| **Towers against each other:** whoever buys a monster sends it down his neighbour's road | Roads, towers, income | "The next player" as somebody whom an event can mean, and "when he trains this one" |
| **Heroes on three roads,** with small ones who march along by themselves | Heroes, roads, waves from both sides, coming back after death | A hero who keeps his rank when he comes back, things that he buys at a shop and carries, and a second army besides the one |
| **The infected:** whoever falls to them rises as one of them | The first ones, the last who is left, hiding places | "Killed by whom", and "where he fell" as a place |
| **Large mods,** with new generals and hundreds of units of their own | New units from old ones, with models, voices, pictures and other numbers, and a whole army out of one builder | A side of its own with flag, colours and first buildings; upgrades, powers and general's points of its own; a shell, a kind of damage, fire and smoke of its own; a second model for what is damaged; more than one turret's place; computers who know how to play it |

Who works on the engine finds the rules for it in [packs-inside.md](packs-inside.md).
