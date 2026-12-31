//! Numbers: what a machine is free to choose is settled here.

/** What a float or a double becomes as an int: cut off, and the smallest int for what does not fit, infinity and NaN too. That is how the processor does it. */
pub trait ToInt {
    fn to_int(self) -> i32;
    fn low_bits(self) -> i32;
}

impl ToInt for f32 {
    #[inline(always)]
    fn to_int(self) -> i32 {
        // `as` gives the smallest int below, and for NaN and above something else.
        if self < 2147483648.0 { self as i32 } else { i32::MIN }
    }
    #[inline(always)]
    fn low_bits(self) -> i32 {
        // From 2 to the power of 63 on the lower 32 bits of a float are zeros.
        if self.abs() < 9223372036854775808.0 { self as i64 as i32 } else { 0 }
    }
}

impl ToInt for f64 {
    #[inline(always)]
    fn to_int(self) -> i32 {
        if self < 2147483648.0 { self as i32 } else { i32::MIN }
    }
    #[inline(always)]
    fn low_bits(self) -> i32 {
        if self.abs() < 9223372036854775808.0 { self as i64 as i32 } else { far_low_bits(self) }
    }
}

/** Of a double from 2 to the power of 63 on: it is a multiple of 2048. */
#[cold]
fn far_low_bits(x: f64) -> i32 {
    if !x.is_finite() {
        return 0;
    }
    let bits = x.to_bits();
    let shift = ((bits >> 52) & 0x7ff) as i32 - 1075;
    let low = if shift < 32 { ((bits & 0xfffffffffffff) | 0x10000000000000).wrapping_shl(shift as u32) as i32 } else { 0 };
    if x < 0.0 { low.wrapping_neg() } else { low }
}

/** The cast of the reference, and REAL_TO_INT. */
#[inline(always)]
pub fn toInt<T: ToInt>(x: T) -> i32 {
    x.to_int()
}

/** The cast of the original (`_ftol`), `x | 0` in the TypeScript: the lower 32 bits, and 0 for infinity and NaN. */
#[inline(always)]
pub fn lowBits<T: ToInt>(x: T) -> i32 {
    x.low_bits()
}

/**
 * The bits of a float for a file, a checksum or a comparison. Which NaN an operation gives depends on the machine, so there is only one here, that of an x86.
 * Whoever shows the bits of a float to somebody asks this and not `to_bits`.
 */
#[inline(always)]
pub fn realBits(x: f32) -> u32 {
    if x.is_nan() { 0xffc00000 } else { x.to_bits() }
}
