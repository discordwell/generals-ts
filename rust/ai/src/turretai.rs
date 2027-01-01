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

//! Translated to Rust and changed: TurretAI.cpp: a turret with its machine: it waits, looks around, takes whoever comes near, aims, fires, and turns back. Its row is the unit's own, and nobody else looks at it.

use crate::aistates::{NotifyWeaponFired, addTargeter, fire, isOutOfWeaponRange, isTemporarilyPreventingAimSuccess};
use crate::*;
use enums::*;
use math::basetype::{Coord3D, RTS};
use math::trig::{ASin, normalizeAngle};
use members::members;
use object::*;
use weapons::{ObjectWeapons, WeaponMembers, isPossible};

type Turret = Mine<TurretAI>;

const IDLE: u32 = TurretStateType::TURRETAI_IDLE.0 as u32;
const IDLESCAN: u32 = TurretStateType::TURRETAI_IDLESCAN.0 as u32;
const AIM: u32 = TurretStateType::TURRETAI_AIM.0 as u32;
const FIRE: u32 = TurretStateType::TURRETAI_FIRE.0 as u32;
const RECENTER: u32 = TurretStateType::TURRETAI_RECENTER.0 as u32;
const HOLD: u32 = TurretStateType::TURRETAI_HOLD.0 as u32;

const fn state(id: u32, onEnter: fn(&mut W, Turret) -> StateReturn, update: fn(&mut W, Turret) -> StateReturn, success: u32, failure: u32) -> State<TurretAI> {
    State { id, onEnter, update, onExit: |_, _, _| {}, success, failure, conditions: &[] }
}
/// TurretStateMachine. order matters: first state is the default state.
static MACHINE: Machine<TurretAI> = Machine {
    machine: |it| &it.m_turretStateMachine,
    machine_mut: |it| &mut it.m_turretStateMachine,
    states: &[
        state(IDLE, idle::onEnter, idle::update, IDLE, IDLESCAN),
        state(IDLESCAN, idleScan::onEnter, idleScan::update, HOLD, HOLD),
        // don't set the "turret-rotate" bit here; wait and see if we really turn or not.
        state(AIM, |_, _| Continue, aim, FIRE, HOLD),
        State {
            onExit: fire::onExit::<TurretAI>,
            conditions: &[(|w, this| isOutOfWeaponRange(w, MACHINE.getGoalObject(w, this), None), AIM)],
            ..state(FIRE, fire::onEnter::<TurretAI>, fire::update::<TurretAI>, AIM, AIM)
        },
        state(RECENTER, |_, _| Continue, |w, this| turnTo(w, this, 0.0), IDLE, IDLE),
        state(HOLD, hold::onEnter, hold::update, RECENTER, RECENTER),
    ],
};

fn myAI(w: &W) -> Ai {
    w.mine(w[w.me()].m_ai.expect("a turret belongs to an AI"))
}
fn dataOf<'a>(w: &W<'a>, this: Turret) -> &'a TurretAIData {
    let all = &data::<AIUpdateModuleData>(w, myAI(w).idx()).m_turretData;
    all[w[this].m_whichTurret.0 as usize].as_ref().expect("a turret has its data")
}
/// The first of these frames. Times in the past are ignored, since this can frequently happen
fn frameToSleepTime(w: &W, frame1: u32, frame2: u32) -> StateReturn {
    let (now, first) = (w.getFrame(), frame1.min(frame2));
    if first > now { Sleep(first - now) } else { Continue }
}
fn isUnderConstruction(w: &W) -> bool {
    !RTS::GENERALS() && w[w.me()].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
}

/// TurretAIIdleState
mod idle {
    use super::*;
    pub fn onEnter(w: &mut W, this: Turret) -> StateReturn {
        let ai = myAI(w);
        AIUpdateInterface::resetNextMoodCheckTime(w, ai);
        let (now, d) = (w.getFrame(), dataOf(w, this));
        let delay = w.int(d.m_minIdleScanInterval as i32, d.m_maxIdleScanInterval as i32);
        w[this].m_nextIdleScan = now.wrapping_add(delay as u32);
        frameToSleepTime(w, w[ai].m_nextMoodCheckTime, w[this].m_nextIdleScan)
    }
    pub fn update(w: &mut W, this: Turret) -> StateReturn {
        if w.getFrame() >= w[this].m_nextIdleScan {
            // no resetIdleScan() here, since we're exiting the state, and will reset it again in onEnter next time (srj)
            return Failure;
        }
        checkForIdleMoodTarget(w, this);
        frameToSleepTime(w, w[myAI(w)].m_nextMoodCheckTime, w[this].m_nextIdleScan)
    }
}

