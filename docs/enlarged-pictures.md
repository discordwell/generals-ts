# The set of enlarged pictures

"Upscaled" ([better-graphics.md](better-graphics.md)) shows the pictures of the games two or four times as large. They are made of the player's own files by the programs told of here, and lie in a repository of their own, never in this one: they are Electronic Arts' pictures, changed, and not under the licence of this code.

**Which pictures there are** the engine itself says. `tools/art/uses.ts` starts it with a card that draws nothing, goes through everything that it has read of the definitions, and writes down each text that is the name of a picture, with the class and the field it stands in, and which side has which models. `rust/artset list` goes through all models, joins both games, and writes a line for each picture: its size and format, whether it has holes, whether it goes on beyond its edges with its other side, how many of its points come upon a unit of the map, and who uses it.

**A picture is known by a checksum** of the file that the player has (FNV-1a of 64 bits). So a set fits every edition and every language: what a translation or a mod has changed has another checksum, is not in the set, and stays as the player has it.

**The kind decides the way** (`rust/artset/src/ways.rs`). Nets that make pictures larger differ in what they are good at: one takes the squares of the packing away and keeps the grain of metal and concrete, another knows grass, faces and letters. Units, buildings, plants and roads get the mean of both: a line that both see stays sharp, and what only one invents goes under. What is drawn out most gets four times as many points along each side, what is fine already gets two. `rust/nets` runs them, on the processor, and stands around them: a picture that goes on beyond its edges goes on for the net too, colours grow into the holes before the net sees them, the ground is seen a little softer than its files are, which were sharpened too much, and what comes out is held to the brightness and the colours that were there. As much of a fence or a leaf is left as before, and where the player's colour comes there is a sharp line. Where one file holds many pictures that are drawn each by itself, as the small ones of the control bar are, each is made larger by itself (`rust/artset/src/cuts.rs`), and its edge goes on a little beyond it, since the card mixes what lies beside a picture into its edge. `tools/art/nets.sh` fetches the nets and names their authors and licences.

**Sharper, but no harsher** (`rust/enlarge/src/soft.rs`, for what the page makes itself too). Units and buildings of the original are painted softly, and a net makes streaks of a soft shine, rims beside each edge and grain on even plates: near by that looks worse than before. Along a line across a picture brightness goes up and down, and all these steps together are the same for a wide edge and a narrow one, but more for each streak, rim and grain. So at no place may this sum be more than 1.15 times that of the player's picture drawn as large, 1.05 times for soldiers, who are cloth and skin. Where it is more, the smoothly drawn one comes in until it is not. No point is brighter or darker than those around it were. The ground is left out: its grain is meant.

**Each picture is looked at by the program** (`rust/artset/src/check.rs`): made as small as before it has to be the one that it was; colour, contrast, cover and the share that the test for holes leaves have to be as before; no seam where it joins itself; no squares of the old packing. What fails is named in `made.txt`. Beside each picture lies a strip to look at, before and after.

```
node tools/art/uses.ts FOLDER > build/art/uses.txt
node tools/art/uses.ts --generals FOLDER/ZH_Generals > build/art/uses-g.txt
FAST=1 rust/x run artset list build/art/list.txt FOLDER build/art/uses.txt FOLDER/ZH_Generals build/art/uses-g.txt
tools/art/nets.sh ~/.cache/art-nets
RUSTFLAGS="-C target-cpu=native" FAST=1 rust/x run artset make build/art/list.txt build/art/masters ~/.cache/art-nets FOLDER
```

Several machines share the work when each is given its part, such as `0/3`, `1/3` and `2/3` behind the last line. What is there already, by the same way, is not made again. Words behind it take only what they name: a use, a side, a kind or a way. All of both games takes some thirty hours of a processor with eight threads. ImageMagick writes the files.

