# The set of enlarged pictures

"Enhanced" ([better-graphics.md](better-graphics.md)) shows the pictures of the games two or four times as large. They are made of the player's own files by the programs told of here, and lie in a repository of their own, never in this one: they are Electronic Arts' pictures, changed, and not under the licence of this code.

**Which pictures there are** the engine itself says. `tools/art/uses.ts` starts it with a card that draws nothing, goes through everything that it has read of the definitions, and writes down each text that is the name of a picture, with the class and the field it stands in, and which side has which models. `rust/artset list` goes through all models, joins both games, and writes a line for each picture: its size and format, whether it has holes, whether it goes on beyond its edges with its other side, how many of its points come upon a unit of the map, and who uses it.

**A picture is known by a checksum** of the file that the player has (FNV-1a of 64 bits). So a set fits every edition and every language: what a translation or a mod has changed has another checksum, is not in the set, and stays as the player has it.

**The kind decides the way** (`rust/artset/src/ways.rs`). Nets that make pictures larger differ in what they are good at: one takes the squares of the packing away and keeps the grain of metal and concrete, another knows grass, faces and letters. Units, buildings, plants and roads get the mean of both: a line that both see stays sharp, and what only one invents goes under. What is drawn out most gets four times as many points along each side, what is fine already gets two. `rust/nets` runs them, on the processor, and stands around them: a picture that goes on beyond its edges goes on for the net too, colours grow into the holes before the net sees them, the ground is seen a little softer than its files are, which were sharpened too much, and what comes out is held to the brightness and the colours that were there. As much of a fence or a leaf is left as before, and where the player's colour comes there is a sharp line. `tools/art/nets.sh` fetches the nets and names their authors and licences.

**Each picture is looked at by the program** (`rust/artset/src/check.rs`): made as small as before it has to be the one that it was; colour, contrast, cover and the share that the test for holes leaves have to be as before; no seam where it joins itself; no squares of the old packing. What fails is named in `made.txt`. Beside each picture lies a strip to look at, before and after.

```
node tools/art/uses.ts FOLDER > build/art/uses.txt
node tools/art/uses.ts --generals FOLDER/ZH_Generals > build/art/uses-g.txt
FAST=1 rust/x run artset list build/art/list.txt FOLDER build/art/uses.txt FOLDER/ZH_Generals build/art/uses-g.txt
tools/art/nets.sh ~/.cache/art-nets
RUSTFLAGS="-C target-cpu=native" FAST=1 rust/x run artset make build/art/list.txt build/art/masters ~/.cache/art-nets FOLDER
```

Several machines share the work when each is given its part, such as `0/3`, `1/3` and `2/3` behind the last line. What is there already, by the same way, is not made again. Words behind it take only what they name: a use, a side, a kind or a way. All of both games takes some thirty hours of a processor with eight threads. ImageMagick writes the files.
