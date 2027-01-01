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

//! Translated to Rust and changed: what scripts do with the buttons of a unit: of ControlBar.cpp `isReady` and `isValidToUseOn`, of Object.cpp `doCommandButton` and its kin. A script names a button of the control bar, and whoever has
//! it does what a player would order him to do with it.

use crate::actions::{command, order};
use economy::*;
use enums::*;
use math::basetype::{Coord3D, RTS};
use object::*;
use players::*;
use world::{Idx, Now, W};

/// COMMAND_OPTION_NEED_OBJECT_TARGET
pub(crate) const NEED_OBJECT_TARGET: u32 =
    (CommandOption::NEED_TARGET_ENEMY_OBJECT.0 | CommandOption::NEED_TARGET_NEUTRAL_OBJECT.0 | CommandOption::NEED_TARGET_ALLY_OBJECT.0) as u32;
const NEED_TARGET_POS: u32 = CommandOption::NEED_TARGET_POS.0 as u32;
const FIRED_BY_SCRIPT: u32 = CommandOption::COMMAND_FIRED_BY_SCRIPT.0 as u32;

/// The last override
pub(crate) fn findCommandButton<'a>(w: &W<'a>, name: &[u8]) -> Option<&'a CommandButton> {
    let rules = rules(w);
    let at = rules.TheControlBar.m_commandButtons.find(rules.TheNameKeyGenerator.findKey(name)?);
    at.is_some().then(|| rules.commandButton(at))
}
/// The one of this name that he has in his set
pub(crate) fn hisButton<'a>(w: &Now<'a>, obj: Obj, name: &[u8]) -> Option<&'a CommandButton> {
    buttonsOf(w, obj).find(|button| !name.is_empty() && *button.m_name == *name)
}
/// AIGroup::getSpecialPowerSourceObject and getCommandButtonSourceObject: the first one who can do it
pub(crate) fn sourceOf(w: &Now, group: &[Obj], button: &CommandButton) -> Option<Obj> {
    group.iter().copied().find(|obj| {
        if button.m_specialPower.is_some() {
            return getSpecialPowerModule(w, *obj, button.m_specialPower).is_some();
        }
        buttonsOf(w, *obj).any(|it| it.m_command == button.m_command)
    })
}

// ---- Special powers, as far as buttons and conditions ask ----

pub(crate) fn findSpecialPowerTemplate(w: &W, name: &[u8]) -> Option<SpecialPowerTemplateRef> {
    let rules = rules(w);
    let store = &rules.TheSpecialPowerStore;
    let at = store.find(rules.TheNameKeyGenerator.findKey(name)?);
    at.is_some().then(|| store.getFinalOverride(at))
}
/// Object::getSpecialPowerModule
pub(crate) fn getSpecialPowerModule(w: &W, obj: Obj, power: SpecialPowerTemplateRef) -> Option<Idx<SpecialPowerModule>> {
    let store = &rules(w).TheSpecialPowerStore;
    let mut all = w[obj].m_behaviors.iter().filter_map(|module| w.down::<BehaviorModule, SpecialPowerModule>(*module)).filter(|_| power.is_some());
    all.find(|module| {
        let its = data::<SpecialPowerModuleData>(w, *module).m_specialPowerTemplate;
        its.is_some() && store.getFinalOverride(its) == store.getFinalOverride(power)
    })
}
/// SpecialPowerStore::canUseSpecialPower: he has it, and his player the science for it.
pub(crate) fn canUseSpecialPower(w: &W, obj: Obj, power: SpecialPowerTemplateRef) -> bool {
    let needed = rules(w).specialPower(power).m_requiredScience;
    getSpecialPowerModule(w, obj, power).is_some()
        && (needed == ScienceType::SCIENCE_INVALID || Object::getControllingPlayer(w, obj).is_some_and(|player| w[player].hasScience(needed)))
}

// ---- Can he? ----

