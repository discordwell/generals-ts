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

//! Translated to Rust and changed: of ActionManager.cpp who may get into what, of AIStates.cpp what happens at the door, and of AIGroup.cpp the orders of a player to get in and out. And what this crate puts into the slots of `calls.rs`.

use ai::*;
use enums::*;
use math::basetype::RTS;
use object::{ParkingPlaceBehaviorInterface as Parking, *};

use crate::OpenContainMembers;
use crate::tunneltracker::Tunnels;
use ContainModuleInterface as Contain;

pub fn fill() {
    slots::ActionManager_canEnterObject.fill(canEnterObject);
    slots::Object_onObjectWantsToEnterOrExit
        .fill(|w, container, who, wants| withContain(w, container, |w, it| Contain::onObjectWantsToEnterOrExit(w, it, who, wants)));
    slots::Object_addToContain.fill(|w, container, rider| {
        withContain(w, container, |w, it| {
            if Contain::isValidContainerFor(w, it, rider, true) {
                Contain::addToContain(w, it, rider)
            }
        })
    });
    slots::Object_exitViaDoor.fill(exitViaDoor);
    slots::Object_exitInAHurry.fill(|w, container, who| {
        let isFree = Object::getObjectExitInterface(w, container).is_some_and(|door| !ExitInterface::isExitBusy(w, door));
        if isFree && w[who].m_containedBy.is_some() {
            withContain(w, container, |w, it| OpenContain::exitObjectInAHurry(w, it, who))
        }
    });
    slots::TunnelTracker_getCurNemesis.fill(|w, player| Tunnels::OfPlayer(player).getCurNemesis(w));
    slots::TunnelTracker_updateNemesis.fill(|w, player, target| Tunnels::OfPlayer(player).updateNemesis(w, target));
    slots::Object_orderAllPassengersToExit
        .fill(|w, container, source, instantly| withContain(w, container, |w, it| Contain::orderAllPassengersToExit(w, it, source, instantly)));
    slots::Object_markAllPassengersDetected.fill(|w, container| withContain(w, container, OpenContain::markAllPassengersDetected));
    slots::Object_containReactToTransformChange.fill(|w, me| {
        if let Some(contain) = w[me].m_contain {
            let contain = w.mine(contain);
            Contain::containReactToTransformChange(w, contain)
        }
    });
    slots::AIGroup_groupEnter.fill(|w, group, obj, source| {
        for &it in group {
            crate::opencontain::order(w, it, |w, ai| AIUpdateInterface::aiEnter(w, ai, obj, source))
        }
    });
    slots::AIGroup_groupEvacuate.fill(groupEvacuate);
    slots::Object_killPilot.fill(crate::killPilot);
    slots::ActionManager_canGetHealedAt.fill(canGetHealedAt);
    slots::ActionManager_canGetRepairedAt.fill(canGetRepairedAt);
    slots::AIGroup_groupGetHealed.fill(|w, group, healDest, source| orderAll(w, group, AICommandType::AICMD_GET_HEALED, Some(healDest), source));
    slots::AIGroup_groupGetRepaired.fill(|w, group, repairDepot, source| orderAll(w, group, AICommandType::AICMD_GET_REPAIRED, Some(repairDepot), source));
    slots::AIGroup_groupExecuteRailedTransport.fill(|w, group, source| orderAll(w, group, AICommandType::AICMD_EXECUTE_RAILED_TRANSPORT, None, source));
    slots::AIUpdateInterface_aiExit
        .fill(|w, object, objectToExit, source| crate::opencontain::order(w, object, |w, ai| AIUpdateInterface::aiExit(w, ai, Some(objectToExit), source)))
}
fn withContain(w: &mut Now, container: Obj, does: impl FnOnce(&mut Now, Idx<OpenContain>)) {
    if let Some(contain) = w[container].m_contain {
        does(w, contain)
    }
}

/// The same order to each of them
fn orderAll(w: &mut Now, group: &[Obj], order: AICommandType, m_obj: Option<Obj>, source: CommandSourceType) {
    for &it in group {
        crate::opencontain::order(w, it, |w, ai| AIInterface::aiDoCommand(w, ai, &AICommandParms { m_obj, ..AICommandParms::new(order, source) }))
    }
}

