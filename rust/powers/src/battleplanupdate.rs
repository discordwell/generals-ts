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

//! Translated to Rust and changed: BattlePlanUpdate.cpp and BattlePlanUpdate.h: a building in which one of three plans hangs, and all units of its player fight by it.

use crate::*;
use ai::*;
use damage::*;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct BattlePlanUpdate : SpecialPowerUpdateModule, version 1 {
        /// The current battle plan displayed by the building (includes packing & unpacking)
        m_currentPlan: BattlePlanStatus = BattlePlanStatus::PLANSTATUS_NONE, save;
        /// The user desired battle plan
        m_desiredPlan: BattlePlanStatus = BattlePlanStatus::PLANSTATUS_NONE, save;
        /// The current battle plan that is affecting troops!
        m_planAffectingArmy: BattlePlanStatus = BattlePlanStatus::PLANSTATUS_NONE, save;
        m_status: TransitionStatus = TransitionStatus::TRANSITIONSTATUS_IDLE, save;
        m_nextReadyFrame: u32, save;
        m_invalidSettings: bool, save;
        m_centeringTurret: bool, save;
        m_bonuses: BattlePlanBonuses, save;
        /// vision object - hang on to this so we can delete it on destruction
        m_visionObjectID: ObjectID = ObjectID::INVALID_ID, save;
        m_specialPowerModule: Option<Idx<SpecialPowerModule>>, state;
    }
}
class!(BattlePlanUpdate = classes::BATTLE_PLAN_UPDATE, shared, is SpecialPowerUpdateModule UpdateModule BehaviorModule);

type This = Mine<BattlePlanUpdate>;
use BattlePlanStatus as Plan;
use ModelConditionFlagType as M;
use TransitionStatus as S;

/// What a plan has of its own: how long it takes to hang it, the sounds, the words, and the three conditions of the building: it unpacks, hangs, packs.
struct Looks<'a> {
    time: u32,
    unpack: &'a AsciiString,
    idle: Option<&'a AsciiString>,
    pack: &'a AsciiString,
    message: &'a AsciiString,
    announcement: &'a AsciiString,
    doors: [ModelConditionFlagType; 3],
}
fn looksOf(data: &BattlePlanUpdateModuleData, plan: BattlePlanStatus) -> Option<Looks<'_>> {
    Some(match plan {
        Plan::PLANSTATUS_BOMBARDMENT => Looks {
            time: data.m_bombardmentPlanAnimationFrames,
            unpack: &data.m_bombardmentUnpackName,
            idle: None,
            pack: &data.m_bombardmentPackName,
            message: &data.m_bombardmentMessageLabel,
            announcement: &data.m_bombardmentAnnouncementName,
            doors: [M::MODELCONDITION_DOOR_1_OPENING, M::MODELCONDITION_DOOR_1_WAITING_TO_CLOSE, M::MODELCONDITION_DOOR_1_CLOSING],
        },
        Plan::PLANSTATUS_HOLDTHELINE => Looks {
            time: data.m_holdTheLinePlanAnimationFrames,
            unpack: &data.m_holdTheLineUnpackName,
            idle: None,
            pack: &data.m_holdTheLinePackName,
            message: &data.m_holdTheLineMessageLabel,
            announcement: &data.m_holdTheLineAnnouncementName,
            doors: [M::MODELCONDITION_DOOR_2_OPENING, M::MODELCONDITION_DOOR_2_WAITING_TO_CLOSE, M::MODELCONDITION_DOOR_2_CLOSING],
        },
        Plan::PLANSTATUS_SEARCHANDDESTROY => Looks {
            time: data.m_searchAndDestroyPlanAnimationFrames,
            unpack: &data.m_searchAndDestroyUnpackName,
            idle: Some(&data.m_searchAndDestroyIdleName),
            pack: &data.m_searchAndDestroyPackName,
            message: &data.m_searchAndDestroyMessageLabel,
            announcement: &data.m_searchAndDestroyAnnouncementName,
            doors: [M::MODELCONDITION_DOOR_3_OPENING, M::MODELCONDITION_DOOR_3_WAITING_TO_CLOSE, M::MODELCONDITION_DOOR_3_CLOSING],
        },
        _ => return None,
    })
}

