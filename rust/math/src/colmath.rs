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

// Translated to Rust and changed: colmath.h, colmathaabox.cpp, colmathfrustum.cpp, colmathline.cpp and colmathplane.cpp of WWMath, as far as somebody calls them.

use crate::aabox::AABoxClass;
use crate::castres::CastResultStruct;
use crate::frustum::FrustumClass;
use crate::lineseg::LineSegClass;
use crate::matrix3::Matrix3x3;
use crate::obbox::OBBoxClass;
use crate::plane::PlaneClass;
use crate::sphere::SphereClass;
use crate::tri::TriClass;
use crate::vector3::Vector3;
use crate::wwmath::WWMath;

const COINCIDENCE_EPSILON: f32 = 0.000001;

/** Collide_ moves the first into the second, and changes the result only if it finds something nearer than what stands there. Overlap_Test_ says where the second is with respect to the first. The two operands of a function end its name. */
pub struct CollisionMath;

impl CollisionMath {
    pub const POS: i32 = 0x01;
    pub const NEG: i32 = 0x02;
    pub const ON: i32 = 0x04;
    pub const BOTH: i32 = 0x08;
    pub const OUTSIDE: i32 = CollisionMath::POS;
    pub const INSIDE: i32 = CollisionMath::NEG;
    pub const OVERLAPPED: i32 = CollisionMath::BOTH;

    pub fn Overlap_Test_AABoxClass_Vector3(b: &AABoxClass, point: &Vector3) -> i32 {
        let beyond = |axis: usize| (point[axis] - b.Center[axis]).abs() > b.Extent[axis];
        if beyond(0) || beyond(1) || beyond(2) { CollisionMath::POS } else { CollisionMath::NEG }
    }

    /**
     * By separating axes: two convex objects that do not intersect can be separated by a plane, which is defined by a face normal of one of them or by the cross product of an edge from each.
     * For a box along the axes and a line these are the three axes, and the cross product of each with the direction of the line.
     */
    pub fn Overlap_Test_AABoxClass_LineSegClass(b: &AABoxClass, line: &LineSegClass) -> i32 {
        let inside = |p: &Vector3| CollisionMath::Overlap_Test_AABoxClass_Vector3(b, p) == CollisionMath::INSIDE;
        match (inside(line.Get_P0()), inside(line.Get_P1())) {
            (true, true) => return CollisionMath::INSIDE,
            (false, false) => {}
            _ => return CollisionMath::OVERLAPPED,
        }

        let Extent = &b.Extent;
        let DP = line.Get_DP();
        let dp0 = *line.Get_P0() - b.Center;
        if (0..3).any(|axis| separated(Extent[axis], dp0[axis], DP[axis])) {
            return CollisionMath::OUTSIDE;
        }

        // (x cross line), (y cross line) and (z cross line): the line itself projects to zero there.
        let Vector3 { X, Y, Z } = *line.Get_Dir();
        let beyond = |a: f32, i: usize, b: f32, k: usize| (a * dp0[i] + b * dp0[k]).abs() > (a * Extent[i]).abs() + (b * Extent[k]).abs();
        if beyond(-Z, 1, Y, 2) || beyond(Z, 0, -X, 2) || beyond(-Y, 0, X, 1) { CollisionMath::OUTSIDE } else { CollisionMath::OVERLAPPED }
    }
    pub fn Overlap_Test_Vector3_Vector3_LineSegClass(min: &Vector3, max: &Vector3, line: &LineSegClass) -> i32 {
        CollisionMath::Overlap_Test_AABoxClass_LineSegClass(&AABoxClass::of_Min_Max(min, max), line)
    }

