# What the C++ leaves open

**About the engine in TypeScript ("the port" here), whose rules are only a fallback, and about the rules Original in `rust/`, which keep to the same list.** In which order things happen by Optimized, as most people play, says [fast-order.md](fast-order.md).

A C++ program may leave open in which order it does something, or read a value that nobody has set. Two builds of the same source can then play two different games.
This is the list of all such places that the simulation reaches, and what both sides do there: the port, and the reference that it is held against, GeneralsX with the four patches from `tools/original`.
`RETAIL_COMPATIBLE_CRC` is 1 there, which brings back some values that nobody has set.

Lines are those of the reference at `fec38713`, with Electronic Arts' line behind them where the place exists there. `ZH` is `GeneralsMD/Code/GameEngine/Source`, `Core` is `Core/GameEngine/Source`.

## Rules for both sides

1. **A map or a set is walked in the order of its keys:** numbers ascending, names ascending by their bytes, as `strcmp` and `<` on our strings do. Where the key is the address of a template, its name takes the place of the address.
2. **A hash map that is only looked up stays what it is.** Nobody sees its order. In the port it is a `Map`.
3. **A sort is stable:** what is equal stays in the order it came in. `Array.prototype.sort` does that.
4. **What nobody has set is 0,** `false` or `null`. The flag `-ftrivial-auto-var-init=zero` does it for the reference's local variables; `new` gives memory that is zero in Electronic Arts' code already. A variable that is declared inside a loop is 0 again in each round.
5. **Arguments with effects on each other** are evaluated from the last to the first, as gcc 15 does on x86-64 (measured; clang goes from the first to the last). The simulation has no such place, the client has three.

## Containers that are walked

| Reference | EA | Container | Who walks it | Does the result reach the game? | Order |
|---|---|---|---|---|---|
| ZH/Common/RTS/Team.cpp:110 | :115 | hash map of `TeamID` | `TeamRelationMap::xfer` | saved game only | ID ascending, patched |
| ZH/Common/RTS/Player.cpp:256 | :259 | hash map of `PlayerIndex` | `PlayerRelationMap::xfer` | saved game only | index ascending, patched |
| ZH/GameLogic/System/GameLogic.cpp:5658 | :4925 | hash map of names | `GameLogic::xfer`, `m_thingTemplateBuildableOverrides` | saved game only | name, patched |
| ZH/GameLogic/System/GameLogic.cpp:5698 | :4965 | hash map of names | `GameLogic::xfer`, `m_controlBarOverrides` | saved game only | name, patched |
| ZH/Common/RTS/ScoreKeeper.cpp:436 | :439 | map by address of template | `ScoreKeeper::xferObjectCountMap` | saved game only | name of the template, then the number, patched |
| ZH/GameLogic/ScriptEngine/ScriptEngine.cpp:288 | :297 | map by address of template | `AttackPriorityInfo::xfer` | saved game only | name of the template, then the number, patched |
| ZH/GameClient/InGameUI.cpp:5109 | :4706 | set by address of template | `InGameUI::selectMatchingAcrossRegion` | **yes:** the order of the IDs in `MSG_CREATE_SELECTED_GROUP_NO_SOUND`, and so the order of the units in the group | name of the template, patched |
| ZH/Common/RTS/ScoreKeeper.cpp:158, 171 | :161, :174 | map by address of template | `getTotalUnitsBuilt`, `getTotalObjectsBuilt` | yes, but it is a sum | any |
| ZH/GameLogic/ScriptEngine/ScriptEngine.cpp:269 | :278 | map by address of template | counts its entries | no | any |
| Core/GameClient/FXList.cpp:885 | no | hash map of name keys | looks for one name | no, a name occurs once | any |
| Core/GameClient/System/ParticleSys.cpp:3221, 3514, 3672, ScriptEngine.cpp:9343, 9559 | yes | hash map of names | destructor, particle editor, loading of textures | no | any |
| Core/Common/Audio/GameAudio.cpp:193, 898, 977, 1000 | yes | hash map of names | destructor, sounds of a map, search for music | no | any |