impl<'a> Looks<'a> {
    /// Which of its doors shows this state, and what is heard meanwhile
    fn doorIn(&self, status: TransitionStatus) -> Option<(usize, &'a AsciiString)> {
        match status {
            S::TRANSITIONSTATUS_UNPACKING => Some((0, self.unpack)),
            S::TRANSITIONSTATUS_ACTIVE => Some((1, self.idle.unwrap_or(self.unpack))),
            S::TRANSITIONSTATUS_PACKING => Some((2, self.pack)),
            _ => None,
        }
    }
}

impl BattlePlanUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<BattlePlanUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_bonuses = noBonuses(data)
        }),
        update: Some(|w, this| {
            Self::update(w, this.cast());
            UPDATE_SLEEP_NONE
        }),
        onObjectCreated: Some(|w, this| {
            let (me, this) = (w.me(), w.mine(own::<Self>(this)));
            w[this].m_invalidSettings = data::<BattlePlanUpdateModuleData>(w, this.idx()).m_specialPowerTemplate.is_none();
            if w[this].m_invalidSettings {
                return;
            }
            Object_setWeaponSetFlag(w, me.idx(), WeaponSetType::WEAPONSET_VETERAN, true);
            if w[me].m_ai.is_some() && w[me].m_weaponSet.m_weapons[WeaponSlotType::PRIMARY_WEAPON.0 as usize].is_some() {
                // lock it just till the weapon is empty or the attack is "done"
                w[me].m_weaponSet.setWeaponLock(WeaponSlotType::PRIMARY_WEAPON, WeaponLockType::LOCKED_TEMPORARILY);
            }
            withTurret(w, |w, ai, turret| AIUpdateInterface::setTurretEnabled(w, ai, turret, false));
        }),
        onDelete: Some(|w, this| {
            let this = own::<Self>(this);
            // delete our vision object, if it exists
            if let Some(vision) = w.findObjectByID(w[this].m_visionObjectID) {
                TheGameLogic_destroyObject(w, vision)
            }
            // If we get destroyed, then make sure we remove our bonus!
            let (plan, mut bonuses) = (w[this].m_planAffectingArmy, w[this].m_bonuses.clone());
            if let Some(player) = Object::getControllingPlayer(w, w.me().idx()) {
                changeBattlePlan(w, player, plan, -1, &mut bonuses)
            }
        }),
        // Not in the C++. A closed fault: whoever loses the building keeps its plan for ever, and who has it and loses it again is one plan short from then on.
        onCapture: Some(|w, this, old, new| {
            let this = own::<Self>(this);
            if w.isOptimized() {
                let (plan, bonuses) = (w[this].m_planAffectingArmy, w[this].m_bonuses.clone());
                let [old, new] = [old, new].map(|player| w.the::<PlayerList>().getNthPlayer(player));
                changeBattlePlan(w, old, plan, -1, &mut bonuses.clone());
                changeBattlePlan(w, new, plan, 1, &mut bonuses.clone())
            }
        }),
        specialPowerUpdate: Some(&SpecialPowerUpdateInterface {
            initiateIntentToDoSpecialPower: |w, this, power, _, commandOptions| {
                let this = this.cast::<Self>();
                // Check to make sure our modules are connected.
                if !isSamePower(w, data::<BattlePlanUpdateModuleData>(w, this).m_specialPowerTemplate, power) {
                    return false;
                }
                // Set the desired status based on the command button option!
                let plans = [
                    (CommandOption::OPTION_ONE, Plan::PLANSTATUS_BOMBARDMENT),
                    (CommandOption::OPTION_TWO, Plan::PLANSTATUS_HOLDTHELINE),
                    (CommandOption::OPTION_THREE, Plan::PLANSTATUS_SEARCHANDDESTROY),
                ];
                let plan = plans.iter().find(|(option, _)| commandOptions & option.0 as u32 != 0);
                if let Some((_, plan)) = plan {
                    w[this].m_desiredPlan = *plan;
                    if let Some(me) = w.owner(this) {
                        academyOf(w, me, |it| it.m_choseAStrategyForCenter = true)
                    }
                }
                plan.is_some()
            },
            isActive: |w, this| w[this.cast::<Self>()].m_status != S::TRANSITIONSTATUS_IDLE,
            getCommandOption: |w, this| match w[this.cast::<Self>()].m_desiredPlan {
                Plan::PLANSTATUS_BOMBARDMENT => CommandOption::OPTION_ONE.0 as u32,
                Plan::PLANSTATUS_HOLDTHELINE => CommandOption::OPTION_TWO.0 as u32,
                Plan::PLANSTATUS_SEARCHANDDESTROY => CommandOption::OPTION_THREE.0 as u32,
                _ => 0,
            },
            ..SpecialPowerUpdateModule::SPECIAL_POWER_UPDATE
        }),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: This) {
        let it = &w[this];
        if it.m_invalidSettings || it.m_nextReadyFrame > w.getFrame() {
            return;
        }
        match it.m_status {
            // There's only two cases where we are in an idle status -- upon initialization when no plan has yet been selected. The other case is after we've finished packing the previous plan up and are waiting to unpack the new
            // state.
            S::TRANSITIONSTATUS_IDLE => {
                if it.m_desiredPlan != Plan::PLANSTATUS_NONE {
                    w[this].m_currentPlan = w[this].m_desiredPlan;
                    Self::setStatus(w, this, S::TRANSITIONSTATUS_UNPACKING)
                }
            }
            // If we're unpacking, we are forcing the user to wait until the plan is unpacked before allowing him to select a new plan. The plan doesn't become active until we're finished unpacking.
            S::TRANSITIONSTATUS_UNPACKING => {
                Self::setStatus(w, this, S::TRANSITIONSTATUS_ACTIVE);
                if w[this].m_currentPlan == Plan::PLANSTATUS_BOMBARDMENT {
                    withTurret(w, |w, ai, turret| AIUpdateInterface::setTurretEnabled(w, ai, turret, true));
                }
            }
            // If we're active and the user has selected a different plan, then we need to pack up.
            S::TRANSITIONSTATUS_ACTIVE if it.m_currentPlan != it.m_desiredPlan => {
                if it.m_currentPlan != Plan::PLANSTATUS_BOMBARDMENT {
                    return Self::setStatus(w, this, S::TRANSITIONSTATUS_PACKING);
                }
                // Special case situation -- in bombardment status, we need to center the turret prior to packing up, so handle it here.
                let Some(ai) = w[w.me()].m_ai.map(|ai| w.mine(ai)) else { return };
                if withTurret(w, |w, ai, turret| AIUpdateInterface::isTurretInNaturalPosition(w, ai, turret)) == Some(true) {
                    // It's centered, so pack
                    Self::setStatus(w, this, S::TRANSITIONSTATUS_PACKING);
                    w[this].m_centeringTurret = false;
                    withTurret(w, |w, ai, turret| AIUpdateInterface::setTurretEnabled(w, ai, turret, false));
                } else if !w[this].m_centeringTurret {
                    // It's not centered, and not trying to center, so order it to center.
                    AIUpdateInterface::aiIdle(w, ai, CommandSourceType::CMD_FROM_AI);
                    withTurret(w, AIUpdateInterface::recenterTurret);
                    w[this].m_centeringTurret = true
                }
            }
            // If we finished packing, then go idle until we can switch to our new plan.
            S::TRANSITIONSTATUS_PACKING => Self::setStatus(w, this, S::TRANSITIONSTATUS_IDLE),
            _ => {}
        }
    }

    /// Only in the first game: what shows this building to all. Later ShroudRevealToAllRange of the template does it.
    fn createVisionObject(w: &mut Now, this: Idx<Self>) {
        let name = &data::<BattlePlanUpdateModuleData>(w, this).m_visionObjectName;
        let found = rules(w).TheNameKeyGenerator.findKey(name).map(|key| rules(w).TheThingFactory.find(key)).filter(|it| it.is_some());
        let (Some(me), Some(template), ObjectID::INVALID_ID) = (w.owner::<_, Object>(this), found, w[this].m_visionObjectID) else { return };
        let team = w[w.the::<PlayerList>().getNthPlayer(0)].m_defaultTeam;
        let vision = TheThingFactory_newObject(w, template, team);
        let (pos, range) = (*w[me].getPosition(), w[me].m_geometryInfo.m_boundingSphereRadius);
        w[this].m_visionObjectID = w.getID(vision);
        setPosition(&mut w.be(vision), &pos);
        w[vision].m_shroudClearingRange = range;
        Object_handlePartitionCellMaintenance(w, vision)
    }
    fn setStatus(w: &mut W, this: This, newStatus: TransitionStatus) {
        let data = data::<BattlePlanUpdateModuleData>(w, this.idx());
        let (oldStatus, now) = (w[this].m_status, w.getFrame());
        let looks = looksOf(data, w[this].m_currentPlan);
        // Turn off old defining states and sounds
        if let Some(looks) = &looks {
            if let Some((door, name)) = looks.doorIn(oldStatus) {
                condition(w, looks.doors[door], false);
                soundLoop(w, name, false)
            }
        }
        // Handle entering new status
        match (newStatus, &looks) {
            (S::TRANSITIONSTATUS_IDLE, _) => {
                w[this].m_currentPlan = Plan::PLANSTATUS_NONE;
                w[this].m_nextReadyFrame = now.wrapping_add(data.m_transitionIdleFrames)
            }
            (S::TRANSITIONSTATUS_UNPACKING, Some(looks)) => {
                let (me, pos) = (w.me().idx(), *w[w.me()].getPosition());
                // play a radar blip showing the battle plan change
                let who = w.getID(me);
                show(w, Audience::All, Seen::Radar { event: RadarEventType::RADAR_EVENT_BATTLE_PLAN.0, who, pos });
                if RTS::GENERALS() {
                    let this = this.idx();
                    w.then(rank::MAKE, me, move |w| Self::createVisionObject(w, this))
                }
                Self::hang(w, this, looks, 0, looks.unpack);
                // display a message to *all* users
                show(w, Audience::All, Seen::Message { label: looks.message.clone() });
                soundAt(w, looks.announcement, &pos)
            }
            (S::TRANSITIONSTATUS_ACTIVE, Some(looks)) => {
                Self::tellArmy(w, this, w[this].m_currentPlan);
                condition(w, looks.doors[1], true);
                if let Some(idle) = looks.idle {
                    soundLoop(w, idle, true)
                }
            }
            (S::TRANSITIONSTATUS_PACKING, Some(looks)) => {
                Self::tellArmy(w, this, Plan::PLANSTATUS_NONE);
                Self::hang(w, this, looks, 2, looks.pack)
            }
            _ => {}
        }
        w[this].m_status = newStatus
    }
    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(
            w,
            |it: &Self| it.m_status != S::TRANSITIONSTATUS_IDLE,
            |w, this| {
                let looks = looksOf(data::<BattlePlanUpdateModuleData>(w, this.idx()), w[this].m_currentPlan);
                // A plan without a sound of its own is quiet once it stands.
                let isQuiet = w[this].m_status == S::TRANSITIONSTATUS_ACTIVE && looks.as_ref().is_some_and(|looks| looks.idle.is_none());
                if let Some((_, name)) = looks.filter(|_| !isQuiet).and_then(|looks| looks.doorIn(w[this].m_status)) {
                    soundLoop(w, name, true)
                }
            },
        )
    }
    /// The building begins to unpack or to pack.
    fn hang(w: &mut W, this: This, looks: &Looks, door: usize, name: &AsciiString) {
        condition(w, looks.doors[door], true);
        animationTakes(w, looks.time, true);
        w[this].m_nextReadyFrame = w.getFrame().wrapping_add(looks.time);
        soundLoop(w, name, true)
    }

    fn tellArmy(w: &mut W, this: This, plan: BattlePlanStatus) {
        let (me, this) = (w.me().idx(), this.idx());
        w.then(rank::ORDER, me, move |w| Self::setBattlePlan(&mut w.be(me), this, plan))
    }
    fn setBattlePlan(w: &mut Now, this: Idx<Self>, plan: BattlePlanStatus) {
        let (data, me) = (data::<BattlePlanUpdateModuleData>(w, this), w.me().idx());
        let Some(player) = Object::getControllingPlayer(w, me) else { return };
        // Remove the previous plan! And what the building itself has of it
        let (old, mut bonuses) = (w[this].m_planAffectingArmy, w[this].m_bonuses.clone());
        changeBattlePlan(w, player, old, -1, &mut bonuses);
        Self::changeBuilding(w, me, data, old, false);
        // Add new bonuses!
        bonuses = noBonuses(data);
        match plan {
            Plan::PLANSTATUS_BOMBARDMENT => bonuses.m_bombardment = 1,
            Plan::PLANSTATUS_HOLDTHELINE => (bonuses.m_armorScalar, bonuses.m_holdTheLine) = (data.m_holdTheLineArmorDamageScalar, 1),
            Plan::PLANSTATUS_SEARCHANDDESTROY => (bonuses.m_sightRangeScalar, bonuses.m_searchAndDestroy) = (data.m_searchAndDestroySightRangeScalar, 1),
            _ => {
                // Paralyze troops!
                let until = w.getFrame().wrapping_add(data.m_battlePlanParalyzeFrames);
                let troops: Vec<Obj> = Player::objects(w, player).filter(|it| isMember(w, *it, &bonuses)).collect();
                troops.into_iter().for_each(|it| Object_setDisabledUntil(w, it, DisabledType::DISABLED_PARALYZED, until))
            }
        }
        Self::changeBuilding(w, me, data, plan, true);
        changeBattlePlan(w, player, plan, 1, &mut bonuses);
        (w[this].m_bonuses, w[this].m_planAffectingArmy) = (bonuses, plan)
    }
    fn changeBuilding(w: &mut Now, me: Obj, data: &BattlePlanUpdateModuleData, plan: BattlePlanStatus, isOn: bool) {
        let scaled = |value: Real, scalar: Real| if isOn { value * scalar } else { value / scalar };
        if plan == Plan::PLANSTATUS_HOLDTHELINE && data.m_strategyCenterHoldTheLineMaxHealthScalar != 1.0 {
            if let Some(body) = Object::getActiveBody(w, me) {
                let health = scaled(w[body].m_maxHealth, data.m_strategyCenterHoldTheLineMaxHealthScalar);
                ActiveBody::setMaxHealth(w, me, body, health, data.m_strategyCenterHoldTheLineMaxHealthChangeType)
            }
        } else if plan == Plan::PLANSTATUS_SEARCHANDDESTROY {
            let scalar = data.m_strategyCenterSearchAndDestroySightRangeScalar;
            if scalar != 1.0 {
                w[me].m_visionRange = scaled(w[me].m_visionRange, scalar);
                let range = scaled(w[me].m_shroudClearingRange, scalar);
                setShroudClearingRange(w, me, range)
            }
            if data.m_strategyCenterSearchAndDestroyDetectsStealth {
                StealthDetectorUpdate_setSDEnabled(w, me, isOn)
            }
        }
    }
}

