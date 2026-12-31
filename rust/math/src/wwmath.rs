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

// Translated to Rust and changed: WWMath/wwmath.h and wwmath.cpp.

use crate::gamemath::*;
use crate::real::{ToInt, realBits, toInt};
use std::cell::Cell;
use std::sync::LazyLock;

pub const WWMATH_EPSILON: f32 = 0.0001;
pub const WWMATH_EPSILON2: f32 = WWMATH_EPSILON * WWMATH_EPSILON;
pub const WWMATH_HALF_PI: f32 = 1.570796327;
pub const WWMATH_PI: f32 = 3.141592654;
pub const WWMATH_TWO_PI: f32 = 6.283185308;
pub const WWMATH_FLOAT_MAX: f32 = f32::MAX;
pub const WWMATH_FLOAT_MIN: f32 = f32::MIN_POSITIVE;
pub const WWMATH_SQRT2: f32 = 1.414213562;
pub const WWMATH_SQRT3: f32 = 1.732050808;
pub const WWMATH_OOSQRT2: f32 = 0.707106781;
pub const WWMATH_OOSQRT3: f32 = 0.577350269;

/** The first two give a double, the others a float. */
pub fn RAD_TO_DEG(x: f64) -> f64 {
    x * 180.0 / WWMATH_PI as f64
}
pub fn DEG_TO_RAD(x: f64) -> f64 {
    x * WWMATH_PI as f64 / 180.0
}
pub fn RAD_TO_DEGF(x: f32) -> f32 {
    x * 180.0 / WWMATH_PI
}
pub fn DEG_TO_RADF(x: f32) -> f32 {
    x * WWMATH_PI / 180.0
}

/** rand of the C library that Electronic Arts' release was built with, with a state for each thread. Nothing in the simulation calls it. */
pub struct CRT;
thread_local! {
    static holdrand: Cell<i32> = const { Cell::new(1) };
}
impl CRT {
    pub fn holdrand() -> i32 {
        holdrand.get()
    }
    pub fn srand(seed: i32) {
        holdrand.set(seed);
    }
}
pub fn rand() -> i32 {
    let next = holdrand.get().wrapping_mul(214013).wrapping_add(2531011);
    holdrand.set(next);
    next >> 16 & 0x7fff
}

pub const ARC_TABLE_SIZE: usize = 1024;
pub const SIN_TABLE_SIZE: usize = 1024;

/** What WWMath::Init fills in the C++. Here the first who asks does it. */
pub struct FastTables {
    pub _FastAcosTable: [f32; ARC_TABLE_SIZE],
    pub _FastAsinTable: [f32; ARC_TABLE_SIZE],
    pub _FastSinTable: [f32; SIN_TABLE_SIZE],
    pub _FastInvSinTable: [f32; SIN_TABLE_SIZE],
}

pub static TABLES: LazyLock<FastTables> = LazyLock::new(|| {
    let arc = |a: usize| (a as f32 - (ARC_TABLE_SIZE / 2) as f32) * (1.0 / (ARC_TABLE_SIZE / 2) as f32);
    let sine = |a: usize| WWMath::Sinf(a as f32 * 2.0 * WWMATH_PI / SIN_TABLE_SIZE as f32);
    FastTables {
        _FastAcosTable: std::array::from_fn(|a| WWMath::Acosf(arc(a))),
        _FastAsinTable: std::array::from_fn(|a| WWMath::Asinf(arc(a))),
        _FastSinTable: std::array::from_fn(sine),
        _FastInvSinTable: std::array::from_fn(|a| if a > 0 { 1.0 / sine(a) } else { WWMATH_FLOAT_MAX }),
    }
});

const SIN_SCALE: f32 = SIN_TABLE_SIZE as f32 / (2.0 * WWMATH_PI);

/** NaN for an index outside of the table, which only a NaN gives: the original reads what lies there. */
#[inline]
fn interpolate(table: &[f32; 1024], idx0: i32, idx1: i32, frac: f32) -> f32 {
    let at = |i: i32| table.get(i as usize).copied().unwrap_or(f32::NAN);
    (1.0 - frac) * at(idx0) + frac * at(idx1)
}

/**
 * Where the C++ has a function for float and one for double, the plain name is the one for float and `Sqrt_double` the one for double.
 * `Inv_Sqrt` is Electronic Arts' function, for float. The reference calls that one Inv_Sqrt_Legacy, and its own Inv_Sqrt is `Inv_Sqrt_double`.
 */
