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

// Translated to TypeScript and changed: WWMath/wwmath.h and wwmath.cpp.
//
// In all files of WWMath a parameter or a field that is a float in the C++ takes a number that is rounded already. The caller rounds it.

import {
  gm_acos, gm_acosf, gm_asin, gm_asinf, gm_atan2f, gm_atanf, gm_cos, gm_cosf, gm_cosh, gm_coshf, gm_exp, gm_expf, gm_log, gm_log10, gm_log10f, gm_logf, gm_powf, gm_sin,
  gm_sinf, gm_sinh, gm_sinhf, gm_tan, gm_tanf, gm_tanh, gm_tanhf,
} from './gamemath.ts'

const fround = Math.fround
const F32 = new Float32Array(1)
const I32 = new Int32Array(F32.buffer)

export const WWMATH_EPSILON = fround(0.0001)
export const WWMATH_EPSILON2 = fround(WWMATH_EPSILON * WWMATH_EPSILON)
export const WWMATH_HALF_PI = fround(1.570796327)
export const WWMATH_PI = fround(3.141592654)
export const WWMATH_TWO_PI = fround(6.283185308)
export const WWMATH_FLOAT_MAX = 3.4028234663852886e38
export const WWMATH_FLOAT_MIN = 1.1754943508222875e-38
export const WWMATH_SQRT2 = fround(1.414213562)
export const WWMATH_SQRT3 = fround(1.732050808)
export const WWMATH_OOSQRT2 = fround(0.707106781)
export const WWMATH_OOSQRT3 = fround(0.577350269)

/** The first two give a double, the others a float. */
export const RAD_TO_DEG = (x: number): number => (x * 180) / WWMATH_PI
export const DEG_TO_RAD = (x: number): number => (x * WWMATH_PI) / 180
export const RAD_TO_DEGF = (x: number): number => fround(fround(x * 180) / WWMATH_PI)
export const DEG_TO_RADF = (x: number): number => fround(fround(x * WWMATH_PI) / 180)

/** a*b + c*d and so on, all in float. The C++ writes them out or has a macro ROWCOL. */
export const sum2 = (a: number, b: number, c: number, d: number): number => fround(fround(a * b) + fround(c * d))
export const sum3 = (a: number, b: number, c: number, d: number, e: number, f: number): number => fround(fround(fround(a * b) + fround(c * d)) + fround(e * f))
export const sum4 = (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number): number =>
  fround(fround(fround(fround(a * b) + fround(c * d)) + fround(e * f)) + fround(g * h))

/** The cast of a float or double to a 32-bit int, as the processor does it: cut off, and the smallest int for what does not fit. */
export const toInt = (x: number): number => (x > -2147483649 && x < 2147483648 ? x | 0 : -2147483648)

/** rand of the C library that Electronic Arts' release was built with. Nothing in the simulation calls it. */
export const CRT = { holdrand: 1 }
export function rand(): number {
  CRT.holdrand = (Math.imul(CRT.holdrand, 214013) + 2531011) | 0
  return (CRT.holdrand >> 16) & 0x7fff
}

export const ARC_TABLE_SIZE = 1024
export const SIN_TABLE_SIZE = 1024
export const _FastAcosTable = new Float32Array(ARC_TABLE_SIZE)
export const _FastAsinTable = new Float32Array(ARC_TABLE_SIZE)
export const _FastSinTable = new Float32Array(SIN_TABLE_SIZE)
export const _FastInvSinTable = new Float32Array(SIN_TABLE_SIZE)

/** float(SIN_TABLE_SIZE) / (2.0f * WWMATH_PI) */
const SIN_SCALE = fround(SIN_TABLE_SIZE / fround(2 * WWMATH_PI))
/** (1.0f - frac) * table[idx0] + frac * table[idx1] */
const interpolate = (table: Float32Array, idx0: number, idx1: number, frac: number): number => sum2(fround(1 - frac), table[idx0]!, frac, table[idx1]!)

/**
 * Where the C++ has a function for float and one for double, the plain name is the one for float and `Sqrt_double` the one for double.
 * One function serves both where the results are the same: Fabs, Ceil, Floor, Clamp.
 * `Inv_Sqrt` is Electronic Arts' function, for float. The reference calls that one Inv_Sqrt_Legacy, and its own Inv_Sqrt is `Inv_Sqrt_double`.
 */
