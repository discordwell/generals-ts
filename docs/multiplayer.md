# Playing against each other

This is ours and not translated. The original's network (`GameNetwork`) sends the orders of all players to all others, each some frames ahead, and nobody runs a frame before the orders of everybody have come: all
wait for the slowest. Here a relay stands in the middle.

## The relay sets the pace

- The relay has a clock with 30 frames a second. An order that reaches it goes into the frame that is open at that moment. When the frame closes, its orders go to everybody, in the order in which they came.
  This stream of frames is the game: whoever has it can play it from the first frame to the last.
- A player never waits for another one. The delay of his orders is his own way to the relay and back, half a frame, and a cushion against uneven lines. The cushion is what the line has needed in the last
  half minute, but for one bad moment. What the player's own machine takes does not count.
- Who is behind runs frames faster than real time, without drawing each. When a player falls far behind, or is gone, the relay's clock stands still, and the others see for whom. They can go on without him, when more than half of them want it. While the map loads
  nobody can vote: then the game begins without whoever has been gone for 20 seconds.
- A machine that has only stumbled catches up by itself. One that stays behind for seconds is too slow for the game: then the clock goes as slow as that machine can, so that the game runs evenly for all, as in the original.
- Coming back, joining late and watching are the same thing: ask for the stream from the first frame that is missing, run it as fast as it goes, and be there. Who only watches gets the stream later, as the room says.
- The relay does not know the game. An order is some bytes with a slot. It checks only who sends, how much and how often, and compares the checksums that the players send as numbers.

## Every packet can be lost

What a player says is one stream of bytes, what the relay says to him another, and the frames of the game are a third (`src/net/protocol.ts`). A packet carries pieces of them, each with its place, and says how far the other side's
streams have come. Each side repeats what the other has not confirmed, so a packet that comes twice or never, a new connection, and another kind of transport make no difference. A frame without orders is one byte. The first block of the
stream of a game is the room as it was at the start: whoever has the stream needs nothing else.

The packets go over three WebSockets side by side (`src/net/abreast.ts`). Over a single one a lost packet holds up all that come behind it until it has come again, and with 1 of 100 lost the game would stand still or every order come
later by the way there and back. With three, each packet goes over the next one and carries again what the two before it brought. So the loss holds up one of them, and the others have it already. That is nearly as good as packets that may
be lost (WebRTC, WebTransport) and needs nothing but a web server. `node tools/loss.ts` measures the ways against each other, on lines that the kernel of a Linux machine makes bad.
Through a public HTTPS proxy, eight players, 70 ms there and back, 1 of 100 packets lost: from an order to its frame 109 ms in the middle and 143 in 99 of 100 cases, over a single WebSocket 137 and 339; the stream stands still for more than
100 ms once in 24 minutes, over a single one 60 times. With 5 of 100 lost: 150 and 223 ms, over a single one 363 and 644. A player sends 2.6 KB a second for it, with the heads of all layers, over a single one 1.4; most of it are the
confirmations of TCP.

## The room

- MULTIPLAYER, NETWORK in the main menu makes a room. Its link is the address of the page with a code behind it, and whoever opens it stands in the room at once. The window is the original's for a local network
  (`src/engine/langameoptionsmenu.ts`), and `src/engine/room.ts` stands where the original has LANAPI. The relay keeps what each player has chosen, and each page makes the same `GameInfo` of it. When the host goes another player is the host.
- **What has to be the same** is said by each page and compared with the host's: the program (its commit) and the files with the rules (the checksums of the original). Whoever has something else is named with `version` or `files`, and the game does not start.
- **A map of the host's own** goes to those who lack it (`src/browser/page/ownmap.ts`): what lies in its folder, as one archive, and never anything of the game's own files. The relay forgets it when the game starts.
- **Who a player is** says a token of 16 random bytes that the browser keeps for each room (`src/browser/page/room.ts`). With it he comes back to his place, also into the running game. Two tabs are two players.
- **Watching:** who opens the link of a running game, or finds no open slot, watches with the original's bar for observers. The army "Observer" watches from a slot, as in the original.
- **In the game** Enter opens the chat, and shift and P asks for a pause: the clock stands still when all have asked. When somebody is missing for longer than a moment the original's window says who, since how many seconds, and has the button to go on without
  him. After the score screen the same room is open again.
- When the states differ the page says "Out of sync" and has the button for a fault file. The file has all orders of the game, so `tools/fault.ts` plays it again, and says at which object this machine has gone another way.

## In the engine

`src/net/line.ts` is all that the engine sees. `TheNetwork` (`src/engine/network.ts`) stands where the original has it: between the client's messages and `TheCommandList`. In a network game the player's orders go to the
line and not into the logic, and `GameEngine.update` runs a frame of the logic when the line has it. A game over the relay is `GAME_LAN`, so that all of the original's questions for a game against others are answered as there.

- **Orders** are not trusted. `src/engine/networkorders.ts` says which kinds of orders a player can give and with which arguments. Anything else is dropped by everybody alike, and so is an order that the game would not have let him give
  (`isOrderHarmless`). Sciences, upgrades, things and special powers go by their names: their numbers count on from game to game, so two machines may have different ones.
- **The pace** is in `FramePacer.takeNetworkFrames` and `GameEngine.updateLogic`: the line says how many frames are due, the pictures between two frames show the way from one to the other, and somebody who comes back runs frames for a tenth of a
  second between two pictures, without their sounds. While the clock of the game stands still the windows go on. When the page is hidden or covered no pictures are wanted, and then `worker.ts` runs the frames by a clock of its own.
- **The recording** is the one of a skirmish, and shows the same game when it is played.

## The same everywhere

