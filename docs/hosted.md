# One machine plays the match for all

In a room with Anti-maphack a program without a window, `rust/host`, works the match out on a machine of its own. It sends each player what his side sees, 15 to 30 times a second, and takes his orders. The pages draw and work out nothing. So nobody can read more out of his page than he may
see, nobody drags the others down, nobody can fall out of step, and whoever loads his page again is back in seconds. What is in a letter, and why nothing hidden is in it, says [seen-only.md](seen-only.md). This page says how the program, its line and its second machine work.

## Start it

On rented machines, with their names for ssh:

```
node tools/machine.ts pack FOLDER        # the program, and of the game in FOLDER what the rules read
node tools/machine.ts up A B             # puts both there and starts them. B stands by for A. It says with which words the relay starts:
node tools/relay.ts 8080 --machines=ws://A:8100+ws://B:8100 --key=build/machine-key
node tools/machine.ts wipe A B           # afterwards: nothing is left there
```

For an evening with two relays as well there is [one command](evening.md), which also looks after the four until it is over.

With `--beside` the last machine gets a second program, for matches of more than eight people who are out of a large one ([multiplayer.md](multiplayer.md#beside-a-large-match)). It runs with the lowest priority, so it has only what the machine has left over beside the large match, whether that stands by there or is played there. The relay reads `beside=ws://B:8102` behind the others.

A machine behind an address with TLS, such as rented ones have, is named with `--url A=https://...`. Where the two find each other by a tunnel of your own, `--other A=ADDRESS:PORT` says it. The program itself speaks plain WebSocket: whatever lies between two machines has to be closed to others, by TLS or a tunnel.

By hand, with `ZEROHOUR` and `GENERALS` for the folders of the game:

```
FAST=1 rust/x run host play map=Meridian maps=maps people=2 computers=6    # a match of its own. It says the ticket of each place
FAST=1 rust/x run host keep stand port=8100 key=KEY other=B:8100           # waits for the relay to say what shall be played, and starts again after a fault
```

`KEY` is a file with 32 letters or more that nobody can guess, the same on all of them.

A mod with other rules or models that lies in these folders is left out, as in every page that does not ask for it, and the program says at its start which: `MODS=yes` opens it. That holds for all programs that read the two folders natively.

Whoever [hosts](hosting.md) at home gives the same two words in the environment, `MACHINES` and `MACHINES_KEY` (the key itself), before he starts the download.

**Several matches on one machine.** Each match has a program of its own, and a machine can have several of them:

```
node tools/machine.ts up A B --places 8 --relay https://RELAY     # eight on each. Those of B stand by for those of A, one by one
node tools/relay.ts 8080 --machines=call:CHECKSUM*8+call:CHECKSUM*8
```

- systemd gives each program a group of its own with a limit ([tools/machine/places.sh](../tools/machine/places.sh)): twice its even share of the processors, two at least, and its share of nine tenths of the memory, at most 4 GB. `--processors` and `--memory` say other limits. When all have much to do at once each gets as much as the others.
- One that falls takes no other with it. It starts again by itself and goes on with its match from what lies in its own folder, also when its memory has run out.
- The next match gets the machine on which the fewest run, and those that stand by count too. When another process of the relay, or another relay, was quicker by a moment, the program says that it is busy and the match gets another place. Where all are taken the room reads "No machine is free to play the match."
- `/health` of the relay says for how many matches there is room and how many more can begin now: `"matches": {"all": 8, "free": 5}`.
- **More than eight players** get a machine only where one program has it for itself, and as soon as one machine is shared the others are kept for them: with `--machines=ws://A,ws://B*8` the large match of an evening finds A free, whatever is played on B.
- **What a place needs: 1 GB and half a processor,** for a match of up to eight. Matches of eight medium and hard computers, with eight who watch everything, took 0.25 to 0.7 of a processor of 3.2 to 3.5 GHz and 0.8 GB at most, and were over after 32 to 42 minutes. Sixteen of them at once on eight processors that others used too kept their clocks at full speed for a quarter of an hour, ten of them mostly with thirty steps a second.
  Eight beside one of sixty-four on sixteen processors kept theirs as well, but the large one fell to 66 to 97 percent of it from the ninth minute on, while up to a third of that machine was taken by others below it. Killed in the middle a match goes on after 7 to 18 seconds from its own disk, and after 2 where another machine stands by. None of the others stood still for it. `node judge/places.ts` does all of this.
- A machine behind one address with TLS has one place. Where it shall have several it calls the relay, as below.

**A machine that opens nothing.** Where nobody from outside may come to the machine that plays, it calls the relay itself:

```
node tools/machine.ts up A B --relay https://RELAY --other A=... --other B=...
node tools/relay.ts 8080 --machines=call:CHECKSUM+call:CHECKSUM      # as `up` says it
```

A small program beside it (`tools/machine/calls.mjs`) keeps a line to each process of the relay. When a guest comes it is told so there, and opens one more line outwards for him. The relay knows of each machine only the checksum of its secret, and needs no key: nothing lies on it with which one could be a machine or steer one. Two relays that stand by for each other are both called. The program itself listens only to what runs on its own machine, so the second machine comes to it over a tunnel that ends there, such as `ssh -L` or `ssh -R`, and `--other` names that end.

## Which rooms have it

**More than eight players: always,** with nothing to choose, as soon as `ONE_RUNS` in `src/net/runs.ts` is on. It is off until everybody has had the engine in Rust for a day, and `ONE_RUNS=1` in the environment of a relay turns it on for a trial. The relay decides it (`RelayRoom.runner`), from moment to moment while the room gathers, and all read it there: "Runs on the server", "Runs on Fred's computer" where the program runs on the computer of somebody who sits in the room, or, where no machine is free, "Runs on every player's computer". Then each page works the match out, as among two to eight. So it is with the first of the two games too, with the rules of a mod, and with a map that the machine has refused. A machine that comes or goes meanwhile takes back nobody's word that he is ready.

| How more than eight begin | While `ONE_RUNS` is off | When it is on |
|---|---|---|
| At a relay that has machines | each page works it out, unless the host has chosen Anti-maphack | the machine |
| and all of them play already | with Anti-maphack it does not begin: "No machine is free to play the match." | each page, and the room says so before |
| At a relay without one, such as a public page | each page | the page of a player, the host's first ([below](#the-computer-of-a-player)). Where none has the program each page, and the room says so |
| From the download | each page, unless the host has chosen Anti-maphack: then the download itself, up to sixteen armies. With `MACHINES` in the environment as at a relay that has them | the download itself, in threads of its own ([below](#the-download)) |
| Beside a large match | the machine after `beside=`, else each page | the same, and the room says it |
| A battle that was saved | as it was played then | the same. One of a machine waits until one is free, and the room says that |
| With a list of rules, a pack or a map of the host's own | his page gives the machine what it lacks | the same |
| The rules Original | there are none beyond eight: the room is put to Optimized | the same |
| The first of the two games | it has no rooms for more than eight | the same |
| With a mod | each page. With Anti-maphack the machine would play without the mod | each page |
| The host's browser has no engine in Rust | he has eight places until he has chosen Anti-maphack | the same |

One pair of machines plays one match at a time. A relay that has a large evening before it lends its pair by a word, `--pass=FILE` ([relay.md](relay.md)): then no room of strangers has taken it first.

**Two to eight:** the room has the choice **Anti-maphack** as long as somebody could play the match for all, and a line under it: "The host runs the game and sends you only what you can see." Where that is the computer of somebody who plays too, the line is "The host plays too and could see everything." The relay says who it would be (`COULD_RUN` in `src/net/runs.ts`, looked at once a second): one of its machines, or in the rooms of [the download](#the-download) the download itself, once it has found the game, and for up to sixteen armies. On a public page without machines it will be the page of a player, with `ONE_RUNS`. Where nobody could, nobody sees the choice.

**What it costs each player is some 70 ms.** From the button of the mouse to the first picture in which his unit has moved, without the way to the relay and back (2 January 2027; two real pages and the machine on one rented worker that had other work too, 17 to 19 clicks by each player):

| Who works the match out | Middle | 95 of 100 |
|---|---|---|
| Each page, with the engine in Rust | 12 to 14 ms | 19 to 38 |
| A program beside the relay | 81 to 82 | 106 to 131 |
| The page of one of the two | 71 to 81 | 117 to 118 |

With the engine in TypeScript the usual way takes some 65 ms ([multiplayer.md](multiplayer.md#from-the-click-to-the-picture)). There a frame with an order in it is closed at once; here the answer comes with the next letter, of which there are 30 a second for up to sixteen people and 15 for more, and is shown in its turn. The click itself is answered at once either way.

## Who is who

- **The relay** keeps the room as in any game: who sits where, armies, colours, teams, map, chat. At the start it makes a ticket for everybody, 16 random bytes, and tells a machine what to play: the line of settings as in the head of a recording, and the tickets (`src/net/machines.ts`).
  A map that only the host has goes with it, as his page has packed it for the others. The machine reads the map and what it changes of the rules, and nothing else in it; when it cannot play it, it says so, and all are back in the room.
- **The machine** lets in who has a ticket, and nobody else. It knows no account and no address, and its log has neither names nor tickets.
- **Whoever is sent away** from the room has no ticket any more: the relay says so to the machine (`unseat`), which ends his lines at once and has a computer lead his army, and writes it down for the second machine. When he may come again he gets another ticket and watches. So does whoever has only watched and comes back to the room.
- **Whoever comes back from another computer** and has nothing by which the relay knows him gets his seat by a word of the host ([multiplayer.md](multiplayer.md#what-the-host-can-do-about-somebody)). He has another ticket then, and the relay tells the machine which one it stands for (`again`), for half a minute again and
  again: it may have died with the first word. The old one is good for nothing any more, on both machines.
- **Whoever comes late** watches, or takes the army of a computer ([multiplayer.md](multiplayer.md#whoever-comes-late)): every five seconds the machine tells the relay what its computers have, and the relay gives him another ticket, for the slot of one of them (`sit`). The computer plays on until he sees what is his.
- **The next match takes everybody along.** When the room begins it the machine ends the one before, also for whoever still sees that one minutes late, because he watches or has lost. His page goes into the next match by itself, and when the room has none it comes to the score (`LANRoom.goWithRoom`).
- **Whoever has a dead picture reads it.** When the machine has closed a page's line for good, or frames are due and for five seconds none has run on the page, "The match goes on without this page." stands over the picture, with the button "Back into the match": the page loads again and is in the match by its link (`GuestMatch.isOut`).
- **The page** comes to the machine through the relay, at `/play/MATCH/...`. The relay leads the line on without looking into it. So a page needs no other address, and does not notice which of two machines answers.

## The line

`src/net/hosted.ts` is the page's end and has every form, `rust/host/src/people.rs` the other one. Three WebSockets side by side, as in every room, and each packet over the next of them.

- **A letter goes once** and is never repeated. Each says what has changed since those that this page has confirmed, so a later one makes good what a lost one had.
- **What must not get lost** is numbered, goes again until it is confirmed, and counts once: orders and chat on the way up, who is who, who is gone, pause, the end and the score on the way down.
- **A line gets no more than it bears** (`flow.rs`). The page says of each letter when it came. When they take longer than over the empty line something waits in front of it, and the next letters are smaller: what is near the middle of his screen goes first. Nothing ever piles up, so an order does not wait behind old news.
  A line that stands still gets a try now and then and nothing else.
- **Letters are written beside the match** (`letters.rs`), on threads of their own, out of what was read of the engine at one moment. The clock waits only while that is read, which all threads do together. When they take longer than until the next ones are due, those go later.
- **Each letter has the time of the match** at which it was due, so the page can show an even time however uneven the line is.

## Who is slow, and who is gone

| Who | What happens |
|---|---|
| is slow | gets less: smaller letters, fewer of them |
| is gone | has the time that the host of the room has set, each time and in the whole match. Then his army is led by a computer, or stands still, until he is back, or he has lost, or his allies have what he had: [the same rules](multiplayer.md) as where each page works the match out |
| is here and sees nothing: his page is being loaded, or stands still | gets no letters until something comes from him, and then all anew. He counts as gone |
| is back, or has loaded his page again | is told everything that he may know anew, and has his army back with the first letter that he confirms |
| more than half of more than eight at once | that is the line of the machine and not one of them: the clock stands still, and for a minute it costs nobody any of his time |
| goes by himself, or is sent away | does not come back: what the host has set comes at once |
| has lost | hears what his army has done, and watches from then on, as late as the others who watch |

**Two to eight wait for whoever is gone,** as in every other room: the clock stands still, all see for whom and how long yet, and more than half of the others can go on sooner. **Above eight nobody waits for anybody:** among 64 somebody is gone nearly always, and the clock would stand for 63. The same times run while the match goes on, and the menu
says so. If the host has set nothing that is 30 seconds (20 from 32 players on), half an hour in the whole match, and a computer.

`rust/host/src/gone.rs` has the rules, and `gone.txt` beside it cases that the relay's own (`src/net/game.ts`) are held to as well. How much of his time somebody has used up is written down with the match each second, so another machine that goes on with it knows it, and after such a change everybody has a minute to come back, which costs him nothing.
`node judge/gone.ts FOLDER` plays all four ends by both times with three guests, two of sixteen who are gone at once, and a machine that dies meanwhile.

At the beginning the clock waits for all, two minutes at most, and everybody hears for whom: "Waiting for Fred and 3 more." As long as it does the loading screen stays for those who have the map already, as in every room (`take` in `src/guest/line.ts`). When more than half are gone at once everybody who is left hears that too.

Up to eight players have a pause when all who are there ask for it. With more the host has one alone: for three minutes at most, twice in a match, and all hear whose it is.

## What the host can do

The relay hands it on to the machine that leads the match (`src/net/machines.ts`).

- **End the match.** All see the score, and are back in the room.
- **Go back.** Each minute the machine keeps the whole state, the last four of them. The match goes on from one that is a minute old or older, with the orders of everybody from then on. The pages notice no more of it than that the second machine has taken over.
- **Another name for somebody**, for all others and in the score.
- **Save the battle for another day** (`save`): the clock waits while the state is read, as when it is kept each minute, and the machine gives it to the relay in pieces of 64 KB, one with each step, so nothing else waits behind it. The relay packs it and hands it to the host as a file. To go on with it the relay gives it back in the same way before
  `begin`, with the slots of those who have not come: computers play for these from the first step on.
  With 64 armies in the 15th minute the file has 7.6 MB and is there after half a minute, the clock goes on meanwhile, and another machine goes on with it three seconds after the word for it: `node judge/savedmatch.ts FOLDER`.
- Whoever is the host of the room now has the pauses.

`node judge/hostsmatch.ts FOLDER` does all of it with ten guests and two machines.

## When the machine has too much to do

One second of the match shall take one second. `rate.rs` and `play.rs` see to that, in this order:

- **Whatever stands beside the rules stands behind them:** the letters, those for who watches later too, and the writing of a state get only the time of the processors that the rules leave (`stand_behind` in `rust/threads`). All threads do the parts of a step together, some thirty of them, and each part waits for the last thread.
- **A single long step costs no time.** The match makes up for as much as a second, as fast as it can.
- **Thirty steps in place of sixty:** when the rules and the reading of the engine take more than 85 percent of the time, all go on with thirty steps a second from the same step on. Everything lasts as long and is as fast, since whatever is in the world is counted anew for it. That saves a quarter to a third of the time. It stands in the log of the match, so the second machine and whoever plays the match again do it at the same step,
  and each kept state says which of the two it has. When there has been room for sixty for half a minute they come again.

Nothing else gives way: with fewer than thirty steps fights end otherwise. When thirty are too many as well the clock falls behind, for all alike.

**The machine needs processors of its own.** Many rented ones share theirs with others, and then the system says that they were "stolen": the eighth number of the first line of `/proc/stat`. A step waits for the slowest of its threads, so that counts many times over: the same twenty seconds of a match of sixty-four took 0.6 to 0.7 s of each second for the rules while 3 percent were taken away, and 1.0 to 1.4 s while it was 17.
Look at it while all processors are at work, before the evening: `sh -c 'for i in $(seq $(nproc)); do timeout 9 yes > /dev/null & done; a=$(head -1 /proc/stat); sleep 8; echo $a; head -1 /proc/stat'`. More than one percent, and it is the wrong machine.

**What sixty-four armies take,** on 1 January 2027, with 64 guests over lines, on 8 rented processors of 4.3 GHz, of which 0.1 to 0.5 percent were taken away. Kept states of one war on our map Meridian, strong computers with all that they build for their income; of each the second minute. Milliseconds of each second that the clock waits for the rules, and for the reading of the engine.

| Minute | Steps | Clock | Rules | Reading | Longest step | Used of the 8 |
|---|---:|---:|---:|---:|---:|---:|
| 14 | 30 | 102 % | 461 | 97 | 83 | 3.3 |
| 17 | 60 | 101 % | 521 | 86 | 76 | 3.8 |
| 17, the guests have the armies and each gives an order every 4 seconds | 60 | 101 % | 449 | 85 | 82 | 3.3 |
| 19 | 60, then 30 | 101 % | 388 | 75 | 75 | 3.1 |
| 21 | 60 | 101 % | 476 | 78 | 84 | 3.7 |
| 23 | 60, then 30 | 101 % | 520 | 91 | 104 | 4.1 |
| 25 | 60 | 101 % | 552 | 79 | 90 | 4.2 |

So such a machine holds the clock in all of it, at times with thirty steps. How long depends on how many units there are in the end: a war in which nobody loses grows on and on, and one of them was at full speed on such a machine until minute 118 and at 82 to 90 percent of it from minute 130 on. In the first second after a start from a kept state one step takes 330 to 430 ms, and the match makes up for it. A slower one has less to spare: 8 of 3.55 GHz with 3 to 8 percent taken away held it with thirty steps and 541 to 619 ms for the rules.

**What the program says each minute:** how fast its clock went, in the worst second and the worst ten too, and with how many steps; for what the clock has waited in a step, in the middle and in the worst hundred of the minute; how many processors the threads of each name have had and waited for, and how much of the machine was taken away.

`rust/x run host pace` says what a stretch of a match costs on so many threads, with sixty steps and with thirty, also from a state that `host hours` has kept; and `host lays` makes of such a state a match that `host stand` goes on with, for guests and all.

**How much fits** is measured with a battle as large as one likes: `rust/x run host battle total=10000 people=2 after=0,10 save=FOLDER` gives each side as many units, of every kind that its army can train and for as much money of each, lays them opposite each other in eight rows and lets them fight.
With `computers=64` instead of `people=2` each goes for its nearest neighbour, and with `from=FILE` a kept state of a real war is filled up so. Every ten seconds it says how many live, attack and have shot, and what a step has taken, and the seconds of `after=` are kept as states for `host pace` and `host lays`.
`rust/x run host curve totals=5000,10000,20000 on=1,2,4,8` measures such battles on a machine that nobody knows yet, with one command: which machine it is, what the same ten seconds of each battle take on so many threads, how much of it one thread does alone, and how much of the processors a rented machine's owner has given to others meanwhile. With more than two percent it is no figure.
With `MINUTE=10` in the environment the program that plays says its lines every ten seconds, for whoever tries such a battle with guests.

What it said on 1 January 2027 of two rented machines with nothing else on them: milliseconds of a step for the rules, in seconds 10 to 20 of each battle and in the quickest round of each. Of the second machine up to seven percent was taken away meanwhile. A step has 16.7 with sixty a second and 33.3 with thirty, and to read the engine for the letters takes a tenth to a quarter of the time besides.

| Units, armies | 8 processors of 4.3 GHz: on 1, 2, 4, 8 threads | 16 processors of 3.2 GHz: on 1, 2, 4, 8, 16 threads |
|---|---|---|
| 5,000, two | 26, 14, 9.7, **6.1** | 47, 32, 19, 13, **9.8** |
| 10,000, two | 43, 24, 16, **9.5** | 105, 61, 38, 27, **18** |
| 20,000, two | 106, 63, 38, **25** | 198, 106, 63, 37, **34** |
| 46,600, two | 273, 150, 88, **54** | 393, 208, 146, 100, **85** |
| 5,000, sixty-four | 18, 11, 7.3, **6.3** | 47, 27, 20, 13, **10** |
| 10,000, sixty-four | 56, 31, 18, **8.4** | 90, 52, 34, 23, **19** |
| 20,000, sixty-four | 119, 68, 43, **18** | 138, 87, 58, 42, **31** |
| 50,000, sixty-four | 256, 162, 103, **75** | 467, 237, 161, 101, **74** |

- **So many go at full speed,** by rules and reading alone: on the eight processors 12,000 as two armies and 14,000 as sixty-four with sixty steps, 14,000 and 17,000 with thirty. On the sixteen 5,000 and 7,000 with sixty steps, 7,000 and 8,000 with thirty.
- **That is in a quiet hour.** The same round took up to twice as long on the same eight processors within an hour, although nothing was taken away from them, and where a fifth was taken from the sixteen 3,500 were too many for sixty steps. So whoever compares two programs measures them in turns.
- **How quick one thread is counts for more than how many there are.** Of a step with 20,000 units on sixteen threads one thread does half alone: what units do to others, one deed behind the other. What each works out for himself shares out well: 104 milliseconds on one thread, 7.6 on sixteen.
- **Of 10,000 some 1,700 to 2,000 are attacking at any moment,** and the others are on their way; of 50,000 as sixty-four armies 11,000. Two armies never brought more than 2,200 to grips on Meridian, however large they were. After two minutes 7,400 of 10,000 had fallen, and a step cost a tenth.
- **With guests, 10,000 on the eight processors,** twice each: two armies with two people who order 200 units each second, and sixty-four that computers lead, with a guest at each. The first ten seconds, in which all are put there and ordered at once, went at 94 to 99 percent, and the rest of three minutes at full speed with thirty steps. It took 4.8 processors in the first ten seconds and fewer later, 0.8 and 1.5 GB, and 1 and 4 to 11 Mbit/s for all letters together.
  The same number out of the sixteenth minute of a war of computers, with the bases of fifty-three: 64 percent in the first ten seconds, which began with a step of half a second, and full speed from then on.
- **The same on the sixteen,** of which 11 and 15 percent were taken away: 70 and 45 percent in the first ten seconds, 66 to 102 in the next minute and a half, and 96 to 104 from then on. The program had work for seven of them.

Every number of threads and every machine came to the same state.

## Who watches

Who watches the match as it is has letters of his own and sees everything. When the room says that they see it later, so that nobody can tell a player anything of use, the program keeps what it has read of the match for so long (`tape.rs`), and nothing of it is worked out a second time. Who watches sees everything, so one reading serves all of them: each looks
where he likes, comes and goes, and has letters of his own out of it, written by threads that stand behind the match (`late.rs`). A reading holds only what is another than in the one before, and each ten seconds one holds everything. Three minutes of sixty-four strong armies are some 160 MB, in memory and not on the disk.
The match that is played does not notice it: on 8 processors of 4.3 GHz, in minutes 16 to 22, the clock was at full speed in each minute and waited 490 to 560 ms of each second for the rules while some watched three minutes later, two who had come for it and with them all who had lost by then. While nobody did it waited 535 to 580. Their letters took 0.6 of a processor. On a machine that is too slow for both they leave out what they have missed, at the next reading that holds everything, and do not fall behind more and more.

What is told beside the letters, who is out and who has won, comes to them as late. When the match is over they see the rest of it twice as fast, and have a minute for the score behind it.

- **The second machine has the readings too,** seven megabits a second for sixty-four armies, so they see the match go on where they were when it has to lead. One that comes in the middle is given the older ones beside the new ones, three minutes of them in less than half a minute. When it has to lead before it has them, they wait until what it has is old enough. Nobody sees anything earlier for that.
- **Who waits:** a machine that is alone and begins again has no readings any more, the next page that plays for a room has none, and of a match that goes on from another day or has gone over to one machine while it ran nobody has the minutes before. Whoever watches later then sees nothing until it is time for the first moment that there is, since all armies stand in that. Who plays is back after seconds, as always.
- `rust/x run host tape from=FILE` keeps a minute of a match so, and says how large it is, how long that takes, and whether the letters of three who watch are the same out of it as out of the match itself, byte for byte.

## Nobody takes more than his part

Whatever a guest sends is read as bytes that may be anything. What is no packet ends his line, an order that no page gives is none, and the rest has its limits, each for him alone (`people.rs`, `net.rs`):

- A ticket has three lines. Whoever opens one of them again has lost the one before.
- 400 orders and words at once and 60 a second. An order with many units counts as many.
- What his units may cost (`hand.rs`): to send 1,000 units somewhere takes the machine nearly three times as long as to send 15, and whoever does either at the speed of a hand never notices a limit. Whoever gives sixty such orders a second waits, and of those that wait only the newest counts. Without that one of them alone would hold up the clock of all.
- Everything anew, by another page or because he asks for it: eight times at once, and then once in two seconds.
- What he does not confirm is kept up to a thousand pieces. Behind that he is told the match anew when he comes.
- At the door 400 may stand who have not said yet who they are, five seconds at most. One more, and the one goes who has stood there the longest, of those from where the most come. From where somebody comes who was led on by the relay that one says: whoever has said the key is believed.
- Who says that he is the relay or the second machine may send as much as he likes when he has said the key. Before that not more than 8 KB are read of him.
- **A state that comes from others,** in the file of a saved battle or from the page of a player whose match goes over to a machine, may be anything too. Each reference in it has to lead to a row that is there and of its class (`World::take_state` in `rust/world`), or nothing of it is taken and the match does not begin.
- A fault in his letters is his alone: they begin anew. For that the program is built so that it can catch one (`unwinds` in its `Cargo.toml`).

## Two machines

The second machine follows the first one (`stand.rs`). It gets the orders of each step and works the same match out beside it, which is possible since the engine comes to the same state everywhere. Each minute it writes the whole state on its own disk, and the first one loses no moment for that. Six times a second both compare the
sums of their states.

When the first one dies the relay keeps the lines of its guests (`tools/relay/goeson.ts`). It tells each page at once that it has to say anew who it is, and leads it to the second one, which lets it wait at its door until it leads. So the next letter comes after about half a second, also for somebody 300 milliseconds away (`judge/dyingmachine.ts`): another line would cost him five ways there and back. When the whole machine is gone without a word, as without power or network, everybody finds that out after one and a half seconds, and the next letter comes after less than two. Only a page that has heard nothing for two and a half seconds opens one. A machine that has only stood still, as when whoever rents it out takes its processors away for two seconds, is taken for dead after the same one and a half: the relay closes the lines to it, so that it finds nobody there when it wakes and follows the other one within a second or two. When it wakes before the other one has let anybody in, that one turns them away and the relay leads them back (`--sleeps`). When only the way from the first machine to the relay is gone the two still hear each other: the clock of the first one stands, more than half of its guests are at the door of the second one, and after a second that one goes on (`--cut`). **The guests decide who leads:** the second one goes on when it hears nothing of the first one itself and more than half of those who were there have knocked. It has every step but perhaps the last, knows of everybody how many of his orders have counted,
and so none is lost and none counts twice. Where the first one had confirmed more to a page than the second one has heard of, as in a pause, the second one waits three seconds for what is missing and then goes on with what is there.

- A first machine that lives and has only lost its line stands still without its guests, asks the other one whether it leads, and follows it then. So there are never two matches.
- **A program that has ended in the middle** starts again, finds the match on its disk (the orders of all steps, and the last states), runs it to the last step that was written down and waits for the guests like the second machine.
- **A fault that comes again:** the two do the same, so a fault of the program ends both at the same step, and again after each start. What is known of it is written down beside the match (`faults.rs`). Was it an order, the same step is played again without it, and nobody loses anything. Else the last two seconds go on with other random numbers and without orders, and when it stops soon after that ten seconds, then a minute and more.
- **Who stops the engine by an order again and again** is not heard any more: the second time if it was surely his, the third time if others had given orders in the same step. A computer plays for him to the end, and the others see that as of anybody who is gone. A stop in a step without orders counts for nobody.
- **A match to which nobody comes back** is over after half an hour, and at once when its room wants the next one: the relay may have ended it while the machine was not there to hear it.
- **A second machine that is too slow** does not fall behind by minutes. When it is ten seconds of the match behind, as on a server whose processors others take, it asks for the state that the first one has now, writes down what it has not worked out, and goes on from there, at most once in half a minute. The first one waits some hundredths of a second for that. Both say it in their logs, and it is time for another machine: when this one has to lead it will be too slow for everybody.
- Without a second machine the one keeps the state itself, each minute. It does so too when none has come from the second one for four minutes.
- `node judge/hosted.ts FOLDER --kills 10` kills the one that leads, ten times at any moment, and looks whether all go on. `node tools/hostedroom.ts FOLDER --dies` does it once with two real pages, in a pause, and plays on to the score.

## The computer of a player

Where nobody has a machine the page of a player can be it: the same program as WebAssembly (`rust/web/src/host.rs`, in one file with the engine of the page), in a worker of his page or in a program in Node, and its lines go through the relay. Every page has it, and it stands behind `ONE_RUNS`.

- **The page calls** (`src/host/machine.ts`) at `/host/...` and says by its token who it is: over one WebSocket as long as it only offers itself, and over three side by side while it plays. The relay lets in who is in the room, as long as he is in it, and chooses (`tools/relay/pages.ts`) among those who have an army in the match, and the host: never somebody who only watches and has the link, nor somebody who was out of step with the others in this match (`RelayRoom.mayPlay`). Of these whoever has a line of less than a fifth of a second and no thin one, of these the host, and then whoever has the most threads. To everything else such a page is a machine like any other (`src/net/machines.ts`).
- **The lines of the guests end at the relay.** What they say goes on over the three with a number before it, and back in the same way. His own page is a guest too and gets letters like all others. But the whole match is in his computer, so he could see everything.
- **Nobody gets in with what lies there.** The relay itself asks each guest for his ticket (`tools/relay/pagedoor.ts`). To the page that plays it gives only a stamp of it, with which nobody can come as somebody else. Who has no ticket is not heard there, and one guest can bring 60 KB a second and no more, so nobody fills that line.
- **The relay is its disk.** What the program writes down of the match, the orders and each half a minute the whole state, goes there (`rust/host/src/disk.rs`), and the relay keeps it without reading it. When the match goes back the relay forgets the states behind that moment, and whoever plays along begins anew. A state of two to eight armies has 23 MB, of which nine tenths are the map. Every page that knows how the match began can work the first state out by itself, so only what differs from it is sent (`shrink.rs`): 0.6 to 1 MB packed, in small pieces, and no more of them at once than the letters beside them allow.
- **Another page plays along** from the fifteenth second on, as the second machine does: it gets what the first one writes, gives the relay the states in its place and compares the sums. The first one keeps one only each minute and a half, for going back. Nothing waits for it. So it has the whole match too, and the room names its player before the match begins and whenever it is another one: "Anna's computer stands by and could see everything too." Where the host of two to eight has chosen Anti-maphack himself nobody plays along, and the next one begins from what the relay has. When the first one closes his tab it leads after less than half a second, and the guests see the next letter after about one. Without one the next page begins with what the relay has, which takes some six seconds. A page whose clock falls behind also with thirty steps a second gives the match to the one that has played it along.
- **The relay alone says who leads.** So there are never two, and nobody has to knock first. Between two pages it keeps what it has to say of people, such as that somebody was sent away, and what it has said in the last five seconds it says once more. When it is another one from now on everybody reads "Runs on Fred's computer" with his name. Whoever was away and comes back hears that it is over for him. A relay that has ended and begun again knows the page that has the match by a word that it can work out of what it has kept of the room, and gets everything that is written down anew. So does one whose line to the page has broken off for a moment, since nobody knows what was on its way: the guests see the next letter after half a second.
- **A fault in the letters of one guest** ends the program here, since WebAssembly has nothing to catch it with. It begins again from the last state, like after any other fault.
- **A tab in the background** is no slower in Chromium: what a browser slows down there are the timers of the page, and the clock of the program waits inside of WebAssembly. Safari leaves it alone for four minutes, and then lets all of the page go on for two of each twenty seconds. So there the page asks after three minutes for somebody else to have the match, and gets it off its hands if another page plays along. If none does the match stands still with it. `node judge/hiddentab.ts` says what it is like in another browser.

`node judge/pagehost.ts FOLDER --pages 3 --kill 45 --goes 70` plays such a match with guests, kills the one that plays, and has the next one say goodbye. `tools/evening.ts --rooms page` is a whole evening of real pages so, and with `--tab 90` the host closes his tab in the middle.

## The download

Whoever hosts with [the download](hosting.md) has the same program in it, for Windows, macOS and Linux alike, since it is WebAssembly and runs in the Node that the download has anyway. It plays in threads of its own (`tools/host/plays.ts`), from the folder where the download has found the game, with the maps of this repository beside those of the game. To the relay in the same process it is one more page that can play. It belongs to every room there and goes before the page of anybody (`Pages.own`), so a match goes on when the host loads his page again or closes it. It plays one match at a time, on half of the processors and four threads at most. The room says "Runs on Fred's computer" with the name of whoever sits there, and "Runs on the server" when nobody of the room does.

What a match costs that way, in the sixth minute of a war of hard computers on Meridian, in Node on four threads of an AMD EPYC with eight processors on which nothing else ran (1 January 2027, `node judge/pagehost.ts FOLDER --people 2 --computers 6 --level hard --pages 1 --threads 4 --seconds 420`). Rules and reading are what has to fit into a second, one behind the other:

| Who plays | The clock | Of a second: the rules, reading the engine; letters beside them | Memory | To the guests |
|---|---|---|---|---|
| 2 people, 6 hard computers | full speed, 60 steps | 230, 96; 37 ms | 770 MB | 0.04 Mbit/s |
| 8 people, 8 hard computers | full speed, 60 steps | 307, 176; 129 ms | 870 MB | 0.5 Mbit/s, 1.0 at most |
| 4 people, 60 hard computers | **94 % with 30 steps, 73 % in the worst second** | 590, 406; 243 ms | 1,210 MB | 1 Mbit/s, 1.2 at most |

So such a computer carries sixteen armies that think, and not sixty-four. No page was open on it: what the host's own page takes comes on top. What lies between sixteen and sixty-four was not measured, and neither was a computer that people have at home.

What it writes down of its match lies beside the rooms of the download, in `program/rooms/PORT/played` (`tools/relay/played.ts`): it ends with the relay, in the same process, and no page of a player has the match. When both begin anew it goes on from there. Killed in the second minute of a match of twelve and started three seconds later, all twelve were in it again 17 seconds after the last letter, and played it to its end (one trial, without browsers).

It is not there when the download has not found Zero Hour by itself, so that the host has to choose its folder on the page. Then his page plays the match.

## The last ten matches

What was ordered in a match stays when it is over, for the last ten: in `save-past` beside the folder of `save=`, without the names of people, their tickets and the name of their room. That is all it takes to see one again, from wherever one likes, as often as one likes:

```
rust/x run host again log=save-past/1798801234 watchers=2      # says the tickets of those who watch. It goes while one of them is there
```

`node tools/play.ts FOLDER --match ws://ADDRESS:PORT/play,TICKET` opens a page that watches it.

## What stays of a match

Of each match that is over, and not of missions, there is one record: who played with which army, on which map and by which rules, how it ended, when each fell, and how long it was. The host finds it behind "More", "Results", for a day, and can save all of an evening as one file. It has the same form whoever has worked the match out (`src/net/record.ts`):

```
{
  "form": 1,
  "matches": [{
    "began": "2027-01-02T20:14:05Z", "number": 3, "seconds": 1834,
    "ended": "won",
    "map": "maps/NAME",
    "rules": { "version": "optimized", "cash": 10000, "superweapons": "all" },
    "players": [
      { "place": 1, "name": "Fred", "army": "SIDE", "team": 1, "won": true, "out": null, "unitsBuilt": 210, "unitsLost": 90, "unitsDestroyed": 150, "buildingsBuilt": 31, "buildingsLost": 2, "buildingsDestroyed": 24, "earned": 98000 },
      { "place": 2, "computer": "hard", "army": "SIDE", "team": 2, "won": false, "out": 1833, ... }
    ],
    "saidBy": { "who": "machine", "same": 1, "otherwise": 0 },
    "recording": { "name": "1798801234", "sha256": "...", "bytes": 412034 }
  }]
}
```

| | |
|---|---|
| `number` | the how manieth match of its room |
| `ended` | `won`: one side was left, or the events of a [pack](packs.md) have ended it, and where they say that it is lost nobody has won. `ended`: the host has ended it. `left`: nobody was there any more. `unclear`: the computers of the players have come to different ends, and nobody is named as winner |
| `rules` | also `changes` (Pro Rules), `reach`, `balance` (the name of a balance set) and `pack`, where there are any. `superweapons`: `all`, or how many of each somebody may have |
| `army` | as the game's files call the side, also where chance has chosen it |
| `won` | he has, or his allies have |
| `out` | the second in which he was out, or null |
| `ledByComputer` | at the end a computer led the army of this person |
| `saidBy` | `machine`: one that plays for all. `page`: the computer of a player that has played it for all. `referee`: [one](multiplayer.md#the-engine-in-rust) that has worked it out too. `players`: each page, and so many said the `same` and something `otherwise` |
| `recording` | what was ordered in it, on the machine that has played it: the folder in `save-past` and the checksum of the file `match` in it. Null where no machine has, and for what was over within a minute |

- **No name is on its way from a machine.** While a match runs the names of its players are on the machine that plays, since it says who is missing and who has won, in its memory and in the folder of the match; with the end of the match they are taken out. The machine says the record by places (`record` in `src/net/machines.ts`), and the relay, which knows who sat there, puts the names in. It gives it to the page of the host and to nobody else.
- **The relay keeps it with the room,** also when it starts again, and forgets it with the room.
- **Where each page works the match out** they say how it ended as soon as one side is left, or when the host ends it, and what most of them say counts. What only one of several says while the match runs is no end yet. Where there is a referee his word counts before theirs.
- When the host has the match go on from an earlier moment the record of how it had ended goes, and the match that goes on gets one.

## What lies on the machine

`host files OUT` copies out of the player's folders what the rules read, and nothing else: INI files, scripts, maps, and of the models the places of bones and the sizes. No pictures, no sounds, no films, no texts, and of the models no face: 240 MB. The program answers three paths, `/health`, its own lines and the lines of guests, and knows nothing that could hand out a file.