export class WWMath {
  /** Fills the tables. Without it Fast_Sin, Fast_Acos and with them Fast_Slerp give wrong results: the program calls it at its start, also without a screen. */
  static Init(): void {
    // LookupTableMgrClass::Init is left out: nothing uses its tables.
    for (let a = 0; a < ARC_TABLE_SIZE; ++a) {
      const cv = fround((a - ARC_TABLE_SIZE / 2) * (1 / (ARC_TABLE_SIZE / 2)))
      _FastAcosTable[a] = WWMath.Acosf(cv)
      _FastAsinTable[a] = WWMath.Asinf(cv)
    }

    for (let a = 0; a < SIN_TABLE_SIZE; ++a) {
      const cv = fround(fround(fround(a * 2) * WWMATH_PI) / SIN_TABLE_SIZE)
      _FastSinTable[a] = WWMath.Sinf(cv)

      if (a > 0) {
        _FastInvSinTable[a] = fround(1 / _FastSinTable[a]!)
      } else {
        _FastInvSinTable[a] = WWMATH_FLOAT_MAX
      }
    }
  }

  static Shutdown(): void {}

  /** Of doubles, but it goes through the function for float. */
  static Pow(x: number, y: number): number { return gm_powf(fround(x), fround(y)) }
  static Powf(x: number, y: number): number { return gm_powf(x, y) }
  static Sqrt(x: number): number { return fround(Math.sqrt(x)) }
  static Sqrt_double(x: number): number { return Math.sqrt(x) }
  static Sqrtf(x: number): number { return fround(Math.sqrt(x)) }
  static Inv_Sqrt(a: number): number { return fround(1 / fround(Math.sqrt(a))) }
  static Inv_Sqrt_double(x: number): number { return 1 / Math.sqrt(x) }
  static Inv_Sqrtf(x: number): number { return fround(1 / fround(Math.sqrt(x))) }

  static Fast_Acos(val: number): number {
    // Near -1 and +1, the table becomes too inaccurate
    if (Math.abs(val) > fround(0.975)) {
      return WWMath.Acos(val)
    }

    val = fround(val * (ARC_TABLE_SIZE / 2))

    let idx0 = WWMath.Float_To_Int_Floor(val)
    let idx1 = idx0 + 1
    const frac = fround(val - idx0)

    idx0 += ARC_TABLE_SIZE / 2
    idx1 += ARC_TABLE_SIZE / 2

    // compute and return the interpolated value
    return interpolate(_FastAcosTable, idx0, idx1, frac)
  }

  static Fast_Asin(val: number): number {
    // Near -1 and +1, the table becomes too inaccurate
    if (Math.abs(val) > fround(0.975)) {
      return WWMath.Asin(val)
    }

    val = fround(val * (ARC_TABLE_SIZE / 2))

    let idx0 = WWMath.Float_To_Int_Floor(val)
    let idx1 = idx0 + 1
    const frac = fround(val - idx0)

    idx0 += ARC_TABLE_SIZE / 2
    idx1 += ARC_TABLE_SIZE / 2

    // compute and return the interpolated value
    return interpolate(_FastAsinTable, idx0, idx1, frac)
  }

  static Acos(x: number): number { return gm_acosf(x) }
  static Acos_double(x: number): number { return gm_acos(x) }
  static Acosf(x: number): number { return gm_acosf(x) }
  static Asin(x: number): number { return gm_asinf(x) }
  static Asin_double(x: number): number { return gm_asin(x) }
  static Asinf(x: number): number { return gm_asinf(x) }
  static Atan(x: number): number { return gm_atanf(x) }
  /** Goes through the function for float. */
  static Atan_double(x: number): number { return gm_atanf(fround(x)) }
  static Atanf(x: number): number { return gm_atanf(x) }
  /** The first parameter is the y of the angle, although the reference calls it x. */
  static Atan2(y: number, x: number): number { return gm_atan2f(y, x) }
  /** Goes through the function for float. */
  static Atan2_double(y: number, x: number): number { return gm_atan2f(fround(y), fround(x)) }
  static Atan2f(y: number, x: number): number { return gm_atan2f(y, x) }

  static Fast_Cos(val: number): number {
    val = fround(val + fround(WWMATH_PI * 0.5))
    val = fround(val * SIN_SCALE)

    let idx0 = WWMath.Float_To_Int_Floor(val)
    let idx1 = (idx0 + 1) | 0
    const frac = fround(val - fround(idx0))

    idx0 = idx0 & (SIN_TABLE_SIZE - 1)
    idx1 = idx1 & (SIN_TABLE_SIZE - 1)

    return interpolate(_FastSinTable, idx0, idx1, frac)
  }

