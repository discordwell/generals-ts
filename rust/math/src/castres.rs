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

// Translated to Rust and changed: castres.h.

use crate::vector3::Vector3;

/** Result of a volume or ray cast operation. */
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CastResultStruct {
    /** was the inital configuration interpenetrating something? */
    pub StartBad: bool,
    /** fraction of the move up until collision */
    pub Fraction: f32,
    /** surface normal at the collision point */
    pub Normal: Vector3,
    /** surface type of polygon at collision point (see W3D_SURFACE_TYPES in w3d_file.h) */
    pub SurfaceType: u32,
    /** This signals the collision code to compute the point of collision */
    pub ComputeContactPoint: bool,
    /** This will be set to the point of collision if ComputeContactPoint is true */
    pub ContactPoint: Vector3,
}

impl Default for CastResultStruct {
    fn default() -> CastResultStruct {
        CastResultStruct {
            StartBad: false,
            Fraction: 1.0,
            Normal: Vector3::default(),
            SurfaceType: 0,
            ComputeContactPoint: false,
            ContactPoint: Vector3::default(),
        }
    }
}

impl CastResultStruct {
    pub fn Reset(&mut self) {
        *self = CastResultStruct::default();
    }
}
