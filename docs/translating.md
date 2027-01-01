# How the C++ is translated

**About the engine in TypeScript, `src/engine`. Its rules are only a fallback and finished:** people play those in `rust/`, and whoever wants to change a rule reads [rust.md](rust.md).

The source is Electronic Arts' release, `https://github.com/electronicarts/CnC_Generals_Zero_Hour` at `0a05454d8574207440a5fb15241b98ad0b435590`, folder `GeneralsMD` (Zero Hour).
What differs in `Generals` stands behind one setting, so that both games run on one engine. The reference that the port is held against is
`https://github.com/fbraz3/GeneralsX` at `fec38713cca42044277636d72a242d8191302779`, at 30 Hz. Where a fix there changes a rule of the game, Electronic Arts' code decides, and the difference is noted here.

The reference has a switch, `RETAIL_COMPATIBLE_CRC`, at 289 places. Its default, 0, changes rules of the game: which modules of a disabled object still run, for example. The port follows 1, which is
Electronic Arts' behaviour. The same holds for all switches `PRESERVE_...`: eleven of them are 0 in GeneralsX, each a rule that it changed on purpose (experience for kills by fire and poison, the outer radius of the nuclear missile,
stealth during repair, crates and others). `judge.patch` sets them to 1. Where the C++ has `#if PRESERVE_...`, translate the branch for 1. Only the mathematics is the deterministic one in both. So the reference is built twice:
`recorded`, as it is, plays the recordings that come with it, and `judge`, with the switch at 1 and `USE_DETERMINISTIC_MATH` kept at 1, is what the port is held against.

Bones are read by the simulation, and there the reference differs in three places, which `tools/original/w3d.patch` takes back: it moves bones between two frames of an uncompressed animation
(`WW3D_ENABLE_RAW_ANIM_INTERPOLATION`), where Electronic Arts' code takes the nearest whole frame; it leaves them where they are while no time passes between two pictures; and it takes one
sine from the C library.

- One C++ file becomes one TypeScript file of the same name. Classes, functions, fields and constants keep their C++ names. Statements keep their order.
- Each file starts with the original's copyright and GPL notice, and a line that says it was translated to TypeScript and changed. What stems from somebody else than Electronic Arts goes into `NOTICES.md` as well, with its licence.
- The simulation runs in Node without a browser. It reads no clock, no `Math.random` and no DOM. The client only reads its state or queues messages.
- No special case for a map, a frame or an object. A difference from the reference has a cause in the translation.
- Node runs the files as they are, so only TypeScript that can be stripped: no `enum`, no `namespace`, no parameter properties. Imports end in `.ts`.
- The game's data is never committed, nor anything made from it: no texts, pictures, sounds, models, maps or lists of values. Tests use shapes and files that they make themselves.

[map.md](map.md) has the folders and the way of a frame through them.

## Faults of the original that are repaired on purpose

Everything else is as in the original, its faults too: a comment says where one is. These are repaired, and stay so. Most are the reference's own repairs, and none changes a rule of the game.

- What crashes the original, reads what is no longer there or draws wrongly, wherever the reference repairs it. The comment at the place says "repair".
- An order onto a vehicle that is dying goes to the ground below it (`CommandTranslator.doCommandAtPoint`). The original loses it.
- A forced attack is ordered when any of the chosen can carry it out (`canAnyForceAttack`). The original asks the first one only, which may be a dozer.
- RESTART begins a skirmish with the random number that its recording gets (`restartMissionMenu`). With the original's 0 the recording shows another battle.
- A recording gives the orders of its first frame when the map is loaded, as it was when it was made (`RecorderClass.updatePlayback`).
- The credits have their music when they are opened from the main menu (`creditsmenu.ts`). In the original the end of the game behind the menu takes it along.
- A temporary state that is replaced during its own update is not ended in the place of the new one (`AIStateMachine.updateStateMachine`).
- After loading a game: units know again whom a mission's script told them to attack first (`AIUpdateInterface.loadPostProcess`); a power plant that is switched off gives no power (`Object.xfer`, `PowerPlantUpgrade`,
  `OverchargeBehavior`); who has reached his place at a dock has reached it (`DockUpdate`); the last carriage of a train does not take its own locomotive (`RailroadBehavior.pulls`); who waits for his path is in the
  path finder's queue again (`AIUpdateInterface.loadPostProcess`); a shell in the air flies on from where it is (`DumbProjectileBehavior.loadPostProcess`). In the original it goes off at once. GeneralsX makes its path anew, but with
  Electronic Arts' file, which has no step, it begins at the muzzle once more; the judge reckons the step as the port does.
