//! NEON, which every ARM of 64 bits has.
use core::arch::aarch64::*;

pub type F = float32x4_t;
pub type I = int32x4_t;

macro_rules! neon {
    ($($name:ident($($a:ident: $t:ty),*) -> $r:ty { $e:expr })+) => { $(
        #[inline(always)]
        pub fn $name($($a: $t),*) -> $r {
            // SAFETY: NEON is there, and none of these touches memory.
            unsafe { $e }
        }
    )+ };
}
neon! {
    f_splat(x: f32) -> F { vdupq_n_f32(x) }
    i_splat(x: i32) -> I { vdupq_n_s32(x) }
    f_add(a: F, b: F) -> F { vaddq_f32(a, b) }
    f_sub(a: F, b: F) -> F { vsubq_f32(a, b) }
    f_mul(a: F, b: F) -> F { vmulq_f32(a, b) }
    f_div(a: F, b: F) -> F { vdivq_f32(a, b) }
    f_sqrt(a: F) -> F { vsqrtq_f32(a) }
    f_lt(a: F, b: F) -> I { vreinterpretq_s32_u32(vcltq_f32(a, b)) }
    f_le(a: F, b: F) -> I { vreinterpretq_s32_u32(vcleq_f32(a, b)) }
    f_eq(a: F, b: F) -> I { vreinterpretq_s32_u32(vceqq_f32(a, b)) }
    f_bits(a: F) -> I { vreinterpretq_s32_f32(a) }
    i_float(a: I) -> F { vreinterpretq_f32_s32(a) }
    i_add(a: I, b: I) -> I { vaddq_s32(a, b) }
    i_sub(a: I, b: I) -> I { vsubq_s32(a, b) }
    i_mul(a: I, b: I) -> I { vmulq_s32(a, b) }
    i_eq(a: I, b: I) -> I { vreinterpretq_s32_u32(vceqq_s32(a, b)) }
    i_gt(a: I, b: I) -> I { vreinterpretq_s32_u32(vcgtq_s32(a, b)) }
    and(a: I, b: I) -> I { vandq_s32(a, b) }
    or(a: I, b: I) -> I { vorrq_s32(a, b) }
    xor(a: I, b: I) -> I { veorq_s32(a, b) }
    and_not(a: I, b: I) -> I { vbicq_s32(a, b) }
    select(mask: I, a: I, b: I) -> I { vbslq_s32(vreinterpretq_u32_s32(mask), a, b) }
    to_float(a: I) -> F { vcvtq_f32_s32(a) }
    unsigned_to_float(a: I) -> F { vcvtq_f32_u32(vreinterpretq_u32_s32(a)) }
    /* As toInt: the processor gives the largest int for what is too large, and 0 for NaN. */
    to_int(a: F) -> I { select(f_lt(a, f_splat(2147483648.0)), vcvtq_s32_f32(a), i_splat(i32::MIN)) }
}
#[inline(always)]
pub fn bitmask(a: I) -> u8 {
    super::I32x4(a).to_array().iter().rev().fold(0, |bits, lane| bits << 1 | (*lane < 0) as u8)
}
#[inline(always)]
pub fn shl<const N: i32>(a: I) -> I {
    // SAFETY: as above
    unsafe { vshlq_n_s32::<N>(a) }
}
#[inline(always)]
pub fn shr<const N: i32>(a: I) -> I {
    // SAFETY: as above
    unsafe { vshrq_n_s32::<N>(a) }
}
#[inline(always)]
pub fn unsigned_shr<const N: i32>(a: I) -> I {
    // SAFETY: as above
    unsafe { vreinterpretq_s32_u32(vshrq_n_u32::<N>(vreinterpretq_u32_s32(a))) }
}
