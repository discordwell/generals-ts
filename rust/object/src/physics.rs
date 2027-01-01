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

//! Translated to Rust and changed: PhysicsUpdate.h: what a PhysicsBehavior knows of itself. What it does is in the crate `moving`.

use crate::{Object, SleepTime, Turn, classes, setWakeFrame};
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use math::trig::Sqrt;
use rules::{PhysicsBehaviorModuleData, Real};
use world::{BehaviorModule, Mine, UPDATE_SLEEP_FOREVER, UPDATE_SLEEP_NONE, UpdateModule, W, class};

fields! {
    /// Simple rigid body physics update module. In the order of the saved game.
    #[derive(Clone)]
    pub struct PhysicsBehavior : UpdateModule, version 2 {
        /// rate of rotation around up vector
        m_yawRate: Real, save;
        /// rate of rotation around forward vector
        m_rollRate: Real, save;
        /// rate or rotation around side vector
        m_pitchRate: Real, save;
        /// current acceleration
        m_accel: Coord3D, save;
        /// last frame's acceleration
        m_prevAccel: Coord3D, save;
        /// current velocity
        m_vel: Coord3D, save;
        /// A place that nobody asks for any more.
        m_prevPos: Coord3D, save(until 2);
        m_turning: PhysicsTurningType = PhysicsTurningType::TURN_NONE, save;
        m_ignoreCollisionsWith: ObjectID, save;
        m_flags: i32, save;
        m_mass: Real, save;
        /// object(s) being overlapped, if any
        m_currentOverlap: ObjectID, save;
        /// last frame's object(s) being overlapped
        m_previousOverlap: ObjectID, save;
        /// frames at which "recent" applyMotiveForce is no longer considered
        m_motiveForceExpires: u32, save;
        /// modifier to ground stiffness
        m_extraBounciness: Real, save;
        /// modifier to friction(s)
        m_extraFriction: Real, save;
        /// magnitude of cur vel (recalced when m_vel changes)
        m_velMag: Real, save;
        /// ID of the last object I collided with, can be quite old.
        m_lastCollidee: ObjectID, state;
        /// By the kind of object, when it is made: whether a module of it handles the collisions of a projectile (m_pui).
        m_isProjectile: bool, state;
        /// original state of allow bounce. A fault of the C++: nobody ever sets it.
        m_originalAllowBounce: bool, state;
        /// How far the deck of a carrier lies above the ground, for who stands on one: its locomotor says so, since the physics look at nobody else.
        m_deckHeight: Real, state;
    }
}

pub const INVALID_VEL_MAG: Real = -1.0;

