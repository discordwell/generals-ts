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

//! Translated to Rust and changed: of PartitionManager.cpp whether two shapes touch, where, and from which side.

use enums::GeometryType;
use math::basetype::{Coord3D, sqr};
use math::trig::{Cos, Sin};
use math::wwmath::WWMath;
use object::*;

/// CollideInfo: a shape and where it stands
#[derive(Clone, Copy)]
pub struct Shape {
    pub position: Coord3D,
    pub angle: Real,
    pub kind: GeometryType,
    pub major: Real,
    pub minor: Real,
    /// How far it reaches above and below its position
    pub above: Real,
    pub below: Real,
}
impl Shape {
    pub fn new(position: &Coord3D, geom: &GeometryInfo, angle: Real) -> Shape {
        Shape {
            position: *position,
            angle,
            kind: geom.m_type,
            major: geom.m_majorRadius,
            minor: geom.m_minorRadius,
            above: geom.getMaxHeightAbovePosition(),
            below: if geom.m_type == GeometryType::GEOMETRY_SPHERE { geom.m_majorRadius } else { 0.0 },
        }
    }
    pub fn of(it: &Object) -> Shape {
        Shape::new(it.getPosition(), &it.m_geometryInfo, it.getOrientation())
    }
    /// No point that the tests below look at is farther from the centre: a circle that meets a box is taken for a square.
    pub fn reach(geom: &GeometryInfo) -> Real {
        if geom.m_type == GeometryType::GEOMETRY_BOX { geom.m_boundingCircleRadius } else { 1.5 * geom.m_majorRadius }
    }
}

/// CollideLocAndNormal: `loc` does not lie precisely on either of the two, and `normal` is that of the surface of the first one.
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Contact {
    pub loc: Coord3D,
    pub normal: Coord3D,
}
impl Contact {
    pub fn flipped(self) -> Contact {
        Contact { normal: Coord3D { x: -self.normal.x, y: -self.normal.y, z: -self.normal.z }, ..self }
    }
    fn at_height(self, z: Real) -> Contact {
        Contact { loc: Coord3D { z, ..self.loc }, ..self }
    }
}

/// For two whose heights are known to meet, or for the place of a sphere: what the C++ has in theCollideTestProcs.
fn collideTest(a: &Shape, b: &Shape) -> Option<Contact> {
    use GeometryType as G;
    match (a.kind, b.kind) {
        (G::GEOMETRY_SPHERE, G::GEOMETRY_SPHERE) => sphere_sphere(a, b),
        (G::GEOMETRY_SPHERE, _) => sphere_other(a, b),
        (_, G::GEOMETRY_SPHERE) => sphere_other(b, a).map(Contact::flipped),
        _ => other_other(a, b),
    }
}

/// PartitionData::collidesWith
pub fn collidesWith(a: &Shape, b: &Shape) -> Option<Contact> {
    // invariant for all geometries: first do z collision check.
    let meets = a.position.z + a.above >= b.position.z - b.below && a.position.z - a.below <= b.position.z + b.above;
    if meets { collideTest(a, b) } else { None }
}
/// PartitionManager::geomCollidesWithGeom, and PartitionFilterWouldCollide: here the lower half of a sphere does not count.
pub fn geomCollidesWithGeom(a: &Shape, b: &Shape) -> bool {
    a.position.z + a.above >= b.position.z && a.position.z <= b.position.z + b.above && collideTest(a, b).is_some()
}

/// 2d
fn xy(a: &Shape, b: &Shape) -> Option<Contact> {
    // A sphere is a circle too.
    let isBox = |it: &Shape| it.kind == GeometryType::GEOMETRY_BOX;
    match (isBox(a), isBox(b)) {
        (false, false) => circle_circle(a, b),
        (false, true) => rect_rect(b, &Shape { minor: a.major, ..*a }).map(Contact::flipped),
        (true, false) => rect_rect(a, &Shape { minor: b.major, ..*b }),
        (true, true) => rect_rect(a, b),
    }
}

/// From the centre of `a` to its surface, on the way to `b`
fn on_the_way(a: &Shape, diff: Coord3D) -> Contact {
    let mut normal = diff;
    normal.normalize();
    let loc = Coord3D { x: a.position.x + normal.x * a.major, y: a.position.y + normal.y * a.major, z: a.position.z + normal.z * a.major };
    Contact { loc, normal }
}
fn circle_circle(a: &Shape, b: &Shape) -> Option<Contact> {
    let diff = Coord3D { x: b.position.x - a.position.x, y: b.position.y - a.position.y, z: 0.0 };
    (sqr(diff.x) + sqr(diff.y) <= sqr(a.major + b.major)).then(|| on_the_way(a, diff))
}
fn sphere_sphere(a: &Shape, b: &Shape) -> Option<Contact> {
    let diff = Coord3D { x: b.position.x - a.position.x, y: b.position.y - a.position.y, z: b.position.z - a.position.z };
    (sqr(diff.x) + sqr(diff.y) + sqr(diff.z) <= sqr(a.major + b.major)).then(|| on_the_way(a, diff))
}

