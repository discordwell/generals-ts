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

//! Translated to Rust and changed: MissileAIUpdate.cpp: a rocket: it leaves the muzzle, ignites, flies at its target or after it, and bursts.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, PI, RTS, sqr};
use math::matrix3d::Matrix3D;
use math::real::toInt;
use moving::{LocomotorMembers, PhysicsBehaviorMembers};
use object::*;
use weapons::{
    CountermeasuresBehavior, WeaponMembers, dieDetonated, fallsThroughBridge, handleProjectileDetonation, killsGarrison, macroArrival, macroArrives,
    shouldProjectileCollideWith,
};

fields! {
    #[derive(Clone)]
    pub struct MissileAIUpdate : AIUpdateInterface, version 6 (generals 4) {
        /// When firing uphill, we aim high to clear the brow of the hill.
        m_originalTargetPos: Coord3D, save(since 2);
        /// the behavior state of the missile
        m_state: MissileAIUpdate_MissileStateType = MissileAIUpdate_MissileStateType::PRELAUNCH, save;
        /// time of state change
        m_stateTimestamp: u32, save;
        /// if nonzero, how often we update our target pos
        m_nextTargetTrackTime: u32 = 0x7fffffff, save;
        /// ID of object that launched us (INVALID_ID if not yet launched)
        m_launcherID: ObjectID = ObjectID::INVALID_ID, save;
        /// ID of object that I am rocketing towards (INVALID_ID if not yet launched)
        m_victimID: ObjectID = ObjectID::INVALID_ID, save;
        /// if true, missile will explode on contact
        m_isArmed: bool, save;
        /// how long 'til we run out of fuel
        m_fuelExpirationDate: u32, save;
        /// when zero, ok to start turning
        m_noTurnDistLeft: Real, save;
        m_maxAccel: Real = 99999.0, save;
        /// weapon to fire at end (or null)
        m_detonationWeaponTmpl: WeaponTemplateRef, save;
        m_exhaustSysTmpl: ParticleSystemTemplateRef, save;
        /// Was I originally shot at a moving object?
        m_isTrackingTarget: bool, save;
        m_prevPos: Coord3D, save(since 3);
        m_extraBonusFlags: u32, save(since 4);
        /// our exhaust particle system (if any)
        m_exhaustID: ParticleSystemID = ParticleSystemID::INVALID_PARTICLE_SYSTEM_ID, save(since 4);
        /// The frame in which the missile will get distracted by decoy countermeasures.
        m_framesTillDecoyed: u32, save(since 5);
        /// if true, missile will not cause damage when it detonates. (Used for flares).
        m_noDamage: bool, save(since 5);
        /// No target, just shooting at a scattered position. Nobody sets it, also in the original, so a missile can be jammed more than once.
        m_isJammed: bool, save(since 6);
    }
}
class!(MissileAIUpdate = classes::MISSILE_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

type Missile = Mine<MissileAIUpdate>;
type State = MissileAIUpdate_MissileStateType;

const BIGNUM: Real = 99999.0;
const APPROACH_HEIGHT: Real = 10.0;

impl MissileAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let (now, this) = (w.getFrame(), own::<Self>(this));
            let pos = w.owner::<_, Object>(this).map(|me| *w[me].getPosition()).unwrap_or_default();
            w[this].m_noTurnDistLeft = data::<MissileAIUpdateModuleData>(w, this).m_initialDist;
            (w[this].m_stateTimestamp, w[this].m_prevPos) = (now, pos)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        projectile: Some(&ProjectileUpdateInterface {
            projectileLaunchAtObjectOrPosition: |w, this, launch| Self::launch(w, own(this), launch),
            projectileFireAtObjectOrPosition: |w, this, victim, pos, weapon, exhaust| Self::fire(w, own(this), victim, *pos, weapon, exhaust),
            projectileHandleCollision: |w, this, other| Self::handleCollision(w, own(this), other),
            projectileComesDown: |_, _| false,
            projectileIsArmed: |w, this| w[own::<Self>(this)].m_isArmed,
            projectileGetLauncherID: |w, this| w[own::<Self>(this)].m_launcherID,
            setFramesTillCountermeasureDiversionOccurs: |w, this, frames| w[own::<Self>(this)].m_framesTillDecoyed = w.getFrame() + frames,
            projectileNowJammed: |w, this| Self::nowJammed(w, own(this)),
        }),
        ..ModuleClass::of::<Self>()
    };

    fn switchToState(w: &mut W, this: Missile, s: State) {
        if w[this].m_state != s {
            (w[this].m_state, w[this].m_stateTimestamp) = (s, w.getFrame())
        }
    }
    /// How fast it may get and turn
    fn setLocomotor(w: &mut W, this: Missile, maxAcceleration: Real, maxTurnRate: Real) {
        AIUpdateInterface::withCurLocomotor(w, this.up(), |loco, _| (loco.m_maxAccel, loco.m_maxTurnRate) = (maxAcceleration, maxTurnRate));
    }

    /// projectileLaunchAtObjectOrPosition: Prepares the missile for launch via proper weapon-system channels
    fn launch(w: &mut Now, this: Idx<Self>, launch: &ProjectileLaunch) {
        let Some(obj) = w.owner::<_, Object>(this) else { return };
        let (launcherID, bonus) = (w.getID(launch.launcher), w[launch.launcher].m_weaponBonusCondition);
        let it = &mut w[this];
        (it.m_launcherID, it.m_extraBonusFlags) = (launcherID, bonus);
        Weapon::positionProjectileForLaunch(w, obj, Some(launch.launcher), launch.slot, launch.barrel);
        Self::fire(w, this, launch.victim, launch.victimPos, launch.detWeap, launch.exhaust)
    }
    /// projectileFireAtObjectOrPosition: Actually fire this missile.
    fn fire(w: &mut Now, this: Idx<Self>, victim: Option<Obj>, victimPos: Coord3D, detWeap: WeaponTemplateRef, exhaust: ParticleSystemTemplateRef) {
        let d = data::<MissileAIUpdateModuleData>(w, this);
        let Some(obj) = w.owner::<_, Object>(this) else { return };
        (w[this].m_detonationWeaponTmpl, w[this].m_exhaustSysTmpl) = (detWeap, exhaust);
        let mut w = w.be(obj);
        let this = w.mine(this);
        let mut initialVelToUse = d.m_initialVel;
        if d.m_useWeaponSpeed && detWeap.is_some() {
            let weaponSpeed = rules(&w).TheWeaponStore[detWeap].m_weaponSpeed;
            initialVelToUse = weaponSpeed;
            let hasLoco = AIUpdateInterface::withCurLocomotor(&mut w, this.up(), |loco, _| (loco.m_maxSpeed, loco.m_maxAccel) = (weaponSpeed, weaponSpeed));
            if hasLoco.is_some() {
                w[this].m_maxAccel = weaponSpeed
            }
        }
        if w.isMacro() {
            // Some climb first and come down at the end.
            let (most, high) = AIUpdateInterface::getCurLocomotor(&w, this.up())
                .map(|loco| loco.template(&w))
                .map_or((0.0, 0.0), |loco| (loco.m_maxSpeed, loco.m_preferredHeight));
            let victimID = victim.map_or(ObjectID::INVALID_ID, |it| w.getID(it));
            let when = macroArrival(&w, obj, &victimPos, 2.0 * high, if d.m_useWeaponSpeed { initialVelToUse } else { most });
            let it = &mut w[this];
            (it.m_victimID, it.m_originalTargetPos, it.m_fuelExpirationDate) = (victimID, victimPos, when);
            return Self::switchToState(&mut w, this, State::LAUNCH);
        }
        let pos = *w[obj].getPosition();
        let xyDist = (sqr(victimPos.x - pos.x) + sqr(victimPos.y - pos.y)).sqrt();
        let xyDist = if xyDist < 1.0 { 1.0 } else { xyDist };
        let deltaZ = victimPos.z - pos.z;
        let zFactor = if deltaZ > 0.0 { deltaZ / xyDist } else { 0.0 };
        let mut dir = w[obj].getTransformMatrix().Get_X_Vector();
        dir.Normalize();
        // A closed fault: the flames of a tank on a slope fly over whoever is above or below it, for they hardly steer. They fly straight at him where he would be missed by more than his size.
        const HARDLY: Real = PI / 36.0;
        let size = victim.map_or(2.0 * PATHFIND_CELL_SIZE_F, |victim| w[victim].m_geometryInfo.getBoundingSphereRadius());
        let isStraight = w.isOptimized()
            && deltaZ.abs() > size
            && AIUpdateInterface::getCurLocomotor(&w, this.up()).is_some_and(|loco| loco.template(&w).m_maxThrustAngle < HARDLY);
        dir.Z = if isStraight { deltaZ / xyDist * (sqr(dir.X) + sqr(dir.Y)).sqrt() } else { dir.Z + 2.0 * zFactor };
        dir.Normalize();
        if initialVelToUse > 0.0
            && let Some(physics) = w[obj].m_physics
        {
            let physics = w.mine(physics);
            let forceMag = PhysicsBehavior::getMass(&w, physics) * initialVelToUse;
            PhysicsBehavior::applyMotiveForce(&mut w, physics, &Coord3D { x: forceMag * dir.X, y: forceMag * dir.Y, z: forceMag * dir.Z })
        }
        let mut newXform = Matrix3D::default();
        newXform.buildTransformMatrix(&vector(&pos), &dir);
        setTransformMatrix(&mut w, &newXform);

        Self::switchToState(&mut w, this, State::LAUNCH);
        w[this].m_isTrackingTarget = false;
        // Missiles do their thing by colliding with something and exploding. So they Move to the target instead of Attacking the target.
        match victim.filter(|_| d.m_tryToFollowTarget) {
            Some(victim) => Self::follow(&mut w, this, victim),
            None => {
                // Otherwise, we are just a Coord shot.
                let mut initialPos = victimPos;
                w[this].m_originalTargetPos = victimPos;
                if d.m_lockDistance > 0.0 {
                    initialPos.z += APPROACH_HEIGHT
                }
                AIUpdateInterface::aiMoveToPosition(&mut w, this.up(), &initialPos, CommandSourceType::CMD_FROM_AI);
                w[this].m_victimID = ObjectID::INVALID_ID
            }
        }
        if !RTS::GENERALS() {
            AIUpdateInterface::setCurrentVictim(&mut w, this.up(), victim) // extending access to the victim via the parent class
        }
        w[this].m_prevPos = *w[obj].getPosition()
    }
    /// Remember that I was originally shot at a moving object, so if the target dies I can do something cool.
    fn follow(w: &mut W, this: Missile, victim: Obj) {
        let (pos, id) = (*w[victim].getPosition(), w.getID(victim));
        AIStateMachine::setGoalPosition(w, this.up(), &pos);
        AIUpdateInterface::aiMoveToObject(w, this.up(), victim, CommandSourceType::CMD_FROM_AI);
        let it = &mut w[this];
        (it.m_originalTargetPos, it.m_isTrackingTarget, it.m_victimID) = (pos, true, id)
    }

    fn handleCollision(w: &mut Now, this: Idx<Self>, other: Option<Obj>) -> bool {
        let Some(obj) = w.owner::<_, Object>(this) else { return true };
        // check if our warhead is "armed" - if not, we are inert
        if !w[this].m_isArmed {
            return true;
        }
        let d = data::<MissileAIUpdateModuleData>(w, this);
        match other {
            None => {
                // we hit the ground. Check to see if we hit something unexpected: we're above our target goal, and somewhere else.
                let delta = *w[obj].getPosition() - w[this].m_stateMachine.m_goalPosition;
                if delta.z > PATHFIND_CELL_SIZE_F && delta.length() > 3.0 * PATHFIND_CELL_SIZE_F {
                    return true;
                }
            }
            Some(other) => {
                let (launcher, victimID, weapon) = (w.findObjectByID(w[this].m_launcherID), w[this].m_victimID, w[this].m_detonationWeaponTmpl);
                // if it's not the specific thing we were targeting, see if we should incidentally collide... Without a weapon the original crashes here, the reference goes on.
                if weapon.is_some() && !shouldProjectileCollideWith(w, weapon, launcher, obj, other, victimID) {
                    return true;
                }
                if !isTruce(w, obj, other)
                    && killsGarrison(
                        w,
                        launcher,
                        other,
                        d.m_garrisonHitKillCount,
                        d.m_garrisonHitKillKindof,
                        d.m_garrisonHitKillKindofNot,
                        d.m_garrisonHitKillFX,
                    )
                {
                    // don't do the normal explosion; just destroy ourselves & return
                    TheGameLogic_destroyObject(w, obj);
                    return true;
                }
            }
        }
        // collided with something... blow'd up!
        Self::detonate(w, obj, this);
        // mark ourself as "no collisions" (since we might still exist in slow death mode)
        w[obj].setStatus(ObjectStatusTypes::OBJECT_STATUS_NO_COLLISIONS, true);
        true
    }

    fn detonate(w: &mut Now, obj: Obj, this: Idx<Self>) {
        let (weapon, bonus, noDamage, pos) = (w[this].m_detonationWeaponTmpl, w[this].m_extraBonusFlags, w[this].m_noDamage, *w[obj].getPosition());
        if weapon.is_some() {
            handleProjectileDetonation(w, weapon, obj, &pos, bonus, !noDamage);
            if rules(w).TheWeaponStore[weapon].m_dieOnDetonate {
                dieDetonated(w, obj)
            }
        } else if !noDamage {
            dieDetonated(w, obj)
        }
        // Delay destroying the object two frames to let the contrail catch up. jba.
        let mut me = w.be(obj);
        let mine = me.mine(this);
        Self::switchToState(&mut me, mine, State::KILL_SELF);
        if !RTS::GENERALS() {
            w[obj].setStatus(ObjectStatusTypes::OBJECT_STATUS_MISSILE_KILLING_SELF, true)
        }
    }
    /// The same from its own turn
    fn bursts(w: &mut W, this: Missile) -> bool {
        let me = w.me().idx();
        w.then(rank::DAMAGE, me, move |w| Self::detonate(w, me, this.idx()));
        true
    }

    /// True when it goes now.
    fn doKillSelfState(w: &mut W, this: Missile) -> bool {
        let d = data::<MissileAIUpdateModuleData>(w, this.idx());
        // Hold in this state [modData.m_killSelfDelay] frames to let the contrail catch up. jba.
        if w[this].m_stateTimestamp > w.getFrame().wrapping_sub(d.m_killSelfDelay as u32) {
            return false;
        }
        let goes = w[this].m_detonationWeaponTmpl.is_some();
        if goes {
            let (me, kills) = (w.me().idx(), d.m_detonateCallsKill);
            // kill it (vs destroying it) so that its Die modules are called
            w.then(rank::DAMAGE, me, move |w| if kills { Object_kill(w, me) } else { TheGameLogic_destroyObject(w, me) })
        }
        Self::switchToState(w, this, State::DEAD);
        goes
    }
    fn doLaunchState(w: &mut W, this: Missile) {
        Self::setLocomotor(w, this, 0.0, 0.0);
        let delay = data::<MissileAIUpdateModuleData>(w, this.idx()).m_ignitionDelay;
        if w.getFrame().wrapping_sub(w[this].m_stateTimestamp) >= delay {
            Self::switchToState(w, this, State::IGNITION)
        }
    }
    fn doIgnitionState(w: &mut W, this: Missile) {
        let (d, me, now) = (data::<MissileAIUpdateModuleData>(w, this.idx()), w.me().idx(), w.getFrame());
        let maxAccel = w[this].m_maxAccel;
        Self::setLocomotor(w, this, maxAccel, 0.0);
        effectOn(w, d.m_ignitionFX, me);
        // It flies with it until it is gone.
        let exhaust = w[this].m_exhaustSysTmpl;
        particlesOn(w, exhaust);
        // arm the missile's "warhead"
        w[this].m_isArmed = true;
        w[this].m_fuelExpirationDate = if d.m_fuelLifetime != 0 { now + d.m_fuelLifetime } else { 0x7fffffff };
        Self::switchToState(w, this, State::ATTACK_NOTURN)
    }
    fn goalObject(w: &W, this: Missile) -> Option<Obj> {
        AIStateMachine::getGoalObject(w, this.idx().up())
    }
    /// Of this and the next one: true when it bursts.
    fn doAttackState(w: &mut W, this: Missile, turnOK: bool) -> bool {
        let (d, me) = (data::<MissileAIUpdateModuleData>(w, this.idx()), w.me().idx());
        if w.getFrame() >= w[this].m_fuelExpirationDate {
            if d.m_detonateOnNoFuel {
                return Self::bursts(w, this);
            }
            Self::setLocomotor(w, this, 0.0, 0.0)
        } else {
            let maxAccel = w[this].m_maxAccel;
            Self::setLocomotor(w, this, maxAccel, if turnOK { BIGNUM } else { 0.0 })
        }
        let (goal, goalPos, isTracking) = (Self::goalObject(w, this), w[this].m_stateMachine.m_goalPosition, w[this].m_isTrackingTarget);
        const DISTANCE: DistanceCalculationType = DistanceCalculationType::FROM_CENTER_2D;
        if d.m_lockDistance > 0.0 {
            let distanceToTargetSquared = match goal {
                Some(goal) if isTracking => getDistanceSquared(w, me, goal, DISTANCE),
                _ => getDistanceSquaredToPos(w, me, &goalPos, DISTANCE),
            };
            // Immobile or ground target. Halve the lock distance.
            let lockDistance = if isTracking { d.m_lockDistance } else { d.m_lockDistance * 0.5 };
            if distanceToTargetSquared < lockDistance * lockDistance {
                // Ground pos. Change to original goal.
                if !isTracking {
                    let original = w[this].m_originalTargetPos;
                    AIUpdateInterface::aiMoveToPosition(w, this.up(), &original, CommandSourceType::CMD_FROM_AI)
                }
                Self::switchToState(w, this, State::KILL);
                return false;
            }
        }
        // Am I close enough to the target to ignore my preferred height setting? A repair: the original dives where its target was when it was fired, and misses whoever drives on.
        let farSqr = match goal {
            Some(goal) if isTracking && w.isOptimized() => getDistanceSquared(w, me, goal, DISTANCE),
            _ => getDistanceSquaredToPos(w, me, &goalPos, DISTANCE),
        };
        let hasHeight = AIUpdateInterface::getCurLocomotor(w, this.up()).is_some_and(|loco| loco.m_preferredHeight > 0.0);
        if hasHeight && farSqr < d.m_diveDistance * d.m_diveDistance {
            AIUpdateInterface::withCurLocomotor(w, this.up(), |loco, _| loco.setFlag(Locomotor_LocoFlag::PRECISE_Z_POS, true));
        }
        if w[this].m_noTurnDistLeft <= 0.0 {
            Self::switchToState(w, this, State::ATTACK)
        }
        // If I was fired at a flyer and have lost target (most likely they died), then I need to do something better than cloverleaf around their last spot.
        if isTracking && goal.is_none() {
            Self::airborneTargetGone(w, this)
        }
        false
    }
    fn doKillState(w: &mut W, this: Missile) -> bool {
        let me = w.me();
        if w.getFrame() >= w[this].m_fuelExpirationDate {
            // srj sez: killstate missiles should not be allowed to live forever.
            if data::<MissileAIUpdateModuleData>(w, this.idx()).m_detonateOnNoFuel {
                return Self::bursts(w, this);
            }
            Self::airborneTargetGone(w, this);
            return false;
        }
        // Kill state uses the OBJECT_STATUS_BRAKING, which is a flag to the locomotor to "Cheat" and move directly towards the target. This ensures that the missile will hit. jba.
        // Objects that are braking don't follow the normal physics, so they end up at their destination exactly.
        w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_BRAKING, true);
        let maxAccel = w[this].m_maxAccel;
        Self::setLocomotor(w, this, maxAccel, BIGNUM);
        let goal = Self::goalObject(w, this);
        let mut bursts = false;
        if AIInterface::isIdle(w, this.idx().up()) {
            // we finished the move
            match goal {
                Some(goal) => {
                    let closeEnough =
                        AIUpdateInterface::getCurLocomotor(w, this.up()).map_or(1.0, |loco| loco.getMaxSpeedForCondition(w, BodyDamageType::BODY_PRISTINE));
                    let dc = if RTS::GENERALS() { DistanceCalculationType::FROM_CENTER_3D } else { DistanceCalculationType::FROM_BOUNDINGSPHERE_3D };
                    if getDistanceSquared(w, me.idx(), goal, dc) < closeEnough * closeEnough {
                        let goalPos = *w[goal].getPosition();
                        setPosition(w, &goalPos);
                        bursts = Self::bursts(w, this)
                    } else {
                        AIUpdateInterface::aiMoveToObject(w, this.up(), goal, CommandSourceType::CMD_FROM_AI)
                    }
                }
                None => bursts = Self::bursts(w, this),
            }
        }
        if w[this].m_isTrackingTarget && goal.is_none() {
            Self::airborneTargetGone(w, this)
        }
        bursts
    }

    /// Simulate one frame of a missile's behavior
    fn update(w: &mut W, this: Missile) -> SleepTime {
        let me = w.me();
        if w.isMacro() && w[this].m_state == State::LAUNCH {
            let (now, when) = (w.getFrame(), w[this].m_fuelExpirationDate);
            if now < when {
                return when - now;
            }
            let (to, victim, follows) = (w[this].m_originalTargetPos, w[this].m_victimID, data::<MissileAIUpdateModuleData>(w, this.idx()).m_tryToFollowTarget);
            w.then(rank::DAMAGE, me.idx(), move |w| {
                let (missile, this) = (me.idx(), this.idx());
                let met = macroArrives(w, missile, victim, follows, &to);
                w[this].m_isArmed = true;
                w[this].m_stateMachine.m_goalPosition = to;
                Self::handleCollision(w, this, met);
                // Whom it does not hurt it passes by, and bursts behind him.
                if w[this].m_state == State::LAUNCH && !w[missile].isDestroyed() {
                    Self::detonate(w, missile, this)
                }
            });
            return UPDATE_SLEEP_NONE;
        }
        let newPos = *w[me].getPosition();
        if w[this].m_noTurnDistLeft > 0.0 && w[this].m_state >= State::IGNITION {
            let way = newPos - w[this].m_prevPos;
            w[this].m_noTurnDistLeft -= (sqr(way.x) + sqr(way.y) + sqr(way.z)).sqrt();
            w[this].m_prevPos = newPos
        }
        // If this missile has been marked to divert to countermeasures, check when that will occur, then do it when the timer expires.
        if w[this].m_framesTillDecoyed != 0 && w[this].m_framesTillDecoyed <= w.getFrame() {
            (w[this].m_framesTillDecoyed, w[this].m_noDamage) = (0, true);
            if let Some(flare) = w.findObjectByID(w[this].m_victimID).and_then(|victim| CountermeasuresBehavior::flareFor(w, victim)) {
                Self::follow(w, this, flare)
            }
        }
        if newPos.z < 0.0 {
            // we ended up under the world. go away.
            let me = me.idx();
            w.then(rank::DAMAGE, me, move |w| TheGameLogic_destroyObject(w, me));
            return UPDATE_SLEEP_FOREVER;
        }
        let mut isOver = false;
        match w[this].m_state {
            State::LAUNCH => {
                Self::doLaunchState(w, this);
                // special case! doLaunchState may have changed the state, then just fall thru
                if w[this].m_state == State::IGNITION {
                    Self::doIgnitionState(w, this)
                }
            }
            State::IGNITION => Self::doIgnitionState(w, this),
            State::ATTACK_NOTURN => isOver = Self::doAttackState(w, this, false),
            State::ATTACK => isOver = Self::doAttackState(w, this, true),
            State::KILL => isOver = Self::doKillState(w, this),
            State::KILL_SELF => isOver = Self::doKillSelfState(w, this),
            // PRELAUNCH and DEAD
            _ => Self::setLocomotor(w, this, 0.0, 0.0),
        }
        // Who has burst or gone by now moves no more as he would have.
        if isOver {
            w.again(move |w| Self::moves(w, this))
        } else {
            Self::moves(w, this)
        }
        UPDATE_SLEEP_NONE
    }
    /// The second half of `update`
    fn moves(w: &mut W, this: Missile) {
        AIUpdateInterface::update(w, this.up());
        if let Some(onBridge) = fallsThroughBridge(w)
            && w[this].m_isArmed
        {
            // blow'd up!
            setPosition(w, &onBridge);
            Self::bursts(w, this);
        }
    }

    /// My airborne target has died, so I have to do something cool to make up for that.
    /// I would really love it if this could retarget, but all of the targeting and legality is done by the Weapon that fired me. The safest thing for me to do in this state is to just run out of gas.
    fn airborneTargetGone(w: &mut W, this: Missile) {
        w[this].m_fuelExpirationDate = w.getFrame();
        Self::switchToState(w, this, State::KILL_SELF)
    }

    /// We lose our Object target and scatter to the ground
    fn nowJammed(w: &mut Now, this: Idx<Self>) {
        let Some(obj) = w.owner::<_, Object>(this).filter(|_| !w[this].m_isJammed) else { return };
        w[obj].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_JAMMED, true);
        let scatter = toInt(data::<MissileAIUpdateModuleData>(w, this).m_distanceScatterWhenJammed);
        let mut w = w.be(obj);
        let this = w.mine(this);
        let mut to = match Self::goalObject(&w, this) {
            Some(goal) if w[this].m_isTrackingTarget => *w[goal].getPosition(),
            _ => w[this].m_stateMachine.m_goalPosition,
        };
        // The original draws whole numbers here.
        to.x += w.int(-scatter, scatter) as Real;
        to.y += w.int(-scatter, scatter) as Real;
        to.z = TerrainLogic_getLayerHeight(&w, to.x, to.y, TerrainLogic_getHighestLayerForDestination(&w, &to));
        AIStateMachine::setGoalObject(&mut w, this.up(), None);
        // Projectiles are expressly forbidden from getting AIIdle. Who am I to argue.
        AIUpdateInterface::aiMoveToPosition(&mut w, this.up(), &to, CommandSourceType::CMD_FROM_AI);
        let it = &mut w[this];
        (it.m_isTrackingTarget, it.m_originalTargetPos, it.m_victimID) = (false, to, ObjectID::INVALID_ID)
    }
}