/// ActionManager::canEnterObject
pub fn canEnterObject(w: &W, obj: Obj, objectToEnter: Obj, commandSource: CommandSourceType, mode: CanEnterType) -> bool {
    use KindOfType as K;
    use ObjectStatusTypes as S;
    let is = |it: Obj, kind: K| Object::isKindOf(w, it, kind);
    let (him, it) = (&w[obj], &w[objectToEnter]);
    if obj == objectToEnter || it.isEffectivelyDead() || isObjectShroudedForAction(w, obj, objectToEnter, commandSource) {
        return false;
    }
    if him.testStatus(S::OBJECT_STATUS_UNDER_CONSTRUCTION) || it.testStatus(S::OBJECT_STATUS_UNDER_CONSTRUCTION) || it.testStatus(S::OBJECT_STATUS_SOLD) {
        return false;
    }
    if is(obj, K::KINDOF_IGNORED_IN_GUI) || is(obj, K::KINDOF_MOB_NEXUS) || is(objectToEnter, K::KINDOF_IGNORED_IN_GUI) {
        return false;
    }
    if it.isDisabledByType(DisabledType::DISABLED_SUBDUED) || is(obj, K::KINDOF_STRUCTURE) || is(obj, K::KINDOF_IMMOBILE) {
        return false;
    }
    if is(obj, K::KINDOF_INFANTRY) && it.isDisabledByType(DisabledType::DISABLED_UNMANNED) && !is(obj, K::KINDOF_REJECT_UNMANNED) {
        return true;
    }
    if is(obj, K::KINDOF_AIRCRAFT) && is(objectToEnter, K::KINDOF_FS_AIRFIELD) {
        if him.testStatus(S::OBJECT_STATUS_DECK_HEIGHT_OFFSET) && Object_getCarrierDeckHeight(w, obj) >= him.getPosition().z || !Object::isAboveTerrain(w, obj)
        {
            return false;
        }
        return Object::getPlayerIndex(w, obj) == Object::getPlayerIndex(w, objectToEnter)
            && Object::getParkingPlaceBehaviorInterface(w, objectToEnter).is_some_and(|pp| {
                let kind = him.m_template;
                Parking::hasReservedSpace(w, pp, w.getID(obj))
                    || Parking::shouldReserveDoorWhenQueued(w, pp, kind) && Parking::hasAvailableSpaceFor(w, pp, kind)
            });
    }
    // A hijacker, a saboteur, a bomber who takes a car: one that does something by touching it
    if Object::wouldLikeToCollideWith(w, obj, objectToEnter, CrateKind::ANY) {
        return true;
    }
    let Some(contain) = it.m_contain else { return false };
    if Contain::isHealContain(w, contain) && Object::getActiveBody(w, obj).is_some_and(|body| w[body].m_currentHealth == w[body].m_maxHealth) {
        return false;
    }
    let isFactionStructure = || {
        let kinds = Object::getTemplate(w, objectToEnter).m_kindof;
        is(objectToEnter, K::KINDOF_STRUCTURE) && kinds.testForAny(factionStructures())
    };
    if mode == CanEnterType::COMBATDROP_INTO {
        return !isFactionStructure();
    }
    let mut checkCapacity = mode == CanEnterType::CHECK_CAPACITY;
    if Object::getPlayerIndex(w, objectToEnter) != Object::getPlayerIndex(w, obj) {
        let hidden = w[contain].m_stealthUnitsContained;
        if Contain::getContainCount(w, contain) as i32 - hidden as i32 > 0 || isFactionStructure() {
            return false;
        }
        // Whoever sees nobody in there goes in, and finds out.
        if hidden > 0 {
            checkCapacity = false
        }
    }
    !(checkCapacity && Object::getTransportSlotCount(w, obj) == 0) && Contain::isValidContainerFor(w, contain, obj, checkCapacity)
}
/// What holds for a place where people get well and for one where vehicles are repaired: a friend's that is finished, and he needs it.
fn mayBeMended(w: &W, obj: Obj, at: Obj, commandSource: CommandSourceType, kind: KindOfType) -> bool {
    use ObjectStatusTypes as S;
    let body = Object::getActiveBody(w, obj);
    Object::getRelationship(w, obj, at) == Relationship::ALLIES
        && !w[obj].testStatus(S::OBJECT_STATUS_UNDER_CONSTRUCTION)
        && !w[at].testStatus(S::OBJECT_STATUS_UNDER_CONSTRUCTION)
        && !w[at].testStatus(S::OBJECT_STATUS_SOLD)
        && Object::isKindOf(w, obj, kind)
        && body.is_none_or(|body| w[body].m_currentHealth != w[body].m_maxHealth)
        && !isObjectShroudedForAction(w, obj, at, commandSource)
}
/// ActionManager::canGetHealedAt
pub fn canGetHealedAt(w: &W, obj: Obj, healDest: Obj, commandSource: CommandSourceType) -> bool {
    !w[healDest].isEffectivelyDead()
        && Object::isKindOf(w, healDest, KindOfType::KINDOF_HEAL_PAD)
        && mayBeMended(w, obj, healDest, commandSource, KindOfType::KINDOF_INFANTRY)
}
/// ActionManager::canGetRepairedAt: aircraft in the air at an airfield, all others at a repair pad
pub fn canGetRepairedAt(w: &W, obj: Obj, repairDest: Obj, commandSource: CommandSourceType) -> bool {
    let isPlace = if Object::isKindOf(w, obj, KindOfType::KINDOF_AIRCRAFT) {
        Object::isAboveTerrain(w, obj) && Object::isKindOf(w, repairDest, KindOfType::KINDOF_FS_AIRFIELD)
    } else {
        Object::isKindOf(w, repairDest, KindOfType::KINDOF_REPAIR_PAD)
    };
    !w[obj].isEffectivelyDead()
        && (RTS::GENERALS() || Object::isMobile(w, obj))
        && isPlace
        && mayBeMended(w, obj, repairDest, commandSource, KindOfType::KINDOF_VEHICLE)
}
/// What a player does not see none of his goes to, not by his own decision either, but only when a script says so.
fn isObjectShroudedForAction(w: &W, obj: Obj, target: Obj, commandSource: CommandSourceType) -> bool {
    let Some(player) = Object::getControllingPlayer(w, obj).filter(|player| w[*player].m_playerType == PlayerType::PLAYER_HUMAN) else { return false };
    commandSource != CommandSourceType::CMD_FROM_SCRIPT
        && Object_getShroudedStatus(w, target, w[player].m_playerIndex).0 >= ObjectShroudStatus::OBJECTSHROUD_FOGGED.0
}
fn factionStructures() -> bitflags::KindOfMaskType {
    use KindOfType as K;
    if RTS::GENERALS() {
        return bitflags::KindOfMaskType::of([K::KINDOF_FS_POWER, K::KINDOF_FS_FACTORY, K::KINDOF_FS_BASE_DEFENSE, K::KINDOF_FS_TECHNOLOGY]);
    }
    bitflags::KindOfMaskType::of([
        K::KINDOF_FS_FACTORY,
        K::KINDOF_FS_BASE_DEFENSE,
        K::KINDOF_FS_TECHNOLOGY,
        K::KINDOF_FS_SUPPLY_DROPZONE,
        K::KINDOF_FS_SUPERWEAPON,
        K::KINDOF_FS_BLACK_MARKET,
        K::KINDOF_FS_SUPPLY_CENTER,
        K::KINDOF_FS_STRATEGY_CENTER,
        K::KINDOF_FS_FAKE,
        K::KINDOF_FS_INTERNET_CENTER,
        K::KINDOF_FS_ADVANCED_TECH,
        K::KINDOF_FS_BARRACKS,
        K::KINDOF_FS_WARFACTORY,
        K::KINDOF_FS_AIRFIELD,
    ])
}

