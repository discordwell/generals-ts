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

//! Translated to Rust and changed: of ActionManager.cpp who may use which special power on whom and where, and what heroes and hackers may do to others.

use crate::*;
use enums::*;
use math::basetype::Coord3D;
use object::*;

/// One object that answers what somebody may do: `ActionManager::canCaptureBuilding(w, soldier, building, source)`.
pub struct ActionManager;

use CommandSourceType as Source;
use KindOfType as K;
use ObjectStatusTypes as S;
use SpecialPowerType as T;

fn appearsToContainFriendlies(w: &W, obj: Obj, otherObject: Obj) -> bool {
    let (Some(contain), Some(team), Some(player)) = (w[otherObject].m_contain, w[obj].m_team, Object::getPlayerIndex(w, obj)) else { return false };
    let Some(otherPlayer) = ContainModuleInterface::getApparentControllingPlayer(w, contain, player) else { return false };
    let his = w[w.the::<PlayerList>().getNthPlayer(otherPlayer)].m_defaultTeam;
    his.is_some_and(|his| Team::getRelationship(w, team, his) != Relationship::ENEMIES)
}
/// The player cannot see him, so he cannot order anything done to him.
pub fn isObjectShroudedForAction(w: &W, source: Obj, target: Obj, commandSource: Source) -> bool {
    let Some(player) = Object::getControllingPlayer(w, source).map(|player| &w[player]) else { return false };
    player.m_playerType == PlayerType::PLAYER_HUMAN
        && commandSource != Source::CMD_FROM_SCRIPT
        && Object_getShroudedStatus(w, target, player.m_playerIndex).0 >= ObjectShroudStatus::OBJECTSHROUD_FOGGED.0
}
fn isHidden(w: &W, it: Obj) -> bool {
    w[it].testStatus(S::OBJECT_STATUS_STEALTHED) && !w[it].testStatus(S::OBJECT_STATUS_DETECTED) && !w[it].testStatus(S::OBJECT_STATUS_DISGUISED)
}
/// How many are in there whom one can see
fn visiblyContained(w: &W, contain: Idx<OpenContain>) -> i32 {
    ContainModuleInterface::getContainCount(w, contain) as i32 - w[contain].m_stealthUnitsContained as i32
}
fn isReady(w: &W, obj: Obj, kind: T) -> bool {
    Object::hasSpecialPower(w, obj, kind)
        && Object::findSpecialPowerModuleInterface(w, obj, kind).is_some_and(|module| SpecialPowerModule::getPercentReady(w, module) >= 1.0)
}

impl ActionManager {
    pub fn canMakeObjectDefector(w: &W, obj: Obj, target: Obj, source: Source) -> bool {
        Object::getRelationship(w, obj, target) == Relationship::ENEMIES && !w[target].isEffectivelyDead() && !isObjectShroudedForAction(w, obj, target, source)
    }

    pub fn canCaptureBuilding(w: &W, obj: Obj, target: Obj, source: Source) -> bool {
        let (soldier, hero) = (T::SPECIAL_INFANTRY_CAPTURE_BUILDING, T::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING);
        if !Object::hasSpecialPower(w, obj, soldier) && !Object::hasSpecialPower(w, obj, hero) || Object::isKindOf(w, target, K::KINDOF_IMMUNE_TO_CAPTURE) {
            return false;
        }
        let module = Object::findSpecialPowerModuleInterface(w, obj, soldier).or_else(|| Object::findSpecialPowerModuleInterface(w, obj, hero));
        if module.is_none_or(|module| SpecialPowerModule::getPercentReady(w, module) < 1.0) {
            return false;
        }
        if w[target].isEffectivelyDead() || !Object::isKindOf(w, target, K::KINDOF_STRUCTURE) {
            return false;
        }
        if w[target].testStatus(S::OBJECT_STATUS_UNDER_CONSTRUCTION) || w[target].testStatus(S::OBJECT_STATUS_SOLD) {
            return false;
        }
        if isObjectShroudedForAction(w, obj, target, source) {
            return false;
        }
        if isTruce(w, obj, target) {
            return false;
        }
        // enemies' buildings, and those that are made for it of whoever is no ally
        let r = Object::getRelationship(w, obj, target);
        if !(r == Relationship::ENEMIES || Object::isKindOf(w, target, K::KINDOF_CAPTURABLE) && r != Relationship::ALLIES) || isHidden(w, target) {
            return false;
        }
        // Somebody sits in there: he has to go first.
        let isHeld = w[target].m_contain.is_some_and(|contain| ContainModuleInterface::isGarrisonable(w, contain) && visiblyContained(w, contain) > 0);
        !isHeld && !appearsToContainFriendlies(w, obj, target)
    }

