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

// Translated to Rust and changed: sphere.h.

use crate::matrix3d::Matrix3D;
use crate::vector3::Vector3;
use crate::wwmath::WWMath;

#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct SphereClass {
    pub Center: Vector3,
    pub Radius: f32,
}

impl SphereClass {
    pub const fn new(center: Vector3, radius: f32) -> SphereClass {
        SphereClass { Center: center, Radius: radius }
    }

    /**
     * The sphere around some points, by the algorithm of Graphics Gems I, page 301. It is supposed to be within 5% of the optimal one.
     * The coordinates of the center and all differences are floats, the rest is double.
     */
    pub fn of_Vector3_int(Position: &[Vector3]) -> SphereClass {
        let distance2 = |a: &Vector3, b: &Vector3| {
            let d = *a - *b;
            d.X as f64 * d.X as f64 + d.Y as f64 * d.Y as f64 + d.Z as f64 * d.Z as f64
        };

        // FIRST PASS: of the three pairs of points with the smallest and the largest X, Y and Z take the one that lies farthest apart.
        let (mut dia1, mut dia2, mut maxspan) = (Position[0], Position[0], -1.0);
        for axis in 0..3 {
            let (mut min, mut max) = (Position[0], Position[0]);
            for p in &Position[1..] {
                if p[axis] < min[axis] {
                    min = *p;
                }
                if p[axis] > max[axis] {
                    max = *p;
                }
            }
            let span = distance2(&max, &min);
            if span > maxspan {
                (dia1, dia2, maxspan) = (min, max, span);
            }
        }
        let mut center = Vector3::new((dia1.X + dia2.X) / 2.0, (dia1.Y + dia2.Y) / 2.0, (dia1.Z + dia2.Z) / 2.0);
        let mut radsqr = distance2(&dia2, &center);
        let mut radius = radsqr.sqrt();

        // SECOND PASS: Increment current sphere if any points fall outside of it.
        for p in Position {
            let testrad2 = distance2(p, &center);
            if testrad2 > radsqr {
                let testrad = testrad2.sqrt();
                radius = (radius + testrad) / 2.0;
                radsqr = radius * radius;
                let oldtonew = testrad - radius;
                for axis in 0..3 {
                    center[axis] = ((radius * center[axis] as f64 + oldtonew * p[axis] as f64) / testrad) as f32;
                }
            }
        }
        SphereClass { Center: center, Radius: radius as f32 }
    }

    pub fn Add_Sphere(&mut self, s: &SphereClass) {
        if s.Radius == 0.0 {
            return;
        }
        let delta = s.Center - self.Center;
        let dist = delta.Length();
        if dist == 0.0 {
            self.Radius = WWMath::Max(self.Radius, s.Radius);
            return;
        }
        let rnew = (dist + self.Radius + s.Radius) / 2.0;
        // If rnew is smaller than one of the two radii, the smaller sphere is completely inside the larger, which is the result.
        if rnew < self.Radius {
            return;
        }
        if rnew < s.Radius {
            *self = *s;
        } else {
            let lerp = (rnew - self.Radius) / dist;
            *self = SphereClass { Center: delta * lerp + self.Center, Radius: rnew };
        }
    }

    /** warning, assumes Orthogonal matrix */
    pub fn Transform(&mut self, tm: &Matrix3D) {
        self.Center = *tm * self.Center;
    }
}

pub fn Spheres_Intersect(s0: &SphereClass, s1: &SphereClass) -> bool {
    let sum = s0.Radius + s1.Radius;
    (s0.Center - s1.Center).Length2() < sum * sum
}