/// TurretAIIdleScanState
mod idleScan {
    use super::*;
    pub fn onEnter(w: &mut W, this: Turret) -> StateReturn {
        let d = dataOf(w, this);
        let (minA, maxA) = (d.m_minIdleScanAngle, d.m_maxIdleScanAngle);
        if minA == 0.0 && maxA == 0.0 {
            return Success;
        }
        let desiredAngle = minA + w.real(0.0, maxA - minA);
        w[this].m_desiredAngle = if w.int(0, 1) == 0 { -desiredAngle } else { desiredAngle };
        Continue
    }
    /// Rotate the owner's turret to its scan orientation.
    pub fn update(w: &mut W, this: Turret) -> StateReturn {
        let desiredAngle = w[this].m_desiredAngle;
        turnTo(w, this, desiredAngle)
    }
}
/// So far beside its home orientation. under-construction base-defenses do not idle-scan and do not re-center
fn turnTo(w: &mut W, this: Turret, beside: Real) -> StateReturn {
    if isUnderConstruction(w) {
        return Continue;
    }
    let d = dataOf(w, this);
    let angleAligned = turnTowardsAngle(w, this, d.m_naturalTurretAngle + beside, 0.5, 0.0);
    let pitchAligned = turnTowardsPitch(w, this, d.m_naturalTurretPitch, 0.5);
    if angleAligned && pitchAligned { Success } else { Continue }
}

/// TurretAIHoldTurretState: Hold turret position for a bit before recenter.
mod hold {
    use super::*;
    pub fn onEnter(w: &mut W, this: Turret) -> StateReturn {
        w[this].m_timestamp = w.getFrame().wrapping_add(dataOf(w, this).m_recenterTime);
        frameToSleepTime(w, w[myAI(w)].m_nextMoodCheckTime, w[this].m_timestamp)
    }
    pub fn update(w: &mut W, this: Turret) -> StateReturn {
        if w.getFrame() >= w[this].m_timestamp {
            return Success;
        }
        checkForIdleMoodTarget(w, this);
        frameToSleepTime(w, w[myAI(w)].m_nextMoodCheckTime, w[this].m_timestamp)
    }
}

/// friend_checkForIdleMoodTarget
fn checkForIdleMoodTarget(w: &mut W, this: Turret) {
    let (me, ai) = (w.me(), myAI(w));
    // This state is used internally some places, so we don't necessarily want to be looking for targets
    let moodAdjust = AIUpdateInterface::getMoodMatrixActionAdjustment(w, ai.idx(), MoodMatrixAction::MM_Action_Idle);
    if moodAdjust & MoodActionAdjustment::MAA_Affect_Range_IgnoreAll.0 as u32 != 0 {
        return;
    }
    // If we're supposed to attack based on mood, etc, then we will do so.
    if let Some(enemy) = AIUpdateInterface::getNextMoodTarget(w, ai, true, true) {
        TurretAI::setTurretTarget(w, this, Some(Target::Object(enemy)), false);
        Object::chooseBestWeaponForTarget(w, me, Some(enemy), WeaponChoiceCriteria::PREFER_MOST_DAMAGE, CommandSourceType::CMD_FROM_AI);
        // set this magic flag to indicate that this was an independent attack-of-opportunity, and we should check to see if out-of-range, and if so, nuke it
        w[this].m_targetWasSetByIdleMood = true
    }
}

