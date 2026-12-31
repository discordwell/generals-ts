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

// Translated to Rust and changed: WWMath/vector2.h.

use crate::wwmath::WWMath;
use std::ops::{Add, AddAssign, Div, DivAssign, Index, IndexMut, Mul, MulAssign, Neg, Sub, SubAssign};

/** What the vectors have alike. The product of two vectors is Dot_Product. Whoever divides multiplies with 1/k, as the C++ does. */
macro_rules! vectors {
    ($name:ident { $($c:ident $i:literal)+ } less $($l:ident)*, more $($m:ident)?) => {
        impl $name {
            #[inline(always)]
            pub const fn new($($c: f32),+) -> $name {
                $name { $($c),+ }
            }
            pub fn Set(&mut self, $($c: f32),+) {
                $(self.$c = $c;)+
            }
            #[inline(always)]
            pub fn Length(&self) -> f32 {
                WWMath::Sqrt(self.Length2())
            }
            /** Returns the square of the length of the vector. */
            #[inline(always)]
            pub fn Length2(&self) -> f32 {
                $name::Dot_Product(self, self)
            }
            #[inline]
            pub fn Normalize(&mut self) {
                let len2 = self.Length2();
                if len2 != 0.0 {
                    *self *= WWMath::Inv_Sqrt(len2);
                }
            }
            pub fn Is_Valid(&self) -> bool {
                $(WWMath::Is_Valid_Float(self.$c))&&+
            }
        }

        impl Index<usize> for $name {
            type Output = f32;
            #[inline(always)]
            fn index(&self, i: usize) -> &f32 {
                match i {
                    $($i => &self.$c,)+
                    _ => panic!("no such component: {i}"),
                }
            }
        }
        impl IndexMut<usize> for $name {
            #[inline(always)]
            fn index_mut(&mut self, i: usize) -> &mut f32 {
                match i {
                    $($i => &mut self.$c,)+
                    _ => panic!("no such component: {i}"),
                }
            }
        }
        impl Neg for $name {
            type Output = $name;
            #[inline(always)]
            fn neg(self) -> $name {
                $name { $($c: -self.$c),+ }
            }
        }
        impl Add for $name {
            type Output = $name;
            #[inline(always)]
            fn add(self, b: $name) -> $name {
                $name { $($c: self.$c + b.$c),+ }
            }
        }
        impl Sub for $name {
            type Output = $name;
            #[inline(always)]
            fn sub(self, b: $name) -> $name {
                $name { $($c: self.$c - b.$c),+ }
            }
        }
        impl Mul<f32> for $name {
            type Output = $name;
            #[inline(always)]
            fn mul(self, k: f32) -> $name {
                $name { $($c: self.$c * k),+ }
            }
        }
        impl Div<f32> for $name {
            type Output = $name;
            #[inline(always)]
            fn div(self, k: f32) -> $name {
                self * (1.0 / k)
            }
        }
        impl AddAssign for $name {
            #[inline(always)]
            fn add_assign(&mut self, b: $name) {
                $(self.$c += b.$c;)+
            }
        }
        impl SubAssign for $name {
            #[inline(always)]
            fn sub_assign(&mut self, b: $name) {
                $(self.$l -= b.$l;)*
                $(self.$m += b.$m;)? // a fault of the C++, in Vector4 only: it adds W
            }
        }
        impl MulAssign<f32> for $name {
            #[inline(always)]
            fn mul_assign(&mut self, k: f32) {
                *self = *self * k;
            }
        }
        impl DivAssign<f32> for $name {
            #[inline(always)]
            fn div_assign(&mut self, k: f32) {
                *self = *self / k;
            }
        }
    };
}
pub(crate) use vectors;

/** U and V are other names of X and Y. */
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Vector2 {
    pub X: f32,
    pub Y: f32,
}

vectors!(Vector2 { X 0 Y 1 } less X Y, more);

impl Vector2 {
    #[inline(always)]
    pub fn U(&self) -> f32 {
        self.X
    }
    #[inline(always)]
    pub fn V(&self) -> f32 {
        self.Y
    }

    #[inline(always)]
    pub fn Dot_Product(a: &Vector2, b: &Vector2) -> f32 {
        a.X * b.X + a.Y * b.Y
    }
    /** dot product between a and perpendicular vector to b */
    #[inline(always)]
    pub fn Perp_Dot_Product(a: &Vector2, b: &Vector2) -> f32 {
        a.X * -b.Y + a.Y * b.X
    }