pub struct WWMath;

impl WWMath {
    /** Of doubles, but it goes through the function for float. */
    pub fn Pow(x: f64, y: f64) -> f64 {
        gm_powf(x as f32, y as f32) as f64
    }
    pub fn Powf(x: f32, y: f32) -> f32 {
        gm_powf(x, y)
    }
    #[inline(always)]
    pub fn Sqrt(x: f32) -> f32 {
        x.sqrt()
    }
    #[inline(always)]
    pub fn Sqrt_double(x: f64) -> f64 {
        x.sqrt()
    }
    #[inline(always)]
    pub fn Sqrtf(x: f32) -> f32 {
        x.sqrt()
    }
    #[inline(always)]
    pub fn Inv_Sqrt(a: f32) -> f32 {
        1.0 / a.sqrt()
    }
    #[inline(always)]
    pub fn Inv_Sqrt_double(x: f64) -> f64 {
        1.0 / x.sqrt()
    }
    #[inline(always)]
    pub fn Inv_Sqrtf(x: f32) -> f32 {
        1.0 / x.sqrt()
    }

    pub fn Fast_Acos(val: f32) -> f32 {
        // Near -1 and +1, the table becomes too inaccurate
        if val.abs() > 0.975 { WWMath::Acos(val) } else { arc(&TABLES._FastAcosTable, val) }
    }
    pub fn Fast_Asin(val: f32) -> f32 {
        // Near -1 and +1, the table becomes too inaccurate
        if val.abs() > 0.975 { WWMath::Asin(val) } else { arc(&TABLES._FastAsinTable, val) }
    }

    pub fn Acos(x: f32) -> f32 {
        gm_acosf(x)
    }
    pub fn Acos_double(x: f64) -> f64 {
        gm_acos(x)
    }
    pub fn Acosf(x: f32) -> f32 {
        gm_acosf(x)
    }
    pub fn Asin(x: f32) -> f32 {
        gm_asinf(x)
    }
    pub fn Asin_double(x: f64) -> f64 {
        gm_asin(x)
    }
    pub fn Asinf(x: f32) -> f32 {
        gm_asinf(x)
    }
    pub fn Atan(x: f32) -> f32 {
        gm_atanf(x)
    }
    /** Goes through the function for float. */
    pub fn Atan_double(x: f64) -> f64 {
        gm_atanf(x as f32) as f64
    }
    pub fn Atanf(x: f32) -> f32 {
        gm_atanf(x)
    }
    /** The first parameter is the y of the angle, although the reference calls it x. */
    pub fn Atan2(y: f32, x: f32) -> f32 {
        gm_atan2f(y, x)
    }
    /** Goes through the function for float. */
    pub fn Atan2_double(y: f64, x: f64) -> f64 {
        gm_atan2f(y as f32, x as f32) as f64
    }
    pub fn Atan2f(y: f32, x: f32) -> f32 {
        gm_atan2f(y, x)
    }

    pub fn Fast_Cos(val: f32) -> f32 {
        sine((val + (WWMATH_PI as f64 * 0.5) as f32) * SIN_SCALE)
    }
    pub fn Fast_Inv_Cos(val: f32) -> f32 {
        1.0 / WWMath::Fast_Cos(val)
    }
    pub fn Fast_Sin(val: f32) -> f32 {
        sine(val * SIN_SCALE)
    }
    pub fn Fast_Inv_Sin(val: f32) -> f32 {
        1.0 / WWMath::Fast_Sin(val)
    }

    pub fn Cos(val: f32) -> f32 {
        gm_cosf(val)
    }
    pub fn Cos_double(val: f64) -> f64 {
        gm_cos(val)
    }
    pub fn Cosf(val: f32) -> f32 {
        gm_cosf(val)
    }
    pub fn Sin(val: f32) -> f32 {
        gm_sinf(val)
    }
    pub fn Sin_double(val: f64) -> f64 {
        gm_sin(val)
    }
    pub fn Sinf(val: f32) -> f32 {
        gm_sinf(val)
    }
    pub fn Tan(x: f32) -> f32 {
        gm_tanf(x)
    }
    pub fn Tan_double(x: f64) -> f64 {
        gm_tan(x)
    }
    pub fn Tanf(x: f32) -> f32 {
        gm_tanf(x)
    }

