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

//! Translated to Rust and changed: of DumbProjectileBehavior.cpp and DumbProjectileBehavior.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct DumbProjectileBehavior : UpdateModule, version 1 {
        /// ID of object that launched us (zero if not yet launched)
        m_launcherID: ObjectID = ObjectID::INVALID_ID, save;
        /// ID of object we are targeting (zero if not yet launched)
        m_victimID: ObjectID = ObjectID::INVALID_ID, save;
        m_flightPathSegments: i32, save;
        m_flightPathSpeed: Real, save;
        m_flightPathStart: Coord3D, save;
        m_flightPathEnd: Coord3D, save;
        /// weapon to fire at end (or null)
        m_detonationWeaponTmpl: WeaponTemplateRef, save;
        /// if we haven't collided by this frame, blow up anyway
        m_lifespanFrame: u32, save;
        /// The frame by frame flight path in a Bezier curve
        m_flightPath: Vec<Coord3D>, state;
        /// Our current index in the flight path vector. Quicker than popping off.
        m_currentFlightPathStep: i32, state;
        m_extraBonusFlags: u32, state;
        m_hasDetonated: bool, state;
    }
}
class!(DumbProjectileBehavior = classes::DUMB_PROJECTILE_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl DumbProjectileBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("DumbProjectileBehavior.update")),
        loadPostProcess: Some(|_, _| notYet("DumbProjectileBehavior.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
