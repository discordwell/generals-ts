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

// Translated to Rust and changed: WWMath/vector4.h.

use crate::vector2::vectors;
use crate::wwmath::WWMath;
use std::ops::{Add, AddAssign, Div, DivAssign, Index, IndexMut, Mul, MulAssign, Neg, Sub, SubAssign};

#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Vector4 {
    pub X: f32,
    pub Y: f32,
    pub Z: f32,
    pub W: f32,
}

vectors!(Vector4 { X 0 Y 1 Z 2 W 3 } less X Y Z, more W);

impl Vector4 {
    #[inline(always)]
    pub fn Dot_Product(a: &Vector4, b: &Vector4) -> f32 {
        a.X * b.X + a.Y * b.Y + a.Z * b.Z + a.W * b.W
    }

    /** WARNING: No checking is done to ensure that alpha is between 0 and 1. The one that writes into a target is Lerp_Vector4_Vector4_float_Vector4. */
    pub fn Lerp(a: &Vector4, b: &Vector4, alpha: f32) -> Vector4 {
        Vector4::new(WWMath::Lerp(a.X, b.X, alpha), WWMath::Lerp(a.Y, b.Y, alpha), WWMath::Lerp(a.Z, b.Z, alpha), WWMath::Lerp(a.W, b.W, alpha))
    }
    pub fn Lerp_Vector4_Vector4_float_Vector4(a: &Vector4, b: &Vector4, alpha: f32, set_result: &mut Vector4) {
        set_result.Y = WWMath::Lerp(a.Y, b.Y, alpha);
        set_result.Z = WWMath::Lerp(a.Z, b.Z, alpha);
        set_result.X = WWMath::Lerp(a.W, b.W, alpha); // a fault of the C++: it writes X and not W
    }
}

pub fn Normalize_Vector4(vec: &Vector4) -> Vector4 {
    let len2 = vec.Length2();
    if len2 != 0.0 { *vec * WWMath::Inv_Sqrt(len2) } else { Vector4::default() }
}
