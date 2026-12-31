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

// Translated to Rust and changed: of obbox.h what the draw modules ask for.

use crate::matrix3::Matrix3x3;
use crate::matrix3d::Matrix3D;
use crate::vector3::Vector3;

/** A box in any direction: its center, half of its size, and the rotation. A corner is Center + Basis * Extent. */
#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct OBBoxClass {
    pub Basis: Matrix3x3,
    pub Center: Vector3,
    pub Extent: Vector3,
}

impl OBBoxClass {
    pub const fn new(center: Vector3, extent: Vector3) -> OBBoxClass {
        OBBoxClass { Basis: Matrix3x3::Identity, Center: center, Extent: extent }
    }

    pub fn Transform(&self, tm: &Matrix3D) -> OBBoxClass {
        OBBoxClass { Basis: Matrix3x3::Multiply_Matrix3D_Matrix3x3_Matrix3x3(tm, &self.Basis), Center: *tm * self.Center, Extent: self.Extent }
    }
}