impl PhysicsBehavior {
    pub fn construct(&mut self, data: &PhysicsBehaviorModuleData) {
        self.m_mass = data.m_mass;
        self.setFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_BOUNCE, data.m_allowBouncing);
        self.setFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_COLLIDE_FORCE, data.m_allowCollideForce)
    }
    pub fn setFlag(&mut self, f: PhysicsBehavior_PhysicsFlagsType, set: bool) {
        if set { self.m_flags |= f.0 } else { self.m_flags &= !f.0 }
    }
    pub fn getFlag(&self, f: PhysicsBehavior_PhysicsFlagsType) -> bool {
        self.m_flags & f.0 != 0
    }
    pub fn setStunned(&mut self, allow: bool) {
        self.setFlag(PhysicsBehavior_PhysicsFlagsType::IS_STUNNED, allow)
    }
    pub fn isMotive(&self, frame: u32) -> bool {
        self.m_motiveForceExpires > frame
    }
    pub fn isIgnoringCollisionsWith(&self, id: ObjectID) -> bool {
        id != ObjectID::INVALID_ID && id == self.m_ignoreCollisionsWith
    }
    pub fn setRollRate(&mut self, roll: Real) {
        self.m_rollRate = roll;
        self.applyYPRDamping(1.0)
    }
    pub fn setPitchRate(&mut self, pitch: Real) {
        self.m_pitchRate = pitch;
        self.applyYPRDamping(1.0)
    }
    pub fn applyYPRDamping(&mut self, factor: Real) {
        self.m_pitchRate *= factor;
        self.m_rollRate *= factor;
        self.m_yawRate *= factor;
        self.setFlag(PhysicsBehavior_PhysicsFlagsType::HAS_PITCHROLLYAW, self.m_pitchRate != 0.0 || self.m_rollRate != 0.0 || self.m_yawRate != 0.0)
    }
    pub fn scrubVelocityZ(&mut self, desiredVelocity: Real) {
        if desiredVelocity.abs() < 0.001 {
            self.m_vel.z = 0.0
        } else if desiredVelocity < 0.0 && self.m_vel.z < desiredVelocity || desiredVelocity > 0.0 && self.m_vel.z > desiredVelocity {
            self.m_vel.z = desiredVelocity
        }
        self.m_velMag = INVALID_VEL_MAG
    }
    pub fn scrubVelocity2D(&mut self, desiredVelocity: Real) {
        if desiredVelocity < 0.001 {
            (self.m_vel.x, self.m_vel.y) = (0.0, 0.0)
        } else {
            let curVelocity = Sqrt(self.m_vel.x * self.m_vel.x + self.m_vel.y * self.m_vel.y);
            if desiredVelocity > curVelocity {
                return;
            }
            let part = desiredVelocity / curVelocity;
            self.m_vel.x *= part;
            self.m_vel.y *= part
        }
        self.m_velMag = INVALID_VEL_MAG
    }
    /// It stands still. Whoever lay on the ground and slept until now may hang in the air, and has to fall; if he still lies there, he sleeps on.
    pub fn resetDynamicPhysics(w: &mut W, this: Mine<PhysicsBehavior>) {
        let it = &mut w[this];
        (it.m_accel, it.m_prevAccel, it.m_vel) = (Coord3D::default(), Coord3D::default(), Coord3D::default());
        it.m_velMag = 0.0;
        it.m_turning = PhysicsTurningType::TURN_NONE;
        (it.m_yawRate, it.m_rollRate, it.m_pitchRate) = (0.0, 0.0, 0.0);
        it.setFlag(PhysicsBehavior_PhysicsFlagsType::HAS_PITCHROLLYAW, false);
        setWakeFrame(w, this, Self::calcSleepTime(w, this))
    }
    /// Until something happens to who lies still on the ground
    pub fn calcSleepTime(w: &W, this: Mine<PhysicsBehavior>) -> SleepTime {
        let (physics, me) = (&w[this], w.me());
        let sleeps = physics.m_vel == Coord3D::default()
            && physics.m_accel == Coord3D::default()
            && !physics.getFlag(PhysicsBehavior_PhysicsFlagsType::HAS_PITCHROLLYAW)
            && !physics.isMotive(w.getFrame())
            && w[me].m_layer == PathfindLayerEnum::LAYER_GROUND
            && !Object::isAboveTerrain(w, me.idx())
            && physics.m_currentOverlap == ObjectID::INVALID_ID
            && physics.m_previousOverlap == ObjectID::INVALID_ID
            && physics.getFlag(PhysicsBehavior_PhysicsFlagsType::UPDATE_EVER_RUN);
        if sleeps { UPDATE_SLEEP_FOREVER } else { UPDATE_SLEEP_NONE }
    }
    /// It keeps the answer until the velocity changes.
    pub fn getVelocityMagnitude(&mut self) -> Real {
        if self.m_velMag == INVALID_VEL_MAG {
            self.m_velMag = Sqrt(self.m_vel.lengthSqr())
        }
        self.m_velMag
    }
}
class!(PhysicsBehavior = classes::PHYSICS_BEHAVIOR, shared, is UpdateModule BehaviorModule);