    pub fn Overlap_Test_PlaneClass_Vector3(plane: &PlaneClass, point: &Vector3) -> i32 {
        let delta = Vector3::Dot_Product(point, &plane.N) - plane.D;
        if delta > COINCIDENCE_EPSILON {
            CollisionMath::POS
        } else if delta < -COINCIDENCE_EPSILON {
            CollisionMath::NEG
        } else {
            CollisionMath::ON
        }
    }
    pub fn Overlap_Test_PlaneClass_SphereClass(plane: &PlaneClass, sphere: &SphereClass) -> i32 {
        let dist = Vector3::Dot_Product(&sphere.Center, &plane.N) - plane.D;
        if dist > sphere.Radius {
            CollisionMath::POS
        } else if dist < -sphere.Radius {
            CollisionMath::NEG
        } else {
            CollisionMath::BOTH
        }
    }
    pub fn Overlap_Test_PlaneClass_AABoxClass(plane: &PlaneClass, b: &AABoxClass) -> i32 {
        // the extents of the box, projected onto the normal
        let far = |axis: usize| if WWMath::Fast_Is_Float_Positive(plane.N[axis]) { b.Extent[axis] } else { -b.Extent[axis] };
        let posfarpt = Vector3::new(far(0), far(1), far(2));
        if CollisionMath::Overlap_Test_PlaneClass_Vector3(plane, &(b.Center - posfarpt)) == CollisionMath::POS {
            CollisionMath::POS
        } else if CollisionMath::Overlap_Test_PlaneClass_Vector3(plane, &(posfarpt + b.Center)) == CollisionMath::NEG {
            CollisionMath::NEG
        } else {
            CollisionMath::BOTH
        }
    }

    /** Where is the second with respect to the frustum? The tests do not catch all that is outside. */
    pub fn Overlap_Test_FrustumClass_Vector3(frustum: &FrustumClass, point: &Vector3) -> i32 {
        against(frustum, |plane| CollisionMath::Overlap_Test_PlaneClass_Vector3(plane, point))
    }
    pub fn Overlap_Test_FrustumClass_SphereClass(frustum: &FrustumClass, sphere: &SphereClass) -> i32 {
        against(frustum, |plane| CollisionMath::Overlap_Test_PlaneClass_SphereClass(plane, sphere))
    }
    pub fn Overlap_Test_FrustumClass_AABoxClass(frustum: &FrustumClass, b: &AABoxClass) -> i32 {
        against(frustum, |plane| CollisionMath::Overlap_Test_PlaneClass_AABoxClass(plane, b))
    }

    pub fn Collide_LineSegClass_TriClass(line: &LineSegClass, tri: &TriClass, res: &mut CastResultStruct) -> bool {
        // Compute intersection of the line with the plane of the polygon
        let N = &tri.N;
        let D = Vector3::Dot_Product(N, &tri.V[0]);
        let den = Vector3::Dot_Product(N, line.Get_DP());

        // If the denominator is zero, the ray is parallel to the plane
        if den == 0.0 {
            return false;
        }
        let num = -(Vector3::Dot_Product(N, line.Get_P0()) - D);
        let t = num / den;

        // If t is not between 0 and 1, the line containing the segment intersects the plane but the segment does not
        if t < 0.0 || t > 1.0 {
            return false;
        }

        // Check if this point is inside the triangle
        if !tri.Contains_Point(&line.Compute_Point(t)) {
            return false;
        }

        // Ok, we hit the triangle, set the collision results
        hit(line, res, t, *N)
    }

    pub fn Collide_LineSegClass_AABoxClass(line: &LineSegClass, b: &AABoxClass, res: &mut CastResultStruct) -> bool {
        match Test_Aligned_Box(line.Get_P0(), line.Get_DP(), b.Center, b.Extent) {
            Aligned::Missed => false,
            Aligned::Inside => startsInside(line, res),
            Aligned::Hit { Fraction, Axis, negative } => {
                let mut normal = Vector3::default();
                normal[Axis] = if negative { -1.0 } else { 1.0 };
                hit(line, res, Fraction, normal)
            }
        }
    }

