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

//! Translated to Rust and changed: of AIStates.cpp the attack with its machine: aim, fire, aim again, and to go after whoever is out of range or drives away. Whom a unit takes by itself stands in mood.rs, a turret in turretai.rs.
//!
//! The rows of an attack are the unit's, `AIAttackState`, whoever has begun it: the machine of the AI itself, or that of a guard, a hunt or an attack-move inside of it.

use crate::*;
use enums::*;
use math::basetype::{Coord3D, RTS};
use members::members;
use moving::PhysicsBehaviorMembers;
use object::{EXIT_MACHINE_WITH_FAILURE, *};
use weapons::{ObjectWeapons, WeaponMembers, isPossible};

const CHASE_TARGET: u32 = AttackStateMachine_StateType::CHASE_TARGET.0 as u32;
const APPROACH_TARGET: u32 = AttackStateMachine_StateType::APPROACH_TARGET.0 as u32;
const AIM_AT_TARGET: u32 = AttackStateMachine_StateType::AIM_AT_TARGET.0 as u32;
pub(crate) const FIRE_WEAPON: u32 = AttackStateMachine_StateType::FIRE_WEAPON.0 as u32;

type Attack = Mine<AIAttackState>;

/// What CHASE_TARGET and APPROACH_TARGET are for somebody
#[derive(Clone, Copy, PartialEq)]
enum Way {
    Mobile,
    /// He never leaves his place.
    Immobile,
    /// we're a rider on a mobile object, so we can't control our motion. just make bogus states that always fall back into "aim".
    Rider,
}

// The conditions of AttackStateMachine. They use the CONTINUE mode (not NEW) since we already have acquired the target.
type Conditions = &'static [(fn(&W, Attack) -> bool, u32)];
const NORMAL: Conditions = &[
    (outOfWeaponRange, CHASE_TARGET),
    (wantToSquishTarget, CHASE_TARGET),
    (|w, this| cannotPossiblyAttackObject(w, this, AbleToAttackType::ATTACK_CONTINUED_TARGET), EXIT_MACHINE_WITH_FAILURE),
];
const FORCED: Conditions = &[
    (outOfWeaponRange, CHASE_TARGET),
    (|w, this| cannotPossiblyAttackObject(w, this, AbleToAttackType::ATTACK_CONTINUED_TARGET_FORCED), EXIT_MACHINE_WITH_FAILURE),
    (wantToSquishTarget, CHASE_TARGET),
];
const POSITION: Conditions = &[(outOfWeaponRange, CHASE_TARGET)];

/// The states of AttackStateMachine. order matters: first state is the default state. The default is Aim rather than Approach so things that cannot move will be able to shoot things that are in range. Things that cannot move will
/// automatically FAILURE on approach state.
const fn states(conditions: Conditions, isObject: bool, way: Way) -> [State<AIAttackState>; 4] {
    const NOTHING: fn(&mut W, Attack, StateExitType) = |_, _, _| {};
    const fn approaches(id: u32) -> State<AIAttackState> {
        // This state will succeed when we have a useful weapon within range of victim, and fail if the victim is dead
        State {
            id,
            onEnter: approach::onEnter,
            update: approach::update,
            onExit: approach::onExit,
            success: AIM_AT_TARGET,
            failure: EXIT_MACHINE_WITH_FAILURE,
            conditions: &[],
        }
    }
    let chase = match way {
        // This state will pursue a target that is moving away from it. If it is not moving away, it will drop into the AIAttackApproachTarget state.
        Way::Mobile if isObject => State {
            id: CHASE_TARGET,
            onEnter: pursue::onEnter,
            update: pursue::update,
            onExit: pursue::onExit,
            success: APPROACH_TARGET,
            failure: APPROACH_TARGET,
            conditions: &[],
        },
        Way::Mobile => approaches(CHASE_TARGET),
        Way::Rider => {
            State { conditions: &[(isRiderInRange, AIM_AT_TARGET)], ..State::waits(CHASE_TARGET, EXIT_MACHINE_WITH_FAILURE, EXIT_MACHINE_WITH_FAILURE) }
        }
        // This state always instantly fails, so when immobile things transition here, we bail.
        Way::Immobile => State {
            id: CHASE_TARGET,
            onEnter: |_, _| Failure,
            update: |_, _| Failure,
            onExit: NOTHING,
            success: EXIT_MACHINE_WITH_FAILURE,
            failure: EXIT_MACHINE_WITH_FAILURE,
            conditions: &[],
        },
    };
    [
        // This state will succeed when we are aiming a useful weapon at the victim, and fail if the victim is dead.
        // (Exception: if the weapon is on a turret, we don't leave this state unless we get out of range.)
        State {
            id: AIM_AT_TARGET,
            onEnter: aim::onEnter,
            update: aim::update,
            onExit: aim::onExit,
            success: FIRE_WEAPON,
            failure: EXIT_MACHINE_WITH_FAILURE,
            conditions,
        },
        // Note that the fire state succeeds iff it is able to fire... it will "fail" if unable to fire. However, it may be unable to fire because the target object is already dead.
        State {
            id: FIRE_WEAPON,
            onEnter: fire::onEnter,
            update: fire::update,
            onExit: fire::onExit,
            success: AIM_AT_TARGET,
            failure: AIM_AT_TARGET,
            conditions,
        },
        chase,
        approaches(APPROACH_TARGET),
    ]
}
macro_rules! machines {
    ($($conditions:ident $isObject:literal $way:ident),*) => {
        [$(Machine {
            machine: |it| &it.m_attackMachine,
            machine_mut: |it| &mut it.m_attackMachine,
            states: { static STATES: [State<AIAttackState>; 4] = states($conditions, $isObject, Way::$way); &STATES },
        }),*]
    };
}
static MACHINES: [Machine<AIAttackState>; 9] = machines!(
    NORMAL true Mobile, NORMAL true Immobile, NORMAL true Rider,
    FORCED true Mobile, FORCED true Immobile, FORCED true Rider,
    POSITION false Mobile, POSITION false Immobile, POSITION false Rider
);
/// AttackStateMachine for this attack of this unit
fn machine(w: &W, this: Attack) -> &'static Machine<AIAttackState> {
    let it = &w[this];
    let row = if !it.m_isAttackingObject { 2 } else { it.m_isForceAttacking as usize };
    let column = match (it.m_canApproach, Object::isKindOf(w, w.me().idx(), KindOfType::KINDOF_IMMOBILE)) {
        (true, _) => Way::Mobile,
        (false, true) => Way::Immobile,
        (false, false) => Way::Rider,
    };
    &MACHINES[row * 3 + column as usize]
}

