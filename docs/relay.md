# Running a relay

A relay hands out the page and holds the rooms in which players meet ([Playing against each other](multiplayer.md)). Each player opens the files of their own copy of the game; none of them come here.

For an evening at home there is [something smaller](hosting.md), and for one with sixty-four players [one command for all four machines](evening.md). This one runs all year.

It needs Linux or macOS, git, and Node 24 or later. **One processor, 1 GB of memory and 2 GB of the disk** are enough for sixty-four people in one room and eight rooms of eight beside it. An hour of that with an update in the middle took 10 to 30 % of the processor (4.3 GHz) and 170 MB,
415 while the update ran and 260 after it, and went through with 600 MB too. Nobody's line broke, and the longest wait for a packet in the minute of the update was 116 ms, as in the minutes before and after. An empty house takes 80 MB, each version that still has rooms half as much more, and 230 MB of the disk. Two processors and 4 GB bear about 200 rooms of eight.

In a clone of this repository:

```
node tools/relay.ts 8080              hands out the page with the rooms on port 8080. Until it is ready it answers "Starting"
node tools/relay.ts install 8080      the same as a service of systemd for this user, without root: it starts with the machine and again after a fault
node tools/relay.ts update            gets the newest version whose page is built, tries it, and hands it out from then on
```

- **Where the page is built.** Not on your machine, as a rule. The branch `built` is the newest commit in which a game has begun in a test, and `stable` the last one with which whole evenings were played. For both a worker builds the page and tries it, for `stable` at once and for `built` each half hour, and what the
  commit does not have itself lies on the branch `page-built`, 8 to 10 MB ([tools/relay/ready.ts](../tools/relay/ready.ts)). `update`, or `update stable`, takes the newest of them, looks whether each file has the checksum that it had where it was built, and has two invented players try it once more.
  Call it each hour, by cron or a timer, and you have the newest version within an hour and a half: where there is no newer one it says so and does nothing. `update COMMIT` goes to any version, also back.