All players have to come to the same state, whatever browser and processor they have. The mathematics of the logic are our own (`src/engine/gamemath.ts`). Each player's screen, options, sound and speed must not reach the logic:
the original separates them for the most part. `isNetworkGame()` stands where it does not: how long a camera, a film, a sound or a speech takes, how much detail a machine can show, and whether its sound is on. The random numbers of the logic are put back
before each frame, whatever the client has drawn meanwhile. `node judge/netplay.ts <folder of the game> <map>` proves it: people who are invented give orders for all slots, sensible ones, spoilt ones and nonsense, and the stream is played by an engine for
each player, one that watches, one that has played another game before, one with somebody at the windows and one with the least detail and no sound. The whole state of all of them has to be the same. With `--over 150/5/20` it goes over the real relay in
invented time, 150 ms there and back, 5 of 100 packets lost, the line broken off for 20 seconds. `node tools/same.ts <folder of the game>` proves the rest: it invents games of eight people, plays them in Node, Chromium, Firefox and WebKit, and compares the
whole state; with the sums of another machine also across processors.
Before a game starts the room compares the program, the rules' files and the map.
A checksum goes to the relay every 100 frames. When two differ, each page keeps what is needed to find the place.

## Tried in invented time

`node judge/net.ts --minutes 60 --write` plays hours with the real relay and the real clients, but with invented time, invented lines and nothing of the game. Each player's frames have to be the same byte for byte. A lost packet comes a round
trip and a tenth of a second later. Orders are given 90 times a minute, some of them 4 KB long, and pictures are drawn 60 times a second. Stood still means: no frame for more than two and a half.
`--random 1000` plays short games in which anything happens at any time: lines break off, pages are loaded again, players pause, leave and are left behind. `--attack 1000` sends nonsense to the relay while others play.

<!-- judge/net.ts writes from here -->

| Lines | Order to frame, ms: middle, 95 of 100 | Stood still in an hour: times, longest ms | Waited, s | KB a second for a player: up, down | The same |
|---|---|---|---|---|---|
| 2 players, 50 ms, 0 % lost | 100, 100 | 0, 0 | 0.0 | 1.1, 3.3 | yes |
| 2 players, 50 ms, 1 % lost | 117, 133 | 1, 167 | 0.0 | 1.1, 3.3 | yes |
| 2 players, 50 ms, 5 % lost | 150, 183 | 39, 167 | 0.0 | 1.1, 3.3 | yes |
| 2 players, 50 ms, 20 % lost | 300, 517 | 169, 3817 | 0.3 | 1.2, 3.4 | yes |
| 2 players, 150 ms, 0 % lost | 200, 200 | 0, 0 | 0.0 | 1.2, 3.4 | yes |
| 2 players, 150 ms, 1 % lost | 217, 250 | 4, 250 | 0.0 | 1.2, 3.3 | yes |
| 2 players, 150 ms, 5 % lost | 267, 350 | 101, 533 | 0.0 | 1.3, 3.4 | yes |
| 2 players, 150 ms, 20 % lost | 517, 733 | 413, 3300 | 3.5 | 1.2, 3.4 | yes |
| 2 players, 300 ms, 0 % lost | 333, 350 | 0, 0 | 0.0 | 1.2, 3.3 | yes |
| 2 players, 300 ms, 1 % lost | 367, 400 | 10, 400 | 0.0 | 1.3, 3.4 | yes |
| 2 players, 300 ms, 5 % lost | 450, 650 | 188, 867 | 0.0 | 1.2, 3.4 | yes |
| 2 players, 300 ms, 20 % lost | 817, 1561 | 790, 4933 | 34.7 | 1.2, 3.3 | yes |
| 2 players, 50 ms, very uneven (100 ms) | 183, 233 | 1, 150 | 0.0 | 1.2, 3.5 | yes |
| 8 players from 30 to 300 ms, 2 watch, 1 % lost | 167, 217 | 2, 400 | 0.0 | 0.8, 6.1 | yes |
| 3 players, the line of one breaks off for 20 s | 100, 100 | 0, 0 | 17.3 | 1.1, 4.0 | yes |
| - this one himself | 100, 100 | 0, 0 | 0.5 | 1.1, 4.0 | yes |
| 3 players, the line of one breaks off for 20 s, the others go on without him | 100, 100 | 0, 0 | 4.1 | 1.1, 4.0 | yes |
| - this one himself | 83, 100 | 1, 20567 | 0.0 | 1.1, 4.0 | yes |
| 2 players, one loads his page again after 3 minutes | 100, 100 | 0, 0 | 26.6 | 1.1, 3.3 | yes |
| - this one himself | 83, 100 | 0, 0 | 10.2 | 1.1, 3.3 | yes |
| 3 players, one machine at half speed | 100, 133 | 0, 0 | 0.0 | 0.9, 2.3 | yes |
| - this one himself | 528, 660 | 507, 528 | 0.0 | 0.9, 2.3 | yes |
| 3 players, one machine at nine tenths | 83, 100 | 0, 0 | 0.0 | 0.9, 3.2 | yes |
| - this one himself | 296, 444 | 2345, 296 | 0.0 | 0.9, 3.2 | yes |
| 2 players, one watches a minute behind and comes after 2 minutes | 100, 100 | 0, 0 | 0.0 | 0.8, 3.2 | yes |
| - this one himself |  | 0, 0 | 0.0 | 0.8, 3.2 | yes |

<!-- judge/net.ts to here -->

## Tried by robots

`node tools/netrobot.ts <folder of the game> --write` plays the real engine against itself in real time, over a real relay and lines that lose and delay packets, and compares the whole state every 30 frames.

<!-- tools/netrobot.ts writes from here -->

<!-- to here -->