The checksum of a frame runs `crc()` and never `xfer()` (also in the reference's `XferDeepCRC`), so none of the first six reaches it. They do reach a dump that is written with `xfer()`, as the judge's is.
Before the patch the last two of these six followed the addresses of the templates. Two entries have the same name when the map has changed a template (`map.ini`) and a saved game was loaded: loading looks templates up by name
and finds the first form, while objects count for the changed one. When such a game is saved and loaded again, the entry that is written last stays, so the larger number does.

All other walks over hash maps are in the windows (`WindowVideoManager`), the network and the graphics drivers.
Hash maps that are only looked up: objects and drawables by ID, templates, weapons, armour, damage effects, particle systems, existence of files.
Outside of the network's menus every other `std::map` and `std::set` has numbers, names, `NameKeyType` or `BitFlags` as keys, never an address.

**`NameKeyType`.** Such a map is walked in the order in which the names got their numbers. So the port has to call `nameToKey` for the same names in the same order, also for names that only the client uses. `StaticNameKey` and the
function's own `static NameKeyType` get their number at the first use and not at the start.
GeneralsX asks for some names earlier, later or not at all; `rules.patch` and `generals.patch` take that back. So each name has the same number in the reference and in the port without a screen, also one that only a `map.ini` defines,
whose number an order carries. With a screen the windows have names too, so there the numbers behind the start depend on the menus that were open, in the original as well.
`TerrainLogic::addWaypoint` (Core/GameLogic/Map/TerrainLogic.cpp:1389) uses two of them in one argument list. That is harmless: reading the map's dictionaries has made both keys before.

## Sorts

| Reference | EA | What | Order of equals |
|---|---|---|---|
| ZH/Common/PartitionSolver.cpp:96, 99 | :94, :97 | units and transports by size, for the two script actions that load a team into transports. Reaches the game: it decides who sits where | as they came. EA uses `std::sort` of STLport, which keeps the order for up to 16 elements only; the reference uses `std::stable_sort` already |
| ZH/Common/MultiplayerSettings.cpp:118 | no | amounts of starting money | equals are identical |
| Core/GameClient/GameText.cpp:394, 429, 1319, 1979 | :370, :1154 | labels of texts, then `bsearch` | open when a label occurs twice in one file. Shown text only |

The rest sorts for drawing, for tools or for statistics.

Not a sort of the library, but the order of equals matters: these are written by hand in the C++, their order is settled, and it has to be translated statement by statement.

- `GameLogic::m_sleepyUpdates`, the heap of the update modules. Modules that wake in the same frame run in the order that the swaps of the heap leave.
- `SimpleObjectIterator::sort`, a merge sort of the objects in a range by distance or cost. The same in both sources.
- `SparseMatchFinder::findBestInfoSlow`: of two equally good matches the first wins.

## Comparisons of addresses

The tool lists 444 places that compare or subtract addresses, or turn one into a number. In GameLogic and Common all of them stay inside one array or string, or carry a small number in a `void *`. None gives an order.

## Order of evaluation

The tool lists 631 expressions, 200 of them in GameLogic and Common, of which 119 are the `addModule` lines of `ModuleFactory::init`. All of these were read, and those of the client and the libraries that the logic calls.
The simulation has no expression in which two operands draw random numbers, neither in the reference nor in Electronic Arts' code. No operand there changes what another one reads, whatever virtual function it calls.
Three argument lists draw twice from the client's generator:

| Reference | EA | What | Order |
|---|---|---|---|
| ZH/GameLogic/Object/Update/StructureCollapseUpdate.cpp:188, 216 | :190, :218 | shudder of a collapsing building, for its drawable | first y, then x; patched |
| Core/GameClient/System/ParticleSys.cpp:3351 | W3DParticleSys.cpp:190 | offset of a smudge | first y, then x; patched |

Drawing only, and not patched: `part_buf.cpp:1568` draws three numbers of a generator of its own for one colour. Calls that fill a cache, so that their order changes nothing: `AdaptiveDeltaMotionChannelClass::getframe` (motchan.cpp:895, 902).

The reference draws both parts of the smudge from -0.06 to 0.06. In Electronic Arts' code y goes from -0.03 to 0.03, and the port follows that.

**A trap of the port.** JavaScript evaluates everything from left to right. C++ since 2017, and so the reference, takes the right side of `=` and `+=` first. In `x += f()` JavaScript reads `x` before the call, C++ after it.
The tool finds no `+=` in the engine whose right side changes the left one, so `x += f()` may stay. `a[i] = f()` is safe as well, except in the drawing code: `*pDestData++ = ... *pDestData ...` (WorldHeightMap.cpp:2613 to 2615) reads the old
place, since the right side comes first.

## Values that nobody has set

With rule 4 all of these are 0 on both sides.

| Reference | EA | Value | When it is read without being set | Reaches the game? |
|---|---|---|---|---|
| ZH/GameLogic/Object/Locomotor.cpp:1279 | :1187 | `relAngle` in `moveTowardsPositionTreads` | the vehicle turns around a point that is not its centre and has its goal within 0.1 of that point | yes: with 0 it does not slow down for a turn |
| ZH/GameLogic/Object/Update/StealthUpdate.cpp:614, 875 | :618, :875 | `stealthDelay`, `orderIdlesToAttack` | the rider decides about stealth and has no `StealthUpdate` | yes: when the vehicle may hide again |
| ZH/GameLogic/Object/Update/AIUpdate/JetAIUpdate.cpp:556 | :558 | `pos` in `JetOrHeliTaxiState::onEnter` | the airfield is a plain `ParkingPlaceBehavior` with a `LandingDeckHeightOffset`, whose `calcBestParkingAssignment` only returns FALSE | yes: where the jet taxies to |
| ZH/GameLogic/Object/Update/DockUpdate/RailedTransportDockUpdate.cpp:414 | :414 | `finalPos` in `doPushOutDocking` | the transport's model lacks the bone `DOCKWAITING07` | yes: the unloaded object goes to the transport's own place |
| ZH/GameLogic/ScriptEngine/ScriptConditions.cpp:1056 | :1067 | `relationDescriber` in `evaluateEnemySighted` | the script asks for a relation other than 0, 1 or 2 | yes: what the condition answers |
| ZH/GameLogic/Object/Behavior/ParkingPlaceBehavior.cpp:815 | :773 | `ppinfo.hangarInternal`, `hangarInternalOrient` | no parking place is free for a new aircraft | yes: its position |
| ZH/GameLogic/Object/Update/AIUpdate/JetAIUpdate.cpp:875 | :873 | all of `ppinfo` | the airfield has given away the place of an aircraft that takes off | yes: its lift |
| Core/GameLogic/Map/TerrainLogic.cpp:986 | :951 | `t` in `Bridge::getBridgeHeight` | the plane of the bridge is vertical | yes: a height |
| Core/GameLogic/AI/Pathfinder/PathfindLayer.cpp:242 | AIPathfind.cpp:3414 | `bridgeBounds` | no piece of a wall is left | yes: the cells of the wall |
| ZH/GameLogic/AI/AISkirmishPlayer.cpp:1011 | :994 | `buildPos` | the computer's list of buildings has no command centre | yes: where it builds |
| Core/GameLogic/Map/TerrainLogic.cpp:2547 | :2498 | `p[i].z` | always, for the water grid | no, unless the water is tilted |
| ZH/GameLogic/ScriptEngine/ScriptActions.cpp:3051 | :2995 | `mask` in `getHumanPlayerMask` | always. The players come in with `&=`, so from 0 it stays 0 | yes: a script that reveals or shrouds the map around a waypoint and names no player does nothing. In Visual C++'s machine code the address of the waypoint's name lies there, so with one person it hangs on the memory whether he sees it, and with two nobody does. Of the games' own maps only one has such scripts, and they are switched off |
| ZH/GameLogic/Object/Update/ParticleUplinkCannonUpdate.cpp:332 | :333 | `pos` | the cannon is fired without a place, an object or a waypoint | yes: where the beam goes |
| ZH/GameLogic/Object/Body/ActiveBody.cpp:1027 | :1015 | `pos` | fewer bones than expected | no: particles |

Electronic Arts' code reads more such values, which the reference has set in its source. The port takes the reference's value, since the first build's value was whatever lay on the stack (two rows depend on `RETAIL_COMPATIBLE_CRC`, and are as with 1):

| Reference | EA | Value | Set to |
|---|---|---|---|
| Core/GameLogic/AI/AIPathfind.cpp:397 | `Pathfinder::classifyFence` | `cellBounds.hi` | 0 for the first object that `processDestroyList` takes away in a frame, else 1000000: `m_classifyFenceZeroInit` |
| Core/GameLogic/AI/AIPathfind.cpp:3574 | :7185 | `newCostSoFar` in the search for a ground path | 0 when the search begins, then what the last cell left, also across `parentCell`s. It is read without being set anew when the neighbour is the goal |
| Core/GameLogic/AI/AIPathfind.cpp:4763 | :8419 | `pos` in `tightenPathCallback` | what `m_tightenPathInitMode` gives |
| ZH/GameLogic/AI/AIPlayer.cpp:1115 | `AIPlayer::onUnitProduced` | `supplyTruck` | `true`, patched. That is what the original's build has, says the reference, which sets it for Visual C++ 6 only and takes `false` else. So a new dozer neither becomes the one that repairs nor makes the computer build at once |
| ZH/GameLogic/Object/PartitionManager.cpp, `getClosestObjects` | :3258 | `closestVec` | `maxDist` three times. Nobody reads it, says the reference |
| ZH/GameLogic/Object/Update/DockUpdate/DockUpdate.cpp:521 | :512 | `approachBones` | 0 |

**Memory that is saved as it lies.** `xferUser` hands over the bytes of a struct, also those between its fields. The tool finds two structs with such bytes or addresses: `ProductionUpdate::m_doors` (ProductionUpdate.cpp:1421), four times 16 bytes, of which
the last 3 belong to no field and are 0; and `RadiusDecal` (SpectreGunshipUpdate.cpp:898), which only a saved game of version 1 holds. `BitFlags::xfer` (BitFlagsIO.h:218) adds `sizeof( this )` bytes to the checksum: 8 in the reference, 4 in the original.

**Why two flags.** gcc may delete the zeroing of memory in front of a constructor, since a new object has no value by the language's rules. A small program loses it from `-O1` on, and keeps it with `-fno-lifetime-dse`; clang never deletes it.
In today's reference the allocators are real calls, so nothing is lost yet, but nothing guarantees that.

## Memory that is read after it was given back

Electronic Arts' memory pools leave a deleted object as it is and give its place away again as the first one: what was given back last goes first. So such a read has a settled result in the original, the same as in the reference, whose pools are the same.

| Reference | EA | Who reads what | In the port |
|---|---|---|---|
| Core/GameLogic/AI/AIPathfind.cpp:6660 | :10137 | `Pathfinder::moveAllies` walks a path backwards and sends away who stands on it. Those send others away, also the one whose path this is, and he deletes it. The walk goes on over the deleted nodes, or over those of the path that was made there since | `PathNode` and `Path` come from a `MemoryPool` (gamememory.ts), which gives its blocks away in the same order. `newInstance()` sets every field |
| ZH/GameLogic/AI/TurretAI.cpp:1017, AIStates.cpp:5666 | yes | who attacks compares the team that his victim had at the beginning with its team now. A computer player deletes a team and makes the next one in the same frame, and the victim gets into it | `Team.m_address`, from a `MemoryPool`, is compared |
| ZH/GameLogic/AI/AIStates.cpp, `AIAttackState::update` | yes | compares `m_lockedWeaponOnEnter`, a weapon that an upgrade has replaced since, with the new weapon | the new weapon of a slot takes the old one's object (weaponset.ts) |

Such a place shows without the port: build the reference a second time with the address sanitizer, which keeps aside what was given back
(`-DRTS_BUILD_OPTION_ASAN=ON -DCMAKE_CXX_FLAGS="-fsanitize=address -fsanitize-recover=address -fno-optimize-sibling-calls"`), and play the same recording with both (`ASAN_OPTIONS=halt_on_error=0:detect_leaks=0`). The sanitizer names every read,
and where the draws of the two part, an address was compared. 80 missions that nobody plays, 112 battles of computers and 32 of people were played so. Beside the three above only `GameLogic::logicMessageDispatcher` reads such memory: it asks the group of
the selected units for its count when the order has taken all of them into another group. That is a repair of the reference; the original looks for the group in its list and does not find it.

## Before main()

14 variables are made before `main()` by code that also runs for a variable of another file. None matters: an empty string that is copied before it is made is empty as well, and the others are empty lists and dictionaries, graphics, threads and profiling.

## Where the reference keeps things otherwise than Electronic Arts

The order is the same in each: the pathfinder's open list (a heap with a counter for a sorted list: lower cost first, equals first in first out; with `s_useFixedPathfinding` the higher cost so far goes before that), the objects in a cell of the partition manager (an array walked from its end for a list that grows at
its head), objects by ID and weapons by name (a hash map for a search).

