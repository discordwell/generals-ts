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

// Translated to Rust and changed: Common/System/Trig.cpp and Lib/trig.h, and of GameCommon.h the angles.

use crate::basetype::{PI, TWO_PI};
use crate::gamemath::{gm_acosf, gm_asinf, gm_cosf, gm_sinf, gm_tanf};

/** All of a float and in float. The table lookups of the C++ are not compiled there. */
#[inline]
pub fn Sin(x: f32) -> f32 {
    gm_sinf(x)
}
#[inline]
pub fn Cos(x: f32) -> f32 {
    gm_cosf(x)
}
#[inline]
pub fn Tan(x: f32) -> f32 {
    gm_tanf(x)
}
#[inline]
pub fn ACos(x: f32) -> f32 {
    gm_acosf(x)
}
#[inline]
pub fn ASin(x: f32) -> f32 {
    gm_asinf(x)
}
/** Only in the reference, there also of a double: that one is `x.sqrt()`. */
#[inline(always)]
pub fn Sqrt(x: f32) -> f32 {
    x.sqrt()
}

/// From 2^27 on an angle stays what it is when a turn is taken from it, and the C++ never comes back. Nothing in a game turns so far, but a file can say so.
pub const FARTHEST_ANGLE: f32 = 65536.0;

/** Into the range from -PI (not included) to PI. 0 for what is no angle. */
#[inline]
pub fn normalizeAngle(mut angle: f32) -> f32 {
    if angle.is_nan() || angle.abs() >= FARTHEST_ANGLE {
        return 0.0;
    }
    while angle > PI {
        angle -= TWO_PI;
    }
    while angle <= -PI {
        angle += TWO_PI;
    }
    angle
}
#[inline]
pub fn stdAngleDiff(a1: f32, a2: f32) -> f32 {
    normalizeAngle(a1 - a2)
}