/// The AI of whose turn it is: only an AI has an attack.
fn myAI(w: &W) -> Ai {
    w.mine(w[w.me()].m_ai.expect("whoever attacks has an AI"))
}
fn setStatus(w: &mut W, bit: ObjectStatusTypes, set: bool) {
    let me = w.me();
    if w[me].testStatus(bit) != set {
        w[me].setStatus(bit, set)
    }
}
fn getGoalObject(w: &W, this: Attack) -> Option<Obj> {
    w.findObjectByID(w[this].m_attackMachine.m_goalObjectID)
}
/// StateMachine::isGoalObjectDestroyed
fn isGoalObjectDestroyed(w: &W, this: Attack) -> bool {
    w[this].m_attackMachine.m_goalObjectID != ObjectID::INVALID_ID && getGoalObject(w, this).is_none()
}
fn target(w: &W, this: Attack) -> Target {
    match getGoalObject(w, this) {
        Some(victim) => Target::Object(victim),
        None => Target::Pos(w[this].m_attackMachine.m_goalPosition),
    }
}
/// Hidden from who is after him
fn isHidden(w: &W, victim: Obj) -> bool {
    let him = &w[victim];
    him.testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED)
        && !him.testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED)
        && !him.testStatus(ObjectStatusTypes::OBJECT_STATUS_DISGUISED)
}
/// Where such a one is his attacker's side does not see, and his unit must not show it: it goes on to where he was seen last, and gives up there.
fn isOutOfSight(w: &W, victim: Obj) -> bool {
    let me = w.me().idx();
    rules(w).known
        && !Object::isKindOf(w, victim, KindOfType::KINDOF_IMMOBILE)
        && !Object::isKindOf(w, me, KindOfType::KINDOF_PROJECTILE)
        && Object::getControllingPlayer(w, me).is_some_and(|player| {
            let him = &w[player];
            him.m_playerType == PlayerType::PLAYER_HUMAN
                && Object_getShroudedStatus(w, victim, him.m_playerIndex).0 >= ObjectShroudStatus::OBJECTSHROUD_FOGGED.0
        })
}
/// The way to where he was seen last. False: it has ended.
fn goOnUnseen(w: &mut W, this: Attack) -> bool {
    let ai = myAI(w);
    aimTurret(w, this, None);
    own(w, this).m_waitingForPath || w[ai].m_hasPath || w[ai].m_waitingForPath
}
/// Does this weapon clear such a one away, a mine or a trap?
fn isClearing(w: &W, weapon: Idx<Weapon>, victim: Obj) -> bool {
    use KindOfType as K;
    let isTrap = [K::KINDOF_MINE, K::KINDOF_BOOBY_TRAP, K::KINDOF_DEMOTRAP].iter().any(|kind| Object::isKindOf(w, victim, *kind));
    isTrap && Weapon::template(w, weapon).m_damageType == DamageType::DAMAGE_DISARM
}
/// A closed fault: a plane flies on to a place that was looked for as for a tank. When it is told to shoot at the ground it looks for it anew at each click, and before a large building it is too near there for more than
/// one missile, and comes back for each of the others. Now it shoots as soon as its target is in range.
fn shootsFromWhereItIs(w: &W, target: Target) -> bool {
    let me = w.me().idx();
    let isFlying = w.isOptimized() && Object::isKindOf(w, me, KindOfType::KINDOF_AIRCRAFT) && Object::isAboveTerrain(w, me);
    let Some(weapon) = w[me].getCurrentWeapon().filter(|_| isFlying) else { return false };
    let least = Weapon::template(w, weapon).getMinimumAttackRange();
    let isLarge = |it: Obj| Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) && w[it].m_geometryInfo.getBoundingSphereRadius() > least;
    target.object().is_none_or(|it| least > 0.0 && isLarge(it))
}
fn isPlayerType(w: &W, kind: PlayerType) -> bool {
    Object::getControllingPlayer(w, w.me().idx()).is_some_and(|player| w[player].m_playerType == kind)
}

/// outOfWeaponRangeObject and outOfWeaponRangePosition: Return true if the machine's owner's current weapon's range cannot reach the goalObject.
fn outOfWeaponRange(w: &W, this: Attack) -> bool {
    isOutOfWeaponRange(w, getGoalObject(w, this), if w[this].m_isAttackingObject { None } else { Some(w[this].m_attackMachine.m_goalPosition) })
}
/// inWeaponRangeObject. A fault of the original: it asks for a victim also when he shoots at a place, and there is none. So he aims and gives up by turns until the machine has enough of it, and then does nothing.
fn isRiderInRange(w: &W, this: Attack) -> bool {
    if w.isOptimized() { !outOfWeaponRange(w, this) } else { !isOutOfWeaponRange(w, getGoalObject(w, this), None) }
}
pub fn isOutOfWeaponRange(w: &W, victim: Option<Obj>, pos: Option<Coord3D>) -> bool {
    let me = w.me().idx();
    let Some(weapon) = w[me].getCurrentWeapon() else { return false };
    let target = match (victim, pos) {
        (_, Some(pos)) => Target::Pos(pos),
        (Some(victim), None) => Target::Object(victim),
        _ => return false,
    };
    // A weapon with leech range temporarily has unlimited range and is locked onto its target.
    if target.object().is_some() && w[weapon].m_leechWeaponRangeActive {
        return false;
    }
    if !Weapon::isTargetWithinAttackRange(w, weapon, me, target) {
        return true;
    }
    // brutal special case for stinger soldiers, who generally don't have locomotors, but are still on the ground. Contained objects on the ground -- garrisoned buildings for example!
    let isOnGround = AIUpdateInterface::isDoingGroundMovement(w, myAI(w))
        || Object::isKindOf(w, me, KindOfType::KINDOF_IMMOBILE)
        || Object::isKindOf(w, me, KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS)
        || w[me].m_containedBy.is_some_and(|it| Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) || !w[it].isAirborneTarget());
    // srj sez: at tiny ranges, isAttackViewBlockedByObstacle() can return false positives, so just skip it for contact weapons
    isOnGround && (target.object().is_none() || !Weapon::isContactWeapon(w, weapon)) && isViewBlocked(w, target)
}
/// Of who is on the ground: whether something stands between him and what he shoots at, unless that is in the air
pub(crate) fn isViewBlocked(w: &W, target: Target) -> bool {
    let me = w.me().idx();
    target.object().is_none_or(|victim| !Object::isSignificantlyAboveTerrain(w, victim))
        && Pathfinder_isAttackViewBlockedByObstacle(w, me, w[me].getPosition(), target.object(), &target.pos(w))
}
/// I can only decide to crush-attack if I am attacking with a turreted weapon.
fn wantToSquishTarget(w: &W, this: Attack) -> bool {
    let me = w.me().idx();
    let Some(victim) = getGoalObject(w, this) else { return false };
    rules(w).TheAIData.m_aiCrushesInfantry
        && w[victim].m_containedBy.is_none() // can't crush guys in buildings or vehicles.
        && isPlayerType(w, PlayerType::PLAYER_COMPUTER)
        && AIUpdateInterface::getWhichTurretForCurWeapon(w, myAI(w).idx()).is_some()
        && Object::canCrushOrSquish(w, me, victim, CrushSquishTestType::TEST_CRUSH_OR_SQUISH)
        && !Object::isKindOf(w, me, KindOfType::KINDOF_DONT_AUTO_CRUSH_INFANTRY)
}
/// Return true if the machine's owner's cannot attack in any way
fn cannotPossiblyAttackObject(w: &W, this: Attack, attackType: AbleToAttackType) -> bool {
    let me = w.me().idx();
    let Some(victim) = getGoalObject(w, this) else { return false };
    !Object::isAbleToAttack(w, me) || !isPossible(Object::getAbleToAttackSpecificObject(w, me, attackType, Some(victim), w[myAI(w)].m_lastCommandSource))
}

/// AIUpdateInterface::addTargeter: hardly anybody wants to know.
pub(crate) fn addTargeter(w: &mut W, victim: Obj, add: bool) {
    if w[victim].m_ai.is_some_and(|ai| AIInterface::countsTargeters(w, ai)) {
        let me = w.getID(w.me().idx());
        tellAI(w, victim, move |w, ai| AIInterface::addTargeter(w, ai, me, add))
    }
}
pub(crate) fn isTemporarilyPreventingAimSuccess(w: &W, victim: Option<Obj>) -> bool {
    victim.and_then(|it| w[it].m_ai).is_some_and(|ai| AIInterface::isTemporarilyPreventingAimSuccess(w, ai))
}