    pub fn canDisableVehicleViaHacking(w: &W, obj: Obj, target: Obj, source: Source, checkSourceRequirements: bool) -> bool {
        if checkSourceRequirements && !isReady(w, obj, T::SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK) || w[target].isEffectivelyDead() {
            return false;
        }
        if Object::isKindOf(w, target, K::KINDOF_AIRCRAFT) || w[target].testStatus(S::OBJECT_STATUS_AIRBORNE_TARGET) {
            return false;
        }
        !isObjectShroudedForAction(w, obj, target, source)
            && Object::getRelationship(w, obj, target) == Relationship::ENEMIES
            && Object::isKindOf(w, target, K::KINDOF_VEHICLE)
            && !isHidden(w, target)
            && !appearsToContainFriendlies(w, obj, target)
    }

    pub fn canStealCashViaHacking(w: &W, obj: Obj, target: Obj, source: Source) -> bool {
        isReady(w, obj, T::SPECIAL_BLACKLOTUS_STEAL_CASH_HACK)
            && !w[target].isEffectivelyDead()
            && !w[target].testStatus(S::OBJECT_STATUS_UNDER_CONSTRUCTION)
            && !isObjectShroudedForAction(w, obj, target, source)
            && Object::getRelationship(w, obj, target) == Relationship::ENEMIES
            && Object::isKindOf(w, target, K::KINDOF_CASH_GENERATOR)
            && Object::isKindOf(w, target, K::KINDOF_CAPTURABLE)
            && !Object::isKindOf(w, target, K::KINDOF_REBUILD_HOLE)
            && !isHidden(w, target)
            && !appearsToContainFriendlies(w, obj, target)
    }

    pub fn canDisableBuildingViaHacking(w: &W, obj: Obj, target: Obj, source: Source) -> bool {
        let isKind = |kind| Object::isKindOf(w, target, kind);
        isReady(w, obj, T::SPECIAL_HACKER_DISABLE_BUILDING)
            && !w[target].isEffectivelyDead()
            && !isObjectShroudedForAction(w, obj, target, source)
            && Object::getRelationship(w, obj, target) == Relationship::ENEMIES
            && isKind(K::KINDOF_STRUCTURE)
            && !isKind(K::KINDOF_REBUILD_HOLE)
            && (isKind(K::KINDOF_CAPTURABLE) || isKind(K::KINDOF_FS_TECHNOLOGY) && !isKind(K::KINDOF_IMMUNE_TO_CAPTURE))
            && !w[target].testStatus(S::OBJECT_STATUS_UNDER_CONSTRUCTION)
            && !isHidden(w, target)
            && !appearsToContainFriendlies(w, obj, target)
    }

    pub fn canSnipeVehicle(w: &W, obj: Obj, target: Obj, source: Source) -> bool {
        !w[target].isEffectivelyDead()
            && !isObjectShroudedForAction(w, obj, target, source)
            && Object::getRelationship(w, obj, target) == Relationship::ENEMIES
            && Object::isKindOf(w, target, K::KINDOF_VEHICLE)
            && !Object::isKindOf(w, target, K::KINDOF_DRONE)
            && !w[target].testStatus(S::OBJECT_STATUS_AIRBORNE_TARGET)
            && !w[target].isDisabledByType(DisabledType::DISABLED_UNMANNED)
    }