    /** Rotate(s, c) is Rotate_float_float. */
    pub fn Rotate(&mut self, theta: f32) {
        self.Rotate_float_float(WWMath::Sin(theta), WWMath::Cos(theta));
    }
    pub fn Rotate_float_float(&mut self, s: f32, c: f32) {
        *self = Vector2::new(self.X * c + self.Y * -s, self.X * s + self.Y * c);
    }

    /**
     * Stops on reaching the target vector and then returns true. The second result says whether it turned to the positive side.
     * WARNING: This function assumes both vectors are normalized!
     * With the sine and cosine of max_theta it is Rotate_Towards_Vector_Vector2_float_float_bool.
     */
    pub fn Rotate_Towards_Vector(&mut self, target: &Vector2, max_theta: f32) -> (bool, bool) {
        self.Rotate_Towards_Vector_Vector2_float_float_bool(target, WWMath::Sin(max_theta), WWMath::Cos(max_theta))
    }
    pub fn Rotate_Towards_Vector_Vector2_float_float_bool(&mut self, target: &Vector2, max_s: f32, max_c: f32) -> (bool, bool) {
        let positive_turn = Vector2::Perp_Dot_Product(target, self) > 0.0;
        if Vector2::Dot_Product(self, target) >= max_c {
            *self = *target;
            return (true, positive_turn);
        }
        // Determine turn direction and rotate accordingly.
        self.Rotate_float_float(if positive_turn { max_s } else { -max_s }, max_c);
        (false, positive_turn)
    }

    /** Set each component of the vector to the min of this and a. */
    pub fn Update_Min(&mut self, a: &Vector2) {
        self.X = WWMath::Min(a.X, self.X);
        self.Y = WWMath::Min(a.Y, self.Y);
    }
    /** Set each component of the vector to the max of this and a. */
    pub fn Update_Max(&mut self, a: &Vector2) {
        self.X = WWMath::Max(a.X, self.X);
        self.Y = WWMath::Max(a.Y, self.Y);
    }

    /** Scale(const Vector2 &) is Scale_Vector2. */
    pub fn Scale(&mut self, a: f32, b: f32) {
        self.X *= a;
        self.Y *= b;
    }
    pub fn Scale_Vector2(&mut self, a: &Vector2) {
        self.Scale(a.X, a.Y);
    }

    pub fn Quick_Distance(a: &Vector2, b: &Vector2) -> f32 {
        Quick_Distance(a.X, a.Y, b.X, b.Y)
    }
    /** Accurate distance 2D calculation. */
    pub fn Distance(a: &Vector2, b: &Vector2) -> f32 {
        Distance(a.X, a.Y, b.X, b.Y)
    }

    pub fn Lerp(a: &Vector2, b: &Vector2, t: f32) -> Vector2 {
        Vector2::new(WWMath::Lerp(a.X, b.X, t), WWMath::Lerp(a.Y, b.Y, t))
    }
}

pub fn Equal_Within_Epsilon_Vector2(a: &Vector2, b: &Vector2, epsilon: f32) -> bool {
    (a.X - b.X).abs() < epsilon && (a.Y - b.Y).abs() < epsilon
}

pub fn Normalize_Vector2(vec: &Vector2) -> Vector2 {
    let len2 = vec.Length2();
    if len2 != 0.0 {
        return *vec / WWMath::Inv_Sqrt(len2); // a fault of the C++: it divides by 1/length
    }
    Vector2::new(0.0, 0.0)
}

/** Fast but inaccurate 2D distance calculation. From Graphic Gems I. */
pub fn Quick_Distance(x1: f32, y1: f32, x2: f32, y2: f32) -> f32 {
    // A fault of the C++: it takes the absolute values and drops them.
    let x_diff = x1 - x2;
    let y_diff = y1 - y2;
    if x_diff > y_diff { y_diff / 2.0 + x_diff } else { x_diff / 2.0 + y_diff }
}

pub fn Distance(x1: f32, y1: f32, x2: f32, y2: f32) -> f32 {
    let x_diff = x1 - x2;
    let y_diff = y1 - y2;
    WWMath::Sqrt(x_diff * x_diff + y_diff * y_diff)
}
