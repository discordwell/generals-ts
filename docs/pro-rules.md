# Rules that players agree on

## Known faults closed

The name of the rule is `faultsClosed`. Everything may be built and used, and what gives an advantage only by a fault of the original does not work. Without the rule the faults stay as they are in the original, since every result is held against it.

The rule is asked in the logic, at the place where the fault begins, and never on the screen. So an order that somebody has made himself does nothing either, and all machines come to the same state. `Pro.faultsClosed` is the question in the code,
`src/engine/knownfaults.ts` has what several places need, `test/knownfaults.test.ts` has a test for each. *Unfinished* means `OBJECT_STATUS_UNDER_CONSTRUCTION`, and a building that is being sold has that status too.

### Superweapons before their time

- **What players do:** they get the storm of rockets among other chosen units and order an attack on the ground. It fires all of its rockets at any time of its countdown.
- **Why the original lets them:** the rockets are an ordinary weapon of a building with an ordinary `AIUpdateInterface`. Only the screen keeps orders to attack away from it.
- **The rule:** `AIUpdateInterface::aiDoCommand` drops every command with `CMD_FROM_PLAYER` for a structure one of whose `OCLSpecialPower` modules has, in the list that `findOCL` gives, an `AttackNugget`. The power itself attacks with `CMD_FROM_AI`.
  An order to stop is dropped too: a storm that is broken off keeps loaded rockets, which would fly without the wait at the next one.

### Powers of unfinished buildings

- **Why:** the countdown begins in `SpecialPowerCreate::onBuildComplete`. Until then the frame in which the power is ready is 0, so it counts as ready.
- **The rule:** while its object is unfinished, `SpecialPowerModule::isReady` is false, `getPercentReady` is 0, and the four `doSpecialPower...` do nothing.

### Supplies before their time

- **What players do:** they disable their own drop zone, with a vehicle that cooks buildings, while the last piece is built. The first drop comes at once and not after two minutes.
- **Why:** `OCLUpdate::update` adds 1 to `m_nextCreationFrame` in each frame in which the building is disabled. 0 stands there for a countdown that has not begun, and `shouldCreate` no longer finds it.
- **The rule:** a disabled building adds 1 only if `m_nextCreationFrame` is not 0. The countdown begins in the first frame in which the building is finished and not disabled.

### Tunnels that are not finished

- **What players do:** they begin a tunnel in the enemy's base and let everybody out of it, by the order to evacuate, by the one for a single unit, or by selling it.
- **Why:** Zero Hour enters a tunnel in the player's `TunnelTracker` when the object is made, for the sake of the sneak attack, whose tunnel is finished from the start. And `TunnelContain` hands every question on to that tracker, whether it is entered there or not.
- **The rule:** `onObjectCreated` enters only a tunnel that is not unfinished, `onBuildComplete` enters the others. A tunnel that is not entered has no list, no units, no room and no nemesis, heals nobody, and does nothing when it is sold, bombed or told to let
  somebody out. When the last finished tunnel falls, whoever is inside dies, also when another tunnel is being built; when it is sold, they come out of it.

### Orders to unfinished buildings

- **What players do:** they switch between two groups with their keys while they click. The button of the first building reaches the second, which is unfinished: it makes units, is sold, researches.
- **Why:** nothing in the logic asks whether the building stands.
- **The rule:** before an order is carried out, `logicMessageDispatcher` takes every unfinished object out of the group of the chosen, except for `MSG_DOZER_CANCEL_CONSTRUCT`. The player's choice itself stays. The point where units gather names its building in the
  order and may be set.

### Leaving what one is not in

- **Why:** `privateExit` believes the order. Whoever is told to leave a building that he is not in is put to its door, from anywhere.
- **The rule:** `privateExit` and `privateExitInstantly` do nothing unless the unit is in `getContainedItemsList` of what it is to leave.

### Building from inside of something

- **What players do:** a worker with two tasks, one to build and one to repair, gets into a car that stands beside the site. He builds from the inside, where nobody can shoot him, and goes on when the car drives away.
- **Why:** an order and the change to being held both cancel the current task only. The other one begins as soon as his `AIUpdateInterface` is idle, and inside of a car it always is.
- **The rule:** as long as `getContainedBy` is not null, `DozerPrimaryStateMachine` leaves its idle state for no task, and a `DozerActionState` ends with failure. The tasks stay and begin when he is out.

### Through walls and inside of them

- **What players do:** they order a dozer to repair a building, or a soldier to capture one, and then send him to the other side. He walks through it. Stopped in the middle he stands inside: a dozer nobody finds, or a soldier who captures the building from
  within.
- **Why:** whoever repairs or captures ignores that building as an obstacle (`m_ignoreObstacleID`), and this ends only with the movement and not with the errand.
- **The rule:** `aiDoCommand` with `CMD_FROM_PLAYER` first sets `m_ignoreObstacleID` to none, for all but aircraft and but for `AICMD_EVACUATE` and `AICMD_EVACUATE_INSTANTLY`. An errand that needs it sets it again itself.
- **Whoever stands inside comes out:** in the first update of `AIIdleState` after it was entered a unit goes to the place that `placeBeside` gives, with `CMD_FROM_AI`, when all of this is true: it can move, moves on the ground, is no aircraft, is on the ground layer and in
  nothing; the cell under it is an obstacle of a building whose shape covers its middle; it does not use an ability, has no task of a dozer and is no slave of that building.

### Under one's own building

- **What players do:** a worker who is shut in between buildings puts a new one over himself, builds it from below, and stays there.
- **Why:** the place where he works is looked for around him while the building already stands on him.
- **The rule:** when the shape of the new building covers the builder's middle, `placeBeside` looks for his place before the building is made. With none, `isLocationLegalToBuild` with `CLEAR_PATH` says `LBC_NO_CLEAR_PATH`. Otherwise all three points of the task are
  that place.

### A way that was there before the building

- **Why:** a way is found once. Whoever is under way when a building is begun on it walks through the building.
- **The rule:** when `classifyObjectFootprint` has put in a structure, every unit that has a way, moves on the ground and does not ignore this structure looks for its way again, if a piece of it (between the nodes of `getNextOptimized`) comes nearer to the structure's middle than
  the radius of its bounding circle and 10. It asks for the same way again (`m_waitingForPath`, `queueForPath`) and goes on by the old one until then. Whoever already waits for a way, needs no search, or only makes room for another unit, is left out.

### The place beside a building

`placeBeside` tries circles around the middle of the building, from its smaller radius and the unit's radius on, each 10 wider, up to the radius of the bounding circle and 100. On each it tries `ceil(6 * distance / 10)` places: the first in the direction of the unit, then by turns to
the right and to the left of that, `2 * PI / count` farther each time. The first one that `PartitionManager::tryPosition` accepts, with the unit as `sourceToPathToDest` and `maxZDelta` 10, and that is not nearer to the shape than the unit's radius, is
taken.
