# Running a relay

A relay hands out the page and holds the rooms in which players meet ([Playing against each other](multiplayer.md)). Each player opens the files of their own copy of the game; none of them come here.

It needs Linux or macOS, git, and Node 24 or later. A machine with two processors and 4 GB is plenty. In a clone of this repository:

```
node tools/relay.ts 8080              builds the page, and hands it out with the rooms on port 8080. Until it is ready it answers "Starting"
node tools/relay.ts install 8080      the same as a service of systemd for this user, without root: it starts with the machine and again after a fault
node tools/relay.ts update            gets the newest version, builds it and tries it, and hands it out from then on
```

- **HTTPS** is the work of a web server or tunnel before it, which has to let WebSockets pass and to send the original `Host`. If it runs on the same machine add `--proxy`: then nobody else reaches the port, and whoever comes is told apart by `x-forwarded-for`.
- **An update ends no game.** Each version runs in a process of its own from `build/relay/COMMIT`. The link of a room begins with the sign of its version, so whoever follows it gets the program that the others have. Whoever opens
  the page gets the newest version. One that was replaced still makes rooms for pages that are open, for two hours at most, and ends with its last room. A version that does not build or does not start changes nothing. `update COMMIT` goes to any version, also back. When `tools/relay.ts` itself has changed the service starts again
  as soon as there is no room.
- **After a crash** the service starts again within seconds. Its rooms are gone, and the pages say so.
- **The log** is `build/relay/log`, one line an hour: rooms, players, watchers, processor, memory, megabytes. No names, no addresses, no codes of rooms. It keeps the last megabyte or two. `/health` says the same at any moment.
- **Limits**: 8 rooms from one address, 500 in all. When memory or processor run short there are no new rooms, and those that run go on. A room without anybody ends after ten minutes, any room after a day.
- Remove it with `systemctl --user disable --now generals-relay`, and the folder.
