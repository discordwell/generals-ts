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

//! Translated to Rust and changed: LocomotorSet.cpp: the ways to move that a unit has at the same time, for land, water, cliffs, air.

use crate::LocomotorMembers;
use enums::LocomotorSurfaceType;
use members::members;
use object::*;

#[members]
impl LocomotorSet {
    pub fn clear(&mut self) {
        self.m_locomotors.clear();
        self.m_validLocomotorSurfaces = 0;
        self.m_downhillOnly = false
    }
    pub fn addLocomotor(w: &mut W, this: Mine<LocomotorSet>, lt: LocomotorTemplateRef) {
        let loco = Locomotor::new(w, lt);
        let template = loco.template(w);
        let set = &mut w[this];
        set.m_locomotors.push(loco);
        set.m_validLocomotorSurfaces |= template.m_surfaces as i32;
        set.m_downhillOnly |= template.m_downhillOnly
    }
    /// The place of the first one for one of these kinds of ground.
    pub fn findLocomotor(w: &W, this: Mine<LocomotorSet>, t: LocomotorSurfaceType) -> Option<u32> {
        let mut all = w[this].m_locomotors.iter();
        all.position(|it| it.template(w).m_surfaces & t.0 as u32 != 0).map(|at| at as u32)
    }
}