/// Returns true if we can pursue the unit. Requires that: 1. We are faster than the other unit. 2. The other unit is moving. 3. The other unit is moving away from us.
fn canPursue(w: &W, weapon: Idx<Weapon>, victim: Obj) -> bool {
    let (me, ai) = (w.me().idx(), myAI(w));
    // This state is only used if the target is moving away from us, and has physics. Have to have a turret to pursue.
    let (Some(physics), Some(_)) = (w[victim].m_physics, AIUpdateInterface::getWhichTurretForCurWeapon(w, ai.idx())) else { return false };
    // Always pursue if we can squish.
    if rules(w).TheAIData.m_aiCrushesInfantry
        && isPlayerType(w, PlayerType::PLAYER_COMPUTER)
        && Object::canCrushOrSquish(w, me, victim, CrushSquishTestType::TEST_CRUSH_OR_SQUISH)
    {
        return true;
    }
    // Don't chase it if we are already too close.
    if Weapon::isTooClose(w, weapon, me, victim) {
        return false;
    }
    let (ourMaxSpeed, victimSpeed) = (AIUpdateInterface::getCurLocomotorSpeed(w, ai), PhysicsBehavior::getForwardSpeed2DOf(w, victim, physics));
    // we can't catch them. They aren't moving very fast, so don't chase.
    if victimSpeed >= ourMaxSpeed || victimSpeed < ourMaxSpeed / 10.0 {
        return false;
    }
    let (his, mine) = (w[victim].getPosition(), w[me].getPosition());
    let (dx, dy, victimVector) = (his.x - mine.x, his.y - mine.y, w[victim].getUnitDirectionVector2D());
    dx * victimVector.x + dy * victimVector.y >= 0.0 // less: they are moving towards us.
}

/// For pathfinding purposes, only care about 2d pos: whether two places are logically the same as seen from where we are.
fn isSamePosition(ourPos: &Coord3D, prevTargetPos: &Coord3D, curTargetPos: &Coord3D) -> bool {
    internalMoveTo::isSamePosition(ourPos, prevTargetPos, curTargetPos)
}
/// What CHASE_TARGET or APPROACH_TARGET, in which he is, remembers. An attack on a place has the approach twice, as in the C++: as each of the two.
fn own<'a>(w: &'a W, this: Attack) -> &'a AIAttackApproachTargetState {
    let state = &w[this];
    if state.m_attackMachine.m_currentState == CHASE_TARGET { &state.m_pursue } else { &state.m_approach }
}
fn own_mut<'a>(w: &'a mut W, this: Attack) -> &'a mut AIAttackApproachTargetState {
    let state = &mut w[this];
    if state.m_attackMachine.m_currentState == CHASE_TARGET { &mut state.m_pursue } else { &mut state.m_approach }
}
/// What AIInternalMoveToState remembers of an approach or a pursuit
fn memory<'a>(w: &'a mut W<'_>, ai: Ai) -> &'a mut AIInternalMoveToState {
    let attack: Attack = attackOf(w, ai);
    own_mut(w, attack)
}
pub(crate) fn attackOf(w: &W, ai: Ai) -> Attack {
    w.mine(w[ai].m_attackState.expect("a unit gets it when it is made"))
}
/// The turret looks at the victim on the way there; on the first way it takes whoever comes near.
fn aimTurret(w: &mut W, this: Attack, target: Option<Target>) {
    let ai = myAI(w);
    if let Some(tur) = AIUpdateInterface::getWhichTurretForCurWeapon(w, ai.idx()) {
        let isForceAttacking = w[this].m_isForceAttacking;
        AIUpdateInterface::setTurretTarget(w, ai, tur, target, isForceAttacking)
    }
}
fn takeWhoeverComesNear(w: &mut W, this: Attack) {
    let ai = myAI(w);
    if AIUpdateInterface::getWhichTurretForCurWeapon(w, ai.idx()).is_some()
        && let Some(temporaryTarget) = AIUpdateInterface::getNextMoodTarget(w, ai, true, false)
    {
        aimTurret(w, this, Some(Target::Object(temporaryTarget)))
    }
}

/// AIAttackApproachTargetState
mod approach {
    use super::*;
    const CLASS: MoveTo = MoveTo { memory, computePath: |w, ai, _| computePath(w, attackOf(w, ai)) };

    pub fn onEnter(w: &mut W, this: Attack) -> StateReturn {
        let (me, ai) = (w.me().idx(), myAI(w));
        // urg. hacky. if we are a projectile, turn on precise z-pos.
        if Object::isKindOf(w, me, KindOfType::KINDOF_PROJECTILE) {
            AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| loco.setFlag(Locomotor_LocoFlag::PRECISE_Z_POS, true));
        }
        if isGoalObjectDestroyed(w, this) {
            return Success; // Already killed victim.
        }
        own_mut(w, this).m_prevVictimPos = Coord3D::default();
        own_mut(w, this).m_approachTimestamp = frames(w, AIAttackApproachTargetState_MIN_RECOMPUTE_TIME).wrapping_neg();

        // See if we're close enough.
        let victim = getGoalObject(w, this);
        if let Some(victim) = victim {
            if isOutOfSight(w, victim) {
                return Failure;
            }
            let Some(weapon) = w[me].getCurrentWeapon() else { return Failure };
            if Weapon::isWithinAttackRange(w, weapon, me, victim)
                && !(AIUpdateInterface::isDoingGroundMovement(w, ai) && isViewBlocked(w, Target::Object(victim)))
            {
                return Success;
            }
            // Check here:  If we are a player, and we got to this state via an ai command (ie we auto-acquired), we don't want to chase the unit. isAllowedToChase is set when we are in a deploy and attack state (troop crawler).
            // Kris (July 2003): If we are retaliating... don't fail out!
            if !w[ai].isInState(AIStateType::AI_GUARD_RETALIATE) {
                if isPlayerType(w, PlayerType::PLAYER_HUMAN) {
                    if w[ai].m_lastCommandSource == CommandSourceType::CMD_FROM_AI && !w[ai].m_allowedToChase && !Weapon::isContactWeapon(w, weapon) {
                        return Failure;
                    }
                } else if !RTS::GENERALS() && isAircraftNotToChase(w, ai, victim) {
                    return Failure;
                }
            }
            if canPursue(w, weapon, victim) {
                return Success; // break out, and do the pursuit state.
            }
        } else if !RTS::GENERALS() {
            // Attacking a position.  For a varitey of reasons, we need to destroy any existing path or we spin. jba. [8/25/2003]
            AIUpdateInterface::destroyPath(w, ai)
        }
        // If we have a turret, start aiming.
        let aimAt = target(w, this);
        aimTurret(w, this, if w[this].m_isAttackingObject { victim.map(Target::Object) } else { Some(aimAt) });