- The shadow of a part that no longer throws one is gone (`constructVolume` of `w3dvolumetricshadow.ts`). Both originals go on drawing the old one, turned with the part: a dark band on a bomber whose bay has opened.
- An arrow key, a key that turns or zooms the camera or the middle button moves the camera only as long as it is down (`LookAtTranslator.letGo`, `InGameUI.moveCameraByKeys`). When a window gets the message that it goes up, such as the
  line for the name of a saved game, the original goes on: the view runs to the end of the map with the next key. The same holds for the right button:
  a click shorter than a frame that takes back a chosen command left the view running after the mouse. And nobody is followed any more when a game ends or another one is loaded (`View.reset`).
- A key for a saved view does nothing while a script leads the camera (`LookAtTranslator`). In the original that film's camera stands still from then on, and one that looks over the horizon has no place any more, not even after the film.
- The arrow keys choose no row in an empty list (`GadgetListBoxInput`). In the original the next button that reads the row ends the game: a new player's lists of recordings, saved games and missions are empty.
- A river has soft banks under the shroud (`RIVER_WATER_PIXEL_SHADER`). The original darkens the ground below its banks twice, and they get a sharp edge.
- On a screen wider than 2:1 the view runs up and down as fast as sideways (`W3DView.scrollBy`), and on a small map a high camera stays in the middle (`calcCameraConstraints`). The original multiplies the one by width / height
  without its fraction, and pulls the other into a corner.
- The beam of the particle cannon begins higher where the camera may stand higher (`beamHeight`), and is heard from as low as before. Every tree moves in the wind from the beginning (`W3DTreeBuffer.addTree`). Films have 32 bits for a pixel and not 16 (`createVideoBuffer`).
- The control bar and the menus slide in by the frames of the logic that have passed (`AnimateWindowManager.update`), and not by the pictures drawn, of which a slow graphics card has fewer. So do the credits (`CreditsMenuUpdate`). With a picture for each frame both are the same.
- Where the text grows with the picture, the credits run as much faster (`CreditsManager.update`). In the original they move by the same pixels on every screen, and creep on a large one.
- Behind the last of the game's credits stand those who support us, when there are any (`src/supporters.ts`, `CreditsManager.addSupporters`). The browser draws each of these names as a whole (`FontCharsClass.Store_Whole`), and not letter by letter as all other text: only so Arabic, Hebrew or Hindi comes out as it is written.
- Who flashes by a script's order has his tint again afterwards, such as the dark one of a building without power (`Drawable.updateDrawable`), and a tint that fades keeps its colour until it is gone (`TintEnvelope.update`). In the
  original the one is lost, and the other takes too much of one colour and leaves another.
- All kinds of roads of a mod are drawn, however many it has (`W3DRoadBuffer.allocateRoadBuffers`). Group 0 can be looked at with its key like the others (`SelectionTranslator`).
- Who begins as a veteran has no star for it (`ExperienceTracker.setMinVeterancyLevel`): he has no place yet, and in the original it rises in the corner of the map.
- A map that cannot be read is left out of the list (`MapCache.addMap`). In the original one of them ends the game at its start.
- The first game can play a recording fast with F, for which it has neither a key nor texts (`MetaMap.generateMetaMap`).
- In the first game the buttons of the control bar act when the mouse goes down, as Zero Hour's do (`ControlBar.init`). A click was lost when the bar was laid out anew before the mouse went up.
- What the control bar asks leaves the logic as it is. In the original it starts the timer of a special power that all buildings share (`Player.getOrStartSpecialPowerReadyFrame`), puts down that a weapon is ready again (`Weapon.getStatus`) and
  counts on the numbers of what is built (`requestUniqueUnitID`), so two players' machines differed in that.
