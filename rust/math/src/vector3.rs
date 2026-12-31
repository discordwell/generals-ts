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

// Translated to Rust and changed: WWMath/vector3.h. What stands there under ALLOW_TEMPORARIES is not compiled and is left out.

use crate::basetype::Coord3D;
use crate::vector2::vectors;
use crate::wwmath::{WWMath, byte};
use std::ops::{Add, AddAssign, Div, DivAssign, Index, IndexMut, Mul, MulAssign, Neg, Sub, SubAssign};

#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Vector3 {
    pub X: f32,
    pub Y: f32,
    pub Z: f32,
}

vectors!(Vector3 { X 0 Y 1 Z 2 } less X Y Z, more);

impl From<Coord3D> for Vector3 {
    #[inline(always)]
    fn from(c: Coord3D) -> Vector3 {
        Vector3::new(c.x, c.y, c.z)
    }
}
impl From<Vector3> for Coord3D {
    #[inline(always)]
    fn from(v: Vector3) -> Coord3D {
        Coord3D::new(v.X, v.Y, v.Z)
    }
}

impl Vector3 {
    /** Returns a quick approximation of the length. */
    pub fn Quick_Length(&self) -> f32 {
        // this method of approximating the length comes from Graphics Gems 1 and
        // supposedly gives an error of +/- 8%
        let (mut max, mut mid, mut min) = (self.X.abs(), self.Y.abs(), self.Z.abs());
        if max < mid {
            (max, mid) = (mid, max);
        }
        if max < min {
            (max, min) = (min, max);
        }
        // Electronic Arts' release loses the middle one here: `tmp = mid; mid = min; min = mid`. Only sound and drawing call this, so it is as in the reference.
        if mid < min {
            (mid, min) = (min, mid);
        }
        max + 11.0 / 32.0 * mid + 0.25 * min
    }

    pub fn Scale(&mut self, scale: &Vector3) {
        self.X *= scale.X;
        self.Y *= scale.Y;
        self.Z *= scale.Z;
    }

    /** Rotate_X(s_angle, c_angle) is Rotate_X_float_float, and so for Y and Z. */
    pub fn Rotate_X(&mut self, angle: f32) {
        self.Rotate_X_float_float(WWMath::Sinf(angle), WWMath::Cosf(angle));
    }
    pub fn Rotate_X_float_float(&mut self, s_angle: f32, c_angle: f32) {
        (self.Y, self.Z) = (c_angle * self.Y - s_angle * self.Z, s_angle * self.Y + c_angle * self.Z);
    }
    pub fn Rotate_Y(&mut self, angle: f32) {
        self.Rotate_Y_float_float(WWMath::Sinf(angle), WWMath::Cosf(angle));
    }
    pub fn Rotate_Y_float_float(&mut self, s_angle: f32, c_angle: f32) {
        (self.X, self.Z) = (c_angle * self.X + s_angle * self.Z, -s_angle * self.X + c_angle * self.Z);
    }
    pub fn Rotate_Z(&mut self, angle: f32) {
        self.Rotate_Z_float_float(WWMath::Sinf(angle), WWMath::Cosf(angle));
    }
    pub fn Rotate_Z_float_float(&mut self, s_angle: f32, c_angle: f32) {
        (self.X, self.Y) = (c_angle * self.X - s_angle * self.Y, s_angle * self.X + c_angle * self.Y);
    }

    #[inline(always)]
    pub fn Dot_Product(a: &Vector3, b: &Vector3) -> f32 {
        a.X * b.X + a.Y * b.Y + a.Z * b.Z
    }

    #[inline(always)]
    pub fn Cross_Product(a: &Vector3, b: &Vector3) -> Vector3 {
        Vector3::new(Vector3::Cross_Product_X(a, b), Vector3::Cross_Product_Y(a, b), Vector3::Cross_Product_Z(a, b))
    }
    pub fn Normalized_Cross_Product(a: &Vector3, b: &Vector3) -> Vector3 {
        let mut result = Vector3::Cross_Product(a, b);
        result.Normalize();
        result
    }
    #[inline(always)]
    pub fn Cross_Product_X(a: &Vector3, b: &Vector3) -> f32 {
        a.Y * b.Z - a.Z * b.Y
    }
    #[inline(always)]
    pub fn Cross_Product_Y(a: &Vector3, b: &Vector3) -> f32 {
        a.Z * b.X - a.X * b.Z
    }
    #[inline(always)]
    pub fn Cross_Product_Z(a: &Vector3, b: &Vector3) -> f32 {
        a.X * b.Y - a.Y * b.X
    }