        // find a good spot to shoot from
        if !computePath(w, this) {
            return Failure;
        }
        if RTS::GENERALS() {
            return internalMoveTo::onEnter(w, ai, &CLASS);
        }
        own_mut(w, this).m_adjustDestinations = false;
        let ret = internalMoveTo::onEnter(w, ai, &CLASS);
        own_mut(w, this).m_adjustDestinations = true;
        ret
    }
    /// Computer player.  Don't chase aircraft, unless we're hunting. jba [8/27/2003]
    fn isAircraftNotToChase(w: &W, ai: Ai, victim: Obj) -> bool {
        !w[ai].isInState(AIStateType::AI_HUNT) && Object::isKindOf(w, victim, KindOfType::KINDOF_AIRCRAFT) && w[victim].isAirborneTarget()
    }

    pub fn onExit(w: &mut W, this: Attack, status: StateExitType) {
        let (me, ai) = (w.me(), myAI(w));
        internalMoveTo::onExit(w, ai, status, &CLASS);
        w[ai].m_ignoreObstacleID = ObjectID::INVALID_ID;
        // Per JohnA, this state should not be calling ai->destroyPath, because we can have spastic users that click the target repeadedly. This will prevent the unit from stuttering for said spastic users.
        // urg. hacky. if we are a projectile, reset precise z-pos.
        if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_PROJECTILE) {
            AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| loco.setFlag(Locomotor_LocoFlag::PRECISE_Z_POS, false));
        }
        if AIUpdateInterface::isDoingGroundMovement(w, ai) {
            let (goal, pos) = (own(w, this).m_goalPosition, *w[me].getPosition());
            let (dx, dy) = (goal.x - pos.x, goal.y - pos.y);
            // We are doing accurate ground movement, so make sure we end exactly at the goal. 0.125 is a double in the C++, and exact.
            if dx * dx + dy * dy < PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F * 0.125 {
                setPosition(w, &goal)
            }
        }
        own_mut(w, this).m_isInitialApproach = false // We only want to allow turreted things to fire at enemies during their first approach
    }

    pub fn update(w: &mut W, this: Attack) -> StateReturn {
        let me = w.me().idx();
        let mut code = updateInternal(w, this);
        // Basically, if the object is alive, we continue, in case the target moves. It could move (and so can we), so just continue & keep checking.
        if w[this].m_follow
            && w[this].m_isAttackingObject
            && let Some(victim) = getGoalObject(w, this)
            && Object::isMobile(w, me)
            && !Object::isKindOf(w, victim, KindOfType::KINDOF_IMMOBILE)
        {
            if code != Continue {
                own_mut(w, this).m_isInitialApproach = false
            }
            code = Continue
        }
        if own(w, this).m_isInitialApproach {
            takeWhoeverComesNear(w, this)
        }
        code
    }

    /// Compute a valid spot to fire our weapon from. Result in m_goalPosition. Return false if can't find a good spot.
    fn computePath(w: &mut W, this: Attack) -> bool {
        let (me, ai, now) = (w.me().idx(), myAI(w), w.getFrame());
        // if we're immobile we can't possibly approach the target
        if !Object::isMobile(w, me) {
            return false;
        }
        if own(w, this).m_waitingForPath {
            return true;
        }
        // In a large battle whoever is barred by others who stand there looks for a way around them (internalMoveTo::update), and that his victim stands still is no reason not to: soldiers stood behind their own tanks for ever.
        let isBarred = w.isOptimized() && own(w, this).m_blockedRepathTimestamp == now;
        let forceRepath = w[ai].m_isBlockedAndStuck || isBarred || !w[ai].m_hasPath && !w[ai].m_waitingForPath;
        // force minimum time between recomputation
        if !forceRepath && now.wrapping_sub(own(w, this).m_approachTimestamp) < frames(w, AIAttackApproachTargetState_MIN_RECOMPUTE_TIME) {
            return true;
        }
        own_mut(w, this).m_approachTimestamp = now;

        // if we have a goal object, move to it, otherwise move to goal position
        let Some(victim) = getGoalObject(w, this) else {
            let goal = w[this].m_attackMachine.m_goalPosition;
            let state = own_mut(w, this);
            state.m_stopIfInRange = false; // Attack position is used by missiles, and they hit the position.
            state.m_adjustDestinations = true;
            state.m_goalPosition = goal;
            if forceRepath {
                // must use computeAttackPath so that min ranges are considered.
                state.m_waitingForPath = true;
                AIUpdateInterface::requestAttackPath(w, ai, ObjectID::INVALID_ID, &goal)
            }
            return true; // fixed positions don't move.
        };
        if isOutOfSight(w, victim) {
            return goOnUnseen(w, this);
        }
        // if our victim's position hasn't changed, don't re-path
        let victimPos = *w[victim].getPosition();
        if !forceRepath && isSamePosition(w[me].getPosition(), &own(w, this).m_prevVictimPos, &victimPos) {
            return true;
        }
        let Some(weapon) = w[me].getCurrentWeapon() else { return false };
        // remember where we think our victim is, so if it moves, we can re-path
        own_mut(w, this).m_prevVictimPos = victimPos;
        if canPursue(w, weapon, victim) {
            return false; // break out, and do the pursuit state.
        }
        own_mut(w, this).m_adjustDestinations = true;
        if Weapon::isContactWeapon(w, weapon) {
            // Weapon is basically a contact weapon, so let the attacker pathfind into the target. We want to run into the target, and we don't want it to slow down.
            w[ai].m_ignoreObstacleID = w.getID(victim);
            w[ai].m_pathExtraDistance = 10.0 * PATHFIND_CELL_SIZE_F;
            own_mut(w, this).m_adjustDestinations = false
        }
        own_mut(w, this).m_goalPosition = victimPos;
        own_mut(w, this).m_waitingForPath = true;
        if RTS::GENERALS() && w[ai].m_isBlockedAndStuck {
            let adjusts = internalMoveTo::getAdjustsDestination(w, ai, &CLASS);
            AIUpdateInterface::requestPath(w, ai, &victimPos, adjusts);
            return true;
        }
        let (id, center) = (w.getID(victim), w[victim].m_geometryInfo.getCenterPosition(&victimPos));
        AIUpdateInterface::requestAttackPath(w, ai, id, &center);
        own_mut(w, this).m_stopIfInRange = false; // we have calculated a position to shoot from, so go there.
        true
    }

    fn updateInternal(w: &mut W, this: Attack) -> StateReturn {
        let (me, ai) = (w.me().idx(), myAI(w));
        if isGoalObjectDestroyed(w, this) {
            AIInterface::notifyVictimIsDead(w, ai);
            AIUpdateInterface::setCurrentVictim(w, ai, None);
            return Failure;
        }
        own_mut(w, this).m_stopIfInRange = !w[ai].m_isAttackPath;
        let (weapon, target) = (w[me].getCurrentWeapon(), target(w, this));
        let isSeen = target.object().is_none_or(|victim| !isOutOfSight(w, victim));
        let isInRange = isSeen && weapon.is_some_and(|weapon| Weapon::isTargetWithinAttackRange(w, weapon, me, target));
        if let Some(victim) = target.object() {
            if !RTS::GENERALS() && isPlayerType(w, PlayerType::PLAYER_COMPUTER) && isAircraftNotToChase(w, ai, victim) {
                return Failure;
            }
            // A closed fault: nobody goes near a mine that he cannot see, although he is told to clear it.
            if isHidden(w, victim) && !(w.isOptimized() && weapon.is_some_and(|weapon| isClearing(w, weapon, victim))) {
                return Failure; // If obj is stealthed, can no longer approach.
            }
            AIUpdateInterface::setCurrentVictim(w, ai, Some(victim));
            if isInRange && weapon.is_some_and(|weapon| Weapon::isContactWeapon(w, weapon)) {
                return Success;
            }
        }
        if !isSeen && !goOnUnseen(w, this) {
            return Failure;
        }
        if isInRange && shootsFromWhereItIs(w, target) {
            return Success;
        }
        if own(w, this).m_stopIfInRange && isInRange && !(AIUpdateInterface::isDoingGroundMovement(w, ai) && isViewBlocked(w, target)) {
            return Success;
        }
        // find a good spot to shoot from
        let isObject = target.object().is_some();
        if !computePath(w, this) {
            return if isObject { Success } else { Failure };
        }
        match internalMoveTo::update(w, ai, &CLASS) {
            Continue => Continue,
            // Always return state success, as state failure exits the attack. we may need to aim & do another approach if the target moved.  jba.
            _ if isObject => Success,
            code => code,
        }
    }
}

/// AIAttackPursueTargetState. If we return Success or Failure, we proceed to AIAttackApproachTargetState.
mod pursue {
    use super::*;
    const CLASS: MoveTo = MoveTo { memory, computePath: |w, ai, _| computePath(w, attackOf(w, ai)) };