- A game over a network begins with the rules of the files, and without a sabotage from the game before or what the neutral player remembers of it: who had hit him and whom he was told to like (`mapchanges.ts`, `Energy.init`, `Player.init`). In the original what a `map.ini` changes of upgrades, armor, sides, creation lists, bonuses and some more
  stays for all games after it, and so it does here in a game of one player.
- In a game over a network a building in which somebody hides counts as occupied on all machines when its occupants are put to their places anew (`OpenContain.monitorConditionChanges`). In the original only who knows of him does it then.
- What the logic says to itself, such as its checksum, reaches it before the next frame, also when several frames run in one round (`GameEngine.updateLogic`).

Not repaired, though pictures of the reference show it otherwise: the round mark of a chemical suit stays below a soldier who is thrown dead through the air. A model that stays the same in a new state keeps its mark
(`W3DModelDraw.setModelState`). GeneralsX takes the mark off and puts it on again with each state, and what the dead put on is not drawn.

## Numbers

- `Real` is a 32-bit float. Each single `+ - * /` whose C++ type is float is rounded: `fround(fround(a * b) + c)`. A value read from a `Float32Array` or returned by a float function is rounded already.
- An operation whose C++ type is double is not rounded. One operand is enough to make it double: `x * 0.5` is double, `x * 0.5f` is not. The result is rounded where it is stored in a float.
- The type of an operation is asked of clang and never decided by eye. The compiler does not contract `a * b + c`.
- `Int` and `UnsignedInt` are 32 bits wide and wrap (`| 0`, `>>> 0`, `Math.imul`). Integer division cuts off toward zero. `Short`, `Byte` and bit fields keep their widths.
- Float to int cuts off. `REAL_TO_INT_FLOOR` and `REAL_TO_INT_CEIL` floor and ceil first. `fast_float2long_round` is `lroundf` in the reference: halves go away from zero.
  What does not fit into an `Int`, infinity too, is 0x80000000 there, as the original's `fistp` makes it: a weapon with speed 0 delays its damage for ever. A plain cast in the original (`_ftol`) keeps the lower 32 bits, as `| 0` does, and gives 0 for infinity.
- **NaN:** 0 / 0 happens, in some games every few frames (the brake of a tank that stands exactly on its goal, the centre of a group that is all inside of something). Visual C++ 6 compares by the flags of the x87, where NaN is less than everything and equal to it: `a < b`, `a <= b` and `a == b` are
  true, `a > b` and `a >= b` false, and it writes some `a > b` as `b < a`. A comparison that such a number reaches follows the machine code of the program that was sold, with a test and in the reference too (`rules.patch`).
- Sine, cosine, tangent, their inverses, powers and logarithms come from `src/engine/gamemath.ts` and never from `Math`. Exact by definition, and therefore allowed: `Math.sqrt` (rounded for a float), `Math.abs`, `Math.floor`, `Math.ceil`.
- `WWMath::Pow`, `Atan` and `Atan2` on doubles go through the float functions in the reference. Keep that.

`src/engine/gamemath.ts` is written by `tools/gamemath.ts` from the C (`tools/gamemathtree.ts` reads it). `node judge/numbers.ts <folder of GameMath> 128` compares all of it with the compiled C, bit by bit.

`node tools/rounding.ts <folder of the reference> <translated .ts files>` compares the type of each operation with what clang says of the C++, and names forgotten and superfluous roundings with file and line.
Run it on each file of the game that you translate. It judges one operation at a time, so it can report what a later step makes right again; read each line. Its head says what it does not see.

## Names

