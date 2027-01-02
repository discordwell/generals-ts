# Two engines on one page

The page has both: the one in Rust (`rust/`, [rust.md](rust.md)), which people play, and the one in TypeScript (`src/engine`), the fallback. This page says which of them has the frames of a game, and what goes from the one to the other.

## Which one plays

`src/browser/page/which.ts`. The first of these that says something counts:

1. The address: `?engine=rust` (or `?rust`) and `?engine=ts`. `?blind`, the trial of 60 steps against 30 ([playing.md](playing.md#is-60-better-than-30)), is for the one in Rust alone. "Copy link" in a room hands on the engine of its host when that is not the usual one, so whoever comes by it plays the same.
2. "Engine" in the settings of the start page. Only the choice of the one that is not the usual is kept, so whoever has never chosen goes along when the usual one changes.
3. `USUAL` in that file. In WebKit, which is Safari and every browser of an iPhone, it is the one in TypeScript (`usualHere`): with the engine in Rust on eight threads the browser ended itself in the first minute of some games. Whoever chooses Rust in the settings there gets it where he plays alone; a room with him in it plays TypeScript. With more than eight players there is no other engine than the one in Rust.

**The engine in TypeScript plays by itself, without a question, where the one in Rust cannot:**

| | How it is known |
|---|---|
| The browser has no WebAssembly, as with "strict" security in Edge and in Apple's lockdown mode, or none of its SIMD: Chrome before 91, Firefox before 89, Safari before 16.4, and processors from before 2008 | asked before anything is fetched |
| Its program does not come, does not compile, or gets no memory | the error, before the game's own start |
| It does not understand the rules in the player's files, as of a mod | asked before the menu, and so before any room (`play_reads`) |
| It cannot begin a game all the same | the error, behind the first frame. The engine in TypeScript has that frame already and goes on with it. Not in a room |
| The page was built without it | `tools/page.ts` |

**Missions** can be left to the engine in TypeScript while skirmish and rooms play in Rust: `MISSIONS` in `which.ts`, a word for those of Zero Hour, one for its Generals Challenge and one for the first game. All are 'rust'. Where one of them is not, the settings say so below "Engine", a saved mission of either engine goes on in TypeScript, and `?engine=rust` plays them in Rust all the same.

A tool that has asked for it in the address gets the error instead. **Threads are no condition:** where a page may not share memory, or gets too little for several threads, the engine in Rust runs on one and comes to the same states. **WebGL 2 in a worker is a condition for both,** so a Safari from before macOS 14 and iOS 17 plays neither, and the start page says so.

What is fetched: the program of the engine in Rust (14 MB, 2.7 packed) only where it plays, and as soon as the start page is there. The one in TypeScript is always there, since windows, control bar, pointer and sound are still its own: one script of 6 MB, 1.4 packed. The rules are 1.6 MB of it, 0.3 packed, and nothing is won by a file of their own: the twins are made of their classes, and what a game in Rust never calls of them is at most 1.2 MB, 0.2 packed (2 January 2027). It can become a build of its own when the engine in Rust has a client. No other script of the page has the engine in it (`test/scripts.test.ts`).

## Who can play with whom

Each page tells its room what it has: the number of its rules in TypeScript, which every page has, and the name and the build of the engine in Rust, if that is there (`ownProgram` in `src/engine/room.ts`).

- **All who play have the same engine in Rust:** it plays.
- **Somebody has it not:** the whole room plays the one in TypeScript, and everybody reads so before the game, with his name. So nobody is left out for his browser.
- **The pro rule `placedDefences` is on** ([pro-rules.md](pro-rules.md)), or more than eight play: only the engine in Rust has that. Whoever has it not, with the limits of a map also whoever comes with Safari, cannot play there. Everybody reads so with his name, and the host starts without him or switches the limits off. With Anti-maphack he can.
- **Somebody only watches and has it not:** he cannot see the games of this room, and everybody reads that. The others play on as they are.
- **With Anti-maphack** a machine plays for all ([hosted.md](hosted.md)), and the pages only show: whoever has the older engine plays like the others.
- **Two builds of the engine in Rust:** one of them has an old page open. The game does not start until he has loaded it again.

States that go from one machine to another ([multiplayer.md](multiplayer.md)) are only there when all who play have the engine in Rust. The relay says so in the game's values, `STATES`.

## Saved games and recordings

| | In Rust | In TypeScript |
|---|---|---|
| A saved game from TypeScript, or from the original | goes on | goes on |
| from Rust, by the rules Original (all missions) | goes on | goes on |
| from Rust, by Optimized | goes on | no: its clock has 60 steps a second. The menu says so, and what runs goes on |
| A recording from TypeScript, or from the original | the engine in TypeScript plays it, on the same page | plays |
| from Rust | plays. One of another build first asks, as the original does with another version | no, and the menu says so |

A loaded game goes on in Rust from its file, in the frame in which it was saved, whoever has saved it. By the rules Original it is the game of the other engine for as long as nobody needs what no file has: the random numbers as they stood, and when each turret looks around next, which the original lets
chance settle anew while it loads. So behind a loading a mission parts after some seconds, as it does in the original when the same file is loaded twice.

## Tools

`tools/play.ts`, `robot.ts`, `netrobot.ts`, `netpages.ts` and all that open the page by `openGame` play the usual engine, as a player does. `--rust 1` is the one in Rust on one thread, `--rust 0` the one in TypeScript, and `netpages.ts --rust 1,0` a room with one page of each. What compares the engine in TypeScript with the original always plays that one (`judge/port.ts`, `judge/pictures.ts`).

F10 and the file of a fault (`tools/fault.ts`) go by the engine that had the frames: of a game in Rust the file has how it began, all orders and the sums (`src/rust/history.ts`), and `rust/x run line again` plays it natively.

## The day on which everybody plays the engine in Rust

It was one word, `USUAL` in `src/browser/page/which.ts`, and the same word takes it back. Since then `tools/page.ts build` refuses to make a page without the engine in Rust, since all would fall back without a word. And `pnpm check` asks whoever changes the rules in `src/engine` for a reason in the commit message, and says where in `rust/` they are played (`tools/fallback.ts`), since they are only the fallback now. The client there, two thirds of it, stays everybody's, and so the folder stays where it is.