    pub fn Cosh(x: f64) -> f64 {
        gm_cosh(x)
    }
    pub fn Coshf(x: f32) -> f32 {
        gm_coshf(x)
    }
    pub fn Sinh(x: f64) -> f64 {
        gm_sinh(x)
    }
    pub fn Sinhf(x: f32) -> f32 {
        gm_sinhf(x)
    }
    pub fn Tanh(x: f64) -> f64 {
        gm_tanh(x)
    }
    pub fn Tanhf(x: f32) -> f32 {
        gm_tanhf(x)
    }

    #[inline(always)]
    pub fn Fabs(x: f64) -> f64 {
        x.abs()
    }
    #[inline(always)]
    pub fn Fabsf(x: f32) -> f32 {
        x.abs()
    }

    /** Ceil, Floor, Round, Exp, Log10 and Log are of doubles, with an f at the end of floats. */
    #[inline(always)]
    pub fn Ceil(x: f64) -> f64 {
        x.ceil()
    }
    #[inline(always)]
    pub fn Ceilf(x: f32) -> f32 {
        x.ceil()
    }
    #[inline(always)]
    pub fn Floor(x: f64) -> f64 {
        x.floor()
    }
    #[inline(always)]
    pub fn Floorf(x: f32) -> f32 {
        x.floor()
    }
    pub fn Round(x: f64) -> f64 {
        (x + 0.5).floor()
    }
    pub fn Roundf(x: f32) -> f32 {
        (x + 0.5).floor()
    }
    pub fn Exp(x: f64) -> f64 {
        gm_exp(x)
    }
    pub fn Expf(x: f32) -> f32 {
        gm_expf(x)
    }
    pub fn Log10(x: f64) -> f64 {
        gm_log10(x)
    }
    pub fn Log10f(x: f32) -> f32 {
        gm_log10f(x)
    }
    pub fn Log(x: f64) -> f64 {
        gm_log(x)
    }
    pub fn Logf(x: f32) -> f32 {
        gm_logf(x)
    }

    /** Only in Electronic Arts' release. */
    pub fn Sign(val: f32) -> f32 {
        if val > 0.0 {
            1.0
        } else if val < 0.0 {
            -1.0
        } else {
            0.0
        }
    }

    pub fn Fast_Is_Float_Positive(val: f32) -> bool {
        realBits(val) >> 31 == 0
    }
    pub fn Is_Power_Of_2(val: u32) -> bool {
        val & val.wrapping_sub(1) == 0
    }

    /** Random_Float(min, max) is Random_Float_float_float. */
    pub fn Random_Float() -> f32 {
        (rand() & 0xfff) as f32 / 0xfff as f32
    }
    pub fn Random_Float_float_float(min: f32, max: f32) -> f32 {
        WWMath::Random_Float() * (max - min) + min
    }

    /** Of floats, doubles and ints. */
    #[inline]
    pub fn Clamp<T: PartialOrd>(val: T, min: T, max: T) -> T {
        if val < min {
            min
        } else if val > max {
            max
        } else {
            val
        }
    }

    pub fn Wrap(mut val: f32, min: f32, max: f32) -> f32 {
        // Implemented as an if rather than a while, to long loops
        if val >= max {
            val -= max - min;
        }
        if val < min {
            val += max - min;
        }
        if val < min {
            val = min;
        }
        if val > max {
            val = max;
        }
        val
    }
    pub fn Wrap_double(mut val: f64, min: f64, max: f64) -> f64 {
        // Implemented as an if rather than a while, to long loops
        if val >= max {
            val -= max - min;
        }
        if val < min {
            val += max - min;
        }
        if val < min {
            val = min;
        }
        if val > max {
            val = max;
        }
        val
    }

    #[inline(always)]
    pub fn Min(a: f32, b: f32) -> f32 {
        if a < b { a } else { b }
    }
    #[inline(always)]
    pub fn Max(a: f32, b: f32) -> f32 {
        if a > b { a } else { b }
    }

    #[inline(always)]
    pub fn Lerp(a: f32, b: f32, t: f32) -> f32 {
        a + (b - a) * t
    }
    pub fn Lerp_double(a: f64, b: f64, t: f64) -> f64 {
        a + (b - a) * t
    }
    pub fn Inverse_Lerp(a: f32, b: f32, v: f32) -> f32 {
        if a == b { 0.0 } else { (v - a) / (b - a) }
    }
    pub fn Inverse_Lerp_double(a: f64, b: f64, v: f64) -> f64 {
        if a == b { 0.0 } else { (v - a) / (b - a) }
    }

