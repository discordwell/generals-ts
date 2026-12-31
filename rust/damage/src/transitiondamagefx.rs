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

//! Translated to Rust and changed: of TransitionDamageFX.cpp and TransitionDamageFX.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;

const BODYDAMAGETYPE_COUNT: usize = BodyDamageType::BODYDAMAGETYPE_COUNT.0 as usize;

fields! {
    #[derive(Clone)]
    pub struct TransitionDamageFX : DamageModule, version 1 {
        m_particleSystemID: [[ParticleSystemID; DAMAGE_MODULE_MAX_FX as usize]; BODYDAMAGETYPE_COUNT], save(with xfer::pieces);
    }
}
class!(TransitionDamageFX = classes::TRANSITION_DAMAGE_FX, private, is DamageModule BehaviorModule);

impl TransitionDamageFX {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("TransitionDamageFX.TransitionDamageFX")),
        onBodyDamageStateChange: Some(|_, _, _, _, _| notYet("TransitionDamageFX.onBodyDamageStateChange")),
        ..ModuleClass::of::<Self>()
    };
}