    pub fn onEnter(w: &mut W, this: Attack) -> StateReturn {
        let (me, ai) = (w.me().idx(), myAI(w));
        // Projectiles go directly to AIAttackApproachTargetState. Already killed victim. only pursue objects - positions don't move.
        if Object::isKindOf(w, me, KindOfType::KINDOF_PROJECTILE) || isGoalObjectDestroyed(w, this) || !w[this].m_isAttackingObject {
            return Success;
        }
        w[this].m_pursue.m_adjustDestinations = false;
        // Check here:  If we are a player, and we got to this state via an ai command (ie we auto-acquired), we don't want to chase the unit. Kris (July 2003): If we are retaliating... don't succeed out!
        if !w[ai].isInState(AIStateType::AI_GUARD_RETALIATE)
            && isPlayerType(w, PlayerType::PLAYER_HUMAN)
            && w[ai].m_lastCommandSource == CommandSourceType::CMD_FROM_AI
        {
            return Success;
        }
        w[this].m_pursue.m_prevVictimPos = Coord3D::default();
        w[this].m_pursue.m_approachTimestamp = frames(w, AIAttackPursueTargetState_MIN_RECOMPUTE_TIME).wrapping_neg();

        let Some(victim) = getGoalObject(w, this) else { return Success }; // gotta have a victim.
        if isOutOfSight(w, victim) {
            return Success;
        }
        let Some(weapon) = w[me].getCurrentWeapon() else { return Failure };
        // we only pursue with turrets, as non-turreted weapons can't fire on the run.
        if !canPursue(w, weapon, victim) || AIUpdateInterface::getWhichTurretForCurWeapon(w, ai.idx()).is_none() {
            return Success;
        }
        // If we have a turret, start aiming.
        aimTurret(w, this, Some(Target::Object(victim)));
        // find a good spot to shoot from
        if !computePath(w, this) {
            return Success;
        }
        internalMoveTo::onEnter(w, ai, &CLASS)
    }
    pub fn onExit(w: &mut W, this: Attack, status: StateExitType) {
        let ai = myAI(w);
        internalMoveTo::onExit(w, ai, status, &CLASS);
        w[this].m_pursue.m_isInitialApproach = false // We only want to allow turreted things to fire at enemies during their first approach
    }
    pub fn update(w: &mut W, this: Attack) -> StateReturn {
        let code = updateInternal(w, this);
        if w[this].m_pursue.m_isInitialApproach {
            takeWhoeverComesNear(w, this)
        }
        code
    }

    fn computePath(w: &mut W, this: Attack) -> bool {
        let (me, ai, now) = (w.me().idx(), myAI(w), w.getFrame());
        // if we're immobile we can't possibly approach the target
        if !Object::isMobile(w, me) || w[ai].m_isBlockedAndStuck {
            return false;
        }
        if w[this].m_pursue.m_waitingForPath {
            return true;
        }
        let forceRepath = !w[ai].m_hasPath && !w[ai].m_waitingForPath;
        // force minimum time between recomputation
        if !forceRepath && now.wrapping_sub(w[this].m_pursue.m_approachTimestamp) < frames(w, AIAttackPursueTargetState_MIN_RECOMPUTE_TIME) {
            return true;
        }
        w[this].m_pursue.m_approachTimestamp = now;
        // if we have a goal object, move to it, otherwise fail & continue to AIAttackApproachTargetState
        let Some(victim) = getGoalObject(w, this) else { return false };
        if isOutOfSight(w, victim) {
            return goOnUnseen(w, this);
        }
        // if our victim's position hasn't changed, don't re-path
        let victimPos = *w[victim].getPosition();
        if !forceRepath && isSamePosition(w[me].getPosition(), &w[this].m_pursue.m_prevVictimPos, &victimPos) {
            return true;
        }
        if !w[me].getCurrentWeapon().is_some_and(|weapon| canPursue(w, weapon, victim)) {
            return false;
        }
        let state = &mut w[this];
        // remember where we think our victim is, so if it moves, we can re-path
        state.m_pursue.m_prevVictimPos = victimPos;
        state.m_pursue.m_adjustDestinations = true;
        state.m_pursue.m_goalPosition = victimPos;
        state.m_pursue.m_waitingForPath = true;
        AIUpdateInterface::requestPath(w, ai, &victimPos, false);
        w[this].m_pursue.m_stopIfInRange = false; // we have calculated a position to shoot from, so go there.
        true
    }

    fn updateInternal(w: &mut W, this: Attack) -> StateReturn {
        let (me, ai) = (w.me().idx(), myAI(w));
        if isGoalObjectDestroyed(w, this) {
            AIInterface::notifyVictimIsDead(w, ai);
            AIUpdateInterface::setCurrentVictim(w, ai, None);
            return Failure;
        }
        w[this].m_pursue.m_stopIfInRange = false;
        let Some(victim) = getGoalObject(w, this) else { return Failure };
        if isHidden(w, victim) {
            return Failure; // If obj is stealthed, can no longer pursue.
        }
        AIUpdateInterface::setCurrentVictim(w, ai, Some(victim));
        // find a good spot to shoot from
        if !computePath(w, this) {
            return Failure;
        }
        if internalMoveTo::update(w, ai, &CLASS) != Continue {
            return Success; // Always return state success, as state failure exits the attack. we may need to aim & do another approach if the target moved.  jba.
        }
        if isOutOfSight(w, victim) {
            w[ai].m_desiredSpeed = FAST_AS_POSSIBLE;
            return if goOnUnseen(w, this) { Continue } else { Failure };
        }
        let Some(weapon) = w[me].getCurrentWeapon() else { return Failure };
        // We currently only pursue with a turret weapon.
        if AIUpdateInterface::getWhichTurretForCurWeapon(w, ai.idx()).is_none() {
            return Success;
        }
        let to = Target::Object(victim);
        let viewBlocked = AIUpdateInterface::isDoingGroundMovement(w, ai) && isViewBlocked(w, to);
        match w[victim].m_physics {
            Some(physics) if !viewBlocked && Weapon::isWithinAttackRange(w, weapon, me, victim) => {
                // If we have a turret, start aiming.
                aimTurret(w, this, Some(to));
                //  match speeds;
                w[this].m_pursue.m_isInitialApproach = false;
                let mut victimSpeed = PhysicsBehavior::getForwardSpeed2DOf(w, victim, physics);
                if Weapon::isGoalPosWithinAttackRange(w, weapon, me, w[me].getPosition(), to) {
                    victimSpeed *= 0.95
                }
                if Object::canCrushOrSquish(w, me, victim, CrushSquishTestType::TEST_CRUSH_OR_SQUISH) {
                    victimSpeed = FAST_AS_POSSIBLE
                }
                w[ai].m_desiredSpeed = victimSpeed
            }
            _ => w[ai].m_desiredSpeed = FAST_AS_POSSIBLE,
        }
        Continue
    }
}

/// AIAttackAimAtTargetState
mod aim {
    use super::*;

