# Known faults of the original that are repaired

**Both engines have them up to number 8. A new one goes into `rust/` alone, as 9 and 10 have:** the rules in TypeScript are only a fallback, and finished.

In a game by the rules "Optimized", in both games, these faults do not exist. Everything may be built and used, and what gives an advantage only by a fault of the original does not work. By the rules "Original" all of them are there, as in 2003. All but two, with which nobody can play on. In the Generals Challenge, on the map of the laser general, helicopters that wait to be built count as destroyed, and his script orders new ones for each of them. They double until the game stands still: seen after 37 minutes. By both rules no more than 500 teams of a kind wait now. And in a mission a convoy that follows the way of a script can wedge at a narrow place, seen in the second mission of the USA in Zero Hour: who is barred and still has to turn never gets to the original's own way out, which is to go through the other one after a second, and the mission can neither be won nor lost. Who follows such a way in a mission and has stood blocked on one spot for a minute goes through whoever bars it, and nobody else does. (By "Optimized" vehicles steer around each other in another way, and of two that lock each other one is let through.)

A game says the number of its repairs at its head: `F3` behind the slots in the settings (recordings have them too), and a number in the block `CHUNK_ProRules` of a saved game. Without a number it has none of them. That holds for the rules "Original", for missions, for recordings and saved games from before,
and for the comparison with the original. In a room each program says its number, and two that differ are told so. `REPAIRS` in `src/engine/prorules.ts` is the newest number, for the page and both engines. Whoever adds a repair, or changes what one does,
makes that number one higher, there and in the file below, and asks for it in Rust (`w.repairs() >= 9`), so that recordings go on as they were. 1 and 2 were the numbers of the night on which the list grew. No rules of their own are kept for them: such a recording plays by those of 3 and can come to another end. What came with 4, 5 and 6 stands [at the end](#the-repairs-of-number-4).

The engine in Rust has it in `rust/rules/src/filerepairs.rs`. It gets the number of the game from the page, and asks `w.repairs() >= 4` where a repair is newer than 3, and for all up to 3 `w.isOptimized()`.

TheSuperHackers have repaired some of these in the C++, under the same licence. Of the first list after theirs are: supplies before their time, powers of unfinished buildings, leaving what one is not in, power that is lost for ever, one crate for several, into a helicopter in the air, and a plan that
stays. The others are ours, or differ from theirs, as with half a pair and with the bonus that comes and goes.

Each repair asks `Pro.repairs` in the logic, at the place where the fault begins, and never on the screen, but for one that says so. So an order that somebody has made himself does nothing either, and all machines come to the same state.
`src/engine/knownfaults.ts` has what several places need, and `test/knownfaults.test.ts` and `test/complainedfaults.test.ts` have tests. `node judge/faults.ts <folder of Zero Hour>` plays each fault in a small game, with the repairs and without, and beside it what has to go on working. *Unfinished* means `OBJECT_STATUS_UNDER_CONSTRUCTION`.

## Superweapons before their time

- **What players do:** they get the storm of rockets among other chosen units and order an attack on the ground. It fires all of its rockets at any time of its countdown.
- **Why the original lets them:** the rockets are an ordinary weapon of a building with an ordinary `AIUpdateInterface`. Only the screen keeps orders to attack away from it.
- **The repair:** `AIUpdateInterface::aiDoCommand` drops every command with `CMD_FROM_PLAYER` for a structure one of whose `OCLSpecialPower` modules has, in the list that `findOCL` gives, an `AttackNugget`. The power itself attacks with `CMD_FROM_AI`.
  An order to stop is dropped too: a storm that is broken off keeps loaded rockets, which would fly without the wait at the next one.

## Powers of unfinished buildings

- **Why:** the countdown begins in `SpecialPowerCreate::onBuildComplete`. Until then the frame in which the power is ready is 0, so it counts as ready.
- **The repair:** while its object is unfinished, `SpecialPowerModule::isReady` is false, `getPercentReady` is 0, and the four `doSpecialPower...` do nothing.

## Supplies before their time

- **What players do:** they disable their own drop zone, with a vehicle that cooks buildings, while the last piece is built. The first drop comes at once and not after two minutes.
- **Why:** `OCLUpdate::update` adds 1 to `m_nextCreationFrame` in each frame in which the building is disabled. 0 stands there for a countdown that has not begun, and `shouldCreate` no longer finds it.
- **The repair:** a disabled building adds 1 only if `m_nextCreationFrame` is not 0. The countdown begins in the first frame in which the building is finished and not disabled.

## Tunnels that are not finished

- **What players do:** they begin a tunnel in the enemy's base and let everybody out of it, by the order to evacuate, by the one for a single unit, or by selling it.
- **Why:** Zero Hour enters a tunnel in the player's `TunnelTracker` when the object is made, for the sake of the sneak attack, whose tunnel is finished from the start. And `TunnelContain` hands every question on to that tracker, whether it is entered there or not.
- **The repair:** `onObjectCreated` enters only a tunnel that is not unfinished, `onBuildComplete` enters the others. A tunnel that is not entered has no list, no units, no room and no nemesis, heals nobody, and does nothing when it is sold, bombed or told to let
  somebody out. When the last finished tunnel falls, whoever is inside dies, also when another tunnel is being built; when it is sold, they come out of it.

## Orders to unfinished buildings

- **What players do:** they switch between two groups with their keys while they click. The button of the first building reaches the second, which is unfinished: it makes units, is sold, researches.
- **Why:** nothing in the logic asks whether the building stands.
- **The repair:** before an order is carried out, `logicMessageDispatcher` takes every unfinished object out of the group of the chosen, except for `MSG_DOZER_CANCEL_CONSTRUCT`. The player's choice itself stays. The point where units gather names its building in the
  order and may be set.

## Leaving what one is not in

- **Why:** `privateExit` believes the order. Whoever is told to leave a building that he is not in is put to its door, from anywhere.
- **The repair:** with `CMD_FROM_PLAYER`, `privateExit` and `privateExitInstantly` do nothing unless the unit is in `getContainedItemsList` of what it is to leave.

## Building from inside of something

- **What players do:** a worker with two tasks, one to build and one to repair, gets into a car that stands beside the site. He builds from the inside, where nobody can shoot him, and goes on when the car drives away.
- **Why:** an order and the change to being held both cancel the current task only. The other one begins as soon as his `AIUpdateInterface` is idle, and inside of a car it always is.
- **The repair:** as long as `getContainedBy` is not null, `DozerPrimaryStateMachine` leaves its idle state for no task, and a `DozerActionState` ends with failure. The tasks stay and begin when he is out.

## Through walls and inside of them

- **What players do:** they order a dozer to repair a building, or a soldier to capture one, and then send him to the other side. He walks through it. Stopped in the middle he stands inside: a dozer nobody finds, or a soldier who captures the building from
  within.
- **Why:** whoever repairs or captures ignores that building as an obstacle (`m_ignoreObstacleID`), and this ends only with the movement and not with the errand.
- **The repair:** `aiDoCommand` with `CMD_FROM_PLAYER` first sets `m_ignoreObstacleID` to none, for all but aircraft and but for `AICMD_EVACUATE` and `AICMD_EVACUATE_INSTANTLY`. An errand that needs it sets it again itself. So whoever gets his first order while he leaves a factory or a house goes around it, where the original sends him through its walls.
- **Whoever stands inside comes out:** in the first update of `AIIdleState` after it was entered a unit goes to the place that `placeBeside` gives, with `CMD_FROM_AI`, when all of this is true: its last command came from the player (`getLastCommandSource`; a map may put others inside on purpose); it can move, moves on the ground, is no aircraft, is on the ground layer and in
  nothing; the cell under it is an obstacle of a building whose shape covers its middle; it does not use an ability, has no task of a dozer and is no slave of that building.

## Under one's own building

- **What players do:** a worker who is shut in between buildings puts a new one over himself, builds it from below, and stays there.
- **Why:** the place where he works is looked for around him while the building already stands on him.
- **The repair:** when the shape of the new building covers the builder's middle, `placeBeside` looks for his place before the building is made. With none, `isLocationLegalToBuild` with `CLEAR_PATH` says `LBC_NO_CLEAR_PATH`. Otherwise all three points of the task are
  that place.

## In places that nobody can reach

- **What players do:** a worker begins a building over himself, and in the same moment another one on a plateau or an island to which no way leads.
- **Why:** the zones of the ground are worked out anew some time later. A cell below a new building has none until then (`UNINITIALIZED_ZONE`), and `clientSafeQuickDoesPathExistForUI` says yes to every place.
- **The repair:** with `CLEAR_PATH`, `isLocationLegalToBuild` asks from the *known ground* of the builder. If that is not his own place, `clientSafeQuickDoesPathExistForUI` from there to the place has to be true, and with no known ground it says `LBC_NO_CLEAR_PATH`. The zones are worked out anew
  only every 300 frames. So who stands where a building was begun, sold or destroyed must not be refused before that: he builds wherever he can get to.
- **Known ground** is the unit's own position when `getEffectiveZone` of its cell is not `UNINITIALIZED_ZONE`. Otherwise it is found cell by cell, from the unit's cell on, first come first served, each time in the order x + 1, y + 1, x - 1, y - 1. Cells without a zone that are clear, rubble or an obstacle are walked over.
  The first cell with a zone that is clear or rubble is it, at its middle and the height of the ground.

## A way that was there before the building

- **Why:** a way is found once. Whoever is under way when a building is begun on it walks through the building.
- **The repair:** when `classifyObjectFootprint` has put in a structure, in any frame but the first (0), every unit that has a way, moves on the ground and does not ignore this structure looks for its way again, if a piece of it (between the nodes of `getNextOptimized`) comes nearer to the structure's middle than
  the radius of its bounding circle and 10. It asks for the same way again (`m_waitingForPath`, `queueForPath`) and goes on by the old one until then. Whoever already waits for a way, needs no search, or only makes room for another unit, is left out.

- **Who is left out since number 10:** whom a script leads exactly from point to point (`AI_FOLLOW_WAYPOINT_PATH_AS_TEAM_EXACT`, `..._AS_INDIVIDUALS_EXACT`). His way was never asked for, so `m_requestedDestination` says where he wanted to go before, or the corner of the map, and he drove there.

## What scripts hear of

- **A fault of ours, with 60 steps a second:** some things last a single step: that somebody is at the end of his way (`m_completedWaypoint`), that somebody has gone into a house (`m_playerEnteredMask`), that a bridge has fallen or stands again (`m_bridgeDamageStatesChanged`).
  Scripts have their turn 30 times a second, in every second step, and missed about half of it. In a mission of Zero Hour trucks full of explosives reached their buildings and stood there.
- **The repair (number 10, in Rust alone):** it lasts until the scripts have had their turn (`haveScriptsLooked`). Whoever asks for it in each turn hears of it once, as with 30 steps.

## Power for nothing, and power lost for ever

- **What players do:** they switch the overcharge of a reactor on while it is disabled. When it works again it gives the bonus twice, and one of the two stays when they switch it off. This can be repeated. An upgrade that is finished while its plant is disabled counts twice in
  the same way. Against others: they disable an unfinished power plant and then destroy it, and its owner lacks its power for the rest of the game.
- **Why:** `Object::onDisabledEdge` takes away and gives back what the building yields *with* its bonus, and does so for an unfinished one too, which has given nothing. The bonus itself is added and taken away without a question whether the building is disabled.
- **The repair:** `Energy::addPowerBonus` and `removePowerBonus` do nothing for an object that is disabled. `onDisabledEdge` changes nothing in the power of an unfinished building.

## Units for nothing

- **What players do:** two soldiers come for one price, one after the other. Between the two they cancel and have all of the money back.
- **The repair:** `ProductionUpdate::cancelUnitCreate` gives back `floor(cost * (total - produced) / total)`, with the two numbers of the `ProductionEntry`. The same holds when the building is sold.

## One crate for several

- **Why:** a crate that is taken goes at the end of the frame, and until then everybody who touches it takes it.
- **The repair:** `CrateCollide::isValidToExecute` is false when its own object is destroyed. This also holds for whoever takes a vehicle or a building by touching it: he takes one.

## Shots without a reload

- **What players do:** they drive in and out of the reach of a speaker tower. A nuke cannon then fires many times as often as it should. All others stop firing altogether when the bonus changes often enough.
- **Why:** `Weapon::onWeaponBonusChange` begins the reload anew. When the weapons of a unit share their reload it also gives all of them the status `RELOADING_CLIP`, and at the next change the time for a clip counts, which is 0 for a weapon that has no clips.
- **The repair:** let `now` be the frame, `whole` what the reload takes until now (`m_whenWeCanFireAgain - m_whenLastReloadStarted`) and `delay` the new time that the original computes. Then `left` is `ceil(delay * (m_whenWeCanFireAgain - now) / whole)`, `m_whenWeCanFireAgain` becomes `now + left`
  and `m_whenLastReloadStarted` becomes `now + left - delay`. Both are unsigned and of 32 bits: a start before frame 0 wraps around, and so does the subtraction in `whole`. The other weapons that share the reload get this weapon's status. When they share it, `WeaponSet::weaponSetOnWeaponBonusChange` asks only the weapon with the greatest `m_whenLastReloadStarted`, the first of them if several have it.

## Supplies carried by nobody

- **What players do:** they shut a truck in beside a supply dock, with unfinished buildings for example. It takes supplies and is paid for them without going to its centre.
- **Why:** whoever finds no way goes as near as he can. The state machine for docks takes the end of the way for the arrival.
- **The repair:** `AIDockProcessDockState::onEnter` cancels the dock and fails when the distance from the unit to the dock (`FROM_BOUNDINGSPHERE_2D`) is more than 100. In crowds of trucks and workers it is 40 at most.

## Selling what has no button for it

- **What players do:** as with unfinished buildings above, they sell an oil derrick, or a house in which their soldiers sit.
- **The repair:** the orders that a game over a network leaves out (`isOrderHarmless`) are left out in every game with the repairs. One of them is `MSG_SELL` when anything that is chosen has no button to sell it.
  The button stands in the command set or, for what makes something every so often (`OCLUpdate`), in the window of its timer: so a supply drop zone, which has no command set, can be sold, and an oil derrick cannot.

## Buildings in one and the same place

- **What players do:** several workers get the order to build at one place in the same frame. All of these buildings stand in each other.
- **Why:** a new object is entered in the cells of the partition with the next update only, and until then nobody who asks for a free place finds it.
- **The repair:** `construct` of dozers and workers calls `updateCellsTouched` of the new object as soon as it has its place.

## Into a helicopter in the air

- **What players do:** they let soldiers out, the helicopter flies off, and an order puts them back into it from the ground.
- **Why:** `AIEnterState` waits for the landing only if the soldier himself is not above the ground. For some time after he has come out he is, by a little.
- **The repair:** when his last command came from the player, he also waits when he is above the ground himself, unless one of the two reaches to the height of the other: `z + getMaxHeightAbovePosition()` of each is at least `z` of the other. For what stands on the ground nobody waits,
  also when it stands higher than he does.

## Hidden for ever

- **Why:** `StealthUpdate` does not run while its object is disabled. Whoever is hidden at that moment is not found by any detector and cannot be shot at. A vehicle that loses its crew while it is hidden stays hidden until somebody happens to get in.
- **The repair:** it runs for everything that is disabled. If the object is disabled and not held it neither hides nor ends its hiding, and is found or lost as always. Without a crew (`DISABLED_UNMANNED`) it loses `OBJECT_STATUS_STEALTHED`.

## A plan that stays with whoever has lost it

- **What happens:** when a strategy centre with a plan is captured its old owner keeps the plan, with a fifth more range for example, for the rest of the game. When the new owner loses the building he is one plan short: the next one that he chooses does nothing.
- **The repair:** `BattlePlanUpdate::onCapture` calls `changeBattlePlan` with -1 for the old owner and with 1 for the new one, if a plan is in force. The old owner's call gets a copy of the bonuses, since it turns them round.

## What a building that has only been begun does to others

To begin a building costs nothing, since whoever cancels it has all of the money back. Players use it for what no building is there for.

- **A shield against shots.** Projectiles burst at it, and whoever looks for a place to shoot from goes around it. **The repair:** `WeaponTemplate::shouldProjectileCollideWith` is false for an unfinished building that is not the victim itself, and `attackBlockedByObstacleCallback`
  goes on at a cell whose obstacle is unfinished.
- **Crates taken away.** Whatever lies where a building is begun is gone. **The repair:** a crate (`KINDOF_CRATE`) without a `SalvageCrateCollide` is not removable, and `isLocationClearOfObjects` says `LBC_OBJECTS_IN_THE_WAY` when the building would stand on it. Scrap is cleared away as before.
- **Demo traps set off.** **The repair:** see "A demo trap" below.
- **The fire of guards.** Whoever guards a place shoots at the nearest enemy, also at a building of which nothing stands, and an aircraft has nothing left then. **The repair:** `AIGuardMachine::lookForInnerTarget` looks first among everything that is not unfinished. Only when there is nothing it looks as before,
  and an aircraft does not even then.

What is fair stays: a building may be begun to clear away scrap and ruins, to level the ground, to mislead a scout, and to shut others in.

## The place beside a building

`placeBeside` tries circles around the middle of the building, from its smaller radius and the unit's radius on, each 10 wider, up to the radius of the bounding circle and 100. On each it tries `ceil(6 * distance / 10)` places: the first in the direction of the unit, then by turns to
the right and to the left of that, `2 * PI / count` farther each time. The first one that `PartitionManager::tryPosition` accepts, with the unit as `ignoreObject` and `maxZDelta` 10, to which `clientSafeQuickDoesPathExist` leads from the known ground of the unit, and that is not nearer to the shape than the unit's radius, is
taken.

# What people complain about

From here on stands what people who play against each other complain about to this day, after the lists of TheSuperHackers (the program and their patch of the files) and of Generals Online. Only what is plainly not meant is repaired. Prices, damage, ranges, speeds and times stay the game's own. A repair that is not marked as ours follows theirs.

What lies in the files of the game is repaired by rules that ask what a thing is and not its name (`src/engine/filerepairs.ts`). They go over everything that is loaded when a game starts, before its map is read, so that the numbers of a map hold as ever, and are taken back at the end of the game.

## Shots

- **Far shots: the range fault of the tournaments.** Who attacks an aircraft out of his reach shoots at everybody on the ground meanwhile, as far as the weapon against aircraft reaches: a turret takes whoever it finds and fires what the unit has in its hand. **The repair** (ours; theirs is in the files): in `TurretAIAimTurretState` and `AIAttackFireWeaponState` a target that the turret has chosen itself (`m_targetWasSetByIdleMood`, or not the goal of the unit)
  counts as out of reach when the anti mask of the current weapon does not have it.
- **Two shots for one reload.** Some have one weapon twice, against the ground and against the air, and shoot with the second one as soon as they have shot with the first. **The repair** (ours): two weapons of a unit are one arm when their anti masks have nothing in common and clip size, clip reload and least delay between shots are equal. After each shot and reload status, start and end of the reload go over to the other.
- **Half a clip.** Whoever has fired a part of his clip keeps the rest for ever. **The repair:** a weapon with a clip of 2 or more that reloads by itself (`AUTO_RELOAD`) and is not full is loaded when the unit has not fired it for its clip reload (with bonuses) and 3 frames. Where the files have `AutoReloadWhenIdle` it is as before.
  Each weapon rests for itself: after each shot, and whenever one was loaded, `FiringTracker` takes as `m_frameToForceReload` the first frame after this one in which one of them has rested long enough.
- **Turning for a shot that others fire.** Whoever carries soldiers or a gun that shoot at aircraft has a weapon himself that hits nothing, and stops and turns for it. **The repair:** a weapon that cannot hit the ground, has no projectile and does less than 0.01 damage needs no aim (`AcceptableAimDelta` 180 degrees).
- **Missiles that dive** do so near the place where the target was when they were fired. **The repair:** in `MissileAIUpdate::doIgnitionState` and after it the distance to dive is measured to the target itself while it is followed.
- **Shells of a barrage shoot each other down.** **The repair:** the weapon of what a transport delivers (`VisiblePayloadWeaponTemplate`) has `NOT_SIMILAR`.
- **A bomb against bunkers that is shot down** clears the bunker all the same. **The repair:** `bustTheBunker` only with `OBJECT_STATUS_MISSILE_KILLING_SELF`.
- **Suicide at a wall.** Who stands where he is to blow up looks for a better place first. **The repair:** `privateAttackPosition` looks for one only out of the weapon's range, and the view of a contact weapon is never blocked.
- **Shells that come down early.** A gun that shoots at the ground does no harm with every second shell: `HeightDieUpdate` ends it a little before the end of its way, without its weapon. **The repair:** it lets a projectile with a `DumbProjectileBehavior` detonate.
- **The wrong target first.** A gun that deploys shoots at whoever comes near while it deploys, and not at whom it is told to. **The repair:** who has a `DeployStyleAIUpdate` looks for no targets while he attacks (`NOTWHILEATTACKING`).
- **A knife without drawing it.** Who has shot at somebody stabs him at once. **The repair:** the delay of `PER_ATTACK` is left out only when the last shot was this weapon's.
- **Fire storms that do not come.** One storm takes away all hits that were on their way to become another one somewhere else. **The repair:** only the first `HistoricBonusCount - 1` hits that made it are used up.
- **Fire storms that nobody hears** (ours). The roar with which one begins never comes: the storm has just been given another size, so it stands in no cell of the map until the frame is over, and who stands in none counts as out of sight. **The repair** (only a sound, so it has no number): `FirestormDynamicGeometryInfoUpdate` asks whether the place is seen.
- **A nuclear missile beside a large building** does little to it, since only its middle counts. **The repair:** the blast takes everybody whose bounding sphere it reaches, and measures to the point half way between that sphere and the middle.
- **Point defence** aims at what falls down already. **The repair:** it passes over who is effectively dead.
- **Flames on a slope** (ours) fly over whoever is below or above the tank: they start level, or twice as steep as they should, and hardly steer. **The repair:** in `projectileFireAtObjectOrPosition` who has a `MaxThrustAngle` below 5 degrees starts straight at the target, if that is higher or lower by more than the radius of its bounding sphere (20 for a place on the ground).
- **Planes that shoot at the ground** (ours) fly to a place that was looked for as for a tank, and look for it anew at each click. Before a large building that place is so near that they fire one missile and have to come back for each of the others. **The repair:** in `AIAttackApproachTargetState` an aircraft above the ground is where it has to be as soon as a place on the ground is within its range, and a building whose bounding sphere is larger than the weapon's least range.
- **Car bombs that stand there for ever** (ours). Whoever drives out of reach in the last moment is not harmed, and the only shot is used up. **The repair:** `AIAttackFireWeaponState` fires a weapon that does not reload by itself (and has no leech range) only when its victim is within its range.
- **Suicide** of a bus takes it out of the world without a bang, as the beginning of its second life, and so does a suicide of somebody else beside it. **The repair:** `UndeadBody` gives no second life to who kills himself with `SUICIDED`, and for others that death counts as `EXPLODED` there. A technical first turns its gun to the front. **The repair:** a turret does not control a slot that only has weapons with `DamageDealtAtSelfPosition`.
- **Weapons before their upgrade.** The weapon that an upgrade brings is there from the start, only its button is not. **The repair** (ours): an order to use a weapon is left out when one of the chosen has a button for its slot that needs an upgrade (`NEED_UPGRADE`) which he lacks.

## Who can be seen, and who is a target

- **A palace that shoots unseen.** **The repair:** `StealthForbiddenConditions` with `ATTACKING` also mean `RIDERS_ATTACKING`.
- **Hidden by a power of the player** soldiers stay so while they capture or hack. **The repair:** a `StealthUpdate` with `GrantedBySpecialPower` also has `USING_ABILITY`.
- **Healed and hidden.** Who is healed while he is shot at hides again. **The repair:** healing does not set `m_lastDamageTimestamp`, and any damage of the last two frames forbids hiding.
- **Shots at the dead.** What burns to death and what flies off a wreck draws fire. **The repair:** whatever has a `LifetimeUpdate`, cannot be selected and is infantry or of no kind at all is `UNATTACKABLE`.
- **Snipers at an empty nest.** **The repair:** `estimateWeaponTemplateDamage` of `DAMAGE_SNIPER` is 0 for a building with a `SpawnBehavior` and nobody left.
- **Soldiers of a defence** shoot at every building by themselves, as no other defence does. **The repair:** infantry with `SPAWNS_ARE_THE_WEAPONS` loses `ATTACK_BUILDINGS`.
- **A building without weapons** draws fire as one that has some. **The repair:** a building without any weapon is not `CAN_ATTACK`.
- **A demo trap** goes off beside any building and beside a pool of poison. **The repair:** `IgnoreTargetTypes` also has `STRUCTURE` and `CLEANUP_HAZARD`.
- **Spying on what is new.** Who sees through his enemy's command centers does not see one that is built later, and after a second look at all units those that came meanwhile are missing at every other one. **The repair** (ours): a player knows who spies on which kinds of his objects; whoever comes to him is counted (`m_visionSpiedBy`), and whoever leaves him is not any more. It is not saved: after loading each `SpyVisionUpdate` that is at work says so again.

## Disabled

- **Never disabled.** Who has more health by his rank than `SubdualDamageCap` is never disabled. **The repair** (ours): when the cap is above the health in the files and not above his present one, it grows in the same measure.
- **Never free again.** When his health changes while he is disabled, as by the second life of a bus, he stays so. **The repair:** whether he was disabled before is asked from his status. And what is healed never goes below 0.
- **A builder who was disabled** stands there afterwards. **The repair:** he keeps the task that he broke off and its building, and takes it up again when he can, unless he got an order of his player or another task meanwhile. Both are saved with him.
- **The next builder** cannot go on until the dead one has sunk into the ground. **The repair:** `canResumeConstructionOf` passes over a builder who is effectively dead.
- **Heat through walls.** A microwave tank hurts a building with men a little, and the men through its walls. **The repair:** `DAMAGE_MICROWAVE` does nothing to a building and is not handed on to its men.

## Aircraft

- **Lost airfields.** Who comes home and finds no airfield lands where it was, and falls to his death. **The repair:** without an airfield the states that wait for the runway, taxi, take off, land and reload fail. A helicopter takes off after that.
- **Attack without ammunition.** **The repair:** who is parked and out of ammunition keeps an order to attack, to guard or to hunt until he is loaded.
- **Fast for ever.** An attack that is called off leaves the speed of the attack. **The repair:** when `m_attackLocoExpireFrame` is over the usual locomotor is taken.
- **Transport helicopters** fly off when they, or others chosen with them, are told to get into what they cannot get into; they take off in front of those who are about to get in; they are no longer repaired when they let somebody out; who is told to get out while others go down the ropes jumps and lives; who is let down into a high building is waited for for ever. **The repair:** five lines in `ChinookAIUpdate`.
- **A helicopter on guard** lets nobody in. **The repair** (ours): when somebody waits for it and it guards in peace, it lands for him, and then guards the same place or unit in the same way.
- **Repaired together.** Of several helicopters that land at one airfield two come down at one place, push each other off, and stay damaged. **The repair** (ours): one that is landing or has landed to be repaired ignores a `MOVE_TO_POSITION` from the AI, and the order to be repaired there again.
- **Planes that bring something** drop it into a slope when they come to a hill from below: a fourth of the supplies there is lost. **The repair** (ours): a plane with a `DeliverPayloadAIUpdate` flies as high as above the ground at its target, wherever the ground below it is lower. What is dropped over a cliff still dies there.
- **A car in a helicopter.** Whoever sits in it gets out in the air, and lives on when both fall. **The repair:** nobody is free to leave what is enclosed by something (a bunker on a tank is not), and who cannot leave is killed before the damage of the fall is dealt.

## Soldiers and vehicles

- **Deploying on the way.** **The repair:** `DeployStyleAIUpdate` deploys only when it has no way and waits for none.
- **Formations** end when they are sent along waypoints or have a helicopter in them, and whoever is chosen together with a part of one runs to a place that is not his. **The repair:** `groupMoveToPosition` keeps the formation in both cases, each goes to every point with his own offset, and helicopters fly straight; a group is a formation only when all of its members have the same number (`getMinMaxAndCenter`).
- **A bus on its second life:** its men do not hear an order to attack. **The repair:** `groupAttackObjectPrivate` does not leave out who is held. **Too early on it:** damage is compared before armor. **The repair:** after it.
- **Thrown out of a burning car** while they attack, soldiers run to their victim first. **The repair:** whoever is scattered has no goal and no temporary state.
- **Ranks.** Poison and fire give nothing to who began them, a helicopter learns nothing from the gun on it, a worker gets ranks on a motorcycle, a saboteur by scrap, a heroic pilot is slower than before. **The repair:** the source of the damage is kept and saved; the gun has the helicopter as its `ExperienceSink`; on a motorcycle the rider has to be trainable; who has a module `Sabotage...` is not; an upgraded locomotor that is slower is the usual one.
- **Pilots** get out of a crushed tank. **The repair:** `EjectPilotDie` without `CRUSHED` and `SPLATTED`.
- **Driven over in the middle only.** **The repair:** infantry with `CrushableLevel` 0 and no `SquishCollide` has one.
- **Booby traps** are thrown off by an explosion, and where one was cleared nobody can put another one. **The repair:** what has a `StickyBombUpdate` has no `PhysicsBehavior`; a trap that goes takes `BOOBY_TRAPPED` with it.
- **Mines that nobody sees** are not cleared, also by order. **The repair:** `AIAttackApproachTargetState` goes on towards a hidden mine or trap with a weapon that disarms.
- **Wrecks on mines.** A vehicle that is blown up on a mine beside a building bounces there and harms everybody within 30 of it in each frame, up to 540 in all, and buildings come down by it. **The repair:** `PhysicsBehavior::onCollide` gives the damage of `VehicleCrashesIntoBuildingWeapon` and of the other one to what is hit, and to nobody beside it.
- **Healed and left at the door.** A tank that was repaired goes to the rally point of its factory, a soldier who was healed stands at the door. **The repair:** `HealContain` takes the rally point of its building (`getObjectExitInterface`) for the way out.
- **Trains.** They break faction buildings on the rails, but not supply centers, internet centers, fake buildings and some others, 16 kinds in all. **The repair:** `RailroadBehavior::onCollide` asks `isFactionStructure` and no list of its own.
- **Charges on empty cars.** A hero who has laid a charge on a car without a driver touches it on his way off, gets in and is gone. **The repair:** `PhysicsBehavior::onCollide` lets only those drive off whose order is to get in (`AI_ENTER`).
- **Dead for ever.** Some have no end for some kinds of death, as a tank that is crushed, and lie there as an obstacle that nobody can destroy. **The repair** (ours): a unit that is no projectile (a bomb may burst a second time) goes at once when none of its `SlowDeathBehavior`, `InstantDeathBehavior`, `DestroyDie`, `KeepObjectDie` and `CrushDie` applies to its death.
- **Mobs** lose members who are hurt: they walk slower than the mob, never catch up, and die of it. **The repair:** the locomotor for `PANIC` of who has a `MobMemberSlavedUpdate` is as fast when hurt (`SpeedDamaged`), unless civilians run with the same one.
- **Hordes** count the dead. **The repair:** `PartitionFilterHordeMember` passes over them.
- **Speaker towers** work out of a tunnel or a helicopter. **The repair:** not when the tower, or what carries it, is enclosed.
- **Emergency repair** does nothing beside an ambulance or a speaker tower. **The repair:** an `AutoHealBehavior` with `SingleBurst` heals without asking for a sole benefactor.
- **Who wanders** wanders to the north-east. **The repair:** both steps are from -50 to 50.
- **Hackers** in an Internet center stop for ever at the button of the center, and those who are at it pack up first when they are told to do it. **The repair:** `HackInternetAIUpdate::aiDoCommand` leaves both out.

## Money and generals

- **Sister generals.** Who captures the factory of a sister general cannot build there what he builds at home without a promotion. **The repair** (ours): he has each science that a unit with the same `ButtonImage` as one of his own asks for, when his own asks for none.
- **Bounties** are a dollar too high for many prices. **The repair:** 0.0001 is taken off before they are rounded up.
- **A dozer behind loading.** One that was at work when the game was saved has his mine weapon in hand again behind loading, since he is made with it and the file says only that he has none. **The repair:** `WeaponSet::xfer` takes away what the file does not have.
- **Mines around a supply centre** send its own trucks around it. **The repair:** the place to wait at a dock is looked for as if there were no mines.
- **Supplies for the enemy.** Whoever captures a supply centre is paid by the trucks that stand at it. **The repair** (ours): a centre takes boxes from trucks of its own player only.
- **Powers without a button.** An upgrade that changes the buttons of a building takes some of its powers away. **The repair:** a button for a power (`SPECIAL_POWER`, `SPECIAL_POWER_CONSTRUCT`) of the building's own set that the new set lacks is put at its old place or, when that is taken, at the first free one. One that is there keeps its old place if it is free.
- **Powers of a captured command center.** The shortcut button asks any building that has a power of its type, also a sister general's, which needs a promotion that the player lacks, and then does nothing. **The repair** (ours): `findMostReadyShortcutSpecialPowerOfType` and the count beside it pass over powers whose science he has not. This one is on the screen only.
- **Two battle plans.** The second one takes the bonus of the first away. **The repair:** all plans in force are applied, and the two scalars of the new one.
- **The cannon of a plan** finds no enemy by itself after an order. **The repair:** a weapon set of who has a `BattlePlanUpdate` chooses by itself (`AutoChooseSources`).
- **Given by an ally** who gives up, hackers stop and cars are empty. **The repair:** neither when the old owner is an ally of the new one.
- **Saboteurs** get into what is being built or sold. **The repair:** they do not.
- **A building that is only begun** goes off when it is taken back. **The repair:** `InstantDeathBehavior` fires no weapon then.
- **The computer player** leaves the crates that its units have made, forgets after ten frames that its supplies are attacked, and has each building whole again when it is finished. **The repair:** it fetches them (`AIPickUpCrateState`), remembers ten seconds, and keeps the damage.

# The repairs of number 4

Nine more (2027-01-01), found in Zero Hour. They hold in the first game too, wherever it has something that fits. A game that says 3 has none of them.

**To take one back:** at its place `Pro.repairs >= 4` becomes `Pro.repairs === 4` (in Rust `w.repairs() == 4`), and `REPAIRS` one higher in both engines. Then games of number 4 go on with it, and new ones are without it.

- **A rocket that hits and does a quarter.** The Rocket Buggy's missile does its full damage only at its very middle and a fourth of it around that, though it is wider itself. The distance is measured to the ball around the victim, which a round building does not fill at its foot: there one hit of four was a small one. **The repair:** a shell that is wider than its
  circle of full damage (`PrimaryDamageRadius` below its `GeometryMajorRadius`) does all of it to a building that it touches, if that is more than it does around it. A soldier it may still miss by a little. Theirs makes the circle as wide as the shell, and one hit of a hundred is still a small one. *Place:* `isHitByWideShell` in `weapon.ts` and `weaponstore.rs`.
- **The gun on a Helix** shoots at an aircraft that hovers straight before its nose, and at no other. Its turret has only the weapon against the ground, and the one against aircraft points where the helicopter does. **The repair:** whoever is carried (`PORTABLE_STRUCTURE`) and has a turret has no weapon that no turret of his has. *Place:* `repairThingsOf4` in `filerepairs.ts` and `filerepairs.rs`, as with the three below.
- **Harm that nobody meant.** The field that a Toxin Terrorist leaves behind does damage of its own when it comes, 40 of 100 more than his charge, until the last anthrax upgrade, and he blows up his own kind with it. The note beside it in the files says that it does none. **The repair:** when one of the fields that somebody leaves behind when he dies (`FireWeaponWhenDeadBehavior` whose weapon has a `FireOCL`) does no damage of its own, the others do none either. The field and the charge itself stay as they are.
- **ECM tanks that attack by themselves:** those of three generals, and not China's own. **The repair:** who has only weapons that disable vehicles (`SUBDUAL_VEHICLE`) does not look for enemies when somebody else with the same weapon does not (`AutoAcquireEnemiesWhenIdle = No`). On guard and on an attack-move they attack as before.
- **The Stealth General's Saboteur** can do nothing to Internet centers and fake buildings. **The repair:** whoever sabotages has each module `Sabotage...` that somebody with the same `ButtonImage` has.
- **Computers as generals on maps of the first game.** Such a map knows three sides only. Who plays one of the nine generals there gets no scripts, and stands still for the whole game. **The repair** (ours): he has the side of his name in `SkirmishScripts.scb`, as on any other map. *Place:* `addMissingSides` in `sideslist.ts` and `sideslist.rs`.
- **What one leaves behind.** Nobody learns from what his fire, his poison, his radiation or his mines kill, as the fire of a Helix's bomb. **The repair:** what an `ObjectCreationList` makes, and a mine, hands its experience on to who made it, or to the one who learns from him (`ExperienceSink`), if he can learn and the thing has no AI. So a drone, or a soldier who is sent for, still learns for himself or not at all. The player's own points were counted before.
  *Place:* `learnFrom` in `knownfaults.ts` and `experiencetracker.rs`.
- **Pilots who sit down.** A pilot who is sent into a Humvee beside him sits down in it and keeps his rank: of two who touch each other the vehicle is asked first. **The repair:** `OpenContain::onCollide` takes nobody in who has something to do to it himself (`wouldLikeToCollideWith`). In the fast order of the Rust engine this never happened, since there whoever claims something has his turn before those who get in, so nothing stands there. A helicopter and a vehicle without ranks still take a pilot for a ride.
- **Health by the order of things.** First the armor and then the rank gives 4 of 100 more than the other way round. **The repair:** the armor is worth as much more as the rank in force makes of everything else (`HealthBonus`), so it is the larger number both ways. *Place:* `MaxHealthUpgrade`. What counts is the rank that the body knows (`ARMORSET_VETERAN` and so on): whoever is made with a rank gets his upgrades a moment before it.

`node judge/faults/both.ts <folder of Zero Hour>` plays all eight in both engines, without the repairs, with those of 3 and with those of 4. Without the game's files `test/repairsof4.test.ts` and `rust/logic/tests/repairs.rs` look at the same places.

# The repair of number 5

One more (2027-01-01), found when computers on maps of ours had no oil. A game that says 4 does not have it. To take it back: as above, with 5.

- **Computers that never take oil.** The scripts of all armies send the soldiers who shall take tech buildings to the nearest one in the area `CombatZone`. On a map whose area holds none, as Whiteout, they are sent to nobody: they walk to the corner of the map where x and y are 0, and nobody is ever free to take anything. **The repair:** who finds none is not sent,
  and goes on with the next line of the script, which takes the nearest one wherever it stands. Only an order with a list of types has this fault. *Place:* `doMoveTeamTowardsNearest` and `doMoveUnitTowardsNearest` in `scriptactions.ts`, `nearestToGoTo` in `rust/scripts/src/actions.rs`.

# What came with number 6

These (2027-01-01) are no faults of the original. They mend what large battles had made worse than it is there, and one way of theirs that stood still. A game that says 5 goes on without them. To take one back: as above, with 6.

- **One tank alone drives over a soldier again.** By the rules Optimized a vehicle that was sent alone drove around an enemy's soldier who stood in its way, where the original's goes over him, and where several together did so here too: near its start and its end a way looks at who stands there, and it did not ask who that is. **Now** whoever can be driven over and is an enemy does not count.
  One's own, allies and whoever plays no part count as before. *Place:* `noteUnits` in `largetrace.ts` and `trace.rs`.
- **Soldiers behind their own tanks** (only in Rust: [large-battles.md](large-battles.md)). Tanks shoot from farther away, and stop side by side; soldiers on their way to the same victim lost nine seconds behind them, where in the original they walk through them. **Now** a soldier who goes to attack, and has not come nearer for a second behind a vehicle that stands, goes past it. *Place:* `steerAmong` in `crowd.rs`.
- **Bikes before a bridge** (only in Rust). Whoever has one locomotor for the open ground and one for cliffs looks now and then on what he stands. Where the two meet he was pushed back in between, and where a bridge begins between cliffs he stood for ever, in the original too. **Now** he is not pushed while he has a locomotor for the ground that he is on. *Place:* `hasAnotherForHere` in `locomotor.rs`.
- **Who goes into an area of the map or out of it** (only in Rust, at 60 steps a second). A unit notes that only until it moves on, and scripts look in every second step: of two who came in, one was seen by no script that asks who enters or leaves. **Now** it stays noted until they have looked. *Place:* `setTriggerAreaFlagsForChangeInPosition` in `rust/partition/src/areas.rs`.
- **Pieces of what is destroyed** (only in Rust, as in the TypeScript engine from the start): no more than 200 at once and 90 in each second, and none where more than 2,000 units are on the ground. *Place:* `hasRoomForDebris` in `rust/large`.

# What came with number 7

These (2027-01-01) are faults of the original, in both engines. A game that says 6 goes on without them. To take one back: as above, with 7.

- **What is disabled in two ways comes back twice.** A building can be disabled in several ways at once. When two of them end in the same frame, the first looks whether others have ended too, ends the second, and both say that the building is well again: its power and its radar were given back twice, and the player had one power plant and one radar too many until the end of the game, also when the building was gone.
  **Now** only the last one says it. *Place:* `clearDisabled` in `object.ts` and `rust/thing/src/disabled.rs`.
- **A radar that comes while its building is disabled counts twice:** when the upgrade is done, and when the building is well again. So the player kept his radar when the building was gone. **Now** it comes when the building is well again. *Place:* `upgradeImplementation` in `radarupgrade.ts` and `rust/small/src/radarupgrade.rs`.

# What came with number 8

This (2027-01-01) is a fault of the original too. A game that says 7 goes on without the repair in the TypeScript engine; the one in Rust has it in every game by the rules Optimized. To take it back: as above, with 8.

- **Soldiers in a vehicle that is gone.** A transport that comes with soldiers makes them in its first turn, and while it hangs in a parachute it has none. When the parachute was destroyed, the transport went with it, was no longer held, and had that first turn in the same frame: its soldiers were made, and sat for ever in what was deleted a moment later. Nobody saw them or could shoot at them, and they counted as units of their player, who could not be beaten.
  The original goes on asking their vehicle, whose memory somebody else has by then. **Now** nobody is made for a transport that is taken away. Found by a recording of the program that was sold. *Place:* `update` in `transportcontain.ts`, `createPayload` in `rust/contain/src/transportcontain.rs`.

# What came with number 9

These (2027-01-02) are no faults: in the original a player's units tell him what he cannot know. They are only in the engine in Rust. A game that says 8 goes on without them. To take them back: as above, with 9.

They hold for whoever plays by what he sees: all people, and a computer of the level Brutal. The other computers, and the sides that the scripts of a mission lead, know by their scripts what nobody sees, and for them nothing changes. One function says who it is: `goesByWhatItSees` in `rust/object/src/player.rs`.

- **Ways that go around what nobody has seen.** A unit drove around an enemy's building in the dark, and around a soldier who hides beside its way, so its player knew where they are. **Now** ways go by what the player knows ([seen-only.md](seen-only.md), Orders). A building that he has never seen does not stand in them, and one that has fallen behind his back still does.
  Whoever comes to see it on his way goes around it from there on, and who hides in full sight is found by whoever walks into him or it. So are places of groups, places to shoot from, and the ways of aircraft around towers. *Place:* `rust/paths/src/known.rs`, and the grounds of players in `rust/large` ([large-battles.md](large-battles.md)).
- **Whoever goes after somebody into the dark** followed him to where he truly was. **Now** he goes on to where the other one was seen last, and gives up there. So it was since number 8 already where one machine plays for all. *Place:* `isOutOfSight` in `rust/ai/src/aistates.rs`.
- **Building where somebody hides** was refused without a word, so whoever asked for one place after the other found him. **Now** the site stands there, and the builder finds him when he begins: the site goes, and the money comes back. This too was so already where one machine plays for all. *Place:* `isSomebodyHidden` in `rust/economy/src/buildassistant.rs`, and for the page `placeeventtranslator.ts`.

# What came with number 11

These (2027-01-02) are no faults of the original: two repairs of ours had changed what they were not meant to, in both engines. Found by asking which weapons differ most from the original ([seconds.md](seconds.md)). A game that says 10 goes on without them. To take them back: as above, with 11.

- **A tank with two barrels fired 1.8 times as fast.** With "Half a clip" a clip is full again when its weapon has not been fired for as long as it takes to load. One gun, that of the Marauder with two scraps, waits longer between two shots than it takes to load, so it was full again behind each shot and fired at once.
  **Now** nobody rests who still waits for his next shot. *Place:* `getRestFrames` in `weapon.ts` and `rust/weapons/src/weapon.rs`.
- **Rockets that were never fired.** With "Planes that shoot at the ground" a helicopter shoots as soon as the place is within its range. A salvo is strewn around that place, and what would fall beyond the range is not fired, though it counts, in the original too. There hardly any does, since the helicopter flies on; here nine of a Comanche's twenty rockets were missing.
  **Now** whoever reaches the place itself fires all of them. *Place:* `privateFireWeapon` in `weapon.ts` and `rust/weapons/src/weapon.rs`.

# What is only seen

This (2027-01-02) is a fault of the original by both sets of rules, and repaired by both: it changes no battle, and a game says nothing of it.

- **A loaded map without its lamps and stalls.** Behind a saved game all telephone boxes, tents, letter boxes, lamps, stalls and benches of the map were gone. A saved game has none of these, and where it is loaded the original sets up nothing but the trees again (`GameLogic::startNewGame`).
  **Now** they come back, but for what stood where somebody has built since: no saved game says what had to go, so it is taken away from under each house that somebody has built. *What remains:* where a house was built over a stall and has fallen since, the stall stands there again after loading. The same is so for who comes into a running game and gets its state from another machine.
  In a mission that was begun with the finest details these things are objects, as in the original, and the saved game has them. *Place:* `props.ts`.