fn rectToFourPoints(a: &Shape) -> [(Real, Real); 4] {
    let (c, s) = (Cos(a.angle), Sin(a.angle));
    let (exc, eyc, exs, eys) = (a.major * c, a.minor * c, a.major * s, a.minor * s);
    let (x, y) = (a.position.x, a.position.y);
    [(x - exc - eys, y + eyc - exs), (x + exc - eys, y + eyc + exs), (x - exc + eys, y - eyc - exs), (x + exc + eys, y - eyc + exs)]
}
/// The sum of those that lie inside, and how many they are
fn testRotatedPointsAgainstRect(pts: [(Real, Real); 4], a: &Shape, (mut x, mut y, mut n): (Real, Real, i32)) -> (Real, Real, i32) {
    let minor = if a.kind == GeometryType::GEOMETRY_SPHERE { a.major } else { a.minor };
    let (c, s) = (Cos(-a.angle), Sin(-a.angle));
    for (ptx, pty) in pts {
        // convert to a delta relative to rect ctr, and inverse-rotate it to the right coord system
        let (dx, dy) = (ptx - a.position.x, pty - a.position.y);
        if (dx * c - dy * s).abs() <= a.major && (dx * s + dy * c).abs() <= minor {
            (x, y, n) = (x + ptx, y + pty, n + 1)
        }
    }
    (x, y, n)
}
fn rect_rect(a: &Shape, b: &Shape) -> Option<Contact> {
    let sum = testRotatedPointsAgainstRect(rectToFourPoints(a), b, (0.0, 0.0, 0));
    let (x, y, n) = testRotatedPointsAgainstRect(rectToFourPoints(b), a, sum);
    if n == 0 {
        return None;
    }
    // this is a little hokey, but generally adequate...
    let loc = Coord3D { x: x / n as Real, y: y / n as Real, z: (a.position.z + b.position.z) * 0.5 };
    // the center-to-center normal: a poor guess for two rects that already intersect
    let mut normal = Coord3D { x: b.position.x - a.position.x, y: b.position.y - a.position.y, z: 0.0 };
    normal.normalize();
    Some(Contact { loc, normal })
}

/// z_collideTest_Sphere_Nonsphere
fn sphere_other(a: &Shape, b: &Shape) -> Option<Contact> {
    let (bottom, top) = (b.position.z, b.position.z + b.above);
    // case 1: center of sphere is within the nonsphere z-space.
    if a.position.z >= bottom && a.position.z <= top {
        return xy(a, b).map(|it| it.at_height(a.position.z));
    }
    // case 2: center of sphere is above or below nonsphere, but within major-radius of top or bottom.
    let below = a.position.z < bottom && a.position.z + a.major >= bottom;
    let above = a.position.z > top && a.position.z - a.major <= top;
    if !below && !above {
        return None;
    }
    // find the radius of the slice of the sphere that is there
    let (z, far) = if below { (bottom, bottom - a.position.z) } else { (top, a.position.z - top) };
    xy(&Shape { position: Coord3D { z, ..a.position }, major: WWMath::Sqrtf(sqr(a.major) - sqr(far)), ..*a }, b)
}

/// z_collideTest_Nonsphere_Nonsphere. We already know that there is a z-intersection.
fn other_other(a: &Shape, b: &Shape) -> Option<Contact> {
    // Preflight for close objects.
    let dSqr = sqr(a.position.x - b.position.x) + sqr(a.position.y - b.position.y);
    let smallest = [a.minor, b.major, b.minor].into_iter().fold(a.major, |least, r| if least > r { r } else { least });
    let isCloseEnough = sqr(smallest) > dSqr;
    // A fault of the C++: for objects this close nobody sets the normal, nor the x and y of the place.
    let contact = if isCloseEnough { Some(Contact::default()) } else { xy(a, b) };
    let z = if b.position.z > a.position.z { b.position.z + a.position.z + a.above } else { a.position.z + b.position.z + b.above };
    contact.map(|it| it.at_height(z * 0.5))
}
