# The reference

`judge.patch`, `w3d.patch` and `order.patch` go onto GeneralsX at `fec38713cca42044277636d72a242d8191302779`, in any order. `w3d.patch` moves bones as Electronic Arts' release does. `order.patch` settles what the C++ leaves open (`docs/order.md`). `judge.patch` changes this:

- `RETAIL_COMPATIBLE_CRC` and all switches `PRESERVE_...` are 1, so the rules are those of Electronic Arts' release, and the deterministic mathematics stays on.
- It counts the draws of the simulation's random generator.
- `XferJudge` writes the state of the simulation at the end of each frame: the draws, the generator's state, a checksum for each block and each object, and for chosen frames each field with the address of the code that handed it over. `addr2line` turns that into file and line. An index in `NameKeyGenerator` saves the dump nine tenths of its time.
- The client's generator draws for `lo == hi`, as in Electronic Arts' release: the simulation asks it, too.
- Without a recording it can play a mission in which nobody gives orders.

`w3d.patch` belongs on top of it: animations then move the bones as in Electronic Arts' release (see `docs/translating.md`). `judge/w3d.ts` applies it to its own copies.
`order.patch` belongs on top of both: every walk and every value that the C++ leaves open is settled as in `docs/order.md`.
`rules.patch` goes on last: it puts back the rules of Electronic Arts' release that GeneralsX changes without a switch. Repairs of crashes stay, and so does what only a menu, the sound or the picture shows. Two repairs of loading are new, in both programs: a train in a saved game no longer hangs its locomotive behind its last carriage, and a shell in the air goes on from where it is and not from the muzzle. Comments that begin with `generals-ts:` say what the original does where a change does not explain itself.

| Variable | Meaning |
|---|---|
| `GENERALS_JUDGE` | the file to write; without it the program runs as always |
| `GENERALS_JUDGE_DETAIL` | first and last frame with all fields and all random draws (file, line, bounds, number): `77-79` |
| `GENERALS_JUDGE_LAST` | the frame after which the program ends |
| `GENERALS_JUDGE_EVERY`, `GENERALS_JUDGE_FROM` | blocks and objects only in each n-th frame, and in all from this one on; the draws are in every frame |
| `GENERALS_JUDGE_FAULT` | a planted fault, which a comparison has to find: `77 draw`, `77 move 146` |
| `GENERALS_JUDGE_PLAY` | instead of a recording: `mission campaign mission difficulty [rank points]`, `skirmish` with the settings of a recording's head, or `load` with the path of a saved game, or `map 1` with the path of a map |
| `GENERALS_JUDGE_VIEW` | a game that nobody plays has a camera, which its scripts move, and the dump says where it is |
| `GENERALS_JUDGE_ORDERS` | a file with the orders of the player of a mission, as a recording has them behind its head |
| `GENERALS_JUDGE_SCRIPTS` | `15:40` runs all scripts of a mission one after the other, one in 15 frames, beginning with the 40th, whatever their conditions say |
| `GENERALS_JUDGE_SAVE` | `100,500 folder` saves the game at the end of these frames |
| `GENERALS_JUDGE_CLIENT_DRAWS` | the dump counts the client's random numbers in each frame, too |
| `GENERALS_JUDGE_CLIENT` | the dump has also what the client puts into a saved game |

`pictures.patch` goes on top of the four when the reference shall draw. It works on a machine without a screen and without a graphics card: Xvfb, and Mesa's `lavapipe` for Vulkan. `GENERALS_PICTURES` names a file with orders, `GENERALS_PICTURES_OUT` the folder for the pictures.
An order says when it is due and what to do: take a picture, put the camera somewhere, move and press the mouse, start a skirmish or a mission. A mission begins with the number 0 (`mission 0 MAP`): with it everybody stands in the picture where he stands in ours, and with another one helicopters and explosions are elsewhere. The head of `Pictures.inl` in the patch lists them. The clock goes on by one frame with each picture and the generators of random numbers
begin with a fixed seed, so the same orders give the same picture. `judge/pictures.ts` has the same orders carried out in our page and compares. Switch the additions of GeneralsX off in `Options.ini`: `AdvancedShadows`, `AdvancedLighting`, `WaterReflections`, `EnablePostProcessing`,
`AirUnitGroundIndicator`, all `= no`. The orders of `PicturesObjects.inl` place every object of the game in each of its states; `judge/objects.ts` writes them and compares. Those of
`PicturesWindows.inl` show any window file with its gadgets in each state, fill a control bar, and write a list of all windows and of every text, picture, line and area that is drawn flat, which `judge/pictures.ts` compares line by line. For that
the patch gives the letters of the reference the widths and heights that they have in Windows, by the same rule as `src/browser/gdi.ts`. With `GENERALS_PICTURES_STRICT=1` and `GENERALSX_ULTRAWIDE_UI=1` texts and windows of large and wide screens
are laid out as the page has them with its best settings (`--settings` of `judge/pictures.ts`). The target `g_generals` of the same tree draws the first game (`--generals`). The pictures show the game's art: they never go into the repository.

`effects.ts` goes on top of `pictures.patch` for explosions, smoke, lasers and all that is made of particles: Electronic Arts' own `ParticleSys.cpp` and `W3DParticleSys.cpp` come back, since GeneralsX has rewritten them, and `PicturesEffects.inl` adds orders that show a single particle
system, `FXList`, laser, mark or special power and write down what the particles are in each frame. `judge/pictures.ts` has the same orders. Both sides then take the same random numbers of the client, so each particle of a battle is in the same place in both.

`generals.patch` goes on top of the four for the first game: the same rules put back in `Generals/`, and its own in the camera that both games share. The port plays it with `judge/port.ts --generals <folder of Generals>`; every rule that differs asks `RTS.GENERALS`.

For the sound `sound.ts` changes a clone with the four patches: Electronic Arts' own sound manager comes back, and `miles.cpp` stands in for the Miles Sound System and writes down each call. `judge/sound.ts` does the same in the port, and `judge/compare-sound.ts` compares. `--orders` there also gives both sides orders at random: music, speech, pauses, volumes.
A dump changes the game a little, in the reference and in the port alike, so leave `GENERALS_JUDGE` away when the port runs without `--dump`.

`build.sh` builds it in a container, `play.sh` plays a recording with it. The other C and C++ files here each belong to the script of the same name in `judge/`, which compiles them and compares: `numbers.c` to `judge/numbers.ts`, and so on.

## The program that was sold

The reference above has the rules of Electronic Arts' release and not its last bits: it calculates in doubles. TheSuperHackers publish a build made with Visual C++ 6 that is in step with the program that was sold. `visualc/play.sh` plays a recording of Zero Hour in it, in a container with Wine and without a
network, and says the first frame whose checksum is not the recording's. `visualc/patch.ts` changes two things in the program first (`visualc/record.S`): the arc cosine, the arc sine, the power and the remainder are calculated as in Microsoft's library, since Wine's have other last bits and lose the step after some thousand frames; and
on demand every word of the checksums goes into a file, which `judge/retail/words.ts` compares with the port's. The recording may come from anybody, also from `judge/orders.ts`, with people who press every button by chance: nothing of it is believed but the orders.