    pub fn Find_X_At_Y(y: f32, p1: &Vector3, p2: &Vector3) -> f32 {
        find(p1.X, p2.X, y, p1.Y, p2.Y)
    }
    pub fn Find_X_At_Z(z: f32, p1: &Vector3, p2: &Vector3) -> f32 {
        find(p1.X, p2.X, z, p1.Z, p2.Z)
    }
    pub fn Find_Y_At_X(x: f32, p1: &Vector3, p2: &Vector3) -> f32 {
        find(p1.Y, p2.Y, x, p1.X, p2.X)
    }
    pub fn Find_Y_At_Z(z: f32, p1: &Vector3, p2: &Vector3) -> f32 {
        find(p1.Y, p2.Y, z, p1.Z, p2.Z)
    }
    pub fn Find_Z_At_X(x: f32, p1: &Vector3, p2: &Vector3) -> f32 {
        find(p1.Z, p2.Z, x, p1.X, p2.X)
    }
    pub fn Find_Z_At_Y(y: f32, p1: &Vector3, p2: &Vector3) -> f32 {
        find(p1.Z, p2.Z, y, p1.Y, p2.Y)
    }

    /** Sets each component of the vector to the min of this and a. */
    #[inline]
    pub fn Update_Min(&mut self, a: &Vector3) {
        self.X = WWMath::Min(a.X, self.X);
        self.Y = WWMath::Min(a.Y, self.Y);
        self.Z = WWMath::Min(a.Z, self.Z);
    }
    /** Sets each component of the vector to the max of this and a. */
    #[inline]
    pub fn Update_Max(&mut self, a: &Vector3) {
        self.X = WWMath::Max(a.X, self.X);
        self.Y = WWMath::Max(a.Y, self.Y);
        self.Z = WWMath::Max(a.Z, self.Z);
    }
    /** Sets each component of the vector to no larger than the -ve or +ve of the corresponding component of a. */
    pub fn Cap_Absolute_To(&mut self, a: &Vector3) {
        let cap = |v: f32, a: f32| if v > 0.0 { WWMath::Min(a, v) } else { WWMath::Max(-a, v) };
        *self = Vector3::new(cap(self.X, a.X), cap(self.Y, a.Y), cap(self.Z, a.Z));
    }

    /** Accurate distance calculation. */
    #[inline]
    pub fn Distance(p1: &Vector3, p2: &Vector3) -> f32 {
        (*p1 - *p2).Length()
    }
    /** Fast but inaccurate distance calculation. */
    pub fn Quick_Distance(p1: &Vector3, p2: &Vector3) -> f32 {
        (*p1 - *p2).Quick_Length()
    }

    pub fn Lerp(a: &Vector3, b: &Vector3, alpha: f32) -> Vector3 {
        Vector3::new(WWMath::Lerp(a.X, b.X, alpha), WWMath::Lerp(a.Y, b.Y, alpha), WWMath::Lerp(a.Z, b.Z, alpha))
    }

    pub fn Convert_To_ABGR(&self) -> u32 {
        255 << 24 | byte(self.Z) << 16 | byte(self.Y) << 8 | byte(self.X)
    }
    /** Without alpha in the C++ it is 1. */
    pub fn Convert_To_ARGB(&self, alpha: f32) -> u32 {
        byte(alpha) << 24 | byte(self.X) << 16 | byte(self.Y) << 8 | byte(self.Z)
    }
}

/** The value at `at` on the line through (from1, value1) and (from2, value2). */
fn find(value1: f32, value2: f32, at: f32, from1: f32, from2: f32) -> f32 {
    value1 + (at - from1) * ((value2 - value1) / (from2 - from1))
}

/** For Vector2 it is Equal_Within_Epsilon_Vector2, for Quaternion Equal_Within_Epsilon_Quaternion. */
pub fn Equal_Within_Epsilon(a: &Vector3, b: &Vector3, epsilon: f32) -> bool {
    (a.X - b.X).abs() < epsilon && (a.Y - b.Y).abs() < epsilon && (a.Z - b.Z).abs() < epsilon
}
