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

// Translated to Rust and changed: lineseg.h and lineseg.cpp of WWMath, without Set_Random, which nobody calls.

use crate::matrix3d::Matrix3D;
use crate::vector3::Vector3;

#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct LineSegClass {
    /** start point */
    P0: Vector3,
    /** end point */
    P1: Vector3,
    /** difference of the two points */
    DP: Vector3,
    /** normalized direction. */
    Dir: Vector3,
    /** length of the segment */
    Length: f32,
}

impl LineSegClass {
    pub fn new(p0: Vector3, p1: Vector3) -> LineSegClass {
        let DP = p1 - p0;
        let mut Dir = DP;
        Dir.Normalize();
        LineSegClass { P0: p0, P1: p1, DP, Dir, Length: DP.Length() }
    }
    /** Another line, moved and turned by a matrix. */
    pub fn of_LineSegClass_Matrix3D(that: &LineSegClass, tm: &Matrix3D) -> LineSegClass {
        let P0 = *tm * that.P0;
        let P1 = *tm * that.P1;
        // Length should be un-changed
        LineSegClass { P0, P1, DP: P1 - P0, Dir: Matrix3D::Rotate_Vector(tm, &that.Dir), Length: that.Length }
    }

    #[inline(always)]
    pub fn Get_P0(&self) -> &Vector3 {
        &self.P0
    }
    #[inline(always)]
    pub fn Get_P1(&self) -> &Vector3 {
        &self.P1
    }
    #[inline(always)]
    pub fn Get_DP(&self) -> &Vector3 {
        &self.DP
    }
    #[inline(always)]
    pub fn Get_Dir(&self) -> &Vector3 {
        &self.Dir
    }
    #[inline(always)]
    pub fn Get_Length(&self) -> f32 {
        self.Length
    }

    pub fn Compute_Point(&self, t: f32) -> Vector3 {
        self.P0 + self.DP * t
    }

    pub fn Find_Point_Closest_To(&self, pos: &Vector3) -> Vector3 {
        // Get a vector from one line endpoint to point in question.
        let dotprod = Vector3::Dot_Product(&self.Dir, &(*pos - self.P0));

        // Check to see if point is past either of the endpoints.
        // (Unable to draw a perpendicular line from the point to the line segment.)
        if dotprod <= 0.0 {
            self.P0
        } else if dotprod >= self.Length {
            self.P1
        } else {
            // Find point on line seg that is closest to pos passed in.
            self.P0 + self.Dir * dotprod
        }
    }

    /** The closest points on the two lines, each with the fraction of the way to it. None if they are parallel. */
    pub fn Find_Intersection(&self, other_line: &LineSegClass) -> Option<[(Vector3, f32); 2]> {
        let cross1 = Vector3::Cross_Product(&self.Dir, &other_line.Dir);
        let cross2 = Vector3::Cross_Product(&(other_line.P0 - self.P0), &other_line.Dir);
        let top1 = Vector3::Dot_Product(&cross2, &cross1);
        let bottom1 = Vector3::Dot_Product(&cross1, &cross1);

        let cross3 = Vector3::Cross_Product(&other_line.Dir, &self.Dir);
        let cross4 = Vector3::Cross_Product(&(self.P0 - other_line.P0), &self.Dir);
        let top2 = Vector3::Dot_Product(&cross4, &cross3);
        let bottom2 = Vector3::Dot_Product(&cross3, &cross3);

        // If either of the divisors are 0, then the lines are parallel
        if bottom1 == 0.0 || bottom2 == 0.0 {
            return None;
        }
        let length1 = top1 / bottom1;
        let length2 = top2 / bottom2;

        // Note:  If the points are the same, then the lines intersect.
        // Both fractions are of this line's length, as in the C++.
        Some([(self.P0 + self.Dir * length1, length1 / self.Length), (other_line.P0 + other_line.Dir * length2, length2 / self.Length)])
    }
}
