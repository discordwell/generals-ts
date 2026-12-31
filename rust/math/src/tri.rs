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

// Translated to Rust and changed: tri.h and tri.cpp of WWMath. Only what the game calls: Point_In_Triangle_2D and TriClass.

use crate::vector2::Vector2;
use crate::vector3::Vector3;

pub const TRI_RAYCAST_FLAG_HIT_EDGE: u8 = 1;

/**
 * A pure 2D point-in-triangle test in the two axes, for triangles in any winding order. A point on an edge is inside and sets a bit in `flags`,
 * which are left alone otherwise.
 */
pub fn Point_In_Triangle_2D(
    tri_point0: &Vector3,
    tri_point1: &Vector3,
    tri_point2: &Vector3,
    test_point: &Vector3,
    axis_1: usize,
    axis_2: usize,
    flags: &mut u8,
) -> bool {
    let of = |p: &Vector3| Vector2::new(p[axis_1], p[axis_2]);
    let (p0, p1, p2, pt) = (of(tri_point0), of(tri_point1), of(tri_point2), of(test_point));
    let p0p1 = p1 - p0;
    let p1p2 = p2 - p1;
    let p2p0 = p0 - p2;

    // Check which side P2 is relative to P0P1. The sign of this test must equal the sign of all
    // three tests between the lines and the test point for the test point to be inside the triangle.
    let p0p1p2 = Vector2::Perp_Dot_Product(&p0p1, &(p2 - p0));
    if p0p1p2 != 0.0 {
        // The triangle is not degenerate - test three sides
        let side_factor = if p0p1p2 > 0.0 { 1.0 } else { -1.0 };
        let mut on_edge = false;
        for (side, from) in [(p0p1, p0), (p1p2, p1), (p2p0, p2)] {
            let factor = Vector2::Perp_Dot_Product(&side, &(pt - from));
            if factor * side_factor < 0.0 {
                return false;
            }
            on_edge |= factor == 0.0;
        }
        if on_edge {
            *flags |= TRI_RAYCAST_FLAG_HIT_EDGE;
        }
        return true;
    }

    // The triangle is degenerate. Find the two outer points along its line ('start' and 'end' points)
    let p0p1dist2 = p0p1.Length2();
    let p1p2dist2 = p1p2.Length2();
    // 'end' point, test point - both in 'start' points' frame
    // A fault of the C++: it takes p1p2 for p2p0. So the outer points are 0 and 1, or 2 and 0, and never 1 and 2.
    let (pSpE, pSpT, max_dist2) = if p0p1dist2 > p1p2dist2 { (p0p1, pt - p0, p0p1dist2) } else { (p2p0, pt - p2, p1p2dist2) };

    let inside = if max_dist2 != 0.0 {
        // Triangle is line segment, check if test point is colinear with it, and if its distance from start and end is <= the segment's length
        Vector2::Perp_Dot_Product(&pSpE, &pSpT) == 0.0 && pSpT.Length2() <= max_dist2 && (pSpT - pSpE).Length2() <= max_dist2
    } else {
        // All triangle points coincide, check if test point coincides with them
        pSpT.Length2() == 0.0
    };
    if inside {
        *flags |= TRI_RAYCAST_FLAG_HIT_EDGE;
    }
    inside
}

/** In the C++ the three points are somebody else's. */
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct TriClass {
    pub N: Vector3,
    pub V: [Vector3; 3],
}

impl TriClass {
    /** Without a normal. */
    pub fn new(v0: Vector3, v1: Vector3, v2: Vector3) -> TriClass {
        TriClass { N: Vector3::default(), V: [v0, v1, v2] }
    }

    pub fn Compute_Normal(&mut self) {
        let [v0, v1, v2] = self.V;
        self.N = Vector3::Normalized_Cross_Product(&(v1 - v0), &(v2 - v0));
    }

    /** Assumes that the point is in the plane of the triangle. */
    pub fn Contains_Point(&self, ipoint: &Vector3) -> bool {
        // Find the largest component of the normal, and take the two axes perpendicular
        let (x, y, z) = (self.N.X.abs(), self.N.Y.abs(), self.N.Z.abs());
        let ni = if z > (if y > x { y } else { x }) {
            2
        } else if y > x {
            1
        } else {
            0
        };
        let axis1 = if ni == 0 { 1 } else { 0 };
        let axis2 = if ni == 2 { 1 } else { 2 };

        let of = |p: Vector3| Vector2::new(p[axis1], p[axis2]);
        let side = |va: usize, vb: usize| Vector2::Perp_Dot_Product(&of(*ipoint - self.V[va]), &of(self.V[vb] - self.V[va])) >= 0.0;
        let first = side(0, 1);
        first == side(1, 2) && first == side(2, 0)
    }
}
