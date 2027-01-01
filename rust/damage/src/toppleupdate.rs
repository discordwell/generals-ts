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

//! Translated to Rust and changed: ToppleUpdate.cpp: what stands until it is hit, and then falls over: trees, lamps, fences. It hits the ground, bounces and lies still.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, PI, REAL_TO_INT_FLOOR};
use math::matrix3d::Matrix3D;

use math::trig::{Cos, Sin, normalizeAngle, stdAngleDiff};
use math::vector3::Vector3;
use math::wwmath::WWMath;
use members::members;
use object::*;

/// this is our "bounce" limit -- slightly less than 90 degrees, to account for slop.
const ANGULAR_LIMIT: Real = PI / 2.0 - PI / 64.0;
/// if the velocity after a bounce will be this or lower, just stop at zero. Radians in a frame
const VELOCITY_BOUNCE_LIMIT: Real = 0.01;
/// and if this low, then skip the bounce sound
const VELOCITY_BOUNCE_SOUND_LIMIT: Real = 0.03;

fields! {
    #[derive(Clone)]
    pub struct ToppleUpdate : UpdateModule, version 1 {
        /// radians per frame
        m_angularVelocity: Real, save;
        /// Acceleration angularVelocity is increasing
        m_angularAcceleration: Real, save;
        /// Z-less direction we are toppling
        m_toppleDirection: Coord3D, save;
        m_toppleState: ToppleUpdate_ToppleState = ToppleUpdate_ToppleState::TOPPLE_UPRIGHT, save;
        /// How much have I rotated so I know when to bounce.
        m_angularAccumulation: Real, save;
        /// how much to modify x angle each frame
        m_angleDeltaX: Real, save;
        /// how many frames to tweak x angle
        m_numAngleDeltaX: i32, save;
        /// Saved, but nobody asks for it.
        m_doBounceFX: bool, save;
        m_options: u32 = 0, save;
        /// stump generated, if any
        m_stumpID: ObjectID = ObjectID::INVALID_ID, save;
    }
}
class!(ToppleUpdate = classes::TOPPLE_UPDATE, private, is UpdateModule BehaviorModule);

#[members(Topple)]
impl Object {
    /// It falls over in this direction, if it can and has not yet. The speed is that of what pushes it.
    pub fn topple(w: &mut Now, this: Obj, toppleDirection: &Coord3D, toppleSpeed: Real, options: u32) {
        deed!(w, Object.topple, this, *toppleDirection, toppleSpeed, options);
        if let Some(topple) = Object::findModule::<ToppleUpdate>(w, this)
            && w[topple].m_toppleState == ToppleUpdate_ToppleState::TOPPLE_UPRIGHT
        {
            ToppleUpdate::applyTopplingForce(w, this, topple, toppleDirection, toppleSpeed, options)
        }
    }
}