/// None: he has nothing to do with what this button does.
pub(crate) fn isReadyFor(w: &mut Now, button: &CommandButton, obj: Obj) -> Option<bool> {
    if button.m_specialPower.is_some() {
        if !w[obj].m_specialPowerBits.test(rules(w).specialPower(button.m_specialPower).m_type) {
            return None;
        }
    } else if button.m_upgradeTemplate.is_none() {
        return None;
    }
    let isReady = getSpecialPowerModule(w, obj, button.m_specialPower).is_some_and(|module| SpecialPowerModule::getPercentReady(w, module) == 1.0);
    let upgrade = button.m_upgradeTemplate;
    Some(isReady || upgrade.is_some() && Object::affectedByUpgrade(w, obj, upgrade) && !Object::hasUpgrade(w, obj, upgrade))
}
fn isValidObjectTarget(w: &W, button: &CommandButton, obj: Obj, target: Obj) -> bool {
    button.isValidRelationshipTarget(Object::getRelationship(w, obj, target))
}
/// Whether he could use it on this one, or where this one stands
pub(crate) fn isValidToUseOn(w: &mut Now, button: &CommandButton, obj: Obj, target: Option<Obj>) -> bool {
    let upgrade = button.m_upgradeTemplate;
    if upgrade.is_some() {
        let Some(production) = ProductionUpdate::of(w, obj) else { return false };
        let isBusy = w[production].m_productionQueue.iter().any(|it| it.m_upgradeToResearch.is_some());
        return !isBusy && Object::affectedByUpgrade(w, obj, upgrade) && !Object::hasUpgrade(w, obj, upgrade);
    }
    let (needsObject, needsPos) = (button.m_options & NEED_OBJECT_TARGET != 0, button.m_options & NEED_TARGET_POS != 0);
    if (needsObject || needsPos) && target.is_none() {
        return false;
    }
    let pos = target.map(|target| *w[target].getPosition());
    let (target, pos) = (target.filter(|_| needsObject), pos.as_ref().filter(|_| !needsObject && needsPos));
    ActionManager_canDoSpecialPower(w, obj, button.m_specialPower, target, pos, CommandSourceType::CMD_FROM_SCRIPT, button.m_options)
}

// ---- He does it ----