  static Fast_Inv_Cos(val: number): number {
    return fround(1 / WWMath.Fast_Cos(val))
  }

  static Fast_Sin(val: number): number {
    val = fround(val * SIN_SCALE)

    let idx0 = WWMath.Float_To_Int_Floor(val)
    let idx1 = (idx0 + 1) | 0
    const frac = fround(val - fround(idx0))

    idx0 = idx0 & (SIN_TABLE_SIZE - 1)
    idx1 = idx1 & (SIN_TABLE_SIZE - 1)

    return interpolate(_FastSinTable, idx0, idx1, frac)
  }

  static Fast_Inv_Sin(val: number): number {
    return fround(1 / WWMath.Fast_Sin(val))
  }

  static Cos(val: number): number { return gm_cosf(val) }
  static Cos_double(val: number): number { return gm_cos(val) }
  static Cosf(val: number): number { return gm_cosf(val) }
  static Cosf_Legacy(val: number): number { return gm_cosf(val) }
  static Sin(val: number): number { return gm_sinf(val) }
  static Sin_double(val: number): number { return gm_sin(val) }
  static Sinf(val: number): number { return gm_sinf(val) }
  static Sinf_Legacy(val: number): number { return gm_sinf(val) }
  static Tan(x: number): number { return gm_tanf(x) }
  static Tan_double(x: number): number { return gm_tan(x) }
  static Tanf(x: number): number { return gm_tanf(x) }

  static Cosh(x: number): number { return gm_cosh(x) }
  static Coshf(x: number): number { return gm_coshf(x) }
  static Sinh(x: number): number { return gm_sinh(x) }
  static Sinhf(x: number): number { return gm_sinhf(x) }
  static Tanh(x: number): number { return gm_tanh(x) }
  static Tanhf(x: number): number { return gm_tanhf(x) }

  static Fabs(x: number): number { return Math.abs(x) }
  static Fabsf(x: number): number { return Math.abs(x) }
  static Fabsf_Legacy(val: number): number { return Math.abs(val) }

  static Ceil(x: number): number { return Math.ceil(x) }
  static Ceilf(x: number): number { return Math.ceil(x) }
  static Floor(x: number): number { return Math.floor(x) }
  static Floorf(x: number): number { return Math.floor(x) }
  /** Of a double. */
  static Round(x: number): number { return Math.floor(x + 0.5) }
  static Roundf(x: number): number { return Math.floor(fround(x + 0.5)) }

  /** Exp, Log10 and Log are of doubles, with an f at the end of floats. */
  static Exp(x: number): number { return gm_exp(x) }
  static Expf(x: number): number { return gm_expf(x) }
  static Log10(x: number): number { return gm_log10(x) }
  static Log10f(x: number): number { return gm_log10f(x) }
  static Log(x: number): number { return gm_log(x) }
  static Logf(x: number): number { return gm_logf(x) }

  /** Only in Electronic Arts' release. */
  static Sign(val: number): number {
    if (val > 0) {
      return 1
    }
    if (val < 0) {
      return -1
    }
    return 0
  }

  static Fast_Is_Float_Positive(val: number): boolean {
    F32[0] = val
    return !(I32[0]! & 0x80000000)
  }

  static Is_Power_Of_2(val: number): boolean {
    return !(val & (val - 1))
  }

  /** Random_Float(min, max) is Random_Float_float_float. */
  static Random_Float(): number {
    return fround((rand() & 0xfff) / 0xfff)
  }

  static Random_Float_float_float(min: number, max: number): number {
    return fround(fround(WWMath.Random_Float() * fround(max - min)) + min)
  }

  static Clamp(val: number, min = 0, max = 1): number {
    if (val < min) return min
    if (val > max) return max
    return val
  }

  static Clamp_Int(val: number, min_val: number, max_val: number): number {
    if (val < min_val) return min_val
    if (val > max_val) return max_val
    return val
  }

  static Wrap(val: number, min = 0, max = 1): number {
    // Implemented as an if rather than a while, to long loops
    if (val >= max) val = fround(val - fround(max - min))
    if (val < min) val = fround(val + fround(max - min))

    if (val < min) {
      val = min
    }
    if (val > max) {
      val = max
    }
    return val
  }