    pub fn Collide_LineSegClass_OBBoxClass(line: &LineSegClass, b: &OBBoxClass, res: &mut CastResultStruct) -> bool {
        let localP0 = Matrix3x3::Transpose_Rotate_Vector(&b.Basis, &(*line.Get_P0() - b.Center)) + b.Center;
        let localDP = Matrix3x3::Transpose_Rotate_Vector(&b.Basis, line.Get_DP());
        match Test_Aligned_Box(&localP0, &localDP, b.Center, b.Extent) {
            Aligned::Missed => false,
            Aligned::Inside => startsInside(line, res),
            Aligned::Hit { Fraction, Axis, negative } => {
                let normal = Vector3::new(b.Basis[0][Axis], b.Basis[1][Axis], b.Basis[2][Axis]);
                hit(line, res, Fraction, if negative { normal * -1.0 } else { normal })
            }
        }
    }
}

/** Is the line beyond the side of the box? One axis of the box: its extent, the start of the line seen from its center, and how far the line goes. */
fn separated(box_proj: f32, p0_proj: f32, dp_proj: f32) -> bool {
    if p0_proj > 0.0 { p0_proj > box_proj - if dp_proj < 0.0 { dp_proj } else { 0.0 } } else { -p0_proj > box_proj + if dp_proj > 0.0 { dp_proj } else { 0.0 } }
}

fn against(frustum: &FrustumClass, test: impl Fn(&PlaneClass) -> i32) -> i32 {
    let mut mask = 0;
    for plane in &frustum.Planes {
        let result = test(plane);
        if result == CollisionMath::OUTSIDE {
            return CollisionMath::OUTSIDE;
        }
        mask |= result;
    }
    if mask == CollisionMath::INSIDE { CollisionMath::INSIDE } else { CollisionMath::OVERLAPPED }
}

/** If this intersection is before any that was found until now, it is installed. */
fn hit(line: &LineSegClass, res: &mut CastResultStruct, fraction: f32, normal: Vector3) -> bool {
    if !(fraction < res.Fraction) {
        return false;
    }
    res.Fraction = fraction;
    res.Normal = normal;
    if res.ComputeContactPoint {
        res.ContactPoint = line.Compute_Point(fraction);
    }
    true
}

/** If the ray starts inside the box, note that fact and bail. In the original the point stays as it was. */
fn startsInside(line: &LineSegClass, res: &mut CastResultStruct) -> bool {
    res.StartBad = true;
    if res.ComputeContactPoint {
        res.ContactPoint = *line.Get_P0();
    }
    true
}

enum Aligned {
    Missed,
    /** The ray started inside the box. */
    Inside,
    /** On the side of the box in this axis, that with the smaller coordinate or the other one. */
    Hit {
        Fraction: f32,
        Axis: usize,
        negative: bool,
    },
}

/** The guts of the box intersection tests. */
fn Test_Aligned_Box(P0: &Vector3, DP: &Vector3, center: Vector3, extent: Vector3) -> Aligned {
    let Min = center - extent;
    let Max = center + extent;

    // t value along the ray to the candidate intersection plane of each axis, if the ray starts on the outer side of one
    let mut maxt = [-1.0; 3];
    let mut negative = [false; 3];
    let mut inside = true;
    for i in 0..3 {
        negative[i] = P0[i] < Min[i];
        if !negative[i] && !(P0[i] > Max[i]) {
            continue;
        }
        inside = false;
        if DP[i] != 0.0 {
            maxt[i] = ((if negative[i] { Min[i] } else { Max[i] }) - P0[i]) / DP[i];
        }
    }
    if inside {
        return Aligned::Inside;
    }

    // Get the largest of the maxt's for the final choice of intersection
    let mut intersection_plane = 0;
    for i in 1..3 {
        if maxt[i] > maxt[intersection_plane] {
            intersection_plane = i;
        }
    }

    // If the ray is "in front" of all of the planes, return
    let t = maxt[intersection_plane];
    if t < 0.0 {
        return Aligned::Missed;
    }

    // Check if the ray is inside the box, i.e. on the two planes which are not the intersection planes, the intersection point should be between the min and max of the box.
    for i in 0..3 {
        if intersection_plane == i {
            continue;
        }
        let coord = P0[i] + t * DP[i];
        if coord < Min[i] || coord > Max[i] {
            return Aligned::Missed; // ray is outside the box
        }
    }
    Aligned::Hit { Fraction: t, Axis: intersection_plane, negative: negative[intersection_plane] }
}
