# Playing against each other

This is ours and not translated. The original's network (`GameNetwork`) sends the orders of all players to all others, each some frames ahead, and nobody runs a frame before the orders of everybody have come: all
wait for the slowest. Here a relay stands in the middle.

**Who runs the game:** among two to eight players every computer does, and all come to the same; with more than eight it is one computer, and the room says which ("Runs on Fred's computer", "Runs on the server"). **When he goes** whose computer it is another one goes on with it where there is one ([hosted.md](hosted.md#two-machines)), and when somebody of two to eight goes the others just play on.

## The relay sets the pace

- The relay has a clock with 30 frames a second. An order that reaches it goes into the frame that is open at that moment. When the frame closes, its orders go to everybody, in the order in which they came. A frame with an order in it is closed at once, but only
  one before its time, so the clock keeps its pace.
  This stream of frames is the game: whoever has it can play it from the first frame to the last.
- A player never waits for another one. The delay of his orders is his own way to the relay and back, and hardly more. A cushion against uneven lines holds up the pictures, and an order only where a line needs more than a frame and a
  half of it. It is what the line has needed in the last half minute, but for one bad moment. What the player's own machine takes does not count.
- Who is behind runs frames faster than real time, without drawing each. When a player falls far behind, or is gone, the relay's clock stands still, and the others see for whom.
- How long they wait for him, each time and in the whole game, and what happens then, the host says before the start and all see: from five players on 2 seconds and half a minute. Then the clock goes on, and when he has been gone for five or six seconds a computer leads his army until he is back: nobody stands still for another's trouble.
  The clock goes on 0.3 seconds sooner than the room says, since it takes that long until everybody sees it.
  Two to four players wait 30 seconds and 3 minutes, since between few people that is fairer than a computer. In a tournament it is 60 seconds and 5 minutes, and then he has lost. Two more ways: his allies get what he has, or his army stands still until he is back. Nobody's time runs while no other player is there.
- Where one machine plays the match for all ([hosted.md](hosted.md#who-is-slow-and-who-is-gone)) the same rules hold, and `rust/host/src/gone.txt` has cases for both. With more than eight the clock goes on there meanwhile.
- When his time is up the clock goes on without him, but that alone does not take his army away. Whoever is only behind keeps it, and gives his orders a little late, until he is 15 seconds behind; mostly he has caught up before. And whoever has lost it to a computer but then stays less than five seconds behind for ten seconds has it back: he plays as well as his machine can. Not where he would lose: there only keeping up helps him. Whoever is gone has it for five seconds more at most. After a start
  of the relay's program all were gone at once, so everybody has a minute to come back, which costs him nothing.
- At the start all machines have much to do at once. Nobody who is here loses his army or the game before he has played its first ten seconds himself, or is a minute behind, and then not before he was once with the others, or is half a minute behind.
- **A slow machine slows nobody.** One second of the game takes one second for everybody, however few they are. Whoever's machine does not keep up sees fewer pictures first, and is then as late as he is: he keeps his army, and his orders count a little later. When he is 15 seconds behind a computer
  leads it until he keeps up again, or it stands still while his time runs, if in this room he loses who is gone for too long. Only he himself reads that his computer is too slow. There is one exception (`Game.speedFor` in `src/net/game.ts`): when more than half of those who are there cannot keep up it is the game
  that is too much, and computers would play it among themselves. Then the clock goes as the machine in the middle can, and so it does for the last person in a room.
- **A line may be good in one direction alone,** as when somebody in the house sends a film. All of the match comes to him and goes on smoothly, and no order of his counts. After some three seconds his page says "Reconnecting", and it takes him for somebody who is behind: after 15 seconds a computer has his army, until what he says gets there again.
- The others can go on sooner when more than half of them want it, after half of the time for once or a third of that for the whole game: so a line that stumbles is no reason. They cannot make anybody lose before his time is up: until then his army
  stands still, and his time runs only as long as he is gone or behind.
- What happens to a player stands in the stream (`FrameChange` in `src/net/line.ts`), so it happens in one frame for all, and for recordings and whoever comes later too. When he has caught up it says that he is back. Whoever has lost sees the rest when he comes back.
  Between `computer` or `stands` and `back` no engine follows his orders, whatever comes from him: only that he gives up counts. `stands` gives his army no order, so it ends what it was doing.
- **From five players on the time is that of the standstill, whoever it is for:** who falls out straight behind another one has only what is left of it. So nobody stands for more than two seconds, whatever comes together. It is whole again when the clock has run for as long as it stood.
- While the map loads the game begins without whoever is gone for as long, but 20 seconds at least, and without whoever has not loaded it when another one has waited for as long as in the whole game, but two minutes at least. More than half of the others can begin sooner, after a minute.
- **With the engine in Rust one slow machine costs nobody any time.** A game by the rules Optimized has 60 steps a second, two in each frame of the relay. Whoever's machine needs too much of a frame for them says so (`bears`), before it falls behind, and the relay writes `steps30` into the stream: from that frame on the
  game has 30 steps for everybody, which costs half, and all lasts as long and is as fast as before ([rust.md](rust.md)). Orders count after the same time. When that machine has run easily for half a minute, or its player is gone, it is `steps60` again, but never within twenty seconds: each change costs every machine something. A machine for which 30 are too many falls behind.
- A machine that has only stumbled catches up by itself within a second. One that is too slow for the game gives up its pictures first, down to 20 a second ([large-battles.md](large-battles.md), "When it is too much for the machine"), and keeps those also while it is some seconds behind. From 15 seconds on, when a computer leads its army (below), and for whoever comes back after a while, there is one picture a second, and all else is for the way there.
- Coming back, joining late and watching are the same thing: ask for the stream from the first frame that is missing, run it as fast as it goes, and be there. Whoever is more than three seconds behind sees one picture a second and hears nothing, so that all of the time goes to the frames that are missing. What is left is the logic itself:
  in the engine in TypeScript the first 15 minutes of a game with seven hard computer players, 1,100 things at the end, take about three minutes on one of our busy workers. Who only watches gets the stream later, as the room says.
- **The relay's program may end in the middle of a game**, by a crash or with its machine. Everybody is back in the same game at the same frame as soon as it has started again: see "A relay that ends".
- The relay does not know the game. An order is some bytes with a slot. It checks only who sends, how much and how often, and compares the checksums that the players send as numbers.
  With the engine in TypeScript that is the original's checksum with everybody's money and power beside it, which the original leaves out. Recordings keep the original's.

## Every packet can be lost

What a player says is one stream of bytes, what the relay says to him another, and the frames of the game are a third (`src/net/protocol.ts`). A packet carries pieces of them, each with its place, and says how far the other side's
streams have come. Each side repeats what the other has not confirmed, so a packet that comes twice or never, a new connection, and another kind of transport make no difference. A frame without orders is one byte, and one with orders is packed (below). The first block of the
stream of a game is the room as it was at the start: whoever has the stream needs nothing else.

The packets go over three WebSockets side by side (`src/net/abreast.ts`). Over a single one a lost packet holds up all that come behind it until it has come again, and with 1 of 100 lost the game would stand still or every order come
later by the way there and back. With three, each packet goes over the next one, so the loss holds up one of them. When a player's side sees a packet come behind a later one it says that its line loses packets: what is missing goes again at
once, and for the next minute each frame has a packet of its own, which carries again what the one before it brought, or the two before it when many are lost. So the others have it already. Where few play that costs nothing, and each packet carries the one before it from
the beginning. A player's own orders always go twice. That is nearly as good as packets that may be lost (WebRTC, WebTransport) and needs nothing but a web server. `node tools/loss.ts` measures the ways against each other, on lines that the
kernel of a Linux machine makes bad.
Through a public HTTPS proxy, eight players, 70 ms there and back, 1 of 100 packets lost, when each packet still carried the two before it: from an order to its frame 109 ms in the middle and 143 in 99 of 100 cases, over a single WebSocket
137 and 339; the stream stands still for more than 100 ms once in 24 minutes, over a single one 60 times. With 5 of 100 lost: 150 and 223 ms, over a single one 363 and 644.

## A relay that ends

The relay keeps each room in a file (`src/net/shelf.ts`, `tools/relay/shelf.ts`): the stream of the last game's frames, and the room, which is who is there and the token that gives him his place, what has been agreed on, how long each has been waited for, and who is paused or let go. No address is in it. Each frame is
written down before anybody gets it, which costs 6 microseconds, so no player ever has a frame that the file lacks. An hour of eight players is some 2 MB. What somebody does in a match that is written down too, such as muting or asking for a pause, counts four times a second at most. The file is deleted with the end of the room. Between two games it stands again too, for an hour.

- **When the program starts again** it reads the files, and the rooms stand as they were, with the clock still until all are there or their time is up. The pages say "Reconnecting" and try again at least every three seconds.
- **The letters begin anew, and the game does not.** The relay knows nothing any more of the two streams of letters, tells each page so (`anew`), and hears from it how much it has of the game's stream, with a sum of all of it. When that is right the next frame is all that comes (`stands`).
  What the page has said and nobody has confirmed it says again. Orders go again only when they are in no frame, so none is lost and none counts twice.
- **Packing begins anew too,** with a block of two zeros in the stream, which no packed frame looks like (none ends with a zero): else the relay would have to read each game from its first frame.
- **A file that ends in the middle** of a frame, or has a spoilt one, counts up to there. After a power cut that may be some seconds less than the players have, and then the first who comes gives back what is missing (`rest`). The relay takes it only when all of it is frames, and only as far as another player has the same: each says so with the sum that he brings. Behind that a frame counts as long as there is nothing
  in it but orders of whoever gives it. The others have five seconds to come. When none of them does nobody can know better, and all of it counts. Without such a cut nobody can have more than the file, and what he says he has is not taken. A second relay that goes on with the rooms of the first one (docs/relay.md) does the same. Whoever has something else than the others have gone on with gets the game from its beginning.
- **Who comes back has a minute for it,** however short the others wait else: it was nobody's fault, and who has to open his page again needs some forty seconds for that and the map.
- **A fault of the relay itself** in one room is like a crash for that room alone: it stands again from its file at once, and ends only when it meets the fault again within a minute. Other rooms do not notice.
- **When the disk is full** the game goes on, and its file is given up until there is room again.

`node judge/net.ts --random 1000 --crashes` lets the relay end at any moment of short games, also with files that have lost their end.

## The state of another machine

To play the whole game again takes minutes at the end of a long one. An engine that can give all of its state as bytes, and go on exactly from that of another machine, needs seconds (`States` in `src/net/line.ts`). The engine in Rust can (`World::put_state`, [rust.md](rust.md)); the one in TypeScript cannot, since a saved game of the
original does not hold everything. Each page says in `hello` whether its engine can, and the relay asks nobody else (`src/net/handover.ts`).

- **Who needs it:** whoever has more than a minute of the game before him, because he comes late, has loaded his page again or watches from now on; and whoever has parted from the others, when the sums of more than half are the same. He alone hears that he was out of step, and is back within seconds. Of two alone nobody can
  say who is right, so nothing is changed: a state from there could be one that its player has improved.
- **Who is asked:** somebody who only watches, if he sees the game as it is, or else the player with the quickest line and machine. Not he who needs it, is behind or has given a wrong one before. After six seconds without a word, or when less than 16 KB a second come, it is another one's turn. Nobody waits for whoever runs the frames since his state, for ten seconds at most.
- **At which frame:** the question is a block in the stream of the frames, so everybody meets it at the same place. It has two bytes: the place of whoever is asked plus one, and a zero. Behind the next frame all say the sum of their state, and he gives his. While the clock stands still one frame is closed for it.
  From that block on the frames are packed anew. So whoever has the state needs nothing of the stream before it, and the frames that have come since follow at once.
- **Beside the game:** the bytes have a stream of their own (`src/net/freight.ts`), which the relay passes on while it still comes in. When also the quickest packet of a round trip comes 25 ms later than the quickest of the last half minute something waits in front of the line, where orders would wait too, and it sends less until that is gone. So it takes what the
  line has left over. A state of 2 MB over a line of 2 Mbit upwards is there after some nine seconds, and the orders of whoever gives it take 20 ms longer meanwhile, 80 in 5 of 100 cases.
- **Checked:** whoever has taken it says its sum. If that is not what more than half of the others have said for this frame he throws it away, gets the game from its beginning and the next state from another one. When a state is taken back while somebody is just going on from it, he says anew what he has of the stream (`anew`), as after a crash, and goes on from there.
- **Who watches later** gets one that is no newer than what he may see.
- **Who says nothing is out of step too.** Sums are all that holds such a match together. So whoever plays on for five seconds without one (`Member.isSilent`), or says 0, which stands for none, is treated like somebody whose sum is wrong: he hears the sum of the others, and if his engine has no answer to that he gets the state. It counts for going over to one machine. While his computer sleeps or his line is gone he runs no frames, and owes none.
- **Nobody is believed more than the others.** Whose engine cannot take a state and says no sums for twenty seconds of the game is left out, and the others are compared without him. What is right those say who play, as long as any do. Another player is asked for a state three times at once because of the same one and then once a minute, since each costs him some of his line, and what he says of a second one that it was not right counts only with two more who say it.
- **For a program that joins in:** pack the state as small as it goes before you give it. What belongs to one player's screen is not in it. 32 MB at most.

`node judge/net.ts --parts 1000` plays with engines that have a stand-in for a state: a bit of one of them is changed again and again, pages are loaded anew, lines are bad and narrow, and at the end all have the same.

## Going over to one machine

What heals once may not heal for ever: a computer whose memory turns bits does it again. So the second time that somebody is out of step in a match, or that his engine has ended with a fault that nobody else has, or when he has not come right after ten seconds, or when the computer of somebody stays behind for eight seconds though all have 30 steps a second for his sake (`GOES_OVER`), the match goes over to one machine while it runs, if there is one ([hosted.md](hosted.md)). Nobody leaves it and nobody presses anything. It is switched off until `ONE_RUNS` in `src/net/runs.ts` is on.

1. **The machine plays along.** The relay gives it a state of a page that it has kept (`src/net/saves.ts`), and every frame since then (`src/net/goesover.ts`). Such a state comes from the page of one player, and a word says only the sum of a share of it. So it is the newest one behind which most of the players have been together for 140 frames, in which the words have gone through all of it, and the machine has to have the same words as they: else an older one, and without any it plays the match from its first frame. It works them out faster than the clock (`rust/host/src/along.rs`) and says its words like a page. Until it is as far as the clock, and has said the same as the players, all go on as before. One that says something else than they do never leads, and neither does one that does not get there in two minutes.
2. **Each page gets a ticket** and opens its line to the machine, while the match still goes on as before. The machine keeps what comes over these lines.
3. **The relay closes the last frame of its own** when all lines are there, or after two seconds, with whatever orders have come so far. The machine leads from that frame on, and answers at once. Until then it says nothing, and a page gives its line four seconds more than usual for the first word: for somebody 300 ms away the line alone takes a second and a half to open. When the first of its letters are here everything goes on where it stands, without the map being loaded (`GuestMatch.isUnderWay`): each unit is the twin of the one that the letters name there, and keeps its number, so what is chosen and the groups of the player stay. Who was out of step has the right game by that alone.
   Whoever watches later than the match first sees the rest of what the pages have worked out, and comes to the machine behind it.
4. **An order that was on its way** comes to the relay and not into any of its frames. It hands these on to the machine, for five seconds. So none is lost, and none counts twice.
5. **What somebody has seen before** and does not see now he keeps in mind as it stands at that moment, since no page says to others how it was when he saw it last (`PartitionManager::beginsToRemember`).

**In a room that stands in the public list a match never goes over to the computer of a player,** only to a server: anybody can bring it about by saying twice that his game is another one, and from then on one computer alone decides. There it goes on as it is, and who is out of step for good is told so and watches. In a room that one enters by its link, among friends, it goes over, and all read in that moment whose computer it is.

On the computer of a player it goes on only with somebody who was not out of step himself. Where two differ and nobody can know who is right that is the host. What somebody says who only watches moves nothing.

How much of his time somebody has used up by being gone goes with it, and the machine has the same rules for it (`rust/host/src/gone.rs`).

It stays as it was by the rules Original, with a mod or a map of a pack, where a page among those who play has not the engine in Rust, and where no machine is free. After the match the room is one like any other, and each page works the next one out.

A map of the host's own goes to the relay as soon as it is chosen, so that the machine can have it.

`node tools/hostedroom.ts FOLDER --over` does it with two real pages, and says for how long each had nothing new to show. `ONE_RUNS=1 node tools/evening.ts FOLDER --plant over --engine rust` does it in a whole evening, with the page or the download of a player as the machine. How long the pictures stood still in such an evening of four, each over a line of his own, one evening each, in seconds:

| There and back | 0 ms | 50 ms | 150 ms, 2 of 100 packets lost | 300 ms, 1 of 100 lost |
|---|---|---|---|---|
| Lines opened behind the last frame, as it was first | 0.7 | 1.2 | 2.7 | 3.1 |
| Lines opened before it | 0.7 | 0.9 | 0.9 | 1.1 |

Eight pages over the same lines stood for 0.6 to 1.1 s. In a war of two people and six hard computers (`tools/hostedroom.ts --over --computers 6`, no way to the relay) it was 0.8 and 0.9 s in the seventh minute and 1.5 and 1.1 in the fifteenth, with some 670 things on the map each time and a state of 0.8 MB; the machine had come as far as the players seven seconds after the second time that somebody was out of step.

## Going back

When something has gone wrong with a game all the same, the host lets it go on from the last full minute: a fault that ends every engine at the same frame, an army that a computer has wasted, or an evening on which everything has fallen down at once. It may still be running or have come to its end. `src/net/saves.ts` has what is needed.

A fault that ends the engines of most in the same moment lets the game go back by itself, and farther the next time. When there is nothing left to go back to, and it stops once more from its beginning, it is the map or the pack: the match ends, all are in the room again, one line names the map, and nobody can begin with it there any more (`stops`).

- **Each minute the relay marks the place in the stream** and who was out of the game then, and the last ten stay, beside the beginning. Where engines can give their state it asks for one in the same frame, as above, and the last five stay, in files beside that of the room. Who gives it changes from minute to minute: who only watches first,
  the one whose room it is last, since he may film the game too.
- **A state can be lost on its way:** the relay ends, or the page that gives it, or it comes too slowly. Ten seconds after the full minute another page is asked then, and the moment of that state is a mark too. Without one everybody would play the whole game again, which took eight pages more than a minute after eighteen.
- **Where the button leads to** stands in the room (`Room.back`): the last mark that is 20 seconds old, or the one before it when only that one has its state. Pressed again it leads a minute farther back each time, as long as the game has not come beyond the moment at which it went wrong: else it would go wrong there again.
- **It is the next game of the room**, with the stream of the last one up to the mark, the same seed, and everybody at the place that he had, also who has gone since then. Who has come since then watches. Each page loads the map anew and gets the state of then; without states it plays everything again, as fast as it goes.
  The clock begins when everybody has come as far. Who is not there has a minute for it, and who loads his map two; then the others go on without him as in any game.
- **The same states serve when nobody is left who could give one:** when the relay and all pages have ended at once, the first who come back get the one of the last minute, and run what has come since.

`node judge/net.ts --disasters 1000` invents evenings in which the relay, the host's page and the others end again and again, one by one and at once, and the host goes back: at the end everybody is in the same game.

## Another day

A long battle need not end the evening on which it began. The host presses "Save this battle" in the Escape menu, from the second minute on, and has a file (`src/net/battle.ts`). On another day he makes a room, presses More, "Go on with a saved battle", and gives the link to the others.

- **Everybody has his place again** by the name that he had then, and with it his army and its colour. Who has another name today chooses a free place, as in any room. All else is as it was then, and nobody can change it. Everybody in the room reads from which minute it goes on and who is missing.
- **For who does not come a computer plays.** When he comes later he says on the start page "I was playing", and the host lets him in ([above](#what-the-host-can-do-about-somebody)).
- **What is in the file:** how the room was, who sat where, and the last full minute of the match. Where each page works the match out that is its stream of frames up to there and the state of an engine (`Saves`). With an engine that cannot give one all play the match again from its beginning, as fast as it goes. Where a machine plays it is
  what that one gives: how the match began and its state at this moment (`forAnotherDay` in `rust/host/src/log.rs`). A map, a balance set or a pack that the host alone had goes with it. Of people it has the names that they gave themselves, and no address and no word with which somebody comes in.
- **The same version of the program has to open it**, since a state is as the engine has it in memory. Another one says so. Whoever hosts at home keeps the folder that he has unpacked. A relay can hand out an older version (`node tools/relay.ts update COMMIT`).
- **Whoever has the file could read in it what each side has**, with a program of his own. Where each page works the match out that is no more than all have anyway. Where a server plays it the host who has an army in it himself gets the file three minutes later, as the [window of a stream](streaming.md), or as soon as the match is over.

`node --test test/battle.test.ts` does all of it with invented engines, and `node tools/anotherday.ts FOLDER` with real pages on two days: each has the same money, units and buildings then, and twelve seconds after the start everybody plays, in a battle of 25 minutes as in one of two.

## What the host can do about somebody

- **Lock the room:** nobody new comes in, whatever link he has. Whoever has a place comes back to it, but not who was sent away.
- **Send somebody away,** also out of a running game: there his army is led on as if he had been gone for too long. He may come again once. **Keep him out** is for good, by his token and his address, and not by his name. In a house where others of the room sit the address says
  nothing at first. When three have been kept out of there nobody new comes from it, but who has been in the room does. An address that the host has too is never shut.
- **Hide somebody's name,** also in a running game (`hide`): he is called Player and his number for everybody, also when he comes again, and cannot take another one.
- **Another link:** with the old one nobody comes in any more but those who have a place, and their pages learn the new one. The last twenty are remembered for that.
- **What cannot be taken back** can be done by the one whose room it is, and by another host only when that one has been gone for two minutes: else whoever becomes the host for the ten seconds of a broken line could send everybody away. So it is with sending away, also those who watch, hiding a name, the lock, the link, going back, rules that are fixed and the list
  of open rooms. The room stays his who has made it until he leaves it by the button: he is the host again whenever he comes back.
- **Make host** (`host`): the room is then theirs as much as his. Neither can send the other away, and whoever is gone for two minutes has the other one stand in for him.
- **End match** (`end`): the stream ends with the frame that is closed then, and its states stay, so `back` leads into it again. A match that a machine plays gets `over` and `back` from the relay.
- **Let somebody in again who comes from another computer** (`src/net/claims.ts`): with another browser, or a profile in which nothing is left, a page has no token of his. As long as somebody is missing in the match the start page of the room's link has a button "I was playing", also where the
  room is locked or full. There he writes the name that he had. The host reads "Fred wants to come back, with another computer or browser." with "Yes, that is Fred" and "No", and so does whoever stands in for him: so the host himself can come back in this way too. With a yes the seat has the token of the
  new page, as if the old one had been loaded again, and another ticket where a machine plays. Who still has the old token or the old ticket is nobody there. A name alone opens nothing. Whether he comes from the same address as before the host reads too. After two times no nobody is asked about that address any more in this
  match. Who has gone in to watch under the name of somebody who is missing is asked about in the same way, and his page loads the match anew when it is he.
- **His own link** has the token of his seat behind the `#`, which a browser sends to no server. The page takes it out of the address before it does anything else.
- **Each for himself** can stop hearing one of the others, or all. The relay does it, so it holds for that person at whatever place and under whatever name, also when he leaves and comes again.
- **Lines of a chat:** five at once, and then one in two seconds. Those who come from one address have twenty first ones together, so nobody has more of them by leaving and coming again. What is said faster waits, his own lines only, and what is far too much is lost. His orders do not wait for them. What others have to be ready for anew can be changed twice a second.
- **Names and lines** are cleaned by the relay (`src/net/words.ts`), since a page can be changed: nothing that hides, turns the line around or piles up over it, no halves of letters, and in names nothing that stands between them in a recording. A bracket without its
  other half goes too, since a name stands in brackets before a line. No two look the same: `looks` knows the letters of other alphabets that are like ours, and the second one gets a number.
- **What one of the others does** again and again, as asking for a pause or coming to watch, is said ten times a minute at most, and the same line once in twenty seconds.
- **Files:** the host is asked for the map and the balance set that the room has now, and for nothing else.

## Looking on after a defeat

Whoever has lost sees everything at once, and so does everybody who watches his picture. He can see the rest some minutes later than it happens (`late` in `src/net/protocol.ts`): then he is out of the game, and it comes to him as to somebody who watches, from a state of then. Whoever only watches can do the same, but never see it sooner than the host has said.

## Whoever comes late

Guests come ten minutes late. In a match with more than eight slots, and in any where the host has ticked "Latecomers take over a computer's army" (`latecomers`), such a one can have the army of a computer (`take`).

- **Which one:** he is offered the three largest (`armies`), and reads what they are and how many units they have. It is never that of a person, who may come back. Nobody is asked who has seen the match from its beginning, or has played in it.
- **The computer plays on until he is there.** From the moment at which he takes it he is a player whose army others lead, as after a broken line: he gets the state of another machine, runs what has come since, and the frames say that he is back. The engine in Rust gives him the army of a computer that began there in the same way as one of a stand-in
  (`handBack` in `rust/scripts/src/standin.rs`): its scripts stand still, and its teams are his. When he is gone a computer takes the army again.
- **What the computers have** the page of the host says every ten seconds (`counts`), where no machine plays for all. It goes to nobody but those who may take one.
- It needs engines that can give their state, and a room in which nobody loses by being gone.

## A mission together

Two to four people lead one army through a mission of the campaigns, in a room as any other. The relay knows nothing of it but that whoever comes in the middle may sit down in a free slot, since he takes nobody's place. [together.md](together.md)

## Beside a large match

In a match of sixty-four most are out long before its end. Whoever has lost, or only watches, can play another one beside it with the others who are out (`aside`), and keeps his place in the room.

- **The relay makes rooms beside the first one** (`src/net/beside.ts`), each an ordinary room for eight in which everybody computes, with the rules and the money of the first one. Nobody has to know their codes: the page goes there with the token that it has, and only who comes from the first room gets in.
  Who presses the button comes to the one in which the most are waiting. When eight are there, or its match has begun, the next one begins another. Where a machine is there for it ([hosted.md](hosted.md)) a full one grows instead, up to 32, and the machine plays its match for all.
  Whoever is out of such a match finds the next one in the same way.
- **It begins by itself** a minute after two are there, or as soon as all are ready. The page of the one who hosts there chooses the map by how many they are (`fitMap` in `src/engine/room.ts`), and another one when more come.
- **In the first room** he has his place as long as he is there (`isBeside`), and nobody waits for him: a match that begins meanwhile begins without him, and behind it he has his place again. When he comes back in the middle of one he watches it.
- **When the large match is over** all who play beside it are told, and when the next one starts (`starts`, two minutes later if the host says nothing else). Nobody is taken out of a match that runs, but none begins any more. It is over too when all who were in it play beside it: nobody is left to see how the computers go on.
- **When the host goes back** to a moment at which somebody was not out yet he is told that he has his army again (`needs`). Until he comes a computer leads it.
- **The host** sees how many play beside (`beside`) and can have none (`besides`). Whom he sends away is out there too.

## How the frames are packed

`src/net/pack.ts` is the rule, both for writing and for reading. Another program that reads the stream has to do the same to the bit. What a frame holds is a row of bytes, and each bit of them is written with the chance that it has by what came before.
A block of two bytes whose second one is zero is no frame. Behind it all of this begins as if nothing had come before.

- **The number.** `low` = 0 and `high` = 2^32 - 1 at the beginning of a frame. A bit that is 1 with the chance `p` of 4096 divides them at `middle = low + floor((high - low) / 4096) * p`: 1 is the part up to `middle`, 0 the part behind it. As long as
  the highest bytes of both are equal that byte is written, and both move up by 8 bits, `low` with zeros and `high` with ones behind. At the end of the frame the shortest number between the two is written, and zeros at its end are left out, but
  for the first byte. The reader finds zeros behind the end. A frame without entries has no bytes.
- **The chance** is mixed of four guesses. Each goes by something, a number `by`, and by the bits of this byte so far with a 1 in front (`byte`): its place is `h = (by + byte * 0x3C6EF372) * 0x9E3779B1`, then
  `((h ^ h >>> 15) * 0x85EBCA6B) >>> (32 - size)`, all of it in 32 bits, with `size` = 12 + the bits of the number of slots that the room has at the start (at least 8, less 1), among 2^`size` places of its own. A place holds a chance of 65536, at first the half, and how often it was seen, up to 59. The guess is the logarithm of the
  chance's upper 12 bits by a table (`logOf`), or 0 when the place was never seen. The four times their weights, summed (in 64 bits: a weight grows to some millions) and divided by 65536 and rounded down, are between -2047 and 2047 the logarithm of the mixed chance (`chanceOf`).
- **Learning.** After each bit `missed` = 4096 or 0 less the chance; each weight, 26000 at first, gets `(logarithm * missed * 14 + 32768) >> 16` more; each place moves by `floor((65535 or 0 - chance) * floor(65536 / (seen + 1.5)) / 65536)`.
- **An entry** is a byte for the change (0: an order), the slot, for an order its length in one byte or two (7 bits, then 8) and its bytes, then a byte that says whether another entry follows. Each of these has weights of its own, and the bytes of an
  order have others for the first, the second, and all others by how long they have gone on like something before.
- **What the guesses go by:** `order()`, `size()` and `single()`. For a byte of an order: where in what kind of order it stands (the kind is the first two bytes) and how long the order is; the same and the byte before; the kind and the two bytes before; and the byte that
  came the last time behind the same three bytes of the same slot, with how long that has been right.

To try another program with, in a room of eight slots: an order of slot 0 with the bytes 214, 15, 98, 1, 2 is `fffffa18dc349db21a`; the next frame, with the same order of slot 1 and then slot 0 that has left, is `aeba45af`; and the first one once more `f7ab`.

## The room

- MULTIPLAYER, NETWORK in the main menu makes a room. Its link is the address of the page with a code behind it, and whoever opens it stands in the room at once. ONLINE shows those that want to be found. The window is the original's for a local network
  (`src/engine/langameoptionsmenu.ts`), and `src/engine/room.ts` stands where the original has LANAPI. The relay keeps what each player has chosen, and each page makes the same `GameInfo` of it. When the host goes, or is away for ten seconds, another player is the host, until whoever has made the room is back.
- **ONLINE** is the list of the open rooms on the host from which the page came, in the original's window for custom matches (`src/engine/wollobbymenu.ts`): the host's name, the map, the rules, how many places are taken, whether one can only watch, and the
  distance, which the page measures itself. A click shows who is in a room, a double click goes in. A room that is made there is in the list, one of NETWORK is not, and its host can change that with the box "Online" beside the window. Rooms whose host has other files, or rules that this program does not know, are grey.
- **The list** has a line of its own (`src/net/listing.ts`, `looker.ts`): all of it when somebody opens the window, and then what has changed, once a second at most and less often the more people look, the same bytes for all of them. It has what players have chosen
  themselves and the checksums of the host's files, and no address. Of the rooms that one address has made the eight oldest are in it. Rooms of another version of the program are not.
- **What has to be the same** is said by each page and compared with the host's: how it works out the rules of this room (`RULES_NUMBERS` in `src/engine/large.ts`: a number for the rules, and the order within a frame), and the files with the rules (the checksums of the original). A map counts with the `map.ini` beside it, which the original does not compare. Whoever has something else is named in the chat, with what has to be done, and the game does not start before that.
- **A map of the host's own** goes to those who lack it (`src/browser/page/ownmap.ts`): what lies in its folder, as one archive, and never anything of the game's own files. The relay forgets it when the game starts.
- **So does his balance set** ([balance.md](balance.md)): the value `balance` of the game has its sign and its name, and the list goes as a file of the name `balance SIGN`. Who has both the map and the set says so in `has`, and before that nobody can be ready. It is looked at like all that comes from others before it counts (`src/packs/check.ts`).
- **Who a player is** says a token of 16 random bytes that the browser keeps for each room (`src/browser/page/room.ts`). With it he comes back to his place, also into the running game. Two tabs are two players.
- **Watching:** who opens the link of a running game, or finds no open slot, or chooses the army "Observer", watches with the original's bar for observers. All see who does. The host can watch too, and so one person can run the games of others. The host
  says how much later those who watch see the game, or that nobody may. They see all of it at that distance, also the end, and then the next game. While the others play they can speak only to each other.
- **In the game** Enter opens the chat, and shift and P asks for a pause: the clock stands still when all have asked within half a minute, and goes on when all have taken it back, or half a minute after the first one has. When somebody is missing for longer than a moment a line at the upper edge of the picture says who, for how long he is still waited for, what happens then, how many want to go on, and has the Where more than eight play the host alone has a pause, twice in a game and three minutes at most. Everybody, and whoever looks at a stream of it, reads who has paused and how long it still lasts.
  button to go on without him. The original has a window for it in the middle of the picture, and its button to leave the game would lie under the mouse of whoever is fighting. Whoever's own machine is too slow reads that in the corner. There it also says that a computer still has the player's own army, or how long he still has to come back before he has lost; when he has it back a line says so. After the score screen the same room is open again.
- **Recordings** of games against others stay, each under a name that says when it was, who played and who has won, with everybody who was there until the end. Whoever gets the file sees the same game. The score screen says who has won, too, and the host has the [results of his evening](hosted.md#what-stays-of-a-match) as a list and as a file. Whoever [hosts](hosting.md) gets one of each game by himself.
- **What is said is what counts.** Ready stays ready until something changes that concerns this player: the map, a rule, or his own place, army, team or color. Who else comes, goes or chooses takes no mark away: with many in the room nobody would ever be ready. Random sides, colors and places come from a number that the relay draws at the start.
- **Chat** goes to all or to allies. Whoever has lost or only watches talks with the others who look on, and those who still play do not hear him; in the original he cannot write at all.
- When the states differ the page says "Your game went another way than the others'." and has the button for a fault file. The file has all orders of the game, so `tools/fault.ts` plays it again, and says at which object this machine has gone another way.

## A room for more than eight

A room has the eight slots of the original until its host says another number (`slots`, 64 at most: `SLOTS` in `src/net/protocol.ts`), by a map with more starts or by "Players" under "More". Beside them 24 may watch. Up to eight nothing is
another than before.

- **The link stays the ordinary one.** The lists of the engine are as long as they are from its beginning (`src/engine/many.ts`), so a page is made for eight or for 64. The start page asks the relay, `/SIGN/room/CODE`, and hears with the word
  for whether somebody gets in how many can play there and, from a host who has given a name, whose room it is: the page says so before the folder is chosen. When a room grows while people are in it each page begins its engine anew by itself, in some five seconds, and comes back to its seat by its token (`onOtherSize` in `src/engine/room.ts`).
- **Who can play:** the engine in Rust alone has room for so many, and only the rules Optimized. Somebody whose browser cannot run it is named to the host and cannot be ready. Where a machine plays for all ([hosted.md](hosted.md)) his page
  only shows the match, and he can.
- **The list** is the page's own (`src/browser/page/manyroom.ts`) and lies over the eight rows of the game's window. Everybody stays at the place of his number, so nothing moves when somebody comes or goes. The chat and the two buttons are the
  game's.
- **Nobody chooses a color or a place** among 64. Slot 12 has the twelfth start of the map, and the host's page says which color belongs to each start, neighbours as unlike as can be (`colourEach` in `src/engine/manycolours.ts`): the value
  `colors`, a number for each start. Every page and the machine that plays for all read it in the same way (`src/net/dealt.ts`).
- **Teams** there are only when the host wants them, 2, 4, 8 or 16. Nobody chooses one: it goes by the start, as the map says who belongs together when so many play ([maps.md](maps.md)), so whoever wants to play with somebody takes a free
  slot of his team. The value `teams` is a list like that of the colors.
- **When it starts** the host can say, in 5 to 60 minutes, and all see the time run down. It starts nothing. The value `starts` is a moment on the clock of the relay's machine, and each page asks how far its own clock is off.
- **Free slots** are filled with computers by one letter, `fill`, and emptied again.
- **Start without them:** the letter `start` can say that it begins without those who are not ready. They watch this game and have their slots back behind it, so they play the next one. Where the host lets nobody watch they do not see it. Who
  comes in the five seconds before a start watches too, or so many would never begin.
- **When the host makes it larger** whoever had come to play and found no free slot has one of the new ones, in the order in which they came.
- **When the host makes it smaller** whoever sits behind its new end moves to a free slot, or takes that of a computer. Nobody is sent away: where no slot is free the room stays so much larger.

## What it costs

What everybody does is small, and all of it goes to everybody. `node judge/netcost.ts <folder with recordings> --write` counts it: the real relay and the real clients play in invented time, over three WebSockets each, and give the orders
that people have given in recorded games (.rep). All heads are counted, IP, TCP, TLS and WebSocket, 76 to 82 bytes a packet, and the confirmations of TCP, 52 bytes for each packet that has come. 47 people in 16 games that TheSuperHackers
publish for their tests gave 73 orders a minute in the middle, the quickest 200, and an order had 11 bytes in the middle and 170 at most. The table has 200 a minute for everybody, so a common evening costs less.

<!-- judge/netcost.ts writes from here -->

| Players | Orders a minute, each | Up and down for a player, KB a second | The relay up, Mbit a second | and without the player who has it at home | The relay down | From an order to its frame, ms |
|---|---|---|---|---|---|---|
| 2 | 197 | 2.6, 3.5 | 0.06 | 0.03 | 0.04 | 110 |
| 8 | 201 | 2.6, 3.7 | 0.24 | 0.21 | 0.17 | 105 |
| 16 | 200 | 1.7, 2.1 | 0.27 | 0.26 | 0.22 | 117 |
| 32 | 199 | 1.7, 2.3 | 0.60 | 0.58 | 0.44 | 114 |
| 64 | 199 | 1.7, 2.8 | 1.41 | 1.39 | 0.88 | 107 |

<!-- judge/netcost.ts to here -->

What keeps it small, for a host at home of 64, who would send 6.2 Mbit a second if each frame went at once, three times and as it is:

| Without it | Mbit a second | What it costs |
|---|---|---|
| Orders are packed by what came before: 4 bytes for one and not 13 | 2.4 in place of 1.4 | 0.3 percent of a processor's time for each |
| Bytes go again only over lines that lose packets | 2.3 | the first loss of a minute holds up the pictures for the way there and back. A line that loses gets each frame at once and twice, so with 1 of 100 lost on all lines it would be 2.9 |
| In a room of more than eight two frames go in one packet, but one with an order of the reader's own goes at once | 2.0 | the orders of others come 17 ms later in the middle, his own do not |
| After the first time only what has changed in the room is told | 1.5 | nothing |

With three frames in a packet it would be 1.2, and all orders 11 ms later. As people really played, with 73 orders a minute, it is 1.0.

Over real connections, 64 invented players in four programs and the relay on one Linux machine, with 40 ms there and back between them, the kernel counted 2.3 KB a second down for each, within 5 of 100 of what is reckoned, and 63 ms from an order
to its frame, 84 in 99 of 100 cases. The relay had 7 of 100 of one processor to do.

So a home line that carries 5 Mbit a second upwards, which was too thin from 50 players on, is enough for 64, and so is one of 2.1, half of it more than is needed kept for losses and for what else goes over it. One of 1 Mbit carries 35.
The page tells the relay how quickly it came from there itself (its largest file has a megabyte and more), and the most of what those from outside have said is what the host's line carries. When that is too little for a room with all its
open places the host's window says so, and for how many it is enough. Whoever sits in the same house does not count.

Above eight a room is another one in some things: [A room for more than eight](#a-room-for-more-than-eight).

## What it cannot prevent

Each machine works out the whole game, so whoever changes his own page can see the whole map, and nobody notices. The other players' machines check his orders, so he can do nothing that the rules do not allow. Against looking other services need a
program beside the game that watches over the player's machine, which a page cannot have. Against a friend who watches and tells, or a second window, there is the distance at which the host lets others watch.
What prevents it is a room with Anti-maphack, in which a machine of nobody who plays works the game out and sends each player what he can see: [hosted.md](hosted.md).

## In the engine

`src/net/line.ts` is all that the engine sees. `TheNetwork` (`src/engine/network.ts`) stands where the original has it: between the client's messages and `TheCommandList`. In a network game the player's orders go to the
line and not into the logic, and `GameEngine.update` runs a frame of the logic when the line has it. A game over the relay is `GAME_LAN`, so that all of the original's questions for a game against others are answered as there.

- **Orders** are not trusted. `src/engine/networkorders.ts` says which kinds of orders a player can give and with which arguments. Anything else is dropped by everybody alike, and so is an order that the game would not have let him give
  (`isOrderHarmless`). Sciences, upgrades, things and special powers go by their names: their numbers count on from game to game, so two machines may have different ones.
- **The pace** is in `GameEngine.runDue` and `FramePacer.takeNetworkPicture`. The logic runs a frame as soon as the line has brought it, between two pictures, and the next picture shows it (`runDue` of `worker.ts`). The line says which time it
  is (`Line.time`), and the pictures show what moves where it is at that time: on its way between two frames, or as far beyond the last one as it will have gone by then. So a frame may come one frame late, and nobody sees it. Somebody who comes back
  runs frames for a tenth of a second between two pictures, without their sounds. While the clock of the game stands still the windows go on. When the page is hidden or covered no pictures are wanted, and then `worker.ts` runs the frames by a clock of its own.
- **A click is answered at once** (`GameEngine.hearPlayer`), and not when the order is back: the mark on the ground, the voice, the button, what is chosen and the pointer as in the original; a building stands as a picture where it was placed
  until its site is there, and a rally point has its mark, line and sound, or is refused where no way leads (`answerPlacing` and `answerRallyPoint` of `gamelogicdispatch.ts`). Nothing moves before its order counts: it might have to go back.
- **The recording** is the one of a skirmish, and shows the same game when it is played.

## The engine in Rust

Where all who play have [the engine in Rust](rust.md) it has the logic of the game, and everything else is as above: the relay, the line, the windows. Where somebody lacks it all play the one in TypeScript: [two-engines.md](two-engines.md) says who can play with whom, and which recordings and saved games go where.

- Each page starts the map with the engine in TypeScript, and hands the same start over to the one in Rust (`src/rust/line.ts` has what is different from a skirmish). What a machine keeps for its own picture, such as numbers of particles, is left out of it (`src/rust/looks.ts`). From then on only the orders of the frames go over, and nothing that a machine says to itself.
- One frame of the line is two steps of a game with 60 in a second (Optimized), and one of a game with 30. So the line carries as many packets as before, and an order waits 8 ms longer in the middle than with 60.
- **Sums.** Behind each frame one share of the state is summed up, a 120th, and behind every 20th what has come together goes to the relay as one word, with the places and the health of all things and everybody's money as they stand then. So a unit that stands elsewhere is noticed within two thirds of a second, and a bit of anything else
  within four and a half. In a battle with 10,000 units that is 0.4 ms of a frame, where all of the state at once would be 30 to 40.
- **Healing.** When the sums of a frame differ, whoever is not with the most, and both of two, plays the last seconds again from a copy that he makes every ten seconds (`Game::differs` in `rust/line/src/game.rs`; whoever plays alone makes none): a bit that has flipped in a memory does not flip again. Mostly he is back after one to seven frames, before anybody sees it, and
  the others play on. Then he says his sums anew (`States.again` in `src/net/line.ts`). Where nothing else comes out (`stuck`), he gets the state of another machine: of one of the most, or of whoever sits in the first slot when there is no most. What differed is kept with its class, its thing and its field (`Partings`).
- **A page that has lost count.** The rules have a thread of their own, and say with each letter which frame of the line it is. A page that takes it for another one lacks something, and nobody knows what: it says no sum any more (`Together.goesAstray`), and the relay gives it the state of another machine for that. It must not happen, and did once: a letter was laid over one that the page had not read (`Rules::rest` in `rust/engine/src/desk.rs`), and a page played 1,900 frames that nobody could vouch for.
- **In a recording** every hundredth frame has the word of ten seconds before, and of which frame it is: by then whoever had parted is healed, so a word that was wrong for a moment stands in no recording. Whoever plays it compares it with his own of that frame.
- **What is left of it:** the page says to the one who was healed that he was out of step and is back, with a button for the file of a fault. That file holds the whole game and, among what the page has said, what differed. `tools/fault.ts` plays it. Nobody else hears of it, and nothing is sent anywhere.
- **The state** is that of `World::put_state`, with what has been said before it taken out (`rust/line/src/pack.rs`): 2 to 5 MB at the beginning of a game become some hundred KB.
- **A referee** is one more machine that plays along on the machine of the relay, belongs to nobody and is seen by nobody: a native program without a picture (`rust/line/src/referee.rs`). `rust/x run line referee port=8200` beside `node tools/relay.ts --referee=8200`, with the folders of the game in `ZEROHOUR` and
  `GENERALS`, gives one to each game that all play with this engine, four at once if `most=` says nothing else. What it comes to counts like the word of a player, and where there is no most it is right: so of two alone only the one with the fault hears of it, and somebody alone against computers is put right too. When all the players agree against it, it goes, and the game goes
  on as without one. Whoever comes late, and the host who may want to go back in the game, get its state, so no player has to give his. At the end the log says who has won. The clock never waits for it. The relay talks to it over a connection on its own machine for each game (`tools/relay/referee.ts`); `src/net/referee.ts` is what the rooms
  know of it. A player's own map, which the referee does not have, is played without one; the maps of this repository it has with `maps=maps` behind its port.
- **A game is its start and its orders.** `rust/line` keeps both, and plays them again without a picture: `rust/x run line again FILE` says whether all checksums come out again, natively, on so many threads as `THREADS` says. `line hand FILE` gives the whole state as bytes to a second world every second, and both have to go on
  the same. `line differ FILE A B` names the first field that differs in each part of two states. In place of a file the settings of a battle may stand, as in the head of a recording: then computers play it from the beginning.
- `line flip` plays such a battle on two machines or more, and a bit flips in one after the other, anywhere in the state: it has to be noticed and healed, and at the end all have the state of a machine in which nothing flipped.
- `line wild 1-40` plays games of 2 to 8 that follow from a number, by people who press whatever is there: every button that their things have, clicks on anybody and anywhere, and any kind of order with anything in it. Three machines play each: one on one thread, one on four that goes through
  every batch from its end, and one that again and again goes on from the state of the first, now and then as somebody who has only just come. So it finds in a minute what stops a room or parts it, and says which field it was.
- `node tools/netrobot.ts FOLDER --in node,page --rust 1,2 --lines 50/0,50/1 --keep` plays rooms of robots in Node and on whole pages with it, and compares each part of the state in each frame. With `--flip 1:20` a bit of the state of player 1 is another one after 20 seconds.
- `node tools/netrobot.ts FOLDER --rust 1 --room 17` plays a whole room that follows from a number in real time: people and computers, all armies, and lines that break, pages that are loaded again, a computer that sleeps, somebody who cheats or leaves, a relay that ends. Its last line says how it went.
- `node judge/port.ts FOLDER FILE.rep --rust 4` plays a recording of this engine without a page, on four threads, and says whether all checksums came out again. With `--keep` the robots keep the recording of each player.
- **Orders** are looked at in Rust as well, since the other machines are not trusted: `rust/orders/src/harmless.rs` is `isOrderHarmless`.

Rooms in which robots have played with it, in real time, over lines up to 300 ms, 2 % lost and uneven by 40 ms, mostly on machines that were full of other work (2027-01-01). Compared was the whole state in each 30th frame (of the first game with four in Node in each 100th), and the number is that of the player who shares the fewest with the others. Each flipped bit was healed, and but for the moments behind it there was no difference:

| Rules | Who | Minutes of the game | What happened to them | States the same |
|---|---|--:|---|--:|
| Optimized | 3 Chromium, 3 Firefox, WebKit, Node, and one who watches | 40 | lines broken, two pages loaded again, a computer asleep, a pause, a slow machine, two flipped bits | 2,399 |
| Original | 5 in Node, 3 computers, and one who watches | 39 | the same, three bits | 1,211 |
| The first game | 4 in Node, 2 computers, and one who watches | 19 | the same without a slow machine, two bits | 343 |
| The first game | Node, and a whole page each in Chromium, Firefox and WebKit, 2 computers | 7 | a line broken, a page loaded again | 131 |
| Optimized | 9 engines and one who watches, 2 computers, 30 steps a second from the first seconds on | 12 | lines broken, two pages loaded again, asleep, slow machines, three bits | 308 |
| Optimized | 9 engines, with a referee | 4 | a line broken, slow machines, a bit | 296 |
| Optimized | 6 engines and one who watches, 6 computers, all twelve armies, with a referee; ended by its time | 15 | lines broken, two pages loaded again, asleep, slow machines, three bits | 722 |

Of whole pages in an evening (`tools/evening.ts`) the sums of each 20th frame are compared:

| Rules | Who | Minutes of the game | Sums the same | The evening |
|---|---|--:|--:|---|
| Optimized | 5: 3 Chromium, Firefox, WebKit, at `tools/relay.ts` with its referee | 10 and 3 | 1,250 but for those of the flipped bit | passed |
| Optimized | 3: Chromium, Firefox, WebKit | 2 and 1 | 328 | passed |
| Optimized | 8: 4 Chromium, 3 Firefox, WebKit | 5 and 30 | 2,855 | ended by its time, so nobody saw the score |
| Optimized | 12: 7 Chromium, 3 Firefox, 2 WebKit, on three machines | 19 | 1,694 | stopped behind the first match. One page in WebKit stood still for ever after 83 seconds; the cause is not known, and it did not happen again |
| Original | 4: 2 Chromium, Firefox, WebKit | 8 and 2 | 998 | the second match ended by its time, and on a full machine all stood still twice for 15 s |

What is not among them: people, an evening of more than eight whole pages to its end, and Safari itself.

## A computer in somebody's place

`src/engine/takeover.ts`, and in the engine in Rust `rust/computer/src/standin.rs` (how he plays) and `rust/scripts/src/standin.rs` (how he comes and goes). Two orders that no player can send, made of what the relay writes into a frame, say it: `MSG_TAKE_OVER` with the strength, and `MSG_HAND_BACK`. So recordings have them, and whoever comes later sees the same.
Between the two every order of this player is dropped by the logic. It may happen in any frame from the first one on, and again and again.

0. In the engine in Rust he only holds the place for the first 15 seconds: whoever has an order goes on with it, nobody trains, builds or pays. Most who are gone are back by then, and find their money and their army as they have left them.
1. The player becomes a computer player as in a skirmish, `StandInPlayer`, with copies of the scripts and teams of his side. His money, upgrades, sciences, powers, control groups and his default team stay his. What the scripts would give a computer for
   nothing is left out, and so is that it sells everything when it has lost.
2. The list of what his side builds is laid around his command center. Each building that he has takes the nearest place of its kind in the list, at its own spot. What is left over comes to the list as well, also unfinished buildings and the holes of the
   GLA. When a script asks for a building of a kind of which he has more than were asked for so far, it is taken as built. What is destroyed later is built again where it stood, or at home when that was far away. Where nothing can stand the next one in
   the list has its turn. A computer builds nothing where an enemy is near. This one does, inside his base, when his money has grown for half a minute and he has done nothing with it.
3. First of all he needs an income. For at most 90 seconds a building for supplies, and the power that it asks for, stand at the head of the list. With hardly more money than that he makes nobody meanwhile. Who carries supplies belongs to the nearest one.
4. The flags, counters and timers that his scripts name begin at nothing, also when a computer has had this place before. Then the counters that the scripts wind on every so many seconds get the steps of the game so far, as soon as he has or can pay his supplies. So the attacks, buildings and upgrades are those of this minute of the game.
5. The army is in no team, and whoever sits in the tunnels of the GLA comes out. The scripts take from it whom they want, before they train anybody. Whom they do not want he leads himself, each two seconds. Hackers hack. When a building of his own or of an ally is shot at, or an enemy stands in his base, the
   nearest go there, twice as strong as the enemy at that place. Each two minutes (four when easy, one when hard), for the first time after 90 seconds, all go for the nearest building of the enemy in one group, when they are worth as much as his army and twice
   his towers, and 2000 at least. When his money only grows each free factory makes somebody who fights, as long as the enemy's army is worth more than his: the scripts know no team for it then.
6. A map without the areas that such scripts ask for gets them: two squares around each start, and for any other name the whole map.
7. Handing back: the scripts, teams, the list, and what was queued for teams go. All units come back to the default team with the order that they have. Only whoever hunts, which would go on from one enemy to the next for the rest of the game, ends the attack that he is at and then stands. What the factories work at stays, since it is paid.
8. How he plays has a number of its own, `STAND_IN`. A room compares it, since programs that play otherwise come to different games.
9. A saved game has a block of its own for it, `CHUNK_TakeOver`, which stands before the teams and players: loading makes the scripts, teams and areas anew, and then their state is read as usual.

In Rust the scripts and teams of a side stand ready from the first frame for each who can go, and sleep until then: so whoever takes the state of another machine has the same ones. `rust/x run start SETTINGS changes=take:2@900:1,back:2@9000` plays a game natively in which player 2 goes after 900 frames and comes
back after 9000 (1: how hard the computer plays), and `rust/x run line hand`, `flip` and `again` take the same words.

`node judge/takeover.ts <folder of the game>` plays whole games with it, and compares them with those of a computer that was there from the start.

## The same everywhere

All players have to come to the same state, whatever browser and processor they have. The mathematics of the logic are our own (`src/engine/gamemath.ts`). Each player's screen, options, sound and speed must not reach the logic:
the original separates them for the most part. `isNetworkGame()` stands where it does not: how long a camera, a film, a sound or a speech takes, how much detail a machine can show, and whether its sound is on. The random numbers of the logic are put back
before each frame, whatever the client has drawn meanwhile. A game begins with the rules of the files (`src/engine/mapchanges.ts`): what the `map.ini` of an earlier map has written over would hold for all later games of this page,
and another player may not have played that map. `node judge/netplay.ts <folder of the game> <map>` proves it: people who are invented give orders for all slots, sensible ones, spoilt ones and nonsense, and the stream is played by an engine for
each player, one that watches, one that has played another map with other rules before, one with somebody at the windows and one with the least detail and no sound. The whole state of all of them has to be the same. With `--over 150/5/20` it goes over the real relay in
invented time, 150 ms there and back, 5 of 100 packets lost, the line broken off for 20 seconds. `node tools/same.ts <folder of the game>` proves the rest: it invents games of eight people, plays them in Node, Chromium, Firefox and WebKit, and compares the
whole state; with the sums of another machine also across processors. x86 and ARM came to the same games, by both sets of rules. What browsers may do in their own way is not used in the logic: no function of `Math` that is not exact, no
dates, no language of the system, and lists of files are put into one order. In 18,000 frames of such games no number of the state was infinite or none at all (NaN), whose bits are not the same on every processor.
Before a game starts the room compares the numbers of the rules, the rules' files and the map.
A checksum goes to the relay every 100 frames. When two differ, each page keeps what is needed to find the place.

## From the click to the picture

`node tools/netpages.ts <folder of the game> --table --write` lets two real pages meet in a room and play by the mouse, over lines that the kernel makes slow and lossy, and says where the time goes from the button of the mouse to the
picture in which the unit moves. Each part in milliseconds, middle and 95 of 100, 60 pictures a second, without the cost of drawing.

With the engine in Rust (`--rust 1 --rules optimized`) a click is there sooner: an order counts in the first of the two steps that a frame has, and the unit moves in the second. Over 125 ms from the click to the picture, middle and 95 of 100: 133 and 142 ms with its 60 steps a second, 186 and 219 in the same minutes
with the engine in TypeScript, 178 and 212 in Rust by the rules Original. 126 of them are the line. The table is the engine in TypeScript.

The shortest that this design allows: the way there and back; one frame of the logic, since by the original's rules a unit that gets an order in one frame begins to move in the next; half a frame in the middle until that one closes, since
the game has 30 a second; and half a picture until the next one is drawn. That is the way there and back and 33 + 17 + 8 = 58 ms. Some 10 more are lost to the drawing and to
waiting for one's turn in the browser. What moves is drawn where it was 0.6 frames before, so the picture has reached what the logic had some 20 ms later.
Without that it would be sooner, but whatever stops or is pushed would be drawn too far and go back again.

<!-- tools/netpages.ts writes from here -->

| Line | Click until it is on the line | up | until the frame closes | down | until it runs | until the unit moves | until a picture shows it | All | until the picture is where the logic was | Cushion | KB a second up, down |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 25 ms, 0 % lost | 1, 2 | 13, 14 | 0, 0 | 13, 14 | 0, 1 | 51, 67 | 10, 15 | 89, 103 | 105, 119 | 5, 5 | 2.6, 3.0 |
| 25 ms, 1 % lost | 1, 3 | 13, 15 | 0, 0 | 13, 21 | 0, 2 | 53, 68 | 6, 18 | 92, 111 | 123, 132 | 5, 8 | 2.6, 3.0 |
| 125 ms, 0 % lost | 1, 3 | 63, 66 | 0, 0 | 63, 68 | 0, 1 | 50, 66 | 11, 13 | 190, 206 | 206, 222 | 5, 5 | 2.6, 3.1 |
| 125 ms, 1 % lost | 1, 2 | 63, 65 | 0, 0 | 63, 65 | 0, 2 | 50, 68 | 16, 32 | 196, 226 | 212, 244 | 5, 32 | 2.6, 3.1 |
| 230 ms, 0 % lost | 1, 2 | 116, 117 | 0, 0 | 116, 118 | 0, 1 | 49, 64 | 15, 23 | 293, 312 | 320, 331 | 5, 5 | 2.6, 3.0 |
| 230 ms, 1 % lost | 1, 5 | 116, 119 | 0, 0 | 116, 119 | 0, 13 | 49, 78 | 7, 37 | 306, 329 | 327, 361 | 5, 36 | 2.6, 3.0 |

<!-- tools/netpages.ts to here -->

## Tried in invented time

`node judge/net.ts --minutes 60 --write` plays hours with the real relay and the real clients, but with invented time, invented lines and nothing of the game. Each player's frames have to be the same byte for byte. A lost packet comes a round
trip and a tenth of a second later. Orders are given 90 times a minute, some of them 4 KB long, and pictures are drawn 60 times a second. Stood still means: the pictures had nothing new to show for more than two and a half frames.
`--random 1000` plays short games in which anything happens at any time: lines break off, pages are loaded again, players pause, leave and are left behind. `--attack 1000` sends nonsense to the relay while others play.

<!-- judge/net.ts writes from here -->

| Lines | Order to frame, ms: middle, 95 of 100 | Stood still in an hour: times, longest ms | Waited, s | The game went at, % of full speed | KB a second for a player: up, down | The same |
|---|---|---|---|---|---|---|
| 2 players, 50 ms, 0 % lost | 67, 67 | 0, 0 | 0.0 | 100 | 2.6, 4.1 | yes |
| 2 players, 50 ms, 1 % lost | 67, 67 | 0, 0 | 0.0 | 100 | 2.8, 4.6 | yes |
| 2 players, 50 ms, 5 % lost | 67, 83 | 16, 150 | 0.0 | 100 | 3.2, 4.8 | yes |
| 2 players, 50 ms, 20 % lost | 217, 433 | 95, 650 | 0.0 | 100 | 3.2, 4.7 | yes |
| 2 players, 150 ms, 0 % lost | 167, 167 | 0, 0 | 0.0 | 100 | 2.6, 4.2 | yes |
| 2 players, 150 ms, 1 % lost | 167, 167 | 1, 233 | 0.0 | 100 | 3.2, 4.8 | yes |
| 2 players, 150 ms, 5 % lost | 183, 250 | 55, 250 | 0.0 | 100 | 3.2, 4.8 | yes |
| 2 players, 150 ms, 20 % lost | 433, 633 | 274, 3000 | 0.0 | 100 | 3.2, 4.8 | yes |
| 2 players, 300 ms, 0 % lost | 317, 317 | 0, 0 | 0.0 | 100 | 2.6, 4.1 | yes |
| 2 players, 300 ms, 1 % lost | 317, 333 | 2, 367 | 0.0 | 100 | 3.2, 4.8 | yes |
| 2 players, 300 ms, 5 % lost | 367, 600 | 107, 400 | 0.0 | 100 | 3.2, 4.8 | yes |
| 2 players, 300 ms, 20 % lost | 733, 1167 | 519, 4283 | 0.0 | 100 | 3.2, 4.7 | yes |
| 2 players, 50 ms, very uneven (100 ms) | 100, 133 | 0, 0 | 0.0 | 100 | 3.2, 4.7 | yes |
| 8 players from 30 to 300 ms, 2 watch, 1 % lost | 133, 317 | 16, 400 | 0.0 | 100 | 2.7, 7.6 | yes |
| 3 players, the line of one breaks off for 20 s | 67, 67 | 0, 0 | 15.8 | 100 | 2.6, 4.5 | yes |
| - this one himself | 67, 67 | 0, 0 | 0.4 | 100 | 2.6, 4.5 | yes |
| 3 players, the line of one breaks off for 20 s, the others go on without him | 67, 67 | 0, 0 | 14.8 | 100 | 2.6, 4.5 | yes |
| - this one himself | 67, 67 | 1, 20133 | 0.0 | 100 | 2.6, 4.5 | yes |
| 2 players, one loads his page again after 3 minutes | 67, 67 | 0, 0 | 26.6 | 99 | 2.5, 4.0 | yes |
| - this one himself | 67, 67 | 0, 0 | 10.2 | 99 | 2.5, 4.0 | yes |
| 3 players, engines that give their state (2 MB), lines of 5 Mbit, one loads his page again after 50 minutes | 67, 67 | 0, 0 | 7.9 | 100 | 14.8, 5.1 | yes |
| - this one himself | 67, 67 | 0, 0 | 0.8 | 100 | 14.8, 5.1 | yes |
| 3 players, one machine at half speed | 67, 67 | 0, 0 | 0.0 | 100 | 2.3, 4.0 | yes |
| - this one himself | 2178, 2178 | 6779, 528 | 0.0 | 100 | 2.3, 4.0 | yes |
| 2 players, one machine does 12 frames a second for 5 seconds of each 90, and 8 for the first 20 | 67, 67 | 0, 0 | 0.0 | 100 | 2.6, 4.1 | yes |
| - this one himself | 67, 67 | 133, 1000 | 0.0 | 100 | 2.6, 4.1 | yes |
| 8 players, one machine does 12 frames a second for 5 seconds of each 90, and 8 for the first 20 | 67, 83 | 0, 0 | 0.0 | 100 | 2.6, 6.7 | yes |
| - this one himself | 67, 83 | 141, 1000 | 0.0 | 100 | 2.6, 6.7 | yes |
| 3 players, one machine at nine tenths | 67, 67 | 0, 0 | 0.0 | 100 | 2.3, 4.0 | yes |
| - this one himself | 888, 2220 | 12012, 296 | 0.0 | 100 | 2.3, 4.0 | yes |
| 2 players, one watches a minute behind and comes after 2 minutes | 67, 67 | 0, 0 | 0.0 | 100 | 1.8, 3.1 | yes |
| - this one himself |  | 0, 0 | 0.0 | 100 | 1.8, 3.1 | yes |

<!-- judge/net.ts to here -->

How long the others wait depends on how many there are. `node judge/net.ts --crowd 16/10/60` plays an hour with 16 players whose lines break off three times an hour, for 1 to 120 seconds, and with 10 seconds each time and 60 in the whole game:

| Players | Each time, in all, s | The game stands still in an hour, s | A computer takes over from a player in an hour, times |
|---|---|---|---|
| 2 | 30, 180 | 49 | 0.5 |
| 5 | 2, 30 | 16 | 2.2 |
| 8 | 30, 180 | 364 | 1.4 |
| 8 | 2, 30 | 35 | 2.6 |
| 16 | 30, 180 | 685 | 1.1 |
| 16 | 10, 60 | 327 | 1.7 |
| 16 | 5, 30 | 188 | 2.3 |
| 16 | 2, 30 | 67 | 2.4 |
| 32 | 30, 180 | 1156 | 0.8 |
| 32 | 10, 60 | 567 | 1.6 |
| 32 | 5, 30 | 321 | 1.9 |
| 64 | 30, 180 | 1864 | 0.7 |
| 64 | 10, 60 | 959 | 1.4 |
| 64 | 5, 30 | 558 | 1.6 |

The rows with 2 seconds are measured with the computer that comes when somebody has been gone for 2.7 seconds. On worse lines, which break off 12 times an hour for 1 to 20 seconds (`--crowd 8/2/30/12/20`), eight players stand still for a minute and a half in an hour, and
a computer has the army of each 5.4 times, 2.0 times of them for less than five seconds. One that comes only after 5 or 8 seconds makes the short ones fewer, 1.2 and 1.3, and not rare.

## A whole evening

`node tools/evening.ts <folder of the game> --size 8` plays an evening as strangers have it. The download is built and started as a player starts it, its host goes into the room by the key 1 and brings a map of his own, and the link that stands in his window goes to the others. Each of
them has a browser, a process and a network of his own (`tools/netns.ts`), with a line as bad as the plan says, which is measured before he comes. He chooses his folder, presses Join, chooses an army, plays with mouse and keys as `tools/robot.ts` does, gives up by the menu when it is
time, sees the score, and plays the second match in the same room without loading anew. Meanwhile one loses his line for twenty seconds, one loads the page again, one closes his computer, one lets it sleep, one comes late, one has an older copy of the map, and one's computer is half as fast:
`tools/evening/plan.ts`.

It has passed when nobody is thrown out without coming back, no two games part, nobody stands still for more than two seconds whatever the reason, and nobody waits who need not. `tools/evening/judge.ts` believes no machine that says of itself that all is well: it holds the sums of all
machines against each other, and the time of each frame against the one before. Only what the plan does to somebody is his own affair. `--plant thrown`, `stop` and `bit` put a fault into the evening that it has to find.

In `build/evening/NAME` lie the table, all texts that came up with who has read them, and a picture of each that matters. `--draw N` guests draw with the processor, the others only count what they would draw. Out of the guests' networks no way leads but to the rooms, so nothing of it asks anybody else's machine.
Where the pages work the match out, somebody who plays on for fifteen seconds without a sum of his game is a fault too, for nobody knows then whether he is in step; a clock that creeps, a frame in three seconds, is one standstill and not three.

`--rooms server` puts the rooms on a machine of their own, where a program plays the match for all ([hosted.md](hosted.md)), and `--rooms https://A,https://B` goes to an evening that stands already with two relays and two such machines ([evening.md](evening.md)). `--crowd 56` has so many more come who have no page
(`tools/crowd.ts`), so that sixty-four fit on few machines: eight pages take some four processors and 15 GB when none of them draws. They are judged by their letters: two seconds without one, while their line is whole, are a standstill. `--late 180` lets those who watch see the match three minutes late, `--press` has the host press
his buttons in the middle of it, and for a war there are `--orders` and `--calm`, which puts the guests' troubles into its midst. `--part 1/3` with `--socket` spreads the pages over several machines.

**A rented machine can spoil all of this.** The table says for each one how long work waited there for a processor, and how much of its time the computer below it gave to others (the eighth number in the first line of `/proc/stat`). Above 40 and 2 percent its standstills say nothing for the game, and nothing against it. What is
taken is seen only while the machine works, and it changes within minutes, so it is measured in the evening itself and not before it.

The page is the one that is handed out: tools see its engine since they write a word into its window before it begins (`hasEyes` in `src/browser/page/engine.ts`). All is in real time: where work waits for a processor for much of the time the table says so, and a standstill may be the machine's.

## Tried by robots

`node tools/netrobot.ts <folder of the game> --write` plays the real engine against itself in real time, over a real relay and lines that the kernel makes slow and lossy. The random numbers of each frame are compared, and at the end the
whole state. Each game here lasts 90 seconds, all players of a game share one machine that has other work too, and each gives some orders three times a second. Stood still means: the pictures had nothing new to show for more than a tenth of a second. "light" is
a player without the engine, so that eight fit onto one machine. When somebody is gone the others go on without him after five seconds. KB are counted with the heads of all layers.

<!-- tools/netrobot.ts writes from here -->

| Players | From order to frame, ms: middle, 95 of 100 | Stood still: times, seconds | KB a second up, down | Frames compared |
|---|---|---|---|---|
| 2 times node, 50 ms | 56, 77 and 57, 81 | 0, 0.0 | 2.8, 3.2 | 2699, no difference |
| 2 times node, 50 ms, 1 % lost | 60, 90 and 59, 83 | 1, 0.2 and 0, 0.0 | 2.9, 3.3 and 2.7, 3.2 | 2699, no difference |
| 2 times node, 50 ms, 5 % lost | 69, 103 and 71, 122 | 1, 0.1 | 2.7, 3.3 | 2699, no difference |
| 2 times node, 150 ms | 158, 181 and 159, 185 | 0, 0.0 and 1, 0.1 | 2.9, 3.2 and 2.9, 3.3 | 2699, no difference |
| 2 times node, 150 ms, 1 % lost | 156, 183 and 157, 185 | 0, 0.0 | 2.7, 3.2 and 2.8, 3.2 | 2699, no difference |
| 2 times node, 150 ms, 5 % lost | 217, 306 and 203, 257 | 1, 0.2 and 2, 0.3 | 2.6, 3.2 and 2.7, 3.2 | 2699, no difference |
| 2 times node, 300 ms | 310, 331 and 306, 332 | 1, 0.2 and 0, 0.0 | 2.3, 3.2 and 2.8, 3.2 | 2699, no difference |
| 2 times node, 300 ms, 1 % lost | 310, 341 and 312, 348 | 0, 0.0 and 1, 0.3 | 2.8, 3.2 and 2.8, 3.3 | 2699, no difference |
| 2 times node, 300 ms, 5 % lost | 410, 509 and 478, 599 | 3, 0.4 and 4, 0.7 | 2.6, 3.3 and 2.8, 3.3 | 2699, no difference |
| node, 50 ms; node, 300 ms, 1 % lost | 55, 86; 304, 329 | 0, 0.0; 0, 0.0 | 2.8, 3.2; 2.5, 3.2 | 2699, no difference |
| node, 50 ms; node, 50 ms, line broken for 20 s | 55, 83; 55, 81 | 0, 0.0; 1, 20.2 | 2.5, 2.9; 2.2, 2.8 | 2699, no difference, 1 computer at 44 s, 1 back at 46 s |
| node, 50 ms; node, 50 ms, one of three connections ends every 5 s | 58, 83; 54, 82 | 0, 0.0; 0, 0.0 | 2.9, 3.2; 2.9, 3.3 | 2699, no difference |
| node, 50 ms; node, 50 ms, page loaded again | 60, 84; 57, 91 | 0, 0.0; 0, 0.0 | 2.5, 3.0; 2.6, 3.1 | 2699, no difference |
| node, 50 ms; node, 50 ms, page loaded again, the others wait for him | 59, 85; 60, 92 | 0, 0.0; 0, 0.0 | 2.4, 2.8; 2.5, 2.9 | 2699, no difference |
| node, 50 ms; node, 50 ms, half as fast | 56, 81; 60, 87 | 1, 0.1; 8, 1.5 | 2.7, 3.2; 2.8, 3.2 | 2699, no difference |
| node, 50 ms; node, 50 ms, 50 ms a frame | 63, 90; 469, 13779 | 0, 0.0; 2, 0.3 | 2.1, 2.4; 1.9, 2.4 | 2699, no difference, 1 computer at 57 s |
| node, 50 ms; 2 times light, 50 ms, 1 % lost; 2 times light, 150 ms; light, 150 ms, 1 % lost; light, 50 ms; node, 300 ms, 1 % lost; node, 50 ms, comes later and watches | 69, 87; 66, 85 and 64, 84; 165, 184 and 167, 185; 166, 185; 65, 86; 319, 335; - | 2, 0.2; 0, 0.0; 0, 0.0; 0, 0.0; 0, 0.0; 1, 0.2; 0, 0.0 | 2.8, 7.8; 4.4, 8.3; 4.5, 8.6 and 4.3, 8.5; 4.4, 8.5; 4.3, 8.2; 2.5, 8.1; 1.6, 6.6 | 2699, no difference |
| 2 times node, 50 ms; 2 times node, 50 ms, 1 % lost; 2 times node, 150 ms; node, 150 ms, 1 % lost; node, 300 ms, 1 % lost; node, 50 ms, comes later and watches | 59, 82 and 59, 84; 61, 83 and 59, 81; 159, 181 and 163, 184; 160, 184; 312, 334; - | 1, 0.1 and 2, 0.3; 1, 0.1 and 2, 0.3; 2, 0.3 and 1, 0.2; 2, 0.3; 1, 0.2; 0, 0.0 | 3.0, 4.0 and 2.8, 3.9; 2.9, 3.9 and 2.8, 3.9; 2.8, 4.0 and 2.4, 4.0; 2.9, 4.0; 2.5, 4.0; 1.6, 2.7 | 2699, no difference |
| chromium, 50 ms, 1 % lost; firefox, 50 ms, 1 % lost; webkit, 50 ms, 1 % lost; node, 50 ms, 1 % lost | 61, 88; 69, 121; 66, 90; 58, 83 | 2, 0.2; 24, 4.0; 1, 0.2; 0, 0.0 | 2.7, 3.4; 2.7, 3.4; 3.1, 3.6; 2.8, 3.5 | 2699, no difference |

<!-- to here -->

Somebody is gone, or his machine is slow for a while, and the others wait as the room says. Only in the tournament (60/300/lost) they ask to go on sooner:

<!-- tools/netrobot.ts writes who was gone from here -->

| Players | How long they wait | What happened, by the time of the game | The clock stood still, s | Frames compared |
|---|---|---|---|---|
| 3; 1 is gone for 20 s | as usual |  | 17 | 3599, no difference |
| 3; 1 is gone for 40 s | as usual | 1 computer at 34 s, 1 back at 44 s | 30 | 3599, no difference |
| 2; 1 is gone for 200 s | as usual | 1 computer at 34 s, 1 back at 232 s | 30 | 8099, no difference |
| 3; 1 is gone for 20, 20, 20, 20, 20 s | 30/60/computer | 1 computer at 64 s, 1 back at 75 s, 1 computer at 84 s, 1 back at 107 s | 59 | 5399, no difference |
| 2; 1 is gone for 34, 35, 36 s | as usual | 1 computer at 24 s, 1 back at 25 s, 1 computer at 39 s, 1 back at 41 s, 1 computer at 54 s, 1 back at 58 s | 90 | 4499, no difference |
| 3; 1 is too slow for 70 s | as usual | 1 computer at 56 s, 1 back at 103 s | 0 | 4499, no difference |
| 3; 1 is gone for 80 s | 60/300/lost | 1 stands at 24 s, 1 lost at 38 s | 46 | 3599, no difference |
| 4 in two teams; 1 is gone for 40 s | 30/180/allies | 1 allies at 34 s | 30 | 3599, no difference |
| 2; 1 is gone for 40 s | 30/180/stands | 1 stands at 34 s, 1 back at 41 s | 30 | 3599, no difference |
| 8 in two teams; 1 is gone for 45 s; 2 is gone for 20 s; 3 is gone for 45 s | as usual | 1 computer at 42 s, 3 computer at 98 s, 3 back at 113 s, 2 computer at 130 s | 6 | 5999, no difference |

<!-- who was gone to here -->

### Whole games

`node tools/netrobot.ts <folder of the game> --night 17` invents a whole game from the number: one of the two games, one of all maps for eight and others, a set of rules, 20 to 60 minutes, up to eight people and computer players, teams, and for each player a
line of his own from 25 to 300 ms with up to 5 of 100 packets lost. Lines break off for 5 to 60 seconds, pages are loaded again or closed, somebody leaves, machines are half as fast, all want a pause, and others come to watch, some of them up to three minutes behind.
The players are engines in Node and in the workers of Chromium and Firefox, and real pages with somebody at their mouse (`--in page`, `judge/pagerobot.ts`): their windows, their pictures and their pace may not reach the logic either. In each frame the
random numbers are compared, every 100 frames the relay compares the checksums, and at the end each field of the whole state. All players of a game share one machine, with other work beside it, so these machines are slower than one that has a game for itself.

<!-- tools/netrobot.ts --night writes from here -->

| Games | Hours | Players in Node, Chromium, Firefox, on whole pages; watching | Lines broken off, pages loaded again, gone for good | The others waited in an hour: times, seconds; longest | More than a second without a word: times, longest s | From order to frame, ms, in the first and the last third | MB of a player, after 5 minutes and at the end | The relay: percent of a processor, MB | Did not come back | States that differed |
|---|---|---|---|---|---|---|---|---|---|---|
| 7 of Zero Hour | 4.7 | 26, 5, 2, 3; 4 | 23, 9, 5 | 8, 94; 59 s | 21, 2.4 | 183, 169 | 1095, 1191 | 2.2, 174 | 0 | 0 |
| 3 by the rules for large battles | 1.9 | 9, 0, 3, 3; 4 | 17, 2, 1 | 13, 122; 60 s | 27, 2.1 | 145, 124 | 1057, 1290 | 2.9, 180 | 0 | 0 |
| 3 of the first game | 1.8 | 11, 0, 2, 2; 4 | 8, 5, 3 | 8, 82; 40 s | 4, 3.6 | 79, 78 | 835, 937 | 2.3, 168 | 0 | 0 |

<!-- the nights to here -->

Nearly all of these games were played while everybody still waited 30 seconds for somebody, also among eight, or as the night said. The column of waiting counts what somebody saw who was there all the time. What says nothing for a second and more is mostly Firefox, which was twice as slow here as the others, and single frames that took a second on a full machine.

Whoever loads his page again plays the whole game from its first frame, as fast as his machine can: after 15 minutes of a game for seven that took about five minutes here. Meanwhile a computer plays for him.

`judge/netplay.ts` has played fourteen more of 10 to 30 minutes in invented time, by both rules and in both games, with up to eight people who gave some three orders a second each, in one game also nine a second that made no sense, beside computer players, and with players who were gone,
lost, came back or left their army to others. Each player's engine, one that watches, one that had played another map with other rules before, one with somebody at its windows, and the recording came to the same state in every frame.

What such games have found, each repaired where it began: a push by a slow train gave a vehicle another speed on the machine that showed it; an order to a group broke off when a unit left the group by it; a game that was won ended a moment earlier for
whoever was told first, and watchers read "Out of sync" in its last seconds; a map of the first game did not load; and where a battle was too much for all machines, one player after the other lost his army to a computer, and the clock ran away from all but the
quickest. When players differ, `build/netrobot` keeps the orders of the game, each player's state and who has drawn which random number, and `--again` plays it once more in a page.


### Of a thousand matches, in how many was anybody out of step?

`node tools/thousand.ts <folder of the game> --night 2027-01-02 --matches 1-40` plays matches as people have them, some minutes each and as many side by side as the machine bears, and says one line: how many were without anything, and of the others how many had somebody out of step, ended for a
cause of ours, threw somebody out, or came to no score. Several machines take other numbers, and `--sum` adds up what they have written.

Everything about a match follows from its night and its number (`tools/thousand/mixture.ts`): two, four or eight people, some with computers, in teams or not, by both sets of rules and some with pro rules, each on a line of his own from 20 to 300 ms with losses and jitter. In one room sit Node, Chromium, Firefox and
WebKit, whole pages and engines in a worker, on one, four and eight threads; some of those in Node may use only what processors had before 2011, or only the quick compiler for WebAssembly. In every match somebody loads his page again, and in most of them something else happens too: a line that is gone for some
seconds, a computer that sleeps, a machine that is too slow, a relay that ends. In nine of ten each machine works the game out, in the tenth [one machine plays it for all](hosted.md): one of ours, or the computer of a player, which may be gone in the middle of it.

**Nobody is believed who says that all is well** (`tools/thousand/verdict.ts`). Most players have the rules on a thread of their own, as every page has that may share memory: each writes down every sum of its state that it gives to the relay, all twenty frames, and who plays on without giving one counts as out of step. Of the others, whose page calls for each frame, every part of the state is written down each fifth frame. And of every frame the orders that each took. All of it is held against the others' afterwards. So whoever was out of step for a moment and healed himself counts, with a name for the
cause, and it is said whether his page has told him. (Who came to something else and was right again by himself within less than five frames is not seen, and neither does the relay see him.) Where one machine plays it is the second machine, the letters, the orders and the score that are compared. What the worker is to blame for, since it had no memory or no time, is counted apart, but never when states differ.

`--plant` puts faults into matches: a bit in the state of one, an order that one engine lacks, a page with an older engine that says it has the new one, somebody who is healed and says nothing of it, a spoilt letter. Each has to be found and called by its name, and the same matches without them have to be good.
`--again 2027-01-02/17` plays a match once more. Of a bad one the folder `build/thousand/bad` keeps all orders, and the game of each player for `rust/x run line again`. Whoever went on from the state of another machine has no orders from before in his: then the game of another player has to be taken.

Chance says when a packet is lost and how the system shares out its processors, so the same number is the same match only as far as people and troubles go: what was wrong in a game itself is in what was kept.

The first night, 2 January 2027, had 567 different matches on machines with processors of AMD, and 557 of them were without anything. In none did two machines come to different states. Four ended as they began, each with WebKit in the room: three times its process had ended itself, which it does with the engine in Rust on several threads, and once its page came too late. Of two a robot had stumbled, and in four the last order of somebody had not counted before the end.
