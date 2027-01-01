# Running a relay

A relay hands out the page and holds the rooms in which players meet ([Playing against each other](multiplayer.md)). Each player opens the files of their own copy of the game; none of them come here.

For an evening there is [something smaller](hosting.md). This one runs all year.

It needs Linux or macOS, git, and Node 24 or later. Two processors and 4 GB bear about 200 rooms of eight players. In a clone of this repository:

```
node tools/relay.ts 8080              builds the page, and hands it out with the rooms on port 8080. Until it is ready it answers "Starting"
node tools/relay.ts install 8080      the same as a service of systemd for this user, without root: it starts with the machine and again after a fault
node tools/relay.ts update            gets the newest version, builds it and tries it, and hands it out from then on
```

- **HTTPS** is the work of a web server or tunnel before it, which has to let WebSockets pass and to send the original `Host`. If it runs on the same machine add `--proxy`: then nobody else reaches the port, and whoever comes is told apart by `x-forwarded-for`. Without that all guests count as one address, whose limits they share. The log and `/health` say so as soon as the first ones have come: "Everybody comes from one address."
- **A referee** plays along in games with the engine in Rust when `--referee=8200` says at which port of this machine it is: [multiplayer.md](multiplayer.md#the-engine-in-rust).
- **ONLINE** in the game's menu shows the rooms here whose hosts want to be found. With `--no-list` there is no list, and only a link leads into a room.
- **An update ends no game.** Each version runs from `build/relay/COMMIT` in processes of its own, one for each processor. The link of a room begins with the sign of its version, so whoever follows it gets the program
  that the others have. Whoever opens the page gets the newest version. One that was replaced still makes rooms for pages that are open, for two hours at most, and ends with its last room. A version changes nothing when
  it does not build, does not start, or when two invented players behind its own `tools/relay.ts` do not get the same in a game of five seconds, and the log says why. `update COMMIT` goes to any version, also back. When `tools/relay.ts` or `door.ts` has
  changed the service starts again as soon as there is no room.
- **After a crash**, of a process, of all of it or of the machine, the service starts again within seconds, and the games that were running go on at the same frame. Each has a file in `build/relay/COMMIT/build/rooms` as long as it runs, with the names of its players and no address, which only this user can read.
  An older version comes back for its own games. Rooms between two games stand again too, for an hour. Beside each game lie the states of its last five minutes, when its engine can give them. Games with which a process ends three times as soon as it has started are given up, and files of more than a day are deleted.
- **One relay in a clone at a time**: a second one ends at once and says so. It hears of updates at a socket in `/run/user`, or in `build/relay` where there is no such folder, and makes that anew when it is lost.
  An `update` that finds a relay which does not answer changes nothing and ends with an error.
- **The log** is `build/relay/log`, one line an hour: rooms, players, watchers, processor, memory, megabytes. No names, no addresses, no codes of rooms. It keeps the last megabyte or two. `/health` says the same at any moment.
- **What a game costs.** A room of eight takes 0.7 % of a processor, 2 MB of memory for each hour, and 30 KB a second down to its players. Each of them sends less than 3 KB a second and gets less than 4, with the heads of all layers.
  `node tools/relay/load.ts` plays with as many as you like.
- **What the list costs.** With 200 rooms, ten people a second who come or go, and 1000 who look, no more of the processor than without those who look: what they add could not be measured. Each of them gets 19 KB at first and 0.9 KB a second after that,
  and next to nothing while nothing happens. `node tools/relay/load.ts ADDRESS --lookers 1000 --rooms 200` measures it.
- **Limits**: 24 rooms and 120 players from one address. When memory or processor run short there are no new rooms, and those that run go on. A room without anybody ends after ten minutes, any room after a day.
- **Who comes too late** reads on the start page that the room is full, locked or gone, or that a match is on and they can watch, before the page loads the game. It asks again every 20 seconds.
- Remove it with `systemctl --user disable --now generals-relay`, and the folder.
