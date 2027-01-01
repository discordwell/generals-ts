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

//! Translated to Rust and changed: PhysicsUpdate.cpp: `update` and what it calls. What two do to each other that touch is in contacts.rs.

use crate::PhysicsBehaviorContacts;
use PhysicsBehavior_PhysicsFlagsType as Flag;
use bitflags::ModelConditionFlags as Conditions;
use enums::*;
use math::basetype::{Coord3D, RTS};
use math::matrix3d::Matrix3D;
use math::trig::{Sin, Sqrt};
use math::wwmath::WWMath;
use members::members;
use object::*;
use world::PHASE_PHYSICS;

const PI: Real = 3.14159265359;
const DEFAULT_LATERAL_FRICTION: Real = 0.15;
const MIN_AERO_FRICTION: Real = 0.0;
const MIN_NON_AERO_FRICTION: Real = 0.01;
const MAX_FRICTION: Real = 0.99;
const STUN_RELIEF_EPSILON: Real = 0.5;
const MOTIVE_FRAMES: i32 = LOGICFRAMES_PER_SECOND / 3;

/// A speed that is none
pub(crate) fn isVerySmall3D(w: &W, v: &Coord3D) -> bool {
    let THRESH = perStep(w, 0.01);
    v.x.abs() < THRESH && v.y.abs() < THRESH && v.z.abs() < THRESH
}
fn friction(own: Real, extra: Real, least: Real) -> Real {
    let f = own + extra;
    if f < least {
        least
    } else if f > MAX_FRICTION {
        MAX_FRICTION
    } else {
        f
    }
}

#[members]
impl PhysicsBehavior {
    const MODULE: ModuleClass = ModuleClass {
        // Whoever is disabled in whatever way still falls, slides and stops.
        disabledTypesToProcess: Some(|_, _| bitflags::DisabledMaskType::ALL),
        constructor: Some(|w, this| {
            let data = data(w, this);
            w[own::<PhysicsBehavior>(this)].construct(data);
            // Not in the frame in which it is made: a missile leaves the muzzle in the next one.
            constructAsleep(w, this, UPDATE_SLEEP_NONE)
        }),
        // getPui. A thing out of a saved game is asked when all of its modules are there.
        onObjectCreated: Some(seeWhetherItIsShot),
        loadPostProcess: Some(seeWhetherItIsShot),
        update: Some(|w, this| PhysicsBehavior::update(w, this.cast())),
        phase: Some(PHASE_PHYSICS),
        onCollide: Some(|w, this, other, loc, normal| PhysicsBehavior::onCollide(w, this.cast(), other, loc, normal)),
        ..ModuleClass::of::<PhysicsBehavior>()
    };

    pub fn getMass(w: &W, this: Mine<PhysicsBehavior>) -> Real {
        let carried = w[w.me()].m_contain.map(|contain| w[w.mine(contain)].m_containedItemsMass);
        carried.map_or(w[this].m_mass, |carried| w[this].m_mass + carried)
    }

    /// Apply a force at the object's CG
    pub fn applyForce(w: &mut W, this: Mine<PhysicsBehavior>, force: &Coord3D) {
        if force.x.is_nan() || force.y.is_nan() || force.z.is_nan() {
            return;
        }
        // F = ma  -->  a = F/m  (divide force by mass)
        let mass = Self::getMass(w, this);
        let mut modForce = *force;
        if w[this].isMotive(w.getFrame()) {
            let dir = w[w.me()].getUnitDirectionVector2D();
            // Only accept the lateral acceleration.
            let lateralDot = force.x * -dir.y + force.y * dir.x;
            modForce.x = lateralDot * -dir.y;
            modForce.y = lateralDot * dir.x
        }
        let massInv = 1.0 / mass;
        let accel = &mut w[this].m_accel;
        accel.x += modForce.x * massInv;
        accel.y += modForce.y * massInv;
        accel.z += modForce.z * massInv;
        // when a force is applied by an external module, we must wake up, even if the force is zero.
        if !w[this].getFlag(Flag::IS_IN_UPDATE) {
            w.awaken(this, w.getFrame() + UPDATE_SLEEP_NONE)
        }
    }
    /// identical to applyForce, except that no forward friction will be applied to the physics this frame. (lateral and z-friction will still be applied.)
    pub fn applyMotiveForce(w: &mut W, this: Mine<PhysicsBehavior>, force: &Coord3D) {
        w[this].m_motiveForceExpires = 0; // make it accept this force unquestioningly :)
        Self::applyForce(w, this, force);
        w[this].m_motiveForceExpires = w.getFrame() + frames(w, MOTIVE_FRAMES)
    }

