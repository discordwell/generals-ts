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

//! Translated to Rust and changed: ActiveBody.cpp: health, damage and what follows when it is gone. Here everything is a deed: it is done to somebody, with the whole world. The bodies that differ in one thing (HighlanderBody and so on) stand in files of their
//! own, and `Object::attemptDamage` knows which of them somebody has.

use crate::*;
use bitflags::ModelConditionFlags;
use enums::*;
use math::basetype::{REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, RTS};
use members::members;
use object::*;

const YELLOW_DAMAGE_PERCENT: Real = 0.25;

/// Instead of checking against a single damage type, gather the question here so we can have more than one
pub fn IsSubdualDamage(kind: DamageType) -> bool {
    !RTS::GENERALS()
        && matches!(
            kind,
            DamageType::DAMAGE_SUBDUAL_MISSILE
                | DamageType::DAMAGE_SUBDUAL_VEHICLE
                | DamageType::DAMAGE_SUBDUAL_BUILDING
                | DamageType::DAMAGE_SUBDUAL_UNRESISTABLE
        )
}
/// Does this type of damage go to internalChangeHealth?
pub fn IsHealthDamagingDamage(kind: DamageType) -> bool {
    !matches!(
        kind,
        DamageType::DAMAGE_STATUS
            | DamageType::DAMAGE_SUBDUAL_MISSILE
            | DamageType::DAMAGE_SUBDUAL_VEHICLE
            | DamageType::DAMAGE_SUBDUAL_BUILDING
            | DamageType::DAMAGE_SUBDUAL_UNRESISTABLE
            | DamageType::DAMAGE_KILLPILOT
            | DamageType::DAMAGE_KILL_GARRISONED
    )
}

fn calcDamageState(w: &W, health: Real, maxHealth: Real) -> BodyDamageType {
    let ratio = health / maxHealth;
    if ratio > rules(w).TheGlobalData.m_unitDamagedThresh {
        BodyDamageType::BODY_PRISTINE
    } else if ratio > rules(w).TheGlobalData.m_unitReallyDamagedThresh {
        BodyDamageType::BODY_DAMAGED
    } else if ratio > 0.0 {
        BodyDamageType::BODY_REALLYDAMAGED
    } else {
        BodyDamageType::BODY_RUBBLE
    }
}

/// evaluateVisualCondition: what the model shows of it. The smoke and the fire on it are the picture's, which sees the state.
fn evaluateVisualCondition(conditions: &mut ModelConditionFlags, state: BodyDamageType) {
    conditions.set(ModelConditionFlagType::MODELCONDITION_DAMAGED, state == BodyDamageType::BODY_DAMAGED);
    conditions.set(ModelConditionFlagType::MODELCONDITION_REALLY_DAMAGED, state == BodyDamageType::BODY_REALLYDAMAGED);
    conditions.set(ModelConditionFlagType::MODELCONDITION_RUBBLE, state == BodyDamageType::BODY_RUBBLE)
}