/// friend_turnTowardsAngle: true when it looks there.
fn turnTowardsAngle(w: &mut W, this: Turret, desiredAngle: Real, rateModifier: Real, relThresh: Real) -> bool {
    let me = w.me();
    let (desiredAngle, origAngle) = (normalizeAngle(desiredAngle), w[this].m_angle);
    let (turnRate, angleDiff) = (dataOf(w, this).m_turnRate * rateModifier, normalizeAngle(desiredAngle - origAngle));
    let turnRate = rateOf(w, this, turnRate, angleDiff, relThresh);
    // Are we close enough to the desired angle to just snap there?
    let isCentered = angleDiff.abs() < turnRate;
    if w[me].m_modelCondition.test(ModelConditionFlagType::MODELCONDITION_TURRET_ROTATE) == isCentered {
        w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_TURRET_ROTATE, !isCentered)
    }
    let actualAngle = if isCentered {
        desiredAngle
    } else {
        w[this].m_playRotSound = true;
        if angleDiff > 0.0 { origAngle + turnRate } else { origAngle - turnRate }
    };
    let angle = normalizeAngle(actualAngle);
    w[this].m_angle = angle;
    // Object::reactToTurretChange: whoever rides on it turns with it.
    if angle != origAngle && w[me].m_contain.is_some() {
        Object_containReactToTransformChange(w, me)
    }
    beginsFrame(w, w[this].m_aimsSince) && (angle - desiredAngle).abs() <= relThresh
}
/// How far it turns in this step. At 60 steps a second it goes half of the original's way in each, but for the frame in which it gets there: that one it makes in one go, so that it is there as soon as in the original. What is left
/// of the way from there on, for a weapon that may shoot before it looks straight at its victim, it goes as fast as before. One that sweeps while it fires turns between two shots only, and there it has both halves.
fn rateOf(w: &W, this: Turret, rate: Real, way: Real, relThresh: Real) -> Real {
    let (whole, way, isSweeping) = (rate * stepsPerFrame(w), way.abs(), w[this].m_enableSweepUntil > w.getFrame());
    if beginsFrame(w, w[this].m_aimsSince) && way > relThresh && way - whole <= relThresh && !isSweeping { whole } else { rate }
}
/// friend_turnTowardsPitch
fn turnTowardsPitch(w: &mut W, this: Turret, desiredPitch: Real, rateModifier: Real) -> bool {
    let d = dataOf(w, this);
    if !d.m_isAllowsPitch {
        return true;
    }
    let (desiredPitch, pitch, pitchRate) = (normalizeAngle(desiredPitch), w[this].m_pitch, d.m_pitchRate * rateModifier);
    let pitchDiff = normalizeAngle(desiredPitch - pitch);
    let pitchRate = rateOf(w, this, pitchRate, pitchDiff, 0.0);
    let actualPitch = if pitchDiff.abs() < pitchRate {
        desiredPitch
    } else {
        w[this].m_playPitchSound = true;
        if pitchDiff > 0.0 { pitch + pitchRate } else { pitch - pitchRate }
    };
    w[this].m_pitch = normalizeAngle(actualPitch);
    beginsFrame(w, w[this].m_aimsSince) && w[this].m_pitch == desiredPitch
}