    /// Apply a shockwave force at the object's CG. The rules have it for the steps of this game.
    pub fn applyShock(w: &mut W, this: Mine<PhysicsBehavior>, force: &Coord3D) {
        let mut resistedForce = *force;
        let resistance = data::<PhysicsBehaviorModuleData>(w, this.idx()).m_shockResistance;
        resistedForce.scale(
            1.0 - if resistance < 0.0 {
                0.0
            } else if resistance > 1.0 {
                1.0
            } else {
                resistance
            },
        );
        Self::applyForce(w, this, &resistedForce)
    }
    /// Apply a random rotation at the object's CG
    pub fn applyRandomRotation(w: &mut W, this: Mine<PhysicsBehavior>) {
        // Ignore any pitch, roll & yaw rotation if behavior is stick to ground
        if w[this].getFlag(Flag::STICK_TO_GROUND) {
            return;
        }
        // Set bounce to true for a while until the unit is complete bouncing
        w[this].setFlag(Flag::ALLOW_BOUNCE, true);
        // A fault of the C++: it hands -1.0f and 1.0f to the function for whole numbers, so each of the three is -1, 0 or 1.
        let d = data::<PhysicsBehaviorModuleData>(w, this.idx());
        let randomModifier = w.int(-1, 1) as Real;
        w[this].m_yawRate += d.m_shockMaxYaw * randomModifier;
        let randomModifier = w.int(-1, 1) as Real;
        w[this].m_pitchRate += d.m_shockMaxPitch * randomModifier;
        let randomModifier = w.int(-1, 1) as Real;
        w[this].m_rollRate += d.m_shockMaxRoll * randomModifier;
        if !w[this].getFlag(Flag::IS_IN_UPDATE) {
            w.awaken(this, w.getFrame() + UPDATE_SLEEP_NONE)
        }
    }

