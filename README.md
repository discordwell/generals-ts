<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/logo.svg">
  <img src="docs/pictures/logo-light.svg" width="130" alt="">
</picture>

<h1><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/name-generals.svg">
  <img src="docs/pictures/name-generals-light.svg" width="430" alt="Generals Unlimited">
</picture></h1>

for Command & Conquer Generals and Zero Hour, with your own copy<br>
Play free in your browser, alone or with up to 63 friends!

<!-- 2026-12-31: exactly these words, as Electronic Arts' guidelines for mods ask for them. They stay. -->
EA has not endorsed and does not support this product.

**[generalsunlimited.com](https://generalsunlimited.com)**

</div>

## Play

Open [generalsunlimited.com](https://generalsunlimited.com) on a computer, press Find my game, choose the folder of your game ([where is it?](docs/playing.md#where-is-it)), and press Play Zero Hour. There is nothing to install, and your files stay with you. (The small button below it starts the first game, Generals.)

Or run the same page on your own computer:

1. Get [this ZIP](https://github.com/discordwell/generals-ts/archive/refs/heads/download.zip) and unpack it. On Windows: right-click it, Extract All.
2. Start it from the new folder.
   - **Windows:** double-click `host.cmd`. Windows may show it as `host`, a Windows Command Script. It warns about files from the internet: press Run, or More info and Run anyway.
   - **Mac:** open Terminal (press ⌘ and the space bar, type `Terminal`, press Return). Type `sh` and a space, drag the file `host.sh` into the window, press Return.
   - **Linux:** the same in any terminal.
3. The first time it may ask to get Node.js, which it runs on: press Enter. Then it looks for your game and opens the page in your browser. Press Play Zero Hour.

## Play against others

1. One of you hosts: start the same thing. Its window shows a link for the others.
2. Does somebody live elsewhere? Press <kbd>T</kbd> in that window first. Some seconds later it shows a link that works from everywhere.
3. Send the link. Then press <kbd>1</kbd> in the window, and Join on the page that opens.
4. The others open the link on a computer, press Find my game, choose the folder where theirs is ([where is it?](docs/playing.md#where-is-it)), and press Join.
5. Everybody chooses an army. The others press Accept, and then the host presses Play Game.

<div align="center">

<img src="docs/pictures/meridian.webp" width="270" alt="A map from above: snow in the north, desert in the south, a round lake in the middle"> <img src="docs/pictures/lantern-city.webp" width="270" alt="A map from above: a round city on both banks of a river">

Two of the maps for 64. Each red square is a place to start.

</div>

## What is new

- **Two ways to play.** Optimized: [thousands of units](docs/large-battles.md), and the [known faults](docs/repairs.md) of the game repaired. Original: the game as it was in 2003, limits and faults included.
- **[Large maps](docs/playing.md#rules-and-maps):** seven of our own, with room for 16, 32 and 64. Up to 64 can play on them in one room, with computers in the free places. 64 in one room has been tried with programs that play, not yet with 64 people.
- **[Pro rules](docs/playing.md#rules-and-maps):** no superweapons, no aircraft, a truce at the start. You agree before the game, and the game sees to it.
- **[Recordings](docs/playing.md#recordings):** every game against others is kept. Watch it again whenever you like.
- **[Make your own](docs/five-minutes.md):** maps, missions and campaigns, in the [editor](https://generalsunlimited.com/?edit) in your browser.
- **[Other games out of it](docs/packs.md):** rules, sounds and models of your own. The example is a small one: [wizards who make cash](https://generalsunlimited.com/?pack=examples/wizards).
- **[Mods](docs/playing.md#mods):** put their `.big` files into your folder of Zero Hour.

**[Computer players fought 306 battles, in the original and in the TypeScript engine here. All 306 are the same to the last frame.](docs/compared.md)** The Rust engine, which everybody plays, fought 56 battles beside that one by the original's rules. All 56 are the same. [57 public recordings of players](docs/compared.md#games-that-people-played-on-the-program-that-was-sold) are the same to their end in a copy of the TypeScript engine that calculates as the compiler of 2003 did.

[Playing](docs/playing.md) · [Hosting](docs/hosting.md) · [When something is wrong](docs/playing.md#when-something-is-wrong) · [Compared with the original](docs/compared.md) · [Making missions](docs/five-minutes.md) · [Making maps](docs/maps.md) · [How the code works](docs/map.md)

<!-- Supporters: node tools/supporters.ts -->

---

A changed version of the [program that Electronic Arts published](https://github.com/electronicarts/CnC_Generals_Zero_Hour), translated to TypeScript and Rust since 30 December 2026. [GPL v3 with additional terms](LICENSE.md), no warranty. [Works of others in it](NOTICES.md).
No picture, sound, text or map of the game is here, and none is accepted. Command & Conquer and Generals are trademarks of Electronic Arts, named only to say which game this is for.