**Before a new run two things have to be mended,** or it drops what was made by hand since: `is_of_soldiers` in `rust/artset/src/list.rs` leaves out every picture that a soldier wears, also when others wear it too (crates, parts in the player's colour, the net under the Chinook, the flag of the Scud Storm); and a picture whose place is one point smaller than its file (the pointer that attacks, 31 of 32) loses its last row and column. Eight pictures have been made softer by hand.

## From the set to a player

**Where it lies.** `package.json` has the addresses under `art`: GitHub's pages of the repository of the set first, its raw files when those do not answer. Both let a page from elsewhere read them (`access-control-allow-origin: *`), and take a question for a part of a file. Releases do not, and jsDelivr takes no repository above 50 MB. GitHub gives pages 1 GB of room and, as a soft limit, 100 GB a month, which is about 4,000 first battles. Whoever hands out a set of his own puts its address there, with a `/` at its end, before he builds the page; with an empty list the page asks nobody.

**What comes over the line** are pictures as AVIF, which every browser unpacks by itself, with colours as fine as brightness (4:4:4) and how much hides what is behind as a grey picture of its own. Pictures made for cards are far larger. Tried on 19 enlarged pictures, in bits for each point and in decibels of nearness to what was packed, more being nearer:

| | Bits | dB |
|---|---:|---:|
| UASTC, which can become the blocks of any card, packed once more by zstd | 7.1 | 42.6 |
| the same, made to pack better | 5.9 | 36.8 |
| ETC1S of the same makers | 1.5 | 33.1 |
| WebP, quality 75 and 85 | 1.5 and 2.1 | 34.5 and 37.0 |
| AVIF, quality 50, 60 and 70 | 0.8, 1.2 and 1.7 | 33.3, 35.3 and 37.5 |

Most of the loss is in the grain of ground and leaves. Seen half as large, as the usual camera shows a picture of four times the size, quality 50 has 37 dB. The blocks that the card gets (BC7, or ASTC on phones and tablets) have 30 to 50 dB, 40 in the mean. `rust/enlarge` makes them on the player's machine: 26 million points a second on one processor in WebAssembly, on a busy rented machine. WebGPU takes the same blocks. A card that has neither form keeps the game's own pictures: on desks nearly every card with WebGL 2 has BC7, and on phones ASTC.

**Packs** (`src/browser/artform.ts`). Pictures that belong to the same sides lie together, up to 64 KB, each pack under the name of its checksum, and one index says which pack has which picture. So a pack never changes, a broken one is known, and a new set shares all that has not changed with the one before. There are two sets in one: as large as the pictures come, and at most twice as large as the game's. All 6,407 pictures will be about 400 MB and 260, and less than 700 together, since those that come at most twice as large are the same in both. By eye no more than quality 50 is needed for the large ones: laid beside the picture as it was made, point for point, one does not find the difference.

```
node tools/art/pack.ts MASTERS LIST OUT
```

A picture as it was made takes ten times the room of its pressed pieces, and all of them some ten gigabytes. So a machine that makes a part can press it at once (the same line without OUT, with `--pieces FOLDER`) and hand on the pieces alone: packing needs no more.

**Who asks** (`src/browser/page/art.ts`, `artset.ts`) is a worker that does nothing else. It asks out of a second one without an address of its own, so that GitHub does not hear from which page it is asked: that would be the address of a friend at whose house the page comes from. It says no language, sends no cookie and sets none. What has come is kept in the browser's database, since a page without `https` has no files. Six files at once come for what is in sight. What the game has loaded and not shown yet comes one by one, with rests, so that a game over the same line does not wait for it.

**When something is wrong** the game does not notice. Played with a server whose packs were broken, missing, cut off, endless or refused in turn, and with none at all, it went on at its full speed. A broken pack is asked for once more; a line on which no byte comes for 15 seconds is given up; after three failures, or when the server asks for it, nobody asks for a minute. What does not come the machine makes itself, as it does for mods. Whoever has told his browser to save data gets nothing from the net. Below 8 Mbit a second the smaller pictures come also where the large ones were wanted.

**What a battle needs,** counted in two games of two players, with the sizes that the whole set will have. In sight at the start are 76 to 120 pictures.

| | Pictures | On the line, MB | On the card, MB |
|---|---:|---:|---:|
| Loaded at the start, small map, at most twice as large | 285 | 7 | 72 |
| the same, as large as they come | 285 | 11 | 212 |
| Loaded after a fight, in a town, at most twice as large | 666 | 25 | 245 |
| the same, as large as they come | 666 | 38 | 767 |

Over a line of 10 Mbit a second all but one or two of those in sight were there 5 seconds after the game had begun, as over 50 and 250: unpacking took longer than the line there. Only what is seen goes to the card.

**Who hosts at home** gives none of it away over his line: whoever comes from outside gets the pictures from GitHub. For the browsers of the same house the hosting program fetches each pack once, and keeps it in `pictures` beside its start files (`tools/host/pictures.ts`).
