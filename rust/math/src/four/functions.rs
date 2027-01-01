/*
 * ====================================================
 * Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
 *
 * Developed at SunPro, a Sun Microsystems, Inc. business.
 * Permission to use, copy, modify, and distribute this
 * software is freely granted, provided that this notice
 * is preserved.
 * ====================================================
 */

// The sines and angles are written anew after gamemath.rs, for four numbers at once: every path is gone, and each lane takes what its own number asks for.

use super::{F32x4, I32x4, Mask4};
use crate::basetype::{PI, RTS, TWO_PI};
use crate::gamemath::{gm_atan2f, gm_cosf, gm_sinf};
use crate::matrix3d::Matrix3D;
use crate::trig::FARTHEST_ANGLE;
use std::ops::Sub;

#[inline(always)]
fn f(x: f32) -> F32x4 {
    F32x4::splat(x)
}
#[inline(always)]
fn i(x: i32) -> I32x4 {
    I32x4::splat(x)
}

/** Lane by lane, for numbers that no unit has. */
#[cold]
#[inline(never)]
fn each(x: F32x4, function: fn(f32) -> f32) -> F32x4 {
    F32x4::from_array(x.to_array().map(function))
}

/** gm_sinf and gm_cosf. Beyond 201 radians they go lane by lane. */
#[inline]
pub fn sinCos(x: F32x4) -> (F32x4, F32x4) {
    let ix = x.to_bits() & i(0x7fffffff);
    if ix.gt(i(0x43490f80)).any() {
        return (each(x, gm_sinf), each(x, gm_cosf));
    }
    let t = x.abs();
    let (y0, y1, n, is_small) = rem_pio2(t, ix);

    // __kernel_sinf, whose two forms round differently, and __kernel_cosf
    let z = y0 * y0;
    let v = z * y0;
    let r = f(0.008333379) + z * (f(-0.00019853073) + z * f(0.0000028326756));
    let small = y0 + v * (f(-0.16666667) + z * r);
    let large = y0 - ((z * (f(0.5) * y1 - v * r) - y1) - v * f(-0.16666667));
    let sine = is_small.select(small, large);

    let r = z * (f(0.041666646) + z * (f(-0.0013887311) + z * f(0.000024432544)));
    let hz = f(0.5) * z;
    let w = f(1.0) - hz;
    let cosine = w + (((f(1.0) - w) - hz) + (z * r - y0 * y1));

    // Which quarter of the circle. The sine has the sign of x too.
    let is_odd = (n & i(1)).eq(i(1));
    let sine_sign = (n & i(2)).shl::<30>() ^ (x.to_bits() & i(i32::MIN));
    let cosine_sign = ((n + i(1)) & i(2)).shl::<30>();
    let sin = F32x4::from_bits(is_odd.select(cosine, sine).to_bits() ^ sine_sign);
    let cos = F32x4::from_bits(is_odd.select(sine, cosine).to_bits() ^ cosine_sign);
    (sin, cos)
}

