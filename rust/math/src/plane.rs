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

// Translated to Rust and changed: WWMath/plane.h. Only planes through three points and where a line meets them.

use crate::vector3::Vector3;

/** All points p with N * p = D. */
#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct PlaneClass {
    /** Normal of the plane */
    pub N: Vector3,
    /** Distance along the normal from the origin */
    pub D: f32,
}

impl Default for PlaneClass {
    fn default() -> PlaneClass {
        PlaneClass { N: Vector3::new(0.0, 0.0, 1.0), D: 0.0 }
    }
}

impl PlaneClass {
    pub fn of_Vector3_Vector3_Vector3(point1: &Vector3, point2: &Vector3, point3: &Vector3) -> PlaneClass {
        let mut N = Vector3::Cross_Product(&(*point2 - *point1), &(*point3 - *point1));
        if N == Vector3::default() {
            // They are colinear - return default plane (constructors can't fail).
            return PlaneClass::default();
        }
        // Points are not colinear. Normalize N and calculate D.
        N.Normalize();
        PlaneClass { N, D: Vector3::Dot_Product(&N, point1) }
    }

    /** Where the line meets the plane, as a fraction of the way from p0 to p1, and whether that is between them. None when it is parallel to the plane. */
    pub fn Compute_Intersection(&self, p0: &Vector3, p1: &Vector3) -> Option<(f32, bool)> {
        let den = Vector3::Dot_Product(&self.N, &(*p1 - *p0));
        if den == 0.0 {
            return None;
        }
        let num = -(Vector3::Dot_Product(&self.N, p0) - self.D);
        let t = num / den;
        Some((t, !(t < 0.0 || t > 1.0)))
    }
}