    pub fn onEnter(w: &mut W, this: Attack) -> StateReturn {
        let (source, sourceAI) = (w.me().idx(), myAI(w));
        let Some(weapon) = w[source].getCurrentWeapon() else { return Failure }; // can't happen.
        w[this].m_canTurnInPlace = AIUpdateInterface::getCurLocomotor(w, sourceAI).is_some_and(|loco| loco.template(w).m_minSpeed == 0.0);
        let (victim, to) = (getGoalObject(w, this), target(w, this));

        // If the object is garrisoning a building, then we want to force the object to move to the best fire point, check if it's in firing range, and if not move it back so another unit with longer range can!
        // The house gives the places: of two who want one the lot decides, and who has got none sees it by his range in the next step. non enclosing garrison containers do not use firepoints. Lorenzen, 6/11/03
        let contain = w[source]
            .m_containedBy
            .and_then(|it| w[it].m_contain)
            .filter(|it| RTS::GENERALS() || ContainModuleInterface::isEnclosingContainerFor(w, *it, source));
        if let Some(contain) = contain {
            let house = w[source].m_containedBy.unwrap_or(source);
            w.then(rank::CONTAIN, house, move |w| ContainModuleInterface::attemptBestFirePointPosition(w, contain, source, to))
        }
        // add ourself as a targeter BEFORE calling isTemporarilyPreventingAimSuccess().
        if let Some(victim) = victim {
            addTargeter(w, victim, true)
        }
        let aimAt = if w[this].m_isAttackingObject { victim.map(Target::Object) } else { Some(Target::Pos(w[this].m_attackMachine.m_goalPosition)) };
        let isForceAttacking = w[this].m_isForceAttacking;
        if AIUpdateInterface::areTurretsLinked(w, sourceAI.idx()) {
            // Order all turrets to attack.
            for tur in 0..MAX_TURRETS {
                AIUpdateInterface::setTurretTarget(w, sourceAI, WhichTurretType(tur as i32), aimAt, isForceAttacking)
            }
        } else if AIUpdateInterface::getWhichTurretForCurWeapon(w, sourceAI.idx()).is_some() {
            // Order specific turret to attack.
            aimTurret(w, this, aimAt)
        } else if contain.is_none()
            && Weapon::isContactWeapon(w, weapon)
            && Weapon::isTargetWithinAttackRange(w, weapon, source, to)
            && !isTemporarilyPreventingAimSuccess(w, victim)
        {
            // GS moved contact weapon check in here, because Success can never be given to a unit in this state using a turret to attack. Contact weapons don't aim.  They just go boom.  jba.
            return Success;
        }
        w[this].m_setLocomotor = false;
        setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IS_AIMING_WEAPON, true);
        Continue
    }

    pub fn onExit(w: &mut W, this: Attack, _: StateExitType) {
        // Tell the ai we are done moving, if we set the locomotor goal. Otherwise we already have an appropriate goal, and would "wiggle".
        if w[this].m_canTurnInPlace && w[this].m_setLocomotor {
            let ai = myAI(w);
            w[ai].setLocomotorGoalNone()
        }
        setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IS_AIMING_WEAPON, false)
    }

    /// Orient the machine's owner to face towards the given target
    pub fn update(w: &mut W, this: Attack) -> StateReturn {
        let (source, sourceAI) = (w.me().idx(), myAI(w));
        if !w[source].m_weaponSet.hasAnyWeapon() {
            return Failure;
        }
        let victim = getGoalObject(w, this);
        let isAttackingObject = w[this].m_isAttackingObject;
        if isAttackingObject && victim.is_none_or(|victim| w[victim].isEffectivelyDead()) {
            return Failure; // can't aim at dead things
        }
        if isAttackingObject && victim.is_some_and(|victim| isOutOfSight(w, victim)) {
            return Failure;
        }
        let to = match victim {
            Some(victim) if isAttackingObject => Target::Object(victim),
            _ => Target::Pos(w[this].m_attackMachine.m_goalPosition),
        };
        if let Some(tur) = AIUpdateInterface::getWhichTurretForCurWeapon(w, sourceAI.idx()) {
            aimTurret(w, this, Some(to));
            // if we have a turret, but it is incapable of turning, turn ourself. (gotta do this for units like the Comanche, which have fake "turrets" solely to allow for attacking-on-the-move...)
            // The Body can never return Success if the weapon is on the turret, or else we end up shooting the current weapon in the wrong direction.
            if AIUpdateInterface::getTurretTurnRate(w, sourceAI.idx(), tur) != 0.0 {
                return Continue;
            }
        }
        let pos = to.pos(w);
        let relAngle = getRelativeAngle2D(w, source, &pos);
        const REL_THRESH: Real = 0.035; // about 2 degrees. (getRelativeAngle2D is current only accurate to about 1.25 degrees)
        let weapon = w[source].getCurrentWeapon();
        let aimDelta = weapon.map_or(0.0, |weapon| Weapon::template(w, weapon).m_aimDelta);
        let aimDelta = if aimDelta < REL_THRESH { REL_THRESH } else { aimDelta };

        if !w[this].m_canTurnInPlace {
            w[sourceAI].setLocomotorGoalPositionExplicit(&pos)
        } else if relAngle.abs() > aimDelta {
            let desiredAngle = w[source].getOrientation() + relAngle;
            w[sourceAI].setLocomotorGoalOrientation(desiredAngle);
            w[this].m_setLocomotor = true
        }
        if relAngle.abs() < aimDelta {
            // add ourself as a targeter BEFORE calling isTemporarilyPreventingAimSuccess().
            // we do this every time thru, just in case we get into a squabble with our turret-ai over whether or not we are a targeter... (srj)
            if let Some(victim) = victim {
                addTargeter(w, victim, true)
            }
            return if isTemporarilyPreventingAimSuccess(w, victim) { Continue } else { Success };
        }
        // We are contained by something (transport, building). This means we can't actually move to the location and if we are firing on a specific target and that target is no longer in range,
        // then we need to abort the state so it can fire on other targets.
        if w[source].isDisabledByType(DisabledType::DISABLED_HELD) {
            let inRange = |weapon: Idx<Weapon>| {
                if RTS::GENERALS() { Weapon::isPosWithinAttackRange(w, weapon, source, &pos) } else { Weapon::isTargetWithinAttackRange(w, weapon, source, to) }
            };
            if !weapon.is_some_and(inRange) {
                return Failure;
            }
        }
        Continue
    }
}

/// NotifyWeaponFiredInterface: whoever has a machine with AIAttackFireWeaponState in it: an attack, and a turret
pub(crate) trait NotifyWeaponFired: world::Class {
    fn machine(w: &W, this: Mine<Self>) -> &'static Machine<Self>;
    fn isAttackingObject(w: &W, this: Mine<Self>) -> bool;
    fn isWeaponSlotOkToFire(w: &W, this: Mine<Self>, wslot: WeaponSlotType) -> bool;
    fn getOriginalVictimPos(w: &W, this: Mine<Self>) -> Option<Coord3D>;
    fn notifyFired(w: &mut W, this: Mine<Self>);
    fn notifyNewVictimChosen(w: &mut W, this: Mine<Self>, victim: Obj);
}
impl NotifyWeaponFired for AIAttackState {
    fn machine(w: &W, this: Attack) -> &'static Machine<Self> {
        machine(w, this)
    }
    fn isAttackingObject(w: &W, this: Attack) -> bool {
        w[this].m_isAttackingObject
    }
    fn isWeaponSlotOkToFire(_: &W, _: Attack, _: WeaponSlotType) -> bool {
        true
    }
    fn getOriginalVictimPos(w: &W, this: Attack) -> Option<Coord3D> {
        Some(w[this].m_originalVictimPos)
    }
    fn notifyFired(_: &mut W, _: Attack) {}
    fn notifyNewVictimChosen(w: &mut W, this: Attack, victim: Obj) {
        // do NOT update m_originalVictimPos here. It's a new victim, not the original!
        let ai = myAI(w);
        setOuterGoalObject(w, ai, Some(victim));
        machine(w, this).setGoalObject(w, this, Some(victim))
    }
}

/// AIAttackFireWeaponState
pub(crate) mod fire {
    use super::*;