- A name is the C++ name, also in upper and lower case. A name with several signatures gets the types of its parameters as an ending: `getUnitDirectionVector2D_Coord3D`. The one that the header declares first keeps the plain name. These names are settled: keep them.
- `new X(a, b)` is `new X(a, b)`. What the destructor does is the method `destroy()`, which calls the base's last; `deleteInstance(p)` and `delete p` are `p.destroy()`.
- **A virtual function that a constructor or a destructor calls is the one of that class itself,** or of its base, in the C++. JavaScript would take the heir's, before the heir's fields exist. Write
  `AIUpdateInterface.prototype.chooseLocomotorSet.call(this, ...)`. The same holds for what such a function calls in its turn on `this`, and for `destroy()`.
- Several bases: the first is the base class. The others are interfaces, and the `get...Interface()` functions return `this` or `null` as in the C++. A further base with code of its own (`UpgradeMux`, `ExitInterface` and a few
  more) gives its functions through `mixin`. Its fields and its constructor's work belong into the class's constructor by hand.
- A field with the name of a field in a base class is a second field in the C++ and has the class as an ending here: `m_path_RailedTransportAIUpdate`. There are four.
- A pointer is a reference or `null`. `ObjectID`, `DrawableID`, `TeamID` and the like stay numbers and are looked up at each use, as in the C++.
- A class or struct that the C++ passes by reference and writes to is written to in place. A plain number, flag, string or pointer that is written to through a reference is a `Ref<T>`: `result.value`. `src/engine/ref.ts` holds it.
- A struct is copied where the C++ copies it: `a.set(b)`, or `b.clone()` for a new one. Forgetting this is the most likely fault: assignment in JavaScript copies nothing.
- Operators are methods: `=` `set` (`assign` for `BitFlags`, whose `set` is another function), `==` `equals`, `+` `plus`, `-` `minus`, `*` `times`, unary `-` `negated`, `+=` `plusEquals`, `[]` `at`. In a loop use the C++'s own functions that write into a given object, so that no garbage arises.
- `Coord2D`, `Coord3D`, `ICoord2D`, `ICoord3D`, `Region2D`, `Region3D` and `IRegion2D` are classes with plain fields in `src/engine/basetype.ts`. The vectors and matrices of WWMath have a file each, as in the C++.
- `AsciiString` and `UnicodeString` are JavaScript strings. A character of an `AsciiString` is one byte, 0 to 255. Functions of the two classes that JavaScript lacks are free functions in `src/engine/asciistring.ts`.
- Singletons keep their names as fields of one object in `src/engine/globals.ts`: `G.TheGameLogic`. A variable of one file is a field of an exported object of that file, so that saving and the judge can reach it.
- An `enum` becomes `export const NAME = {...} as const` with a type of the same name. A tool writes them from clang's syntax tree. Lists of names that go with an enum (`TheVeterancyNames`) are converted too, not typed.
  An enum or a list of a class has the class before its name: `GameMessage_Type`, `KindOfMaskType_s_bitNameList`. The names of an enum without a name stand alone: `NEVER`, and `BuildListInfo_UNLIMITED_REBUILDS` in a class.
  The type of an enum that holds any number in the C++ is `number`: `ObjectID`, `NameKeyType`, `ScienceType`, `PathfindLayerEnum`, `UpdateSleepTime`, `StateReturnType` and a few more.
  A list ends in `null` where the C++ ends it in `NULL`. All are in `src/engine/enums.ts`; an enum that stands in a .cpp file belongs to that file, unless a list of names goes with it.
- `DEBUG_ASSERTCRASH`, `DEBUG_LOG` and `DEBUG_CRASH` are empty in a release build and are left out: what stands behind them runs on, as in the original. `throw` and `RELEASE_CRASH` stay: `throw new Error(...)` with the C++'s constant.
- Not every function of the C++ is here. Left out is what nobody reaches: play over a network and GameSpy, the browser window of 2003, the debug displays, the map editor, and every function, field and class that the
  original has and never uses. An override that only calls the class above it is left out as well, and so is a constructor that only calls `super`. When something is missing that you need, translate it from the C++ under its own name.
  The head of a file says what else it leaves out and why.
