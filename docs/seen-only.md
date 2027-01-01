# A host that sends each player only what he can see

A plan, with a trial of its middle part. In the original and here every machine works out the whole game, so whoever changes his own page sees the whole map ([multiplayer.md](multiplayer.md), "What it cannot prevent"). In a room of the kind described here one machine works the
game out, the host. The others get what their side sees, draw it, and send orders. What a machine does not have nobody can read out of it.

It exists so far as `src/seen` (what a host tells, how it is written and read), `src/guest` (the page that only shows it) and `judge/seen.ts` (whole games through it: what it costs, how old it is, and the proof that nothing hidden is in it). The engine in Rust plays such a match for a whole room, on a machine of its own: [hosted.md](hosted.md). The page says what has to be built, for the engine
in TypeScript as for the one in Rust, and why.

## Who does what

| | Host | Player's machine |
|---|---|---|
| Rules, computer players, scripts, random numbers | all of it, as in any game | nothing |
| Who sees what | once a frame, for all players at once | nothing. The fog comes as cells |
| What was seen of a building as it last was | keeps it for each player, as part of the state | shows what it was told last |
| Orders | checks and carries them out | says them with the names it was given, and answers the click at once (mark, voice, button, picture of the building) |
| Can I build here, can he be attacked, which pointer | decides once more when the order counts | answers by what it knows |
| Models, animations, wheels, recoil, tracks, smoke of what it shows | nothing | all of it, with random numbers of its own |
| Effects, sounds, warnings, messages | says for whom each one is | plays them |
| Windows, radar, control bar | nothing | from its rows and from what its owner may know of himself |

The way of a frame: the logic runs. **World** (`src/seen/world.ts`) is filled with one row for each thing, the cells that somebody looks at, and what is to be heard. `World.see` says of each row who sees it. For each player a **Viewer** (`host.ts`) compares what he sees with what he was told and
writes a **letter** (`letter.ts`). A **Guest** (`guest.ts`) reads it. Everything that goes out is read from the World, so there is one door to watch.

## Who sees a thing

`World.isSeen` is the only place where that is decided, and `World.see` is the same for all players at once. The first line that fits counts:

1. His own side's things, always.
2. Inside something that closes around it (a transport, a tunnel, a garrison), or hidden by its art and not found out: no.
3. What everybody sees by its description (`KINDOF_ALWAYS_VISIBLE`): yes.
4. Riding on something: as what carries it.
5. Else: does his side look at one of its cells? One is enough, as in the original (`OBJECTSHROUD_PARTIAL_CLEAR`).

**What stands for ever is remembered** (`KINDOF_IMMOBILE`). When a building leaves his sight nothing more is said of it, and it stays on his screen as it was. When one of its cells is seen again he is told what is there now, or that it is gone. The houses of the map are known to all from the start: the original shows them beneath
the fog, and they are in the file of the map.

**What it seems to be.** A row says to others what the thing pretends: a bomb truck in disguise is the other vehicle with the other's colour, a building that is only a front and the real one have the same number (all of one side with the same name on the screen, `KINDOF_FS_FAKE` or not), and a house in which only hidden soldiers sit is
nobody's and empty (`getApparentControllingPlayer`). Health goes to others in the 32 steps of the bar over it. Whoever gives the viewer's side for his own is told as those of that side are, in their steps and with what its owner is told of a true one: so a bomb in disguise has the row and the notes of the tank that it looks like.
Of the 128 conditions of an enemy's model only those go out by which the picture of what he seems to be can differ: those that its states name, and how well it is (`picturesOf` in `rust/door/src/capture.rs`). Who reloads, which weapons an upgrade has brought and whom somebody has noticed is seen where it shows and nowhere else. What it is doing, what it carries, has left to fire or makes, its goal and its experience go to its owner alone.

**Names.** A thing gets a small number when it comes into a player's sight, the lowest that is free with him, and loses it when it leaves. So the number says nothing but what he has seen himself, and a tank that comes back out of the fog is another one. When several come at once they are numbered by their place on the map, and between two that nobody could tell apart a lot decides.
An order carries the number of the letter that its sender had, so a name that has gone to another thing in the meantime means nobody.

## What can leak, and what closes it

By the engine's own text. "Today" is where it lies ready on every machine.