/// TurretAIAimTurretState: Rotate our turret to point at the machine's goal.
fn aim(w: &mut W, this: Turret) -> StateReturn {
    let (obj, ai) = (w.me().idx(), myAI(w));
    let mut enemyPosition;
    let (mut preventing, mut nothingInRange) = (false, false);
    let enemy = match TurretAI::getTurretTarget(w, this, true) {
        None => return Failure,
        Some(Target::Pos(pos)) => {
            enemyPosition = pos;
            None
        }
        Some(Target::Object(enemy)) => {
            let isPrimaryEnemy = AIStateMachine::getGoalObject(w, ai.idx()) == Some(enemy);
            // if the enemy is gone, or we're out of range, or it changed teams, the attack is over
            // srj sez: since we have already acquired this target, we should use the CONTINUED attack tests, not the new ones.
            let how = if w[this].m_isForceAttacking { AbleToAttackType::ATTACK_CONTINUED_TARGET_FORCED } else { AbleToAttackType::ATTACK_CONTINUED_TARGET };
            let ableToAttackTarget =
                Object::isAbleToAttack(w, obj) && isPossible(Object::getAbleToAttackSpecificObject(w, obj, how, Some(enemy), w[ai].m_lastCommandSource));
            nothingInRange = !isAnyWeaponInRangeOf(w, this, enemy);
            // A closed fault: who attacks an aircraft out of his reach shoots at everybody on the ground meanwhile, with the weapon against aircraft and as far as that one reaches.
            let isForOthers = w.isOptimized()
                && !isPrimaryEnemy
                && w[this].m_targetWasSetByIdleMood
                && !w[obj].getCurrentWeapon().is_some_and(|it| Weapon::isMadeFor(w, it, enemy));
            if !ableToAttackTarget || isForOthers || (!isPrimaryEnemy && nothingInRange) || w[enemy].m_team != w[this].m_victimInitialTeam {
                if w[this].m_targetWasSetByIdleMood {
                    TurretAI::setTurretTarget(w, this, None, false)
                }
                return Failure;
            }
            // aim turret towards enemy (turret angle is relative to its parent object)
            enemyPosition = *w[enemy].getPosition();
            // Special case - bridges have two attackable points at either end.
            if Object::isKindOf(w, enemy, KindOfType::KINDOF_BRIDGE)
                && let Some([one, two]) = TerrainLogic_getBridgeAttackPoints(w, enemy)
            {
                let to = |pos: &Coord3D| getDistanceSquaredToPos(w, obj, pos, DistanceCalculationType::FROM_BOUNDINGSPHERE_3D);
                enemyPosition = if to(&one) > to(&two) { two } else { one }
            }
            // add ourself as a targeter BEFORE calling isTemporarilyPreventingAimSuccess().
            // we do this every time thru, just in case we get into a squabble with our ai over whether or not we are a targeter... (srj)
            addTargeter(w, enemy, true);
            preventing = isTemporarilyPreventingAimSuccess(w, Some(enemy));
            Some(enemy)
        }
    };
    let (Some(curWeapon), d) = (w[obj].getCurrentWeapon(), dataOf(w, this)) else { return Failure };
    let slot = w[obj].m_weaponSet.m_curWeapon.0 as usize;

    let mut turnSpeedModifier = 1.0; // Just like how recentering turns you half speed, sweeping can change your turn speed
    let relAngle = getRelativeAngle2D(w, obj, &enemyPosition);
    let mut aimAngle = relAngle;
    let (sweep, now) = (d.m_turretFireAngleSweep[slot], w.getFrame());
    if sweep > 0.0 && w[this].m_enableSweepUntil != 0 && w[this].m_enableSweepUntil > now {
        aimAngle = if w[this].m_positiveSweep { aimAngle + sweep } else { aimAngle - sweep };
        turnSpeedModifier = d.m_turretSweepSpeedModifier[slot]
    }
    const REL_THRESH: Real = 0.035; // about 2 degrees. (getRelativeAngle2D is current only accurate to about 1.25 degrees)
    let mut turnAlignedToNemesis = turnTowardsAngle(w, this, aimAngle, turnSpeedModifier, REL_THRESH);
    // this section we do even if sweep is "disabled", so that we can start firing once we get into sweep "range"
    if sweep > 0.0 {
        if turnAlignedToNemesis {
            w[this].m_positiveSweep = !w[this].m_positiveSweep
        }
        // By its own frames, as it fires: else it turns round half a frame sooner at each end.
        turnAlignedToNemesis = beginsFrame(w, w[this].m_aimsSince) && normalizeAngle(relAngle - w[this].m_angle).abs() < sweep
    }

    // Now do pitch
    let mut pitchAlignedToNemesis = true;
    if d.m_isAllowsPitch {
        // Some turrets want to fire at a set pitch, and some want to fire straight to the target
        let desiredPitch = if d.m_firePitch > 0.0 { d.m_firePitch } else { pitchTo(w, d, curWeapon, &enemyPosition) };
        pitchAlignedToNemesis = turnTowardsPitch(w, this, desiredPitch, 1.0)
    }

    // For now, we require that we're within range before we can successfully exit the AIM state, and move into the FIRE state.
    let to = enemy.map_or(Target::Pos(enemyPosition), Target::Object);
    if turnAlignedToNemesis && pitchAlignedToNemesis && Weapon::isTargetWithinAttackRange(w, curWeapon, obj, to) && !preventing && !nothingInRange {
        return Success;
    }
    // stay in aiming state until directed to do something else
    Continue
}
/// Find the pitch to the target, but unlike Turn, we can't go 360 so bind at 0;
fn pitchTo(w: &W, d: &TurretAIData, curWeapon: Idx<Weapon>, enemyPosition: &Coord3D) -> Real {
    let obj = w.me().idx();
    let mut v = getVectorToPos(w, obj, enemyPosition, DistanceCalculationType::FROM_CENTER_3D);
    // GetVectorTo only takes Object as the first, but we want the angle from our Weapon to the target, not us to the target.  Raise our side to get the line to make sense. I kinda hate our logic/client split.
    v.z -= w[obj].m_geometryInfo.getMaxHeightAbovePosition() / 2.0;
    let dist = v.length();
    let actualPitch = if dist > 0.0 { ASin(v.z / dist) } else { 0.0 }; // Don't point at NAN, just point at 0 if they are right on us
    let mut desiredPitch = actualPitch;
    // As the unit gets closer, reduce the pitch so we don't shoot over him. A fault of the original: this is for ground targets, but it has forgotten its enemy by now and does it for all.
    if d.m_groundUnitPitch > 0.0 {
        let range = Weapon::getAttackRange(w, curWeapon, obj);
        let range = if range < 1.0 { 1.0 } else { range }; // paranoia. jba.
        desiredPitch = actualPitch + d.m_groundUnitPitch * (dist / range)
    }
    if desiredPitch < d.m_minPitch { d.m_minPitch } else { desiredPitch }
}
/// friend_isAnyWeaponInRangeOf. no isClearFiringLineOfSightTerrain here: some weapons (like tomahawk) can fire beyond los. jba.
fn isAnyWeaponInRangeOf(w: &W, this: Turret, enemy: Obj) -> bool {
    let (me, slots) = (w.me().idx(), dataOf(w, this).m_turretWeaponSlots);
    // see if we've moved out of range, and if so, nuke the target. ignore empty slots.
    w[me]
        .m_weaponSet
        .m_weapons
        .iter()
        .enumerate()
        .any(|(i, weapon)| slots & 1 << i != 0 && weapon.is_some_and(|weapon| Weapon::isWithinAttackRange(w, weapon, me, enemy)))
}