- A new file gets a line in `src/engine/all.ts`, behind the bases of its classes and behind what it needs while it loads.
- `!++a[i]` on a `Uint32Array` is wrong in JavaScript: the expression gives 4294967296 and not 0. Read the element again.
- A field that has no value where it is declared is written `declare m_x: number`, and the constructor gives it one. Without `declare` it begins as `undefined`, and the engine keeps each fraction written to it later
  as an object of its own. `node tools/fields.ts src judge` puts the word where it is missing. A reference that a Real is often written to is a `realRef()` and not a `ref(0)`, for the same reason.
- A `FieldParse` table keeps its form, with the field's name for its address: `{ "Speed", INI::parseVelocityReal, NULL, offsetof( RollerData, m_speed ) }` is `['Speed', INI.parseVelocityReal, null, 'm_speed']`.
  The head of `src/engine/ini.ts` has the rest, and what the reference reads otherwise.
- `std::vector` is an array, `std::list` an array or the C++'s own linked fields, and `std::map` a map that is walked in the order of its keys. A hash map that is walked has its order settled in `docs/order.md`.
- Files of numbers, containers and formats import what they need directly. Files with classes of the game import from `src/engine/all.ts` and from nowhere else in the engine, since the classes refer to each other in circles.

## Saved games and recordings

**A loaded game is not the game that was saved, in Electronic Arts' code either.** The file holds no state of the random generator, loading puts the objects into the opposite order, and what each player sees is looked
for anew. So a loaded game is never held against the one that was not interrupted, but against the reference that has loaded the same file, with the same random numbers:

    node judge/port.ts <Zero Hour> --start "mission <campaign> <mission> <level>" --last 1000 --save 1000 --to <folder>
    node judge/port.ts <Zero Hour> --start "load <folder>/1000.sav" --last 2500 --dump <dump>