| What | Today | Closed by |
|---|---|---|
| **Things** | | |
| Whoever stands in the fog, hides, sits in something | every machine has every `Object`; the client only does not draw it | no row |
| Where somebody goes who has just left the sight | it is drawn for two more seconds at its true place, a dead one for five (`gameclient.ts`, `w3dscene.ts`) | his machine lets it go on the way it had and fade. Nothing more is said |
| That a building in the fog was hit, sold, captured, finished, destroyed | the same `Object` | remembered as told last |
| How old something is, how many things there are, that something was made | `ObjectID` and `DrawableID` go up by one | names |
| The same by the order of rows, effects, new names | the lists of the engine | all are sorted by what the player sees himself |
| The same by what it wears: no two of a kind are quite alike ([own-models.md](own-models.md#no-two-quite-alike)) | it comes out of the `ObjectID` | 20 bits out of the number and a secret of the match (`rust/door/src/outfits.rs`). In disguise it has others |
| Disguise, fronts, hidden garrison, exact health, plans of others | fields of `Object`, `StealthUpdate`, `GarrisonContain`, `AIUpdate` | what it seems |
| **Seen and heard** | | |
| Effects of weapons, deaths, powers, and the camera that shakes with them | `FXList` asks who sits at this machine, in the middle of the rule | an event goes to who sees the place. It names the thing only if that is seen in this frame: of a building that is only remembered it would say that it still stands (the proof found this one) |
| The shot of somebody hidden | `weapon.ts` leaves the flash out for others | the same: to his own side only |
| Beams, tracers, streams with one end in the dark | drawn whole | cut at the last cell that he sees. The direction stays, as for anybody who sees a shot come out of the dark |
| Shells | an `Object` with its shooter and its target | a row from where it comes into sight, without both |
| Clouds, fire, poison, radiation | particles that hang on things | with the row of the thing. What has begun in the dark and hangs on nothing is not told later |
| Light of an explosion, shadow of a plane, both out of the dark into the light | `createLightPulse`, shadow volumes | nothing falls from what is not there |
| Sounds | only sounds marked `ST_SHROUDED` ask for the fog (`gamesounds.ts`). All others are heard out of it, from their true direction | who sees the place, or the owner's side, or all. For all: without a place. That is stricter than the original |
| **Marks on the ground** | | |
| Tracks, scorch marks, craters, rubble | each machine makes them where the thing is | what is made in his sight. What lasts is kept by cell and told when the cell is seen |
| Ground made flat and trees cleared for a building, trees felled or burnt, broken bridges | the map changes on all machines (`flattenTerrain`, `removeTreesAndPropsForConstruction`, `w3dtreebuffer.ts`) | the map is remembered like a building: his has the change when he sees the place |
| **Warnings and windows** | | |
| Radar: dots | from all `Object`s | from his rows |
| Radar: events, "under attack", "unit lost", infiltration | asked for the one at this machine (`radar.ts`, `object.ts`) | to the owner or his side |
| EVA: a superweapon was built, is ready, was launched; its countdown | known to everybody by the rules (`player.ts`, `specialpowermodule.ts`, `ingameui.ts`), but with the number of its building | to all, as whose, which and how long, without number and place. A countdown that stands still says that the power is out, as in the original |
| "Discovered", "found out" | to the finder and to the one found (`stealthdetectorupdate.ts`) | the same. That a finder is near is what the message says |
| Money, power, sciences, experience, queues | `Player` of everybody | his own only. Allies see each other's units, not each other's purses |
| Kills, losses, score | `ScoreKeeper` of everybody | at the end. To those who watch all the time, as late as all that they see (behind the two words of `NOTE.WHO`, and the window of a stream: [streaming.md](streaming.md)) |
| Somebody is defeated | by the rules, to all | to all |
| Small texts over things (money earned or stolen) | drawn when the place is clear | an event for who sees it, or for the owner |
| The start: whose side, which place, when both are drawn by chance | each machine works it out from the seed and only shows a question mark (`getApparentStartPos`) | the host draws. Each is told his own and his allies' |
| **The machine** | | |
| Random numbers | the seed is told to all, and with it every number to come | not told. The player's machine has others for what only looks nice |
| The checksum of the state, by part too | compared by all | stays with the host and the referee: it says that something has changed |
| All orders of all players | the stream of frames | goes to the host, the referee, and to those who watch as late as the room allows |
| How long a letter is | | it follows from what is in it, so it tells the reader nothing new. Letters are filled up to one of nine lengths for whoever listens at somebody else's line |
| When a letter comes | | 30 a second, also with nothing in it, each at its fixed moment: when the host was quick it waits |
| How quickly an order is answered | | with the next letter. That it was received is all it says |
| The host is slow because of a battle in the fog | | not closed: the clock goes slower for all, and all notice. Give the host some room |
| Errors, the file for a fault | the whole game | the host's has it all, a player's has his letters |
| Saved games | the whole state | only the host saves. Others see that it was done |
| Recordings | all orders | a player's machine keeps its letters: the game as he saw it. The host keeps the whole game and hands it out when it is over |
| What computer players say | nothing: they have no chat. Scripts of a map speak to all | the same |

**What stays open on purpose,** since it is the player's own and true: he is paid for what he kills by a blind shot, his unit gets a star for it, his unit is hit out of the dark, bumps into somebody hidden, or is stopped by him. The original shows all of that. And who comes back out of the fog with the red bonnet with which he went in is most likely the same one: one sees it,
and a program knows it by his 20 bits, for two with the same traits too.

## Orders

Two answers, and never a third:

- **By what he knows,** at once and in words, by his own machine: too expensive, not in sight, barred by the cliff. The host asks the same questions with the same knowledge (`known(player)`), so both say the same.
- **By the truth,** only through what his unit then does on the screen. An order that cannot be carried out is never refused with a reason that the player could not have known.

| Order | What it tells today | Here |
|---|---|---|
| Move, attack on the way, waypoints | the path goes around a building that he has never seen (`Pathfinder`: the cell has its number), and around hidden enemies who stand still; a goal inside one is shifted | the path is searched on the ground as he knows it: a building unknown to him is open ground, one that he remembers is closed even when it is gone, and who is not seen is not there. On its way the unit sees the building: from then on it is known, and the way is searched again, as when somebody builds across it today |
| A group | who is in it he knows; others are thrown out silently | the same. A name that he has not is thrown out silently |
| Attack, capture, enter, repair somebody | refused when the target is in the fog (`isObjectShroudedForAction`) | the same question, and the pointer says so. A building that he only remembers can be the goal of "go there", not of "attack" |
| The target runs into the fog | the attacker follows it to where it truly is (`AIAttackPursueTargetState`) | he goes to where it was last seen by his side, and gives up there |
| Fire at the ground, powers at a place | asks only whether the place was ever seen | the same. What it did in the dark is not told, but for his pay |
| Units that pick a target by themselves | nothing: for people the engine already takes only what they see (`AI_UNFOGGED`) | the same |
| Guard, attack-move | the same filter | the same |
| Place a building | in the fog refused as "not explored", which tells nothing. But the question is asked for its middle only: where its edge lies in the dark, "something is in the way" and the outline of the hidden thing appear (`isLocationClearOfObjects`, `addFactionBib`); a hidden soldier makes it fail without a word | the ground, and what he knows. Accepted in the fog too: a picture of the building stands there for him, nothing is paid. When the dozer arrives, the host asks with the truth. If it is barred, the dozer says that he cannot build there, and by then the player sees why |
| Rally point | "no path" (`GUI:RallyPointNoPath`) | by what he knows |
| Queues, sciences, sale | his own | the same |

So a unit may walk up to a wall that its player did not know of. It is the one thing in which such a game differs from 2003, and it is agreed, like the [repairs](repairs.md): since their number 9 it is so in every game by the rules Optimized in the engine in Rust, and not only where one machine plays for all. So everybody trains for what he plays, and a match that goes over to one machine while it
runs keeps its rules. It holds for people and for the computers of the level Brutal (`goesByWhatItSees` in `rust/object/src/player.rs`); the others know by their scripts what nobody sees. By the rules Original the ways go by the truth, and the rest below holds for people where one machine plays for all (`Rules.known`, which `rust/host` sets).

What stands of it, in the engine in Rust:

- **Whoever goes after somebody who moves off into the dark** goes on to where he was seen last and gives up there, and neither his turret nor his shots follow the other one. `node judge/known.ts FOLDER` has everybody who can attack try it, each after one who turns as soon as nobody sees him.
- **Ways** go by what the player knows: `rust/paths/src/known.rs` says what that is, and [large-battles.md](large-battles.md) how the ground is searched for it. In the tests (`rust/logic/tests/unseen.rs`) two games that differ only by a building that he has not seen, by one that has fallen behind his back, or by an enemy who hides beside the way are the same for him to the last bit, until he sees it or walks into it.
- **Who shall build where something unseen stands** goes there, and stands before it: that much a site would show by itself, since it sees the ground that it covers from its first step on. Whoever hides in full sight is another matter, for whoever was refused one place after the other would find him: so the site stands there as anywhere else, and when the builder begins he asks the truth, the site goes and the money comes back (`BuildAssistant::isSomebodyHidden`).

Still by the truth: whether a rally point can be reached, where a helicopter finds room to let somebody out (who hides there is in its way), a bridge that has fallen or was repaired where nobody has looked, units who go to somebody for anything else than to shoot, and a house that a unit shoots at after it has fallen in the fog. And a saved game does not say which buildings have fallen behind somebody's back: when it is loaded he knows it.

## The letter

One for each player, 30 a second, however many steps the rules take in a second. Each says what has changed **since what this player is known to have**, so nothing is ever sent again: a letter that is lost is made good by the next ones.

- **Head,** three bytes: the number of the letter, and how many letters back the newest confirmed one lies (0: none, all is new).
- **Then, packed by a range coder** whose guesses learn (`bits.ts`): which of the 64 letters before that one are confirmed, the frame, the listed names with their rows, his own facts, the cells of the fog that have turned, events, notes, and a sum of 8 bits. One function says it all and serves both sides
  (`sayLetter`), so they cannot disagree. The guesses go on from those after the newest confirmed letter.
- **A row** (`row.ts`): place in halves of a unit, height above the ground, where it looks (256 steps), how fast it goes and in which direction from where it looks, how fast it climbs, its turret and how far up that looks, health, the 128 conditions of its model as the bits that have turned, marks, level and above it what is seen of what it has been through ([own-models.md](own-models.md#only-while-something-is-so)), how far built, look, owner, and its outfit when it is new, looks like something else, or is another one with the same look. It is said as
  the difference to the newest row of that name out of a confirmed letter.
- **Who is listed.** His machine lets each thing go on as it went. The host does the same and lists a thing when the two are apart by more than one unit in his view (some two points of the screen), 3 near it, 8 elsewhere, four times that for a shell, or when anything else of it has changed (outside his view that may wait up to 0.4 seconds). So a column that drives straight ahead costs nothing.
- **Not everything has room.** A letter has 1,200 bytes at most, which fit into one packet of the net. What counts is how wrong it is, by how near it is to his view, and for how long nothing has been said of it. The rest comes with the next letters. The time has to count: a building that is finished changes once and a little, and among
  sixty-four it waited for ever behind units that move. So nobody counts as worse than ten times what may be off, and whoever waits gets ahead of all others in the end. What is new goes first only in his view: among sixty-four more shells come and go elsewhere than a letter has room for, and whoever watched there saw the units before his eyes where they had been minutes ago.
- **His view** is said by his machine. It only sorts.
- **Events** (`kinds.ts`) are what is seen or heard and is no thing: an effect, a shot with where it goes, a sound, a message, a mark on the radar. Most are told once. What must not get lost is told again when its letter is lost, and has a number, so that it comes once. What goes on with a thing (a sound, a beam, a circle on the ground) is told to
  whoever comes to see the thing later. Who is not seen has no name in an event, and a beam ends where the sight of its reader ends, in a way that does not say how much farther it goes.
  Whoever watches is told of what goes on far from his view only once for all that is alike: a nuclear missile is heard over the whole map, and fifty rifles out there would take the room of a hundred units.
- **Notes** are lists of numbers about a thing or a player that change seldom: of his own things what the buttons ask, of all what can be seen and has no place in a row, his sciences, the clocks of superweapons, who is out. They come surely, and as what has changed. What anybody may read who sees the thing stays with a building that he only remembers, as he saw it last: how many boxes lay in a pile of supplies.
- **Texts** (an effect, a weapon, a label) have a number for each player, given in the order in which he hears of them, and the text comes with the first letters that use it. So no lists have to agree, and the numbers say nothing.
- **Time** is in thirtieths of a second, and so are speeds, whatever steps the rules take. Where a thing will be is reckoned in whole numbers, since no two browsers have to agree on a cosine. There is room for 128 players with those that a map has for itself.
- **Both hosts write the same bytes:** `src/seen` and `rust/seen`, held against each other by `node judge/seenrust.ts` and by letters that lie in `rust/seen/tests`.
- **Loss.** Four later letters confirmed and this one not, or 24 frames without a word: it is given up, also when its confirmation comes after all, and what was in it is told again. A letter that comes more than 32 letters late is not read. When the sum does not fit, or nothing was confirmed for 64 letters, his machine asks for everything anew.

It runs over today's three WebSockets, each letter over the next of them and only once, or over WebTransport or WebRTC without order and repetition where they are there.

## What it costs

Whole games in the engine in TypeScript, with `node judge/seen.ts`: 30 letters a second, 125 ms there and back. Of a player by the second, the middle and 95 of 100. All heads are counted (IP, TCP, TLS, WebSocket: 78 bytes a letter, and 26 for TCP's confirmation). His view is as much as the camera shows from its greatest height, around what he has last ordered.

| Game | Units in his sight, his own and others | In his view, and how many of these move | Effects and sounds a second | To him, kbit/s | Host, ms a letter | His machine, ms a letter |
|---|---|---|---|---|---|---|
| Two people and two computer players, recorded, 10 minutes | 17 and 43 | 22, 2 | 90 | 41, 62 | 0.3 | 0.1 |
| Three people and one computer player, recorded, 4 minutes | 10 and 16 | 17, 1 | 10 | 40, 73 | 0.2 | 0.1 |
| Three people and three computer players, recorded, 15 minutes | 36 and 100 | 18, 1 | 55 | 42, 59 | 0.4 | 0.2 |
| Eight computer players, large battle, Whitehorn, 8 minutes | 31 and 6 | 16, 2 | 20 | 40, 51 | 0.7 | 0.2 |
| 100 against 100 | 101 and 82 | 183, 96 | 290 | 109, 159 | 1.2 | 0.8 |
| 250 against 250 | 251 and 197 | 309, 158 | 530 | 185, 240 | 2.4 | 1.5 |
| 1,000 against 1,000 | 1,019 and 497 | 377, 181 | 1,260 | 290, 343 | 7.7 | 3.1 |
| the same with letters of up to 2,400 bytes | | | | 423, 601 | 6.4 | 3.0 |
| the same with 15 letters a second | | | | 133, 166 | 8.4 | 2.3 |
| 1,400 against 1,400 | 1,554 and 657 | 517, 269 | 2,240 | 270, 361 | 19 | 5.3 |
| the same with letters of up to 3,600 bytes | | | | 601, 822 | 18 | 8.4 |

So **200 units in sight take some 110 kbit a second, 500 some 190, and 2,000 some 300 when letters are kept to one packet**, or 600 when everything may be told at once. Times are of one thread in TypeScript, on servers with other work, which makes them up to three times as long: those of the quietest run stand here, and for the third game what it took beside the first.

- **40 kbit/s is what a quiet player costs,** and two thirds of that are heads. From him to the host it is what it is today, 20 to 25.
- **Full letters do little harm,** since what is in the view goes first: with 1,000 against 1,000, 95 of 100 units in the view are within 7.7 units of where they are now, and within 7.6 with letters twice as long. With 15 letters a second it is 14.9 when they are full, and 8.2 when they may be twice as long. So: 30 a second and 1,200 bytes, and 15 a second with 2,400 bytes for
  a host with many players, whose heads are then half as many.
- **The host's line:** eight players 0.3 to 0.4 Mbit/s in a skirmish of computers, 64 in eight such games side by side on one map 2.6, 64 who all stand in a battle with 180 units in sight 7.2. At home with 5 Mbit/s up that is enough for eight in any battle, and for 64 only in quiet.
- **The host's time:** in the skirmish of eight all letters together take 6 ms of a frame's 33, and reading the engine 15: 9 of them for a walk over all cells of a large map, which falls away when the engine says itself which have turned. In the battle of 64 the letters take 75 ms: that is a thing for the engine in Rust, where each letter can have a thread, since none
  needs another. The engine in TypeScript can be host for the eight players that it has places for.
- **Where the bits go:** in the battle of 250 a row takes some 40 bits: 10 for its place, 6 for where it looks, 12 for how fast, whither and how steeply it goes, 4 to say who it is, the rest for what has changed on it. Effects and sounds are a tenth of a letter, the fog a hundredth. The places of units in a crowd that fights cannot be foretold for longer than
  two or three frames, and that is most of it. If each letter could go on from the one just before it, and not from the last one that is confirmed, it would take 145 kbit/s in place of 185: a quarter is the price for never sending anything twice.

## How old is what one sees

Three ways to show what comes, tried with the same letters over lines of 25, 125 and 230 ms there and back, 60 pictures a second (`node judge/seen.ts ... --lag 25,125,230 --film FILE.png`):

- **Behind:** a whole frame more than the letters. Each picture lies between two places that are both known.
- **With the letters:** on from the newest one by as much as the next one is still away, a frame at most.
- **Ahead:** where the thing should be by now, the way of the letter reckoned in.

What turns out wrong in the last two is put right over a tenth of a second. Units of the map, one is some two points of the screen; 250 against 250 in a large battle, and in brackets a recorded game of people:

| Line | Way | How old | Off from where it is now: middle, 95 of 100 | A picture's step off the true step, 95 of 100 | Runs on past the place where it stops: middle, 95 of 100 |
|---|---|---|---|---|---|
| 25 ms | behind | 56 ms | 0.5, 4.5 | 0.25 | 0.2, 0.8 |
| | with the letters | 23 ms | 0.5, 2.8 | 0.30 | 1.0, 4.7 |
| | ahead | 0 | 0.4, 2.2 | 0.36 | 1.3, 6.8 |
| 125 ms | behind | 106 ms | 0.8, 8.4 (2.3, 4.7) | 0.25 (0.20) | 0.2, 0.8 |
| | **with the letters** | 73 ms | 0.8, 6.5 (1.7, 4.3) | 0.30 (0.27) | 1.0, 4.6 |
| | ahead | 0 | 0.5, 3.3 (0.7, 2.9) | 0.49 (0.42) | 2.2, 11.4 |
| 230 ms | behind | 158 ms | 1.1, 12.5 | 0.24 | 0.2, 0.7 |
| | with the letters | 125 ms | 1.1, 10.5 | 0.30 | 1.0, 5.8 |
| | ahead | 0 | 0.6, 4.9 | 0.63 | 3.3, 19.1 |

**With the letters** is taken. It is a frame younger than behind and moves nearly as evenly, over any line. Ahead is nearer to the truth on a straight way, but on a film of the places one sees a unit run on past each corner and each stop and be pulled back, the farther the longer the line. And everything else that comes, a shot, a hit, a sound, a death, is as
old as the letter: with units ahead of it shots would hit where nobody stands any more. So there is one clock for all.

From a click to the first picture in which the unit moves it takes what it takes over the same line with the engine in TypeScript, some 190 ms at 125 ms there and back (with that in Rust the usual way is [some 70 ms sooner](hosted.md#which-rooms-have-it)), when the host stands beside the relay, and the way between the two and back more when it does not. The click itself is answered at once.

## Who hosts, and what the room says

**With more than eight players there is nothing to choose** any more as soon as `ONE_RUNS` is on: one machine has the match, and the room says whose ([hosted.md](hosted.md#which-rooms-have-it)). Among two to eight the room has a choice **Anti-maphack: on / off**. The host makes it, everybody sees it before he joins and in the list of rooms, and it is off as long as it is young. It goes with both rules, and whoever joins only draws, on whatever engine. Under it stands one line. Its name and the two lines are settled word for word (2026-12-31):

| Host | Line |
|---|---|
| A program without a window (`HeadlessGameEngine` today, the native one of the Rust engine later), where the relay runs or beside it. Or the page of somebody who watches | The host runs the game and sends you only what you can see. |
| The page of a player | The host plays too and could see everything. |

Somebody who watches as the host sees everything as well. He stands in the list as one who watches, and that is where the others read it.

The relay belongs to it: the orders of all go through it. So the second line stands there too when a player runs the relay at home. For a tournament the host is a program on a machine of nobody who plays.

Any engine can be host, and the players' machines need none: they draw. A room compares the number of the protocol, the files (names of looks, effects and sounds are numbers from them) and the map, but no longer the rules or the order inside a frame.

**When the host is gone** nobody can go on by himself. The relay keeps what it keeps today, the orders of all frames, and gives it to the host, to nobody else. So a host that comes back loads its last saved state (one each minute, on its own disk), runs the orders since then and goes on: the others wait for
it as for anybody who is gone. With a referee in the room it is over in a second: see below.

## Coming back, late, watching, allies

- **Coming back:** the host tells everything anew, with what he only remembers (`Viewer.again`). That takes one way there and back and 5 to 9 KB in three to five letters in a usual game, 50 KB in a second in the middle of 1,400 against 1,400, where today the machine runs the whole game again. For that the memory of buildings belongs to the state and not to the picture.
- **A slow machine or a bad line** holds up nobody. The clock is the host's. Whoever hears nothing for as long as the room waits counts as gone, by the same settings.
- **Late:** somebody who takes the place of a computer player gets what that one sees and remembers.
- **Watching:** a player who is on every side. His letters are held back by the host for as long as the room says. A machine that can work out the game may get the orders instead, as today, just as late.
- **Allies** see through each other's eyes, as in the original. What an ally's things are doing, his money and his orders are not told.
- **Defeated** and still there: he watches, as late as the watchers, or he could tell the others.

## Referee and healing

Where only one machine works the game out, no two can part. What is left of it:

- **A referee** is a second machine that nobody plays on. It gets the orders of all frames, works the game out as in a room of the usual kind and compares the sums with the host's. If they differ, one of the two has a fault or was tampered with, and the room says so. It is ready to be the host: it has the same state, with
  what each player remembers, and begins its letters anew. For that, both have to have the same rules, the same order and the same `known`.
- **A player's machine that has something wrong** finds it by the sum in a letter and asks anew. Nobody else notices.
- **The host refuses** what the rules of the room forbid before anybody hears of it.

## What it does not stop

- Programs that aim, click or order for the player, or that count and mark on the screen what he may see: everything that has ever been in his sight, a bell when somebody comes into it.
- A friend who watches or plays on the other side and tells, or a second window. Against watchers there is the distance in time.
- Whoever owns the host or the relay.
- Conclusions from what is his own: pay for a blind shot, a unit that is stopped or found out, a game that goes slower.
- Somebody who listens at another player's line learns from the length of the letters, in steps, how much is going on there.

It does stop: seeing through the fog and through disguise, reading other players' money and plans, and a game that ends because two machines part.

## The proof

`node judge/seen.ts <folder of the game> --start "replay FILE.rep" --prove` plays a whole game, and two witnesses who do not know each other look at every letter:

1. **Another world.** For each player there is a second host, and it is given a world (`judge/seen/hidden.ts`) in which everything that this player may know is the same and all the rest is different: hidden things are elsewhere, other things, dead, missing or there twice; all numbers of things are others; the rows
   lie in another order; other players see and own other things. Its letters have to be the same to the last bit. That finds what nobody has thought of, since it asks nothing about how something might leak: also lengths, orders and numbers.
2. **The engine.** For each row that arrives it is asked whether the original's client would show this thing to this player now (`getShroudedStatus`, `calcStealthedStatusForPlayer`, who contains it), and whether what the row says is true. And the other way: is there anything that the original shows and the letter does not have?

What each player "may know" comes from the second witness, not from `World.isSeen`, so a mistake there is found too. `test/seen.test.ts` does the first on an invented world, without the game, and plants eleven leaks, each of which has to be noticed: numbers, counts, order of rows, what hides, who is inside, fronts, exact health, sounds from the dark, an
ally's plans, the length of a letter.

Played so far, over lines that lose 1 or 2 of 100 letters: the three recorded games until somebody had won or the recording ended, the eight computer players for 12,000 frames, the battle for 1,200. The recordings were made with the original's program, whose mathematics is another one, so after some minutes many of their orders go to units that are not there.

| Game | Letters to all players | Rows in them | Of 100 things that there were, hidden from a player | Letters that parted | Rows of things that he may not see | Rows that were not true | Things that the original shows and he had not |
|---|---|---|---|---|---|---|---|
| Three people and one computer player, recorded | 29,628 | 183,162 | 51 | 0 | 0 | 0 | 0 |
| Three people and three computer players, recorded, 1 of 100 lost | 216,953 | 1,714,218 | 38 | 0 | 0 | 0 | 0 |
| Two people and two computer players, recorded | 74,052 | 461,634 | 48 | 0 | 0 | 0 | 0 |
| Eight computer players, large battle, 230 ms there and back | 96,000 | 268,281 | 91 | 0 | 0 | 0 | 0 |
| 250 against 250, large battle | 2,400 | 251,702 | 35 | 0 | 0 | 0 | 0 |

Six of these 2.9 million rows said again what a lost letter had said of a building that lay in the fog by then: he had seen it just so.

It has earned its keep: on the way here it found an event that named a building which was only remembered, a lost letter that counted as confirmed after two seconds, twins that were named by their age, and places beyond the edge of the map that did not fit into their bits. The test has all four now.

Three things it cannot see yet: the moment at which a letter leaves (there is no line in it), what the reading of the engine leaves out (warnings that are only made for the player at this machine, marks on the ground, beams), and what orders tell, since nobody asks `known` yet. Each comes with its piece below.

## What the state has to offer

For the engine in Rust, from its first day. None of it costs a usual game more than some bits.

1. A set of players is one type, `Players`, and every question of sight answers with a set. A cell has `clear` and `explored`. A thing has `seenBy`, worked out for all once a frame when who touches whom is done, and last frame's beside it. Never at the moment when somebody asks: the original's `getShroudedStatus` changes `m_everSeenByPlayer` while it answers.
2. `allies` as a set, for each player and each team.
3. What was seen of a building as it last was: rows in the state, one for all who lost it in the same frame. In the bytes of the state, not in the sums that a usual room compares.
4. No question for a local player below the client. What is to be seen or heard and is no thing leaves the logic as a row with the ones for whom it is.
5. `known(player)`: one door for what a rule reads of others for an order. In a usual room the truth answers.
6. One pass at the end of a frame that writes for each thing what can be seen of it, without asking a client. No marks "this has changed" in the rules: the comparison is the Viewer's.
7. `ObjectID`s, counts and the seed never reach a letter.

How much that is: in TypeScript `World.see` takes 0.4 ms for 10,000 things and 64 players, since each thing asks its few cells once for all. The sets are 160 KB for the things and 4 MB each for the 250,000 cells of a map 20,000 units wide, less where squares exist only when somebody looks.

## The page of a guest

`src/guest` is a player's machine in such a match. It is the page of `?rust` ([rust.md](rust.md)) with letters in the place of the engine: today's client, its windows, its pointer and its picture stand over objects that have no turns of their own, and what becomes of them comes from
outside. So there is no second client, and no rule of the game runs on that machine: neither the Rust program nor any script is loaded.

| File | What |
|---|---|
| `match.ts` | begins the game that the host plays, shows who has lost, the score, who talks, and says what the screen looks at |
| `line.ts` | the line to the host (`src/net/hosted.ts`) in the form that the engine has for a game over a network: an order goes out with names, and comes back here when the host has taken it |
| `letters.ts` | reads each letter at once, and says which frame it is time for. It uses the clock of rooms (`src/net/pace.ts`) |
| `twins.ts` | makes the same words out of the letters that `rust/engine/src/twins.rs` writes, so `src/rust/logic.ts` is the same for both |
| `own.ts`, `clocks.ts` | what a player knows of himself; the clocks of superweapons, whose buildings are mostly not here |

- **Who has gone into the dark** goes on as he went for two seconds, which is when the picture lets him go in the original too. Nothing more has come about him. Whoever ends where somebody looks is gone at once.
- **A letter that is late or lost** is not seen: frames go on for up to six thirtieths of a second by what was known, and where that was wrong the thing glides to its place within a tenth of a second. Then all stands still until something comes.
- **The houses of the map** stand there from the map's own file. The first letter names them, and what it does not name goes before the first picture.
- **The first picture** waits until all has come that this player knows, three seconds at most, and what is near his view comes first. So loading the page again in the middle of a match is the same as coming for the first time.
- **Whoever has lost** watches from then on, with the whole map open. His letters begin anew, and every twin that he had is found again by what it is and where it stands. Of what is new to him sixty a frame get a twin, so the picture goes on.
- **Only what was told or moves** costs anything in a frame, however much stands on the map.
- **The line has a thread of its own** (`src/browser/page/lineaside.ts`): a letter that waited in front of a busy engine would look to the host like a full line, and he would send less.
- **May I build here** and which pointer there is his own page answers by what it has, which is what he knows.

`node tools/play.ts FOLDER --match ws://HOST:PORT/play,TICKET` opens such a page, and `tools/robot.ts --match` plays in it. These find out whether it is right:

- `node judge/guest.ts FOLDER --line 150/2` has the page's part in Node, over `rust/host` and a bad line, and somebody beside it who watches the same match: where each thing stands, how well it is, and whether anything of the player's own is missing. Two minutes, no browser.
  It is also a witness that asks no letter: by the page's own rules of sight, could anybody of his see the unit that he is told of? Yes, with four players and with sixty-four (2027-01-01, Meridian, 63 computers, fourteen minutes: of 9,263 units of others there was none whom he could not see; 6,544 of these stood at a finished superweapon, which shows its surroundings to all). It takes that somebody is told beside him, and truly, which superweapons are finished: it said no for a day while a full letter left that out for minutes.
  Of whoever has lost and sees all, 1 of 100 units in his view stood more than 40 units from where it was on Meridian, and 6 of 100 on Lantern City, where the machine was so full that the match ran at half its speed for a while. What the host writes for such a view is right but for 0 to 3 things of some 70, so the rest lies on the way or with the page, and is open.
- `node tools/hosted.ts FOLDER --people 2 --lines 40/0,150/2` has pages with a robot at each mouse, every one over a line of its own that the kernel makes bad; `--still 1 --again 60` loads one of them again in the middle. It says kilobits, milliseconds, megabytes, and how evenly units move.
- `node tools/hostedroom.ts FOLDER` has two robots in a room with Anti-maphack: armies, a match, one gives up, the score, and the next match in the same room.
- `judge/guesthost.ts` is a small host with the engine in TypeScript, for a day on which the other one does not stand.

Measured on busy workers (2027-01-01), which say too much rather than too little:

| | A robot against a robot | One of sixty-four, Meridian, minute 6 | Whoever has lost there and sees all, 6,000 things |
|---|---|---|---|
| Letters to him, kbit/s without heads, and all with heads | 15 to 20, 45 to 50 | 18, 45 | 60 to 140 |
| The letters take the page, ms of a frame | 0.3 to 1.2 | 1.9 | 4 to 8 |
| Memory of the engine's worker, MB | 383 to 426 | 883 | 1,070 |
| From a browser that knew nothing to the match, s | 10 to 11 | 14 | |
| The page loaded again in the middle, s | 4.7 | 6.1 to 6.5, on a full worker 12.5 | |

With 150 ms there and back and 2 of 100 packets lost a unit's step is off its speed by 0.08 units of the map, 95 of 100 by 0.5: two points of the screen are one unit. On an old laptop (`node tools/laptop.ts FOLDER --match ADDRESS,TICKET --many --slow 0.3 --settings original`: two processors, each a third as quick as a
worker's) one of sixty-four is in the match after 22 s, has 30 frames and 28 pictures a second, and the whole browser takes 1.2 to 1.3 GB. Nothing of a game for sixty-four is made there but the map: no armies, no scripts, no teams, no AI, and none of the lists in which computer players look for prey (`GameLogic.m_onlyShows`).

## The first form that can be played

With the engine in TypeScript as the host of two to four players, in today's room. The player's machine runs the same engine with its whole client, but as a **puppet**: its objects are made from the rows and their logic never runs. So windows, control bar, selection, radar, sound and drawing are there from the first day, and rows for the
crate `draw` come out of them as in any game. Drawing straight from the rows of a letter, without an engine, is the second form.

What a client asks the logic for says `node tools/touches.ts`: 525 fields, half of them of its own ground and windows. Of things, players and their modules it is about 170: 35 of `Object`, 38 of `Player`, 10 of `AIUpdateInterface`, 8 of the physics, 7 of a weapon, 6 of the body, 4 of a turret, and two or three each of some twenty modules.
Of somebody else's thing it needs what stands in a row.

| Piece | What | Files | Hours |
|---|---|---|---|
| 1. World | `judge/seen/capture.ts` becomes part of the engine. Everything that asks for the player at this machine in the middle of a rule leaves a row "what, where, for whom" when the engine is a host, and nobody at it hears it twice. Letters leave at a fixed moment | new `seenworld.ts`; `fxlist.ts`, `gameaudio.ts`, `radar.ts`, `eva.ts`, `ingameui.ts`, `weapon.ts`, `stealthdetectorupdate.ts`, `specialpowermodule.ts`, `specialabilityupdate.ts`, `object.ts`, `player.ts` and some twenty with one line each | 2 |
| 2. Line | A kind of game in which orders go to the host alone and letters from him to one player, each over the next of the three sockets and once. Confirmations go with the orders. The relay looks into neither, but reckons with the lengths above when it says for how many a line is enough (`needOf`). Later: what a side sees together goes from the host to the relay once, for all of that side | `src/net/protocol.ts`, `room.ts`, `game.ts`, `client.ts`, `abreast.ts`, new `hosted.ts` | 2 |
| 3. Puppet | From rows to objects: make, place, turn, conditions, health, who is inside, fade, remembered houses, shots. `GameLogic.update` only counts. Pictures between two letters by the clock of the letters | new `puppet.ts`; `gamelogic.ts`, `gameengine.ts`, `framepacer.ts` | 4 |
| 4. His own | Money, power, sciences, upgrades, queues, countdowns, so that the control bar is right; his orders by names, there and back | new `puppetplayer.ts`; `networkorders.ts`, `network.ts` | 3 |
| 5. `known` | The table of orders above | `actionmanager.ts`, `buildassistant.ts`, `aipathfind.ts`, `aistatemachine.ts`, `gamelogicdispatch.ts`, `placeeventtranslator.ts`, `dozeraiupdate.ts`, `workeraiupdate.ts`; later `largeground.ts`, `largepath.ts` | 3 |
| 6. Ground | Trees, flat ground, bridges and marks as each has seen them last | `terrainlogic.ts`, `w3dterrainvisual.ts`, `w3dtreebuffer.ts`, `baseheightmap.ts` | 2 |
| 7. Room | The choice, its line, a host without a window. The list of rooms has its mark already (`ANTI_MAPHACK` in `protocol.ts`) | `src/browser/page/room.ts`, `src/engine/room.ts`, `tools/host.ts` | 1 |
| 8. Coming back | `Viewer.again`, the host's own return, watchers, recordings of letters | `src/seen/host.ts`, `recorder.ts`, `hosted.ts` | 2 |
| 9. The proof on the line | The same two witnesses on the bytes that a player's socket gets in games over the real relay, with orders: people who click at everything, also into the dark, in two worlds that differ only there; what comes back has to be the same. And when each letter leaves | `judge/seen.ts`, `judge/seen/prove.ts`, `judge/netplay.ts` | 2 |

Hours are those of one agent at work, 21 in all, reckoned from the trial: its 2,500 lines took one hour to write and two more to find their faults and to count, on busy machines. 1 to 4 can go side by side from the first minute, since `World` and the letter stand between them, and with 7 they are what two players can try, after some five hours. As long as 5
is missing a click into the dark still tells something, and the room says so. The rest follows in three more.

The engine in Rust was the first to host, as a program without a window: `rust/door` is piece 1, `src/net/hosted.ts` and `rust/host` are 2, 7 and 8 ([hosted.md](hosted.md)), `src/guest` stands for 3 and 4.
