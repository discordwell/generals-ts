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

//! Translated to Rust and changed: CommandButtonHuntUpdate.cpp and CommandButtonHuntUpdate.h: a unit that looks by itself for somebody on whom it can use a button of its own: capture, hack, hijack, sabotage.

use crate::*;
use ai::*;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use math::wwmath::WWMath;
use object::*;
use text::AsciiString;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct CommandButtonHuntUpdate : UpdateModule, state {
        m_commandButtonName: AsciiString, state;
        m_commandButton: CommandButtonRef, state;
    }
}
impl Snapshot for CommandButtonHuntUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        // Which button of its command set that is, is looked up when it is asked for.
        self.m_commandButtonName.xfer(xfer)
    }
}
class!(CommandButtonHuntUpdate = classes::COMMAND_BUTTON_HUNT_UPDATE, private, is UpdateModule BehaviorModule);

impl CommandButtonHuntUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|w, this| Self::update(w, this.cast())),
        ..ModuleClass::of::<Self>()
    };

    /// The button of this name that it has in its set, from now on
    pub fn setCommandButton(w: &mut Now, this: Idx<Self>, buttonName: &AsciiString) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        w[this].m_commandButtonName = buttonName.clone();
        w[this].m_commandButton = CommandButtonRef::NONE;
        let mut w = w.be(me);
        let this = w.mine(this);
        if let Some(ai) = w[me].m_ai.filter(|_| myButton(&w, buttonName).is_some()) {
            // Stop whatever we're doing.
            let ai = w.mine(ai);
            AIUpdateInterface::aiIdle(&mut w, ai, CommandSourceType::CMD_FROM_AI);
            Self::update(&mut w, this);
            setWakeFrame(&mut w, this, UPDATE_SLEEP_NONE)
        }
    }

    /// It sleeps, as when a player gives an order.
    pub fn stop(w: &mut Now, this: Idx<Self>) {
        (w[this].m_commandButton, w[this].m_commandButtonName) = (CommandButtonRef::NONE, AsciiString::default())
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        use GUICommandType as C;
        let me = w.me();
        if w[this].m_commandButton.is_none() {
            w[this].m_commandButton = myButton(w, &w[this].m_commandButtonName)
        }
        let (Some(ai), true) = (w[me].m_ai.map(|ai| w.mine(ai)), w[this].m_commandButton.is_some()) else { return UPDATE_SLEEP_FOREVER };
        if w[ai].m_lastCommandSource != CommandSourceType::CMD_FROM_AI {
            // If a script or the player (in this case should only be script, but either way) we quit hunting.
            (w[this].m_commandButton, w[this].m_commandButtonName) = (CommandButtonRef::NONE, AsciiString::default());
            return UPDATE_SLEEP_FOREVER;
        }
        let button = rules(w).commandButton(w[this].m_commandButton);
        let data = data::<CommandButtonHuntUpdateModuleData>(w, this.idx());
        let isIdle = AIInterface::isIdle(w, ai.idx());
        match button.m_command {
            C::GUI_COMMAND_SWITCH_WEAPON | C::GUI_COMMAND_FIRE_WEAPON => {
                if isIdle {
                    AIInterface::aiDoCommand(w, ai, &AICommandParms::new(AICommandType::AICMD_HUNT, CommandSourceType::CMD_FROM_AI))
                }
                // lock it just till the weapon is empty or the attack is "done"
                if w[me].m_weaponSet.m_weapons[button.m_weaponSlot.0 as usize].is_some() {
                    w[me].m_weaponSet.setWeaponLock(button.m_weaponSlot, WeaponLockType::LOCKED_TEMPORARILY);
                }
                return UPDATE_SLEEP_NONE;
            }
            C::GUI_COMMAND_SPECIAL_POWER if isIdle && button.m_specialPower.is_some() => {
                let kind = rules(w).specialPower(button.m_specialPower).m_type;
                let Some(ability) = Object::findSpecialAbilityUpdate(w, me.idx(), kind) else { return UPDATE_SLEEP_FOREVER };
                // Periodic scanning (expensive)
                if !w[ability].m_active
                    && let Some(victim) = Self::scanClosestTarget(w, button, data.m_scanRange, kind)
                {
                    let (me, power) = (me.idx(), button.m_specialPower);
                    let options = button.m_options | CommandOption::COMMAND_FIRED_BY_SCRIPT.0 as u32;
                    w.then(rank::ORDER, me, move |w| Object::usePower(w, me, power, Use::At(victim), options, false))
                }
            }
            C::GUICOMMANDMODE_HIJACK_VEHICLE | C::GUICOMMANDMODE_CONVERT_TO_CARBOMB | C::GUICOMMANDMODE_SABOTAGE_BUILDING if RTS::GENERALS() => {
                return UPDATE_SLEEP_FOREVER;
            }
            C::GUICOMMANDMODE_HIJACK_VEHICLE | C::GUICOMMANDMODE_CONVERT_TO_CARBOMB | C::GUICOMMANDMODE_SABOTAGE_BUILDING if isIdle => {
                let whom = if button.m_command == C::GUICOMMANDMODE_CONVERT_TO_CARBOMB { Relationship::NEUTRAL } else { Relationship::ENEMIES };
                let me = me.idx();
                let may = |it: Obj| {
                    let source = CommandSourceType::CMD_FROM_AI;
                    match button.m_command {
                        C::GUICOMMANDMODE_HIJACK_VEHICLE => ActionManager::canHijackVehicle(w, me, it, source),
                        C::GUICOMMANDMODE_SABOTAGE_BUILDING => ActionManager::canSabotageBuilding(w, me, it, source),
                        _ => ActionManager::canConvertObjectToCarBomb(w, me, it, source),
                    }
                };
                let whose = if whom == Relationship::ENEMIES { w.the::<PlayerList>().enemiesOf(Object::getPlayerIndex(w, me).unwrap_or(0)) } else { ANYBODY };
                let isWanted = |it: Obj| Object::getRelationship(w, me, it) == whom && isInSight(w, it) && may(it);
                let (around, range) = (Around::Pos(*w[me].getPosition()), data.m_scanRange);
                if let Some(victim) =
                    getWorthiestObject(w, whose, around, range, DistanceCalculationType::FROM_CENTER_2D, |_, _| Some((1, 1)), |_| (1, 1), isWanted)
                {
                    let order = AICommandParms::new(AICommandType::AICMD_ENTER, CommandSourceType::CMD_FROM_AI);
                    AIInterface::aiDoCommand(w, ai, &AICommandParms { m_obj: Some(victim), ..order })
                }
            }
            C::GUI_COMMAND_SPECIAL_POWER | C::GUICOMMANDMODE_HIJACK_VEHICLE | C::GUICOMMANDMODE_CONVERT_TO_CARBOMB | C::GUICOMMANDMODE_SABOTAGE_BUILDING => {}
            _ => return UPDATE_SLEEP_FOREVER,
        }
        data.m_scanFrames
    }

    /// The nearest one, or whom scripts have said that it likes most.
    fn scanClosestTarget(w: &W, button: &CommandButton, scanRange: Real, kind: SpecialPowerType) -> Option<Obj> {
        let me = w.me().idx();
        if !ActionManager::isReadyFor(w, me, button.m_specialPower) {
            return None;
        }
        let isCapture = kind == SpecialPowerType::SPECIAL_INFANTRY_CAPTURE_BUILDING;
        // Don't target things near explosives... It's just not a good idea. Zero Hour asks this only where it captures, so never.
        let isPlaceExplosive = RTS::GENERALS() && matches!(kind, SpecialPowerType::SPECIAL_TIMED_CHARGES | SpecialPowerType::SPECIAL_TANKHUNTER_TNT_ATTACK);
        let isMined = |it: Obj| {
            let (range, mine) = (rules(w).specialPower(button.m_specialPower).m_viewObjectRange, Object::getPlayerIndex(w, me));
            let isOurs = |other: Obj| Object::isKindOf(w, other, KindOfType::KINDOF_MINE) && Object::getPlayerIndex(w, other) == mine;
            getClosestObject(w, Around::Thing(it), range, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D, isOurs).is_some()
        };
        let may = |it: Obj| {
            let r = Object::getRelationship(w, me, it);
            // It's ok (in fact necessary for oil derricks) to capture special buildings. It's not polite to capture allies buildings.
            let isWanted = if isCapture {
                r != Relationship::ALLIES && Object::getPlayerIndex(w, me) != Object::getPlayerIndex(w, it)
            } else {
                r == Relationship::ENEMIES
            };
            // The hack disables the vehicle, so we don't want to do it again.
            let isDone = kind == SpecialPowerType::SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK && w[it].isDisabled();
            isWanted
                && !isDone
                && !(isPlaceExplosive && isMined(it))
                && (RTS::GENERALS() || isInSight(w, it))
                && ActionManager::canDoSpecialPowerAtObject(w, me, it, CommandSourceType::CMD_FROM_AI, button.m_specialPower, 0, true)
        };
        let info = w[me].m_ai.map(|ai| w[ai].m_attackInfo).filter(|info| info.is_some());
        let far = rules(w).TheAIData.m_attackPriorityDistanceModifier;
        let worthOf = |curPriority: i32, dist: Real| (curPriority.wrapping_sub((dist / far) as i32).max(1), curPriority);
        // Its own size and that of the other one lie between the distance of their centres, by which they come, and the one that counts.
        let worth = |other: Obj, _| {
            if isCapture && !Object::isKindOf(w, other, KindOfType::KINDOF_STRUCTURE) {
                return None;
            }
            let dist = WWMath::Sqrt(getDistanceSquared(w, me, other, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D));
            let curPriority = match info {
                Some(info) => AttackPriorityInfo_getPriority(w, info, other),
                None => (scanRange - dist) as i32,
            };
            // don't attack 0 priority targets.
            (curPriority != 0).then(|| worthOf(curPriority, dist))
        };
        let most = |distSqr: Real| {
            let dist = WWMath::Sqrt(distSqr) - LARGEST;
            let dist = if dist > 0.0 { dist } else { 0.0 };
            worthOf(info.map_or((scanRange - dist) as i32, |info| AttackPriorityInfo_getHighest(w, info)), dist)
        };
        let whose = if isCapture { ANYBODY } else { w.the::<PlayerList>().enemiesOf(Object::getPlayerIndex(w, me)?) };
        getWorthiestObject(w, whose, Around::Pos(*w[me].getPosition()), scanRange, DistanceCalculationType::FROM_CENTER_2D, worth, most, may)
    }
}
/// No two things are together so large.
const LARGEST: Real = 1000.0;

/// He lives, on the map as he who looks, and nobody has to find him first.
fn isInSight(w: &W, it: Obj) -> bool {
    !w[it].isEffectivelyDead() && w[it].isOffMap() == w[w.me()].isOffMap() && !isStealthedAndUndetected(w, w.me().idx(), it)
}
/// The button of this name in the set of whose turn it is
fn myButton(w: &W, name: &AsciiString) -> CommandButtonRef {
    let (me, rules) = (w.me(), rules(w));
    let own = w[me].m_more.map(|more| &w[w.mine(more)].m_commandSetStringOverride).filter(|set| !set.is_empty());
    let set = own.unwrap_or(&Object::getTemplate(w, me.idx()).m_commandSetString);
    let set = rules.TheNameKeyGenerator.findKey(set).map_or(CommandSetRef::NONE, |key| rules.TheControlBar.m_commandSets.find(key));
    if name.is_empty() || set.is_none() {
        return CommandButtonRef::NONE;
    }
    let buttons = rules.commandSet(set).m_command;
    buttons.into_iter().find(|it| it.is_some() && rules.commandButton(*it).m_name == *name).unwrap_or(CommandButtonRef::NONE)
}