/// ObjectPrivateStatusBits
const OFF_MAP: u8 = 8;
#[members]
impl ActiveBody {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            if let Some(this) = w.down(this) {
                ActiveBody::constructor(w, this)
            }
        }),
        // The conditions of its armor stand in the file, and the armor for them follows.
        loadPostProcess: Some(|w, this| {
            if let (Some(me), Some(this)) = (w.owner::<_, Object>(this), w.down(this)) {
                ActiveBody::validateArmorAndDamageFX(w, me, this)
            }
        }),
        ..ModuleClass::of::<ActiveBody>()
    };

    fn constructor(w: &mut Now, this: Idx<ActiveBody>) {
        let data = data::<ActiveBodyModuleData>(w, this);
        let body = &mut w[this];
        body.m_currentHealth = data.m_initialHealth;
        body.m_prevHealth = data.m_initialHealth;
        body.m_maxHealth = data.m_maxHealth;
        body.m_initialHealth = data.m_initialHealth;
        let Some(me) = w.owner::<_, Object>(this) else { return };
        // force an initially-valid armor setup
        Self::validateArmorAndDamageFX(w, me, this);
        // start us in the right state
        Self::setCorrectDamageState(w, me, this)
    }

    /// A building that has just been finished shows now what it has suffered until then.
    pub fn evaluateVisualCondition(w: &mut Now, obj: Obj, this: Idx<ActiveBody>) {
        let state = w[this].m_curDamageState;
        evaluateVisualCondition(&mut w[obj].m_modelCondition, state)
    }
    fn setCorrectDamageState(w: &mut Now, obj: Obj, this: Idx<ActiveBody>) {
        let state = calcDamageState(w, w[this].m_currentHealth, w[this].m_maxHealth);
        w[this].m_curDamageState = state;
        if state == BodyDamageType::BODY_REALLYDAMAGED {
            Stories::mark(w, obj, told::HURT)
        }
        if state == BodyDamageType::BODY_RUBBLE && Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE) {
            // It is only as high as its rubble now, and the path finder has to know, as rubble pathfinds differently.
            becomeRubble(w, obj);
            // here we make sure nobody collides with us, ever again... This allows projectiles shot from infantry that are inside rubble to get out of said rubble safely
            w[obj].setStatus(ObjectStatusTypes::OBJECT_STATUS_NO_COLLISIONS, true)
        }
    }
    pub fn setDamageState(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, newState: BodyDamageType) {
        let ratio = match newState {
            BodyDamageType::BODY_DAMAGED => rules(w).TheGlobalData.m_unitDamagedThresh,
            BodyDamageType::BODY_REALLYDAMAGED => rules(w).TheGlobalData.m_unitReallyDamagedThresh,
            BodyDamageType::BODY_RUBBLE => 0.0,
            _ => 1.0,
        };
        let desiredHealth = w[this].m_maxHealth * ratio - 1.0; // -1 because < not <= in calcState
        let desiredHealth = if desiredHealth > 0.0 { desiredHealth } else { 0.0 };
        let delta = desiredHealth - w[this].m_currentHealth;
        Self::internalChangeHealth(w, obj, this, delta);
        Self::setCorrectDamageState(w, obj, this)
    }

    /// The armor for the conditions that hold. The original looks whenever it needs it, here it is done when they change.
    fn validateArmorAndDamageFX(w: &mut Now, obj: Obj, this: Idx<ActiveBody>) {
        let template = Object::getTemplate(w, obj);
        let set = template.findArmorTemplateSet(w[this].m_curArmorSetFlags);
        if let Some(at) = set
            && set != w[this].m_curArmorSet
        {
            let set = &template.m_armorTemplateSets[at as usize];
            let body = &mut w[this];
            (body.m_curArmor, body.m_curDamageFX, body.m_curArmorSet) = (set.m_template, set.m_fx, Some(at))
        }
    }
    pub fn setArmorSetFlag(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, ast: ArmorSetType, set: bool) {
        w[this].m_curArmorSetFlags.set(ast, set);
        Self::validateArmorAndDamageFX(w, obj, this)
    }
    fn adjustDamage(w: &W, this: Idx<ActiveBody>, kind: DamageType, amount: Real) -> Real {
        let armor = w[this].m_curArmor;
        if armor.is_some() { rules(w).TheArmorStore[armor].adjustDamage(kind, amount) } else { amount }
    }

    /// Any body with subdue listings can be subdued.
    pub fn canBeSubdued(w: &W, this: Idx<ActiveBody>) -> bool {
        data::<ActiveBodyModuleData>(w, this).m_subdualDamageCap > 0.0
    }
    pub fn estimateDamage(w: &W, obj: Obj, this: Idx<ActiveBody>, damageInfo: &DamageInfoInput) -> Real {
        let kind = damageInfo.m_damageType;
        // Subdual damage can't affect you if you can't be subdued
        if IsSubdualDamage(kind) && !Self::canBeSubdued(w, this) {
            return 0.0;
        }
        if kind == DamageType::DAMAGE_KILL_GARRISONED {
            return if w[obj].m_contain.is_some_and(|contain| canBeCleared(w, contain)) { 1.0 } else { 0.0 };
        }
        // If we're a pathfinder shooting a stinger site under construction... don't. Special case code.
        if !RTS::GENERALS()
            && kind == DamageType::DAMAGE_SNIPER
            && Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE)
            && w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
        {
            return 0.0;
        }
        Self::adjustDamage(w, this, kind, damageInfo.m_amount)
    }

    /// Simple changing of the health value, it does *NOT* track any transition states for the event of "damage" or the event of "death". No game logic should go in here.
    pub fn internalChangeHealth(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, delta: Real) {
        // ImmortalBody: Don't let anything changes us to below one hit point
        let least = 1.0 - w[this].m_currentHealth;
        let delta = if this.class() == classes::IMMORTAL_BODY && !(delta > least) { least } else { delta };

        let body = &mut w[this];
        // save the current health as the previous health
        body.m_prevHealth = body.m_currentHealth;
        body.m_currentHealth += delta;
        // high end cap
        if body.m_currentHealth > body.m_maxHealth {
            body.m_currentHealth = body.m_maxHealth
        }
        // low end cap for health, don't go below this
        if body.m_currentHealth < 0.0 {
            body.m_currentHealth = 0.0
        }
        // recalc the damage state
        let (oldState, isDead) = (body.m_curDamageState, body.m_currentHealth <= 0.0);
        Self::setCorrectDamageState(w, obj, this);
        // show a visual change in the model for the damage state, we do not show visual changes for damage states when things are under construction because we just don't have all the art states for that during buildup animation
        let state = w[this].m_curDamageState;
        if state != oldState && !w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            evaluateVisualCondition(&mut w[obj].m_modelCondition, state)
        }
        // mark the bit according to our health. (if our AI is dead but our health improves, it will still re-flag this bit in the AIDeadState every frame.)
        let hasRisen = !isDead && w[obj].isEffectivelyDead();
        Object::setEffectivelyDead(w, obj, isDead);
        // That one dozes when he lies still.
        if let Some(ai) = w[obj].m_ai.filter(|_| hasRisen) {
            let mut him = w.be(obj);
            let ai = him.mine(ai);
            him.rouse(ai)
        }
    }

    /// A closed fault: the heat of a microwave tank cooks soldiers. Of a building with men it hurt the walls a little, and all the men through them.
    pub fn isHeatOnWalls(w: &W, obj: Obj, hit: &DamageInfoInput) -> bool {
        w.isOptimized() && hit.m_damageType == DamageType::DAMAGE_MICROWAVE && Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE)
    }
    pub fn attemptDamage(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, damageInfo: &mut DamageInfo) {
        if w[this].m_indestructible {
            return;
        }
        // initialize these, just in case we bail out early
        damageInfo.out.m_actualDamageDealt = 0.0;
        damageInfo.out.m_actualDamageClipped = 0.0;

        // we cannot damage again objects that are already dead
        if w[obj].isEffectivelyDead() || Self::isHeatOnWalls(w, obj, &damageInfo.in_) {
            return;
        }
        let damager = w.findObjectByID(damageInfo.in_.m_sourceID);
        // Store the template so later if the attacking object dies, we use script conditions to look at the damager's template inside evaluateTeamAttackedByType or evaluateNameAttackedByType.
        if let Some(damager) = damager {
            damageInfo.in_.m_sourceTemplate = w[damager].m_template
        }

        let kind = damageInfo.in_.m_damageType;
        // Whether health is what it takes, and whether armor bonuses count
        let mut alreadyHandled = false;
        let mut amount = Self::adjustDamage(w, this, kind, damageInfo.in_.m_amount);

        match kind {
            DamageType::DAMAGE_HEALING => {
                // Healing and Damage are separate, so this shouldn't happen
                if !damageInfo.in_.m_kill {
                    Self::attemptHealing(w, obj, this, damageInfo)
                }
                return;
            }
            // This type of damage doesn't actually damage the unit, but it does kill it's pilot, in the case of a vehicle.
            DamageType::DAMAGE_KILLPILOT => {
                if Object::isKindOf(w, obj, KindOfType::KINDOF_VEHICLE) {
                    Object_killPilot(w, obj, damager);
                    // We don't care which team sniped the vehicle...
                    academyOfNobody(w, |it| it.m_vehiclesSniped += 1)
                }
                alreadyHandled = true
            }
            DamageType::DAMAGE_KILL_GARRISONED => {
                // This code is very misleading (but in a good way). One would think this is an excellent place to add the hook to kill garrisoned troops. And that is a correct assumption.
                // Unfortunately, the vast majority of garrison slayings are performed in DumbProjectileBehavior::projectileHandleCollision().
                let killsToMake = REAL_TO_INT_FLOOR(damageInfo.in_.m_amount);
                if let Some(contain) = w[obj].m_contain.filter(|it| canBeCleared(w, *it)) {
                    // garrisonable buildings subvert the normal process here. Who dies may leave the list at once, so it is gone over as it was.
                    let mut numKilled = 0;
                    for thingToKill in ContainModuleInterface::getContainedItemsList(w, contain) {
                        if numKilled < killsToMake && !w[thingToKill].isEffectivelyDead() {
                            if let Some(damager) = damager {
                                Object::scoreTheKill(w, damager, thingToKill)
                            }
                            Object::kill(w, thingToKill);
                            academyOf(w, thingToKill, |it| it.m_clearedGarrisonedBuildings += 1);
                            numKilled += 1
                        }
                    }
                }
                alreadyHandled = true
            }
            // Damage amount is msec time we set the status given in damageStatusType
            DamageType::DAMAGE_STATUS => {
                let realFramesToStatusFor = REAL_TO_INT_CEIL(ConvertDurationFromMsecsToFrames(amount));
                StatusDamageHelper::doStatusDamage(w, obj, damageInfo.in_.m_damageStatusType, frames(w, realFramesToStatusFor));
                alreadyHandled = true
            }
            _ => {}
        }
        if IsSubdualDamage(kind) {
            if !Self::canBeSubdued(w, this) {
                return;
            }
            // Three closed faults. Whose health changes while he is disabled, as by a second life, stays disabled for ever, since numbers are compared that belong to different healths; a projectile has no such state.
            // Who has more health by his rank than the cap is never disabled: it grows with his health now. And what heals faster than it is disabled goes below 0, and is safe until it has come up again.
            let (isMended, d) = (w.isOptimized(), data::<ActiveBodyModuleData>(w, this));
            let wasSubdued = if isMended && !Object::isKindOf(w, obj, KindOfType::KINDOF_PROJECTILE) {
                w[obj].isDisabledByType(DisabledType::DISABLED_SUBDUED)
            } else {
                w[this].isSubdued()
            };
            let (mut cap, most) = (d.m_subdualDamageCap, w[this].m_maxHealth);
            if isMended && cap > d.m_maxHealth && cap <= most {
                cap = cap * most / d.m_maxHealth
            }
            let sum = w[this].m_currentSubdualDamage + amount;
            let sum = if sum < cap { sum } else { cap };
            w[this].m_currentSubdualDamage = if isMended && sum < 0.0 { 0.0 } else { sum };
            let nowSubdued = w[this].isSubdued();
            alreadyHandled = true;
            if wasSubdued != nowSubdued {
                Self::onSubdualChange(w, obj, nowSubdued)
            }
            SubdualDamageHelper::notifySubdualDamage(w, obj, amount)
        }

        // Apply the damage scalar (extra bonuses -- like strategy center defensive battle plan)
        // And remember not to adjust unresistable damage, just like the armor code can't.
        if !alreadyHandled && kind != DamageType::DAMAGE_UNRESISTABLE {
            amount *= w[this].m_damageScalar
        }

        // sanity check the damage value -- can't apply negative damage
        if amount > 0.0 || damageInfo.in_.m_kill {
            let oldState = w[this].m_curDamageState;

            // If the object is going to die, make sure we damage all remaining health.
            if damageInfo.in_.m_kill {
                amount = w[this].m_currentHealth
            }
            if !alreadyHandled {
                // do the damage simplistic damage subtraction
                Self::internalChangeHealth(w, obj, this, -amount)
            }

            // record the actual damage done from this, and when it happened
            damageInfo.out.m_actualDamageDealt = amount;
            damageInfo.out.m_actualDamageClipped = w[this].m_prevHealth - w[this].m_currentHealth;

            // then copy the whole DamageInfo struct for easy lookup
            // m_lastDamageTimestamp is initialized to FFFFFFFFFF, so doing a < compare is problematic.
            let (now, last) = (w.getFrame(), w[this].m_lastDamageTimestamp);
            let isBetter = now.wrapping_sub(last) > frames(w, 1) || {
                // Multiple damages applied in one/next frame. We prefer the one that tells who the attacker is.
                let srcObj1 = w.findObjectByID(w[this].m_lastDamageInfo.in_.m_sourceID);
                match (srcObj1, damager) {
                    (_, None) => false,
                    (None, Some(_)) => true,
                    (Some(_), Some(two)) => {
                        Object::isKindOf(w, two, KindOfType::KINDOF_VEHICLE)
                            || Object::isKindOf(w, two, KindOfType::KINDOF_INFANTRY)
                            || Object::isFactionStructure(w, two)
                    }
                }
            };
            if isBetter {
                let body = &mut w[this];
                (body.m_lastDamageInfo, body.m_lastDamageCleared, body.m_lastDamageTimestamp) = (*damageInfo, false, now)
            }

            // Notify the player that they have been attacked by this player
            if let Some(source) = w.findObjectByID(w[this].m_lastDamageInfo.in_.m_sourceID)
                && let (Some(his), Some(mine)) = (Object::getPlayerIndex(w, source), Object::getPlayerIndex(w, obj))
            {
                Player_setAttackedBy(w, mine, his)
            }

            // if our health has gone down then do run the damage module callback
            if w[this].m_currentHealth < w[this].m_prevHealth {
                Object::eachModule(w, obj, |w, module, class| {
                    if let Some(onDamage) = class.onDamage {
                        onDamage(w, module, damageInfo)
                    }
                })
            }
            let newState = w[this].m_curDamageState;
            if newState != oldState {
                Self::changeDamageState(w, obj, damageInfo, oldState, newState);
                match newState {
                    BodyDamageType::BODY_DAMAGED => templateSound(w, obj, ThingTemplateAudioType::TTAUDIO_soundOnDamaged),
                    BodyDamageType::BODY_REALLYDAMAGED => templateSound(w, obj, ThingTemplateAudioType::TTAUDIO_soundOnReallyDamaged),
                    _ => {}
                }
            }

            // Should we play our fear sound?
            let body = &w[this];
            let (before, after) = (body.m_prevHealth / body.m_maxHealth, body.m_currentHealth / body.m_maxHealth);
            if before > YELLOW_DAMAGE_PERCENT && after < YELLOW_DAMAGE_PERCENT && body.m_currentHealth > 0.0 {
                // 25% chance to play
                if w.int(0, 99) < 25 {
                    templateSound(w, obj, ThingTemplateAudioType::TTAUDIO_voiceFear)
                }
            }

            // check to see if we died
            if w[this].m_currentHealth <= 0.0 && w[this].m_prevHealth > 0.0 {
                // Give our killer credit for killing us, if there is one.
                if let Some(damager) = damager {
                    Object::scoreTheKill(w, damager, obj);
                    if damageInfo.in_.m_damageType == DamageType::DAMAGE_CRUSH && isParkedCar(w, obj) {
                        Stories::mark(w, damager, told::CRUSHED)
                    }
                }
                Object::onDie(w, obj, damageInfo)
            }
        }
        Self::doDamageFX(w, obj, this, damageInfo);

        // Damaged repulsable civilians scare (repulse) other civs.
        if rules(w).TheAIData.m_enableRepulsors && Object::isKindOf(w, obj, KindOfType::KINDOF_CAN_BE_REPULSED) {
            Object::setRepulsor(w, obj, true)
        }
        // Retaliate, even if I'm dead -- we'll still get my nearby friends to get revenge!!!
        if let Some(damager) = damager {
            Self::retaliate(w, obj, damager)
        }
    }

    fn doDamageFX(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, damageInfo: &DamageInfo) {
        if damageInfo.out.m_actualDamageDealt > 0.0 {
            seen::hit(w, obj, damageInfo)
        }
        Self::showDamageFX(w, obj, this, damageInfo)
    }
    fn showDamageFX(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, damageInfo: &DamageInfo) {
        if w[this].m_curDamageFX.is_none() {
            return;
        }
        // Just the visual aspect of damage can be overridden in some cases. Unresistable is the default to mean no override, as we are out of bits.
        let (kind, other) = (damageInfo.in_.m_damageType, damageInfo.in_.m_damageFXOverride);
        let kind = if other == DamageType::DAMAGE_UNRESISTABLE { kind } else { other };
        let now = w.getFrame();
        if kind == w[this].m_lastDamageFXDone && w[this].m_nextDamageFXTime > now {
            return;
        }
        let source = w.findObjectByID(damageInfo.in_.m_sourceID);
        let level = source.map_or(VeterancyLevel::LEVEL_REGULAR, |it| w[it].m_experienceTracker.m_currentLevel);
        let fx = &rules(w).TheDamageFXStore[w[this].m_curDamageFX];
        w[this].m_lastDamageFXDone = kind;
        w[this].m_nextDamageFXTime = now + fx.getDamageFXThrottleTime(kind, level);
        effectOn(&mut w.be(obj), fx.getDamageFXList(kind, damageInfo.out.m_actualDamageDealt, level), obj)
    }

    /// Of attemptDamage the end: friends of who is hit go after who has done it, if their player wants that.
    fn retaliate(w: &mut Now, obj: Obj, damager: Obj) {
        let Some(player) = Object::getControllingPlayer(w, obj) else { return };
        let (aiData, human) = (&rules(w).TheAIData, PlayerType::PLAYER_HUMAN);
        // shouldRetaliateAgainstAggressor: not against aircraft, only against enemies, and drones never do. Note that obj could be a structure, so we don't actually check whether obj will retaliate, as in many cases he wouldn't.
        if !w[player].m_logicalRetaliationModeEnabled
            || w[player].m_playerType != human
            || w[damager].isAirborneTarget()
            || Object::getRelationship(w, damager, obj) != Relationship::ENEMIES
            || getDistanceSquared(w, obj, damager, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D)
                > aiData.m_maxRetaliateDistance * aiData.m_maxRetaliateDistance
            || Object::isKindOf(w, obj, KindOfType::KINDOF_DRONE)
        {
            return;
        }
        let distance = aiData.m_retaliateFriendsRadius + w[obj].m_geometryInfo.getBoundingCircleRadius();
        let around = Around::Pos(*w[obj].getPosition());
        // His own, and his allies'. Scripts may have said of a single team that it is one.
        let (list, index) = (w.the::<PlayerList>(), w[player].m_playerIndex);
        let ours = if list.m_hasTeamRelations { ANYBODY } else { list.alliesOf(index).0 | 1 << index };
        let isOurs = |it: Obj| {
            !w.the::<PlayerList>().m_hasTeamRelations
                || Player::getRelationship(w, player, w[it].m_team) == Relationship::ALLIES
                || Object::getPlayerIndex(w, it) == Some(index)
        };
        let isOnMap = |it: Obj| w[it].m_privateStatus & OFF_MAP == 0;
        let friends = iterateObjectsInRangeOf(w, ours, around, distance, DistanceCalculationType::FROM_CENTER_2D, |them| {
            // If we have AI and we're mobile, then assist! But only if we can attack it!
            let result =
                |w: &W| Object_getAbleToAttackSpecificObject(w, them, AbleToAttackType::ATTACK_NEW_TARGET, Some(damager), CommandSourceType::CMD_FROM_AI);
            isOnMap(them)
                && isOurs(them)
                && Self::shouldRetaliate(w, them)
                && matches!(result(w), CanAttackResult::ATTACKRESULT_POSSIBLE_AFTER_MOVING | CanAttackResult::ATTACKRESULT_POSSIBLE)
        });
        for (them, _) in friends {
            let m_pos = *w[them].getPosition();
            let order = AICommandParms::new(AICommandType::AICMD_GUARD_RETALIATE, CommandSourceType::CMD_FROM_AI);
            let order = AICommandParms { m_obj: Some(damager), m_pos, m_intValue: NO_MAX_SHOTS_LIMIT, ..order };
            let mut him = w.be(them);
            if let Some(ai) = him[them].m_ai.map(|ai| him.mine(ai)) {
                AIInterface::aiDoCommand(&mut him, ai, &order)
            }
        }
    }
    /// Cannot retaliate objects dont, nor drones. Any unit that isn't idle won't, stealthed units don't unless they're detected, and if we're using an ability, don't stop.
    fn shouldRetaliate(w: &W, obj: Obj) -> bool {
        let isKind = |kind: KindOfType| Object::isKindOf(w, obj, kind);
        let it = &w[obj];
        !isKind(KindOfType::KINDOF_CANNOT_RETALIATE)
            && !isKind(KindOfType::KINDOF_IMMOBILE)
            && !isKind(KindOfType::KINDOF_DRONE)
            && it.m_ai.is_some_and(|ai| AIInterface::isIdle(w, ai))
            && !(it.testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED) && !it.testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED))
            && !it.testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_USING_ABILITY)
    }

    pub fn attemptHealing(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, damageInfo: &mut DamageInfo) {
        // sorry, once yer dead, yer dead.
        // Special case for bridges, cause the system now things they're dead
        if w[obj].isEffectivelyDead() && !Object::isKindOf(w, obj, KindOfType::KINDOF_BRIDGE) && !Object::isKindOf(w, obj, KindOfType::KINDOF_BRIDGE_TOWER) {
            return;
        }
        // initialize these, just in case we bail out early
        damageInfo.out.m_actualDamageDealt = 0.0;
        damageInfo.out.m_actualDamageClipped = 0.0;
        let amount = Self::adjustDamage(w, this, damageInfo.in_.m_damageType, damageInfo.in_.m_amount);
        // sanity check the damage value -- can't apply negative healing
        if amount > 0.0 {
            Self::heal(w, obj, this, damageInfo, amount)
        }
        Self::showDamageFX(w, obj, this, damageInfo)
    }
    fn heal(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, damageInfo: &mut DamageInfo, amount: Real) {
        let oldState = w[this].m_curDamageState;
        // do the damage simplistic damage ADDITION
        Self::internalChangeHealth(w, obj, this, amount);

        // record the actual damage done from this, and when it happened
        damageInfo.out.m_actualDamageDealt = amount;
        damageInfo.out.m_actualDamageClipped = w[this].m_prevHealth - w[this].m_currentHealth;
        let now = w.getFrame();
        let isRepaired = w.isOptimized();
        let body = &mut w[this];
        (body.m_lastDamageInfo, body.m_lastDamageCleared, body.m_lastHealingTimestamp) = (*damageInfo, false, now);
        // A closed fault: who is healed while he is shot at stays hidden.
        if !isRepaired {
            body.m_lastDamageTimestamp = now
        }

        // if our health has gone UP then do run the damage module callback
        if w[this].m_currentHealth > w[this].m_prevHealth {
            Object::eachModule(w, obj, |w, module, class| {
                if let Some(onHealing) = class.onHealing {
                    onHealing(w, module, damageInfo)
                }
            })
        }
        let newState = w[this].m_curDamageState;
        if newState != oldState {
            Self::changeDamageState(w, obj, damageInfo, oldState, newState)
        }
    }

    fn changeDamageState(w: &mut Now, obj: Obj, damageInfo: &DamageInfo, oldState: BodyDamageType, newState: BodyDamageType) {
        Object::eachModule(w, obj, |w, module, class| {
            if let Some(onBodyDamageStateChange) = class.onBodyDamageStateChange {
                onBodyDamageStateChange(w, module, damageInfo, oldState, newState)
            }
        })
    }

    fn onSubdualChange(w: &mut Now, obj: Obj, isNowSubdued: bool) {
        if !Object::isKindOf(w, obj, KindOfType::KINDOF_PROJECTILE) {
            // The passengers stop with it, and hackers in their building begin again.
            if isNowSubdued {
                Object_setDisabledUntil(w, obj, DisabledType::DISABLED_SUBDUED, UPDATE_SLEEP_FOREVER)
            } else {
                Object_clearDisabled(w, obj, DisabledType::DISABLED_SUBDUED);
            }
            if let Some(contain) = w[obj].m_contain {
                if isNowSubdued {
                    ContainModuleInterface::orderAllPassengersToIdle(w, contain, CommandSourceType::CMD_FROM_AI)
                } else if Object::isKindOf(w, obj, KindOfType::KINDOF_FS_INTERNET_CENTER) {
                    // Any unit inside an internet center is a hacker! Order them to start hacking again.
                    ContainModuleInterface::orderAllPassengersToHackInternet(w, contain, CommandSourceType::CMD_FROM_AI)
                }
            }
        } else if isNowSubdued && let Some((module, pui)) = Object::getProjectileUpdateInterface(w, obj) {
            // There is no coming back from being jammed, and projectiles can't even heal, but this makes it clear.
            (pui.projectileNowJammed)(w, module)
        }
    }

    /// Simple setting of the health value, it does *NOT* track any transition states for the event of "damage" or the event of "death".
    pub fn setInitialHealth(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, initialPercent: i32) {
        // save the current health as the previous health
        let body = &mut w[this];
        body.m_prevHealth = body.m_currentHealth;
        let newHealth = initialPercent as Real / 100.0 * body.m_initialHealth;
        // change the health to the requested percentage.
        let delta = newHealth - body.m_currentHealth;
        Self::internalChangeHealth(w, obj, this, delta)
    }
    pub fn setMaxHealth(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, maxHealth: Real, healthChangeType: MaxHealthChangeType) {
        let body = &mut w[this];
        let (prevMaxHealth, health) = (body.m_maxHealth, body.m_currentHealth);
        (body.m_maxHealth, body.m_initialHealth) = (maxHealth, maxHealth);
        let delta = match healthChangeType {
            // 400/500 (80%) + 100 becomes 480/600 (80%)
            MaxHealthChangeType::PRESERVE_RATIO => Some(maxHealth * (health / prevMaxHealth) - health),
            // Add the same amount that we are adding to the max health: 400/500 (80%) + 100 becomes 500/600 (83%)
            MaxHealthChangeType::ADD_CURRENT_HEALTH_TOO => Some(maxHealth - prevMaxHealth),
            // Set current to the new Max.
            MaxHealthChangeType::FULLY_HEAL => Some(maxHealth - health),
            _ => None,
        };
        if let Some(delta) = delta {
            Self::internalChangeHealth(w, obj, this, delta)
        }
        // when max health is getting clipped to a lower value, if our current health value is now outside of the max health range we will set it back down to the new cap.
        let health = w[this].m_currentHealth;
        if health > maxHealth {
            Self::internalChangeHealth(w, obj, this, maxHealth - health)
        }
    }

    pub fn onVeterancyLevelChanged(w: &mut Now, obj: Obj, this: Idx<ActiveBody>, oldLevel: VeterancyLevel, newLevel: VeterancyLevel) {
        if oldLevel == newLevel {
            return;
        }
        let bonus = rules(w).TheGlobalData.m_healthBonus;
        let mult = bonus[newLevel.0 as usize] / bonus[oldLevel.0 as usize];
        // change the max
        let maxHealth = w[this].m_maxHealth * mult;
        Self::setMaxHealth(w, obj, this, maxHealth, MaxHealthChangeType::PRESERVE_RATIO);
        for (level, ast) in [
            (VeterancyLevel::LEVEL_VETERAN, ArmorSetType::ARMORSET_VETERAN),
            (VeterancyLevel::LEVEL_ELITE, ArmorSetType::ARMORSET_ELITE),
            (VeterancyLevel::LEVEL_HEROIC, ArmorSetType::ARMORSET_HERO),
        ] {
            w[this].m_curArmorSetFlags.set(ast, level == newLevel)
        }
        Self::validateArmorAndDamageFX(w, obj, this)
    }
}

/// Of a house: whether what clears houses finds somebody in it
fn canBeCleared(w: &W, contain: Idx<OpenContain>) -> bool {
    ContainModuleInterface::getContainCount(w, contain) > 0
        && ContainModuleInterface::isGarrisonable(w, contain)
        && !ContainModuleInterface::isImmuneToClearBuildingAttacks(w, contain)
}
fn templateSound(w: &mut Now, obj: Obj, which: ThingTemplateAudioType) {
    let name = Object::getTemplate(w, obj).getAudio(which).clone();
    sound(&mut w.be(obj), &name)
}
