# The reference

`judge.patch`, `w3d.patch` and `order.patch` go onto GeneralsX at `fec38713cca42044277636d72a242d8191302779`, in any order. `w3d.patch` moves bones as Electronic Arts' release does. `order.patch` settles what the C++ leaves open (`docs/order.md`). `judge.patch` changes three things:

- `RETAIL_COMPATIBLE_CRC` and all switches `PRESERVE_...` are 1, so the rules are those of Electronic Arts' release, and the deterministic mathematics stays on.
- It counts the draws of the simulation's random generator.
- `XferJudge` writes the state of the simulation at the end of each frame: the draws, the generator's state, a checksum for each block and each object, and for chosen frames each field with the address of the code that handed it over. `addr2line` turns that into file and line.

`w3d.patch` belongs on top of it: animations then move the bones as in Electronic Arts' release (see `docs/translating.md`). `judge/w3d.ts` applies it to its own copies.
`order.patch` belongs on top of both: every walk and every value that the C++ leaves open is settled as in `docs/order.md`.
`rules.patch` goes on last: it puts back the rules of Electronic Arts' release that GeneralsX changes without a switch. Repairs of crashes stay, and so does what only a menu, the sound or the picture shows. Comments that begin with `generals-ts:` say what the original does where a change does not explain itself.

| Variable | Meaning |
|---|---|
| `GENERALS_JUDGE` | the file to write; without it the program runs as always |
| `GENERALS_JUDGE_DETAIL` | first and last frame with all fields: `77-79` |
| `GENERALS_JUDGE_LAST` | the frame after which the program ends |

`build.sh` builds it in a container. The other C and C++ files here each belong to the script of the same name in `judge/`, which compiles them and compares: `numbers.c` to `judge/numbers.ts`, and so on.