- **Where nobody has built it** it is built here: with `update COMMIT` for any other commit, and always in a copy of this repository with changes of your own. That takes a minute and a half of a processor and 800 MB for the time, and the packages of the repository.
- **HTTPS** is the work of a web server or tunnel before it, which has to let WebSockets pass and to send the original `Host`. If it runs on the same machine add `--proxy`: then nobody else reaches the port, and whoever comes is told apart by `x-forwarded-for`. Without that all guests count as one address, whose limits they share. The log and `/health` say so as soon as the first ones have come: "Everybody comes from one address."
- **A referee** plays along in games with the engine in Rust when `--referee=8200` says at which port of this machine it is: [multiplayer.md](multiplayer.md#the-engine-in-rust). It works out the whole game, so a relay has one for each processor at once (the program itself takes four, or `most=`), and a game that begins when all are taken has none.
- **Machines that play for a room** ([hosted.md](hosted.md)) cost whoever runs them more than all else here. With `--machines=...` every room can have one. Add `--pass=FILE`, with a word of 16 letters or more in it, and only a room whose host has that word gets one: give him the address `https://NAME/#pass=WORD`. His page takes the word out of the address at once and says it for each room that he makes.
- **ONLINE** in the game's menu shows the rooms here whose hosts want to be found. With `--no-list` there is no list, and only a link leads into a room.
- **An update ends no game.** Each version runs from `build/relay/COMMIT` in processes of its own, one for each processor. The link of a room begins with the sign of its version, so whoever follows it gets the program
  that the others have. Whoever opens the page gets the newest version. One that was replaced still makes rooms for pages that are open, for two hours at most, and ends with its last room. A version changes nothing when
  it does not build, does not start, or when two invented players behind its own `tools/relay.ts` do not get the same in a game of five seconds, and the log says why. When `tools/relay.ts` or `door.ts` has changed the service starts again as soon as there is no room.
- **After a crash**, of a process, of all of it or of the machine, the service starts again within seconds, and the games that were running go on at the same frame. Each has a file in `build/relay/COMMIT/build/rooms` as long as it runs, with the names of its players and no address, which only this user can read.
  An older version comes back for its own games. Rooms between two games stand again too, for an hour. Beside each game lie the states of its last five minutes, when its engine can give them. Games with which a process ends three times as soon as it has started are given up, and files of more than a day are deleted.
- **A second relay** goes on with the rooms when the machine of the first one dies, and the first one with those of the second. Both run the same version, each on a machine of its own, and have the same file with 32 letters or more that nobody can guess:

  ```
  node tools/relay.ts 8080 --proxy --key=FILE --first=https://A      at B, which is started first
  node tools/relay.ts 8080 --proxy --key=FILE --second=https://B     at A, whose links are given away
  ```

  All that A writes down of its rooms goes to B as well ([tools/relay/twin.ts](../tools/relay/twin.ts)). A page of A knows B, and when nothing has come from A for three seconds it knocks there too. B lets nobody in as long as A says that its people are there. When A is silent, or has lost them itself, as when only the web server before it is dead, the rooms stand again at B as soon as more than half of those who were in them have knocked,
  or one of them after 20 seconds: with three players the game went on after some 4 seconds. An A that comes again asks B first and gives way, and from then on it stands by for B: all that B writes down goes to A, and when B dies the rooms come back. A number that goes up each time says which of the two is right when both have a room. Whoever loads his page anew meanwhile gets it from his own browser ([tools/relay/keeper.js](../tools/relay/keeper.js)), at the same address and with all that he had chosen, and what it lacks from B. That needs `https`.
  Whoever opens the link for the first time needs one with the address of B, and "Copy link" gives that then. Where the address of A is a name that you can lead to another machine, lead it to B, whose web server has to know it too: B answers to any name, and the old links are good again. Machines that play matches with Anti-maphack are named to both relays, with the same key.
- **A name that only leads to the relay.** People may come by a name whose web server stands on another machine and passes everything on, for one evening or for good. Each order would take that longer way, and when that server dies so would all games. So the relay can be told both addresses:

  ```
  node tools/relay.ts 8080 --proxy --own=https://A --name=https://NAME
  ```

  The page comes from NAME and opens its lines at A, and the links that are given away have NAME. When the server of the name dies in a match nobody notices, and whoever loads his page anew then gets it from his own browser and from A. Who does not get to A plays by way of NAME. Two relays both get `--name`, and each its own address as `--own`.
  All who load the page by NAME come to A from the one address of that server. So A looks up where NAME leads, and whoever comes from there is the one whom that server names in `x-forwarded-for`, which it has to send. The certificate of A is its own matter, and the server of the name may send either of the two as `Host`.
- **One relay in a clone at a time**: a second one ends at once and says so. It hears of updates at a socket in `/run/user`, or in `build/relay` where there is no such folder, and makes that anew when it is lost.
  An `update` that finds a relay which does not answer changes nothing and ends with an error.
- **The log** is `build/relay/log`, one line an hour: rooms, players, watchers, processor, memory, megabytes. No names, no addresses, no codes of rooms. It keeps the last megabyte or two. `/health` says the same at any moment, and where machines play for rooms for how many matches they have room, and for how many more now.
- **How it stands**, with its rooms, the people in them and the machines that play: `node tools/relay.ts look`, on its own machine and for its own user, as JSON. Names are in that, so it is for no page that everybody can open.
- **A page of somebody else's beside it:** with `--side=47090` whatever begins with `/side/` is led to that port of this machine. So it has the same address and certificate.
- **What a game costs.** A room of eight takes 0.7 % of a processor, 2 MB of memory for each hour, and 30 KB a second down to its players. Each of them sends less than 3 KB a second and gets less than 4, with the heads of all layers.
  `node tools/relay/load.ts` plays with as many as you like.
- **What a game of 64 costs.** 6 % of a processor, 240 MB of memory and 32 MB of the disk after half an hour, with the state of the game kept each minute (6 MB here), and 1.1 Mbit/s each way. Each player sends and gets some 2 KB a second. When the host ends the match all are in the room
  within a second. Measured with invented players on the same machine, without TLS: `node tools/relay/load.ts ADDRESS --players 64 --seconds 1800 --states 6 --orders 1.2 --end`.
- **What the list costs.** With 200 rooms, ten people a second who come or go, and 1000 who look, no more of the processor than without those who look: what they add could not be measured. Each of them gets 19 KB at first and 0.9 KB a second after that,
  and next to nothing while nothing happens. `node tools/relay/load.ts ADDRESS --lookers 1000 --rooms 200` measures it.
- **How many people it takes.** With 400 in its rooms for each processor it makes no new ones; `--people=200` says another number. Whoever wants a room then reads that this server has none now, and how one hosts on one's own computer, with a link to [the download](hosting.md). Rooms that are there notice nothing, and who has their link gets in. Of the people from one address no more than 24 count for that number, so that two with nothing but open lines do not shut everybody else out.
  Fifty rooms of eight take a third of a processor of 4.2 GHz, 340 MB of memory, and 10 Mbit/s down and 8 up, with a state of 1 MB of each game each minute; an order then counts after 4 ms, and after 33 in one of a hundred cases, beside the way there and back. With a hundred rooms these are 5 and 350 ms: it is the processor that runs short first. Half a processor of 3.2 GHz and 512 MB bear twenty-five rooms as well, with 150 MB, and stumble at seventy-five: `--people=200` there.
- **Limits**: 24 rooms, 120 players and 256 MB from one address. When memory or processor run short there are no new rooms either, and those that run go on. Above 1 GB a room has to go, one of whoever takes the most with all of his together. A room without anybody ends after ten minutes, one in whose match all have lost their line after two hours, or 35 minutes where a machine plays it, and any room after a day.
- **Who comes too late** reads on the start page that the room is full, locked or gone, or that a match is on and they can watch, before the page loads the game. It asks again every 20 seconds.
- Remove it with `systemctl --user disable --now generals-relay`, and the folder.