    /// What he would like to touch stands in his modules for that: `class` is which of them.
    fn wouldEnter(w: &W, obj: Obj, target: Obj, source: Source, class: fn(u16) -> bool) -> bool {
        !w[target].isEffectivelyDead()
            && !isObjectShroudedForAction(w, obj, target, source)
            && w[obj].m_behaviors.iter().any(|module| class(module.class()) && CollideModuleInterface_wouldLikeToCollideWith(w, *module, target))
    }
    pub fn canConvertObjectToCarBomb(w: &W, obj: Obj, target: Obj, source: Source) -> bool {
        Self::wouldEnter(w, obj, target, source, |class| class == classes::CONVERT_TO_CAR_BOMB_CRATE_COLLIDE)
    }
    pub fn canHijackVehicle(w: &W, obj: Obj, target: Obj, source: Source) -> bool {
        Object::getRelationship(w, obj, target) == Relationship::ENEMIES
            && Object::isKindOf(w, target, K::KINDOF_VEHICLE)
            && !Object::isKindOf(w, target, K::KINDOF_AIRCRAFT)
            && !Object::isKindOf(w, target, K::KINDOF_DRONE)
            && Self::wouldEnter(w, obj, target, source, |class| class == classes::CONVERT_TO_HIJACKED_VEHICLE_CRATE_COLLIDE)
    }
    pub fn canSabotageBuilding(w: &W, obj: Obj, target: Obj, source: Source) -> bool {
        Object::getRelationship(w, obj, target) == Relationship::ENEMIES && Self::wouldEnter(w, obj, target, source, isSabotage)
    }

    /// He has this power, and it is ready: the last one only when `checkSourceRequirements`.
    fn mayUse(w: &W, obj: Obj, power: SpecialPowerTemplateRef, checkSourceRequirements: bool) -> Option<T> {
        let kind = power.is_some().then(|| rules(w).specialPower(power).m_type)?;
        let module = Object::getSpecialPowerModule(w, obj, power)?;
        let isReady = || Object::hasSpecialPower(w, obj, kind) && SpecialPowerModule::getPercentReady(w, module) >= 1.0;
        (!checkSourceRequirements || isReady()).then_some(kind)
    }

    #[rustfmt::skip]
    pub fn canDoSpecialPowerAtLocation(w: &W, obj: Obj, loc: &Coord3D, _source: Source, power: SpecialPowerTemplateRef, _objectInWay: Option<Obj>, _commandOptions: u32, checkSourceRequirements: bool) -> bool {
        let Some(kind) = Self::mayUse(w, obj, power, checkSourceRequirements) else { return false };
        // What falls into water is lost.
        if matches!(kind, T::SPECIAL_PARADROP_AMERICA | T::INFA_SPECIAL_PARADROP_AMERICA | T::SPECIAL_CRATE_DROP | T::SPECIAL_TANK_PARADROP)
            && TerrainLogic_isUnderwater(w, loc.x, loc.y).is_some()
        {
            return false;
        }
        match kind {
            // Nobody can aim at what he has never seen.
            T::SPECIAL_DAISY_CUTTER | T::AIRF_SPECIAL_DAISY_CUTTER | T::SPECIAL_PARADROP_AMERICA | T::SPECIAL_TANK_PARADROP | T::INFA_SPECIAL_PARADROP_AMERICA | T::SPECIAL_CARPET_BOMB
            | T::SPECIAL_CHINA_CARPET_BOMB | T::SPECIAL_LEAFLET_DROP | T::EARLY_SPECIAL_LEAFLET_DROP | T::EARLY_SPECIAL_CHINA_CARPET_BOMB | T::AIRF_SPECIAL_CARPET_BOMB | T::SUPR_SPECIAL_CRUISE_MISSILE
            | T::SPECIAL_CLUSTER_MINES | T::NUKE_SPECIAL_CLUSTER_MINES | T::SPECIAL_EMP_PULSE | T::SPECIAL_CRATE_DROP | T::SPECIAL_NAPALM_STRIKE | T::SPECIAL_BLACK_MARKET_NUKE | T::SPECIAL_ANTHRAX_BOMB
            | T::SPECIAL_TERROR_CELL | T::SPECIAL_AMBUSH | T::SPECIAL_NEUTRON_MISSILE | T::NUKE_SPECIAL_NEUTRON_MISSILE | T::SUPW_SPECIAL_NEUTRON_MISSILE | T::SPECIAL_SCUD_STORM
            | T::SPECIAL_A10_THUNDERBOLT_STRIKE | T::AIRF_SPECIAL_A10_THUNDERBOLT_STRIKE | T::SPECIAL_SPECTRE_GUNSHIP | T::AIRF_SPECIAL_SPECTRE_GUNSHIP | T::SPECIAL_REPAIR_VEHICLES
            | T::EARLY_SPECIAL_REPAIR_VEHICLES | T::SPECIAL_GPS_SCRAMBLER | T::SLTH_SPECIAL_GPS_SCRAMBLER | T::SPECIAL_ARTILLERY_BARRAGE | T::SPECIAL_FRENZY | T::EARLY_SPECIAL_FRENZY
            | T::SPECIAL_PARTICLE_UPLINK_CANNON | T::SUPW_SPECIAL_PARTICLE_UPLINK_CANNON | T::LAZR_SPECIAL_PARTICLE_UPLINK_CANNON | T::SPECIAL_CLEANUP_AREA | T::SPECIAL_SNEAK_ATTACK
            | T::SPECIAL_BATTLESHIP_BOMBARDMENT => !isShrouded(w, obj, loc),
            T::SPECIAL_SPY_SATELLITE | T::SPECIAL_RADAR_VAN_SCAN | T::SPECIAL_SPY_DRONE | T::SPECIAL_HELIX_NAPALM_BOMB => TerrainLogic_getExtent(w).isInRegionNoZ(loc),
            T::SPECIAL_LAUNCH_BAIKONUR_ROCKET => true,
            _ => false,
        }
    }