impl NotifyWeaponFired for TurretAI {
    fn machine(_: &W, _: Turret) -> &'static Machine<Self> {
        &MACHINE
    }
    fn isAttackingObject(w: &W, this: Turret) -> bool {
        w[this].m_target == TurretTargetType::TARGET_OBJECT
    }
    fn isWeaponSlotOkToFire(w: &W, this: Turret, wslot: WeaponSlotType) -> bool {
        // If we turrets are linked, ai wants us to fire together, regardless of slot
        AIUpdateInterface::areTurretsLinked(w, myAI(w).idx()) || dataOf(w, this).m_turretWeaponSlots & 1 << wslot.0 != 0
    }
    fn getOriginalVictimPos(_: &W, _: Turret) -> Option<Coord3D> {
        None // yes, we return NULL here
    }
    fn notifyFired(w: &mut W, this: Turret) {
        w[this].m_didFire = true
    }
    fn notifyNewVictimChosen(w: &mut W, this: Turret, victim: Obj) {
        TurretAI::setTurretTarget(w, this, Some(Target::Object(victim)), false)
    }
}

#[members]
impl TurretAI {
    /// The turrets of an AI that is being made: they begin as soon as the unit is there.
    pub fn makeAll(w: &mut Now, me: Obj, ai: Idx<AIUpdateInterface>) {
        for (i, d) in data::<AIUpdateModuleData>(w, ai).m_turretData.iter().enumerate() {
            let Some(d) = d else { continue };
            // initDefaultState: it is idle. The unit has no AI yet, so nothing but the next look around is settled.
            let (now, delay) = (w.getFrame(), w.int(d.m_minIdleScanInterval as i32, d.m_maxIdleScanInterval as i32));
            let turret = TurretAI {
                m_turretStateMachine: StateMachine { m_defaultStateID: IDLE, m_currentState: IDLE, m_defaultStateInited: true, ..Default::default() },
                m_nextIdleScan: now.wrapping_add(delay as u32),
                ..TurretAI::new(WhichTurretType(i as i32), d)
            };
            let turret = w.add(turret, me);
            w[ai].m_turretAI[i] = Some(turret);
            w[ai].m_isTurretEnabled[i] = !d.m_initiallyDisabled
        }
    }

