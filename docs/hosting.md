# Hosting an evening

[The download](https://github.com/discordwell/generals-ts/archive/refs/heads/download.zip) is the page and the rooms in one folder (21 MB as a ZIP, most of it maps of our own). Whoever starts it needs no account and nothing installed: where
Node.js 22 or later is missing the start file fetches it from nodejs.org into the folder (38 to 59 MB, once, behind a key) and compares its checksum. To remove everything delete the folder.

- **Windows:** `host.cmd`. It is not signed, so Windows may warn: More info, Run anyway. When the firewall asks about Node.js, allow it, or nobody gets in by the house or the router. That can take the rights of an administrator; T should need none.
- **macOS:** `sh host.sh` in Terminal. A double click on `host.command` works too, but macOS stops it once: System Settings, Privacy & Security, Open Anyway.
- **Linux:** `sh host.sh`

Tried on Linux without Node.js, and an earlier version on a Mac. On Windows itself nobody has tried it yet: `host.cmd` runs under Wine, from a folder with blanks, brackets and other letters in its name, with a stand-in for Windows' own `certutil`, and without its firewall and its warning.

The first room is there from the start. It is the host's as soon as he comes, whoever came before him, and its link is good until the program ends. The host plays at `localhost`, and "Copy link" in the room gives the link for the others.

| Key | |
|---|---|
| R | asks the router to open the port (UPnP, else NAT-PMP), and gives the link with the address from outside. The port closes at the end. After a crash it closes within an hour, but in routers that open ports only for ever it stays open until somebody closes it there. It says so when the router does not do it, or when the provider gives one address to several customers, so that nobody can be found by it |
| T | fetches Cloudflare's program `cloudflared` (20 to 56 MB, once) and lets it make a tunnel, with an `https` address. It asks nothing of the router |
| C | copies the link that is good for most |
| P | opens the page |
| N | one more room, and copies its link |
| G | the links are for the first game, Generals, or again for Zero Hour |
| 1 to 9 | goes into a room |
| Q | ends it. The tunnel and the port close with it |

Whoever has a tunnel or a web server of his own already gives its address behind the start file, `host.cmd play.example.org` or `sh host.sh play.example.org`, and the link has that one.

The rooms that players make by ONLINE in the game's menu are found there by everybody who has this page open. The links above lead to rooms that are not in that list, unless their host ticks "Online". With `--no-list` behind the start file there is no list.

## Which way

| | House | Router | Tunnel |
|---|---|---|---|
| Who gets in | the same network, also a VPN that players share | everybody | everybody |
| Address | `http` | `http` | `https` |
| The browser of a guest keeps his name, options, saves and folder | no | no | this evening, since the next link is another one |
| What stands in the link | an address of the house | the address of the host's line | nothing of the host |

Without `https` everything else works: the folder, sound, full screen, the mouse, the clipboard. Browsers may ask before they open such a page of the internet. A recording can then be saved at the end of the game, and the host gets it anyway.

The tunnel, measured for 15 minutes with two rooms of eight players: from an order to its frame 75 ms in the middle and 164 in 99 of 100 cases, the longest 230, and no line was cut. On one machine without a tunnel it was 31 and 52. By its [documentation](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/) Cloudflare promises nothing for tunnels without an account,
means them for testing and development, and lets 200 requests through at once. A player has three open, so about 60 people should fit; that many have not been tried. Others that need no account, each measured once, for half a minute to a minute with eight players, where Cloudflare's had 80 and 114 ms:
pinggy 128 and 177, serveo 155 and 201, both with a warning before the page and the host's address in the link; localhost.run 306 and 9162, which cannot be played.

## A tournament

- **Who is where** stands in the window, and N makes a room for each match. A number goes into it, and there the host can watch as well as play.
- **How much later watchers see the game** is chosen in the room, by its host, before the game: "Watch live", 1 or 3 minutes late, or off.
- **Recordings:** the players' pages send the recording of a game against others when it is decided and when it ends, and the longest one stays, in `recordings`, under the time and the names, whoever has won first. An order takes some 40 bytes, so an hour of eight busy players is about a megabyte, and a third of that goes over the line. Somebody opens
  one by "Saves", "Add" on the start page, and then LOAD REPLAY in the game.

## How it is made

`node tools/host.ts build` checks the types, runs all tests, writes `build/host`, starts it as a player does and lets two invented players give orders in a room for five seconds. `node tools/host.ts publish` puts that onto the branch `download` when its commit is on main. The branch has
one commit without a past, so the repository does not grow. Page and rooms are always of the same download, and nobody has to get a newer one. Node.js and `cloudflared` are not in it. Their versions and checksums stand in `tools/host/host.cmd`, `host.sh` and `tunnel.ts`.

The rooms run in a thread of their own, since whoever marks a text in a window of Windows halts the thread that writes there.
