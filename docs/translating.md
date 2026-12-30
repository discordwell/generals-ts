# How the C++ is translated

The source is Electronic Arts' release, `https://github.com/electronicarts/CnC_Generals_Zero_Hour` at `0a05454d8574207440a5fb15241b98ad0b435590`, folder `GeneralsMD` (Zero Hour).
What differs in `Generals` stands behind one setting, so that both games run on one engine. The reference that the port is held against is
`https://github.com/fbraz3/GeneralsX` at `fec38713cca42044277636d72a242d8191302779`, at 30 Hz. Where a fix there changes a rule of the game, Electronic Arts' code decides, and the difference is noted here.

The reference has a switch, `RETAIL_COMPATIBLE_CRC`, at 289 places. Its default, 0, changes rules of the game: which modules of a disabled object still run, for example. The port follows 1, which is
Electronic Arts' behaviour, and so do the other switches `RETAIL_COMPATIBLE_...` and `PRESERVE_RETAIL_...`, which are 1 already. Only the mathematics is the deterministic one in both. So the reference is built twice:
`recorded`, as it is, plays the recordings that come with it, and `judge`, with the switch at 1 and `USE_DETERMINISTIC_MATH` kept at 1, is what the port is held against.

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

## Names

- A name is the C++ name, also in upper and lower case. A name with several signatures gets the types of its parameters as an ending: `getObject_ObjectID`. The one that is called most keeps the plain name, and a comment at the declaration lists the others.
- `new X(a, b)` is `new X(a, b)`. What the destructor does is the method `destroy()`, which calls the base's last; `deleteInstance(p)` and `delete p` are `p.destroy()`.
- Several bases: the first is the base class. The others are interfaces, and the `get...Interface()` functions return `this` or `null` as in the C++.
- A pointer is a reference or `null`. `ObjectID`, `DrawableID`, `TeamID` and the like stay numbers and are looked up at each use, as in the C++.
- A class or struct that the C++ passes by reference and writes to is written to in place. A plain number, flag, string or pointer that is written to through a reference is a `Ref<T>`: `result.value`. `src/engine/ref.ts` holds it.
- A struct is copied where the C++ copies it: `a.set(b)`, or `b.clone()` for a new one. Forgetting this is the most likely fault: assignment in JavaScript copies nothing.
- Operators are methods: `=` `set`, `==` `equals`, `+` `plus`, `-` `minus`, `*` `times`, unary `-` `negated`, `+=` `plusEquals`, `[]` `at`. In a loop use the C++'s own functions that write into a given object, so that no garbage arises.
- `Coord2D`, `Coord3D`, `ICoord2D`, `ICoord3D`, `Region2D`, `Region3D` and `IRegion2D` are classes with plain fields in `src/engine/basetype.ts`. The vectors and matrices of WWMath have a file each, as in the C++.
- `AsciiString` and `UnicodeString` are JavaScript strings. A character of an `AsciiString` is one byte, 0 to 255. Functions of the two classes that JavaScript lacks are free functions in `src/engine/asciistring.ts`.
- Singletons keep their names as fields of one object in `src/engine/globals.ts`: `G.TheGameLogic`. A variable of one file is a field of an exported object of that file, so that saving and the judge can reach it.
- An `enum` becomes `export const NAME = {...} as const` with a type of the same name. A tool writes them from clang's syntax tree. Lists of names that go with an enum (`TheKindOfNames`) are converted too, not typed.
- `DEBUG_ASSERTCRASH`, `DEBUG_LOG` and `DEBUG_CRASH` are empty in a release build and are left out: what stands behind them runs on, as in the original. `throw` and `RELEASE_CRASH` stay: `throw new Error(...)` with the C++'s constant.
- What is not translated yet throws `Untranslated` with its C++ name.
- `!++a[i]` on a `Uint32Array` is wrong in JavaScript: the expression gives 4294967296 and not 0. Read the element again.
- A `FieldParse` table keeps its form, with the field's name for its address: `{ "Speed", INI::parseVelocityReal, NULL, offsetof( RollerData, m_speed ) }` is `['Speed', INI.parseVelocityReal, null, 'm_speed']`.
  The head of `src/engine/ini.ts` has the rest, and what the reference reads otherwise.
- `std::vector` is an array, `std::list` an array or the C++'s own linked fields, and `std::map` a map that is walked in the order of its keys. A hash map that is walked has its order settled in `docs/order.md`.
- Files of numbers, containers and formats import what they need directly. Files with classes of the game import from `src/engine/all.ts` and from nowhere else in the engine, since the classes refer to each other in circles.