/// With the turret that has its weapon
fn withTurret<R>(w: &mut W, does: impl FnOnce(&mut W, Mine<AIUpdateInterface>, WhichTurretType) -> R) -> Option<R> {
    let ai = w.mine(w[w.me()].m_ai?);
    let turret = AIUpdateInterface::getWhichTurretForCurWeapon(w, ai.idx())?;
    Some(does(w, ai, turret))
}

// ---- what a plan does to an army: of Player.cpp

fn noBonuses(data: &BattlePlanUpdateModuleData) -> BattlePlanBonuses {
    BattlePlanBonuses {
        m_armorScalar: 1.0,
        m_sightRangeScalar: 1.0,
        m_validKindOf: data.m_validMemberKindOf,
        m_invalidKindOf: data.m_invalidMemberKindOf,
        ..Default::default()
    }
}
fn isMember(w: &W, it: Obj, bonuses: &BattlePlanBonuses) -> bool {
    Object::isAnyKindOf(w, it, bonuses.m_validKindOf) && !Object::isAnyKindOf(w, it, bonuses.m_invalidKindOf)
}
/// Player::changeBattlePlan: one building more or less with this plan. Only the first and the last one make a difference.
pub fn changeBattlePlan(w: &mut Now, player: Idx<Player>, plan: BattlePlanStatus, delta: i32, bonuses: &mut BattlePlanBonuses) {
    let it = &mut w[player];
    let count = match plan {
        Plan::PLANSTATUS_BOMBARDMENT => &mut it.m_bombardBattlePlans,
        Plan::PLANSTATUS_HOLDTHELINE => &mut it.m_holdTheLineBattlePlans,
        Plan::PLANSTATUS_SEARCHANDDESTROY => &mut it.m_searchAndDestroyBattlePlans,
        _ => return,
    };
    *count += delta;
    if *count != (delta > 0) as i32 {
        return;
    }
    if delta < 0 {
        // First, inverse the bonuses
        let isIn = |it: i32| if it > 0 { -1 } else { it };
        *bonuses = BattlePlanBonuses {
            m_bombardment: isIn(bonuses.m_bombardment),
            m_holdTheLine: isIn(bonuses.m_holdTheLine),
            m_searchAndDestroy: isIn(bonuses.m_searchAndDestroy),
            ..inverse(bonuses)
        }
    }
    // Just apply the differences by multiplying the scalars together (kindofs won't change). These bonuses are used for new objects that are created or objects that are transferred to our team.
    let all = match &w[player].m_battlePlanBonuses {
        None => bonuses.clone(),
        Some(all) => BattlePlanBonuses {
            m_armorScalar: all.m_armorScalar * bonuses.m_armorScalar,
            m_sightRangeScalar: all.m_sightRangeScalar * bonuses.m_sightRangeScalar,
            m_bombardment: (all.m_bombardment + bonuses.m_bombardment).max(0),
            m_holdTheLine: (all.m_holdTheLine + bonuses.m_holdTheLine).max(0),
            m_searchAndDestroy: (all.m_searchAndDestroy + bonuses.m_searchAndDestroy).max(0),
            ..all.clone()
        },
    };
    // A closed fault: the bonus of a second plan takes those of the others away, since each says of every plan whether it is in force.
    let change = if w.isOptimized() {
        BattlePlanBonuses { m_armorScalar: bonuses.m_armorScalar, m_sightRangeScalar: bonuses.m_sightRangeScalar, ..all.clone() }
    } else {
        bonuses.clone()
    };
    w[player].m_battlePlanBonuses = Some(all);
    let army: Vec<Obj> = Player::objects(w, player).collect();
    army.into_iter().for_each(|it| applyBonuses(w, it, &change))
}
fn inverse(bonuses: &BattlePlanBonuses) -> BattlePlanBonuses {
    let of = |scalar: Real| 1.0 / if scalar > 0.01 { scalar } else { 0.01 };
    BattlePlanBonuses { m_armorScalar: of(bonuses.m_armorScalar), m_sightRangeScalar: of(bonuses.m_sightRangeScalar), ..bonuses.clone() }
}
/// Player::applyBattlePlanBonusesForObject and removeBattlePlanBonusesForObject: a new object, or one that comes from somebody else or goes to him
pub fn joinBattlePlans(w: &mut Now, player: Idx<Player>, object: Obj, isIn: bool) {
    let Some(all) = w[player].m_battlePlanBonuses.clone() else { return };
    let bonuses = if isIn { all } else { BattlePlanBonuses { m_bombardment: -1, m_holdTheLine: -1, m_searchAndDestroy: -1, ..inverse(&all) } };
    applyBonuses(w, object, &bonuses)
}
/// localApplyBattlePlanBonusesToObject
fn applyBonuses(w: &mut Now, object: Obj, bonuses: &BattlePlanBonuses) {
    // First check if the obj is a projectile -- if so split the object so that the producer is validated, not the projectile.
    let isProjectile = Object::isKindOf(w, object, KindOfType::KINDOF_PROJECTILE);
    let whose = if isProjectile { w.findObjectByID(w[object].m_producerID) } else { Some(object) };
    if !whose.is_some_and(|whose| isMember(w, whose, bonuses)) {
        return;
    }
    // Really important to not apply certain bonuses like health augmentation to projectiles!
    if !isProjectile {
        if let Some(body) = w[object].m_body.filter(|_| bonuses.m_armorScalar != 1.0) {
            w[body].m_damageScalar *= bonuses.m_armorScalar
        }
        if bonuses.m_sightRangeScalar != 1.0 {
            w[object].m_visionRange *= bonuses.m_sightRangeScalar;
            let range = w[object].m_shroudClearingRange * bonuses.m_sightRangeScalar;
            setShroudClearingRange(w, object, range)
        }
    }
    use WeaponBonusConditionType as B;
    Object_setWeaponBonusCondition(w, object, B::WEAPONBONUSCONDITION_BATTLEPLAN_BOMBARDMENT, bonuses.m_bombardment > 0);
    Object_setWeaponBonusCondition(w, object, B::WEAPONBONUSCONDITION_BATTLEPLAN_HOLDTHELINE, bonuses.m_holdTheLine > 0);
    Object_setWeaponBonusCondition(w, object, B::WEAPONBONUSCONDITION_BATTLEPLAN_SEARCHANDDESTROY, bonuses.m_searchAndDestroy > 0)
}
