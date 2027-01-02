# Hosting an evening

[The download](https://github.com/discordwell/generals-ts/archive/refs/heads/download.zip) of Generals Unlimited is the page and the rooms in one folder (some 80 MB as a ZIP). Whoever starts it needs no account and nothing installed: where
Node.js 22 or later is missing the start file asks for a key, then fetches it from nodejs.org into the folder (38 to 59 MB, once) and compares its checksum. It runs on Windows 10, macOS 13.5, a Linux from 2019, and whatever is newer. To remove everything delete the folder.

- **Windows:** `host.cmd`, which Windows may show as `host`, a Windows Command Script (`host.command` and `host.sh` beside it are for the others). It is not signed, so Windows asks before it starts what came from the internet: Run, or More info and Run anyway. When the firewall asks about Node.js, allow it, or nobody gets in by the house or the router. That can take the rights of an administrator; T should need none.
- **macOS:** `sh host.sh` in Terminal. A double click on `host.command` works too, but macOS stops it once: System Settings, Privacy & Security, Open Anyway. When macOS asks whether Terminal may open files in a folder or on a disk, allow it: the program and your game may lie there.
- **Linux:** `sh host.sh`

Each night GitHub's own machines fetch it as a stranger does and start it without Node.js, from a folder with blanks, brackets and other letters in its name: Windows 11 on ARM, Windows Server 2025, and Macs from Apple and Intel ([tools/guests.ts](../tools/guests.ts)).
They find made-up, empty copies of the game where Steam, its console, the EA app, The First Decade and the discs put it, and CrossOver, OneDrive and iCloud. Chrome, Edge, Firefox and Safari show the page there, up to where it asks for a real file, and a double click on Windows ends in Edge with the page. A guest who has only the link chooses Steam's usual folder there in Windows' own window: Chrome and Edge refuse it once, and find the game by the older way behind that. Nothing of the game is on these machines.
[What only a person can try](#what-nobody-has-tried) stands below.

What goes wrong in the program while the games go on stands in `program/faults.log` and not in the window, which may be on film.

It looks for the game by itself and opens the page with "Play Zero Hour", and a small "Play Generals" below it: [The game's files](#the-games-files). When it has found nothing the page says so, and has the button "Find my game". Where no browser opens by itself the window shows the address to open.

The first room is there from the start. It is the host's as soon as he comes, whoever came before him, and its link is good until the program ends. The key 1 opens it in the browser, where the host presses Join. The host plays at `localhost`, which is no link for anybody else: "Copy link" in the room gives the right one, and so does this window. When everybody has chosen an army the others press Accept, and then the host presses Play Game. After a match he finds who won and how long it was under More, Results, and can save all of the evening as one file ([its form](hosted.md#what-stays-of-a-match)).

| Key | |
|---|---|
| T | fetches Cloudflare's program `cloudflared` (20 to 56 MB, once) and lets it make a tunnel, with an `https` address. It asks nothing of the router, and nothing in the link says who or where you are |
| R | asks the router to open the port (UPnP, else NAT-PMP), and gives the link with the address from outside. That is the address of your line: whoever sees the link, as in a film of your screen, can aim at it. So take T when you stream. The port closes at the end, also when the window is closed in the middle of a game. After a crash it closes within an hour or as soon as the program starts again; in routers that open ports only for ever it is that start which closes it. It says so when the router does not do it, or when the provider gives one address to several customers, so that nobody can be found by it |
| C | copies the link that is good for most |
| H | hides the links in this window, for whoever films his screen, or shows them again |
| P | opens the page without a room, to play alone |
| Y | opens [the check](#are-you-ready) of this computer, which gives a link with which your guests check theirs |
| N | one more room, and copies its link |
| G | the links are for the first game, Generals, or again for Zero Hour |
| 1 to 9 | goes into a room |
| Q | ends it. The tunnel and the port close with it, and a running game is over |

Whoever has a tunnel or a web server of his own already gives its address behind the start file, `host.cmd play.example.org` or `sh host.sh play.example.org`, and the link has that one. It should say in `x-forwarded-for` who comes, as web servers and most tunnels for pages do. Else all guests have one address here: together they get 400 lines, which are some 60 guests with a few pages on their way, and somebody who was kept out for good comes in again with another browser. The window says so as soon as it is noticed.
Where it does not say so only the pages that this program has opened count as those of the host, and not one that he has opened by hand.

**When the program ends without Q**, by a crash, with its window or with the machine, start it again: a running game goes on at the same frame, the pages come back by themselves, and the links stay good. It needs the same port for that, and takes it. A tunnel is held by a process of its own, which waits ten minutes for the
program and ends with Q; after a restart of the machine T makes another one, with another address. An open port in the router is asked for again. The host's own page reads the game's files on from the same place. Until the game is over it is kept in `program/rooms`, with the names of the players and no address.

**When the machine has slept**, as a laptop does whose lid was shut, all rooms and games are still there, and go on as soon as the players' pages have come back. The time that it slept counts against nobody.

The rooms that players make by ONLINE in the game's menu are found there by everybody who has this page open. The links above lead to rooms that are not in that list, unless their host ticks "Online". With `--no-list` behind the start file there is no list. With `--no-page` it opens no page, and looks for the game only when you press P.

## When somebody cannot get in

| What a guest sees | What helps |
|---|---|
| The page does not open for somebody who lives elsewhere | "Link in this house" works only in the house. Press T, and send the new link |
| The page does not open for somebody in the same house | The firewall of the host's computer lets nobody in. On Windows: Windows Security, Firewall & network protection, Allow an app through firewall, Node.js. Or press T, which needs none of that. And from macOS 15 on a guest's Mac asks whether Chrome or Firefox may look into the local network: System Settings, Privacy & Security, Local Network. Safari needs no such leave |
| The page does not open by a link of T | A new address is known everywhere only after some seconds: try again in a minute. When T was pressed again, or the computer was started again, there is a new link |
| "This room is gone. Ask for a new link." | The program was ended with Q and started again, or the host has given the room another link. Send the one that the window shows now |
| "This game runs on a computer, not on a phone or a tablet." | The link was opened on a phone. Send link, below that line, or Copy link where the phone has no window for that, takes it along to the computer |
| The browser warns that the page is not secure | The links of the house and of R begin with `http`. So names and chat can be read on the way, and none of the game's files go over it. Guests can go on all the same, or you press T: that link begins with `https` |
| All are in the room, and the host cannot start | The chat of the room says whose page or game is another one, and what to do about it |

## What the host can do while it runs

- **Players**, beside the link in the room, and with the Escape menu in the game: who is there and how far his line is. Each can mute one of the others there, or all. The host can remove somebody, also out of a running game, keep him out for good, hide his name (then everybody sees "Player 12"), lock the room, and give it a new link: with the old one nobody new comes in. **Make host** gives somebody else all of these buttons, and each of the two stands in when the other is gone.
- **More than eight players:** choose one of our [large maps](playing.md#rules-and-maps), or a number under More, Players, up to 64. The link stays the same. Everybody stands in one list then, each at the place of his number, and nobody chooses a color or a place on the map. **Starts in** lets all see how long it is until then, **Fill with computers** takes the free places, **Teams** puts those together who stand beside each other on the map, and a click on "Waiting for 12: Fred, Ann and 10 more" marks them. 24 more can watch. These rooms play by the rules Optimized with the engine in Rust, so everybody needs a browser from 2022 or later; the chat names whoever has an older one.
- **Not ready: Fred and 3 more**, in the room: with **Start without them** the match begins, and they watch it and have their places again behind it.
- **Back to 21:00**, with the Escape menu in the game and under More in the room: when something has gone wrong with a match it goes on from a full minute before, with everybody at his old place. Once more, and it is a minute earlier. When the engines of most have ended with an error at the same moment it happens by itself.
- **Save this battle**, with the Escape menu in the game: a file with which the same people go on another day. Then, in a new room: More, **Go on with a saved battle**. Everybody has his army again by his name, and computers play for those who do not come. In a room for more than eight, whoever comes with a new browser presses **Play** first and then writes the name that he had. Keep this program too: only the same version can open the file ([more](multiplayer.md#another-day)).
- **End match**, with the Escape menu in the game: it is over for all, and everybody sees the score. If that was a mistake, Back to 21:00 is under More in the room.
- **Shift and P** in a match of more than eight players: the host alone stops the clock, twice in a match and for three minutes at most.
- **Yes, that is Fred**, at the upper edge of the picture, when somebody who was playing comes from another computer and says so on the start page: he has his army back then. Ask him first, by a question that only he can answer.
- **Copy my own link**, under More, for his own place on another computer. Whoever has this link is him, so it is not for the others.
- **Hide link**, under More, for whoever films his screen: the address of the page no longer shows the room, and Copy link works as ever. The key H does the same in the window of this program.
- **Side matches**, under Players: whoever is out of a match reads how long he has lasted, and can play another one with the others who are out, beside this one. It begins by itself when two are there, and he keeps his place here. When your match is over they all read that the next one starts in two minutes, and nobody is taken out of his. You see how many play so, and can switch it off.
- **Latecomers take over a computer's army**, under More, ticked by itself with more than eight players: whoever opens the link when the match is on can have one of its three largest armies of computers. It is never that of somebody who may come back.
- **Watching**, under More: how many minutes later those who watch see the match. Whoever has lost can choose it for himself in the corner, unless the room plays with the older engine.
- **Stream window**, under More, where a machine plays the match for all: an address for your streaming program that shows who leads, the list and the whole map from above, as late as you choose ([streaming.md](streaming.md)).

**When the computer does other things too,** such as filming, or a battle is too much for it, the host's own pictures give way: they come up to a quarter of a second apart. So it is for everybody who plays with others, and nobody's computer holds up the others: [How old may a computer be](#how-old-may-a-computer-be).

Measured with the engine in Rust on two threads, on a machine with eight processors that had to draw with them too, against six hard computers, with programs beside it that take a whole processor each. One match in each column, 20 seconds in each row:

| Programs beside it | Second to sixth minute: pictures a second for the host, frames for the other player | From the 14th minute on, some 520 units |
|---|---|---|
| none | 30, 30 | 25 to 28, 30 |
| 4 | 30, 30 | 19, 30 |
| 8 | 30, 30 | 15, 28.5 |
| 16 | 28, 30 | 12, 23.5 |
| 32 | 27, 30 | not measured |

A graphics card that another program takes half of was not measured.

What is behind it says [Playing against each other](multiplayer.md#going-back).

## Who runs the match

Among two to eight players each computer works the whole match out, and the host's has no more to do than the others'. So anybody who changes his page could see the whole map. **Anti-maphack**, under "More" in the room, is against that: then this program plays the match for all, and sends each only what he can see. All read below it "The host plays too and could see everything." The box is there when the program has found your game by itself, and for up to sixteen armies. With more than eight players it will be this program that plays the match for all, without anybody choosing it, as soon as that is switched on ([hosted.md](hosted.md#which-rooms-have-it)): the room then says "Runs on Fred's computer", and the guests' computers only show what they are told. For the host that means:

- **Nothing to install.** The program plays in threads of its own, whatever his page does: he may load it again, or close it.
- **His computer carries the match.** Sixteen armies have room on one with eight processors, sixty-four that all think do not: [what was measured](hosted.md#the-download).
- **When the program ends** without Q in the middle of such a match, start it again, as with any other: the match lies beside the rooms, and goes on. With twelve players, one trial, all stood still for 17 seconds, where a match that each computer works out stood still for 6.
- It needs the game's folder, which it finds by itself. Where it has not, and he chooses the folder on the page, his page plays the match, and has to stay open.

## The game's files

The program looks for both games, which may lie in different places, and stops at the first place where they are whole:

1. Where they were the last time.
2. **Windows:** what the registry knows of Electronic Arts' games, which is where the discs, The First Decade and the EA app write it, and the libraries of Steam.
   **macOS:** the libraries of Steam, and what its console has fetched into `steamapps/content` inside `Steam.AppBundle`. Then Spotlight, by the names of two archives.
   **Linux:** the libraries of Steam, also as Flatpak and Snap, and what its console has fetched. Then `locate`, where it is there.
3. Everywhere, with a bar that any key ends, and for a minute at most: what CrossOver, Whisky, PlayOnMac, Proton, Lutris, Heroic, Bottles and Wine keep, other disks, sticks and discs, a disk of Windows that Parallels shows, and the home folder. Likely folders come first.

It reads names, sizes and the first eight bytes of each archive, follows no link, and writes down where the games are in `program/games.json`. A copy with a broken archive counts only when there is no whole one. When it finds nothing the page asks for the folder, which may be [one of these](playing.md#where-is-it). Whoever chooses another folder on the page keeps that one, and gets the one that was found when his own is gone.

**They never leave the machine.** A player who joins needs a copy of his own. The files have a server of their own beside that of the rooms, and it answers only when all of this is right (`tools/host/files.ts`):

- It listens at 127.0.0.1 alone, on a port that the system chooses anew at each start. It stands in no link, and no key opens it in the router or leads the tunnel to it. The address of the socket counts, and nothing that stands in the head of a request.
- `Host` is that address, so a foreign name that leads to 127.0.0.1 gets nothing. `Origin` is the page of this program, so no other page in the same browser gets anything.
- The path has a key of 256 bits, new at each start. Only when the program has ended without the key Q the next start takes the same one, since a page may still be open. It lies in `program/rooms` for that, where only this user can read it. The page gets it for a ticket at the end of the address that the program opens. A ticket is good for one page, the page takes it out of the address at once, and it keeps the key for its tab alone. A browser's history may still have the used ticket, which opens nothing. So a page that somebody opens by hand asks for the folder, and P opens one with the games.
- A file goes by its number in the list of what was found. No name and no path comes from whoever asks, a link that has taken the place of a file is refused, and there is nothing but reading.

`test/gamefiles.test.ts` has a test for each of these. With the right key in hand the running program was asked from the network, also where a firewall led the packets of a neighbour on to 127.0.0.1, through Cloudflare's tunnel and from foreign pages in the same browser, also by a name that leads to 127.0.0.1, and nothing came out. Another account on the same machine could read the ticket out of the list of running programs and be quicker than the browser. It then has the files, and the page stands there without them.

Tried: on Linux with the real games in Chromium and Firefox, invented folders for every place above (`test/findgames.test.ts`), and the usual ones on real Windows and Macs.

### Copies of the game, as people have them

You do not have to change anything in your copy. When something is not as it should be, the page says so in one line under the buttons, with what to do, and you can play all the same if the game starts.

| Copy | Plays | What the page says | In a room with a plain copy |
|---|---|---|---|
| Steam, with both games, with Zero Hour alone, or in the parts that its console fetches | yes | | yes |
| The EA app, The First Decade, the discs with the last patch | yes | | yes |
| Names of files in capitals or small letters, folders in other alphabets, a copy on a Mac from Windows with its `._` files | yes | | yes |
| German, French, Spanish, Italian, Korean, Chinese, Brazilian, Polish, and the Russian and Arabic that players have made; two languages beside each other | yes, in the language that is not English | | yes |
| Hotkeys, a wider control bar, other pictures, sounds or texts | yes, with them | | yes |
| A camera mod, or any archive or file with other rules or models | yes, without it | Without your mod: NAME. [Use it] | yes: also once he uses it, it is left out there unless all have the same |
| Another game on top, with units of its own | yes, without it | Without your mod: NAME. [Use it] | yes: also once he uses it, it is left out there unless all have the same |
| Old archives that are kept in a folder inside | yes, without them | Without your mod: FOLDER/NAME. [Use it] | yes |
| Zero Hour without its last patch | yes | To a guest: Your Zero Hour seems to lack its last patch, 1.04, which this room needs. | no: NAME has a mod or an old version. Everybody needs the plain Zero Hour 1.04. |
| The first game without its last patch | yes | | yes |
| Zero Hour without Generals | no | Zero Hour needs Generals too. Install it, or choose the folder in which both lie. | |
| Generals alone | its missions and skirmishes | Only Generals is here. You can play its missions and skirmishes. Multiplayer needs Zero Hour. | no: This room plays Zero Hour, and only Generals was found. Choose the folder with Zero Hour. |
| The archives alone, without the folder `Data` | it starts, but in a skirmish computer players do nothing, and it has no end | Missing: the folder Data. Copy the whole folder of the game, not its archives alone. | no, as above |
| An archive that is half there or empty | without half of the pictures it starts, without half of the models it stops at the first one that is not there | Damaged: NAME. Install the game again, or let Steam check its files. | |
| No texts | no | Missing: the texts, as in EnglishZH.big. Install the game again, or let Steam check its files. | |
| No sounds or speech | yes, silently | | yes |
| A file that the disk does not give, as in OneDrive when it is only in the cloud | no | Cannot read NAME. If the folder is in OneDrive or iCloud, set it to stay on this computer. | |
| An archive that is not there | no, but Generals when only one of Zero Hour's is gone | Missing: NAME. Install the game again, or let Steam check its files. | |
| Another folder | | No game in that folder. And where Steam keeps it on this system. | |
| A disc, or a folder with its archives for the installer | no | That is a disc, and the game is packed in it. Install it first, then choose its folder. On a Mac: Install it on a Windows PC, then copy both folders from there. | |

What an archive is its contents say and not its name, and so does the language (`src/browser/page/mods.ts`, `whole.ts`). A room compares the rules, the scripts of computer players, the buttons, and the models that are not the game's own (`src/engine/roomfiles.ts`). It says whose differ from the host's before the game, and the host cannot start until that is put right. Whoever plays with a mod and meets somebody without it starts again without it by himself, and comes back to his place within some seconds.

Maps, saved games and recordings of the old program come along when the folder `Command and Conquer Generals Zero Hour Data` in the documents is dropped onto the page, also when it has thousands of files. Hundreds of new maps are read once, at the next start, which says how far it has come.

A slow disk only takes longer: at 8 MB a second the first picture came after 6 seconds, the battle behind the menu after 78, and for the next minute nothing stood still for more than 0.4 seconds. A disk without room keeps nobody from playing or hosting, only the fetching of Node.js needs 200 MB, and the window says so.

Each line was tried on Linux with a real English copy that was made into the others: `node tools/guests/copies.ts FOLDER` makes them, by links, chooses each on the page and compares. `--game` lets a robot play a whole game with each, and `tools/guests/pair.ts` puts two of them into one room.
Whole games were played with the Rust engine, against an easy computer, with six of them: Steam's, the Korean, hotkeys with a wider control bar, and another game with its mod switched on, each won; the German and the one without the last patch, each given up after half an hour. The copies that only have other names or places hold the same files as these, and were only started.

## Are you ready?

**Y** in the window checks the computer of whoever hosts, and then "Copy link for your guests" gives the link of the room with the check in it. Send that some days before the evening. A guest finds his game, presses "Check my computer", and a minute later reads "You are ready." or what he can do: whether his game is whole and has the rules of the host,
whether his browser and his graphics card can draw it, whether a battle of 500 runs at full speed, and how far the way to the host is. The battle is the game itself, with his own files. Nothing of what it finds is sent anywhere.

The link works as long as the address does. One of the house or the router stays the same, and a tunnel has another one on the next evening.

## How old may a computer be

Nobody's computer holds up the others, however old it is: one second of the match takes one second for all, unless more than half of the computers in the room are too slow for it. What an old one decides is how its own player fares. So it is for eight who are at war for a quarter of an hour, by [an emulated laptop](old-laptop.md#in-a-room) with two processors and no measured graphics card, one run each:

| Of a guest's computer one processor is | Up to eight players, where each computer works the match out | Where a machine plays the match for all ([Anti-maphack](hosted.md)) | What you may say to him |
|---|---|---|---|
| a laptop's of 2018, such as an Intel i3-8130U (Geekbench 6: [1,141](https://www.cpu-monkey.com/en/benchmark-intel_core_i3_8130u-geekbench_6_single_core) for one core) | On a map for eight of the game's own he is with the others all the time, with 46 to 60 pictures a second. On Meridian, our largest, for nine minutes, and then now and then with a few pictures a second and up to ten seconds late. He keeps his army | Full speed | "Come. Close other programs, and plug in the charger." |
| two thirds as fast, some 800 | On a map of the game's own as the one above. On Meridian he falls back after four minutes, and two minutes later a computer leads his army | Full speed | "Come. Not on the largest maps, unless a machine plays." |
| half as fast, some 600 | He falls back within five minutes, also on a map of the game's own | Full speed | "You can play where a machine plays the match for all." |
| a third as fast, such as an [i5-3317U](https://www.cpu-monkey.com/en/benchmark-intel_core_i5_3317u-geekbench_6_single_core) of 2012 or a [Celeron N4020](https://www.cpu-monkey.com/en/compare_cpu-intel_celeron_n4020-vs-intel_core_i5_3317u) of 2019, some 400 | Not tried | 29 to 30 of 30 frames and some 43 pictures a second, also after a quarter of an hour. It takes two minutes until he sees the map | "You can play there too. Open the link five minutes before the others." |

- **Memory:** 8 GB are enough for eight on the largest map: the browser takes 2.3 GB there, with what lies on the card. Nobody has tried 4 GB.
- **The graphics card is what nobody has measured:** all of this is without the time that an old card needs for a picture. The page takes back by itself what makes it late.
- **For the others** there is one difference: as soon as one computer cannot do 60 steps of the match a second, all go on with 30. Everything lasts as long and is as fast.
- **The host himself** may sit at such a laptop, with this program on it: on Meridian the others had full speed too. That was tried with a laptop that was somewhat faster than the first row.
- **Who wants to know it** presses "Check my computer" behind the link of [the check](#are-you-ready), some days before. It plays a battle of 500 on his own computer and says what it can do.

When he is fifteen seconds late a computer leads his army, until he is with the others again. He reads "Your computer is too slow. Close other programs." and nobody else reads anything.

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
means them for testing and development, and lets 200 requests through at once. A player has three open, so about 60 people should fit; that many have not been tried. One address may have 120 of them, which are 40 players behind one line, so that nobody takes them all. Others that need no account, each measured once, for half a minute to a minute with eight players, where Cloudflare's had 80 and 114 ms:
pinggy 128 and 177, serveo 155 and 201, both with a warning before the page and the host's address in the link; localhost.run 306 and 9162, which cannot be played.

## A tournament

- **"Tournament"** under "More" in the room sets what most want: the usual pro rules, or the set that is chosen already; a minute for whoever is gone and five in the whole game, and then he has lost; and who watches sees it 3 minutes later. The next room of this host is the same.
- **Who is where** stands in the window, and N makes a room for each match. A number goes into it, and there the host can watch as well as play.
- **How much later watchers see the game** is chosen by the host in the room, under "More", before the game: live, 1 or 3 minutes late, or off.
- **Recordings:** the players' pages send the recording of a game against others when it is decided and when it ends, and the longest one stays, in `recordings`, under the time and the names, whoever has won first. What the host's own page sends stays in any case, and a much longer one of somebody else lies beside it. Games in rooms that players make for themselves take half of the 2 GB at most. An order takes some 40 bytes, so an hour of eight busy players is about a megabyte, and a third of that goes over the line. Somebody opens
  one by "Saves", "Add" on the start page, and then LOAD REPLAY in the game.

## Larger pictures

"Graphics: Upscaled" shows larger pictures of the game, which come from GitHub ([enlarged-pictures.md](enlarged-pictures.md)). A guest from outside gets them from there and not over the host's line. For those in the same house the program fetches each one once, and keeps it in the folder `pictures` beside the start files: 10 to 40 MB for a battle, up to some 700 MB for all there are. It can be deleted at any time.

## Models of our own

Our own soldiers and vehicles ([own-models.md](own-models.md)) go the same way: whoever is in the same house gets them from the program, and a guest from outside from GitHub, out of the commit that his page is made of. If he cannot reach it he sees the game's own. The houses of the maps come from GitHub for everybody, also for the host himself ([the store](own-models.md#the-store)).

## How it is made

`node tools/host.ts build` checks the types, says which tests fail, writes `build/host`, starts it as a player does and lets two invented players give orders in a room for five seconds. `node tools/host.ts publish` puts that onto the branch `download` when its commit is on main. The branch has
one commit without a past, so the repository does not grow. Page and rooms are always of the same download, and nobody has to get a newer one. Node.js and `cloudflared` are not in it. Their versions and checksums stand in `tools/host/host.cmd`, `host.sh` and `tunnel.ts`.

It is built from the branch `stable`: the newest commit of `main` that was played whole before it went there. That is an evening of two with each of seven troubles (`node tools/evening.ts`, [multiplayer.md](multiplayer.md)), two matches each, and whole games from the first click in the built download, saved and loaded on the way.
Its engine in Rust is built from the same commit (`export EXACT=1 FAST=1; rust/x wasm web && rust/x wasm drawpage`: without EXACT=1 it may take one that is built already), and `node tools/rust/built.ts stable COMMIT` puts that onto the branch `stable-built` before `stable` moves. The one that the branch `engine-built` has for it may have newer rules or is gone after an hour, and two downloads of one commit would then not play together. So `node tools/host.ts build` on `stable` takes the right one by itself, without Rust and a week later.

The rooms run in a thread of their own, since whoever marks a text in a window of Windows halts the thread that writes there. So does the search, which then hands out the game's files. The rooms know nothing of these.