    /// friend_getTurretTarget. With `clear` it also forgets one that is dead.
    pub fn getTurretTarget(w: &mut W, this: Turret, clear: bool) -> Option<Target> {
        match w[this].m_target {
            TurretTargetType::TARGET_OBJECT => {
                let obj = MACHINE.getGoalObject(w, this);
                // clear it explicitly if null -- could be deceased but holding the old (bogus) objectid internally
                if clear && obj.is_none_or(|it| w[it].isEffectivelyDead()) {
                    MACHINE.setGoalObject(w, this, None);
                    let it = &mut w[this];
                    (it.m_target, it.m_targetWasSetByIdleMood) = (TurretTargetType::TARGET_NONE, false);
                    return None;
                }
                obj.map(Target::Object)
            }
            TurretTargetType::TARGET_POSITION => Some(Target::Pos(w[this].m_turretStateMachine.m_goalPosition)),
            _ => None,
        }
    }
    /// setTurretTargetObject and setTurretTargetPosition: This will cause the turret to continuously track the given victim. None allows the turret to revert back to "normal" position.
    pub fn setTurretTarget(w: &mut W, this: Turret, target: Option<Target>, forceAttacking: bool) {
        let me = w.me().idx();
        let isMine = w[me].m_weaponSet.hasAnyWeapon() && dataOf(w, this).m_turretWeaponSlots & 1 << w[me].m_weaponSet.m_curWeapon.0 != 0;
        let isDead = target.and_then(Target::object).is_some_and(|victim| w[victim].isEffectivelyDead());
        let target = target.filter(|_| (isMine && !isDead) || AIUpdateInterface::areTurretsLinked(w, myAI(w).idx()));
        let victim = target.and_then(Target::object);
        if victim.is_none() {
            // if nuking the victim, remove self as targeter before doing anything else. (note that we never ADD self as targeter here; that is done in the aim state)
            if w[this].m_target == TurretTargetType::TARGET_OBJECT
                && let Some(old) = MACHINE.getGoalObject(w, this)
            {
                addTargeter(w, old, false)
            }
        }
        MACHINE.setGoalObject(w, this, victim); // could be null! this is OK!
        let (kind, team) = match target {
            None => (TurretTargetType::TARGET_NONE, None),
            Some(Target::Object(victim)) => (TurretTargetType::TARGET_OBJECT, w[victim].m_team),
            Some(Target::Pos(pos)) => {
                MACHINE.setGoalPosition(w, this, &pos);
                (TurretTargetType::TARGET_POSITION, None)
            }
        };
        let now = w.getFrame();
        let it = &mut w[this];
        (it.m_target, it.m_targetWasSetByIdleMood) = (kind, false);
        if kind != TurretTargetType::TARGET_POSITION {
            it.m_isForceAttacking = forceAttacking
        }
        let sid = it.m_turretStateMachine.m_currentState;
        let isAiming = sid == AIM || sid == FIRE;
        if !isAiming {
            it.m_aimsSince = now
        }
        // if we're already in the aim state, don't call setState, since it would go thru the exit/enter stuff, which we don't really want to do... only change states if we are aiming.
        if target.is_some() != isAiming {
            Self::setState(w, this, if target.is_some() { AIM } else { HOLD })
        }
        w[this].m_victimInitialTeam = team
    }
    fn setState(w: &mut W, this: Turret, newStateID: u32) {
        let old = w[this].m_turretStateMachine.m_currentState;
        MACHINE.setState(w, this, newStateID);
        // friend_notifyStateMachineChanged
        if old != newStateID {
            w[this].m_sleepUntil = w.getFrame()
        }
    }
    pub fn recenterTurret(w: &mut W, this: Turret) {
        Self::setState(w, this, RECENTER)
    }
    pub fn isTurretInNaturalPosition(w: &W, this: Turret) -> bool {
        let d = dataOf(w, this);
        // under-construction base-defenses do not re-center
        isUnderConstruction(w) || (d.m_naturalTurretAngle == w[this].m_angle && d.m_naturalTurretPitch == w[this].m_pitch)
    }
    pub fn setTurretEnabled(w: &mut W, this: Turret, enabled: bool) {
        if enabled && !w[this].m_enabled {
            // be sure we wake up!
            w[this].m_sleepUntil = w.getFrame()
        }
        w[this].m_enabled = enabled;
        let (ai, which) = (myAI(w), w[this].m_whichTurret.0 as usize);
        w[ai].m_isTurretEnabled[which] = enabled
    }

    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(
            w,
            |it: &Self| it.m_playRotSound || it.m_playPitchSound,
            |w, _: Turret| {
                if let Some(name) = Object::getTemplate(w, w.me().idx()).getPerUnitSound(b"TurretMoveLoop") {
                    soundKept(w, name, true)
                }
            },
        )
    }

    /// Note that TurretAI isn't a behavior at all, so doesn't really "sleep"; however, it does return this information so that its AIUpdate owner can decide how long it (the AIUpdate) should sleep.
    pub fn updateTurretAI(w: &mut W, this: Turret) -> SleepTime {
        let now = w.getFrame();
        let it = &mut w[this];
        if it.m_sleepUntil != 0 && now < it.m_sleepUntil {
            return it.m_sleepUntil - now;
        }
        let mut subMachineSleep = UPDATE_SLEEP_FOREVER; // assume the best!
        // It aims and turns in each step, but shoots 30 times a second.
        let state = it.m_turretStateMachine.m_currentState;
        let waits = state == FIRE && !beginsFrame(w, w[this].m_aimsSince);
        let it = &mut w[this];
        if waits {
            subMachineSleep = UPDATE_SLEEP_NONE
        } else if it.m_enabled || state == RECENTER {
            // In a step in which it only waits it is heard as before.
            let wasHeard = it.m_playRotSound || it.m_playPitchSound;
            // either we don't care about continuous fire stuff, or we care, but time has elapsed
            if !it.m_firesWhileTurning || it.m_continuousFireExpirationFrame <= now {
                (it.m_playRotSound, it.m_playPitchSound) = (false, false)
            }
            it.m_didFire = false;
            // run the behavior state machine BEFORE doing sound check
            let stRet = MACHINE.updateStateMachine(w, this);
            if w[this].m_didFire {
                // if we fired, enable sweeping for a few frames, so the recent firing will not interrupt the moving sound
                const ENABLE_SWEEP_FRAME_COUNT: i32 = 3;
                let until = now + frames(w, ENABLE_SWEEP_FRAME_COUNT);
                (w[this].m_enableSweepUntil, w[this].m_continuousFireExpirationFrame) = (until, until)
            }
            let isHeard = w[this].m_playRotSound || w[this].m_playPitchSound;
            if isHeard != wasHeard
                && let Some(name) = Object::getTemplate(w, w.me().idx()).getPerUnitSound(b"TurretMoveLoop")
            {
                soundKept(w, name, isHeard)
            }
            subMachineSleep = match stRet {
                Sleep(frames) => frames.min(UPDATE_SLEEP_FOREVER),
                // it's STATE_CONTINUE, STATE_SUCCESS, or STATE_FAILURE, any of which will probably require next frame
                _ => UPDATE_SLEEP_NONE,
            }
        }
        w[this].m_sleepUntil = now.wrapping_add(subMachineSleep);
        subMachineSleep
    }
}