    fn applyFrictionalForces(w: &mut W, this: Mine<PhysicsBehavior>) {
        let me = w.me().idx();
        let (d, extra) = (data::<PhysicsBehaviorModuleData>(w, this.idx()), w[this].m_extraFriction);
        let vel = w[this].m_vel;
        // Are we a plane that is taxiing on a deck with a height offset?
        let isTaxiing = w[me].m_ai.is_some_and(|ai| w[w.mine(ai)].m_curLocomotorSet == LocomotorSetType::LOCOMOTORSET_TAXIING);
        let deckTaxiing = isTaxiing && w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_DECK_HEIGHT_OFFSET);
        let leastFriction = perStep(w, MIN_NON_AERO_FRICTION);
        if w[this].getFlag(Flag::APPLY_FRICTION2D_WHEN_AIRBORNE) || !Object::isSignificantlyAboveTerrain(w, me) || deckTaxiing {
            let damping = eachStep(w, 1.0 - DEFAULT_LATERAL_FRICTION);
            w[this].applyYPRDamping(damping);
            if vel.x != 0.0 || vel.y != 0.0 {
                let dir = w[me].getUnitDirectionVector2D();
                let mass = Self::getMass(w, this);

                let lateralDot = vel.x * -dir.y + vel.y * dir.x;
                let (lateralVel_x, lateralVel_y) = (lateralDot * -dir.y, lateralDot * dir.x);
                let lf = mass * friction(d.m_lateralFriction, extra, leastFriction);
                let mut accel = Coord3D { x: -(lf * lateralVel_x), y: -(lf * lateralVel_y), z: 0.0 };

                if !w[this].isMotive(w.getFrame()) {
                    let forwardDot = vel.x * dir.x + vel.y * dir.y;
                    let (forwardVel_x, forwardVel_y) = (forwardDot * dir.x, forwardDot * dir.y);
                    let ff = mass * friction(d.m_forwardFriction, extra, leastFriction);
                    accel.x += -(ff * forwardVel_x);
                    accel.y += -(ff * forwardVel_y)
                }
                Self::applyForce(w, this, &accel)
            }
        } else {
            // Air resistance is proportional to velocity in the opposite direction
            let aerodynamics = -friction(d.m_aerodynamicFriction, extra, MIN_AERO_FRICTION); // negated!
            let accel = &mut w[this].m_accel;
            accel.x += vel.x * aerodynamics;
            accel.y += vel.y * aerodynamics;
            accel.z += vel.z * aerodynamics;
            w[this].applyYPRDamping(1.0 + aerodynamics) // since aero is negated, this results in 1.0-getAerodynamicFriction()
        }
    }

    fn handleBounce(w: &mut W, this: Mine<PhysicsBehavior>, oldZ: Real, newZ: Real, groundZ: Real, bounceForce: &mut Coord3D) -> bool {
        if !(w[this].getFlag(Flag::ALLOW_BOUNCE) && newZ <= groundZ) {
            *bounceForce = Coord3D::default();
            return false;
        }
        const MIN_STIFF: Real = 0.01;
        const MAX_STIFF: Real = 0.99;
        let mut stiffness = rules(w).TheGlobalData.m_groundStiffness;
        if stiffness < MIN_STIFF {
            stiffness = MIN_STIFF
        }
        if stiffness > MAX_STIFF {
            stiffness = MAX_STIFF
        }
        let mut desiredAccelZ = 0.0;
        let vz = w[this].m_vel.z;
        if oldZ > groundZ && vz < 0.0 {
            desiredAccelZ = vz.abs() * stiffness
        }
        *bounceForce = Coord3D { x: 0.0, y: 0.0, z: Self::getMass(w, this) * desiredAccelZ };

        const DAMPING: Real = 0.7;
        w[this].applyYPRDamping(DAMPING);
        if vz < 0.0 {
            let mtx = w[w.me()].getTransformMatrix();
            // don't flip both pitch and roll... we'll "flip" twice.
            let rollAngle = if mtx.Get_Z_Vector().Z > 0.0 { 0.0 } else { PI };
            let yawAngle = mtx.Get_Z_Rotation();
            Self::setAngles(w, yawAngle, 0.0, rollAngle)
        }
        if RTS::GENERALS() {
            return true;
        }
        if bounceForce.z > 0.0 {
            Self::testStunnedUnitForDestruction(w, this);
            true
        } else {
            let original = w[this].m_originalAllowBounce;
            w[this].setFlag(Flag::ALLOW_BOUNCE, original);
            false
        }
    }
    /// Test whether unit needs to die because of being on illegal cell, upside down, outside legal bounds
    fn testStunnedUnitForDestruction(w: &mut W, this: Mine<PhysicsBehavior>) {
        // Only do test if unit is stunned
        if !w[this].getFlag(Flag::IS_STUNNED) {
            return;
        }
        let me = w.me().idx();
        let pos = *w[me].getPosition();
        // Of cliffs and water only those die that have an AI, and none of its locomotors for them.
        let cannot = |surface: LocomotorSurfaceType| w[me].m_ai.is_some_and(|ai| AIUpdateInterface::getValidSurfaces(w, ai) & surface.0 as u32 == 0);
        let isUpsideDown = w[me].getTransformMatrix().Get_Z_Vector().Z < 0.0;
        if isUpsideDown
            || w[me].isOffMap()
            || TerrainLogic_isCliffCell(w, pos.x, pos.y) && cannot(LocomotorSurfaceType::LOCOMOTORSURFACE_CLIFF)
            || TerrainLogic_isUnderwater(w, pos.x, pos.y).is_some() && cannot(LocomotorSurfaceType::LOCOMOTORSURFACE_WATER)
        {
            w.then(rank::DAMAGE, me, move |w| Object_kill(w, me))
        }
    }
    fn setAngles(w: &mut W, yaw: Real, pitch: Real, roll: Real) {
        let pos = *w[w.me()].getPosition();
        let mut xfrm = Matrix3D::default();
        xfrm.Make_Identity();
        xfrm.Translate(pos.x, pos.y, pos.z);
        // here we DO want to use in-place-etc, cuz we're not adding to any existing rot/etc
        xfrm.In_Place_Pre_Rotate_X(-roll);
        xfrm.In_Place_Pre_Rotate_Y(pitch);
        xfrm.In_Place_Pre_Rotate_Z(yaw);
        setTransformMatrix(w, &xfrm)
    }

    /// Basic rigid body physics using an Euler integrator.
    pub fn update(w: &mut W, this: Mine<PhysicsBehavior>) -> SleepTime {
        let me = w.me();
        // In macro mode a shot stays at the muzzle until it arrives, and who goes along his way on the ground is put there by his AI.
        if w.isMacro() {
            let glides = w[me].m_ai.is_some_and(|ai| w[ai].m_isMoving && w[ai].m_glidedIn + 2 * stepsOfAMove(w) >= w.getFrame());
            if glides || w[this].m_isProjectile && Object::getProjectileUpdateInterface(w, me.idx()).is_some() {
                return UPDATE_SLEEP_FOREVER;
            }
        }
        let d = data::<PhysicsBehaviorModuleData>(w, this.idx());
        let airborneAtStart = Object::isAboveTerrain(w, me.idx());
        let mut activeVelZ = 0.0;
        let mut bounceForce = Coord3D::default();
        let mut gotBounceForce = false;

        w[this].setFlag(Flag::IS_IN_UPDATE, true);
        if !w[this].getFlag(Flag::UPDATE_EVER_RUN) {
            // set the flag so that we don't get bogus "collisions" on the first frame.
            w[this].setFlag(Flag::WAS_AIRBORNE_LAST_FRAME, airborneAtStart)
        }
        w[this].m_prevAccel = w[this].m_accel;

        if !w[me].isDisabledByType(DisabledType::DISABLED_HELD) {
            let mut mtx = *w[me].getTransformMatrix();
            w[this].m_accel.z += rules(w).TheGlobalData.m_gravity;
            Self::applyFrictionalForces(w, this);

            // integrate acceleration into velocity. when vel gets tiny, just clamp to zero. Of who begins to move that is what he gains in one step, and with twice as many steps it is a quarter: else he who speeds up slowly never goes the smaller part of his way.
            let THRESH = perStep(w, perStep(w, 0.001));
            let clamped = |v: Real| if v.abs() < THRESH { 0.0 } else { v };
            let physics = &mut w[this];
            let (vel, accel) = (physics.m_vel, physics.m_accel);
            let vel = Coord3D { x: clamped(vel.x + accel.x), y: clamped(vel.y + accel.y), z: clamped(vel.z + accel.z) };
            (physics.m_vel, physics.m_velMag) = (vel, INVALID_VEL_MAG);

            let oldPosZ = mtx.Get_Z_Translation();
            // integrate velocity into position
            if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_BRAKING) {
                // Don't update position if the locomotor is braking.
                if !Object::isKindOf(w, me.idx(), KindOfType::KINDOF_PROJECTILE) {
                    // Things other than projectiles don't cheat in z.  jba.
                    mtx.Adjust_Z_Translation(vel.z)
                }
            } else {
                mtx.Adjust_X_Translation(vel.x);
                mtx.Adjust_Y_Translation(vel.y);
                mtx.Adjust_Z_Translation(vel.z)
            }
            if mtx.Get_X_Translation().is_nan() || mtx.Get_Y_Translation().is_nan() || mtx.Get_Z_Translation().is_nan() {
                w.then(rank::DAMAGE, me.idx(), move |w| TheGameLogic_destroyObject(w, me.idx()))
            }

            // Check when to clear the stunned status
            let slow = perStep(w, STUN_RELIEF_EPSILON);
            let isSlow = vel.x.abs() < slow && vel.y.abs() < slow && vel.z.abs() < slow;
            if w[this].getFlag(Flag::IS_STUNNED) && (isSlow || !Object::isSignificantlyAboveTerrain(w, me.idx())) {
                w[this].setStunned(false);
                w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_STUNNED, false)
            }

            if w[this].getFlag(Flag::HAS_PITCHROLLYAW) {
                // You may be tempted to take the angles out of the matrix, change them and rebuild it. You must resist this temptation, because your code will be wrong!
                let yawRateToUse = w[this].m_yawRate * d.m_pitchRollYawFactor;
                let mut pitchRateToUse = w[this].m_pitchRate * d.m_pitchRollYawFactor;
                let rollRateToUse = w[this].m_rollRate * d.m_pitchRollYawFactor;

                // With a center of mass listing, pitchRate needs to dampen towards straight down/straight up
                let offset = d.m_centerOfMassOffset;
                // Magnitude sets initial rate, here we care about sign
                if offset != 0.0 {
                    let xvec = mtx.Get_X_Vector();
                    let xy = Sqrt(xvec.X * xvec.X + xvec.Y * xvec.Y);
                    let pitchAngle = WWMath::Atan2(xvec.Z, xy);
                    let remainingAngle = if offset > 0.0 { PI / 2.0 - pitchAngle } else { -(PI / 2.0) + pitchAngle };
                    pitchRateToUse *= Sin(remainingAngle)
                }
                // note, we DON'T want to Pre-rotate (either inplace or not), since we want to add our mods to the existing matrix.
                mtx.Rotate_X(rollRateToUse);
                mtx.Rotate_Y(pitchRateToUse);
                mtx.Rotate_Z(yawRateToUse)
            }

            // do not allow object to pass through the ground
            let mut groundZ = TerrainLogic_getLayerHeight(w, mtx.Get_X_Translation(), mtx.Get_Y_Translation(), w[me].m_layer);
            if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_DECK_HEIGHT_OFFSET) {
                groundZ += w[this].m_deckHeight
            }
            gotBounceForce = Self::handleBounce(w, this, oldPosZ, mtx.Get_Z_Translation(), groundZ, &mut bounceForce);

            // remember our z-vel prior to doing ground-slam adjustment
            activeVelZ = w[this].m_vel.z;
            if mtx.Get_Z_Translation() <= groundZ {
                // Note - when vehicles are going down a slope, they will maintain a small negative z velocity as they go down.  So don't slam it to 0 if they aren't slamming into the ground.
                let dz = groundZ - mtx.Get_Z_Translation(); // Our excess z velocity.
                let physics = &mut w[this];
                physics.m_vel.z += dz; // Remove the excess z velocity.
                if physics.m_vel.z > 0.0 {
                    physics.m_vel.z = 0.0
                }
                physics.m_velMag = INVALID_VEL_MAG;
                mtx.Set_Z_Translation(groundZ);

                // this flag is ALWAYS cleared once we hit the ground.
                physics.setFlag(Flag::ALLOW_TO_FALL, false);

                // When a stunned object hits the ground the first time, change its model state from stunned flailing to just stunned.
                if physics.getFlag(Flag::IS_STUNNED) {
                    w[me].m_modelCondition.clearAndSet(
                        Conditions::bit(ModelConditionFlagType::MODELCONDITION_STUNNED_FLAILING.0),
                        Conditions::bit(ModelConditionFlagType::MODELCONDITION_STUNNED.0),
                    )
                }
            } else if mtx.Get_Z_Translation() > groundZ {
                if w[this].getFlag(Flag::IS_IN_FREEFALL) {
                    if !w[me].isDisabledByType(DisabledType::DISABLED_FREEFALL) {
                        let me = me.idx();
                        w.then(rank::ORDER, me, move |w| Object_setDisabledUntil(w, me, DisabledType::DISABLED_FREEFALL, object::FOREVER))
                    }
                    w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_FREEFALL, true)
                } else if w[this].getFlag(Flag::STICK_TO_GROUND) && !w[this].getFlag(Flag::ALLOW_TO_FALL) {
                    mtx.Set_Z_Translation(groundZ)
                }
            }

            if gotBounceForce && !RTS::GENERALS() {
                // Right the object after the bounce since the pitch and roll may have been affected
                let yawAngle = w[me].getTransformMatrix().Get_Z_Rotation();
                Self::setAngles(w, yawAngle, 0.0, 0.0);

                // Set the translation of the after bounce matrix to the one calculated above
                let mut afterBounceMatrix = *w[me].getTransformMatrix();
                afterBounceMatrix.Set_Translation(&mtx.Get_Translation());
                setTransformMatrix(w, &afterBounceMatrix)
            } else {
                setTransformMatrix(w, &mtx)
            }
        } // if not held

        // reset the acceleration for accumulation next frame
        w[this].m_accel = Coord3D::default();

        // clear overlap object, which will be set by PhysicsCollide later
        w[this].m_previousOverlap = w[this].m_currentOverlap;
        w[this].m_currentOverlap = ObjectID::INVALID_ID;

        if gotBounceForce && w[this].getFlag(Flag::ALLOW_BOUNCE) {
            Self::applyForce(w, this, &bounceForce)
        }

        Object::keepAltitude(w);
        let airborneAtEnd = Object::isAboveTerrain(w, me.idx());

        // it's not good enough to check for airborne being different between the start and end of this func... we have to compare since last frame,
        // since (if we're held by a parachute, for instance) we might have been moved by other bits of code!
        if w[this].getFlag(Flag::WAS_AIRBORNE_LAST_FRAME) && !airborneAtEnd && !w[this].getFlag(Flag::IMMUNE_TO_FALLING_DAMAGE) {
            doBounceSound(w);
            // the normal always points straight down, though we could get the alignWithTerrain() normal if it proves interesting
            let pos = *w[me].getPosition();
            crate::contacts::meetsGround(w, &pos, &Coord3D { x: 0.0, y: 0.0, z: -1.0 });
            // don't bother trying to remember how far we've fallen; instead, we back-calc it from our speed & gravity... v = sqrt(2*g*h).
            // (note that m_minFallSpeedForDamage is always POSITIVE.)
            // also note: since projectiles are immune to falling damage, don't even bother doing this check here.
            let netSpeed = -activeVelZ - d.m_minFallSpeedForDamage;
            if netSpeed > 0.0 && !w[this].m_isProjectile {
                // only apply force if it's a pretty steep fall, so that things going down hills don't injure themselves (unless the hill is really steep)
                const MIN_ANGLE_TAN: Real = 3.0; // roughly 71 degrees
                const TINY_DELTA: Real = 0.01;
                let vel = w[this].m_vel;
                if (vel.x.abs() <= TINY_DELTA || (activeVelZ / vel.x).abs() >= MIN_ANGLE_TAN)
                    && (vel.y.abs() <= TINY_DELTA || (activeVelZ / vel.y).abs() >= MIN_ANGLE_TAN)
                {
                    let damageAmt = netSpeed * stepsPerFrame(w) * Self::getMass(w, this) * d.m_fallHeightDamageFactor;
                    Self::fall(w, damageAmt)
                }
            }
        }

        if !airborneAtEnd {
            // just in case.
            w[this].setFlag(Flag::IS_IN_FREEFALL, false);
            if w[me].isDisabledByType(DisabledType::DISABLED_FREEFALL) {
                let me = me.idx();
                w.then(rank::ORDER, me, move |w| _ = Object_clearDisabled(w, me, DisabledType::DISABLED_FREEFALL))
            }
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_FREEFALL, false)
        }

        if d.m_killWhenRestingOnGround && !airborneAtEnd && isVerySmall3D(w, &w[this].m_vel) {
            // Must be one of the following cases in order to splat: not a drone, a dead drone, an unmanned drone
            if !Object::isKindOf(w, me.idx(), KindOfType::KINDOF_DRONE) || w[me].isEffectivelyDead() || w[me].isDisabledByType(DisabledType::DISABLED_UNMANNED)
            {
                w.then(rank::DAMAGE, me.idx(), move |w| Object_kill(w, me.idx()))
            }
        }

        w[this].setFlag(Flag::UPDATE_EVER_RUN, true);
        w[this].setFlag(Flag::WAS_AIRBORNE_LAST_FRAME, airborneAtEnd);
        w[this].setFlag(Flag::IS_IN_UPDATE, false);
        // A corpse that lay still has dozed until something has moved it.
        if let Some(ai) = w[me].m_ai.map(|ai| w.mine(ai))
            && w[ai].m_isAiDead
            && w[this].m_vel != Coord3D::default()
        {
            w.awaken(ai, w.getFrame() + UPDATE_SLEEP_NONE)
        }
        Self::calcSleepTime(w, this)
    }
    /// It hurts itself and then asks how it is: that is one deed.
    fn fall(w: &mut W, damageAmt: Real) {
        let me = w.me().idx();
        let m_sourceID = w.getID(me);
        w.then(rank::DAMAGE, me, move |w| {
            let mut damageInfo = DamageInfo {
                in_: DamageInfoInput {
                    m_damageType: DamageType::DAMAGE_FALLING,
                    m_deathType: DeathType::DEATH_SPLATTED,
                    m_sourceID,
                    m_amount: damageAmt,
                    ..Default::default()
                },
                ..Default::default()
            };
            Object_attemptDamage(w, me, &mut damageInfo);
            // if this killed us, add SPLATTED to get a cool death.
            if w[me].isEffectivelyDead() {
                w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_SPLATTED, true)
            }
        })
    }

    /// How fast it goes the way that it looks: less than 0 when it goes backwards.
    pub fn getForwardSpeed2D(w: &W, this: Mine<PhysicsBehavior>) -> Real {
        Self::getForwardSpeed2DOf(w, w.me().idx(), this.idx())
    }
    /// The same of somebody else
    pub fn getForwardSpeed2DOf(w: &W, obj: Obj, physics: Idx<PhysicsBehavior>) -> Real {
        let (dir, vel) = (w[obj].getUnitDirectionVector2D(), w[physics].m_vel);
        let (vx, vy) = (vel.x * dir.x, vel.y * dir.y);
        let speed = Sqrt(vx * vx + vy * vy);
        if vx + vy >= 0.0 { speed } else { -speed }
    }
    pub fn getForwardSpeed3D(w: &W, this: Mine<PhysicsBehavior>) -> Real {
        let (dir, vel) = (w[w.me()].getTransformMatrix().Get_X_Vector(), w[this].m_vel);
        let (vx, vy, vz) = (vel.x * dir.X, vel.y * dir.Y, vel.z * dir.Z);
        let speed = Sqrt(vx * vx + vy * vy + vz * vz);
        if vx + vy + vz >= 0.0 { speed } else { -speed }
    }
}

fn seeWhetherItIsShot(w: &mut Now, this: Idx<BehaviorModule>) {
    let isShot = w
        .owner::<_, Object>(this)
        .is_some_and(|me| Object::isKindOf(w, me, KindOfType::KINDOF_PROJECTILE) && Object::getProjectileUpdateInterface(w, me).is_some());
    w[own::<PhysicsBehavior>(this)].m_isProjectile = isShot
}

/// Of debris, as its object creation list has it
fn doBounceSound(w: &mut W) {
    let more = w[w.me()].m_more.map(|more| w.mine(more));
    if let Some(more) = more.filter(|more| !w[*more].m_bounceSound.is_empty()) {
        let name = w[more].m_bounceSound.clone();
        sound(w, &name)
    }
}