    /** Not infinite either. */
    pub fn Is_Valid_Float(x: f32) -> bool {
        x.is_finite()
    }
    pub fn Is_Valid_Double(x: f64) -> bool {
        x.is_finite()
    }

    /** Rounds, halves to the even number. For float and double, as an Int: the lower half of a 64-bit number, whose smallest stands for what does not fit. */
    pub fn Float_To_Long(f: impl Into<f64>) -> i32 {
        let f = f.into();
        if f.abs() >= 9223372036854775808.0 { 0 } else { f.round_ties_even() as i64 as i32 }
    }

    pub fn Float_To_Int_Chop(f: f32) -> i32 {
        let a = realBits(f) as i32; // take bit pattern of float into a register
        let sign = a >> 31; // sign = 0xFFFFFFFF if original value is negative, 0 if positive
        let mantissa = (a & ((1 << 23) - 1)) | (1 << 23); // extract mantissa and add the hidden bit
        let exponent = ((a & 0x7fffffff) >> 23) - 127; // extract the exponent
        let r = ((mantissa as u32) << 8).wrapping_shr((31 - exponent) as u32) as i32; // ((1<<exponent)*mantissa)>>24 -- (we know that mantissa > (1<<24))
        (r ^ sign).wrapping_sub(sign) & !(exponent >> 31) // add original sign. If exponent was negative, make return value 0.
    }

    pub fn Float_To_Int_Floor(f: f32) -> i32 {
        let bits = realBits(f) as i32; // take bit pattern of float into a register
        let sign = bits >> 31; // sign = 0xFFFFFFFF if original value is negative, 0 if positive
        let a = bits & 0x7fffffff; // we don't need the sign any more

        let exponent = (a >> 23) - 127; // extract the exponent
        let expsign = !(exponent >> 31); // 0xFFFFFFFF if exponent is positive, 0 otherwise
        let imask = 1_i32.wrapping_shl((31 - exponent) as u32).wrapping_sub(1); // mask for true integer values
        let mantissa = a & ((1 << 23) - 1); // extract mantissa (without the hidden bit)
        let r = (((mantissa | (1 << 23)) as u32) << 8).wrapping_shr((31 - exponent) as u32) as i32; // ((1<<exponent)*(mantissa|hidden bit))>>24

        // if (fabs(value)<1.0) value = 0; copy sign; if (value < 0 && value==(int)(value)) value++;
        ((r & expsign) ^ sign).wrapping_add(((mantissa << 8) & imask == 0) as i32 & (expsign ^ (a.wrapping_sub(1) >> 31)) & sign)
    }

    pub fn Float_As_Int(f: f32) -> i32 {
        realBits(f) as i32
    }

    pub fn Unit_Float_To_Byte(f: f32) -> u8 {
        toInt(f * 255.0) as u8
    }
    pub fn Byte_To_Unit_Float(byte: u8) -> f32 {
        byte as f32 / 255.0
    }

    /** Normalizes the angle to the range -PI..PI */
    pub fn Normalize_Angle(angle: f32) -> f32 {
        angle - WWMATH_TWO_PI * ((angle + WWMATH_PI) / WWMATH_TWO_PI).floor()
    }

    /**
     * Only in the reference, which divides by no less than an epsilon when its own rules are on. With RETAIL_COMPATIBLE_CRC it is a plain division,
     * as Electronic Arts' release writes it in all the places that call this. So a divisor of 0 gives an infinity and a negative one stays negative.
     */
    pub fn Div_Safe(dividend: f32, divisor: f32) -> f32 {
        dividend / divisor
    }
}

fn arc(table: &[f32; ARC_TABLE_SIZE], val: f32) -> f32 {
    let val = val * (ARC_TABLE_SIZE / 2) as f32;
    let idx0 = WWMath::Float_To_Int_Floor(val);
    let frac = val - idx0 as f32;
    // compute and return the interpolated value
    interpolate(table, idx0.wrapping_add(512), idx0.wrapping_add(513), frac)
}

fn sine(val: f32) -> f32 {
    let idx0 = WWMath::Float_To_Int_Floor(val);
    let frac = val - idx0 as f32;
    interpolate(&TABLES._FastSinTable, idx0 & (SIN_TABLE_SIZE as i32 - 1), idx0.wrapping_add(1) & (SIN_TABLE_SIZE as i32 - 1), frac)
}

/** `unsigned(f * 255.0f)`, as the TypeScript has it: the lower 32 bits. */
pub(crate) fn byte(f: f32) -> u32 {
    (f * 255.0).low_bits() as u32
}
