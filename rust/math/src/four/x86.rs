//! SSE2, which every x86-64 has.
use core::arch::x86_64::*;

pub type F = __m128;
pub type I = __m128i;

macro_rules! sse2 {
    ($($name:ident($($a:ident: $t:ty),*) -> $r:ty { $e:expr })+) => { $(
        #[inline(always)]
        pub fn $name($($a: $t),*) -> $r {
            // SAFETY: SSE2 is there, and none of these touches memory.
            unsafe { $e }
        }
    )+ };
}
sse2! {
    f_splat(x: f32) -> F { _mm_set1_ps(x) }
    i_splat(x: i32) -> I { _mm_set1_epi32(x) }
    f_add(a: F, b: F) -> F { _mm_add_ps(a, b) }
    f_sub(a: F, b: F) -> F { _mm_sub_ps(a, b) }
    f_mul(a: F, b: F) -> F { _mm_mul_ps(a, b) }
    f_div(a: F, b: F) -> F { _mm_div_ps(a, b) }
    f_sqrt(a: F) -> F { _mm_sqrt_ps(a) }
    f_lt(a: F, b: F) -> I { _mm_castps_si128(_mm_cmplt_ps(a, b)) }
    f_le(a: F, b: F) -> I { _mm_castps_si128(_mm_cmple_ps(a, b)) }
    f_eq(a: F, b: F) -> I { _mm_castps_si128(_mm_cmpeq_ps(a, b)) }
    f_bits(a: F) -> I { _mm_castps_si128(a) }
    i_float(a: I) -> F { _mm_castsi128_ps(a) }
    i_add(a: I, b: I) -> I { _mm_add_epi32(a, b) }
    i_sub(a: I, b: I) -> I { _mm_sub_epi32(a, b) }
    i_eq(a: I, b: I) -> I { _mm_cmpeq_epi32(a, b) }
    i_gt(a: I, b: I) -> I { _mm_cmpgt_epi32(a, b) }
    and(a: I, b: I) -> I { _mm_and_si128(a, b) }
    or(a: I, b: I) -> I { _mm_or_si128(a, b) }
    xor(a: I, b: I) -> I { _mm_xor_si128(a, b) }
    and_not(a: I, b: I) -> I { _mm_andnot_si128(b, a) }
    to_float(a: I) -> F { _mm_cvtepi32_ps(a) }
    /* toInt is made after this very instruction. */
    to_int(a: F) -> I { _mm_cvttps_epi32(a) }
    bitmask(a: I) -> u8 { _mm_movemask_ps(_mm_castsi128_ps(a)) as u8 }
}
/** The products of the even and of the odd ones, and the lower halves of them. */
#[inline(always)]
pub fn i_mul(a: I, b: I) -> I {
    // SAFETY: as above
    unsafe {
        let even = _mm_mul_epu32(a, b);
        let odd = _mm_mul_epu32(_mm_srli_si128::<4>(a), _mm_srli_si128::<4>(b));
        _mm_unpacklo_epi32(_mm_shuffle_epi32::<0b1000>(even), _mm_shuffle_epi32::<0b1000>(odd))
    }
}
#[inline(always)]
pub fn select(mask: I, a: I, b: I) -> I {
    or(and(a, mask), and_not(b, mask))
}
/** Both halves are exact, so the sum is rounded once. */
#[inline(always)]
pub fn unsigned_to_float(a: I) -> F {
    f_add(f_mul(to_float(unsigned_shr::<16>(a)), f_splat(65536.0)), to_float(and(a, i_splat(0xffff))))
}
#[inline(always)]
pub fn shl<const N: i32>(a: I) -> I {
    // SAFETY: as above
    unsafe { _mm_slli_epi32::<N>(a) }
}
#[inline(always)]
pub fn shr<const N: i32>(a: I) -> I {
    // SAFETY: as above
    unsafe { _mm_srai_epi32::<N>(a) }
}
#[inline(always)]
pub fn unsigned_shr<const N: i32>(a: I) -> I {
    // SAFETY: as above
    unsafe { _mm_srli_epi32::<N>(a) }
}