    /// Start firing.
    pub fn onEnter<T: NotifyWeaponFired>(w: &mut W, this: Mine<T>) -> StateReturn {
        let (me, ai) = (w.me().idx(), myAI(w));
        // Passive stuff will approach but not attack, so we check here (after approach is complete)
        if !AIUpdateInterface::isActionOk(w, ai.idx(), MoodMatrixAction::MM_Action_Attack) {
            return Failure;
        }
        let victim = T::machine(w, this).getGoalObject(w, this);
        if let (Some(victim), Some(team)) = (victim, w[me].m_team)
            && Team::getTemplateInfo(w, team).m_attackCommonTarget
        {
            w.then(rank::ORDER, me, move |w| {
                if Team_getTeamTargetObject(w, team).is_none() {
                    Team_setTeamTargetObject(w, team, Some(victim))
                }
            })
        }
        setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IS_FIRING_WEAPON, true);
        Object::preFireCurrentWeapon(w, victim);
        Continue
    }

    /// Fire the owner's weapon once and exit.
    pub fn update<T: NotifyWeaponFired>(w: &mut W, this: Mine<T>) -> StateReturn {
        let (me, machine, isAttackingObject) = (w.me().idx(), T::machine(w, this), T::isAttackingObject(w, this));
        let victim = machine.getGoalObject(w, this);
        // if our target is dead, go ahead and stop.
        if isAttackingObject && victim.is_none_or(|victim| w[victim].isEffectivelyDead()) {
            return Failure;
        }
        let Some(weapon) = w[me].getCurrentWeapon() else { return Failure };
        match Weapon::getStatus(w, weapon) {
            WeaponStatus::PRE_ATTACK => return Continue,
            WeaponStatus::READY_TO_FIRE => {}
            _ => return Failure,
        }
        // this is the weird case where we have multi turrets, and turret 'a' wants to fire, but someone has changed the current weapon to be one not on him.
        // rather than addressing the situation, we just punt and wait for it to clear up on its own.
        if !T::isWeaponSlotOkToFire(w, this, w[weapon].m_wslot) {
            return Failure;
        }
        if let Some(victim) = victim.filter(|_| isAttackingObject && w.isOptimized()) {
            // A closed fault: see TurretAI's aim. Another weapon may have been taken since the turret has aimed at somebody of its own choice.
            let isForOthers = AIStateMachine::getGoalObject(w, myAI(w).idx()) != Some(victim) && !Weapon::isMadeFor(w, weapon, victim);
            // A closed fault: whoever drives away while the other one sets off is not harmed, and yet the shot is used up. A car bomb has only the one, and stands there for ever.
            let t = Weapon::template(w, weapon);
            let isGone = !t.getAutoReloadsClip() && !t.m_leechRangeWeapon && !Weapon::isWithinAttackRange(w, weapon, me, victim);
            if isForOthers || isGone {
                return Failure;
            }
        }
        // must adjust the state BEFORE calling fireWeapon, for FX to work correctly...
        Object::setFiringConditionForCurrentWeapon(w);
        match victim {
            Some(victim) if isAttackingObject => {
                Object::fireCurrentWeapon(w, Target::Object(victim));
                // Before he looks for the next one: of those he takes only whom he can see.
                setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IGNORING_STEALTH, false);
                // The original goes on reading here: has the shot killed him, then who is next? That is known when all shots of this frame have been counted.
                w.again(move |w| chooseNextVictim(w, this, victim, weapon))
            }
            _ => {
                let to = Target::Pos((machine.machine)(&w[this]).m_goalPosition);
                if AIUpdateInterface::areTurretsLinked(w, myAI(w).idx()) {
                    // it doesn't matter which weapon slot is locked: we're firing with all barrels
                    for weapon in w[me].m_weaponSet.m_weapons.into_iter().flatten() {
                        let weapon = w.mine(weapon);
                        Object::fireOneWeapon(w, weapon, to)
                    }
                } else {
                    Object::fireCurrentWeapon(w, to);
                }
            }
        }
        // clear this, just in case.
        setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IGNORING_STEALTH, false);
        T::notifyFired(w, this);
        Success
    }

    /// The rest of AIAttackFireWeaponState::update: whoever has killed his victim, and may go on, takes the closest one of the same player around the place where the first one stood.
    fn chooseNextVictim<T: NotifyWeaponFired>(w: &mut W, this: Mine<T>, victim: Obj, weapon: Idx<Weapon>) {
        let (me, ai, machine) = (w.me().idx(), myAI(w), T::machine(w, this));
        // The attack may have been transferred to another object, as from a building to the hole that it leaves.
        let currentVictim = w.findObjectByID(w[ai].m_currentVictimID);
        if !RTS::GENERALS() && currentVictim != Some(victim) {
            machine.setGoalObject(w, this, currentVictim)
        }
        let continueRange = Weapon::template(w, weapon).m_continueAttackRange;
        let him = &w[victim];
        let isDone = him.isDestroyed()
            || him.isEffectivelyDead()
            || Object::isKindOf(w, victim, KindOfType::KINDOF_MINE) && him.testStatus(ObjectStatusTypes::OBJECT_STATUS_MASKED);
        if continueRange <= 0.0 || !isDone {
            return;
        }
        // note that we look around originalVictimPos, *not* the current victim's pos.
        let Some(around) = T::getOriginalVictimPos(w, this) else { return };
        // note that it is important to use getLastCommandSource here; this allows dozers that were ordered to clear mines by the human to continue to autoacquire, but not if they were ordered by ai.
        let (lastCmdSource, his) = (w[ai].m_lastCommandSource, Object::getPlayerIndex(w, victim));
        let next = getClosestObject(w, Around::Pos(around), continueRange, DistanceCalculationType::FROM_CENTER_2D, |it| {
            Object::getPlayerIndex(w, it) == his
                && w[it].isOffMap() == w[me].isOffMap()
                && isPossible(Object::getAbleToAttackSpecificObject(w, me, AbleToAttackType::ATTACK_NEW_TARGET, Some(it), lastCmdSource))
        });
        if let Some((next, _)) = next {
            machine.setGoalObject(w, this, Some(next));
            T::notifyNewVictimChosen(w, this, next)
        }
    }

    pub fn onExit<T: NotifyWeaponFired>(w: &mut W, _: Mine<T>, _: StateExitType) {
        setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IS_FIRING_WEAPON, false);
        setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IGNORING_STEALTH, false);
        // this can occur if we start a preattack (eg, bayonet) and the target moves out range before we can actually "fire"...
        // leaving us thinking we're still "pre attacking". cancel this state to avoid confusion. (srj)
        if let Some(weapon) = w[w.me()].getCurrentWeapon()
            && Weapon::getStatus(w, weapon) == WeaponStatus::PRE_ATTACK
        {
            let weapon = w.mine(weapon);
            w[weapon].m_whenPreAttackFinished = 0
        }
    }
}

/// getMachine: the machine of which the attack is a state. That is the AI's own, or the one inside its present state.
pub(crate) fn outerGoal(w: &W, ai: Ai) -> (ObjectID, Coord3D) {
    let states = AIStateMachine::states(w, ai);
    let machine = if w[states].m_hasMachine { &w[states].m_machine } else { &w[ai].m_stateMachine };
    (machine.m_goalObjectID, machine.m_goalPosition)
}
fn setOuterGoalObject(w: &mut W, ai: Ai, obj: Option<Obj>) {
    let states = AIStateMachine::states(w, ai);
    if !w[states].m_hasMachine {
        return AIStateMachine::setGoalObject(w, ai, obj);
    }
    let goal = obj.map(|obj| (w.getID(obj), *w[obj].getPosition()));
    let machine = &mut w[states].m_machine;
    if !machine.m_locked {
        machine.m_goalObjectID = goal.map_or(ObjectID::INVALID_ID, |it| it.0);
        machine.m_goalPosition = goal.map_or(machine.m_goalPosition, |it| it.1)
    }
}
/// friend_setGoalObject: of the AI's own machine, also while a state holds it
fn forgetGoal(w: &mut W, ai: Ai) {
    friend_setGoalObject(w, ai, None)
}
pub(crate) fn friend_setGoalObject(w: &mut W, ai: Ai, obj: Option<Obj>) {
    let locked = std::mem::take(&mut w[ai].m_stateMachine.m_locked);
    AIStateMachine::setGoalObject(w, ai, obj);
    w[ai].m_stateMachine.m_locked = locked
}