fn lockWeapon(w: &mut Now, obj: Obj, button: &CommandButton, how: WeaponLockType) {
    AIGroup_setWeaponLockForGroup(w, &[obj], button.m_weaponSlot, how);
}
fn attackPosition(w: &mut Now, obj: Obj, button: &CommandButton, pos: &Coord3D) {
    lockWeapon(w, obj, button, WeaponLockType::LOCKED_TEMPORARILY);
    order(w, obj, AICommandParms { m_pos: *pos, m_intValue: button.m_maxShotsToFire, ..command(AICommandType::AICMD_ATTACK_POSITION) })
}
/// Object::doCommandButton
pub(crate) fn doCommandButton(w: &mut Now, obj: Obj, button: &CommandButton) {
    use GUICommandType as T;
    if w[obj].isDisabled() {
        return;
    }
    match button.m_command {
        T::GUI_COMMAND_SPECIAL_POWER if button.m_specialPower.is_some() => {
            Object_doSpecialPower(w, obj, button.m_specialPower, button.m_options | FIRED_BY_SCRIPT, true)
        }
        T::GUI_COMMAND_STOP => order(w, obj, command(AICommandType::AICMD_IDLE)),
        // GUI_COMMAND_SWITCH_WEAPON switches until un-switched, or switched to something else.
        T::GUI_COMMAND_SWITCH_WEAPON => lockWeapon(w, obj, button, WeaponLockType::LOCKED_PERMANENTLY),
        // The first game only makes this weapon ready.
        T::GUI_COMMAND_FIRE_WEAPON if RTS::GENERALS() => {
            if w[obj].m_ai.is_some() {
                lockWeapon(w, obj, button, WeaponLockType::LOCKED_TEMPORARILY)
            }
        }
        T::GUI_COMMAND_FIRE_WEAPON if w[obj].m_ai.is_some() && button.m_options & (NEED_OBJECT_TARGET | NEED_TARGET_POS) == 0 => {
            let pos = *w[obj].getPosition();
            attackPosition(w, obj, button, &pos)
        }
        T::GUI_COMMAND_OBJECT_UPGRADE | T::GUI_COMMAND_PLAYER_UPGRADE if button.m_upgradeTemplate.is_some() => {
            let upgrade = button.m_upgradeTemplate;
            let isObjects = rules(w).TheUpgradeCenter[upgrade].m_type == UpgradeType::UPGRADE_TYPE_OBJECT;
            if isObjects && (Object::hasUpgrade(w, obj, upgrade) || !Object::affectedByUpgrade(w, obj, upgrade)) {
                return;
            }
            if let Some(production) = ProductionUpdate::of(w, obj) {
                ProductionUpdate::queueUpgrade(w, production, upgrade);
            }
        }
        T::GUI_COMMAND_UNIT_BUILD | T::GUI_COMMAND_DOZER_CONSTRUCT if button.m_thingTemplate.is_some() => {
            if let Some(production) = ProductionUpdate::of(w, obj) {
                let id = ProductionUpdate::requestUniqueUnitID(w, production);
                ProductionUpdate::queueCreateUnit(w, production, button.m_thingTemplate, id);
            }
        }
        T::GUI_COMMAND_HACK_INTERNET => order(w, obj, command(AICommandType::AICMD_HACK_INTERNET)),
        T::GUI_COMMAND_SELL if !RTS::GENERALS() => BuildAssistant::sellObject(w, obj),
        _ => {}
    }
}
pub(crate) fn doCommandButtonAtObject(w: &mut Now, obj: Obj, button: &CommandButton, target: Obj) {
    use GUICommandType as T;
    if w[obj].isDisabled() {
        return;
    }
    let at = |cmd| AICommandParms { m_obj: Some(target), ..command(cmd) };
    match button.m_command {
        T::GUI_COMMAND_COMBATDROP => {
            let pos = *w[target].getPosition();
            order(w, obj, AICommandParms { m_pos: pos, ..at(AICommandType::AICMD_COMBATDROP) })
        }
        T::GUI_COMMAND_SPECIAL_POWER if button.m_specialPower.is_some() => {
            Object_doSpecialPowerAtObject(w, obj, button.m_specialPower, target, button.m_options | FIRED_BY_SCRIPT, true)
        }
        T::GUI_COMMAND_STOP => order(w, obj, command(AICommandType::AICMD_IDLE)),
        T::GUI_COMMAND_FIRE_WEAPON | T::GUICOMMANDMODE_CONVERT_TO_CARBOMB if RTS::GENERALS() => {}
        T::GUI_COMMAND_FIRE_WEAPON if w[obj].m_ai.is_some() && button.m_options & NEED_OBJECT_TARGET != 0 && isValidObjectTarget(w, button, obj, target) => {
            if button.m_options & CommandOption::ATTACK_OBJECTS_POSITION.0 as u32 != 0 {
                //Actually, you know what.... we want to attack the object's location instead.
                let pos = *w[target].getPosition();
                attackPosition(w, obj, button, &pos)
            } else {
                lockWeapon(w, obj, button, WeaponLockType::LOCKED_TEMPORARILY);
                order(w, obj, AICommandParms { m_intValue: button.m_maxShotsToFire, ..at(AICommandType::AICMD_ATTACK_OBJECT) })
            }
        }
        T::GUICOMMANDMODE_HIJACK_VEHICLE | T::GUICOMMANDMODE_CONVERT_TO_CARBOMB | T::GUICOMMANDMODE_SABOTAGE_BUILDING => {
            order(w, obj, at(AICommandType::AICMD_ENTER))
        }
        _ => {}
    }
}
pub(crate) fn doCommandButtonAtPosition(w: &mut Now, obj: Obj, button: &CommandButton, pos: &Coord3D) {
    use GUICommandType as T;
    if w[obj].isDisabled() {
        return;
    }
    match button.m_command {
        T::GUI_COMMAND_SPECIAL_POWER if button.m_specialPower.is_some() => {
            Object_doSpecialPowerAtLocation(w, obj, button.m_specialPower, pos, INVALID_ANGLE, button.m_options | FIRED_BY_SCRIPT, true)
        }
        T::GUI_COMMAND_ATTACK_MOVE => {
            order(w, obj, AICommandParms { m_pos: *pos, m_intValue: button.m_maxShotsToFire, ..command(AICommandType::AICMD_ATTACKMOVE_TO_POSITION) })
        }
        T::GUI_COMMAND_STOP => order(w, obj, command(AICommandType::AICMD_IDLE)),
        T::GUI_COMMAND_DOZER_CONSTRUCT => BuildAssistant_buildObjectNow(w, obj, button.m_thingTemplate, pos, 0.0),
        T::GUI_COMMAND_FIRE_WEAPON if !RTS::GENERALS() && w[obj].m_ai.is_some() && button.m_options & NEED_TARGET_POS != 0 => {
            attackPosition(w, obj, button, pos)
        }
        _ => {}
    }
}
pub(crate) fn doCommandButtonUsingWaypoints(w: &mut Now, obj: Obj, button: &CommandButton, way: WaypointID) {
    //Our button doesn't support waypoints.
    let can = button.m_options & CommandOption::CAN_USE_WAYPOINTS.0 as u32 != 0 && button.m_command == GUICommandType::GUI_COMMAND_SPECIAL_POWER;
    if can && !w[obj].isDisabled() && button.m_specialPower.is_some() {
        Object_doSpecialPowerUsingWaypoints(w, obj, button.m_specialPower, way, button.m_options | FIRED_BY_SCRIPT, true)
    }
}
/// Whoever has this button looks for somebody by himself on whom he can use it.
pub(crate) fn huntWithCommandButton(w: &mut Now, obj: Obj, button: &CommandButton) {
    let hunts = Object::findModule::<powers::CommandButtonHuntUpdate>(w, obj);
    if let Some(hunt) = hunts.filter(|_| !getCommandSetString(w, obj).is_empty() && hisButton(w, obj, &button.m_name).is_some()) {
        w[hunt].m_commandButtonName = button.m_name.clone();
        // Stop whatever we're doing.
        order(w, obj, AICommandParms::new(AICommandType::AICMD_IDLE, CommandSourceType::CMD_FROM_AI));
        let mut him = w.be(obj);
        let hunt = him.mine(hunt);
        setWakeFrame(&mut him, hunt, UPDATE_SLEEP_NONE)
    }
}