    pub fn canDoSpecialPowerAtObject(
        w: &W,
        obj: Obj,
        target: Obj,
        source: Source,
        power: SpecialPowerTemplateRef,
        _commandOptions: u32,
        checkSourceRequirements: bool,
    ) -> bool {
        let Some(kind) = Self::mayUse(w, obj, power, checkSourceRequirements).filter(|_| !w[target].isEffectivelyDead()) else { return false };
        if isObjectShroudedForAction(w, obj, target, source) {
            return false;
        }
        let r = Object::getRelationship(w, obj, target);
        let isKind = |kind| Object::isKindOf(w, target, kind);
        match kind {
            T::SPECIAL_BATTLESHIP_BOMBARDMENT => r != Relationship::ALLIES,
            T::SPECIAL_TANKHUNTER_TNT_ATTACK => isKind(K::KINDOF_STRUCTURE) || isKind(K::KINDOF_VEHICLE) && !isKind(K::KINDOF_AIRCRAFT),
            T::SPECIAL_BOOBY_TRAP => isKind(K::KINDOF_STRUCTURE) && r != Relationship::ENEMIES,
            T::SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES => isKind(K::KINDOF_VEHICLE) && r == Relationship::ENEMIES,
            T::SPECIAL_HACKER_DISABLE_BUILDING => {
                isKind(K::KINDOF_STRUCTURE) && r == Relationship::ENEMIES && isKind(K::KINDOF_CAPTURABLE) && !isKind(K::KINDOF_REBUILD_HOLE)
            }
            T::SPECIAL_INFANTRY_CAPTURE_BUILDING | T::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING => Self::canCaptureBuilding(w, obj, target, source),
            T::SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK => Self::canDisableVehicleViaHacking(w, obj, target, source, false),
            T::SPECIAL_BLACKLOTUS_STEAL_CASH_HACK => Self::canStealCashViaHacking(w, obj, target, source),
            T::SPECIAL_CASH_HACK => {
                isKind(K::KINDOF_STRUCTURE)
                    && r == Relationship::ENEMIES
                    && isKind(K::KINDOF_CAPTURABLE)
                    && !isKind(K::KINDOF_REBUILD_HOLE)
                    && !w[target].testStatus(S::OBJECT_STATUS_UNDER_CONSTRUCTION)
                    && isKind(K::KINDOF_CASH_GENERATOR)
            }
            T::SPECIAL_DISGUISE_AS_VEHICLE => {
                let cannot = [K::KINDOF_AIRCRAFT, K::KINDOF_BOAT, K::KINDOF_CLIFF_JUMPER];
                let isTrain = || w[target].m_behaviors.iter().any(|module| module.class() == classes::RAILROAD_BEHAVIOR);
                isKind(K::KINDOF_VEHICLE) && !cannot.into_iter().any(isKind) && !isTrain()
            }
            T::SPECIAL_DEFECTOR => !isKind(K::KINDOF_STRUCTURE) && Self::canMakeObjectDefector(w, obj, target, source),
            T::SPECIAL_REMOTE_CHARGES | T::SPECIAL_TIMED_CHARGES | T::SPECIAL_HELIX_NAPALM_BOMB => {
                if isKind(K::KINDOF_BRIDGE) || isKind(K::KINDOF_BRIDGE_TOWER) || !isKind(K::KINDOF_STRUCTURE) && !isKind(K::KINDOF_VEHICLE) {
                    return false;
                }
                let Some(update) = Object::findSpecialAbilityUpdate(w, obj, kind) else { return false };
                let hasOneThere = |update| SpecialAbilityUpdate::findSpecialObjectWithProducerID(w, update, target).is_some();
                if w[update].m_specialObjectEntries >= data::<SpecialAbilityUpdateModuleData>(w, update).m_maxSpecialObjects || hasOneThere(update) {
                    return false;
                }
                // Nor one of the other kind that he has
                let other = match kind {
                    T::SPECIAL_REMOTE_CHARGES => T::SPECIAL_TIMED_CHARGES,
                    T::SPECIAL_TIMED_CHARGES => T::SPECIAL_REMOTE_CHARGES,
                    _ => return true,
                };
                !Object::findSpecialAbilityUpdate(w, obj, other).is_some_and(hasOneThere)
            }
            _ => false,
        }
    }

