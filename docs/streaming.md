# For whoever streams a match of many

Two things tell viewers what goes on: a line over the picture of whoever watches, and a window for the streaming program. Both are for those who watch. Whoever plays gets none of these numbers: they do not even come to his page.

## The line over the picture

In a match of more than eight, whoever watches has a line at the upper edge: who leads, how many are left, who fell last and to whom, and how long ago. Now and then one sentence comes below it and goes again after 12 seconds. **N** puts all of it away and brings it back; L does the same with the list.

The list at the left has four numbers for each: units that can fight, buildings, dollars in the last minute, and kills, which are units and buildings of others. Who stands higher has more units, twice the number of his buildings, and ten for each whom he has beaten. Who leads is the first one of the list, once he has been there for ten seconds.

**A sentence is said only when the numbers say it** (`src/warmap/story.ts`), and is taken away when it is no longer so. At most one comes in half a minute, and none twice in a match:

| | When |
|---|---|
| X has lost half their army in two minutes | he had no fewer than the middle of all had |
| X attacks the base of Y | among Y's buildings, where X has just hit something of Y's |
| X and Y fight for the bridge, for a tech building, in the open | one of the three largest fights, and the two have hit each other within 15 seconds: allies may stand side by side |
| X fires a superweapon at Y, X has a superweapon ready, Six superweapons are ready | |
| Only 10 of 64 are left, Two are left: X and Y | |
| X has beaten five others, more than anyone else | those who are out count too |
| X makes $12,000 a minute, more than twice as much as anyone else | |
| X has 48 hackers, more than anyone else | black markets and drop zones too |
| X has the largest army: 200 units, X has doubled their army in five minutes | |
| Nobody has fallen for 20 minutes | |

"Fell to" names whoever had destroyed the most of his shortly before: what was destroyed 45 seconds ago counts half. Nobody is named when nothing of his was destroyed by others of late: he has given up, and "is out".

With a machine that plays for all ([hosted.md](hosted.md)) these numbers come from it, in a note that only those who watch get so long (`NOTE.WHO`), as late as all else that they see. In a match that the page works out itself the page counts.

## The window for the streaming program

Only where a machine plays the match (Anti-maphack), and only for the host: **More, Stream window, Copy link**, in the room, and in the Escape menu during a match. The address goes into the streaming program as a browser source, 1920 by 1080. It has no game in it and no sound, and shows nothing at all until a match runs. It stays the same for the whole evening, from one match to the next.

- **It shows** the line, the list and the whole map from above: who holds what land, armies as trails, who attacks whom, where somebody dies and where superweapons strike. It is transparent wherever nothing stands, also at the edges of the map.
- **One part alone:** `?show=map`, `?show=list` or `?show=line` before the `#` of the address, for one source each, where one wants them. `?show=map,line` has both.
- **How late** the host says beside the button: live, or 1, 3, 5 or 10 minutes, and never earlier than for those who watch. It shows the whole map, so **for a host who plays himself it is at least three minutes late**, and so it is where nobody may watch. Live is only for who does not play. These are minutes of the match: in a pause the window stands too, and does not catch up. The window says how late it is beside the clock.
- **Whoever has the address sees the whole map.** Nobody but the host is given it, and without the word at its end, 32 letters that nobody can guess, it shows nothing. The room has one address, which a new link for the room does not change.

**From two metres** at a screen of 24 inches with 1080 lines two points of it are as wide as the finest that a good eye can tell apart. So the window was looked at in half its size: every number and name can be read, the word "kills" above its column is the smallest. The letters of the window are set in 23 to 54 points, those of the line over the picture in 21 and 25, and those of its list in 17: that one is for whoever sits before the screen.

**Older streaming programs:** they bring a browser of their own. OBS has Chromium 103 from version 28 on and 127 from version 31 on, by its release notes. The window was seen in Chromium 103 itself and looks the same there as in a new one; what is newer may not come into it (`test/streamwindow.test.ts`).

### How it comes there

The machine counts once in a second (`rust/warmap`): where everybody stands, who was hit where and by whom, what each has. It says that to the relay, as soon as the host has asked for an address, and for the relay alone. There it waits for as long as the host wants (`src/net/streaming.ts`), and only then goes to the window, which is a page of its own (`src/browser/stream`) at `/SIGN/stream#CODE.WORD`.
So the end of a match comes as late as the rest, also when the next one has begun. A match of 64 is some 15 to 40 kB a second, and some MB in the relay when it is three minutes late. When the second machine goes on with the match, or the second relay with the room, the window goes on by itself; a relay that begins anew has nothing for as long as the window is late.

`rust/melee ... track=FILE` writes the same bytes into a file. Out of it `tools/warmap.ts` makes a film, and `node tools/streamwindow.ts FILE --at 10,40` shows the window with them, without a game, a relay or a machine.
