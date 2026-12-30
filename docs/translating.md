# How the C++ is translated

The source is Electronic Arts' release, `https://github.com/electronicarts/CnC_Generals_Zero_Hour` at `0a05454d8574207440a5fb15241b98ad0b435590`, folder `GeneralsMD` (Zero Hour).
What differs in `Generals` stands behind one setting, so that both games run on one engine. The reference that the port is held against is
`https://github.com/fbraz3/GeneralsX` at `fec38713cca42044277636d72a242d8191302779`, at 30 Hz. Where a fix there changes a rule of the game, Electronic Arts' code decides, and the difference is noted here.

- One C++ file becomes one TypeScript file of the same name. Classes, functions, fields and constants keep their C++ names. Statements keep their order.
- Each file starts with the original's copyright and GPL notice, and a line that says it was translated to TypeScript and changed.
- The simulation runs in Node without a browser. It reads no clock, no `Math.random` and no DOM. The client only reads its state or queues messages.
- No special case for a map, a frame or an object. A difference from the reference has a cause in the translation.
- Node runs the files as they are, so only TypeScript that can be stripped: no `enum`, no `namespace`, no parameter properties. Imports end in `.ts`.
- The game's data is never committed, nor anything made from it: no texts, pictures, sounds, models, maps or lists of values. Tests use shapes and files that they make themselves.

Folders: `src/engine` the simulation and what it needs, `src/formats` the file formats, `src/browser` drawing, windows, sound and input, `judge` the comparison with the reference.

## Numbers

- `Real` is a 32-bit float. Each single `+ - * /` whose C++ type is float is rounded: `fround(fround(a * b) + c)`. A value read from a `Float32Array` or returned by a float function is rounded already.
- An operation whose C++ type is double is not rounded. One operand is enough to make it double: `x * 0.5` is double, `x * 0.5f` is not. The result is rounded where it is stored in a float.
- The type of an operation is asked of clang and never decided by eye. The compiler does not contract `a * b + c`.
- `Int` and `UnsignedInt` are 32 bits wide and wrap (`| 0`, `>>> 0`, `Math.imul`). Integer division cuts off toward zero. `Short`, `Byte` and bit fields keep their widths.
- Float to int cuts off. `REAL_TO_INT_FLOOR` and `REAL_TO_INT_CEIL` floor and ceil first. `fast_float2long_round` is `lroundf` in the reference: halves go away from zero.
- Sine, cosine, tangent, their inverses, powers and logarithms come from `src/engine/gamemath.ts` and never from `Math`. Exact by definition, and therefore allowed: `Math.sqrt` (rounded for a float), `Math.abs`, `Math.floor`, `Math.ceil`.
- `WWMath::Pow`, `Atan` and `Atan2` on doubles go through the float functions in the reference. Keep that.

`src/engine/gamemath.ts` is written by `tools/gamemath.ts` from the C. `node judge/numbers.ts <folder of GameMath> 128` compares all of it with the compiled C, bit by bit.
