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
use enums::*;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;
use world::{Idx, Mine, Now, W, calls};

calls! {
    // damage
    /// The victim's health goes, and with it perhaps he. What came of it stands in `damageInfo.out`.
    fn Object_attemptDamage(w: &mut Now, victim: Obj, damageInfo: &mut DamageInfo);
    /// Do unmodifiable damage equal to their max health to kill.
    fn Object_kill(w: &mut Now, victim: Obj);
    fn Object_scoreTheKill(w: &mut Now, killer: Obj, victim: Obj);
    // logic
    /// ThingFactory::newObject
    fn TheThingFactory_newObject(w: &mut Now, template: ThingTemplateRef, team: Option<Idx<Team>>) -> Obj;
    /// Mark the object as destroyed, and place on list for deletion at the end of the next update.
    fn TheGameLogic_destroyObject(w: &mut Now, object: Obj);
    /// What hangs on a new place: cells, areas of scripts, who follows. The matrix is there already.
    fn Object_reactToTransformChange(w: &mut W, this: Mine<Object>);
    // weapons
    /// WeaponSet::updateWeaponSet: the weapons for the conditions that hold now
    fn Object_updateWeaponSet(w: &mut Now, this: Obj);
    /// WeaponSet::chooseBestWeaponForTarget: it is the current one afterwards. With no victim it is the first one, for shooting at the ground.
    fn Object_chooseBestWeaponForTarget(w: &mut W, this: Mine<Object>, victim: Option<Obj>, criteria: WeaponChoiceCriteria, cmdSource: CommandSourceType) -> bool = false;
    /// Whether he could harm the victim with anything he has: enemies, what his weapons are made for. Range and ammunition do not count.
    fn Object_getAbleToAttackSpecificObject(w: &W, this: Obj, t: AbleToAttackType, target: Option<Obj>, commandSource: CommandSourceType) -> CanAttackResult = CanAttackResult::ATTACKRESULT_NOT_POSSIBLE;
    fn Object_setWeaponBonusCondition(w: &mut Now, this: Obj, wst: WeaponBonusConditionType, set: bool);
    /// WeaponStore::createAndFireTempWeapon
    fn TheWeaponStore_createAndFireTempWeapon(w: &mut Now, weapon: WeaponTemplateRef, source: Option<Obj>, pos: &Coord3D);
    // ai
    fn TurretAI_updateTurretAI(w: &mut W, this: Mine<TurretAI>) -> SleepTime = UPDATE_SLEEP_FOREVER;
    /// Whom an idle unit takes by itself
    fn AIUpdateInterface_getNextMoodTarget(w: &mut W, this: Mine<AIUpdateInterface>, calledByAI: bool, calledDuringIdle: bool) -> Option<Obj> = None;
    // ground, partition
    fn TerrainLogic_getLayerHeight(w: &W, x: Real, y: Real, layer: PathfindLayerEnum) -> Real = 0.0;
    /// PartitionManager::iterateObjectsInRange, by the distance of centres in the plane: with the distance squared, in the order of the original's search.
    fn PartitionManager_objectsInRange(w: &W, pos: &Coord3D, maxDist: Real) -> Vec<(Obj, Real)> = Vec::new();
    // moving
    fn PhysicsBehavior_applyShock(w: &mut W, this: Mine<PhysicsBehavior>, force: &Coord3D);
    fn PhysicsBehavior_applyRandomRotation(w: &mut W, this: Mine<PhysicsBehavior>);

    // What the orders of players call (crate orders). `group` is who is selected and belongs to him: never empty, by when they were selected.
    // moving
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
    fn Player_transferAssetsFromThat(w: &mut Now, player: u8, that: u8);
    // special powers
    fn AIGroup_groupDoSpecialPower(w: &mut Now, group: &[Obj], specialPowerID: u32, commandOptions: u32);
    fn AIGroup_groupDoSpecialPowerAtLocation(w: &mut Now, group: &[Obj], specialPowerID: u32, location: &Coord3D, angle: Real, objectInWay: Option<Obj>, commandOptions: u32);
    fn AIGroup_groupDoSpecialPowerAtObject(w: &mut Now, group: &[Obj], specialPowerID: u32, target: Obj, commandOptions: u32);
    fn AIGroup_groupOverrideSpecialPowerDestination(w: &mut Now, group: &[Obj], spType: SpecialPowerType, loc: &Coord3D, cmdSource: CommandSourceType);
}

/// Object::setTransformMatrix for the one whose turn it is.
pub fn setTransformMatrix(w: &mut W, mx: &Matrix3D) {
    let me = w.me();
    w[me].keepTransform(mx);
    Object_reactToTransformChange(w, me)
}
/// Object::setPosition for the one whose turn it is.
pub fn setPosition(w: &mut W, pos: &Coord3D) {
    let mut mx = w[w.me()].m_transform;
    mx.Set_Translation(&vector(pos));
    setTransformMatrix(w, &mx)
}
