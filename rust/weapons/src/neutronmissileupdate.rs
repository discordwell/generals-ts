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

//! Translated to Rust and changed: NeutronMissileUpdate.cpp: a large missile that rises out of its silo, flies to a place above its target and comes down on it.

use enums::*;
use fields::fields;
use math::basetype::{Coord3D, PI, sqr};
use math::matrix3d::Matrix3D;
use math::trig::ACos;
use math::vector3::Vector3;
use math::wwmath::WWMath;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct NeutronMissileUpdate : UpdateModule, version 1 {
        m_state: NeutronMissileUpdate_MissileStateType = NeutronMissileUpdate_MissileStateType::PRELAUNCH, save;
        m_targetPos: Coord3D, save;
        m_intermedPos: Coord3D, save;
        /// ID of object that launched us (zero if not yet launched)
        m_launcherID: ObjectID = ObjectID::INVALID_ID, save;
        /// where to fire the missile from
        m_attach_wslot: WeaponSlotType = WeaponSlotType::PRIMARY_WEAPON, save;
        m_attach_specificBarrelToUse: i32, save;
        m_accel: Coord3D, save;
        m_vel: Coord3D, save;
        /// time of state change
        m_stateTimestamp: u32, save;
        m_isLaunched: bool, save;
        /// if true, missile will explode on contact
        m_isArmed: bool, save;
        /// when zero, ok to start turning
        m_noTurnDistLeft: Real, save;
        m_reachedIntermediatePos: bool = true, save;
        m_frameAtLaunch: u32, save;
        m_heightAtLaunch: Real, save;
        m_deliveryDecal: RadiusDecal, save(snapshot);
        m_exhaustSysTmpl: ParticleSystemTemplateRef, save;
    }
}
use NeutronMissileUpdate_MissileStateType as State;
const STRAIGHT_DOWN_SLOW_FACTOR: Real = 0.5;

class!(NeutronMissileUpdate = classes::NEUTRON_MISSILE_UPDATE, private, is UpdateModule BehaviorModule);

/// The number of its circle on the ground
const DECAL: u8 = 0;