`GENERALS_JUDGE_PLAY` and `GENERALS_JUDGE_SAVE` do the same in the reference, and each program reads the other's files. The files are the same byte for byte but for the date, the bit `DRAWABLE_STATUS_SHADOWS`, which GeneralsX sets at once,
the sway of vehicles that only a drawn picture computes, and the height of the camera's place, which is 0 in Electronic Arts' code. The counter of particle systems and the angle of falling trees differ after loading (Electronic Arts' code counts the first on and forgets the second).

A recording (`--record <file.rep>`) has Electronic Arts' checksum. GeneralsX puts the length of each string before it; `judge.patch` takes that back, so the reference that plays a recording of the port says of each checksum whether it agrees.
Its dump differs from the game's all the same: while a recording plays nobody is the local player, for whom some scripts run.

## Files from others

Maps, saved games, recordings, mods and balance sets come from people whom nobody knows. What the C++ believes is held against the file here, in both engines and by both rules; the files of the game and ours are far below each of these ends, so they read as they always did.

- **Sizes and counts:** a list ends with its file, and nobody makes room for what a count promises before the bytes for it are there. A map is unpacked up to 256 MB, and has at most 524,288 chunks, and 10,000 each of teams, areas and buildings of a side. What is played on is no more than the largest map. A picture has at most 8,192 points on a side, a model 16 million points, a table a million texts.
- **Numbers of the rules** (INI files, `map.ini`): none is without an end. A thing is at most 10,000 in size, where the game has 1,117; no more than 1,000 of something are made at once, where it has 200; a cell of the partition is at least 10 and at most 10,000, where it has 40; snow has at most 1,000 flakes in a row, where it has 800.
- **Places and angles:** a thing of a map farther than 10,000,000 from its corner, or at no number, is not there, as one that is too high is not in the original. An angle beyond 65,536 is 0.
- **Loops that come back to where they were:** a block of a saved game with a size below 0, a train on a round track without a length, a row of mines of no size, defences at one and the same place, a way of a map that leads back into itself. A look, and the search for a free place, end where the map does: with a distance beyond a hundred million one step more is the same number again.
- **Names:** the map that lies in a saved game is laid over no other file than a map in the folder `Save`. Nothing from a file becomes HTML, and no address in one is called.

What is beyond such an end is not taken: such a map is not in the list, such a saved game cannot be loaded, such a picture or model is not seen. A number of the rules becomes the largest that may be. Whoever writes a reader: read and then make room, end each loop at the end of the file, and add a line to `test/strangersfiles.test.ts` and to `rust/ground/tests/strangers.rs`.

## Enums that differ in GeneralsX

`src/engine/enums.ts` is written by `tools/enums.ts`. It has the enums that the code uses, with Electronic Arts' values as Visual C++ sees them, where every enum is an `int`: `ERROR_BAD_INI` is negative.
`node tools/enums.ts <GeneralsMD/Code> --prove` compares it with a C++ program that includes the same headers, `--against <GeneralsX>` prints the differences below with all their numbers,
and `--against <Generals/Code>` what differs in Generals.

None of them changes a rule of the simulation. The port keeps Electronic Arts' values.

- Messages: GeneralsX adds `MSG_LOGIC_CRC_PLAYBACK` (29), `MSG_META_SELECT_NEXT_IDLE_WORKER`, `MSG_META_INCREASE_MAX_RENDER_FPS`, `MSG_META_DECREASE_MAX_RENDER_FPS`, `MSG_META_INCREASE_LOGIC_TIME_SCALE`,
  `MSG_META_DECREASE_LOGIC_TIME_SCALE`, `MSG_META_TOGGLE_PLAYER_OBSERVER`, `MSG_META_TAKE_SCREENSHOT_PNG`, `MSG_META_ALT_CAMERA_ROTATE_LEFT`, `MSG_META_ALT_CAMERA_ROTATE_RIGHT`, `MSG_META_TOGGLE_PAUSE`,
  `MSG_META_TOGGLE_PAUSE_ALT`, `MSG_META_STEP_FRAME` and `MSG_META_STEP_FRAME_ALT`, and has `MSG_BEGIN_AREA_SELECTION_HINT` and `MSG_END_AREA_SELECTION_HINT` for `MSG_AREA_SELECTION_HINT`.
  So the 137 messages from `MSG_BEGIN_META_MESSAGES` (29) to `MSG_HACK_HINT` (166) move by 1 to 15, and `GameMessageMetaTypeNames` with them. Those from 1000 on, which are sent and recorded, have the same numbers.
  `MSG_AREA_SELECTION` (1058) is `MSG_AREA_SELECTION_DEPRECATED` there and is no longer sent: a recording made with GeneralsX lacks it.
- Keys: DirectInput numbers a key by its scan code. GeneralsX counts them from 0 on Linux, so `KeyDefType`, `MappableKeyType` and `KeyNames` have other numbers. It also names the keys of the number pad
  (`MK_KPDEL`, `MK_KPSTAR`, `MK_KPMINUS`, `MK_KPPLUS`, `MK_KPENTER`), and adds `KEY_COUNT` and `KEY_STATE_MODIFIERS`.
- Added in the middle of an enum: `STATIC_GAME_LOD_VERY_HIGH` (3) with its name in `StaticGameLODNames`, so `STATIC_GAME_LOD_CUSTOM` is 4 and not 3 and `STATIC_GAME_LOD_COUNT` is 5, and `RECORDERMODETYPE_SIMULATION_PLAYBACK` (2), so `RECORDERMODETYPE_NONE` is 3 and not 2.
- Taken out: three values of `TerrainLOD` with their names in `TerrainLODNames` (`TERRAIN_LOD_STRETCH_NO_CLOUDS`, `TERRAIN_LOD_HALF_CLOUDS`, `TERRAIN_LOD_STRETCH_CLOUDS`), so those after them move up;
  `BATTLE_HONOR_OFFICERSCLUB`; `DRAWABLE_STATUS_TINT_COLOR_LOCKED` (a repair of `Drawable::colorTint`, drawing only).
- Added at the end, with their names in `KindOfMaskType::s_bitNameList`, `TheHordeActionTypeNames` and `TheCommandUsableInNames`: `KINDOF_NO_ATTACK_WARNING` (116, so `KINDOF_COUNT` is 117), `HORDEACTION_HORDE_FIXED` (1, so `HORDEACTION_COUNT` is 2; the default stays `HORDEACTION_HORDE`),
  `COMMANDUSABLE_OBSERVER` (4) and `COMMANDUSABLE_EVERYWHERE`. The original stops at a file that uses one of these names.
- Repaired lists: `TheMaxHealthChangeTypeNames` lacks `FULLY_HEAL` and the `NULL` at its end, `GameClientRandomVariable::DistributionTypeNames`, `GameLogicRandomVariable::DistributionTypeNames` and `DebrisDispositionNames` lack the `NULL`.
  With a wrong name the original reads on behind the list; the port says that the name is unknown. `TheEvaMessageNames` lost its last name, `EVA_INVALID`, which stands for `EVA_COUNT` and is never looked up.
- Other names for the same: `ATTITUDE_SLEEP`, `ATTITUDE_PASSIVE`, `ATTITUDE_NORMAL`, `ATTITUDE_ALERT`, `ATTITUDE_AGGRESSIVE` and `ATTITUDE_INVALID` for `AI_SLEEP` to `AI_INVALID` of `AttitudeType`, `WIN_STATUS_DRAGGABLE` for `WIN_STATUS_DRAGABLE`,
  `FIREWALL_TYPE_UNUSED` for `FIREWALL_TYPE_NETGEAR_BUG`. `COMPRESSION_MAX` is 13, the last kind, and not 1 (`COMPRESSION_REFPACK`).
- No longer in an enum, with the same value at 30 Hz: `LOGICFRAMES_PER_SECOND` (30, a variable since the rate can be 60; new are `BaseFps` and `DefaultSimulationRate`), `MAX_WALL_PIECES`, `PATHFIND_QUEUE_LEN`, `ENEMY_SCAN_RATE` of `AIHuntState` and `AIAttackAreaState`,
  `DEFAULT_FLOATING_TEXT_TIMEOUT`, `Keyboard::KEY_NAMES_COUNT` (`KEY_COUNT`). `Keyboard::KEY_REPEAT_DELAY` is given in milliseconds (`KEY_REPEAT_DELAY_MSEC`, `KEY_REPEAT_INTERVAL_MSEC`).
- `--against` also names what only counts or marks an end (`..._COUNT`, `..._MAX`), and what belongs to additions of GeneralsX. Five of these stand beside changed code of the simulation: `TightenPathInitMode_...` (`AIPathfind.cpp`: what an
  uninitialised variable holds in the original), `MAX_SKIRMISH_SIDES` (64 places where the original has 16), `InvalidRunway` (-1), `SparseMatchFinderFlags_` and `HORDEACTION_HORDE_FIXED`.

## The first game

The engine is Zero Hour's and plays Generals too, with the files of that game: `playGenerals()` (`src/engine/generals.ts`), once, before the engine starts.

- Where Electronic Arts' `Generals/` has another rule than `GeneralsMD/`, the line asks `RTS.GENERALS`, a constant of `basetype.ts`. What Zero Hour only added and Generals' files never name needs no question.
- `xfer` writes the version and the fields of the first game, so its saved games and the judge's dumps are its own.
- The drawing is Zero Hour's: Generals' own renderer is an older state of the same one.
- Upgrades are named by number in a recording, and the numbers count from the names that the lexicon of functions and the factory of modules take before them. `ZERO_HOUR_ADDED` leaves out what Generals does not have. The first upgrade has number 1586 there.
- `judge/port.ts`, `judge/orders.ts`, `judge/battles.ts` and `tools/play.ts` take `--generals`. `tools/original/generals.patch` is for the reference.
