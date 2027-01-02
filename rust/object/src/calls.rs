/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! What one area calls of another that lies above it, each with the name of its class. The crate `logic` puts the functions in.

use crate::*;
use bitflags::ObjectStatusMaskType;
use enums::*;
use math::basetype::{Coord3D, REAL_TO_INT, Region3D};
use math::matrix3d::Matrix3D;
use text::AsciiString;
use world::{Idx, Mine, Now, W, World, calls};

/// What becomes of somebody who wants out of something
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum ExitResult {
    /// He is outside, and on his way.
    Out,
    /// Somebody else is in the door.
    Waits,
    NoDoor,
}
/// So far says a ground that is not there.
pub const EVERYWHERE: Region3D = Region3D { lo: Coord3D { x: -1e6, y: -1e6, z: 0.0 }, hi: Coord3D { x: 1e6, y: 1e6, z: 0.0 } };

calls! {
    // damage
    /// The victim's health goes, and with it perhaps he. What came of it stands in `damageInfo.out`.
    fn Object_attemptDamage(w: &mut Now, victim: Obj, damageInfo: &mut DamageInfo);
    /// `source`: who does it
    fn Object_attemptHealing(w: &mut Now, this: Obj, amount: Real, source: Option<Obj>);
    /// Do unmodifiable damage equal to their max health to kill.
    fn Object_kill(w: &mut Now, victim: Obj);
    fn Object_scoreTheKill(w: &mut Now, killer: Obj, victim: Obj);
    fn Object_onVeterancyLevelChanged(w: &mut Now, this: Obj, oldLevel: VeterancyLevel, newLevel: VeterancyLevel);
    // objects
    /// updateUpgradeModules, and the upgrade that a rank brings
    fn Object_giveVeterancyUpgrade(w: &mut Now, this: Obj, level: VeterancyLevel);
    /// Its driver is dead: nobody's, until somebody else gets in.
    fn Object_killPilot(w: &mut Now, vehicle: Obj, killer: Option<Obj>);
    // players
    /// The scores of both, skill points and bounty. False when the victim's side does not count: nobody gets anything for it.
    fn Player_scoreTheKill(w: &mut Now, killer: Obj, victim: Obj) -> bool = true;
    /// Whether a computer plays for him, who may go where the map ends for others
    fn Player_isComputer(w: &W, player: u8) -> bool = false;
    fn Player_setAttackedBy(w: &mut Now, player: u8, by: u8);
    /// It has lost an upgrade, and what the upgrade has made of it.
    fn Object_removeUpgrade(w: &mut Now, this: Obj, upgrade: UpgradeTemplateRef);
    /// findSpecialAbilityUpdate( type ) and isActive: it is at work with this ability just now
    fn Object_isUsingAbility(w: &W, this: Obj, ability: SpecialPowerType) -> bool = false;
    // air
    /// DeliverPayloadNugget::create: planes that fly from the first place to the second with all that the nugget says. Without `createOwner` the object itself does.
    /// RadiusDecalUpdate::createRadiusDecal and killWhenNoLongerAttacking, of an object that has one: a circle on the ground as long as it shoots there.
    fn RadiusDecalUpdate_createRadiusDecal(w: &mut Now, obj: Obj, template: &RadiusDecalTemplate, radius: Real, pos: &Coord3D);
    fn DeliverPayloadNugget_create(w: &mut Now, nugget: &::rules::DeliverPayloadNugget, primaryObj: Obj, primary: &Coord3D, secondary: &Coord3D, createOwner: bool) -> Option<Obj> = None;
    /// If it is a plane that delivers: there, as its own module says. False if it is none.
    fn DeliverPayloadAIUpdate_deliverPayloadViaModuleData(w: &mut W, pos: &Coord3D) -> bool = false;
    // scripts
    // logic
    /// ThingFactory::newObject
    fn TheThingFactory_newObject(w: &mut Now, template: ThingTemplateRef, team: Option<Idx<Team>>) -> Obj;
    /// Mark the object as destroyed, and place on list for deletion at the end of the next update.
    fn TheGameLogic_destroyObject(w: &mut Now, object: Obj);
    /// What hangs on a new place: cells, areas of scripts, who follows. The matrix is there already.
    fn Object_reactToTransformChange(w: &mut W, this: Mine<Object>, oldPos: &Coord3D, oldAngle: Real);
    /// All objects are part of the partition manager system.
    fn PartitionManager_registerObject(w: &mut Now, object: Obj);
    /// Nobody finds it any more, and it touches nobody: whoever sits inside something, and who goes for good.
    fn PartitionManager_unRegisterObject(w: &mut Now, object: Obj);
    /// PartitionData::makeDirty: it sees another stretch of ground than before, though it stands where it stood.
    fn PartitionManager_makeDirty(w: &mut Now, object: Obj);
    /// It has got another team, or its team another player.
    fn PartitionManager_updatePlayer(w: &mut Now, object: Obj);
    /// Somebody has gone into an area of the map or out of one: his team hears of it (Team::setEnteredExited), and the scripts that wait for it (updateObjectsChangedTriggerAreas).
    fn ScriptEngine_objectChangedTriggerAreas(w: &mut Now, team: Option<Idx<Team>>);
    /// It has come into another cell of the partition manager: what it sees there. The exact order's.
    fn Object_onPartitionCellChange(w: &mut Now, this: Obj);
    // thing
    /// It cannot act until this frame, or NEVER. The deed of whoever disables it.
    fn Object_setDisabledUntil(w: &mut Now, this: Obj, kind: DisabledType, frame: u32);
    /// Whether it was disabled in this way
    fn Object_clearDisabled(w: &mut Now, this: Obj, kind: DisabledType) -> bool = false;
    // players: the object's player, if it has one
    /// Player::getOrStartSpecialPowerReadyFrame, without the start: of a power that all command centers of a player share
    fn Player_getSpecialPowerReadyFrame(w: &W, whose: Obj, power: &SpecialPowerTemplate) -> Option<u32> = None;
    fn Player_resetOrStartSpecialPowerReadyFrame(w: &mut Now, whose: Obj, power: &SpecialPowerTemplate);
    fn ExperienceTracker_setExperienceAndLevel(w: &mut Now, this: Obj, experienceIn: i32);
    // small
    /// He is found out for so many frames, or with 0 for as long as he waits before he hides.
    fn StealthUpdate_markAsDetected(w: &mut Now, this: Obj, numFrames: u32);
    /// He can hide from now on, or no more: for so many frames, or with 0 for good.
    fn StealthUpdate_receiveGrant(w: &mut Now, this: Obj, active: bool, frames: u32);
    /// Whether nothing keeps him from hiding at this moment
    fn StealthUpdate_allowedToStealth(w: &W, this: Obj) -> bool = false;
    /// He is hit and throws himself down for a while.
    fn ProneUpdate_goProne(w: &mut Now, this: Obj, damageInfo: &DamageInfo);
    /// It has been captured: what its AutoDepositUpdate gives for that
    fn AutoDepositUpdate_awardInitialCaptureBonus(w: &mut Now, this: Obj, player: Idx<Player>);
    /// Player::getAiBaseCenter: where the base of its player stands, if he is a computer
    fn Player_getAiBaseCenter(w: &W, whose: Obj) -> Option<Coord3D> = None;
    // scripts
    // scripts
    /// What was healed by rank begins anew.
    fn AutoHealBehavior_undoUpgrade(w: &mut Now, this: Obj);
    // what a frame does beside the turns of the modules
    fn ScriptEngine_update(w: &mut World);
    fn TerrainLogic_update(w: &mut World);
    fn Pathfinder_processPathfindQueue(w: &mut World);
    fn PlayerList_update(w: &mut World);
    fn BuildAssistant_update(w: &mut World);
    fn PartitionManager_update(w: &mut World);
    fn VictoryConditions_update(w: &mut World);
    // weapons
    /// WeaponSet::updateWeaponSet: the weapons for the conditions that hold now
    fn Object_updateWeaponSet(w: &mut Now, this: Obj);
    /// WeaponSet::chooseBestWeaponForTarget: it is the current one afterwards. With no victim it is the first one, for shooting at the ground.
    fn Object_chooseBestWeaponForTarget(w: &mut W, this: Mine<Object>, victim: Option<Obj>, criteria: WeaponChoiceCriteria, cmdSource: CommandSourceType) -> bool = false;
    /// Whether he could harm the victim with anything he has: enemies, what his weapons are made for. Range and ammunition do not count.
    fn Object_getAbleToAttackSpecificObject(w: &W, this: Obj, t: AbleToAttackType, target: Option<Obj>, commandSource: CommandSourceType) -> CanAttackResult = CanAttackResult::ATTACKRESULT_NOT_POSSIBLE;
    fn Object_setWeaponSetFlag(w: &mut Now, this: Obj, wst: WeaponSetType, set: bool);
    fn Object_setWeaponBonusCondition(w: &mut Now, this: Obj, wst: WeaponBonusConditionType, set: bool);
    /// WeaponStore::allocateNewWeapon and loadAmmoNow: a weapon that a module has for itself
    fn TheWeaponStore_newLoadedWeapon(w: &mut Now, template: WeaponTemplateRef, owner: Obj) -> Option<Idx<Weapon>> = None;
    /// WeaponStore::createAndFireTempWeapon
    fn TheWeaponStore_createAndFireTempWeapon(w: &mut Now, weapon: WeaponTemplateRef, source: Option<Obj>, pos: &Coord3D);
    /// Of whose turn it is, in every frame: what is seen of its weapons
    fn Object_adjustModelConditionForWeaponStatus(w: &mut W);
    // spawns
    /// None: it has no slaves at all. Some(None): they are all dead.
    fn SpawnBehavior_getClosestSlave(w: &W, this: Obj, pos: &Coord3D) -> Option<Option<Obj>> = None;
    fn SpawnBehavior_onSpawnDeath(w: &mut Now, this: Obj, deadSpawn: ObjectID, damageInfo: &DamageInfo);
    fn SpawnBehavior_orderSlavesDisabledUntil(w: &mut Now, this: Obj, kind: DisabledType, frame: u32);
    fn SpawnBehavior_orderSlavesToClearDisabled(w: &mut Now, this: Obj, kind: DisabledType);
    fn SpawnBehavior_canAnySlavesAttack(w: &W, this: Obj) -> bool = false;
    /// Those who go by the orders that it gets. Without `evenFree` only where they have no will of their own (doSlavesHaveFreedom).
    fn SpawnBehavior_slaves(w: &W, this: Obj, evenFree: bool) -> Vec<Obj> = Vec::new();
    fn SpawnBehavior_getCanAnySlavesUseWeaponAgainstTarget(w: &W, this: Obj, t: AbleToAttackType, victim: Option<Obj>, pos: &Coord3D, cmdSource: CommandSourceType) -> CanAttackResult = CanAttackResult::ATTACKRESULT_NOT_POSSIBLE;
    /// Of a bomb truck: whose it seems to be
    fn StealthUpdate_getDisguisedPlayerIndex(w: &W, this: Obj) -> Option<u8> = None;
    // ai
    /// Whether the turret that has this slot is still turning to him
    fn AIUpdateInterface_isWeaponSlotOnTurretAndAimingAtTarget(w: &mut W, this: Mine<AIUpdateInterface>, wslot: WeaponSlotType, victim: Obj) -> bool = false;
    fn TurretAI_updateTurretAI(w: &mut W, this: Mine<TurretAI>) -> SleepTime = UPDATE_SLEEP_FOREVER;
    /// Whom an idle unit takes by itself
    fn AIUpdateInterface_getNextMoodTarget(w: &mut W, this: Mine<AIUpdateInterface>, calledByAI: bool, calledDuringIdle: bool) -> Option<Obj> = None;
    /// The mines of a field are cleared. False: it is no such thing.
    fn LandMineInterface_disarm(w: &mut Now, mine: Obj) -> bool = false;
    /// Of whose turn it is, if he attacks with the soldiers inside: he is near enough to let them out.
    fn AssaultTransportAIUpdate_beginAssault(w: &mut W, designatedTarget: Option<Obj>);
    /// AttackPriorityInfo of a script: more than 0 if one of this kind may be attacked, the higher the sooner
    fn AttackPriorityInfo_getPriority(w: &W, info: AttackPriorityInfoRef, victim: Obj) -> i32 = 1;
    /// The highest that it has for anybody
    fn AttackPriorityInfo_getHighest(w: &W, info: AttackPriorityInfoRef) -> i32 = i32::MAX;
    fn StealthUpdate_isGrantedBySpecialPower(w: &W, this: Obj) -> bool = false;
    // what a death leaves behind
    /// Whoever attacks the one attacks the other from now on.
    fn AIUpdateInterface_transferAttack(w: &mut Now, from: Obj, to: Obj);
    /// Nobody has it selected any more.
    fn GameLogic_deselectObject(w: &mut Now, this: Obj);
    /// GameLogic::selectObject: this player has it and nothing else selected.
    fn GameLogic_selectObject(w: &mut Now, this: Obj, player: u8);
    // air
    /// Its flares are there again at once.
    fn CountermeasuresBehavior_reloadCountermeasures(w: &mut Now, this: Obj);
    /// ParkingPlaceBehavior: whether this one has a place here, also if he is elsewhere
    fn ParkingPlaceBehavior_hasReservedSpace(w: &W, airfield: Obj, who: ObjectID) -> bool = false;
    // ground, partition
    /// The normal of the ground there
    fn TerrainLogic_getGroundNormal(w: &W, x: Real, y: Real) -> Coord3D = Coord3D { x: 0.0, y: 0.0, z: 1.0 };
    fn TerrainLogic_getLayerHeight(w: &W, x: Real, y: Real, layer: PathfindLayerEnum) -> Real = 0.0;
    /// Its `clip` is false: also off the edge of a bridge it is the height of the bridge.
    fn TerrainLogic_getLayerHeightUnclipped(w: &W, x: Real, y: Real, layer: PathfindLayerEnum) -> Real = 0.0;
    /// If the ground there is under water: how high the water stands.
    fn TerrainLogic_isUnderwater(w: &W, x: Real, y: Real) -> Option<Real> = None;
    /// How high the water stands here, also where the ground is above it. 0 where there is none.
    fn TerrainLogic_getWaterHeight(w: &W, x: Real, y: Real) -> Real = 0.0;
    /// It swims on the water from now on, if it can.
    fn FloatUpdate_setEnabled(w: &mut Now, this: Obj, isEnabled: bool);
    /// The highest point of the ground under a straight line, if it lies on the map
    fn PartitionManager_highestTerrainAlongLine(w: &W, from: &Coord3D, to: &Coord3D) -> Option<Real> = None;
    fn TerrainLogic_getHighestLayerForDestination(w: &W, pos: &Coord3D) -> PathfindLayerEnum = PathfindLayerEnum::LAYER_GROUND;
    fn TerrainLogic_getLayerForDestination(w: &W, pos: &Coord3D) -> PathfindLayerEnum = PathfindLayerEnum::LAYER_GROUND;
    fn TerrainLogic_isCliffCell(w: &W, x: Real, y: Real) -> bool = false;
    /// Whether he is where the bridge and the ground overlap, and on the bridge at all
    fn TerrainLogic_objectInteractsWithBridgeEnd(w: &W, obj: Obj, layer: PathfindLayerEnum) -> bool = false;
    fn TerrainLogic_objectInteractsWithBridgeLayer(w: &W, obj: Obj, layer: PathfindLayerEnum, considerBridgeHealth: bool) -> bool = false;
    /// Where one may play: from the lower corner to the upper one
    fn TerrainLogic_getExtent(w: &W) -> Region3D = EVERYWHERE;
    /// The whole map, also where nobody may play
    fn TerrainLogic_getExtentIncludingBorder(w: &W) -> Region3D = EVERYWHERE;
    fn TerrainLogic_findClosestEdgePoint(w: &W, closestTo: &Coord3D) -> Coord3D;
    fn TerrainLogic_getMaximumPathfindExtent(w: &W) -> Region3D = EVERYWHERE;
    /// Thing::setPosition and setOrientation for KINDOF_STICK_TO_TERRAIN_SLOPE: with the height of the ground, and as steep.
    fn TerrainLogic_alignOnTerrain(w: &W, angle: Real, pos: &Coord3D) -> Option<Matrix3D> = None;
    fn PartitionManager_getGroundOrStructureHeight(w: &W, x: Real, y: Real) -> Real = 0.0;
    /// PartitionManager::iterateObjectsInRange, by the distance of centres in the plane: with the distance squared, in the order of the search.
    fn PartitionManager_objectsInRange(w: &W, pos: &Coord3D, maxDist: Real) -> Vec<(Obj, Real)> = Vec::new();
    /// PartitionManager::getClosestObjects without its filters, with the square of each distance. `of`: only what belongs to one of these players, a bit for each; where they have nothing the search is over at once. The ways to call
    /// these two are in distance.rs.
    fn PartitionManager_iterate(w: &W, around: Around, maxDist: Real, dc: DistanceCalculationType, of: u128, each: &mut dyn FnMut(Obj, Real));
    fn PartitionManager_closest(w: &W, around: Around, maxDist: Real, dc: DistanceCalculationType, of: u128, allow: &mut dyn FnMut(Obj) -> bool) -> Option<(Obj, Real)> = None;
    /// PartitionManager::iteratePotentialCollisions with the angle 0, for one of them: do the two shapes touch?
    fn PartitionManager_doesCollide(w: &W, one: Obj, other: Obj) -> bool = true;
    /// PartitionManager::iteratePotentialCollisions: everything that would touch this shape
    fn PartitionManager_iteratePotentialCollisions(w: &W, pos: &Coord3D, geom: &GeometryInfo, angle: Real, use2D: bool) -> Vec<Obj> = Vec::new();
    fn PartitionManager_geomCollidesWithGeom(w: &W, pos1: &Coord3D, geom1: &GeometryInfo, angle1: Real, pos2: &Coord3D, geom2: &GeometryInfo, angle2: Real) -> bool = false;
    /// Only the ground counts.
    fn TerrainLogic_isClearLineOfSight(w: &W, pos: &Coord3D, posOther: &Coord3D) -> bool = true;
    /// A deep circular gorge beneath it
    fn TerrainLogic_createCraterInTerrain(w: &mut Now, obj: Obj);
    /// The two points at which a bridge is shot at
    fn TerrainLogic_getBridgeAttackPoints(w: &W, bridge: Obj) -> Option<[Coord3D; 2]> = None;
    /// CellShroudStatus of the thing for a player: OBJECTSHROUD_CLEAR and so on
    fn Object_getShroudedStatus(w: &W, this: Obj, player: u8) -> ObjectShroudStatus = ObjectShroudStatus::OBJECTSHROUD_CLEAR;
    /// Whether something stands between them that a shot does not go over: the owner's, or an ally's or neutral building
    fn Pathfinder_isAttackViewBlockedByObstacle(w: &W, attacker: Obj, attackerPos: &Coord3D, victim: Option<Obj>, victimPos: &Coord3D) -> bool = false;
    fn Pathfinder_isViewBlockedByObstacle(w: &W, obj: Obj, objOther: Obj) -> bool = false;
    /// How far a flight deck lies above the sea.
    fn Object_getCarrierDeckHeight(w: &W, this: Obj) -> Real = 0.0;
    // ways: class Pathfinder. Whoever asks is the one whose turn it is.
    /// May somebody with this locomotor be there? Asked for the ground only.
    fn Pathfinder_validMovementTerrain(w: &W, layer: PathfindLayerEnum, locomotor: &Locomotor, pos: &Coord3D) -> bool = true;
    fn Pathfinder_validMovementPosition(w: &W, isCrusher: bool, layer: PathfindLayerEnum, surfaces: u32, pos: &Coord3D, ignore: ObjectID) -> bool = true;
    /// Can one go there in a straight line?
    fn Pathfinder_isLinePassable(w: &W, obj: Obj, surfaces: u32, layer: PathfindLayerEnum, from: &Coord3D, to: &Coord3D, blocked: bool, allowPinched: bool, ignoreObstacleID: ObjectID) -> bool = true;
    /// The place in the set of the fastest one of all that can be used there.
    fn Pathfinder_chooseBestLocomotorForPosition(w: &W, layer: PathfindLayerEnum, set: Mine<LocomotorSet>, pos: &Coord3D) -> Option<u32> = Some(0);
    /// None beside the map
    fn Pathfinder_getCellType(w: &W, layer: PathfindLayerEnum, pos: &Coord3D) -> Option<PathfindCell_CellType> = Some(PathfindCell_CellType::CELL_CLEAR);
    fn Pathfinder_isPinched(w: &W, layer: PathfindLayerEnum, pos: &Coord3D) -> bool = false;
    /// clientSafeQuickDoesPathExist for somebody who is not there yet, on these kinds of ground
    fn Pathfinder_doesPathExistOn(w: &W, surfaces: u32, from: &Coord3D, to: &Coord3D) -> bool = true;
    fn Pathfinder_clientSafeQuickDoesPathExist(w: &W, set: Mine<LocomotorSet>, from: &Coord3D, to: &Coord3D) -> bool = true;
    /// He waits for a way, and `AIUpdateInterface_doPathfind` is called when it is his turn: after all modules have had theirs.
    fn Pathfinder_queueForPath(w: &mut W);
    /// In the exact order: what is in nobody's way until it is taken back. The original forgets that now and then.
    fn Pathfinder_setIgnoreObstacleID(w: &mut W, id: ObjectID);
    fn Pathfinder_ignoredObstacleID(w: &W) -> ObjectID = ObjectID::INVALID_ID;
    /// Those who have just got an order together get their ways in this order.
    fn Pathfinder_sortQueue(w: &mut Now, units: Vec<Obj>);
    // `ignore`: a building that is not in the way, m_ignoreObstacleID.
    fn Pathfinder_findPath(w: &mut W, set: Mine<LocomotorSet>, from: &Coord3D, to: &Coord3D, ignore: ObjectID) -> Option<Path> = None;
    fn Pathfinder_findClosestPath(w: &mut W, set: Mine<LocomotorSet>, from: &Coord3D, to: &mut Coord3D, blocked: bool, pathCostMultiplier: Real, moveAllies: bool, ignore: ObjectID) -> Option<Path> = None;
    /// The end of his own way and a new beginning
    fn Pathfinder_patchPath(w: &mut W, set: Mine<LocomotorSet>, blocked: bool, ignore: ObjectID) -> Option<Path> = None;
    /// To where he can shoot at him, or at the place
    fn Pathfinder_findAttackPath(w: &mut W, set: Mine<LocomotorSet>, from: &Coord3D, victim: Option<Obj>, victimPos: &Coord3D, weapon: Idx<Weapon>, ignore: ObjectID) -> Option<Path> = None;
    fn Pathfinder_findSafePath(w: &mut W, set: Mine<LocomotorSet>, from: &Coord3D, repulsorPos1: &Coord3D, repulsorPos2: &Coord3D, repulsorRadius: Real) -> Option<Path> = None;
    fn Pathfinder_getAircraftPath(w: &mut W, to: &Coord3D) -> Option<Path> = None;
    /// Out of the way of somebody else, and of a second one
    fn Pathfinder_getMoveAwayFromPath(w: &mut Now, other: Obj, pathToAvoid: Idx<Path>, other2: Option<Obj>, pathToAvoid2: Option<Idx<Path>>) -> Option<Path> = None;
    // large battles (crate large): asked first in a game that is not the original's, and with None the original's function goes on
    /// Is it a way for `Large_findPath`? The original's search has those into a building and on walls.
    fn Large_isWay(w: &W, to: &Coord3D, ignore: ObjectID) -> bool = false;
    /// Of the one whose turn it is: his way, or that there is none. `lazy` is findClosestPath's pathCostMultiplier, and 0 for findPath.
    fn Large_findPath(w: &mut W, set: Mine<LocomotorSet>, from: &Coord3D, to: &Coord3D, lazy: Real) -> Option<Option<Path>> = None;
    /// Does a way lead this unit, on these surfaces, from the one place to the other, as far as its player knows? None: ask the zones.
    fn Large_areTogether(w: &W, unit: Obj, surfaces: u32, from: &Coord3D, to: &Coord3D) -> Option<bool> = None;
    fn Large_findAttackPath(w: &mut W, set: Mine<LocomotorSet>, from: &Coord3D, victim: Option<Obj>, victimPos: &Coord3D, weapon: Idx<Weapon>) -> Option<LargeAttackWay> = None;
    /// Path::computePointOnPath
    fn Large_pointOnPath(w: &mut W, path: Mine<Path>, pos: &Coord3D) -> Option<ClosestPointOnPathInfo> = None;
    /// A place of its own for each of these units on the ground, in the order in which they should set off
    fn Large_groupPlaces(w: &mut Now, units: &[Obj], goal: &Coord3D) -> Vec<(Obj, Coord3D)> = Vec::new();
    fn Large_placeAttackers(w: &mut Now, units: &[Obj], victim: Obj);
    /// On its way to `goal` a unit goes around whoever stands or drives there. `goal` becomes the point to drive to now, and the answer is how fast: `speed`, or less when somebody is in front of it. `left` is how far it has to go.
    /// None if it is no part of the crowd.
    fn Crowd_steer(w: &mut W, this: Mine<AIUpdateInterface>, goal: &mut Coord3D, left: Real, speed: Real) -> Option<Real> = None;
    /// Of somebody without an order: where he goes now to let somebody pass, or back again, and how fast. None if he can stay where he is.
    fn Crowd_placeAside(w: &mut W, this: Mine<AIUpdateInterface>, maxSpeed: Real) -> Option<(Coord3D, Real)> = None;
    /// He stands in the way of somebody, or has to go back to his place.
    fn Crowd_isAside(w: &W, this: Mine<AIUpdateInterface>) -> bool = false;
    /// Does somebody bar his way who is not going anywhere? A new way could lead around him, but not past a queue.
    fn Crowd_isBarred(w: &W, this: Mine<AIUpdateInterface>) -> bool = false;
    /// Does he stay where he is, since those who came before him stand on his place or around it?
    fn Crowd_isPlaceFull(w: &W, this: Mine<AIUpdateInterface>, goal: &Coord3D) -> bool = false;
    /// He has come to the end of his way. If he stands in somebody he goes on to the next free place.
    fn Crowd_settleDown(w: &mut W, this: Mine<AIUpdateInterface>);
    /// For one more piece of what is destroyed. By Original there always is.
    fn Large_hasRoomForDebris(w: &mut Now) -> bool = true;
    /// Before all think, and before those who wait get their ways: the ground as it is now
    fn Large_beginFrame(w: &mut World);
    fn Large_beforeWays(w: &mut World);
    /// How many cells the searches of this thread among those who stand around have looked at since this was asked last
    fn Large_takeCellsExamined() -> u32 = 0;
    /// Whoever stands on his way is told to let him pass. `depth`: 1 for one who wants to go somewhere, and one more than what he was told (AICommandParms::m_intValue) for one who makes way himself.
    fn Pathfinder_moveAllies(w: &mut W, depth: i32);
    /// In the exact order, before his way is given back, or `new` takes its place: somebody may be walking along it.
    fn Pathfinder_wayChanges(w: &mut W, new: Option<&Path>);
    fn Pathfinder_moveAlliesAwayFromDestination(w: &mut W, destination: &Coord3D);
    /// To the nearest place that is free, so that nobody stands on somebody else
    /// `groupDest`: where his whole group goes, so that he looks on the side of that.
    fn Pathfinder_adjustDestination(w: &mut W, set: Mine<LocomotorSet>, dest: &mut Coord3D, groupDest: Option<&Coord3D>) -> bool = true;
    fn Pathfinder_adjustToPossibleDestination(w: &mut W, set: Mine<LocomotorSet>, dest: &mut Coord3D) -> bool = true;
    fn Pathfinder_snapClosestGoalPosition(w: &W, pos: &mut Coord3D);
    fn Pathfinder_snapPosition(w: &W, pos: &mut Coord3D);
    /// The middle of the cells that he has taken
    fn Pathfinder_goalPosition(w: &W) -> Option<Coord3D> = None;
    fn Pathfinder_updateGoal(w: &mut W, goal: &Coord3D, layer: PathfindLayerEnum);
    fn Pathfinder_removeGoal(w: &mut W);
    fn Pathfinder_updatePos(w: &mut W, pos: &Coord3D);
    /// He is on a bridge now, or no more.
    fn Pathfinder_updateLayer(w: &mut W, layer: PathfindLayerEnum);
    /// Object::setLayer: onto a bridge or a wall, or down from it
    fn Object_setLayer(w: &mut W, layer: PathfindLayerEnum);
    /// Object::removePos: he is in none of the cells
    fn Pathfinder_removePos(w: &mut W);
    /// To where one can land
    fn Pathfinder_adjustToLandingDestination(w: &mut W, dest: &mut Coord3D) -> bool = true;
    /// To where the weapon reaches the target, and nobody else is
    fn Pathfinder_adjustTargetDestination(w: &mut W, target: Option<Obj>, targetPos: &Coord3D, weapon: Idx<Weapon>, dest: &mut Coord3D) -> bool = true;
    /// Of those who go together: along the ground, so many cells wide
    fn Pathfinder_findGroundPath(w: &W, from: &Coord3D, to: &Coord3D, pathDiameter: i32, crusher: bool) -> Option<Path> = None;
    /// What of the map can be walked on is asked anew: water has risen or fallen.
    fn Pathfinder_forceMapRecalculation(w: &mut Now);
    /// What one can see of whether a way leads there: buildings do not count. Of AIUpdateInterface, for whoever wants to build there
    fn Pathfinder_isQuickPathAvailable(w: &W, who: Obj, to: &Coord3D) -> bool = true;
    /// Whether somebody goes there, or stands there and does not move: of PathfindCell::getFlags
    fn Pathfinder_getCellFlags(w: &W, layer: PathfindLayerEnum, pos: &Coord3D) -> PathfindCell_CellFlags = PathfindCell_CellFlags::NO_UNITS;
    /// The bridge that has to be repaired so that a way leads there
    fn Pathfinder_findBrokenBridge(w: &W, surfaces: u32, from: &Coord3D, to: &Coord3D) -> Option<ObjectID> = None;
    // What stands on the map. A building, a fence, or one that has just died is told to the path finder when it comes and when it goes.
    fn Pathfinder_newMap(w: &mut World);
    fn Pathfinder_addObjectToPathfindMap(w: &mut Now, obj: Obj);
    fn Pathfinder_removeObjectFromPathfindMap(w: &mut Now, obj: Obj);
    /// He is in no cell any more, and goes to none: he is inside of something.
    fn Pathfinder_removeUnitFromPathfindMap(w: &mut Now, obj: Obj);
    /// Temporarily treat this object as an obstacle. It must not move until it is taken away again.
    fn Pathfinder_createAWallFromMyFootprint(w: &mut Now, obj: Obj);
    fn Pathfinder_removeWallFromMyFootprint(w: &mut Now, obj: Obj);
    fn Pathfinder_addWallPiece(w: &mut Now, wallPiece: Obj);
    fn Pathfinder_removeWallPiece(w: &mut Now, wallPiece: Obj);
    fn Pathfinder_getWallHeight(w: &W) -> Real = 0.0;
    fn Pathfinder_isPointOnWall(w: &W, pos: &Coord3D) -> bool = false;
    /// The layer that this bridge gets
    fn Pathfinder_addBridge(w: &mut World) -> PathfindLayerEnum = PathfindLayerEnum::LAYER_GROUND;
    fn Pathfinder_changeBridgeState(w: &mut Now, layer: PathfindLayerEnum, repaired: bool);
    // ai
    /// Whose slave it is
    fn SlavedUpdate_getSlaverID(w: &W, this: Obj) -> ObjectID = ObjectID::INVALID_ID;
    /// MoodActionAdjustment
    fn AIUpdateInterface_getMoodMatrixActionAdjustment(w: &W, this: Idx<AIUpdateInterface>, action: MoodMatrixAction) -> u32 = 0;
    /// MoodMatrixParameters
    fn AIUpdateInterface_getMoodMatrixValue(w: &W, this: Idx<AIUpdateInterface>) -> u32 = 0;
    // inside: ActionManager and the containers, with the object that has the module
    /// ActionManager::canEnterObject
    fn ActionManager_canEnterObject(w: &W, obj: Obj, objectToEnter: Obj, commandSource: CommandSourceType, mode: CanEnterType) -> bool = true;
    /// ActionManager::getCanAttackObject: possible at once or after moving
    fn ActionManager_canAttackObject(w: &W, obj: Obj, objectToAttack: Obj, commandSource: CommandSourceType, attackType: AbleToAttackType) -> bool = true;
    fn ActionManager_canHijackVehicle(w: &W, obj: Obj, target: Obj, commandSource: CommandSourceType) -> bool = false;
    fn ActionManager_canGetHealedAt(w: &W, obj: Obj, healDest: Obj, commandSource: CommandSourceType) -> bool = false;
    fn ActionManager_canGetRepairedAt(w: &W, obj: Obj, repairDest: Obj, commandSource: CommandSourceType) -> bool = false;
    fn Object_onObjectWantsToEnterOrExit(w: &mut Now, container: Obj, who: Obj, wants: ObjectEnterExitType);
    fn Object_addToContain(w: &mut Now, container: Obj, rider: Obj);
    /// Of its ExitInterface isExitBusy, reserveDoorForExit and exitObjectViaDoor. `isInstant`: by the first door, without asking.
    fn Object_exitViaDoor(w: &mut Now, container: Obj, who: Obj, isInstant: bool) -> ExitResult = ExitResult::NoDoor;
    /// For who guards the tunnels: he comes out of this one, and goes on with what he is at. Nothing happens while its door is busy.
    fn Object_exitInAHurry(w: &mut Now, container: Obj, who: Obj);
    /// TunnelTracker::getCurNemesis and updateNemesis of a player's tunnels: whom those go for who guard them
    fn TunnelTracker_getCurNemesis(w: &W, player: Idx<Player>) -> Option<Obj> = None;
    fn TunnelTracker_updateNemesis(w: &mut Now, player: Idx<Player>, target: Obj);
    /// If nobody can go for him now: whoever hides has shaken them off for good.
    fn TunnelTracker_forgetNemesis(w: &mut Now, player: Idx<Player>);
    fn Object_orderAllPassengersToExit(w: &mut Now, container: Obj, commandSource: CommandSourceType, instantly: bool);
    fn Object_markAllPassengersDetected(w: &mut Now, container: Obj);
    /// It has moved or turned, and somebody is inside: of whose turn it is.
    fn Object_containReactToTransformChange(w: &mut W, this: Mine<Object>);
    /// He is in no group any more: what his player has selected, or a team's.
    fn Object_leaveGroup(w: &mut Now, this: Obj);
    /// A bomb that sticks to it goes off, if the victim is not a friend of whoever has put it there. Whether it has.
    fn Object_checkAndDetonateBoobyTrap(w: &mut Now, this: Obj, victim: Option<Obj>) -> bool = false;
    fn Team_setActive(w: &mut Now, team: Idx<Team>);
    /// Its object is dead: it lies down and does nothing more.
    fn AIUpdateInterface_markAsDead(w: &mut W, this: Mine<AIUpdateInterface>);
    /// Somebody is in the way: whether the physics shall push him away from him. Mostly not.
    fn AIUpdateInterface_processCollision(w: &mut W, this: Mine<AIUpdateInterface>, other: Obj) -> bool = false;
    fn AIUpdateInterface_doPathfind(w: &mut W, this: Mine<AIUpdateInterface>);
    /// m_goalObject of its machine: whom it goes to, attacks, or does something to
    fn AIUpdateInterface_getGoalObject(w: &W, this: Idx<AIUpdateInterface>) -> Option<Obj> = None;
    // moving
    fn PhysicsBehavior_applyShock(w: &mut W, this: Mine<PhysicsBehavior>, force: &Coord3D);
    fn PhysicsBehavior_applyRandomRotation(w: &mut W, this: Mine<PhysicsBehavior>);

    // What the orders of players call (crate orders). `group` is who is selected and belongs to him: never empty, by when they were selected.
    // moving
    /// Any order to all of them. As long as it is given each knows his group, and how fast its slowest is.
    fn AIGroup_give(w: &mut Now, group: &[Obj], order: &dyn Fn(&mut Now));
    fn AIGroup_groupMoveToPosition(w: &mut Now, group: &[Obj], pos: &Coord3D, addWaypoint: bool, cmdSource: CommandSourceType);
    fn AIGroup_groupIdle(w: &mut Now, group: &[Obj], cmdSource: CommandSourceType);
    fn AIGroup_groupScatter(w: &mut Now, group: &[Obj], cmdSource: CommandSourceType);
    fn AIGroup_groupCreateFormation(w: &mut Now, group: &[Obj], cmdSource: CommandSourceType);
    fn AIGroup_groupCheer(w: &mut Now, group: &[Obj], cmdSource: CommandSourceType);
    /// Whether all are idle.
    fn AIGroup_isIdle(w: &W, group: &[Obj]) -> bool = true;
    fn AIUpdateInterface_executeWaypointQueue(w: &mut Now, object: Obj);
    // fighting
    fn AIGroup_groupAttackObject(w: &mut Now, group: &[Obj], victim: Obj, maxShotsToFire: i32, cmdSource: CommandSourceType);
    fn AIGroup_groupForceAttackObject(w: &mut Now, group: &[Obj], victim: Obj, maxShotsToFire: i32, cmdSource: CommandSourceType);
    /// Without a place each fires where he stands.
    fn AIGroup_groupAttackPosition(w: &mut Now, group: &[Obj], pos: Option<Coord3D>, maxShotsToFire: i32, cmdSource: CommandSourceType);
    fn AIGroup_groupAttackMoveToPosition(w: &mut Now, group: &[Obj], pos: &Coord3D, maxShotsToFire: i32, cmdSource: CommandSourceType);
    fn AIGroup_groupGuardPosition(w: &mut Now, group: &[Obj], pos: &Coord3D, guardMode: GuardMode, cmdSource: CommandSourceType);
    fn AIGroup_groupGuardObject(w: &mut Now, group: &[Obj], objToGuard: Obj, guardMode: GuardMode, cmdSource: CommandSourceType);
    /// Whether all could lock it.
    fn AIGroup_setWeaponLockForGroup(w: &mut Now, group: &[Obj], weaponSlot: WeaponSlotType, lockType: WeaponLockType) -> bool = false;
    fn AIGroup_releaseWeaponLockForGroup(w: &mut Now, group: &[Obj], lockType: WeaponLockType);
    fn AIGroup_setMineClearingDetail(w: &mut Now, group: &[Obj], set: bool);
    // contain
    fn AIGroup_groupEnter(w: &mut Now, group: &[Obj], obj: Obj, cmdSource: CommandSourceType);
    fn AIGroup_groupEvacuate(w: &mut Now, group: &[Obj], cmdSource: CommandSourceType);
    fn AIGroup_groupCombatDrop(w: &mut Now, group: &[Obj], obj: Option<Obj>, pos: &Coord3D, cmdSource: CommandSourceType);
    fn AIGroup_groupExecuteRailedTransport(w: &mut Now, group: &[Obj], cmdSource: CommandSourceType);
    fn AIUpdateInterface_aiExit(w: &mut Now, object: Obj, objectToExit: Obj, cmdSource: CommandSourceType);
    // building
    fn AIGroup_groupHackInternet(w: &mut Now, group: &[Obj], cmdSource: CommandSourceType);
    fn AIGroup_groupGetRepaired(w: &mut Now, group: &[Obj], repairDepot: Obj, cmdSource: CommandSourceType);
    fn AIGroup_groupDock(w: &mut Now, group: &[Obj], obj: Obj, cmdSource: CommandSourceType);
    fn AIGroup_groupGetHealed(w: &mut Now, group: &[Obj], healDest: Obj, cmdSource: CommandSourceType);
    fn AIGroup_groupRepair(w: &mut Now, group: &[Obj], obj: Obj, cmdSource: CommandSourceType);
    fn AIGroup_groupResumeConstruction(w: &mut Now, group: &[Obj], obj: Obj, cmdSource: CommandSourceType);
    fn AIGroup_groupSell(w: &mut Now, group: &[Obj], cmdSource: CommandSourceType);
    fn AIGroup_groupToggleOvercharge(w: &mut Now, group: &[Obj], cmdSource: CommandSourceType);
    fn AIGroup_queueUpgrade(w: &mut Now, group: &[Obj], upgrade: NameKeyType);
    fn ProductionUpdate_queueCreateUnit(w: &mut Now, producer: Obj, unitType: ThingTemplateRef, productionID: i32);
    fn ProductionUpdate_cancelUnitCreate(w: &mut Now, producer: Obj, productionID: i32);
    fn ProductionUpdate_cancelUpgrade(w: &mut Now, producer: Obj, upgrade: NameKeyType);
    fn BuildAssistant_buildObjectNow(w: &mut Now, constructorObject: Obj, what: ThingTemplateRef, pos: &Coord3D, angle: Real);
    fn BuildAssistant_buildObjectLineNow(w: &mut Now, constructorObject: Obj, what: ThingTemplateRef, start: &Coord3D, end: &Coord3D, angle: Real);
    /// MSG_DOZER_CANCEL_CONSTRUCT: the money back, unless a hole builds it again, and the building dies.
    fn GameLogic_cancelConstruct(w: &mut Now, building: Obj);
    /// doSetRallyPoint
    fn Object_setRallyPoint(w: &mut Now, building: Obj, pos: &Coord3D);
    fn Player_attemptToPurchaseScience(w: &mut Now, player: u8, science: ScienceType);
    fn Player_setLogicalRetaliationModeEnabled(w: &mut Now, player: u8, set: bool);
    fn Player_killPlayer(w: &mut Now, player: u8);
    /// All his units and his money, but not his beacons
    fn Player_transferAssetsFromThat(w: &mut Now, player: u8, that: u8);
    /// MSG_SELF_DESTRUCT: he gives up. What he has goes to a living ally first, if he says so.
    fn Player_selfDestruct(w: &mut Now, player: u8, transfersToAlly: bool);
    fn Player_placeBeacon(w: &mut Now, player: u8, pos: &Coord3D);
    fn Player_removeBeacons(w: &mut Now, player: u8, selected: &[Obj]);
    // special powers
    fn AIGroup_groupDoSpecialPower(w: &mut Now, group: &[Obj], specialPowerID: u32, commandOptions: u32);
    fn AIGroup_groupDoSpecialPowerAtLocation(w: &mut Now, group: &[Obj], specialPowerID: u32, location: &Coord3D, angle: Real, objectInWay: Option<Obj>, commandOptions: u32);
    fn AIGroup_groupDoSpecialPowerAtObject(w: &mut Now, group: &[Obj], specialPowerID: u32, target: Obj, commandOptions: u32);
    fn AIGroup_groupOverrideSpecialPowerDestination(w: &mut Now, group: &[Obj], spType: SpecialPowerType, loc: &Coord3D, cmdSource: CommandSourceType);
    // teams
    /// The one whom all of the team shall attack, as long as one can: not when he is hidden, dead, inside of somebody, or flies.
    fn Team_getTeamTargetObject(w: &W, this: Idx<Team>) -> Option<Obj> = None;
    /// Only teams of computer players attack together, and not those of an easy one.
    fn Team_setTeamTargetObject(w: &mut Now, this: Idx<Team>, target: Option<Obj>);
    /// One of its members has died: its script for that runs.
    fn Team_notifyTeamOfObjectDeath(w: &mut Now, this: Idx<Team>);
    // air
    /// Its bombs are gone, and only its airfield has new ones. False for whoever is no jet.
    fn JetAIUpdate_isOutOfSpecialReloadAmmo(w: &W, this: Obj) -> bool = false;
    // computer players
    /// Player::getPlayerDifficulty
    fn Player_getPlayerDifficulty(w: &W, this: Idx<Player>) -> GameDifficulty = GameDifficulty::DIFFICULTY_NORMAL;
    /// This team is about to go: nobody builds or gathers it any more.
    fn AIPlayer_aiPreTeamDestroy(w: &mut Now, player: Idx<Player>, team: Idx<Team>);
    // scripts, each known by its name
    /// The number of a script, which stays the same as long as the game does. Whoever asks for the same one again and again keeps it: a name is looked for among twenty thousand when sixty-four computers play.
    fn ScriptEngine_findScript(w: &W, scriptName: &AsciiString) -> Option<u32> = None;
    fn ScriptEngine_getScript(w: &W, script: u32) -> ScriptHead;
    fn ScriptEngine_runScript(w: &mut Now, scriptName: &AsciiString, team: Option<Idx<Team>>);
    fn ScriptEngine_evaluateConditions(w: &mut Now, script: u32, team: Option<Idx<Team>>, player: Option<Idx<Player>>) -> bool = false;
    /// friend_executeAction with the script's actions
    fn ScriptEngine_executeActionsOf(w: &mut Now, scriptName: &AsciiString, team: Option<Idx<Team>>);
    fn ScriptEngine_notifyOfTeamDestruction(w: &mut Now, team: Idx<Team>);
    /// A house that somebody is in goes back to this team later: now to that one.
    fn GarrisonContain_forgetTeam(w: &mut Now, team: Idx<Team>, instead: Option<Idx<Team>>);
    // computer players, and what they ask of others
    /// maySpawnSelfTaskAI: whether one more of his slaves may do what he likes, when so large a part of them may
    fn SpawnBehavior_maySpawnSelfTaskAI(w: &W, this: Obj, maxSelfTaskersRatio: Real) -> bool = false;
    /// RebuildHoleBehavior::startRebuildProcess: this hole will build that again. Who it was that has died here
    fn RebuildHoleBehavior_startRebuildProcess(w: &mut Now, hole: Obj, rebuild: ThingTemplateRef, spawnerID: ObjectID);
    /// The bombs that stick to this one stick to that one.
    fn StickyBombUpdate_transferBombs(w: &mut Now, from: ObjectID, to: Obj);
    /// transferAttack for all: whoever attacks the one attacks the other from now on.
    fn AIUpdateInterface_transferAttacks(w: &mut Now, from: ObjectID, to: Obj);
    /// Of Player::update: whoever plays for him has his turn, and then the scripts that his teams have for themselves.
    fn Player_update(w: &mut Now, player: Idx<Player>);
    /// That would do nothing in this step but let his clocks go on, which the other one does.
    fn Player_isQuiet(w: &W, player: Idx<Player>) -> bool = false;
    fn Player_letTimePass(w: &mut World, player: Idx<Player>);
    /// Macro mode: somebody has come between two turns of this computer.
    fn AIPlayer_trainOn(w: &mut Now, player: Idx<Player>);
    /// A unit has come out of a building of his. Without one it was there at the start of the game.
    fn AIPlayer_onUnitProduced(w: &mut Now, player: Idx<Player>, factory: Option<Obj>, unit: Obj);
    /// Of the pro rules: how many things of this kind he has, also under construction, ordered in a factory, or about to rise from a hole
    fn Player_countForbidden(w: &W, player: Idx<Player>, is: &dyn Fn(ThingTemplateRef) -> bool) -> i32 = 0;
    fn AIPlayer_onStructureProduced(w: &mut Now, player: Idx<Player>, building: Obj);
    /// He goes where the others of his team are and does what they do.
    fn AIUpdateInterface_joinTeam(w: &mut Now, unit: Obj);
    fn ScriptEngine_removeAllSequentialScripts_Team(w: &mut Now, team: Idx<Team>);
    /// Whether there is such a script, and it does something
    fn ScriptEngine_hasAction(w: &W, scriptName: &AsciiString) -> bool = false;
    fn ScriptEngine_runObjectScript(w: &mut Now, scriptName: &AsciiString, object: Option<Obj>);
    fn ScriptEngine_clearTeamFlags(w: &mut Now);
    /// A computer that holds somebody's place begins to play: see scripts/src/standin.rs.
    fn ScriptEngine_beginStandIn(w: &mut Now, player: Idx<Player>);
    /// The time of the scripts of somebody for whom a computer stands in goes on to that of the game: see scripts/src/standin.rs.
    fn ScriptEngine_windClock(w: &mut Now, player: Idx<Player>);
    fn ScriptEngine_getGlobalDifficulty(w: &W) -> GameDifficulty = GameDifficulty::DIFFICULTY_NORMAL;
    /// Of somebody who plays a mission together with others, each with an army of his own (docs/own-armies.md): the number of the first of them, and how many they are
    fn ScriptEngine_getParty(w: &W, player: u8) -> Option<(u8, u8)> = None;
    /// TheGameLogic->isInSinglePlayerGame(): a mission
    fn ScriptEngine_isInSinglePlayerGame(w: &W) -> bool = false;
    /// Whom the player fights against whose scripts run now: a computer player looks for him.
    fn ScriptEngine_getSkirmishEnemyPlayer(w: &mut Now) -> Option<Idx<Player>> = None;
    /// Scripts can call this thing by its name from now on.
    fn ScriptEngine_addObjectToCache(w: &mut Now, object: Obj);
    /// It goes for good.
    fn ScriptEngine_notifyOfObjectDestruction(w: &mut Now, object: Obj);
    /// Somebody has come, died or changed sides: what scripts count may be another number now.
    fn ScriptEngine_notifyOfObjectCreationOrDestruction(w: &mut Now);
    /// Who has become something else keeps his name for the scripts: those that speak of the first mean the second from now on.
    fn ScriptEngine_transferObjectName(w: &mut Now, from: Obj, to: Obj);
    fn ScriptEngine_removeAllSequentialScripts(w: &mut Now, object: Obj);
    fn ScriptEngine_notifyOfCompletedUpgrade(w: &mut Now, player: u8, upgrade: &AsciiString, sourceObj: ObjectID);
    fn ScriptEngine_notifyOfAcquiredScience(w: &mut Now, player: u8, science: ScienceType);
    /// A computer's units are stronger or weaker by its difficulty, unless a script says no.
    fn ScriptEngine_getObjectsShouldReceiveDifficultyBonus(w: &W) -> bool = true;
    fn ScriptEngine_getChooseVictimAlwaysUsesNormal(w: &W) -> bool = false;
    /// The list of this name that says at whom one likes to shoot
    fn ScriptEngine_getAttackInfo(w: &W, name: &AsciiString) -> AttackPriorityInfoRef = AttackPriorityInfoRef::NONE;
    /// How much somebody with this list likes to shoot at such a thing. 1 without a list
    fn ScriptEngine_getAttackPriority(w: &W, info: AttackPriorityInfoRef, thing: ThingTemplateRef) -> i32 = 1;
    /// A script may have said where a thing falls.
    fn ScriptEngine_adjustToppleDirection(w: &Now, object: Obj, direction: &mut Coord3D);
    /// A script has stopped time, or the camera is on a way for which it stands still.
    fn ScriptEngine_isTimeFrozen(w: &W) -> bool = false;
    fn ScriptEngine_isGameEnding(w: &W) -> bool = false;
    // special powers, each of the one thing that has it. `power` is the last override.
    // the map and sight, as scripts change them
    fn PartitionManager_revealMapForPlayer(w: &mut Now, player: u8);
    /// Whether this player has it selected
    fn InGameUI_isSelected(w: &W, player: u8, object: Obj) -> bool = false;
    // players
    /// The object belongs to somebody else from now on: his power, his counts. Without a team when it goes for good.
    fn Object_setTeam(w: &mut Now, this: Obj, team: Option<Idx<Team>>);
    /// The same while a saved game is read: what comes of a new team stands in the file.
    fn Object_restoreTeam(w: &mut Now, this: Obj, team: Option<Idx<Team>>);
    /// Of Object::onDisabledEdge: what is disabled gives its player no power.
    fn Player_onDisabledEdge(w: &mut Now, this: Obj, becomingDisabled: bool);
    /// What it sees that player sees too, as long as anybody does this for him.
    fn Object_setVisionSpied(w: &mut Now, this: Obj, setting: bool, byWhom: u8);
    /// Something has been built, or its player has a new upgrade: each of its modules looks whether it is its turn to be better.
    fn Object_updateUpgradeModules(w: &mut Now, this: Obj);
    // thing
    /// ThingFactory::newObject for something that is not finished: its status counts from the first moment.
    fn TheThingFactory_newObjectWithStatus(w: &mut Now, template: ThingTemplateRef, team: Option<Idx<Team>>, statusBits: ObjectStatusMaskType) -> Obj;
    // powers
    /// Its player has this science now: a power that waits for it can be used at once.
    fn SpecialPowerModule_onScience(w: &mut Now, this: Obj, science: ScienceType);
    // special powers, each of the one thing that has it. `power` is the last override.
    fn SpecialPowerModule_isReady(w: &W, object: Obj, power: SpecialPowerTemplateRef) -> bool = false;
    fn SpecialPowerModule_getReadyFrame(w: &W, object: Obj, power: SpecialPowerTemplateRef) -> u32 = u32::MAX;
    fn SpecialPowerModule_setReadyFrame(w: &mut Now, object: Obj, power: SpecialPowerTemplateRef, frame: u32);
    fn SpecialPowerModule_pauseCountdown(w: &mut Now, object: Obj, power: SpecialPowerTemplateRef, pause: bool);
    /// SpecialPowerModuleInterface::doSpecialPowerAtLocation and AtObject: at once, and nobody asks whether he may
    fn SpecialPowerModule_doSpecialPowerAtLocation(w: &mut Now, object: Obj, power: SpecialPowerTemplateRef, loc: &Coord3D, angle: Real, commandOptions: u32);
    fn SpecialPowerModule_doSpecialPowerAtObject(w: &mut Now, object: Obj, power: SpecialPowerTemplateRef, target: Obj, commandOptions: u32);
    /// Object::doSpecialPower and its kin: an order, `forced` by a script
    fn Object_doSpecialPower(w: &mut Now, object: Obj, power: SpecialPowerTemplateRef, commandOptions: u32, forced: bool);
    fn Object_doSpecialPowerAtObject(w: &mut Now, object: Obj, power: SpecialPowerTemplateRef, target: Obj, commandOptions: u32, forced: bool);
    fn Object_doSpecialPowerAtLocation(w: &mut Now, object: Obj, power: SpecialPowerTemplateRef, loc: &Coord3D, angle: Real, commandOptions: u32, forced: bool);
    fn Object_doSpecialPowerUsingWaypoints(w: &mut Now, object: Obj, power: SpecialPowerTemplateRef, way: WaypointID, commandOptions: u32, forced: bool);
    /// ActionManager::canDoSpecialPower, AtObject, AtLocation: by the place alone when there is no target. Whether it has loaded is not asked, as scripts do not.
    fn ActionManager_canDoSpecialPower(w: &W, object: Obj, power: SpecialPowerTemplateRef, target: Option<Obj>, loc: Option<&Coord3D>, source: CommandSourceType, commandOptions: u32) -> bool = false;
    fn ScriptEngine_notifyOfTriggeredSpecialPower(w: &mut Now, player: u8, power: &AsciiString, sourceObj: ObjectID);
    fn ScriptEngine_notifyOfCompletedSpecialPower(w: &mut Now, player: u8, power: &AsciiString, sourceObj: ObjectID);
    /// Runs `does`, in which thousands of things may look anew, and draws what they see together when it is over. It must not ask who sees what.
    fn PartitionManager_manyLooks(w: &mut Now, does: &mut dyn FnMut(&mut Now)) -> () = does(w);
    fn PartitionManager_doShroudReveal(w: &mut Now, pos: &Coord3D, radius: Real, players: u128);
    fn PartitionManager_undoShroudReveal(w: &mut Now, pos: &Coord3D, radius: Real, players: u128);
    fn PartitionManager_doShroudCover(w: &mut Now, pos: &Coord3D, radius: Real, players: u128);
    fn PartitionManager_undoShroudCover(w: &mut Now, pos: &Coord3D, radius: Real, players: u128);
    fn PartitionManager_revealMapForPlayerPermanently(w: &mut Now, player: u8);
    fn PartitionManager_undoRevealMapForPlayerPermanently(w: &mut Now, player: u8);
    fn PartitionManager_shroudMapForPlayer(w: &mut Now, player: u8);
    /// Another part of the map is the whole of it from now on.
    fn TerrainLogic_setActiveBoundary(w: &mut Now, newActiveBoundary: i32);
    /// Where the enemies of a player have most
    fn PartitionManager_getMostValuableLocation(w: &mut Now, player: u8) -> Option<Coord3D> = None;
    /// The nearest place where his enemies have things worth more than this
    fn PartitionManager_getNearestGroupWithValue(w: &mut Now, player: u8, from: &Coord3D, valueRequired: i32) -> Option<Coord3D> = None;
    /// The bombs that stick to this one stick to that one.
    /// Object::defect: he belongs to somebody else from now on, and his old comrades do not see it for so many frames.
    fn Object_defect(w: &mut Now, this: Obj, newTeam: Option<Idx<Team>>, detectionTime: u32);
    /// A power plant that gives more than it can for long
    fn OverchargeBehavior_isOverchargeActive(w: &W, this: Obj) -> bool = false;
    /// AutoHealBehavior::stopHealing: it does not grow again by itself any more.
    fn AutoHealBehavior_stopHealing(w: &mut Now, this: Obj);
    /// It sees who hides, or no more.
    fn StealthDetectorUpdate_setSDEnabled(w: &mut Now, this: Obj, enabled: bool);
    /// Is the place in this area of the map?
    fn PolygonTrigger_pointInTrigger(w: &W, area: PolygonTriggerRef, pos: &Coord3D) -> bool = false;
    /// The middle of the area, on the ground, and its radius
    fn PolygonTrigger_getCircle(w: &W, area: PolygonTriggerRef) -> Option<(Coord3D, Real)> = None;
    /// Where a waypoint of the map is, by its ID, and to which ones it leads
    fn TerrainLogic_getWaypoint(w: &W, id: i32) -> Option<(Coord3D, Vec<i32>)> = None;
    /// A new object of his, or one that goes: what his battle plans do to it
    fn Player_joinBattlePlans(w: &mut Now, player: Idx<Player>, object: Obj, isIn: bool);
    /// A bomb truck looks like this one from now on.
    fn StealthUpdate_disguiseAsObject(w: &mut Now, this: Obj, target: Obj);
    /// What a player has seen of the place, and sees of it now
    fn PartitionManager_getShroudStatusForPlayer(w: &W, player: u8, loc: &Coord3D) -> CellShroudStatus = CellShroudStatus::CELLSHROUD_CLEAR;
    // economy
    fn ProductionUpdate_countUnitTypeInQueue(w: &W, producer: Obj, unitType: ThingTemplateRef) -> u32 = 0;
    /// addSupplyWarehouse, addSupplyCenter: all players hear of it.
    fn ResourceGatheringManager_addSupplyDock(w: &mut Now, dock: Obj, isWarehouse: bool);
    fn BuildAssistant_sellObject(w: &mut Now, this: Obj);
    /// aiIdle for somebody else, if he has an AI at all
    fn AIUpdateInterface_aiIdle(w: &mut Now, this: Obj, cmdSource: CommandSourceType);
    // ground, partition, ways
    /// What the object sees and is seen by, anew
    fn Object_handlePartitionCellMaintenance(w: &mut Now, this: Obj);
    /// The ground below a building becomes flat.
    fn TerrainLogic_flattenTerrain(w: &mut Now, building: Obj);
    /// The nearest waypoint of a path with this label
    fn TerrainLogic_getClosestWaypointOnPath(w: &W, pos: &Coord3D, label: &[u8]) -> Option<Coord3D> = None;
    fn PartitionManager_findPositionAround(w: &mut W, center: &Coord3D, options: &FindPositionOptions) -> Option<Coord3D> = None;
    /// clientSafeQuickDoesPathExist, or isPathAvailable, for anybody: whether he could get from here to there at all
    fn Pathfinder_canReach(w: &W, who: Obj, from: &Coord3D, to: &Coord3D) -> bool = true;
    /// Ours: where a building was begun, or has gone, nobody knows for ten seconds what can be reached from there. This is his own place when it is known, and otherwise the first known ground that he comes to, or none when he is shut in.
    fn Pathfinder_knownGround(w: &W, who: Obj) -> Option<Coord3D> = Some(*w[who].getPosition());
    /// Ours: can he not get to this place, although the original says yes because the ground below him is not known?
    fn Pathfinder_isCutOff(w: &W, who: Obj, place: &Coord3D) -> bool = false;
    /// Ours: where whoever stands inside the walls of a building, without having gone into it, comes out
    fn Object_outOfWalls(w: &W, who: Obj) -> Option<Coord3D> = None;
}