/** __ieee754_rem_pio2f for `t` from 0 to 201: what is left of it in two parts, the number of quarters, and where there were none (up to pi/4). */
#[inline(always)]
fn rem_pio2(t: F32x4, ix: I32x4) -> (F32x4, F32x4, I32x4, Mask4) {
    let is_small = ix.lt(i(0x3f490fd9));
    let is_near = ix.lt(i(0x4016cbe4)); // below 3pi/4, where n is 1
    let n = is_small.drop_int(is_near.select_int(i(1), (t * f(0.6366198) + f(0.5)).to_int()));
    let quarters = n.to_float();

    // 1st round good to 40 bit
    let mut r = t - quarters * f(1.5707855);
    let mut w = quarters * f(0.000010804334);
    let mut y0 = r - w;

    // 2nd iteration, where much has cancelled out, good to 57. Below 3pi/4 the C asks for it by the number itself, and does not make good what the subtraction loses.
    let exponent = ix.shr::<23>();
    let lost = |y0: F32x4| exponent - (y0.to_bits().shr::<23>() & i(0xff));
    let is_close = (ix & i(0xfffe0000_u32 as i32)).eq(i(0x3fc80000));
    let is_second = (is_near & is_close) | (lost(y0).gt(i(8)) & !is_near);
    let part = quarters * f(0.000010804273);
    let rest = r - part;
    w = is_second.select(quarters * f(6.0771e-11) - is_near.drop((r - rest) - part), w);
    r = is_second.select(rest, r);
    y0 = r - w;

    // 3rd iteration, 74 bits, covers all possible cases
    let is_third = is_second & lost(y0).gt(i(25)) & !is_near;
    if is_third.any() {
        let part = quarters * f(6.0770944e-11);
        let rest = r - part;
        w = is_third.select(quarters * f(6.123234e-17) - ((r - rest) - part), w);
        r = is_third.select(rest, r);
        y0 = r - w;
    }
    (y0, (r - y0) - w, n, is_small)
}

/** gm_atanf of what is not negative. */
#[inline(always)]
fn atan(a: F32x4) -> F32x4 {
    // Each part of the way has a quotient of its own, and what its middle adds.
    let (is_0, is_1, is_2, is_3) = (a.ge(f(0.4375)), a.ge(f(0.6875)), a.ge(f(1.1875)), a.ge(f(2.4375)));
    let of = |none: F32x4, v0: F32x4, v1: F32x4, v2: F32x4, v3: F32x4| is_3.select(v3, is_2.select(v2, is_1.select(v1, is_0.select(v0, none))));
    let above = of(a, f(2.0) * a - f(1.0), a - f(1.0), a - f(1.5), f(-1.0));
    let below = of(f(1.0), f(2.0) + a, a + f(1.0), f(1.0) + f(1.5) * a, a);
    let high = of(f(0.0), f(0.4636476), f(0.7853981), f(0.9827937), f(1.5707963));
    let low = of(f(0.0), f(5.0121582e-9), f(3.7748947e-8), f(3.4473217e-8), f(7.5497894e-8));

    let x = above / below;
    let z = x * x;
    let w = z * z;
    let s1 = z * (f(0.33333334) + w * (f(0.14285715) + w * (f(0.09090887) + w * (f(0.06661073) + w * (f(0.04976878) + w * f(0.01628582))))));
    let s2 = w * (f(-0.2) + w * (f(-0.111111104) + w * (f(-0.07691876) + w * (f(-0.058335703) + w * f(-0.03653157)))));
    high - ((x * (s1 + s2) - low) - x)
}

/** gm_atan2f. With an infinity or a NaN in it, it goes lane by lane. */
#[inline]
pub fn atan2(y: F32x4, x: F32x4) -> F32x4 {
    let (hx, hy) = (x.to_bits(), y.to_bits());
    let (ix, iy) = (hx & i(0x7fffffff), hy & i(0x7fffffff));
    let largest = i(0x7f7fffff);
    if (ix.gt(largest) | iy.gt(largest)).any() {
        return atan2_each(y, x);
    }
    let is_left = hx.lt(i(0));
    let is_flat = iy.eq(i(0));
    let k = (iy - ix).shr::<23>();
    let is_steep = (k.gt(i(26)) | ix.eq(i(0))) & !is_flat;
    let is_nothing = is_flat | (is_left & k.lt(i(-26)));

    const pi_lo: f32 = -8.742278e-8;
    let z = is_nothing.drop(atan((y / x).abs()));
    let turned = f(3.1415927) - (z - f(pi_lo));
    let angle = is_steep.select(f(1.5707964 + 0.5 * pi_lo), is_left.select(turned, z));
    F32x4::from_bits(angle.to_bits() ^ (hy & i(i32::MIN)))
}

