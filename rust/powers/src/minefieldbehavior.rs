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

//! Translated to Rust and changed: of MinefieldBehavior.cpp and MinefieldBehavior.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

pub const MAX_IMMUNITY: usize = 3;

fields! {
    #[derive(Clone)]
    pub struct MinefieldBehavior_DetonatorInfo, state {
        id: ObjectID = ObjectID::INVALID_ID, state;
        /// where
        place: Coord3D, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct MinefieldBehavior_ImmuneInfo, state {
        id: ObjectID = ObjectID::INVALID_ID, state;
        collideTime: u32, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct MinefieldBehavior : UpdateModule, state {
        m_virtualMinesRemaining: u32, state;
        m_nextDeathCheckFrame: u32, state;
        m_scootFramesLeft: u32, state;
        m_scootVel: Coord3D, state;
        m_scootAccel: Coord3D, state;
        m_ignoreDamage: bool, state;
        m_regenerates: bool, state;
        m_draining: bool, state;
        m_immunes: [MinefieldBehavior_ImmuneInfo; MAX_IMMUNITY], state;
        m_detonators: Vec<MinefieldBehavior_DetonatorInfo>, state;
    }
}
class!(MinefieldBehavior = classes::MINEFIELD_BEHAVIOR, private, is UpdateModule BehaviorModule);
// XFER 1

impl MinefieldBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("MinefieldBehavior.MinefieldBehavior")),
        update: Some(|_, _| later("MinefieldBehavior.update")),
        onDie: Some(|_, _, _| notYet("MinefieldBehavior.onDie")),
        onDamage: Some(|_, _, _| notYet("MinefieldBehavior.onDamage")),
        onHealing: Some(|_, _, _| notYet("MinefieldBehavior.onHealing")),
        onCollide: Some(|_, _, _, _, _| notYet("MinefieldBehavior.onCollide")),
        ..ModuleClass::unsaved::<Self>()
    };
}
