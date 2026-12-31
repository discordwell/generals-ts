# Playing against each other

This is ours and not translated. The original's network (`GameNetwork`) sends the orders of all players to all others, each some frames ahead, and nobody runs a frame before the orders of everybody have come: all
wait for the slowest. Here a relay stands in the middle.

## The relay sets the pace

- The relay has a clock with 30 frames a second. An order that reaches it goes into the frame that is open at that moment. When the frame closes, its orders go to everybody, in the order in which they came.
  This stream of frames is the game: whoever has it can play it from the first frame to the last.
- A player never waits for another one. The delay of his orders is his own way to the relay and back, half a frame, and a cushion against uneven lines. The cushion is what the line has needed in the last
  half minute, but for one bad moment. What the player's own machine takes does not count.
- Who is behind runs frames faster than real time, without drawing each. When a player falls far behind, or is gone, the relay's clock stands still, and the others see for whom. They can go on without him.
- Coming back, joining late and watching are the same thing: ask for the stream from the first frame that is missing, run it as fast as it goes, and be there. Who only watches gets the stream later, as the room says.
- The relay does not know the game. An order is some bytes with a slot. It checks only who sends, how much and how often, and compares the checksums that the players send as numbers.

## Every packet can be lost

Orders are numbered by their sender, frames by the relay. Each side repeats what the other has not confirmed, so a packet that comes twice or never, a new connection, and another kind of transport make no difference.

The packets go over three WebSockets side by side (`src/net/abreast.ts`). Over a single one a lost packet holds up all that come behind it until it has come again, and with 1 of 100 lost the game would stand still or every order come
later by the way there and back. With three, each packet goes over the next one and carries again what the two before it brought. So the loss holds up one of them, and the others have it already. That is nearly as good as packets that may
be lost (WebRTC, WebTransport) and needs nothing but a web server. `node tools/loss.ts` measures the ways against each other, on lines that the kernel of a Linux machine makes bad.

## In the engine

`src/net/line.ts` is all that the engine sees. `TheNetwork` (`src/engine/network.ts`) stands where the original has it: between the client's messages and `TheCommandList`. In a network game the player's orders go to the
line and not into the logic, and `GameEngine.update` runs a frame of the logic when the line has it. A game over the relay is `GAME_LAN`, so that all of the original's questions for a game against others are answered as there.

## The same everywhere

All players have to come to the same state, whatever browser and processor they have. The mathematics of the logic are our own (`src/engine/gamemath.ts`). Each player's screen, options, sound and speed must not reach the logic:
the original separates them, and `judge` proves it by playing one stream for each player of the game and comparing the states. `node tools/same.ts <folder of the game>` proves the rest: it invents games of eight people, plays them in Node, Chromium, Firefox and WebKit, and compares the whole state; with the sums of another machine also across processors.
Before a game starts the room compares the program, the rules' files and the map.
A checksum goes to the relay every 100 frames. When two differ, each page keeps what is needed to find the place.

## Tried by robots

`node tools/netrobot.ts <folder of the game> --write` plays the real engine against itself in real time, over a real relay and lines that lose and delay packets, and compares the whole state every 30 frames.

<!-- tools/netrobot.ts writes from here -->

<!-- to here -->