impl NeutronMissileUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<NeutronMissileUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            (w[me].m_noTurnDistLeft, w[me].m_stateTimestamp) = (data.m_initialDist, w.getFrame())
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        onDie: Some(|w, this, _| Self::clearDecal(w, own(this))),
        projectile: Some(&ProjectileUpdateInterface {
            projectileLaunchAtObjectOrPosition: |w, this, launch| Self::launchAt(w, own(this), launch),
            projectileFireAtObjectOrPosition: |w, this, victim, pos, _, exhaust| Self::fire(w, own(this), victim, *pos, exhaust),
            projectileHandleCollision: |w, this, other| Self::handleCollision(w, own(this), other),
            projectileComesDown: |_, _| false,
            projectileIsArmed: |w, this| w[own::<Self>(this)].m_isArmed,
            projectileGetLauncherID: |w, this| w[own::<Self>(this)].m_launcherID,
            setFramesTillCountermeasureDiversionOccurs: |_, _, _| {},
            projectileNowJammed: |_, _| {},
        }),
        ..ModuleClass::of::<Self>()
    };

    /// Prepares the missile for launch via proper weapon-system channels
    fn launchAt(w: &mut Now, this: Idx<Self>, launch: &ProjectileLaunch) {
        let launcherID = w.getID(launch.launcher);
        let itsVelocity = w[launch.launcher].m_physics.map_or(Coord3D::default(), |physics| w[physics].m_vel);
        let it = &mut w[this];
        (it.m_launcherID, it.m_attach_wslot, it.m_attach_specificBarrelToUse, it.m_vel) = (launcherID, launch.slot, launch.barrel, itsVelocity);
        Self::fire(w, this, launch.victim, launch.victimPos, launch.exhaust)
    }
    /// The actual firing of the missile once setup.
    fn fire(w: &mut Now, this: Idx<Self>, victim: Option<Obj>, victimPos: Coord3D, exhaust: ParticleSystemTemplateRef) {
        w[this].m_exhaustSysTmpl = exhaust;
        let (d, now, me) = (data::<NeutronMissileUpdateModuleData>(w, this), w.getFrame(), w.owner::<_, Object>(this));
        // in this case, we are aiming at the ground and need to stay aiming at the ground.
        let target = victim.map_or(victimPos, |victim| *w[victim].getPosition());
        let it = &mut w[this];
        (it.m_state, it.m_stateTimestamp) = (State::LAUNCH, now);
        (it.m_targetPos, it.m_intermedPos) = (target, Coord3D { z: target.z + d.m_targetFromDirectlyAbove, ..target });
        let Some(me) = me else { return };
        let (player, mut decal) = (Object::getPlayerIndex(w, me), std::mem::take(&mut w[this].m_deliveryDecal));
        decal.createRadiusDecal(&mut w.be(me), DECAL, &d.m_deliveryDecalTemplate, &target, d.m_deliveryDecalRadius, player);
        w[this].m_deliveryDecal = decal
    }
    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(
            w,
            |_| true,
            |w, this: Mine<Self>| {
                let (d, player) = (data::<NeutronMissileUpdateModuleData>(w, this.idx()), Object::getPlayerIndex(w, w.me().idx()));
                w[this].m_deliveryDecal.clone().again(w, DECAL, &d.m_deliveryDecalTemplate, d.m_deliveryDecalRadius, player)
            },
        )
    }
    fn clearDecal(w: &mut Now, this: Idx<Self>) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let mut decal = std::mem::take(&mut w[this].m_deliveryDecal);
        decal.clear(&mut w.be(me), DECAL)
    }

    /// Implement LAUNCH state
    fn doLaunch(w: &mut W, this: Mine<Self>) {
        let (d, me) = (data::<NeutronMissileUpdateModuleData>(w, this.idx()), w.me());
        if !w[this].m_isLaunched {
            // if our launch vehicle is gone, destroy ourselves
            let Some(launcher) = w.findObjectByID(w[this].m_launcherID) else {
                w[this].m_launcherID = ObjectID::INVALID_ID;
                return damage::destroyMyself(w);
            };
            let bone = Drawable_getProjectileLaunchOffset(w, launcher, w[this].m_attach_wslot, w[this].m_attach_specificBarrelToUse, None);
            let mut world = Matrix3D::Multiply(w[launcher].getTransformMatrix(), &bone.map_or(Matrix3D::Identity, |it| it.launchPos));
            // the missile on the raising up launch platform is actually 45 degrees from the missile that is flying around the world ... we want to rotate it "on end and in place" so that we don't see any decals on the side of the missile 'pop' to the new angle
            world.Rotate_X(PI / 2.0);
            setTransformMatrix(w, &world);
            let launcherID = w[this].m_launcherID;
            w[me].m_experienceTracker.m_experienceSink = launcherID;
            effectOn(w, d.m_launchFX, me.idx());
            let (z, now) = (w[me].getPosition().z, w.getFrame());
            let it = &mut w[this];
            it.m_isLaunched = true;
            it.m_reachedIntermediatePos &= d.m_targetFromDirectlyAbove == 0.0;
            (it.m_heightAtLaunch, it.m_frameAtLaunch) = (z, now)
        }
        // fall
        let pos = *w[me].getPosition() + w[this].m_vel;
        setPosition(w, &pos);
        effectOn(w, d.m_ignitionFX, me.idx());
        let (now, exhaust) = (w.getFrame(), w[this].m_exhaustSysTmpl);
        particlesOn(w, exhaust);
        // arm the missile's "warhead"
        (w[this].m_state, w[this].m_stateTimestamp, w[this].m_isArmed) = (State::ATTACK, now, true)
    }

    /// Implement ATTACK state
    fn doAttack(w: &mut W, this: Mine<Self>) {
        let (d, me, now) = (data::<NeutronMissileUpdateModuleData>(w, this.idx()), w.me(), w.getFrame());
        let mut speed = d.m_relativeSpeed;
        if d.m_targetFromDirectlyAbove != 0.0 && w[this].m_reachedIntermediatePos {
            speed *= STRAIGHT_DOWN_SLOW_FACTOR
        }
        // if we're still in the no-turning-time, OR if we're out of fuel
        let mx = if w[this].m_noTurnDistLeft > 0.0 {
            *w[me].getTransformMatrix()
        } else {
            let to = if w[this].m_reachedIntermediatePos { w[this].m_targetPos } else { w[this].m_intermedPos };
            turnTowards(w[me].getTransformMatrix(), w[me].getPosition(), &to, d.m_maxTurnRate)
        };
        // get true forward direction of missile. Move forward along forward direction
        let mut dir = mx.Get_X_Vector();
        dir.Normalize();
        let (speed, damping) = thrust(w, speed, d.m_forwardDamping);
        let it = &mut w[this];
        it.m_accel = Coord3D { x: speed * dir.X - damping * it.m_vel.x, y: speed * dir.Y - damping * it.m_vel.y, z: speed * dir.Z - damping * it.m_vel.z };
        it.m_vel += it.m_accel;

        let pos = *w[me].getPosition();
        let elapsed = now.wrapping_sub(w[this].m_frameAtLaunch);
        if d.m_specialSpeedTime > 0 && elapsed < d.m_specialSpeedTime {
            let timeFrac = elapsed as Real / d.m_specialSpeedTime as Real;
            let accelFactor = if d.m_specialAccelFactor < 0.01 { 0.01 } else { d.m_specialAccelFactor };
            let z = w[this].m_heightAtLaunch + sqr(accelFactor * timeFrac) / accelFactor * d.m_specialSpeedHeight;
            w[this].m_vel = Coord3D { x: 0.0, y: 0.0, z: z - pos.z };
            if d.m_specialJitterDistance > 0.0 {
                // How it trembles: numbers of the simulation, although only the drawing uses them.
                let amplitude = (1.0 - timeFrac) * d.m_specialJitterDistance;
                let by = Vector3::new(0.0, w.real(-1.0, 1.0) * amplitude, w.real(-1.0, 1.0) * amplitude);
                seenBeside(w, Matrix3D::Rotate_Vector(&mx, &by))
            }
        } else if elapsed == d.m_specialSpeedTime && d.m_specialJitterDistance > 0.0 {
            seenBeside(w, Vector3::default())
        }
        let pos = pos + w[this].m_vel;
        setTransformMatrix(w, &mx);
        setPosition(w, &pos)
    }

    fn handleCollision(w: &mut Now, this: Idx<Self>, other: Option<Obj>) -> bool {
        let Some(me) = w.owner::<_, Object>(this) else { return true };
        // check if our warhead is "armed" - if not, we are inert. Don't hit your own launcher, ever.
        if w[this].m_isArmed && other.is_none_or(|it| w.getID(it) != w[this].m_launcherID) {
            // collided with something... blow'd up! kill it (vs destroying it) so that its Die modules are called
            Self::clearDecal(w, this);
            Object_kill(w, me);
            w[this].m_state = State::DEAD;
            // mark ourself as "no collisions" (since we might still exist in slow death mode)
            w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_NO_COLLISIONS, true)
        }
        true
    }

    /// Simulate one frame of a missile's behavior
    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let me = w.me();
        if !w[this].m_reachedIntermediatePos {
            let to = w[this].m_intermedPos;
            if getDistanceSquaredToPos(w, me.idx(), &to, DistanceCalculationType::FROM_CENTER_3D) <= sqr(w[me].m_geometryInfo.getBoundingSphereRadius()) {
                w[this].m_reachedIntermediatePos = true;
                setPosition(w, &to);
                w[this].m_vel = Coord3D { x: 0.0, y: 0.0, z: -w[this].m_vel.length() * STRAIGHT_DOWN_SLOW_FACTOR }
            }
        }
        let oldPos = *w[me].getPosition();
        let oldPosValid = w[this].m_state == State::ATTACK; // not valid till *after* we've launched
        match w[this].m_state {
            State::LAUNCH => Self::doLaunch(w, this),
            State::ATTACK => Self::doAttack(w, this),
            _ => {}
        }
        if w[this].m_noTurnDistLeft > 0.0 && oldPosValid {
            let way = *w[me].getPosition() - oldPos;
            w[this].m_noTurnDistLeft -= WWMath::Sqrt(sqr(way.x) + sqr(way.y) + sqr(way.z))
        }
        if matches!(w[this].m_state, State::LAUNCH | State::ATTACK) && !Object::isAboveTerrain(w, me.idx()) {
            // Object::onCollide with the ground
            let (pos, normal) = (*w[me].getPosition(), Coord3D { x: 0.0, y: 0.0, z: -1.0 });
            for module in w[me].m_behaviors.clone().iter() {
                if let Some(onCollide) = moduleClass(w, *module).onCollide {
                    let module = w.mine(*module);
                    onCollide(w, module, None, &pos, &normal)
                }
            }
        }
        UPDATE_SLEEP_NONE
    }
}

