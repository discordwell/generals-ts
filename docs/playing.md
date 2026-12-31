# Playing

You need your own copy of Zero Hour, with Generals. The quickest way to play is [the download](../README.md#play). [hosting.md](hosting.md) says what else its window can do.

## The game folder

Choose the folder of Zero Hour. Generals may lie inside it or beside it, or you choose it by itself. The page only reads, and sends none of the files anywhere.

## Browsers

Chrome, Edge or Firefox from 2024 or later. Safari should work from macOS 14 and iOS 17 on; before that it cannot draw the game. Only the WebKit of Playwright on a Mac has been tried, not Safari itself.

## Settings

What a player of today may miss in the original: a wider view, more pictures a second, a few keys. "Original" switches all of it back. The camera height "High" lets a wide screen show as much from top to bottom as one of 4:3, "Highest" is half as high again.
While you play, the settings are in the corner as long as the game's Escape menu is open.

## Rules and maps

- **Large battles.** Skirmishes and games against others have rules for thousands of units. Without the tick at "Large battles" they have the original's, which missions always have. [large-battles.md](large-battles.md)
- **Pro rules.** What players agree on, such as no superweapons, is a choice beside the menu of a skirmish or a room. [pro-rules.md](pro-rules.md)
- **Large maps.** Seven of our own stand among the maps of the game, with room for 16, 32 and 64. Eight can play on them today. [maps.md](maps.md) shows how to make one.

## Saves

The browser keeps saved games, recordings, medals and options, for this page alone. A private window forgets them when it closes, and Safari after seven days on which you use it but not this page.
"Saves" on the start page copies them to your disk and adds them again, and maps of your own too. Maps for one player then stand under Custom Mission.

## Recordings

The game keeps a recording of each game against others, under the time and the names. LOAD REPLAY plays it again from the first frame to the last, and "Saves" copies it to your disk, for somebody else to watch. Whoever hosts gets one of each game in the folder `recordings`.

## Mods

Put the `.big` files of the mod into the folder of Zero Hour beside the game's own, and load the page anew. Where two archives hold the same file the one whose name comes first counts, as in the original, so the names of many mods begin with `!`.

## Against others

Orders, names and chat go through the machine of whoever hosts, and a map of the host's own. None of the game's files do: everybody opens their own. [multiplayer.md](multiplayer.md) says how it works, and [relay.md](relay.md) how to run it all year.

## From this repository

The newest version, some hours or a day ahead of the download:

1. Install [Node](https://nodejs.org) 24 and [pnpm](https://pnpm.io).
2. In a copy of this repository: `pnpm install`, then `pnpm start`.
3. Open http://localhost:8000/.

MULTIPLAYER, NETWORK there makes a room for other windows on the same machine.

`pnpm build` writes the page into `dist/`. Any web server can hand it out, at any path; it needs no program on the server. The page links to the source that it was built from, as the licence asks:
if you hand out a version that you have changed, publish its source and put that address into `repository` in `package.json` first.

## When something is wrong

Press F10 in the game (on a Mac fn and F10). One file is saved on your disk with which the game can be played again up to that moment, and nothing is sent anywhere.
Then [open an issue](https://github.com/discordwell/generals-ts/issues) and say in words:

- the commit, which stands in the address behind "Source" at the foot of the start page;
- the map, the sides, and the frame, which stands in the name of the file;
- what you did, what happened, and what the original does;
- the browser with its version, and the system.

**Do not attach the file or pictures of the game.** The file holds a picture and texts of the game, the map if it is one of your own, and what the browser tells of your computer, and an issue is public. Keep it: somebody may ask you what is in it.