/// What an AI asks and tells its turrets
#[members(Turrets)]
impl AIUpdateInterface {
    pub fn turret(w: &W, this: Ai, tur: WhichTurretType) -> Option<Turret> {
        w[this].m_turretAI.get(tur.0 as usize).copied().flatten().map(|it| w.mine(it))
    }
    pub fn setTurretTarget(w: &mut W, this: Ai, tur: WhichTurretType, target: Option<Target>, forceAttacking: bool) {
        if let Some(turret) = Self::turret(w, this, tur) {
            TurretAI::setTurretTarget(w, turret, target, forceAttacking)
        }
    }
    pub fn recenterTurret(w: &mut W, this: Ai, tur: WhichTurretType) {
        if let Some(turret) = Self::turret(w, this, tur) {
            TurretAI::recenterTurret(w, turret)
        }
    }
    pub fn setTurretEnabled(w: &mut W, this: Ai, tur: WhichTurretType, enabled: bool) {
        if let Some(turret) = Self::turret(w, this, tur) {
            TurretAI::setTurretEnabled(w, turret, enabled)
        }
    }
    pub fn isTurretInNaturalPosition(w: &W, this: Ai, tur: WhichTurretType) -> bool {
        Self::turret(w, this, tur).is_some_and(|turret| TurretAI::isTurretInNaturalPosition(w, turret))
    }
    /// True iff the turret that has this slot is trying to aim at the victim, BUT not yet pointing in the right dir.
    /// One that aims at somebody who is dead forgets him when it is asked.
    pub fn isWeaponSlotOnTurretAndAimingAtTarget(w: &mut W, this: Ai, wslot: WeaponSlotType, victim: Obj) -> bool {
        let turret = AIUpdateInterface::getWhichTurretForWeaponSlot(w, this.idx(), wslot).and_then(|tur| Self::turret(w, this, tur));
        let aims = turret.filter(|turret| w[*turret].m_turretStateMachine.m_currentState == AIM);
        aims.is_some_and(|turret| TurretAI::getTurretTarget(w, turret, true).is_some_and(|it| matches!(it, Target::Object(it) if it == victim)))
    }
}
