# Hosting an evening

[The download](https://github.com/discordwell/generals-ts/archive/refs/heads/download.zip) is the page and the rooms in one folder (21 MB as a ZIP, most of it maps of our own). Whoever starts it needs no account and nothing installed: where
Node.js 22 or later is missing the start file fetches it from nodejs.org into the folder (38 to 59 MB, once, behind a key) and compares its checksum. To remove everything delete the folder.

- **Windows:** `host.cmd`. It is not signed, so Windows asks before it starts what came from the internet: Run, or More info and Run anyway. When the firewall asks about Node.js, allow it, or nobody gets in by the house or the router. That can take the rights of an administrator; T should need none.
- **macOS:** `sh host.sh` in Terminal. A double click on `host.command` works too, but macOS stops it once: System Settings, Privacy & Security, Open Anyway.
- **Linux:** `sh host.sh`

Each night GitHub's own machines fetch it as a stranger does and start it without Node.js, from a folder with blanks, brackets and other letters in its name: Windows 11 on ARM, Windows Server 2025, and Macs from Apple and Intel ([tools/guests.ts](../tools/guests.ts)).
They find made-up, empty copies of the game where Steam, its console, the EA app, The First Decade and the discs put it, and CrossOver, OneDrive and iCloud. Chrome, Edge, Firefox and Safari show the page there, up to where it asks for a real file, and a double click on Windows ends in Edge with the page. A guest who has only the link chooses Steam's usual folder there in Windows' own window: Chrome and Edge refuse it once, and find the game by the older way behind that. Nothing of the game is on these machines.
[What only a person can try](#what-nobody-has-tried) stands below.

It looks for the game by itself and opens the page with "Play Zero Hour", and a small "Play Generals" below it: [The game's files](#the-games-files).

The first room is there from the start. It is the host's as soon as he comes, whoever came before him, and its link is good until the program ends. The key 1 goes into it. The host plays at `localhost`, and "Copy link" in the room gives the link for the others.

| Key | |
|---|---|
| R | asks the router to open the port (UPnP, else NAT-PMP), and gives the link with the address from outside. The port closes at the end. After a crash it closes within an hour, but in routers that open ports only for ever it stays open until somebody closes it there. It says so when the router does not do it, or when the provider gives one address to several customers, so that nobody can be found by it |
| T | fetches Cloudflare's program `cloudflared` (20 to 56 MB, once) and lets it make a tunnel, with an `https` address. It asks nothing of the router |
| C | copies the link that is good for most |
| P | opens the page, without a room |
| Y | opens [the check](#are-you-ready) of this computer, which gives a link with which your guests check theirs |
| N | one more room, and copies its link |
| G | the links are for the first game, Generals, or again for Zero Hour |
| 1 to 9 | goes into a room |
| Q | ends it. The tunnel and the port close with it, and a running game is over |

Whoever has a tunnel or a web server of his own already gives its address behind the start file, `host.cmd play.example.org` or `sh host.sh play.example.org`, and the link has that one.

**When the program ends without Q**, by a crash, with its window or with the machine, start it again: a running game goes on at the same frame, the pages come back by themselves, and the links stay good. It needs the same port for that, and takes it. A tunnel is held by a process of its own, which waits ten minutes for the
program and ends with Q; after a restart of the machine T makes another one, with another address. An open port in the router is asked for again. The host's own page reads the game's files on from the same place. Until the game is over it is kept in `program/rooms`, with the names of the players and no address.

The rooms that players make by ONLINE in the game's menu are found there by everybody who has this page open. The links above lead to rooms that are not in that list, unless their host ticks "Online". With `--no-list` behind the start file there is no list. With `--no-page` it opens no page, and looks for the game only when you press P.

## The game's files

The program looks for both games, which may lie in different places, and stops at the first place where they are whole:

1. Where they were the last time.
2. **Windows:** what the registry knows of Electronic Arts' games, which is where the discs, The First Decade and the EA app write it, and the libraries of Steam.
   **macOS:** the libraries of Steam, and what its console has fetched into `steamapps/content` inside `Steam.AppBundle`. Then Spotlight, by the names of two archives.
   **Linux:** the libraries of Steam, also as Flatpak and Snap, and what its console has fetched. Then `locate`, where it is there.
3. Everywhere, with a bar that any key ends, and for a minute at most: what CrossOver, Whisky, PlayOnMac, Proton, Lutris, Heroic, Bottles and Wine keep, other disks, sticks and discs, a disk of Windows that Parallels shows, and the home folder. Likely folders come first.

It reads names and sizes, follows no link, and writes down where the games are in `program/games.json`. When it finds nothing the page asks for the folder. Whoever chooses another folder on the page keeps that one, and gets the one that was found when his own is gone.

**They never leave the machine.** A player who joins needs a copy of his own. The files have a server of their own beside that of the rooms, and it answers only when all of this is right (`tools/host/files.ts`):

- It listens at 127.0.0.1 alone, on a port that the system chooses anew at each start. It stands in no link, and no key opens it in the router or leads the tunnel to it. The address of the socket counts, and nothing that stands in the head of a request.
- `Host` is that address, so a foreign name that leads to 127.0.0.1 gets nothing. `Origin` is the page of this program, so no other page in the same browser gets anything.
- The path has a key of 256 bits, new at each start. Only when the program has ended without the key Q the next start takes the same one, since a page may still be open. It lies in `program/rooms` for that, where only this user can read it. The page gets it for a ticket at the end of the address that the program opens. A ticket is good for one page, the page takes it out of the address at once, and it keeps the key for its tab alone. A browser's history may still have the used ticket, which opens nothing. So a page that somebody opens by hand asks for the folder, and P opens one with the games.
- A file goes by its number in the list of what was found. No name and no path comes from whoever asks, a link that has taken the place of a file is refused, and there is nothing but reading.

`test/gamefiles.test.ts` has a test for each of these. With the right key in hand the running program was asked from the network, also where a firewall led the packets of a neighbour on to 127.0.0.1, through Cloudflare's tunnel and from foreign pages in the same browser, also by a name that leads to 127.0.0.1, and nothing came out. Another account on the same machine could read the ticket out of the list of running programs and be quicker than the browser. It then has the files, and the page stands there without them.

Tried: on Linux with the real games in Chromium and Firefox, invented folders for every place above (`test/findgames.test.ts`), and the usual ones on real Windows and Macs.

### A copy that is not as it should be

The page says in one line what is lacking and what to do, and lets whoever wants play all the same: an archive is missing, empty or only half there, which its own head says; only the archives were copied, without the folder `Data`; the texts are not there; Zero Hour lies there without Generals; the disk does not give a file; or the folder is a disc, in which the game is packed (`src/browser/page/whole.ts`).
In a room all need the same rules. Where somebody's differ the room says whose, and the host cannot start before he has left or put it right: a mod that changes rules, a version without the patch, or a folder without `Data/Scripts`. The language does not matter, and neither do mods that only bring texts, pictures or sounds. `node tools/guests/copies.ts FOLDER` makes such copies of a real one and says what comes of each.

## Are you ready?

**Y** in the window checks the computer of whoever hosts, and then "Copy link for your guests" gives the link of the room with the check in it. Send that some days before the evening. A guest finds his game, presses "Check my computer", and a minute later reads "You are ready." or what he can do: whether his game is whole and has the rules of the host,
whether his browser and his graphics card can draw it, whether a battle of 500 runs at full speed, and how far the way to the host is. The battle is the game itself, with his own files. Nothing of what it finds is sent anywhere.

The link works as long as the address does. One of the house or the router stays the same, and a tunnel has another one on the next evening.

## What nobody has tried

- Windows' warning before `host.cmd` and its question about the firewall, on a computer at home.
- The registry as the EA app and The First Decade themselves write it, and a folder that OneDrive has only in the cloud.
- On a Mac the question whether Terminal may look into a folder, Whisky and Parallels.
- A real copy in another language than English, or from before the patches.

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

- **"Tournament"** under "More" in the room sets what most want: the usual pro rules, or the set that is chosen already; a minute for whoever is gone and five in the whole game, and then he has lost; and who watches sees it 3 minutes later. The next room of this host is the same.
- **Who is where** stands in the window, and N makes a room for each match. A number goes into it, and there the host can watch as well as play.
- **How much later watchers see the game** is chosen by the host in the room, under "More", before the game: live, 1 or 3 minutes late, or off.
- **Recordings:** the players' pages send the recording of a game against others when it is decided and when it ends, and the longest one stays, in `recordings`, under the time and the names, whoever has won first. An order takes some 40 bytes, so an hour of eight busy players is about a megabyte, and a third of that goes over the line. Somebody opens
  one by "Saves", "Add" on the start page, and then LOAD REPLAY in the game.

## Larger pictures

"Graphics: Upscaled" shows larger pictures of the game, which come from GitHub ([enlarged-pictures.md](enlarged-pictures.md)). A guest from outside gets them from there and not over the host's line. For those in the same house the program fetches each one once, and keeps it in the folder `pictures` beside the start files: 10 to 40 MB for a battle, up to some 700 MB for all there are. It can be deleted at any time.

## How it is made

`node tools/host.ts build` checks the types, says which tests fail, writes `build/host`, starts it as a player does and lets two invented players give orders in a room for five seconds. `node tools/host.ts publish` puts that onto the branch `download` when its commit is on main. The branch has
one commit without a past, so the repository does not grow. Page and rooms are always of the same download, and nobody has to get a newer one. Node.js and `cloudflared` are not in it. Their versions and checksums stand in `tools/host/host.cmd`, `host.sh` and `tunnel.ts`.

The rooms run in a thread of their own, since whoever marks a text in a window of Windows halts the thread that writes there. So does the search, which then hands out the game's files. The rooms know nothing of these.