When a search ends, `PathfindCell::releaseOpenList` gives the cells' infos back by rising cost, as Electronic Arts' list does. GeneralsX gives them back as they lie in the array of its heap; `rules.patch` sorts first, and the port's list is sorted. The order decides
which info, with which old values in it, the next search gets.

## How the list was made, and how to make it again

`tools/original/order.cpp` reads the syntax tree of clang for all 977 C++ files of Zero Hour's game (43,517 functions and variables). `tools/order.ts` puts the facts together and follows every call, virtual ones into all overrides.
An expression is listed when one operand writes a field, a variable or memory that another one reads or writes, or when it calls through a pointer to a function.

```
clang++ -std=c++17 -fno-rtti -O1 $(llvm-config-18 --cxxflags | sed 's/-std=[^ ]*//') tools/original/order.cpp -o order -L$(llvm-config-18 --libdir) -l:libclang-cpp.so.18.1 -lLLVM-18
ORDER_TOOL=./order node tools/order.ts read <reference with the four patches, built> <folder for the facts>
node tools/order.ts list <folder of the facts>
```

Reading takes 17 minutes of processor time (2.5 minutes on 8 threads), listing 30 seconds. `tools/original/order-planted.cpp` holds 18 planted faults, numbered, and one innocent line, `quiet`. `list` has to name 17 of them, `list ... unset` number 9, and none `quiet`:

```
./order --source=$PWD/tools/original tools/original/order-planted.cpp -- -std=c++20 > <folder>/planted.facts && node tools/order.ts list <folder>
```

Values that nobody has set: `clang -Wconditional-uninitialized`, `gcc -Wall -O2` and clang's analyser over the 517 files of GameLogic, Common and what they call, and each local object whose constructor leaves a field open (`node tools/order.ts list <folder> unset`).

What this cannot see: a pointer that is used after its object is gone. The memory pools give the place to the next object of the same kind, so such a pointer sees a stranger in C++ and the dead object in the port. The reference says that `AIGroup` does this
(`RETAIL_COMPATIBLE_AIGROUP` in GameDefines.h). A build with `RTS_BUILD_OPTION_ASAN=ON` finds these places in a recorded game.
