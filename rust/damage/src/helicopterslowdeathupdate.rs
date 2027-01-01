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

//! Translated to Rust and changed: HelicopterSlowDeathUpdate.cpp: a helicopter that is shot down turns around itself and comes down in a spiral, loses its rotor, perhaps its pilot, and bursts on the ground.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;
use math::trig::{Cos, Sin};
use moving::PhysicsBehaviorMembers;
use object::*;

/// the direction of the circular orbit, as well as the direction the object self spins
const ORBIT_DIRECTION_LEFT: i32 = 1;

fields! {
    #[derive(Clone)]
    pub struct HelicopterSlowDeathBehavior : SlowDeathBehavior, version 1 {
        m_orbitDirection: i32 = ORBIT_DIRECTION_LEFT, save;
        /// angle of the direction "forward" we want to move in our downspin which is independent of the actual direction angle of the object
        m_forwardAngle: Real, save;
        /// the speed we're travelling forward in our spiral orbit
        m_forwardSpeed: Real, save;
        /// rads per frame that we change our facing direction
        m_selfSpin: Real, save;
        /// TRUE when our self spin rate is increasing towards the MaxSelfSpin
        m_selfSpinTowardsMax: bool, save;
        m_lastSelfSpinUpdateFrame: u32, save;
        /// How many frames until then
        m_bladeFlyOffFrame: u32, save;
        m_hitGroundFrame: u32, save;
    }
}
class!(HelicopterSlowDeathBehavior = classes::HELICOPTER_SLOW_DEATH_BEHAVIOR, private, is SlowDeathBehavior UpdateModule BehaviorModule);