/// Of AIExitState::update what comes behind the question whether his carrier lets him, and of AIExitInstantlyState::onEnter.
fn exitViaDoor(w: &mut Now, goal: Obj, obj: Obj, isInstant: bool) -> ExitResult {
    // Somebody else has let him out already.
    if w[obj].m_containedBy.is_none() {
        return ExitResult::NoDoor;
    }
    let hasDoor = |it: &Idx<OpenContain>| moduleClass(w, it.up()).exit.is_some();
    let Some(exit) = w[goal].m_contain.filter(hasDoor).map(|it| it.up()) else { return ExitResult::NoDoor };
    let mut exitDoor = ExitDoorType::DOOR_1;
    if !isInstant {
        if ExitInterface::isExitBusy(w, exit) {
            return ExitResult::Waits; // Just wait a sec.
        }
        exitDoor = ExitInterface::reserveDoorForExit(w, exit, w[obj].m_template, Some(obj));
        if exitDoor == ExitDoorType::DOOR_NONE_AVAILABLE {
            return ExitResult::NoDoor;
        }
    }
    ExitInterface::exitObjectViaDoor(w, exit, obj, exitDoor);
    ExitResult::Out
}

/// AIGroup::groupEvacuate: Empty its contents
fn groupEvacuate(w: &mut Now, group: &[Obj], source: CommandSourceType) {
    for &it in group {
        if let Some(ai) = w[it].m_ai {
            let isInAir = Object::isKindOf(w, it, KindOfType::KINDOF_AIRCRAFT) && w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_AIRBORNE_TARGET);
            let mut w = w.be(it);
            let ai = w.mine(ai);
            if isInAir {
                // Calculate the highest point on the ground to drop off troops (chinook or other air transports)
                let mut pos = *w[it].getPosition();
                let layerAtDest = TerrainLogic_getHighestLayerForDestination(&w, &pos);
                pos.z = TerrainLogic_getLayerHeight(&w, pos.x, pos.y, layerAtDest);
                AIInterface::aiDoCommand(
                    &mut w,
                    ai,
                    &AICommandParms { m_pos: pos, ..AICommandParms::new(AICommandType::AICMD_MOVE_TO_POSITION_AND_EVACUATE, source) },
                )
            } else {
                AIUpdateInterface::aiEvacuate(&mut w, ai, false, source)
            }
        } else if Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) {
            // Buildings don't normally have AIUpdateInterfaces. In this special case, simple call the function directly.
            withContain(w, it, |w, contain| Contain::orderAllPassengersToExit(w, contain, source, false))
        }
    }
}