#[members]
impl AIAttackState {
    /// What a saved game does not say of an attack
    pub fn loadPostProcess(w: &mut W, this: Attack) {
        if !w[this].m_isActive {
            return;
        }
        let (me, ai) = (w.me().idx(), myAI(w));
        // What kind of attack it is only the state says in which he is.
        let (follow, isAttackingObject, isForceAttacking) = match AIStateType(w[ai].m_stateMachine.m_currentState as i32) {
            AIStateType::AI_ATTACK_POSITION => (false, false, false),
            AIStateType::AI_FORCE_ATTACK_OBJECT => (false, true, true),
            AIStateType::AI_ATTACK_AND_FOLLOW_OBJECT => (true, true, false),
            _ => (false, true, false),
        };
        let state = &mut w[this];
        (state.m_follow, state.m_isAttackingObject, state.m_isForceAttacking) = (follow, isAttackingObject, isForceAttacking);
        for way in [&mut state.m_approach, &mut state.m_pursue] {
            (way.m_follow, way.m_isAttackingObject) = (follow, isAttackingObject)
        }
        if let Some(victim) = w.findObjectByID(outerGoal(w, ai).0) {
            w[this].m_victimTeam = w[victim].m_team
        }
        // What the constructors of the four states say: all others attack an object.
        let state = AIStateType(w[ai].getCurrentStateID() as i32);
        let attack = &mut w[this];
        attack.m_isAttackingObject = state != AIStateType::AI_ATTACK_POSITION;
        attack.m_isForceAttacking = state == AIStateType::AI_FORCE_ATTACK_OBJECT;
        attack.m_follow = state == AIStateType::AI_ATTACK_AND_FOLLOW_OBJECT;
        w[this].m_lockedWeaponOnEnter = w[me].getCurrentWeapon().filter(|_| w[me].m_weaponSet.isCurWeaponLocked())
    }
    /// Begin an attack on the machine's goal object. To do this complex behavior, instantiate another state machine as a "sub-machine" of the attack state.
    pub fn onEnter(w: &mut W, this: Attack) -> StateReturn {
        let (source, ai) = (w.me(), myAI(w));
        // if we are in sleep mode, we will not attack
        if !AIUpdateInterface::isActionOk(w, ai.idx(), MoodMatrixAction::MM_Action_Attack) {
            return Success;
        }
        // Don't allow units under construction to attack! This is an extra check to mitigate cheats.
        if !RTS::GENERALS() && w[source].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            return Failure;
        }
        // if all of our weapons are out of ammo, can't attack. (this can happen for units which never auto-reload, like the Raptor)
        if Self::hasNothingToFire(w) {
            return Failure;
        }
        let isAttackingObject = w[this].m_isAttackingObject;
        let state = &mut w[this];
        let begins = AIAttackApproachTargetState { m_follow: state.m_follow, m_isAttackingObject: isAttackingObject, ..Default::default() };
        (state.m_approach, state.m_pursue) = (begins.clone(), begins);
        state.m_attackMachine = StateMachine { m_defaultStateID: AIM_AT_TARGET, ..Default::default() };
        state.m_isActive = true;
        w[this].m_beganIn = w.getFrame();

        // tell the attack machine who the victim of the attack is
        let (goalID, goalPos) = outerGoal(w, ai);
        if isAttackingObject {
            let victim = w.findObjectByID(goalID).filter(|victim| !w[*victim].isEffectivelyDead());
            let Some(victim) = victim else {
                AIInterface::notifyVictimIsDead(w, ai);
                return Failure; // we have nothing to attack!
            };
            let (team, pos) = (w[victim].m_team, *w[victim].getPosition());
            (w[this].m_victimTeam, w[this].m_originalVictimPos) = (team, pos);
            machine(w, this).setGoalObject(w, this, Some(victim))
        } else {
            let state = &mut w[this];
            (state.m_attackMachine.m_goalPosition, state.m_originalVictimPos) = (goalPos, goalPos)
        }
        // Something can happen to make none of our weapons work.  Return failure, or we will start shooting our Primary (default pick) regardless of legality.
        if !Self::chooseWeapon(w) && !RTS::GENERALS() {
            return Failure;
        }
        let curWeapon = w[source].getCurrentWeapon();
        if let Some(weapon) = curWeapon.map(|weapon| w.mine(weapon)) {
            w[weapon].m_maxShotCount = NO_MAX_SHOTS_LIMIT;
            // icky special case for ignoring stealth units we might be targeting, that are currently stealthed. (srj)
            if Weapon::template(w, weapon.idx()).m_continueAttackRange > 0.0 {
                setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IGNORING_STEALTH, true)
            }
        }
        let isLocked = w[source].m_weaponSet.isCurWeaponLocked();
        w[this].m_lockedWeaponOnEnter = if isLocked { curWeapon } else { None };

        let result = machine(w, this).initDefaultState(w, this);
        if result == Continue {
            setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING, true);
            w[source].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_ATTACKING, true)
        }
        result
    }
    fn hasNothingToFire(w: &W) -> bool {
        let me = w.me().idx();
        Object::isOutOfAmmo(w, me) && !Object::isKindOf(w, me, KindOfType::KINDOF_PROJECTILE)
    }

    pub fn onExit(w: &mut W, this: Attack, _: StateExitType) {
        if std::mem::replace(&mut w[this].m_isActive, false) {
            machine(w, this).clear(w, this)
        }
        for bit in [
            ObjectStatusTypes::OBJECT_STATUS_IS_FIRING_WEAPON,
            ObjectStatusTypes::OBJECT_STATUS_IS_AIMING_WEAPON,
            ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING,
            ObjectStatusTypes::OBJECT_STATUS_IGNORING_STEALTH,
        ] {
            setStatus(w, bit, false)
        }
        let (me, ai) = (w.me(), myAI(w));
        w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_ATTACKING, false);
        Object::clearLeechRangeModeForAllWeapons(w);
        AIUpdateInterface::setCurrentVictim(w, ai, None);
        for tur in 0..MAX_TURRETS {
            AIUpdateInterface::setTurretTarget(w, ai, WhichTurretType(tur as i32), None, false)
        }
        forgetGoal(w, ai)
    }

    /// Execute one frame of "attack enemy" behavior.
    pub fn update(w: &mut W, this: Attack) -> StateReturn {
        // He drives and turns in each step, but what he decides he decides 30 times a second.
        if !beginsFrame(w, w[this].m_beganIn) {
            return Continue;
        }
        let (me, ai) = (w.me().idx(), myAI(w));
        // if all of our weapons are out of ammo, can't attack.
        if Self::hasNothingToFire(w) {
            return Failure;
        }
        if w[this].m_isAttackingObject {
            let victim = w.findObjectByID(outerGoal(w, ai).0).filter(|victim| !w[*victim].isEffectivelyDead());
            let Some(victim) = victim else {
                AIInterface::notifyVictimIsDead(w, ai);
                return Success; // my, that was easy
            };
            AIUpdateInterface::setCurrentVictim(w, ai, Some(victim));
            // The team of the victim has changed since we began attacking it. Evaluate whether or not we should keep attacking it: also a recently de-garrisoned building has lost its ability to attack.
            // order matters: we want to know if I consider it to be an enemy, not vice versa
            if w[victim].m_team != w[this].m_victimTeam && Object::getRelationship(w, me, victim) != Relationship::ENEMIES {
                forgetGoal(w, ai);
                let id = w.getID(victim);
                if let Some(team) = w[me].m_team.filter(|team| w[*team].m_commonAttackTarget == id) {
                    w.then(rank::ORDER, me, move |w| Team_setTeamTargetObject(w, team, None))
                }
                AIInterface::notifyVictimIsDead(w, ai); // well, not "dead", but longer attackable
                return Failure;
            }
            // Our parent machine has changed the goal.  We need to reset to the new goal.  jba.
            if getGoalObject(w, this) != Some(victim) {
                machine(w, this).setGoalObject(w, this, Some(victim))
            }
        }
        // re-evaluate our weapon choice every frame, so the sub-states don't have to.
        if !Self::chooseWeapon(w) && !RTS::GENERALS() {
            return Failure;
        }
        let curWeapon = w[me].getCurrentWeapon();
        // if we entered with a locked weapon (ie, a special weapon), then we will only keep attacking as long as that weapon remains the cur weapon... if anything ever changes that weapon, we exit attack mode immediately.
        if w[this].m_lockedWeaponOnEnter.is_some() && w[this].m_lockedWeaponOnEnter != curWeapon {
            return Failure;
        }
        // we've shot as many times as we are allowed to
        if curWeapon.is_none_or(|weapon| w[weapon].m_maxShotCount <= 0) {
            return Failure;
        }
        // If the attack state machine returns anything other than CONTINUE, it has finished. even if the sub-machine sleeps, we still need to be called every frame.
        dontSleep(machine(w, this).updateStateMachine(w, this))
    }

    fn chooseWeapon(w: &mut W) -> bool {
        let (me, ai) = (w.me(), myAI(w));
        let this = attackOf(w, ai);
        let victim = w.findObjectByID(outerGoal(w, ai).0);
        if w[this].m_isAttackingObject && victim.is_none() {
            return false;
        }
        let source = w[ai].m_lastCommandSource;
        let found = Object::chooseBestWeaponForTarget(w, me, victim, WeaponChoiceCriteria::PREFER_MOST_DAMAGE, source);
        // Check if we need to update because of the weapon choice switch.
        Object::adjustModelConditionForWeaponStatus(w);
        found
    }
}