impl ToppleUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|w, this| Self::update(w, this.cast())),
        onCollide: Some(|w, _, other, _, _| Self::onCollide(w, other)),
        ..ModuleClass::of::<Self>()
    };

    /// Start the toppling process by giving a force vector
    fn applyTopplingForce(w: &mut Now, obj: Obj, this: Idx<Self>, toppleDirection: &Coord3D, toppleSpeed: Real, options: u32) {
        if w[obj].isEffectivelyDead() {
            return;
        }
        let d = data::<ToppleUpdateModuleData>(w, this);
        sleepOf(w, obj, this, UPDATE_SLEEP_NONE);
        if d.m_killWhenStartToppled {
            sleepOf(w, obj, this, UPDATE_SLEEP_FOREVER);
            return Object::kill(w, obj);
        }
        let mut direction = *toppleDirection;
        direction.normalize();
        ScriptEngine_adjustToppleDirection(w, obj, &mut direction);
        // toppleSpeed is a way in one step already, and gets faster in each: so once more per step.
        w[this].m_angularVelocity = toppleSpeed * d.m_initialVelocityPercent;
        w[this].m_angularAcceleration = perStep(w, toppleSpeed * d.m_initialAccelPercent);
        (w[this].m_toppleState, w[this].m_options) = (ToppleUpdate_ToppleState::TOPPLE_FALLING, options);

        // rotate around the z-axis so that our x-axis is perpendicular to the topple direction. this is really a trick to ensure that relatively planar things (eg, streetlights) fall parallel to the ground, so that they don't up
        // sticking thru the ground. yeah, it assumes the models are constructed appropriately, but is a cheap way of minimizing the problem. (srj)
        let curAngleX = normalizeAngle(w[obj].getOrientation());
        let mut toppleAngle = normalizeAngle(WWMath::Atan2(direction.y, direction.x));
        if d.m_toppleLeftOrRightOnly {
            // it's a fence or such, and can only topple left or right, so pick the closest
            toppleAngle = angleClosestTo(curAngleX + PI / 2.0, curAngleX - PI / 2.0, toppleAngle);
            (direction.x, direction.y) = (Cos(toppleAngle), Sin(toppleAngle));
            // go ahead and remove it from the pathfinder now, rather than waiting for the topple to finish.... since we might be in a slightly different position when toppled, which can confuse the pathfinder and not de-obstacle
            // everything correctly
            Pathfinder_removeObjectFromPathfindMap(w, obj)
        }
        // desired angle is toppleAngle +/- pi/2, whichever is closer to curangle
        let desiredAngleX = angleClosestTo(toppleAngle + PI / 2.0, toppleAngle - PI / 2.0, curAngleX);
        let it = &mut w[this];
        it.m_toppleDirection = direction;
        it.m_numAngleDeltaX = REAL_TO_INT_FLOOR(ANGULAR_LIMIT / (it.m_angularVelocity * 2.0)).max(1);
        it.m_angleDeltaX = (desiredAngleX - curAngleX) / it.m_numAngleDeltaX as Real;
        w[obj].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_TOPPLED, true);
        effectOn(&mut w.be(obj), d.m_toppleFX, obj);

        // if this is a tree, create a stump
        let stump = thingNamed(w, &d.m_stumpName);
        if stump.is_some() {
            let stump = TheThingFactory_newObject(w, stump, None);
            let (at, angle) = (*w[obj].getPosition(), w[obj].getOrientation());
            setPosition(&mut w.be(stump), &at);
            setOrientation(&mut w.be(stump), angle);
            w[this].m_stumpID = w.getID(stump);
            // if we are "burned", then we will burn our stump
            if w[obj].m_modelCondition.test(ModelConditionFlagType::MODELCONDITION_BURNED) {
                w[stump].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_BURNED, true)
            }
        }
    }

    /// Keep track of rotational fall distance, bounce and/or stop when needed.
    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        if w[this].m_toppleState != ToppleUpdate_ToppleState::TOPPLE_FALLING {
            return UPDATE_SLEEP_FOREVER;
        }
        let (d, me) = (data::<ToppleUpdateModuleData>(w, this.idx()), w.me());
        if w[this].m_numAngleDeltaX != 0 {
            let mut xfrm = *w[me].getTransformMatrix();
            xfrm.In_Place_Pre_Rotate_Z(w[this].m_angleDeltaX);
            setTransformMatrix(w, &xfrm);
            w[this].m_numAngleDeltaX -= 1
        }
        let (mut curVelToUse, done, direction) = (w[this].m_angularVelocity, w[this].m_angularAccumulation, w[this].m_toppleDirection);
        if done + curVelToUse > ANGULAR_LIMIT {
            curVelToUse = ANGULAR_LIMIT - done
        }
        let mut xfrm = *w[me].getTransformMatrix();
        xfrm.In_Place_Pre_Rotate_X(-curVelToUse * direction.y);
        xfrm.In_Place_Pre_Rotate_Y(curVelToUse * direction.x);
        setTransformMatrix(w, &xfrm);

        let (stop, loud) = (perStep(w, VELOCITY_BOUNCE_LIMIT), perStep(w, VELOCITY_BOUNCE_SOUND_LIMIT));
        let it = &mut w[this];
        it.m_angularAccumulation += curVelToUse;
        if it.m_angularAccumulation >= ANGULAR_LIMIT && it.m_angularVelocity > 0.0 {
            // Hit so either bounce or stop if too little remaining velocity.
            it.m_angularVelocity *= -d.m_bounceVelocityPercent;
            let options = it.m_options as i32;
            if options & TOPPLE_OPTIONS_NO_BOUNCE != 0 || it.m_angularVelocity.abs() < stop {
                // too slow, just stop
                (it.m_angularVelocity, it.m_toppleState) = (0.0, ToppleUpdate_ToppleState::TOPPLE_DOWN);
                let (obj, this) = (me.idx(), this.idx());
                w.then(rank::DAMAGE, obj, move |w| Self::layDown(w, obj, this))
            } else if it.m_angularVelocity.abs() >= loud && options & TOPPLE_OPTIONS_NO_FX == 0 {
                // fast enough bounce to warrant the bounce fx
                effectOn(w, d.m_bounceFX, me.idx())
            }
        } else {
            it.m_angularVelocity += it.m_angularAcceleration
        }
        UPDATE_SLEEP_NONE
    }
    /// It lies on the ground now, and most things are dead then.
    fn layDown(w: &mut Now, obj: Obj, this: Idx<Self>) {
        let (d, stump) = (data::<ToppleUpdateModuleData>(w, this), w[this].m_stumpID);
        if d.m_killWhenToppled {
            deathByToppling(w, obj);
            if d.m_reorientToppledRubble {
                // we have a separate rubble state that needs to be upright, and centered on the new "center" pos...
                let top = Vector3 { X: 0.0, Y: 0.0, Z: w[obj].m_geometryInfo.getMaxHeightAbovePosition() };
                let pos = Matrix3D::Transform_Vector(w[obj].getTransformMatrix(), &top);
                let mut me = w.be(obj);
                setPosition(&mut me, &Coord3D { x: pos.X, y: pos.Y, z: pos.Z });
                // this relies on the fact that setOrientation always forces us straight up in the Z axis!
                let angle = me[obj].getOrientation();
                setOrientation(&mut me, angle)
            }
        }
        if d.m_killStumpWhenToppled
            && let Some(stump) = w.findObjectByID(stump)
        {
            deathByToppling(w, stump)
        }
    }

    fn onCollide(w: &mut W, other: Option<Obj>) {
        let Some(other) = other.filter(|it| Object::getTemplate(w, *it).m_crusherLevel > 1) else { return };
        // Give a vector with direction to thing and my speed.
        let me = w.me().idx();
        let (mine, his) = (*w[me].getPosition(), *w[other].getPosition());
        let toppleVector = Coord3D { x: mine.x - his.x, y: mine.y - his.y, z: 0.0 };
        let speed = w[other].m_physics.map_or(0.0, |physics| w[physics].m_vel.length());
        w.then(rank::DAMAGE, me, move |w| Object::topple(w, me, &toppleVector, speed, TOPPLE_OPTIONS_NONE as u32))
    }
}

fn angleClosestTo(a1: Real, a2: Real, desired: Real) -> Real {
    let (a1, a2) = (normalizeAngle(a1), normalizeAngle(a2));
    if stdAngleDiff(desired, a1).abs() < stdAngleDiff(desired, a2).abs() { a1 } else { a2 }
}
/// use a special "topppling" damage type here so that toppled stuff can have different damage/die modules for toppled-death vs other-death
fn deathByToppling(w: &mut Now, obj: Obj) {
    let in_ = DamageInfoInput {
        m_damageType: DamageType::DAMAGE_UNRESISTABLE,
        m_deathType: DeathType::DEATH_TOPPLED,
        m_amount: HUGE_DAMAGE_AMOUNT,
        ..Default::default()
    };
    Object::attemptDamage(w, obj, &mut DamageInfo { in_, ..Default::default() })
}
