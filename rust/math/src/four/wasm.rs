//! The fixed SIMD of WebAssembly. Without it the crate does not build for WebAssembly: `rust/x` asks for it.
use core::arch::wasm32::*;

pub type F = v128;
pub type I = v128;

macro_rules! same {
    ($($name:ident($($a:ident),+) = $f:ident;)+) => { $(#[inline(always)] pub fn $name($($a: v128),+) -> v128 { $f($($a),+) })+ };
}
same! {
    f_add(a, b) = f32x4_add; f_sub(a, b) = f32x4_sub; f_mul(a, b) = f32x4_mul; f_div(a, b) = f32x4_div; f_sqrt(a) = f32x4_sqrt;
    f_lt(a, b) = f32x4_lt; f_le(a, b) = f32x4_le; f_eq(a, b) = f32x4_eq;
    i_add(a, b) = i32x4_add; i_sub(a, b) = i32x4_sub; i_mul(a, b) = i32x4_mul; i_eq(a, b) = i32x4_eq; i_gt(a, b) = i32x4_gt;
    and(a, b) = v128_and; or(a, b) = v128_or; xor(a, b) = v128_xor; and_not(a, b) = v128_andnot;
    to_float(a) = f32x4_convert_i32x4; unsigned_to_float(a) = f32x4_convert_u32x4;
}

#[inline(always)]
pub fn f_splat(x: f32) -> F {
    f32x4_splat(x)
}
#[inline(always)]
pub fn i_splat(x: i32) -> I {
    i32x4_splat(x)
}
#[inline(always)]
pub fn f_bits(a: F) -> I {
    a
}
#[inline(always)]
pub fn i_float(a: I) -> F {
    a
}
#[inline(always)]
pub fn select(mask: I, a: I, b: I) -> I {
    v128_bitselect(a, b, mask)
}
#[inline(always)]
pub fn shl<const N: i32>(a: I) -> I {
    i32x4_shl(a, N as u32)
}
#[inline(always)]
pub fn shr<const N: i32>(a: I) -> I {
    i32x4_shr(a, N as u32)
}
#[inline(always)]
pub fn unsigned_shr<const N: i32>(a: I) -> I {
    u32x4_shr(a, N as u32)
}
/** As toInt. */
#[inline(always)]
pub fn to_int(a: F) -> I {
    select(f32x4_lt(a, f32x4_splat(2147483648.0)), i32x4_trunc_sat_f32x4(a), i32x4_splat(i32::MIN))
}
#[inline(always)]
pub fn bitmask(a: I) -> u8 {
    i32x4_bitmask(a)
}