/// Its picture stands so far beside it, turned with it, from now on.
fn seenBeside(w: &mut W, by: Vector3) {
    let who = w.getID(w.me().idx());
    show(w, Audience::Thing, Seen::Offset { who, offset: Coord3D { x: by.X, y: by.Y, z: by.Z } })
}
/// What it adds to its speed in a step, and what the air takes of it: so that at 60 steps a second it is as fast, and gets so as soon, as at 30.
fn thrust(w: &W, speed: Real, damping: Real) -> (Real, Real) {
    if stepsPerFrame(w) == 1.0 {
        return (speed, damping);
    }
    if damping <= 0.0 {
        return (perStep(w, perStep(w, speed)), 0.0);
    }
    let each = 1.0 - eachStep(w, 1.0 - damping);
    (perStep(w, speed / damping) * each, each)
}

/// calcTransform: orient toward destination, as far as it can turn
fn turnTowards(mtx: &Matrix3D, from: &Coord3D, to: &Coord3D, maxTurnRate: Real) -> Matrix3D {
    let (objPos, mut otherDir) = (vector(from), vector(&(*to - *from)));
    let objDir = Matrix3D::Rotate_Vector(mtx, &Vector3::new(1.0, 0.0, 0.0));
    otherDir.Normalize();
    // dot of two unit vectors is cos of angle between them. bound it in case of numerical error
    let c = Vector3::Dot_Product(&objDir, &otherDir);
    let c = if c < -1.0 {
        -1.0
    } else if c > 1.0 {
        1.0
    } else {
        c
    };
    let newDir = if ACos(c).abs() < maxTurnRate {
        otherDir // close enough -- point exactly in the right dir
    } else {
        // nah, turn as much as we can... this is icky, 'cuz we need to rotate around the axis perpendicular to these two vecs. cross of two vectors is the perpendicular axis
        let axis = Vector3::Normalized_Cross_Product(&objDir, &otherDir);
        Matrix3D::Rotate_Vector(&Matrix3D::of_Vector3_float(&axis, maxTurnRate), &objDir)
    };
    let mut new = Matrix3D::default();
    new.buildTransformMatrix(&objPos, &newDir);
    new
}