impl HelicopterSlowDeathBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        beginSlowDeath: Some(|w, this, damageInfo| Self::beginSlowDeath(w, own(this), damageInfo)),
        ..ModuleClass::of::<Self>()
    };

    fn beginSlowDeath(w: &mut Now, this: Idx<Self>, damageInfo: &DamageInfo) {
        let Some(copter) = w.owner::<_, Object>(this) else { return };
        SlowDeathBehavior::beginSlowDeath(w, copter, this.up(), damageInfo);
        let d = data::<HelicopterSlowDeathBehaviorModuleData>(w, this);
        soundLoop(&mut w.be(copter), &d.m_deathSound, true);
        // pick a frame we will fly the blade off at
        let bladeFlyOffFrame = w.real(d.m_minBladeFlyOffDelay, d.m_maxBladeFlyOffDelay) as u32;
        let forwardAngle = w[copter].getOrientation();
        let it = &mut w[this];
        it.m_bladeFlyOffFrame = bladeFlyOffFrame;
        // for now, make it always fall to the left
        it.m_orbitDirection = ORBIT_DIRECTION_LEFT;
        // the start angle of our downward spin circle, and our forward speed in the spiral orbit
        (it.m_forwardAngle, it.m_forwardSpeed) = (forwardAngle, d.m_spiralOrbitForwardSpeed);
        // start our self spinning at the min self spin rate. we will start off changing the self spin towards the MaxSelfSpin
        (it.m_selfSpin, it.m_selfSpinTowardsMax) = (d.m_minSelfSpin, true);
        if w[copter].m_ai.is_none() {
            return;
        }
        // the fall of the helicopter
        fallWithLocomotor(w, copter, d.m_fallHowFast, |locomotor| locomotor.m_maxBraking = d.m_maxBraking);
        // attach particle system to bone if present, else to the place that is said
        if d.m_attachParticleSystem.is_some() {
            let bone = if d.m_attachParticleBone.is_empty() { Some(d.m_attachParticleLoc) } else { pristineBone(w, copter, &d.m_attachParticleBone) };
            seen::smoke(&mut w.be(copter), d.m_attachParticleSystem, &bone.unwrap_or_default(), 0)
        }
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        SlowDeathBehavior::update(w, this.up());
        // get out of here if we're not activated yet
        if !w[this].isSlowDeathActivated() {
            return UPDATE_SLEEP_NONE;
        }
        let (d, now, copter) = (data::<HelicopterSlowDeathBehaviorModuleData>(w, this.idx()), w.getFrame(), w.me());
        if w[this].m_hitGroundFrame == 0 {
            Self::spiral(w, this, d);
            // srj sez: if we haven't yet hit the ground, adjust our layer properly so we crash on bridges
            let pos = *w[copter].getPosition();
            let layer = TerrainLogic_getHighestLayerForDestination(w, &Coord3D { z: 99999.0, ..pos });
            Object_setLayer(w, layer);
            let ground = TerrainLogic_getLayerHeight(w, pos.x, pos.y, layer);
            if pos.z <= ground + 1.0 || hitATree(w) {
                w[this].m_hitGroundFrame = now;
                burstLater(w, d.m_fxHitGround, d.m_oclHitGround);
                // hold the copter in place now
                hold(w);
                // special damage state ... has the blades no on anymore
                w[copter].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_SPECIAL_DAMAGED, true);
                soundLoop(w, &d.m_deathSound, false)
            }
        }
        // if we're on the ground, see if it's time for our final boom
        if w[this].m_hitGroundFrame != 0 && now.wrapping_sub(w[this].m_hitGroundFrame) as Real > d.m_delayFromGroundToFinalDeath {
            burstLater(w, d.m_fxFinalBlowUp, d.m_oclFinalBlowUp);
            // we are now all done, destroy us and make a rubble shell copter
            let (copter, this) = (copter.idx(), this.idx());
            w.then(rank::MAKE, copter, move |w| {
                let rubble = thingNamed(w, &data::<HelicopterSlowDeathBehaviorModuleData>(w, this).m_finalRubbleObject);
                if rubble.is_some() {
                    let rubble = TheThingFactory_newObject(w, rubble, w[copter].m_team);
                    let at = *w[copter].getTransformMatrix();
                    setTransformMatrix(&mut w.be(rubble), &at)
                }
                TheGameLogic_destroyObject(w, copter)
            })
        }
        UPDATE_SLEEP_NONE
    }

    /// update self spin and orbit if we haven't hit the ground yet
    fn spiral(w: &mut W, this: Mine<Self>, d: &HelicopterSlowDeathBehaviorModuleData) {
        let (now, copter) = (w.getFrame(), w.me());
        let direction = w[this].m_orbitDirection as Real;
        let mut xfrm = *w[copter].getTransformMatrix();
        xfrm.In_Place_Pre_Rotate_Z(w[this].m_selfSpin * direction);
        setTransformMatrix(w, &xfrm);

        // over time we change the rate at which we self spin around our center of gravity ... we will ping pong back and forth between the MinSelfSpin and MaxSelfSpin defined in INI
        if d.m_selfSpinUpdateDelay != 0.0 && now.wrapping_sub(w[this].m_lastSelfSpinUpdateFrame) >= wholeFrames(w, d.m_selfSpinUpdateDelay, true) {
            let amount = d.m_selfSpinUpdateAmount / stepsPerSecond(w) as Real;
            let it = &mut w[this];
            if it.m_selfSpinTowardsMax {
                it.m_selfSpin += amount;
                if it.m_selfSpin > d.m_maxSelfSpin {
                    // cap at max. now start changing spin towards min again
                    (it.m_selfSpin, it.m_selfSpinTowardsMax) = (d.m_maxSelfSpin, false)
                }
            } else {
                it.m_selfSpin -= amount;
                if it.m_selfSpin < d.m_minSelfSpin {
                    (it.m_selfSpin, it.m_selfSpinTowardsMax) = (d.m_minSelfSpin, true)
                }
            }
            it.m_lastSelfSpinUpdateFrame = now
        }
        // apply a force to the helicopter pushing it in a forward motion according to the forward angle & speed we are keeping track of to make our downward circle (that forward angle is *NOT* the angle the object is facing.
        // The speed is a push in each step: so once more per step.
        if let Some(physics) = w[copter].m_physics {
            let physics = w.mine(physics);
            let (angle, speed) = (w[this].m_forwardAngle, perStep(w, w[this].m_forwardSpeed));
            PhysicsBehavior::applyMotiveForce(w, physics, &Coord3D { x: Cos(angle) * speed, y: Sin(angle) * speed, z: 0.0 })
        }
        // update our forward angle for travelling along the large spiral downward circle, and adjust our forward spiral orbit by the damping factor specified
        w[this].m_forwardAngle += d.m_spiralOrbitTurnRate * direction;
        w[this].m_forwardSpeed *= eachStep(w, d.m_spiralOrbitForwardSpeedDamping);

        // is it time to have the blade fly off
        if w[this].m_bladeFlyOffFrame > 0 {
            w[this].m_bladeFlyOffFrame -= 1;
            if w[this].m_bladeFlyOffFrame == 0 {
                let (copter, this) = (copter.idx(), this.idx());
                w.then(rank::MAKE, copter, move |w| Self::loseBlade(w, copter, data(w, this)))
            }
        }
    }
    fn loseBlade(w: &mut Now, copter: Obj, d: &HelicopterSlowDeathBehaviorModuleData) {
        let (at, pos) = (*w[copter].getTransformMatrix(), *w[copter].getPosition());
        // Without that bone the original takes the position in the world for one of the model, and the blade lies somewhere else. Optimized lets it fall where the helicopter is.
        let bladePos = match pristineBone(w, copter, &d.m_bladeBone) {
            None if w.isOptimized() => pos,
            bone => {
                let it = Matrix3D::Transform_Vector(&at, &vector(&bone.unwrap_or(pos)));
                Coord3D { x: it.X, y: it.Y, z: it.Z }
            }
        };
        effectAt(&mut w.be(copter), d.m_fxBlade, &bladePos);
        createAtPosition(w, d.m_oclBlade, Some(copter), &bladePos, None, INVALID_ANGLE, 0);
        // if we have (potentially) a pilot ejection, do it here. note that we call ejectPilot rather than ObjectCreationList::create(), because the former makes the right sounds, and also constrains to veteran-or-better status.
        if w[copter].m_experienceTracker.m_currentLevel > VeterancyLevel::LEVEL_REGULAR {
            Object::ejectPilot(w, copter, d.m_oclEjectPilot, None)
        }
    }
}
/// getPristineBonePositions for one bone: where it lies in the model
pub(crate) fn pristineBone(w: &W, obj: Obj, name: &AsciiString) -> Option<Coord3D> {
    if name.is_empty() { None } else { Object::getPristineBonePosition(w, obj, name.as_bytes()) }
}