#[cold]
#[inline(never)]
fn atan2_each(y: F32x4, x: F32x4) -> F32x4 {
    let (y, x) = (y.to_array(), x.to_array());
    F32x4::from_array(std::array::from_fn(|lane| gm_atan2f(y[lane], x[lane])))
}

/** gm_acosf */
#[inline]
pub fn acos(x: F32x4) -> F32x4 {
    let is_middle = x.abs().lt(f(0.5));
    let is_left = x.lt(f(0.0));
    let z = is_middle.select(x * x, (f(1.0) - x.abs()) * f(0.5));
    let p = z * (f(0.16666667) + z * (f(-0.32556581) + z * (f(0.20121253) + z * (f(-0.040055536) + z * (f(0.000791535) + z * f(0.00003479331))))));
    let q = f(1.0) + z * (f(-2.403395) + z * (f(2.0209458) + z * (f(-0.688284) + z * f(0.077038154))));
    let r = p / q;
    let s = z.sqrt();

    const pio2_hi: f32 = 1.5707963;
    const pio2_lo: f32 = 7.5497894e-8;
    let middle = f(pio2_hi) - (x - (f(pio2_lo) - x * r));
    let left = f(3.1415925) - f(2.0) * (s + (r * s - f(pio2_lo)));
    let df = F32x4::from_bits(s.to_bits() & i(0xfffff000_u32 as i32));
    let c = (z - df * df) / (s + df);
    let right = x.eq(f(1.0)).drop(f(2.0) * (df + (r * s + c)));
    is_middle.select(middle, is_left.select(left, right))
}

/** normalizeAngle of trig.rs */
#[inline]
pub fn normalizeAngle(angle: F32x4) -> F32x4 {
    let mut a = angle.abs().lt(f(FARTHEST_ANGLE)).keep(angle);
    loop {
        let is_above = a.gt(f(PI));
        if !is_above.any() {
            break;
        }
        a = is_above.select(a - f(TWO_PI), a);
    }
    loop {
        let is_below = a.le(f(-PI));
        if !is_below.any() {
            break;
        }
        a = is_below.select(a + f(TWO_PI), a);
    }
    a
}
/** stdAngleDiff of GameCommon.h */
#[inline]
pub fn stdAngleDiff(a1: F32x4, a2: F32x4) -> F32x4 {
    normalizeAngle(a1 - a2)
}

/** The places or directions of four units. In a plane Z is not used. */
#[derive(Clone, Copy)]
pub struct Vector3x4 {
    pub X: F32x4,
    pub Y: F32x4,
    pub Z: F32x4,
}

impl Sub for Vector3x4 {
    type Output = Vector3x4;
    #[inline(always)]
    fn sub(self, b: Vector3x4) -> Vector3x4 {
        Vector3x4 { X: self.X - b.X, Y: self.Y - b.Y, Z: self.Z - b.Z }
    }
}

impl Vector3x4 {
    #[inline(always)]
    pub fn Dot_Product(a: &Vector3x4, b: &Vector3x4) -> F32x4 {
        a.X * b.X + a.Y * b.Y + a.Z * b.Z
    }
    #[inline(always)]
    pub fn Cross_Product(a: &Vector3x4, b: &Vector3x4) -> Vector3x4 {
        Vector3x4 { X: a.Y * b.Z - a.Z * b.Y, Y: a.Z * b.X - a.X * b.Z, Z: a.X * b.Y - a.Y * b.X }
    }
    /** lengthSqr of Coord3D */
    #[inline(always)]
    pub fn lengthSqr(&self) -> F32x4 {
        Vector3x4::Dot_Product(self, self)
    }
    /** length of Coord3D */
    #[inline(always)]
    pub fn length(&self) -> F32x4 {
        self.lengthSqr().sqrt()
    }
    /** normalize of Coord3D, which divides. That of Vector3 multiplies by 1/length and has other bits. */
    #[inline(always)]
    pub fn normalize(&self) -> Vector3x4 {
        let len = self.length();
        let is_none = len.eq(f(0.0));
        let of = |c: F32x4| is_none.select(c, c / len);
        Vector3x4 { X: of(self.X), Y: of(self.Y), Z: of(self.Z) }
    }
}