/// Object::setTransformMatrix for the one whose turn it is.
pub fn setTransformMatrix(w: &mut W, mx: &Matrix3D) {
    let me = w.me();
    let (oldPos, oldAngle) = (*w[me].getPosition(), w[me].getOrientation());
    w[me].keepTransform(mx);
    Object_reactToTransformChange(w, me, &oldPos, oldAngle)
}
/// Object::setPosition for the one whose turn it is.
pub fn setPosition(w: &mut W, pos: &Coord3D) {
    let me = w.me();
    if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_STICK_TO_TERRAIN_SLOPE)
        && let Some(mx) = TerrainLogic_alignOnTerrain(w, w[me].getOrientation(), pos)
    {
        return setTransformMatrix(w, &mx);
    }
    let (oldPos, oldAngle) = (*w[me].getPosition(), w[me].getOrientation());
    w[me].keepPosition(pos);
    Object_reactToTransformChange(w, me, &oldPos, oldAngle)
}
/// A place in the cell on which somebody stands, as the original counts it here: towards 0, so that whoever is a little to the left of the map or below it counts as on its first cell.
pub fn cellBelow(w: &W, who: Obj) -> Coord3D {
    let pos = w[who].getPosition();
    let middle = |x: Real| (REAL_TO_INT(x / PATHFIND_CELL_SIZE as Real) * PATHFIND_CELL_SIZE) as Real + PATHFIND_CELL_SIZE as Real / 2.0;
    Coord3D { x: middle(pos.x), y: middle(pos.y), z: pos.z }
}
/// Object::setOrientation for the one whose turn it is.
pub fn setOrientation(w: &mut W, angle: Real) {
    let me = w.me();
    let aligned = if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_STICK_TO_TERRAIN_SLOPE) {
        TerrainLogic_alignOnTerrain(w, angle, w[me].getPosition())
    } else {
        None
    };
    let (oldPos, oldAngle) = (*w[me].getPosition(), w[me].getOrientation());
    w[me].keepOrientation(angle, aligned.as_ref());
    Object_reactToTransformChange(w, me, &oldPos, oldAngle)
}

/// FindPositionOptions, for PartitionManager_findPositionAround
#[derive(Clone, Copy)]
pub struct FindPositionOptions {
    /// flags for finding the legal position: FindPositionFlags
    pub flags: u32,
    pub minRadius: Real,
    pub maxRadius: Real,
    /// use this angle to start the search at, or a random one
    pub startAngle: Option<Real>,
    /// maximum delta-z we will allow
    pub maxZDelta: Real,
    /// ignore this object in legal position checks
    pub ignoreObject: Option<Obj>,
    /// object that must be able to path to the position chosen
    pub sourceToPathToDest: Option<Obj>,
    /// object to use for relationship tests
    pub relationshipObject: Option<Obj>,
    /// Ours: mines are not in the way
    pub ignoreMines: bool,
}
impl Default for FindPositionOptions {
    fn default() -> Self {
        FindPositionOptions {
            flags: 0,
            minRadius: 0.0,
            maxRadius: 0.0,
            startAngle: None,
            maxZDelta: 1e10,
            ignoreObject: None,
            sourceToPathToDest: None,
            relationshipObject: None,
            ignoreMines: false,
        }
    }
}
/// setDisabled: until somebody says something else
pub const FOREVER: u32 = 0x3fffffff;