    /// Without a target: those that need none
    pub fn canDoSpecialPower(w: &W, obj: Obj, power: SpecialPowerTemplateRef, _source: Source, _commandOptions: u32, checkSourceRequirements: bool) -> bool {
        matches!(
            Self::mayUse(w, obj, power, checkSourceRequirements),
            Some(
                T::SPECIAL_REMOTE_CHARGES
                    | T::SPECIAL_CIA_INTELLIGENCE
                    | T::SPECIAL_COMMUNICATIONS_DOWNLOAD
                    | T::SPECIAL_DETONATE_DIRTY_NUKE
                    | T::SPECIAL_CHANGE_BATTLE_PLANS
                    | T::SPECIAL_LAUNCH_BAIKONUR_ROCKET
            )
        )
    }

    pub fn canOverrideSpecialPowerDestination(w: &W, obj: Obj, loc: &Coord3D) -> bool {
        Object::findSpecialPowerWithOverridableDestinationActive(w, obj).is_some() && !isShrouded(w, obj, loc)
    }
}

fn isSabotage(class: u16) -> bool {
    use classes::*;
    [
        SABOTAGE_COMMAND_CENTER_CRATE_COLLIDE,
        SABOTAGE_FAKE_BUILDING_CRATE_COLLIDE,
        SABOTAGE_INTERNET_CENTER_CRATE_COLLIDE,
        SABOTAGE_MILITARY_FACTORY_CRATE_COLLIDE,
        SABOTAGE_POWER_PLANT_CRATE_COLLIDE,
        SABOTAGE_SUPERWEAPON_CRATE_COLLIDE,
        SABOTAGE_SUPPLY_CENTER_CRATE_COLLIDE,
        SABOTAGE_SUPPLY_DROPZONE_CRATE_COLLIDE,
    ]
    .contains(&class)
}
fn isShrouded(w: &W, obj: Obj, loc: &Coord3D) -> bool {
    Object::getPlayerIndex(w, obj).is_none_or(|player| PartitionManager_getShroudStatusForPlayer(w, player, loc) == CellShroudStatus::CELLSHROUD_SHROUDED)
}
