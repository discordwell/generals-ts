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

//! Translated to Rust and changed: Locomotor.h and LocomotorSet.h: what of its way to move a unit remembers. The templates are in the crate `rules`, and what a locomotor does is in `moving`.

use crate::*;
use fields::fields;
use math::basetype::Coord3D;

fields! {
    #[derive(Clone)]
    pub struct Locomotor, version 2 {
        m_donutTimer: u32, save(since 2);
        m_maintainPos: Coord3D, save;
        m_brakingFactor: Real, save;
        m_maxLift: Real, save;
        m_maxSpeed: Real, save;
        m_maxAccel: Real, save;
        m_maxBraking: Real, save;
        m_maxTurnRate: Real, save;
        m_closeEnoughDist: Real, save;
        m_flags: u32, save;
        m_preferredHeight: Real, save;
        m_preferredHeightDamping: Real, save;
        m_angleOffset: Real, save;
        m_offsetIncrement: Real, save;
        /// In a file it stands before all this, written by its set.
        m_template: LocomotorTemplateRef, state;
    }
}
fields! {
    /// All locomotors of a unit. Which of them moves it says `AIUpdateInterface::m_curLocomotor`.
    #[derive(Clone)]
    pub struct LocomotorSet, state {
        m_locomotors: Vec<Locomotor>, state;
        m_validLocomotorSurfaces: i32, state;
        m_downhillOnly: bool, state;
    }
}
class!(LocomotorSet = classes::LOCOMOTOR_SET, private);