/** lengthSqr of Coord2D. The distance is its square root. */
#[inline(always)]
pub fn lengthSqr2D(x: F32x4, y: F32x4) -> F32x4 {
    x * x + y * y
}

/** toAngle of Coord2D by Zero Hour's rules, and by those of Generals. */
#[inline]
pub fn toAngle(x: F32x4, y: F32x4) -> F32x4 {
    let len = lengthSqr2D(x, y).sqrt();
    let (c, y) = if RTS::GENERALS() { (x * (f(1.0) / len), y * (f(1.0) / len)) } else { (x / len, y) };
    // bound it in case of numerical error
    let c = c.lt(f(-1.0)).select(f(-1.0), c.gt(f(1.0)).select(f(1.0), c));
    let angle = acos(c);
    len.eq(f(0.0)).drop(y.lt(f(0.0)).select(-angle, angle))
}

/** The matrices of four units, each number of the four side by side. */
#[derive(Clone, Copy)]
pub struct Matrix3Dx4 {
    pub Row: [[F32x4; 4]; 3],
}

impl Matrix3Dx4 {
    #[inline]
    fn of_axes(x: &Vector3x4, y: &Vector3x4, z: &Vector3x4, pos: &Vector3x4) -> Matrix3Dx4 {
        Matrix3Dx4 { Row: [[x.X, y.X, z.X, pos.X], [x.Y, y.Y, z.Y, pos.Y], [x.Z, y.Z, z.Z, pos.Z]] }
    }
    /** That of one lane. */
    #[inline]
    pub fn lane(&self, lane: usize) -> Matrix3D {
        Matrix3D { Row: self.Row.map(|row| row.map(|number| number.to_array()[lane])) }
    }
    /** All four, one after the other. */
    #[inline]
    pub fn to_array(&self) -> [Matrix3D; 4] {
        let rows = self.Row.map(|row| row.map(F32x4::to_array));
        std::array::from_fn(|lane| Matrix3D { Row: rows.map(|row| row.map(|number| number[lane])) })
    }
}

/** orientationMatrix */
#[inline]
pub fn orientationMatrix(angle: F32x4, pos: &Vector3x4) -> Matrix3Dx4 {
    let z = Vector3x4 { X: f(0.0), Y: f(0.0), Z: f(1.0) };
    let (sin, cos) = sinCos(angle);
    let y = Vector3x4::Cross_Product(&z, &Vector3x4 { X: cos, Y: sin, Z: f(0.0) });
    let x = Vector3x4::Cross_Product(&y, &z);
    Matrix3Dx4::of_axes(&x, &y, &z, pos)
}

/** makeAlignToNormalMatrix */
#[inline]
pub fn makeAlignToNormalMatrix(angle: F32x4, pos: &Vector3x4, normal: &Vector3x4) -> Matrix3Dx4 {
    let z = *normal;
    let (sin, cos) = sinCos(angle);
    let flat = Vector3x4 { X: cos, Y: sin, Z: f(0.0) };
    let x = Vector3x4 { Z: -(cos * z.X + sin * z.Y) / z.Z, ..flat }.normalize();
    let is_wall = z.Z.eq(f(0.0));
    let of = |flat: F32x4, x: F32x4| is_wall.select(flat, x);
    let x = Vector3x4 { X: of(flat.X, x.X), Y: of(flat.Y, x.Y), Z: of(flat.Z, x.Z) };
    let y = Vector3x4::Cross_Product(&z, &x).normalize();
    Matrix3Dx4::of_axes(&x, &y, &z, pos)
}
