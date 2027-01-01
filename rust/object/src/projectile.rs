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

//! Translated to Rust and changed: ProjectileUpdateInterface of BehaviorModule.h: what a module does that flies a projectile. The classes that have it say so in their `ModuleClass`.

use crate::*;
use enums::*;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;

/// What projectileLaunchAtObjectOrPosition is given.
#[derive(Clone, Copy)]
pub struct ProjectileLaunch {
    /// Without one it flies to the place.
    pub victim: Option<Obj>,
    pub victimPos: Coord3D,
    pub launcher: Obj,
    pub slot: WeaponSlotType,
    pub barrel: i32,
    pub detWeap: WeaponTemplateRef,
    /// Its trail, by the rank of whoever shoots
    pub exhaust: ParticleSystemTemplateRef,
}

/// All of it is asked in deeds.
#[derive(Clone, Copy)]
pub struct ProjectileUpdateInterface {
    pub projectileLaunchAtObjectOrPosition: fn(&mut Now, Idx<BehaviorModule>, &ProjectileLaunch),
    /// The second half of it, for what a plane lets go: it is where it is, and flies from there to the victim or the place.
    pub projectileFireAtObjectOrPosition: fn(&mut Now, Idx<BehaviorModule>, Option<Obj>, &Coord3D, WeaponTemplateRef, ParticleSystemTemplateRef),
    /// It has met somebody, or the ground: true if that is all there is to it.
    pub projectileHandleCollision: fn(&mut Now, Idx<BehaviorModule>, Option<Obj>) -> bool,
    /// It has come to the ground a little before the end of its way: true if it bursts as at the end of it.
    pub projectileComesDown: fn(&mut Now, Idx<BehaviorModule>) -> bool,
    /// Macro mode: it is where it was sent, in the step in which it was fired, and has met the one whom it was sent to.
    pub projectileArrives: fn(&mut Now, Idx<BehaviorModule>, Option<Obj>, &Coord3D),
    /// return true if the missile is armed and ready to explode
    pub projectileIsArmed: fn(&Now, Idx<BehaviorModule>) -> bool,
    /// return the ID of the object that fired this
    pub projectileGetLauncherID: fn(&Now, Idx<BehaviorModule>) -> ObjectID,
    /// Number of frames till missile diverts to countermeasures.
    pub setFramesTillCountermeasureDiversionOccurs: fn(&mut Now, Idx<BehaviorModule>, u32),
    /// We lose our Object victim and scatter to the ground
    pub projectileNowJammed: fn(&mut Now, Idx<BehaviorModule>),
}

impl Object {
    /// Object::getProjectileUpdateInterface: the first module that is one, with its functions.
    pub fn getProjectileUpdateInterface(w: &W, this: Obj) -> Option<(Idx<BehaviorModule>, &'static ProjectileUpdateInterface)> {
        w[this].m_behaviors.iter().find_map(|&module| moduleClass(w, module).projectile.map(|it| (module, it)))
    }
}

/// Where the muzzle is in the model, and around what a turret turns: what the picture's bones say.
#[derive(Clone, Copy)]
pub struct LaunchOffset {
    pub launchPos: Matrix3D,
    pub turretRotPos: Coord3D,
    pub turretPitchPos: Coord3D,
}