  static Wrap_double(val: number, min = 0, max = 1): number {
    // Implemented as an if rather than a while, to long loops
    if (val >= max) val -= max - min
    if (val < min) val += max - min
    if (val < min) {
      val = min
    }
    if (val > max) {
      val = max
    }
    return val
  }

  static Min(a: number, b: number): number {
    if (a < b) return a
    return b
  }

  static Max(a: number, b: number): number {
    if (a > b) return a
    return b
  }

  static Lerp(a: number, b: number, t: number): number {
    return fround(a + fround(fround(b - a) * t))
  }

  static Lerp_double(a: number, b: number, t: number): number {
    return a + (b - a) * t
  }

  static Inverse_Lerp(a: number, b: number, v: number): number {
    if (a === b) {
      return 0
    }
    return fround(fround(v - a) / fround(b - a))
  }

  static Inverse_Lerp_double(a: number, b: number, v: number): number {
    if (a === b) {
      return 0
    }
    return (v - a) / (b - a)
  }

  /** Not infinite either. */
  static Is_Valid_Float(x: number): boolean { return Number.isFinite(x) }
  static Is_Valid_Double(x: number): boolean { return Number.isFinite(x) }

  /** Rounds, halves to the even number. For float and double, as an Int. */
  static Float_To_Long(f: number): number {
    if (Math.abs(f) >= 2 ** 63) return 0 // the low half of the smallest 64-bit number
    const below = Math.floor(f)
    const rest = f - below
    return (rest > 0.5 || (rest === 0.5 && below % 2 !== 0) ? below + 1 : below) | 0
  }

  static Float_To_Int_Chop(f: number): number {
    F32[0] = f
    const a = I32[0]! // take bit pattern of float into a register
    const sign = a >> 31 // sign = 0xFFFFFFFF if original value is negative, 0 if positive
    const mantissa = (a & ((1 << 23) - 1)) | (1 << 23) // extract mantissa and add the hidden bit
    const exponent = ((a & 0x7fffffff) >> 23) - 127 // extract the exponent
    const r = (mantissa << 8) >>> (31 - exponent) // ((1<<exponent)*mantissa)>>24 -- (we know that mantissa > (1<<24))
    return (((r ^ sign) - sign) & ~(exponent >> 31)) // add original sign. If exponent was negative, make return value 0.
  }

  static Float_To_Int_Floor(f: number): number {
    F32[0] = f
    let a = I32[0]! // take bit pattern of float into a register
    const sign = a >> 31 // sign = 0xFFFFFFFF if original value is negative, 0 if positive
    a &= 0x7fffffff // we don't need the sign any more

    const exponent = (a >> 23) - 127 // extract the exponent
    const expsign = ~(exponent >> 31) // 0xFFFFFFFF if exponent is positive, 0 otherwise
    const imask = ((1 << (31 - exponent)) - 1) | 0 // mask for true integer values
    const mantissa = a & ((1 << 23) - 1) // extract mantissa (without the hidden bit)
    const r = ((mantissa | (1 << 23)) << 8) >>> (31 - exponent) // ((1<<exponent)*(mantissa|hidden bit))>>24 -- (we know that mantissa > (1<<24))

    // if (fabs(value)<1.0) value = 0; copy sign; if (value < 0 && value==(int)(value)) value++;
    return (((r & expsign) ^ sign) + ((((mantissa << 8) & imask) === 0 ? 1 : 0) & (expsign ^ ((a - 1) >> 31)) & sign)) | 0
  }

  static Float_As_Int(f: number): number {
    F32[0] = f
    return I32[0]!
  }

  static Unit_Float_To_Byte(f: number): number { return toInt(fround(f * 255)) & 0xff }
  static Byte_To_Unit_Float(byte: number): number { return fround(byte / 255) }

  /** Normalizes the angle to the range -PI..PI */
  static Normalize_Angle(angle: number): number {
    return fround(angle - fround(WWMATH_TWO_PI * Math.floor(fround(fround(angle + WWMATH_PI) / WWMATH_TWO_PI))))
  }

  /**
   * Only in the reference, which divides by no less than `epsilon` when its own rules are on. With RETAIL_COMPATIBLE_CRC it is a plain division,
   * as Electronic Arts' release writes it in all the places that call this. So a divisor of 0 gives an infinity and a negative one stays negative.
   */
  static Div_Safe(dividend: number, divisor: number, _epsilon?: number): number {
    return fround(dividend / divisor)
  }

  static Div_Safe_double(dividend: number, divisor: number, _epsilon?: number): number {
    return dividend / divisor
  }
}
