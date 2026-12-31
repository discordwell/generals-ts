/*
 * ====================================================
 * Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
 *
 * Developed at SunPro, a Sun Microsystems, Inc. business.
 * Permission to use, copy, modify, and distribute this
 * software is freely granted, provided that this notice
 * is preserved.
 * ====================================================
 *
 * Changes by Ian Lance Taylor, Bruce D. Evans, Steven G. Kargl and the FreeBSD Project,
 * Copyright 1992-2018 The FreeBSD Project, all rights reserved. Its conditions are in NOTICES.md.
 *
 * __ldexp_expf, __ldexp_exp, __frexp_expf and __frexp_exp:
 * Copyright (c) 2011 David Schultz <das@FreeBSD.ORG>
 * All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 * 1. Redistributions of source code must retain the above copyright
 *    notice, this list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright
 *    notice, this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 *
 * THIS SOFTWARE IS PROVIDED BY THE AUTHOR AND CONTRIBUTORS ``AS IS'' AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
 * ARE DISCLAIMED.  IN NO EVENT SHALL THE AUTHOR OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS
 * OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION)
 * HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT
 * LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY
 * OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF
 * SUCH DAMAGE.
 */
// Translated to Rust and changed by tools/gamemath-rust.ts: github.com/TheSuperHackers/GameMath. Do not edit by hand.

#![allow(non_upper_case_globals, unused_mut, unused_variables, unused_assignments, unused_parens)]

use crate::real::toInt;

pub fn gm_sinf(mut x: f32) -> f32 {
    let mut y = [0.0; 2];
    let mut z: f32 = 0.0;
    let mut n: i32 = 0;
    let mut ix: i32 = 0;
    ix = x.to_bits() as i32;
    ix = ix & 2147483647;
    if ix <= 1061752792 {
        if ix < 964689920 {
            if toInt(x) == 0 {
                return x;
            }
        }
        return __kernel_sinf(x, z, 0);
    } else if ix >= 2139095040 {
        return x - x;
    } else {
        n = __ieee754_rem_pio2f(x, &mut y);
        match n & 3 {
            0 => {
                return __kernel_sinf(y[0], y[1], 1);
            }
            1 => {
                return __kernel_cosf(y[0], y[1]);
            }
            2 => {
                return -__kernel_sinf(y[0], y[1], 1);
            }
            _ => {
                return -__kernel_cosf(y[0], y[1]);
            }
        }
    }
}

pub fn gm_cosf(mut x: f32) -> f32 {
    let mut y = [0.0; 2];
    let mut z: f32 = 0.0;
    let mut n: i32 = 0;
    let mut ix: i32 = 0;
    ix = x.to_bits() as i32;
    ix = ix & 2147483647;
    if ix <= 1061752792 {
        if ix < 964689920 {
            if toInt(x) == 0 {
                return 1.0;
            }
        }
        return __kernel_cosf(x, z);
    } else if ix >= 2139095040 {
        return x - x;
    } else {
        n = __ieee754_rem_pio2f(x, &mut y);
        match n & 3 {
            0 => {
                return __kernel_cosf(y[0], y[1]);
            }
            1 => {
                return -__kernel_sinf(y[0], y[1], 1);
            }
            2 => {
                return -__kernel_cosf(y[0], y[1]);
            }
            _ => {
                return __kernel_sinf(y[0], y[1], 1);
            }
        }
    }
}

pub fn gm_tanf(mut x: f32) -> f32 {
    let mut y = [0.0; 2];
    let mut z: f32 = 0.0;
    let mut n: i32 = 0;
    let mut ix: i32 = 0;
    ix = x.to_bits() as i32;
    ix = ix & 2147483647;
    if ix <= 1061752794 {
        return __kernel_tanf(x, z, 1);
    } else if ix >= 2139095040 {
        return x - x;
    } else {
        n = __ieee754_rem_pio2f(x, &mut y);
        return __kernel_tanf(y[0], y[1], 1_i32.wrapping_sub((n & 1) << 1));
    }
}

pub fn gm_asinf(mut x: f32) -> f32 {
    const huge: f32 = 1e+30;
    const one: f32 = 1.0;
    const pS0: f32 = 0.16666667;
    const pS1: f32 = -0.32556581;
    const pS2: f32 = 0.20121253;
    const pS3: f32 = -0.040055536;
    const pS4: f32 = 0.000791535;
    const pS5: f32 = 0.00003479331;
    const qS1: f32 = -2.403395;
    const qS2: f32 = 2.0209458;
    const qS3: f32 = -0.688284;
    const qS4: f32 = 0.077038154;
    const pio2_hi: f32 = 1.5707963;
    const pio2_lo: f32 = 7.5497894e-8;
    const pio4_hi: f32 = 0.7853982;

    let mut t: f32 = 0.0;
    let mut w: f32 = 0.0;
    let mut p: f32 = 0.0;
    let mut q: f32 = 0.0;
    let mut c: f32 = 0.0;
    let mut r: f32 = 0.0;
    let mut s: f32 = 0.0;
    let mut hx: i32 = 0;
    let mut ix: i32 = 0;
    hx = x.to_bits() as i32;
    ix = hx & 2147483647;
    if ix == 1065353216 {
        return x * pio2_hi + x * pio2_lo;
    } else if ix > 1065353216 {
        return (x - x) / (x - x);
    } else if ix < 1056964608 {
        if ix < 838860800 {
            if huge + x > one {
                return x;
            }
        } else {
            t = x * x;
        }
        p = t * (pS0 + t * (pS1 + t * (pS2 + t * (pS3 + t * (pS4 + t * pS5)))));
        q = one + t * (qS1 + t * (qS2 + t * (qS3 + t * qS4)));
        w = p / q;
        return x + x * w;
    }
    w = one - x.abs();
    t = w * 0.5;
    p = t * (pS0 + t * (pS1 + t * (pS2 + t * (pS3 + t * (pS4 + t * pS5)))));
    q = one + t * (qS1 + t * (qS2 + t * (qS3 + t * qS4)));
    s = t.sqrt();
    if ix >= 1064933786 {
        w = p / q;
        t = pio2_hi - (2.0 * (s + s * w) - pio2_lo);
    } else {
        let mut iw: i32 = 0;
        w = s;
        iw = w.to_bits() as i32;
        w = f32::from_bits((iw as u32) & 4294963200);
        c = (t - w * w) / (s + w);
        r = p / q;
        p = 2.0 * s * r - (pio2_lo - 2.0 * c);
        q = pio4_hi - 2.0 * w;
        t = pio4_hi - (p - q);
    }
    if hx > 0 {
        return t;
    } else {
        return -t;
    }
}

pub fn gm_acosf(mut x: f32) -> f32 {
    const pi: f32 = 3.1415925;
    const pio2_lo: f32 = 7.5497894e-8;
    const one: f32 = 1.0;
    const pS0: f32 = 0.16666667;
    const pS1: f32 = -0.32556581;
    const pS2: f32 = 0.20121253;
    const pS3: f32 = -0.040055536;
    const pS4: f32 = 0.000791535;
    const pS5: f32 = 0.00003479331;
    const qS1: f32 = -2.403395;
    const qS2: f32 = 2.0209458;
    const qS3: f32 = -0.688284;
    const qS4: f32 = 0.077038154;
    const pio2_hi: f32 = 1.5707963;

    let mut z: f32 = 0.0;
    let mut p: f32 = 0.0;
    let mut q: f32 = 0.0;
    let mut r: f32 = 0.0;
    let mut w: f32 = 0.0;
    let mut s: f32 = 0.0;
    let mut c: f32 = 0.0;
    let mut df: f32 = 0.0;
    let mut hx: i32 = 0;
    let mut ix: i32 = 0;
    hx = x.to_bits() as i32;
    ix = hx & 2147483647;
    if ix == 1065353216 {
        if hx > 0 {
            return 0.0;
        } else {
            return pi + 2.0 * pio2_lo;
        }
    } else if ix > 1065353216 {
        return (x - x) / (x - x);
    }
    if ix < 1056964608 {
        if ix <= 587202560 {
            return pio2_hi + pio2_lo;
        }
        z = x * x;
        p = z * (pS0 + z * (pS1 + z * (pS2 + z * (pS3 + z * (pS4 + z * pS5)))));
        q = one + z * (qS1 + z * (qS2 + z * (qS3 + z * qS4)));
        r = p / q;
        return pio2_hi - (x - (pio2_lo - x * r));
    } else if hx < 0 {
        z = (one + x) * 0.5;
        p = z * (pS0 + z * (pS1 + z * (pS2 + z * (pS3 + z * (pS4 + z * pS5)))));
        q = one + z * (qS1 + z * (qS2 + z * (qS3 + z * qS4)));
        s = z.sqrt();
        r = p / q;
        w = r * s - pio2_lo;
        return pi - 2.0 * (s + w);
    } else {
        let mut idf: i32 = 0;
        z = (one - x) * 0.5;
        s = z.sqrt();
        df = s;
        idf = df.to_bits() as i32;
        df = f32::from_bits((idf as u32) & 4294963200);
        c = (z - df * df) / (s + df);
        p = z * (pS0 + z * (pS1 + z * (pS2 + z * (pS3 + z * (pS4 + z * pS5)))));
        q = one + z * (qS1 + z * (qS2 + z * (qS3 + z * qS4)));
        r = p / q;
        w = r * s + c;
        return 2.0 * (df + w);
    }
}

pub fn gm_atanf(mut x: f32) -> f32 {
    static atanhi: [f32; 4] = [0.4636476, 0.7853981, 0.9827937, 1.5707963];
    static atanlo: [f32; 4] = [5.0121582e-9, 3.7748947e-8, 3.4473217e-8, 7.5497894e-8];
    const one: f32 = 1.0;
    const huge: f32 = 1e+30;
    static aT: [f32; 11] = [0.33333334, -0.2, 0.14285715, -0.111111104, 0.09090887, -0.07691876, 0.06661073, -0.058335703, 0.04976878, -0.03653157, 0.01628582];

    let mut w: f32 = 0.0;
    let mut s1: f32 = 0.0;
    let mut s2: f32 = 0.0;
    let mut z: f32 = 0.0;
    let mut ix: i32 = 0;
    let mut hx: i32 = 0;
    let mut id: i32 = 0;
    hx = x.to_bits() as i32;
    ix = hx & 2147483647;
    if ix >= 1350565888 {
        if ix > 2139095040 {
            return x + x;
        }
        if hx > 0 {
            return atanhi[3] + atanlo[3];
        } else {
            return -atanhi[3] - atanlo[3];
        }
    }
    if ix < 1054867456 {
        if ix < 822083584 {
            if huge + x > one {
                return x;
            }
        }
        id = -1;
    } else {
        x = x.abs();
        if ix < 1066926080 {
            if ix < 1060110336 {
                id = 0;
                x = (2.0 * x - one) / (2.0 + x);
            } else {
                id = 1;
                x = (x - one) / (x + one);
            }
        } else {
            if ix < 1075576832 {
                id = 2;
                x = (x - 1.5) / (one + 1.5 * x);
            } else {
                id = 3;
                x = -1.0 / x;
            }
        }
    }
    z = x * x;
    w = z * z;
    s1 = z * (aT[0] + w * (aT[2] + w * (aT[4] + w * (aT[6] + w * (aT[8] + w * aT[10])))));
    s2 = w * (aT[1] + w * (aT[3] + w * (aT[5] + w * (aT[7] + w * aT[9]))));
    if id < 0 {
        return x - x * (s1 + s2);
    } else {
        z = atanhi[id as usize] - (x * (s1 + s2) - atanlo[id as usize] - x);
        return if hx < 0 { -z } else { z };
    }
}

pub fn gm_atan2f(mut y: f32, mut x: f32) -> f32 {
    const pi: f32 = 3.1415927;
    const tiny: f32 = 1e-30;
    const pi_o_2: f32 = 1.5707964;
    const zero: f32 = 0.0;
    const pi_o_4: f32 = 0.7853982;
    const pi_lo: f32 = -8.742278e-8;

    let mut z: f32 = 0.0;
    let mut k: i32 = 0;
    let mut m: i32 = 0;
    let mut hx: i32 = 0;
    let mut hy: i32 = 0;
    let mut ix: i32 = 0;
    let mut iy: i32 = 0;
    hx = x.to_bits() as i32;
    ix = hx & 2147483647;
    hy = y.to_bits() as i32;
    iy = hy & 2147483647;
    if ix > 2139095040 || iy > 2139095040 {
        return x + y;
    }
    if hx == 1065353216 {
        return gm_atanf(y);
    }
    m = ((hy >> 31) & 1) | ((hx >> 30) & 2);
    if iy == 0 {
        match m {
            0 | 1 => {
                return y;
            }
            2 => {
                return pi + tiny;
            }
            3 => {
                return -pi - tiny;
            }
            _ => {}
        }
    }
    if ix == 0 {
        return if hy < 0 { -pi_o_2 - tiny } else { pi_o_2 + tiny };
    }
    if ix == 2139095040 {
        if iy == 2139095040 {
            match m {
                0 => {
                    return pi_o_4 + tiny;
                }
                1 => {
                    return -pi_o_4 - tiny;
                }
                2 => {
                    return 3.0 * pi_o_4 + tiny;
                }
                3 => {
                    return -3.0 * pi_o_4 - tiny;
                }
                _ => {}
            }
        } else {
            match m {
                0 => {
                    return zero;
                }
                1 => {
                    return -zero;
                }
                2 => {
                    return pi + tiny;
                }
                3 => {
                    return -pi - tiny;
                }
                _ => {}
            }
        }
    }
    if iy == 2139095040 {
        return if hy < 0 { -pi_o_2 - tiny } else { pi_o_2 + tiny };
    }
    k = iy.wrapping_sub(ix) >> 23;
    if k > 26 {
        z = pi_o_2 + 0.5 * pi_lo;
        m = m & 1;
    } else if hx < 0 && k < -26 {
        z = 0.0;
    } else {
        z = gm_atanf((y / x).abs());
    }
    match m {
        0 => {
            return z;
        }
        1 => {
            return -z;
        }
        2 => {
            return pi - (z - pi_lo);
        }
        _ => {
            return z - pi_lo - pi;
        }
    }
}

pub fn gm_powf(mut x: f32, mut y: f32) -> f32 {
    const one: f32 = 1.0;
    const zero: f32 = 0.0;
    const two24: f32 = 16777216.0;
    static bp: [f32; 2] = [1.0, 1.5];
    const L1: f32 = 0.6;
    const L2: f32 = 0.42857143;
    const L3: f32 = 0.33333334;
    const L4: f32 = 0.27272812;
    const L5: f32 = 0.23066075;
    const L6: f32 = 0.20697501;
    const cp_h: f32 = 0.96191406;
    const cp_l: f32 = -0.000117368574;
    const cp: f32 = 0.9617967;
    static dp_l: [f32; 2] = [0.0, 0.0000015632208];
    static dp_h: [f32; 2] = [0.0, 0.58496094];
    const huge: f32 = 1e+30;
    const tiny: f32 = 1e-30;
    const half: f32 = 0.5;
    const thrd: f32 = 0.33333334;
    const qrtr: f32 = 0.25;
    const ivln2_h: f32 = 1.442688;
    const ivln2_l: f32 = 0.0000070526075;
    const ivln2: f32 = 1.442695;
    const ovt: f32 = 4.2995666e-8;
    const lg2_h: f32 = 0.69314575;
    const lg2: f32 = 0.6931472;
    const lg2_l: f32 = 0.0000014286065;
    const P1: f32 = 0.16666667;
    const P2: f32 = -0.0027777778;
    const P3: f32 = 0.00006613756;
    const P4: f32 = -0.0000016533902;
    const P5: f32 = 4.138137e-8;
    const two: f32 = 2.0;

    let mut z: f32 = 0.0;
    let mut ax: f32 = 0.0;
    let mut z_h: f32 = 0.0;
    let mut z_l: f32 = 0.0;
    let mut p_h: f32 = 0.0;
    let mut p_l: f32 = 0.0;
    let mut y1: f32 = 0.0;
    let mut t1: f32 = 0.0;
    let mut t2: f32 = 0.0;
    let mut r: f32 = 0.0;
    let mut s: f32 = 0.0;
    let mut sn: f32 = 0.0;
    let mut t: f32 = 0.0;
    let mut u: f32 = 0.0;
    let mut v: f32 = 0.0;
    let mut w: f32 = 0.0;
    let mut i: i32 = 0;
    let mut j: i32 = 0;
    let mut k: i32 = 0;
    let mut yisint: i32 = 0;
    let mut n: i32 = 0;
    let mut hx: i32 = 0;
    let mut hy: i32 = 0;
    let mut ix: i32 = 0;
    let mut iy: i32 = 0;
    let mut is: i32 = 0;
    hx = x.to_bits() as i32;
    hy = y.to_bits() as i32;
    ix = hx & 2147483647;
    iy = hy & 2147483647;
    if iy == 0 {
        return one;
    }
    if hx == 1065353216 {
        return one;
    }
    if ix > 2139095040 || iy > 2139095040 {
        return x + 0.0 + (y + 0.0);
    }
    yisint = 0;
    if hx < 0 {
        if iy >= 1266679808 {
            yisint = 2;
        } else if iy >= 1065353216 {
            k = (iy >> 23).wrapping_sub(127);
            j = iy.wrapping_shr(23_i32.wrapping_sub(k) as u32);
            if j.wrapping_shl(23_i32.wrapping_sub(k) as u32) == iy {
                yisint = 2_i32.wrapping_sub(j & 1);
            }
        }
    }
    if iy == 2139095040 {
        if ix == 1065353216 {
            return one;
        } else if ix > 1065353216 {
            return if hy >= 0 { y } else { zero };
        } else {
            return if hy < 0 { -y } else { zero };
        }
    }
    if iy == 1065353216 {
        if hy < 0 {
            return one / x;
        } else {
            return x;
        }
    }
    if hy == 1073741824 {
        return x * x;
    }
    if hy == 1056964608 {
        if hx >= 0 {
            return x.sqrt();
        }
    }
    ax = x.abs();
    if (ix == 2139095040 || ix == 0) || ix == 1065353216 {
        z = ax;
        if hy < 0 {
            z = one / z;
        }
        if hx < 0 {
            if (ix.wrapping_sub(1065353216) | yisint) == 0 {
                z = (z - z) / (z - z);
            } else if yisint == 1 {
                z = -z;
            }
        }
        return z;
    }
    n = ((hx as u32) >> 31).wrapping_sub(1_u32) as i32;
    if (n | yisint) == 0 {
        return (x - x) / (x - x);
    }
    sn = one;
    if (n | yisint.wrapping_sub(1)) == 0 {
        sn = -one;
    }
    if iy > 1291845632 {
        if ix < 1065353208 {
            return if hy < 0 { sn * huge * huge } else { sn * tiny * tiny };
        }
        if ix > 1065353223 {
            return if hy > 0 { sn * huge * huge } else { sn * tiny * tiny };
        }
        t = ax - 1.0;
        w = t * t * (half - t * (thrd - t * qrtr));
        u = ivln2_h * t;
        v = t * ivln2_l - w * ivln2;
        t1 = u + v;
        is = t1.to_bits() as i32;
        t1 = f32::from_bits((is as u32) & 4294963200);
        t2 = v - (t1 - u);
    } else {
        let mut s2: f32 = 0.0;
        let mut s_h: f32 = 0.0;
        let mut s_l: f32 = 0.0;
        let mut t_h: f32 = 0.0;
        let mut t_l: f32 = 0.0;
        n = 0;
        if ix < 8388608 {
            ax = ax * two24;
            n = n.wrapping_sub(24);
            ix = ax.to_bits() as i32;
        }
        n = n.wrapping_add((ix >> 23).wrapping_sub(127));
        j = ix & 8388607;
        ix = j | 1065353216;
        if j <= 1885297 {
            k = 0;
        } else if j < 6140887 {
            k = 1;
        } else {
            k = 0;
            n = n.wrapping_add(1);
            ix = ix.wrapping_sub(8388608);
        }
        ax = f32::from_bits(ix as u32);
        u = ax - bp[k as usize];
        v = one / (ax + bp[k as usize]);
        s = u * v;
        s_h = s;
        is = s_h.to_bits() as i32;
        s_h = f32::from_bits((is as u32) & 4294963200);
        is = ((((ix >> 1) as u32) & 4294963200) | 536870912_u32) as i32;
        t_h = f32::from_bits(is.wrapping_add(4194304).wrapping_add(k << 21) as u32);
        t_l = ax - (t_h - bp[k as usize]);
        s_l = v * (u - s_h * t_h - s_h * t_l);
        s2 = s * s;
        r = s2 * s2 * (L1 + s2 * (L2 + s2 * (L3 + s2 * (L4 + s2 * (L5 + s2 * L6)))));
        r = r + s_l * (s_h + s);
        s2 = s_h * s_h;
        t_h = 3.0 + s2 + r;
        is = t_h.to_bits() as i32;
        t_h = f32::from_bits((is as u32) & 4294963200);
        t_l = r - (t_h - 3.0 - s2);
        u = s_h * t_h;
        v = s_l * t_h + t_l * s;
        p_h = u + v;
        is = p_h.to_bits() as i32;
        p_h = f32::from_bits((is as u32) & 4294963200);
        p_l = v - (p_h - u);
        z_h = cp_h * p_h;
        z_l = cp_l * p_h + p_l * cp + dp_l[k as usize];
        t = n as f32;
        t1 = z_h + z_l + dp_h[k as usize] + t;
        is = t1.to_bits() as i32;
        t1 = f32::from_bits((is as u32) & 4294963200);
        t2 = z_l - (t1 - t - dp_h[k as usize] - z_h);
    }
    is = y.to_bits() as i32;
    y1 = f32::from_bits((is as u32) & 4294963200);
    p_l = (y - y1) * t1 + y * t2;
    p_h = y1 * t1;
    z = p_l + p_h;
    j = z.to_bits() as i32;
    if j > 1124073472 {
        return sn * huge * huge;
    } else if j == 1124073472 {
        if p_l + ovt > z - p_h {
            return sn * huge * huge;
        }
    } else if j & 2147483647 > 1125515264 {
        return sn * tiny * tiny;
    } else if (j as u32) == 3272998912 {
        if p_l <= z - p_h {
            return sn * tiny * tiny;
        }
    }
    i = j & 2147483647;
    k = (i >> 23).wrapping_sub(127);
    n = 0;
    if i > 1056964608 {
        n = j.wrapping_add(8388608_i32.wrapping_shr(k.wrapping_add(1) as u32));
        k = ((n & 2147483647) >> 23).wrapping_sub(127);
        t = f32::from_bits((n & !8388607_i32.wrapping_shr(k as u32)) as u32);
        n = ((n & 8388607) | 8388608).wrapping_shr(23_i32.wrapping_sub(k) as u32);
        if j < 0 {
            n = n.wrapping_neg();
        }
        p_h = p_h - t;
    }
    t = p_l + p_h;
    is = t.to_bits() as i32;
    t = f32::from_bits((is as u32) & 4294934528);
    u = t * lg2_h;
    v = (p_l - (t - p_h)) * lg2 + t * lg2_l;
    z = u + v;
    w = v - (z - u);
    t = z * z;
    t1 = z - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
    r = z * t1 / (t1 - two) - (w + z * w);
    z = one - (r - z);
    j = z.to_bits() as i32;
    j = j.wrapping_add(n << 23);
    if (j >> 23) <= 0 {
        z = gm_scalbnf(z, n);
    } else {
        z = f32::from_bits(j as u32);
    }
    return sn * z;
}

pub fn gm_expf(mut x: f32) -> f32 {
    const o_threshold: f32 = 88.72168;
    const huge: f32 = 1e+30;
    const u_threshold: f32 = -103.972084;
    const twom100: f32 = 7.888609e-31;
    const one: f32 = 1.0;
    const invln2: f32 = 1.442695;
    static halF: [f32; 2] = [0.5, -0.5];
    static ln2HI: [f32; 2] = [0.6931381, -0.6931381];
    static ln2LO: [f32; 2] = [0.000009058001, -0.000009058001];
    const P1: f32 = 0.16666667;
    const P2: f32 = -0.0027777778;
    const P3: f32 = 0.00006613756;
    const P4: f32 = -0.0000016533902;
    const P5: f32 = 4.138137e-8;

    let mut y: f32 = 0.0;
    let mut hi: f32 = 0.0;
    let mut lo: f32 = 0.0;
    let mut c: f32 = 0.0;
    let mut t: f32 = 0.0;
    let mut k: i32 = 0;
    let mut xsb: i32 = 0;
    let mut hx: u32 = 0;
    hx = x.to_bits();
    xsb = ((hx >> 31) & 1_u32) as i32;
    hx = hx & 2147483647_u32;
    if hx >= 1118925336_u32 {
        if hx > 2139095040_u32 {
            return x + x;
        }
        if hx == 2139095040_u32 {
            return if xsb == 0 { x } else { 0.0 };
        }
        if x > o_threshold {
            return huge * huge;
        }
        if x < u_threshold {
            return twom100 * twom100;
        }
    }
    if hx > 1051816472_u32 {
        if hx < 1065686418_u32 {
            hi = x - ln2HI[xsb as usize];
            lo = ln2LO[xsb as usize];
            k = 1_i32.wrapping_sub(xsb).wrapping_sub(xsb);
        } else {
            k = toInt(invln2 * x + halF[xsb as usize]);
            t = k as f32;
            hi = x - t * ln2HI[0];
            lo = t * ln2LO[0];
        }
        x = hi - lo;
    } else if hx < 830472192_u32 {
        if huge + x > one {
            return one + x;
        }
    } else {
        k = 0;
    }
    t = x * x;
    c = x - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
    if k == 0 {
        return one - (x * c / (c - 2.0) - x);
    } else {
        y = one - (lo - x * c / (2.0 - c) - hi);
    }
    if k >= -125 {
        let mut hy: u32 = 0;
        hy = y.to_bits();
        y = f32::from_bits(hy.wrapping_add((k << 23) as u32));
        return y;
    } else {
        let mut hy: u32 = 0;
        hy = y.to_bits();
        y = f32::from_bits(hy.wrapping_add((k.wrapping_add(100) << 23) as u32));
        return y * twom100;
    }
}

pub fn gm_logf(mut x: f32) -> f32 {
    const two25: f32 = 33554432.0;
    const vzero: f32 = 0.0;
    const zero: f32 = 0.0;
    const ln2_hi: f32 = 0.6931381;
    const ln2_lo: f32 = 0.000009058001;
    const Lg2: f32 = 0.40000972;
    const Lg4: f32 = 0.24279079;
    const Lg1: f32 = 0.6666666;
    const Lg3: f32 = 0.28498787;

    let mut hfsq: f32 = 0.0;
    let mut f: f32 = 0.0;
    let mut s: f32 = 0.0;
    let mut z: f32 = 0.0;
    let mut R: f32 = 0.0;
    let mut w: f32 = 0.0;
    let mut t1: f32 = 0.0;
    let mut t2: f32 = 0.0;
    let mut dk: f32 = 0.0;
    let mut k: i32 = 0;
    let mut ix: i32 = 0;
    let mut i: i32 = 0;
    let mut j: i32 = 0;
    ix = x.to_bits() as i32;
    k = 0;
    if ix < 8388608 {
        if ix & 2147483647 == 0 {
            return -two25 / vzero;
        }
        if ix < 0 {
            return (x - x) / zero;
        }
        k = k.wrapping_sub(25);
        x = x * two25;
        ix = x.to_bits() as i32;
    }
    if ix >= 2139095040 {
        return x + x;
    }
    k = k.wrapping_add((ix >> 23).wrapping_sub(127));
    ix = ix & 8388607;
    i = ix.wrapping_add(614244_i32 << 3) & 8388608;
    x = f32::from_bits((ix | (i ^ 1065353216)) as u32);
    k = k.wrapping_add(i >> 23);
    f = x - 1.0;
    if 8388607 & 32768_i32.wrapping_add(ix) < 49152 {
        if f == zero {
            if k == 0 {
                return zero;
            } else {
                dk = k as f32;
                return dk * ln2_hi + dk * ln2_lo;
            }
        }
        R = f * f * (0.5 - 0.33333334 * f);
        if k == 0 {
            return f - R;
        } else {
            dk = k as f32;
            return dk * ln2_hi - (R - dk * ln2_lo - f);
        }
    }
    s = f / (2.0 + f);
    dk = k as f32;
    z = s * s;
    i = ix.wrapping_sub(398458_i32 << 3);
    w = z * z;
    j = (440401_i32 << 3).wrapping_sub(ix);
    t1 = w * (Lg2 + w * Lg4);
    t2 = z * (Lg1 + w * Lg3);
    i = i | j;
    R = t2 + t1;
    if i > 0 {
        hfsq = 0.5 * f * f;
        if k == 0 {
            return f - (hfsq - s * (hfsq + R));
        } else {
            return dk * ln2_hi - (hfsq - (s * (hfsq + R) + dk * ln2_lo) - f);
        }
    } else {
        if k == 0 {
            return f - s * (f - R);
        } else {
            return dk * ln2_hi - (s * (f - R) - dk * ln2_lo - f);
        }
    }
}

pub fn gm_log10f(mut x: f32) -> f32 {
    const two25: f32 = 33554432.0;
    const vzero: f32 = 0.0;
    const zero: f32 = 0.0;
    const log10_2lo: f32 = 7.903415e-7;
    const ivln10lo: f32 = -0.00003168997;
    const ivln10hi: f32 = 0.43432617;
    const log10_2hi: f32 = 0.3010292;

    let mut f: f32 = 0.0;
    let mut hfsq: f32 = 0.0;
    let mut hi: f32 = 0.0;
    let mut lo: f32 = 0.0;
    let mut r: f32 = 0.0;
    let mut y: f32 = 0.0;
    let mut i: i32 = 0;
    let mut k: i32 = 0;
    let mut hx: i32 = 0;
    hx = x.to_bits() as i32;
    k = 0;
    if hx < 8388608 {
        if hx & 2147483647 == 0 {
            return -two25 / vzero;
        }
        if hx < 0 {
            return (x - x) / zero;
        }
        k = k.wrapping_sub(25);
        x = x * two25;
        hx = x.to_bits() as i32;
    }
    if hx >= 2139095040 {
        return x + x;
    }
    if hx == 1065353216 {
        return zero;
    }
    k = k.wrapping_add((hx >> 23).wrapping_sub(127));
    hx = hx & 8388607;
    i = hx.wrapping_add(4913933) & 8388608;
    x = f32::from_bits((hx | (i ^ 1065353216)) as u32);
    k = k.wrapping_add(i >> 23);
    y = k as f32;
    f = x - 1.0;
    hfsq = 0.5 * f * f;
    r = k_log1pf(f);
    hi = f - hfsq;
    hx = hi.to_bits() as i32;
    hi = f32::from_bits((hx as u32) & 4294963200);
    lo = f - hi - hfsq + r;
    return y * log10_2lo + (lo + hi) * ivln10lo + lo * ivln10hi + hi * ivln10hi + y * log10_2hi;
}

pub fn gm_sinhf(mut x: f32) -> f32 {
    const shuge: f32 = 1e+37;
    const one: f32 = 1.0;

    let mut t: f32 = 0.0;
    let mut h: f32 = 0.0;
    let mut ix: i32 = 0;
    let mut jx: i32 = 0;
    jx = x.to_bits() as i32;
    ix = jx & 2147483647;
    if ix >= 2139095040 {
        return x + x;
    }
    h = 0.5;
    if jx < 0 {
        h = -h;
    }
    if ix < 1091567616 {
        if ix < 964689920 {
            if shuge + x > one {
                return x;
            }
        }
        t = gm_expm1f(x.abs());
        if ix < 1065353216 {
            return h * (2.0 * t - t * t / (t + one));
        }
        return h * (t + t / (t + one));
    }
    if ix < 1118925335 {
        return h * gm_expf(x.abs());
    }
    if ix <= 1119016188 {
        return h * 2.0 * __ldexp_expf(x.abs(), -1);
    }
    return x * shuge;
}

pub fn gm_coshf(mut x: f32) -> f32 {
    const one: f32 = 1.0;
    const half: f32 = 0.5;
    const huge: f32 = 1e+30;

    let mut t: f32 = 0.0;
    let mut w: f32 = 0.0;
    let mut ix: i32 = 0;
    ix = x.to_bits() as i32;
    ix = ix & 2147483647;
    if ix >= 2139095040 {
        return x * x;
    }
    if ix < 1051816472 {
        t = gm_expm1f(x.abs());
        w = one + t;
        if ix < 964689920 {
            return one;
        }
        return one + t * t / (w + w);
    }
    if ix < 1091567616 {
        t = gm_expf(x.abs());
        return half * t + half / t;
    }
    if ix < 1118925335 {
        return half * gm_expf(x.abs());
    }
    if ix <= 1119016188 {
        return __ldexp_expf(x.abs(), -1);
    }
    return huge * huge;
}

pub fn gm_tanhf(mut x: f32) -> f32 {
    const one: f32 = 1.0;
    const tiny: f32 = 1e-30;
    const two: f32 = 2.0;

    let mut t: f32 = 0.0;
    let mut z: f32 = 0.0;
    let mut jx: i32 = 0;
    let mut ix: i32 = 0;
    jx = x.to_bits() as i32;
    ix = jx & 2147483647;
    if ix >= 2139095040 {
        if jx >= 0 {
            return one / x + one;
        } else {
            return one / x - one;
        }
    }
    if ix < 1102053376 {
        if ix < 603979776 {
            return x * (one + x);
        }
        if ix >= 1065353216 {
            t = gm_expm1f(two * x.abs());
            z = one - two / (t + two);
        } else {
            t = gm_expm1f(-two * x.abs());
            z = -t / (t + two);
        }
    } else {
        z = one - tiny;
    }
    return if jx >= 0 { z } else { -z };
}

pub fn gm_sin(mut x: f64) -> f64 {
    let mut y = [0.0; 2];
    let mut z: f64 = 0.0;
    let mut n: i32 = 0;
    let mut ix: i32 = 0;
    ix = ((x.to_bits() >> 32) as u32) as i32;
    ix = ix & 2147483647;
    if ix <= 1072243195 {
        if ix < 1045430272 {
            if toInt(x) == 0 {
                return x;
            }
        }
        return __kernel_sin(x, z, 0);
    } else if ix >= 2146435072 {
        return x - x;
    } else {
        n = __ieee754_rem_pio2(x, &mut y);
        match n & 3 {
            0 => {
                return __kernel_sin(y[0], y[1], 1);
            }
            1 => {
                return __kernel_cos(y[0], y[1]);
            }
            2 => {
                return -__kernel_sin(y[0], y[1], 1);
            }
            _ => {
                return -__kernel_cos(y[0], y[1]);
            }
        }
    }
}

pub fn gm_cos(mut x: f64) -> f64 {
    let mut y = [0.0; 2];
    let mut z: f64 = 0.0;
    let mut n: i32 = 0;
    let mut ix: i32 = 0;
    ix = ((x.to_bits() >> 32) as u32) as i32;
    ix = ix & 2147483647;
    if ix <= 1072243195 {
        if ix < 1044816030 {
            if toInt(x) == 0 {
                return 1.0;
            }
        }
        return __kernel_cos(x, z);
    } else if ix >= 2146435072 {
        return x - x;
    } else {
        n = __ieee754_rem_pio2(x, &mut y);
        match n & 3 {
            0 => {
                return __kernel_cos(y[0], y[1]);
            }
            1 => {
                return -__kernel_sin(y[0], y[1], 1);
            }
            2 => {
                return -__kernel_cos(y[0], y[1]);
            }
            _ => {
                return __kernel_sin(y[0], y[1], 1);
            }
        }
    }
}

pub fn gm_tan(mut x: f64) -> f64 {
    let mut y = [0.0; 2];
    let mut z: f64 = 0.0;
    let mut n: i32 = 0;
    let mut ix: i32 = 0;
    ix = ((x.to_bits() >> 32) as u32) as i32;
    ix = ix & 2147483647;
    if ix <= 1072243195 {
        if ix < 1044381696 {
            if toInt(x) == 0 {
                return x;
            }
        }
        return __kernel_tan(x, z, 1);
    } else if ix >= 2146435072 {
        return x - x;
    } else {
        n = __ieee754_rem_pio2(x, &mut y);
        return __kernel_tan(y[0], y[1], 1_i32.wrapping_sub((n & 1) << 1));
    }
}

pub fn gm_asin(mut x: f64) -> f64 {
    const huge: f64 = 1e+300;
    const one: f64 = 1.0;
    const pS0: f64 = 0.16666666666666666;
    const pS1: f64 = -0.3255658186224009;
    const pS2: f64 = 0.20121253213486293;
    const pS3: f64 = -0.04005553450067941;
    const pS4: f64 = 0.0007915349942898145;
    const pS5: f64 = 0.00003479331075960212;
    const qS1: f64 = -2.403394911734414;
    const qS2: f64 = 2.0209457602335057;
    const qS3: f64 = -0.6882839716054533;
    const qS4: f64 = 0.07703815055590194;
    const pio2_hi: f64 = 1.5707963267948966;
    const pio2_lo: f64 = 6.123233995736766e-17;
    const pio4_hi: f64 = 0.7853981633974483;

    let mut t: f64 = 0.0;
    let mut w: f64 = 0.0;
    let mut p: f64 = 0.0;
    let mut q: f64 = 0.0;
    let mut c: f64 = 0.0;
    let mut r: f64 = 0.0;
    let mut s: f64 = 0.0;
    let mut hx: i32 = 0;
    let mut ix: i32 = 0;
    hx = ((x.to_bits() >> 32) as u32) as i32;
    ix = hx & 2147483647;
    if ix >= 1072693248 {
        let mut lx: u32 = 0;
        lx = x.to_bits() as u32;
        if ((ix.wrapping_sub(1072693248) as u32) | lx) == 0_u32 {
            return x * pio2_hi + x * pio2_lo;
        }
        return (x - x) / (x - x);
    } else if ix < 1071644672 {
        if ix < 1045430272 {
            if huge + x > one {
                return x;
            }
        }
        t = x * x;
        p = t * (pS0 + t * (pS1 + t * (pS2 + t * (pS3 + t * (pS4 + t * pS5)))));
        q = one + t * (qS1 + t * (qS2 + t * (qS3 + t * qS4)));
        w = p / q;
        return x + x * w;
    }
    w = one - x.abs();
    t = w * 0.5;
    p = t * (pS0 + t * (pS1 + t * (pS2 + t * (pS3 + t * (pS4 + t * pS5)))));
    q = one + t * (qS1 + t * (qS2 + t * (qS3 + t * qS4)));
    s = t.sqrt();
    if ix >= 1072640819 {
        w = p / q;
        t = pio2_hi - (2.0 * (s + s * w) - pio2_lo);
    } else {
        w = s;
        {
            let mut sl_u: u64 = 0;
            sl_u = w.to_bits();
            sl_u = sl_u >> 32 << 32 | 0_u32 as u64;
            w = f64::from_bits(sl_u);
        }
        c = (t - w * w) / (s + w);
        r = p / q;
        p = 2.0 * s * r - (pio2_lo - 2.0 * c);
        q = pio4_hi - 2.0 * w;
        t = pio4_hi - (p - q);
    }
    if hx > 0 {
        return t;
    } else {
        return -t;
    }
}

pub fn gm_acos(mut x: f64) -> f64 {
    const pi: f64 = 3.141592653589793;
    const pio2_lo: f64 = 6.123233995736766e-17;
    const one: f64 = 1.0;
    const pS0: f64 = 0.16666666666666666;
    const pS1: f64 = -0.3255658186224009;
    const pS2: f64 = 0.20121253213486293;
    const pS3: f64 = -0.04005553450067941;
    const pS4: f64 = 0.0007915349942898145;
    const pS5: f64 = 0.00003479331075960212;
    const qS1: f64 = -2.403394911734414;
    const qS2: f64 = 2.0209457602335057;
    const qS3: f64 = -0.6882839716054533;
    const qS4: f64 = 0.07703815055590194;
    const pio2_hi: f64 = 1.5707963267948966;

    let mut z: f64 = 0.0;
    let mut p: f64 = 0.0;
    let mut q: f64 = 0.0;
    let mut r: f64 = 0.0;
    let mut w: f64 = 0.0;
    let mut s: f64 = 0.0;
    let mut c: f64 = 0.0;
    let mut df: f64 = 0.0;
    let mut hx: i32 = 0;
    let mut ix: i32 = 0;
    hx = ((x.to_bits() >> 32) as u32) as i32;
    ix = hx & 2147483647;
    if ix >= 1072693248 {
        let mut lx: u32 = 0;
        lx = x.to_bits() as u32;
        if ((ix.wrapping_sub(1072693248) as u32) | lx) == 0_u32 {
            if hx > 0 {
                return 0.0;
            } else {
                return pi + 2.0 * pio2_lo;
            }
        }
        return (x - x) / (x - x);
    }
    if ix < 1071644672 {
        if ix <= 1012924416 {
            return pio2_hi + pio2_lo;
        }
        z = x * x;
        p = z * (pS0 + z * (pS1 + z * (pS2 + z * (pS3 + z * (pS4 + z * pS5)))));
        q = one + z * (qS1 + z * (qS2 + z * (qS3 + z * qS4)));
        r = p / q;
        return pio2_hi - (x - (pio2_lo - x * r));
    } else if hx < 0 {
        z = (one + x) * 0.5;
        p = z * (pS0 + z * (pS1 + z * (pS2 + z * (pS3 + z * (pS4 + z * pS5)))));
        q = one + z * (qS1 + z * (qS2 + z * (qS3 + z * qS4)));
        s = z.sqrt();
        r = p / q;
        w = r * s - pio2_lo;
        return pi - 2.0 * (s + w);
    } else {
        z = (one - x) * 0.5;
        s = z.sqrt();
        df = s;
        {
            let mut sl_u: u64 = 0;
            sl_u = df.to_bits();
            sl_u = sl_u >> 32 << 32 | 0_u32 as u64;
            df = f64::from_bits(sl_u);
        }
        c = (z - df * df) / (s + df);
        p = z * (pS0 + z * (pS1 + z * (pS2 + z * (pS3 + z * (pS4 + z * pS5)))));
        q = one + z * (qS1 + z * (qS2 + z * (qS3 + z * qS4)));
        r = p / q;
        w = r * s + c;
        return 2.0 * (df + w);
    }
}

pub fn gm_exp(mut x: f64) -> f64 {
    const o_threshold: f64 = 709.782712893384;
    const huge: f64 = 1e+300;
    const u_threshold: f64 = -745.1332191019411;
    const twom1000: f64 = 9.332636185032189e-302;
    const one: f64 = 1.0;
    const invln2: f64 = 1.4426950408889634;
    static halF: [f64; 2] = [0.5, -0.5];
    static ln2HI: [f64; 2] = [0.6931471803691238, -0.6931471803691238];
    static ln2LO: [f64; 2] = [1.9082149292705877e-10, -1.9082149292705877e-10];
    const P1: f64 = 0.16666666666666602;
    const P2: f64 = -0.0027777777777015593;
    const P3: f64 = 0.00006613756321437934;
    const P4: f64 = -0.0000016533902205465252;
    const P5: f64 = 4.1381367970572385e-8;

    let mut y: f64 = 0.0;
    let mut hi: f64 = 0.0;
    let mut lo: f64 = 0.0;
    let mut c: f64 = 0.0;
    let mut t: f64 = 0.0;
    let mut twopk: f64 = 0.0;
    let mut k: i32 = 0;
    let mut xsb: i32 = 0;
    let mut hx: u32 = 0;
    hx = (x.to_bits() >> 32) as u32;
    xsb = ((hx >> 31) & 1_u32) as i32;
    hx = hx & 2147483647_u32;
    if hx >= 1082535490_u32 {
        if hx >= 2146435072_u32 {
            let mut lx: u32 = 0;
            lx = x.to_bits() as u32;
            if ((hx & 1048575_u32) | lx) != 0_u32 {
                return x + x;
            } else {
                return if xsb == 0 { x } else { 0.0 };
            }
        }
        if x > o_threshold {
            return huge * huge;
        }
        if x < u_threshold {
            return twom1000 * twom1000;
        }
    }
    if hx > 1071001154_u32 {
        if hx < 1072734898_u32 {
            hi = x - ln2HI[xsb as usize];
            lo = ln2LO[xsb as usize];
            k = 1_i32.wrapping_sub(xsb).wrapping_sub(xsb);
        } else {
            k = toInt(invln2 * x + halF[xsb as usize]);
            t = k as f64;
            hi = x - t * ln2HI[0];
            lo = t * ln2LO[0];
        }
        x = hi - lo;
    } else if hx < 1043333120_u32 {
        if huge + x > one {
            return one + x;
        }
    } else {
        k = 0;
    }
    t = x * x;
    if k >= -1021 {
        {
            let mut iw_u: u64 = 0;
            iw_u = ((1072693248_i32.wrapping_add(k << 20) as u32) as u64) << 32 | iw_u & 0xffffffff;
            iw_u = iw_u >> 32 << 32 | 0_u32 as u64;
            twopk = f64::from_bits(iw_u);
        }
    } else {
        {
            let mut iw_u: u64 = 0;
            iw_u = ((1072693248_i32.wrapping_add(k.wrapping_add(1000) << 20) as u32) as u64) << 32 | iw_u & 0xffffffff;
            iw_u = iw_u >> 32 << 32 | 0_u32 as u64;
            twopk = f64::from_bits(iw_u);
        }
    }
    c = x - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
    if k == 0 {
        return one - (x * c / (c - 2.0) - x);
    } else {
        y = one - (lo - x * c / (2.0 - c) - hi);
    }
    if k >= -1021 {
        if k == 1024 {
            return y * 2.0 * 8.98846567431158e+307;
        }
        return y * twopk;
    } else {
        return y * twopk * twom1000;
    }
}

pub fn gm_log(mut x: f64) -> f64 {
    const two54: f64 = 18014398509481984.0;
    const vzero: f64 = 0.0;
    const zero: f64 = 0.0;
    const ln2_hi: f64 = 0.6931471803691238;
    const ln2_lo: f64 = 1.9082149292705877e-10;
    const Lg2: f64 = 0.3999999999940942;
    const Lg4: f64 = 0.22222198432149784;
    const Lg6: f64 = 0.15313837699209373;
    const Lg1: f64 = 0.6666666666666735;
    const Lg3: f64 = 0.2857142874366239;
    const Lg5: f64 = 0.1818357216161805;
    const Lg7: f64 = 0.14798198605116586;

    let mut hfsq: f64 = 0.0;
    let mut f: f64 = 0.0;
    let mut s: f64 = 0.0;
    let mut z: f64 = 0.0;
    let mut R: f64 = 0.0;
    let mut w: f64 = 0.0;
    let mut t1: f64 = 0.0;
    let mut t2: f64 = 0.0;
    let mut dk: f64 = 0.0;
    let mut k: i32 = 0;
    let mut hx: i32 = 0;
    let mut i: i32 = 0;
    let mut j: i32 = 0;
    let mut lx: u32 = 0;
    let bits = x.to_bits();
    hx = ((bits >> 32) as u32) as i32;
    lx = bits as u32;
    k = 0;
    if hx < 1048576 {
        if (((hx & 2147483647) as u32) | lx) == 0_u32 {
            return -two54 / vzero;
        }
        if hx < 0 {
            return (x - x) / zero;
        }
        k = k.wrapping_sub(54);
        x = x * two54;
        hx = ((x.to_bits() >> 32) as u32) as i32;
    }
    if hx >= 2146435072 {
        return x + x;
    }
    k = k.wrapping_add((hx >> 20).wrapping_sub(1023));
    hx = hx & 1048575;
    i = hx.wrapping_add(614244) & 1048576;
    {
        let mut sh_u: u64 = 0;
        sh_u = x.to_bits();
        sh_u = (((hx | (i ^ 1072693248)) as u32) as u64) << 32 | sh_u & 0xffffffff;
        x = f64::from_bits(sh_u);
    }
    k = k.wrapping_add(i >> 20);
    f = x - 1.0;
    if 1048575 & 2_i32.wrapping_add(hx) < 3 {
        if f == zero {
            if k == 0 {
                return zero;
            } else {
                dk = k as f64;
                return dk * ln2_hi + dk * ln2_lo;
            }
        }
        R = f * f * (0.5 - 0.3333333333333333 * f);
        if k == 0 {
            return f - R;
        } else {
            dk = k as f64;
            return dk * ln2_hi - (R - dk * ln2_lo - f);
        }
    }
    s = f / (2.0 + f);
    dk = k as f64;
    z = s * s;
    i = hx.wrapping_sub(398458);
    w = z * z;
    j = 440401_i32.wrapping_sub(hx);
    t1 = w * (Lg2 + w * (Lg4 + w * Lg6));
    t2 = z * (Lg1 + w * (Lg3 + w * (Lg5 + w * Lg7)));
    i = i | j;
    R = t2 + t1;
    if i > 0 {
        hfsq = 0.5 * f * f;
        if k == 0 {
            return f - (hfsq - s * (hfsq + R));
        } else {
            return dk * ln2_hi - (hfsq - (s * (hfsq + R) + dk * ln2_lo) - f);
        }
    } else {
        if k == 0 {
            return f - s * (f - R);
        } else {
            return dk * ln2_hi - (s * (f - R) - dk * ln2_lo - f);
        }
    }
}

pub fn gm_log10(mut x: f64) -> f64 {
    const two54: f64 = 18014398509481984.0;
    const vzero: f64 = 0.0;
    const zero: f64 = 0.0;
    const ivln10hi: f64 = 0.4342944818781689;
    const log10_2hi: f64 = 0.30102999566361177;
    const log10_2lo: f64 = 3.694239077158931e-13;
    const ivln10lo: f64 = 2.5082946711645275e-11;

    let mut f: f64 = 0.0;
    let mut hfsq: f64 = 0.0;
    let mut hi: f64 = 0.0;
    let mut lo: f64 = 0.0;
    let mut r: f64 = 0.0;
    let mut val_hi: f64 = 0.0;
    let mut val_lo: f64 = 0.0;
    let mut w: f64 = 0.0;
    let mut y: f64 = 0.0;
    let mut y2: f64 = 0.0;
    let mut i: i32 = 0;
    let mut k: i32 = 0;
    let mut hx: i32 = 0;
    let mut lx: u32 = 0;
    let bits = x.to_bits();
    hx = ((bits >> 32) as u32) as i32;
    lx = bits as u32;
    k = 0;
    if hx < 1048576 {
        if (((hx & 2147483647) as u32) | lx) == 0_u32 {
            return -two54 / vzero;
        }
        if hx < 0 {
            return (x - x) / zero;
        }
        k = k.wrapping_sub(54);
        x = x * two54;
        hx = ((x.to_bits() >> 32) as u32) as i32;
    }
    if hx >= 2146435072 {
        return x + x;
    }
    if hx == 1072693248 && lx == 0_u32 {
        return zero;
    }
    k = k.wrapping_add((hx >> 20).wrapping_sub(1023));
    hx = hx & 1048575;
    i = hx.wrapping_add(614244) & 1048576;
    {
        let mut sh_u: u64 = 0;
        sh_u = x.to_bits();
        sh_u = (((hx | (i ^ 1072693248)) as u32) as u64) << 32 | sh_u & 0xffffffff;
        x = f64::from_bits(sh_u);
    }
    k = k.wrapping_add(i >> 20);
    y = k as f64;
    f = x - 1.0;
    hfsq = 0.5 * f * f;
    r = k_log1p(f);
    hi = f - hfsq;
    {
        let mut sl_u: u64 = 0;
        sl_u = hi.to_bits();
        sl_u = sl_u >> 32 << 32 | 0_u32 as u64;
        hi = f64::from_bits(sl_u);
    }
    lo = f - hi - hfsq + r;
    val_hi = hi * ivln10hi;
    y2 = y * log10_2hi;
    val_lo = y * log10_2lo + (lo + hi) * ivln10lo + lo * ivln10hi;
    w = y2 + val_hi;
    val_lo = val_lo + (y2 - w + val_hi);
    val_hi = w;
    return val_lo + val_hi;
}

pub fn gm_sinh(mut x: f64) -> f64 {
    const shuge: f64 = 1e+307;
    const one: f64 = 1.0;

    let mut t: f64 = 0.0;
    let mut h: f64 = 0.0;
    let mut ix: i32 = 0;
    let mut jx: i32 = 0;
    jx = ((x.to_bits() >> 32) as u32) as i32;
    ix = jx & 2147483647;
    if ix >= 2146435072 {
        return x + x;
    }
    h = 0.5;
    if jx < 0 {
        h = -h;
    }
    if ix < 1077280768 {
        if ix < 1043333120 {
            if shuge + x > one {
                return x;
            }
        }
        t = gm_expm1(x.abs());
        if ix < 1072693248 {
            return h * (2.0 * t - t * t / (t + one));
        }
        return h * (t + t / (t + one));
    }
    if ix < 1082535490 {
        return h * gm_exp(x.abs());
    }
    if ix <= 1082536910 {
        return h * 2.0 * __ldexp_exp(x.abs(), -1);
    }
    return x * shuge;
}

pub fn gm_cosh(mut x: f64) -> f64 {
    const one: f64 = 1.0;
    const half: f64 = 0.5;
    const huge: f64 = 1e+300;

    let mut t: f64 = 0.0;
    let mut w: f64 = 0.0;
    let mut ix: i32 = 0;
    ix = ((x.to_bits() >> 32) as u32) as i32;
    ix = ix & 2147483647;
    if ix >= 2146435072 {
        return x * x;
    }
    if ix < 1071001155 {
        t = gm_expm1(x.abs());
        w = one + t;
        if ix < 1015021568 {
            return w;
        }
        return one + t * t / (w + w);
    }
    if ix < 1077280768 {
        t = gm_exp(x.abs());
        return half * t + half / t;
    }
    if ix < 1082535490 {
        return half * gm_exp(x.abs());
    }
    if ix <= 1082536910 {
        return __ldexp_exp(x.abs(), -1);
    }
    return huge * huge;
}

pub fn gm_tanh(mut x: f64) -> f64 {
    const one: f64 = 1.0;
    const tiny: f64 = 1e-300;
    const huge: f64 = 1e+300;
    const two: f64 = 2.0;

    let mut t: f64 = 0.0;
    let mut z: f64 = 0.0;
    let mut jx: i32 = 0;
    let mut ix: i32 = 0;
    jx = ((x.to_bits() >> 32) as u32) as i32;
    ix = jx & 2147483647;
    if ix >= 2146435072 {
        if jx >= 0 {
            return one / x + one;
        } else {
            return one / x - one;
        }
    }
    if ix < 1077280768 {
        if ix < 1043333120 {
            if huge + x > one {
                return x;
            }
        }
        if ix >= 1072693248 {
            t = gm_expm1(two * x.abs());
            z = one - two / (t + two);
        } else {
            t = gm_expm1(-two * x.abs());
            z = -t / (t + two);
        }
    } else {
        z = one - tiny;
    }
    return if jx >= 0 { z } else { -z };
}

fn __ieee754_rem_pio2f(mut x: f32, y: &mut [f32]) -> i32 {
    const pio2_1: f32 = 1.5707855;
    const pio2_2: f32 = 0.000010804273;
    const pio2_2t: f32 = 6.0771e-11;
    const pio2_1t: f32 = 0.000010804334;
    const invpio2: f32 = 0.6366198;
    const half: f32 = 0.5;
    const pio2_3: f32 = 6.0770944e-11;
    const pio2_3t: f32 = 6.123234e-17;
    static npio2_hw: [i32; 32] = [1070141184, 1078529792, 1083624192, 1086918400, 1090212608, 1092012800, 1093659904, 1095307008, 1096954112, 1098601216, 1099577856, 1100401408, 1101224960, 1102048512, 1102872064, 1103695616, 1104519168, 1105342720, 1106166272, 1106989824, 1107554816, 1107966464, 1108378368, 1108790016, 1109201920, 1109613568, 1110025472, 1110437120, 1110849024, 1111260672, 1111672576, 1112084224];
    const two8: f32 = 256.0;
    const zero: f32 = 0.0;

    let mut z: f32 = 0.0;
    let mut w: f32 = 0.0;
    let mut t: f32 = 0.0;
    let mut r: f32 = 0.0;
    let mut fn_: f32 = 0.0;
    let mut tx = [0.0; 3];
    let mut e0: i32 = 0;
    let mut i: i32 = 0;
    let mut j: i32 = 0;
    let mut nx: i32 = 0;
    let mut n: i32 = 0;
    let mut ix: i32 = 0;
    let mut hx: i32 = 0;
    hx = x.to_bits() as i32;
    ix = hx & 2147483647;
    if ix <= 1061752792 {
        y[0] = x;
        y[1] = 0.0;
        return 0;
    }
    if ix < 1075235812 {
        if hx > 0 {
            z = x - pio2_1;
            if (ix as u32) & 4294836224 != 1070071808_u32 {
                y[0] = z - pio2_1t;
                y[1] = z - y[0] - pio2_1t;
            } else {
                z = z - pio2_2;
                y[0] = z - pio2_2t;
                y[1] = z - y[0] - pio2_2t;
            }
            return 1;
        } else {
            z = x + pio2_1;
            if (ix as u32) & 4294836224 != 1070071808_u32 {
                y[0] = z + pio2_1t;
                y[1] = z - y[0] + pio2_1t;
            } else {
                z = z + pio2_2;
                y[0] = z + pio2_2t;
                y[1] = z - y[0] + pio2_2t;
            }
            return -1;
        }
    }
    if ix <= 1128861568 {
        t = x.abs();
        n = toInt(t * invpio2 + half);
        fn_ = n as f32;
        r = t - fn_ * pio2_1;
        w = fn_ * pio2_1t;
        if n < 32 && ((ix as u32) & 4292870144 != (npio2_hw[n.wrapping_sub(1) as usize] as u32) & 4292870144) {
            y[0] = r - w;
        } else {
            let mut high: u32 = 0;
            j = ix >> 23;
            y[0] = r - w;
            high = y[0].to_bits();
            i = (j as u32).wrapping_sub((high >> 23) & 255_u32) as i32;
            if i > 8 {
                t = r;
                w = fn_ * pio2_2;
                r = t - w;
                w = fn_ * pio2_2t - (t - r - w);
                y[0] = r - w;
                high = y[0].to_bits();
                i = (j as u32).wrapping_sub((high >> 23) & 255_u32) as i32;
                if i > 25 {
                    t = r;
                    w = fn_ * pio2_3;
                    r = t - w;
                    w = fn_ * pio2_3t - (t - r - w);
                    y[0] = r - w;
                }
            }
        }
        y[1] = r - y[0] - w;
        if hx < 0 {
            y[0] = -y[0];
            y[1] = -y[1];
            return n.wrapping_neg();
        } else {
            return n;
        }
    }
    if ix >= 2139095040 {
        y[1] = x - x; y[0] = y[1];
        return 0;
    }
    e0 = (ix >> 23).wrapping_sub(134);
    z = f32::from_bits(ix.wrapping_sub(e0 << 23) as u32);
    i = 0;
    while i < 2 {
        tx[i as usize] = toInt(z) as f32;
        z = (z - tx[i as usize]) * two8;
        i = i.wrapping_add(1);
    }
    tx[2] = z;
    nx = 3;
    while tx[nx.wrapping_sub(1) as usize] == zero {
        nx = nx.wrapping_sub(1);
    }
    n = __kernel_rem_pio2f(&mut tx, y, e0, nx, 2);
    if hx < 0 {
        y[0] = -y[0];
        y[1] = -y[1];
        return n.wrapping_neg();
    }
    return n;
}

fn __kernel_sinf(mut x: f32, mut y: f32, mut iy: i32) -> f32 {
    const S2: f32 = 0.008333379;
    const S3: f32 = -0.00019853073;
    const S4: f32 = 0.0000028326756;
    const half: f32 = 0.5;
    const S1: f32 = -0.16666667;

    let mut z: f32 = 0.0;
    let mut r: f32 = 0.0;
    let mut v: f32 = 0.0;
    z = x * x;
    v = z * x;
    r = S2 + z * (S3 + z * S4);
    if iy == 0 {
        return x + v * (S1 + z * r);
    } else {
        return x - (z * (half * y - v * r) - y - v * S1);
    }
}

fn __kernel_cosf(mut x: f32, mut y: f32) -> f32 {
    const C1: f32 = 0.041666646;
    const C2: f32 = -0.0013887311;
    const C3: f32 = 0.000024432544;
    const one: f32 = 1.0;

    let mut hz: f32 = 0.0;
    let mut z: f32 = 0.0;
    let mut r: f32 = 0.0;
    let mut w: f32 = 0.0;
    z = x * x;
    r = z * (C1 + z * (C2 + z * C3));
    hz = 0.5 * z;
    w = one - hz;
    return w + (one - w - hz + (z * r - x * y));
}

fn __kernel_tanf(mut x: f32, mut y: f32, mut iy: i32) -> f32 {
    const pio4: f32 = 0.7853981;
    const pio4lo: f32 = 3.7748947e-8;
    static T: [f32; 13] = [0.33333334, 0.13333334, 0.053968254, 0.021869488, 0.00886324, 0.003592079, 0.0014562095, 0.00058804126, 0.00024646314, 0.000078179444, 0.00007140725, -0.000018558638, 0.000025907306];

    let mut z: f32 = 0.0;
    let mut r: f32 = 0.0;
    let mut v: f32 = 0.0;
    let mut w: f32 = 0.0;
    let mut s: f32 = 0.0;
    let mut ix: i32 = 0;
    let mut hx: i32 = 0;
    hx = x.to_bits() as i32;
    ix = hx & 2147483647;
    if ix >= 1059889472 {
        if hx < 0 {
            x = -x;
            y = -y;
        }
        z = pio4 - x;
        w = pio4lo - y;
        x = z + w;
        y = 0.0;
    }
    z = x * x;
    w = z * z;
    r = T[1] + w * (T[3] + w * T[5]);
    v = z * (T[2] + w * T[4]);
    s = z * x;
    r = y + z * (s * (r + v) + y);
    r = r + T[0] * s;
    w = x + r;
    if ix >= 1059889472 {
        v = iy as f32;
        return (1_i32.wrapping_sub((hx >> 30) & 2) as f32) * (v - 2.0 * (x - (w * w / (w + v) - r)));
    }
    if iy == 1 {
        return w;
    } else {
        let mut a: f32 = 0.0;
        let mut t: f32 = 0.0;
        let mut i: i32 = 0;
        z = w;
        i = z.to_bits() as i32;
        z = f32::from_bits((i as u32) & 4294963200);
        v = r - (z - x);
        a = -1.0 / w; t = a;
        i = t.to_bits() as i32;
        t = f32::from_bits((i as u32) & 4294963200);
        s = 1.0 + t * z;
        return t + a * (s + t * v);
    }
}

pub fn gm_scalbnf(mut x: f32, mut n: i32) -> f32 {
    const two25: f32 = 33554432.0;
    const tiny: f32 = 1e-30;
    const huge: f32 = 1e+30;
    const twom25: f32 = 2.9802322e-8;

    let mut k: i32 = 0;
    let mut ix: i32 = 0;
    ix = x.to_bits() as i32;
    k = (ix & 2139095040) >> 23;
    if k == 0 {
        if ix & 2147483647 == 0 {
            return x;
        }
        x = x * two25;
        ix = x.to_bits() as i32;
        k = ((ix & 2139095040) >> 23).wrapping_sub(25);
        if n < -50000 {
            return tiny * x;
        }
    }
    if k == 255 {
        return x + x;
    }
    k = k.wrapping_add(n);
    if k > 254 {
        return huge * gm_copysignf(huge, x);
    }
    if k > 0 {
        x = f32::from_bits(((ix as u32) & 2155872255) | ((k << 23) as u32));
        return x;
    }
    if k <= -25 {
        if n > 50000 {
            return huge * gm_copysignf(huge, x);
        } else {
            return tiny * gm_copysignf(tiny, x);
        }
    }
    k = k.wrapping_add(25);
    x = f32::from_bits(((ix as u32) & 2155872255) | ((k << 23) as u32));
    return x * twom25;
}

fn k_log1pf(mut f: f32) -> f32 {
    const Lg2: f32 = 0.40000972;
    const Lg4: f32 = 0.24279079;
    const Lg1: f32 = 0.6666666;
    const Lg3: f32 = 0.28498787;

    let mut hfsq: f32 = 0.0;
    let mut s: f32 = 0.0;
    let mut z: f32 = 0.0;
    let mut R: f32 = 0.0;
    let mut w: f32 = 0.0;
    let mut t1: f32 = 0.0;
    let mut t2: f32 = 0.0;
    s = f / (2.0 + f);
    z = s * s;
    w = z * z;
    t1 = w * (Lg2 + w * Lg4);
    t2 = z * (Lg1 + w * Lg3);
    R = t2 + t1;
    hfsq = 0.5 * f * f;
    return s * (hfsq + R);
}

pub fn gm_expm1f(mut x: f32) -> f32 {
    const o_threshold: f32 = 88.72168;
    const huge: f32 = 1e+30;
    const tiny: f32 = 1e-30;
    const one: f32 = 1.0;
    const invln2: f32 = 1.442695;
    const ln2_hi: f32 = 0.6931381;
    const ln2_lo: f32 = 0.000009058001;
    const Q1: f32 = -0.033333335;
    const Q2: f32 = 0.0015873016;
    const Q3: f32 = -0.000079365076;
    const Q4: f32 = 0.0000040082177;
    const Q5: f32 = -2.0109921e-7;

    let mut y: f32 = 0.0;
    let mut hi: f32 = 0.0;
    let mut lo: f32 = 0.0;
    let mut c: f32 = 0.0;
    let mut t: f32 = 0.0;
    let mut e: f32 = 0.0;
    let mut hxs: f32 = 0.0;
    let mut hfx: f32 = 0.0;
    let mut r1: f32 = 0.0;
    let mut k: i32 = 0;
    let mut xsb: i32 = 0;
    let mut hx: u32 = 0;
    hx = x.to_bits();
    xsb = (hx & 2147483648) as i32;
    if xsb == 0 {
        y = x;
    } else {
        y = -x;
    }
    hx = hx & 2147483647_u32;
    if hx >= 1100331076_u32 {
        if hx >= 1118925336_u32 {
            if hx > 2139095040_u32 {
                return x + x;
            }
            if hx == 2139095040_u32 {
                return if xsb == 0 { x } else { -1.0 };
            }
            if x > o_threshold {
                return huge * huge;
            }
        }
        if xsb != 0 {
            if x + tiny < 0.0 {
                return tiny - one;
            }
        }
    }
    if hx > 1051816472_u32 {
        if hx < 1065686418_u32 {
            if xsb == 0 {
                hi = x - ln2_hi;
                lo = ln2_lo;
                k = 1;
            } else {
                hi = x + ln2_hi;
                lo = -ln2_lo;
                k = -1;
            }
        } else {
            k = toInt(invln2 * x + (if xsb == 0 { 0.5 } else { -0.5 }));
            t = k as f32;
            hi = x - t * ln2_hi;
            lo = t * ln2_lo;
        }
        x = hi - lo;
        c = hi - x - lo;
    } else if hx < 855638016_u32 {
        t = huge + x;
        return x - (t - (huge + x));
    } else {
        k = 0;
    }
    hfx = 0.5 * x;
    hxs = x * hfx;
    r1 = one + hxs * (Q1 + hxs * (Q2 + hxs * (Q3 + hxs * (Q4 + hxs * Q5))));
    t = 3.0 - r1 * hfx;
    e = hxs * ((r1 - t) / (6.0 - x * t));
    if k == 0 {
        return x - (x * e - hxs);
    } else {
        e = x * (e - c) - c;
        e = e - hxs;
        if k == -1 {
            return 0.5 * (x - e) - 0.5;
        }
        if k == 1 {
            if x < -0.25 {
                return -2.0 * (e - (x + 0.5));
            } else {
                return one + 2.0 * (x - e);
            }
        }
        if k <= -2 || k > 56 {
            let mut i: i32 = 0;
            y = one - (e - x);
            i = y.to_bits() as i32;
            y = f32::from_bits(i.wrapping_add(k << 23) as u32);
            return y - one;
        }
        t = one;
        if k < 23 {
            let mut i: i32 = 0;
            t = f32::from_bits(1065353216_i32.wrapping_sub(16777216_i32.wrapping_shr(k as u32)) as u32);
            y = t - (e - x);
            i = y.to_bits() as i32;
            y = f32::from_bits(i.wrapping_add(k << 23) as u32);
        } else {
            let mut i: i32 = 0;
            t = f32::from_bits((127_i32.wrapping_sub(k) << 23) as u32);
            y = x - (e + t);
            y = y + one;
            i = y.to_bits() as i32;
            y = f32::from_bits(i.wrapping_add(k << 23) as u32);
        }
    }
    return y;
}

fn __ldexp_expf(mut x: f32, mut expt: i32) -> f32 {
    let mut exp_x: f32 = 0.0;
    let mut scale: f32 = 0.0;
    let mut ex_expt = [0_i32; 1];
    exp_x = __frexp_expf(x, &mut ex_expt);
    expt = expt.wrapping_add(ex_expt[0]);
    scale = f32::from_bits((127_i32.wrapping_add(expt) << 23) as u32);
    return exp_x * scale;
}

fn __ieee754_rem_pio2(mut x: f64, y: &mut [f64]) -> i32 {
    const pio2_1: f64 = 1.5707963267341256;
    const pio2_1t: f64 = 6.077100506506192e-11;
    const invpio2: f64 = 0.6366197723675814;
    const pio2_2: f64 = 6.077100506303966e-11;
    const pio2_2t: f64 = 2.0222662487959506e-21;
    const pio2_3: f64 = 2.0222662487111665e-21;
    const pio2_3t: f64 = 8.4784276603689e-32;
    const two24: f64 = 16777216.0;
    const zero: f64 = 0.0;

    let mut z: f64 = 0.0;
    let mut w: f64 = 0.0;
    let mut t: f64 = 0.0;
    let mut r: f64 = 0.0;
    let mut fn_: f64 = 0.0;
    let mut tx = [0.0; 3];
    let mut ty = [0.0; 2];
    let mut e0: i32 = 0;
    let mut i: i32 = 0;
    let mut j: i32 = 0;
    let mut nx: i32 = 0;
    let mut n: i32 = 0;
    let mut ix: i32 = 0;
    let mut hx: i32 = 0;
    let mut low: u32 = 0;
    let mut to_medium = false;
    'medium: {
        hx = ((x.to_bits() >> 32) as u32) as i32;
        ix = hx & 2147483647;
        if ix <= 1074752122 {
            if ix & 1048575 == 598523 {
                to_medium = true;
                break 'medium;
            }
            if ix <= 1073928572 {
                if hx > 0 {
                    z = x - pio2_1;
                    y[0] = z - pio2_1t;
                    y[1] = z - y[0] - pio2_1t;
                    return 1;
                } else {
                    z = x + pio2_1;
                    y[0] = z + pio2_1t;
                    y[1] = z - y[0] + pio2_1t;
                    return -1;
                }
            } else {
                if hx > 0 {
                    z = x - 2.0 * pio2_1;
                    y[0] = z - 2.0 * pio2_1t;
                    y[1] = z - y[0] - 2.0 * pio2_1t;
                    return 2;
                } else {
                    z = x + 2.0 * pio2_1;
                    y[0] = z + 2.0 * pio2_1t;
                    y[1] = z - y[0] + 2.0 * pio2_1t;
                    return -2;
                }
            }
        }
        if ix <= 1075594811 {
            if ix <= 1075183036 {
                if ix == 1074977148 {
                    to_medium = true;
                    break 'medium;
                }
                if hx > 0 {
                    z = x - 3.0 * pio2_1;
                    y[0] = z - 3.0 * pio2_1t;
                    y[1] = z - y[0] - 3.0 * pio2_1t;
                    return 3;
                } else {
                    z = x + 3.0 * pio2_1;
                    y[0] = z + 3.0 * pio2_1t;
                    y[1] = z - y[0] + 3.0 * pio2_1t;
                    return -3;
                }
            } else {
                if ix == 1075388923 {
                    to_medium = true;
                    break 'medium;
                }
                if hx > 0 {
                    z = x - 4.0 * pio2_1;
                    y[0] = z - 4.0 * pio2_1t;
                    y[1] = z - y[0] - 4.0 * pio2_1t;
                    return 4;
                } else {
                    z = x + 4.0 * pio2_1;
                    y[0] = z + 4.0 * pio2_1t;
                    y[1] = z - y[0] + 4.0 * pio2_1t;
                    return -4;
                }
            }
        }
    }
    if to_medium || ix < 1094263291 {
        fn_ = rnint(x * invpio2);
        n = toInt(fn_);
        r = x - fn_ * pio2_1;
        w = fn_ * pio2_1t;
        {
            let mut high: u32 = 0;
            j = ix >> 20;
            y[0] = r - w;
            high = (y[0].to_bits() >> 32) as u32;
            i = (j as u32).wrapping_sub((high >> 20) & 2047_u32) as i32;
            if i > 16 {
                t = r;
                w = fn_ * pio2_2;
                r = t - w;
                w = fn_ * pio2_2t - (t - r - w);
                y[0] = r - w;
                high = (y[0].to_bits() >> 32) as u32;
                i = (j as u32).wrapping_sub((high >> 20) & 2047_u32) as i32;
                if i > 49 {
                    t = r;
                    w = fn_ * pio2_3;
                    r = t - w;
                    w = fn_ * pio2_3t - (t - r - w);
                    y[0] = r - w;
                }
            }
        }
        y[1] = r - y[0] - w;
        return n;
    }
    if ix >= 2146435072 {
        y[1] = x - x; y[0] = y[1];
        return 0;
    }
    low = x.to_bits() as u32;
    e0 = (ix >> 20).wrapping_sub(1046);
    {
        let mut iw_u: u64 = 0;
        iw_u = ((ix.wrapping_sub(e0 << 20) as u32) as u64) << 32 | iw_u & 0xffffffff;
        iw_u = iw_u >> 32 << 32 | low as u64;
        z = f64::from_bits(iw_u);
    }
    i = 0;
    while i < 2 {
        tx[i as usize] = toInt(z) as f64;
        z = (z - tx[i as usize]) * two24;
        i = i.wrapping_add(1);
    }
    tx[2] = z;
    nx = 3;
    while tx[nx.wrapping_sub(1) as usize] == zero {
        nx = nx.wrapping_sub(1);
    }
    n = __kernel_rem_pio2(&mut tx, &mut ty, e0, nx, 1);
    if hx < 0 {
        y[0] = -ty[0];
        y[1] = -ty[1];
        return n.wrapping_neg();
    }
    y[0] = ty[0];
    y[1] = ty[1];
    return n;
}

fn __kernel_sin(mut x: f64, mut y: f64, mut iy: i32) -> f64 {
    const S2: f64 = 0.00833333333332249;
    const S3: f64 = -0.0001984126982985795;
    const S4: f64 = 0.0000027557313707070068;
    const S5: f64 = -2.5050760253406863e-8;
    const S6: f64 = 1.58969099521155e-10;
    const half: f64 = 0.5;
    const S1: f64 = -0.16666666666666632;

    let mut z: f64 = 0.0;
    let mut r: f64 = 0.0;
    let mut v: f64 = 0.0;
    let mut w: f64 = 0.0;
    z = x * x;
    w = z * z;
    r = S2 + z * (S3 + z * S4) + z * w * (S5 + z * S6);
    v = z * x;
    if iy == 0 {
        return x + v * (S1 + z * r);
    } else {
        return x - (z * (half * y - v * r) - y - v * S1);
    }
}

fn __kernel_cos(mut x: f64, mut y: f64) -> f64 {
    const C1: f64 = 0.0416666666666666;
    const C2: f64 = -0.001388888888887411;
    const C3: f64 = 0.00002480158728947673;
    const C4: f64 = -2.7557314351390663e-7;
    const C5: f64 = 2.087572321298175e-9;
    const C6: f64 = -1.1359647557788195e-11;
    const one: f64 = 1.0;

    let mut hz: f64 = 0.0;
    let mut z: f64 = 0.0;
    let mut r: f64 = 0.0;
    let mut w: f64 = 0.0;
    z = x * x;
    w = z * z;
    r = z * (C1 + z * (C2 + z * C3)) + w * w * (C4 + z * (C5 + z * C6));
    hz = 0.5 * z;
    w = one - hz;
    return w + (one - w - hz + (z * r - x * y));
}

fn __kernel_tan(mut x: f64, mut y: f64, mut iy: i32) -> f64 {
    static xxx: [f64; 16] = [0.3333333333333341, 0.13333333333320124, 0.05396825397622605, 0.021869488294859542, 0.0088632398235993, 0.0035920791075913124, 0.0014562094543252903, 0.0005880412408202641, 0.0002464631348184699, 0.00007817944429395571, 0.00007140724913826082, -0.000018558637485527546, 0.00002590730518636337, 1.0, 0.7853981633974483, 3.061616997868383e-17];

    let mut z: f64 = 0.0;
    let mut r: f64 = 0.0;
    let mut v: f64 = 0.0;
    let mut w: f64 = 0.0;
    let mut s: f64 = 0.0;
    let mut ix: i32 = 0;
    let mut hx: i32 = 0;
    hx = ((x.to_bits() >> 32) as u32) as i32;
    ix = hx & 2147483647;
    if ix >= 1072010280 {
        if hx < 0 {
            x = -x;
            y = -y;
        }
        z = xxx[14] - x;
        w = xxx[15] - y;
        x = z + w;
        y = 0.0;
    }
    z = x * x;
    w = z * z;
    r = xxx[1] + w * (xxx[3] + w * (xxx[5] + w * (xxx[7] + w * (xxx[9] + w * xxx[11]))));
    v = z * (xxx[2] + w * (xxx[4] + w * (xxx[6] + w * (xxx[8] + w * (xxx[10] + w * xxx[12])))));
    s = z * x;
    r = y + z * (s * (r + v) + y);
    r = r + xxx[0] * s;
    w = x + r;
    if ix >= 1072010280 {
        v = iy as f64;
        return (1_i32.wrapping_sub((hx >> 30) & 2) as f64) * (v - 2.0 * (x - (w * w / (w + v) - r)));
    }
    if iy == 1 {
        return w;
    } else {
        let mut a: f64 = 0.0;
        let mut t: f64 = 0.0;
        z = w;
        {
            let mut sl_u: u64 = 0;
            sl_u = z.to_bits();
            sl_u = sl_u >> 32 << 32 | 0_u32 as u64;
            z = f64::from_bits(sl_u);
        }
        v = r - (z - x);
        a = -1.0 / w; t = a;
        {
            let mut sl_u: u64 = 0;
            sl_u = t.to_bits();
            sl_u = sl_u >> 32 << 32 | 0_u32 as u64;
            t = f64::from_bits(sl_u);
        }
        s = 1.0 + t * z;
        return t + a * (s + t * v);
    }
}

fn k_log1p(mut f: f64) -> f64 {
    const Lg2: f64 = 0.3999999999940942;
    const Lg4: f64 = 0.22222198432149784;
    const Lg6: f64 = 0.15313837699209373;
    const Lg1: f64 = 0.6666666666666735;
    const Lg3: f64 = 0.2857142874366239;
    const Lg5: f64 = 0.1818357216161805;
    const Lg7: f64 = 0.14798198605116586;

    let mut hfsq: f64 = 0.0;
    let mut s: f64 = 0.0;
    let mut z: f64 = 0.0;
    let mut R: f64 = 0.0;
    let mut w: f64 = 0.0;
    let mut t1: f64 = 0.0;
    let mut t2: f64 = 0.0;
    s = f / (2.0 + f);
    z = s * s;
    w = z * z;
    t1 = w * (Lg2 + w * (Lg4 + w * Lg6));
    t2 = z * (Lg1 + w * (Lg3 + w * (Lg5 + w * Lg7)));
    R = t2 + t1;
    hfsq = 0.5 * f * f;
    return s * (hfsq + R);
}

pub fn gm_expm1(mut x: f64) -> f64 {
    const o_threshold: f64 = 709.782712893384;
    const huge: f64 = 1e+300;
    const tiny: f64 = 1e-300;
    const one: f64 = 1.0;
    const invln2: f64 = 1.4426950408889634;
    const ln2_hi: f64 = 0.6931471803691238;
    const ln2_lo: f64 = 1.9082149292705877e-10;
    const Q1: f64 = -0.03333333333333313;
    const Q2: f64 = 0.0015873015872548146;
    const Q3: f64 = -0.0000793650757867488;
    const Q4: f64 = 0.000004008217827329362;
    const Q5: f64 = -2.0109921818362437e-7;

    let mut y: f64 = 0.0;
    let mut hi: f64 = 0.0;
    let mut lo: f64 = 0.0;
    let mut c: f64 = 0.0;
    let mut t: f64 = 0.0;
    let mut e: f64 = 0.0;
    let mut hxs: f64 = 0.0;
    let mut hfx: f64 = 0.0;
    let mut r1: f64 = 0.0;
    let mut twopk: f64 = 0.0;
    let mut k: i32 = 0;
    let mut xsb: i32 = 0;
    let mut hx: u32 = 0;
    hx = (x.to_bits() >> 32) as u32;
    xsb = (hx & 2147483648) as i32;
    hx = hx & 2147483647_u32;
    if hx >= 1078159482_u32 {
        if hx >= 1082535490_u32 {
            if hx >= 2146435072_u32 {
                let mut low: u32 = 0;
                low = x.to_bits() as u32;
                if ((hx & 1048575_u32) | low) != 0_u32 {
                    return x + x;
                } else {
                    return if xsb == 0 { x } else { -1.0 };
                }
            }
            if x > o_threshold {
                return huge * huge;
            }
        }
        if xsb != 0 {
            if x + tiny < 0.0 {
                return tiny - one;
            }
        }
    }
    if hx > 1071001154_u32 {
        if hx < 1072734898_u32 {
            if xsb == 0 {
                hi = x - ln2_hi;
                lo = ln2_lo;
                k = 1;
            } else {
                hi = x + ln2_hi;
                lo = -ln2_lo;
                k = -1;
            }
        } else {
            k = toInt(invln2 * x + (if xsb == 0 { 0.5 } else { -0.5 }));
            t = k as f64;
            hi = x - t * ln2_hi;
            lo = t * ln2_lo;
        }
        x = hi - lo;
        c = hi - x - lo;
    } else if hx < 1016070144_u32 {
        t = huge + x;
        return x - (t - (huge + x));
    } else {
        k = 0;
    }
    hfx = 0.5 * x;
    hxs = x * hfx;
    r1 = one + hxs * (Q1 + hxs * (Q2 + hxs * (Q3 + hxs * (Q4 + hxs * Q5))));
    t = 3.0 - r1 * hfx;
    e = hxs * ((r1 - t) / (6.0 - x * t));
    if k == 0 {
        return x - (x * e - hxs);
    } else {
        {
            let mut iw_u: u64 = 0;
            iw_u = ((1072693248_i32.wrapping_add(k << 20) as u32) as u64) << 32 | iw_u & 0xffffffff;
            iw_u = iw_u >> 32 << 32 | 0_u32 as u64;
            twopk = f64::from_bits(iw_u);
        }
        e = x * (e - c) - c;
        e = e - hxs;
        if k == -1 {
            return 0.5 * (x - e) - 0.5;
        }
        if k == 1 {
            if x < -0.25 {
                return -2.0 * (e - (x + 0.5));
            } else {
                return one + 2.0 * (x - e);
            }
        }
        if k <= -2 || k > 56 {
            y = one - (e - x);
            if k == 1024 {
                y = y * 2.0 * 8.98846567431158e+307;
            } else {
                y = y * twopk;
            }
            return y - one;
        }
        t = one;
        if k < 20 {
            {
                let mut sh_u: u64 = 0;
                sh_u = t.to_bits();
                sh_u = ((1072693248_i32.wrapping_sub(2097152_i32.wrapping_shr(k as u32)) as u32) as u64) << 32 | sh_u & 0xffffffff;
                t = f64::from_bits(sh_u);
            }
            y = t - (e - x);
            y = y * twopk;
        } else {
            {
                let mut sh_u: u64 = 0;
                sh_u = t.to_bits();
                sh_u = (((1023_i32.wrapping_sub(k) << 20) as u32) as u64) << 32 | sh_u & 0xffffffff;
                t = f64::from_bits(sh_u);
            }
            y = x - (e + t);
            y = y + one;
            y = y * twopk;
        }
    }
    return y;
}

fn __ldexp_exp(mut x: f64, mut expt: i32) -> f64 {
    let mut exp_x: f64 = 0.0;
    let mut scale: f64 = 0.0;
    let mut ex_expt = [0_i32; 1];
    exp_x = __frexp_exp(x, &mut ex_expt);
    expt = expt.wrapping_add(ex_expt[0]);
    {
        let mut iw_u: u64 = 0;
        iw_u = (((1023_i32.wrapping_add(expt) << 20) as u32) as u64) << 32 | iw_u & 0xffffffff;
        iw_u = iw_u >> 32 << 32 | 0_u32 as u64;
        scale = f64::from_bits(iw_u);
    }
    return exp_x * scale;
}

fn __kernel_rem_pio2f(x: &mut [f32], y: &mut [f32], mut e0: i32, mut nx: i32, mut prec: i32) -> i32 {
    static init_jk: [i32; 3] = [4, 7, 9];
    const zero: f32 = 0.0;
    static ipio2: [i32; 198] = [162, 249, 131, 110, 78, 68, 21, 41, 252, 39, 87, 209, 245, 52, 221, 192, 219, 98, 149, 153, 60, 67, 144, 65, 254, 81, 99, 171, 222, 187, 197, 97, 183, 36, 110, 58, 66, 77, 210, 224, 6, 73, 46, 234, 9, 209, 146, 28, 254, 29, 235, 28, 177, 41, 167, 62, 232, 130, 53, 245, 46, 187, 68, 132, 233, 156, 112, 38, 180, 95, 126, 65, 57, 145, 214, 57, 131, 83, 57, 244, 156, 132, 95, 139, 189, 249, 40, 59, 31, 248, 151, 255, 222, 5, 152, 15, 239, 47, 17, 139, 90, 10, 109, 31, 109, 54, 126, 207, 39, 203, 9, 183, 79, 70, 63, 102, 158, 95, 234, 45, 117, 39, 186, 199, 235, 229, 241, 123, 61, 7, 57, 247, 138, 82, 146, 234, 107, 251, 95, 177, 31, 141, 93, 8, 86, 3, 48, 70, 252, 123, 107, 171, 240, 207, 188, 32, 154, 244, 54, 29, 169, 227, 145, 97, 94, 230, 27, 8, 101, 153, 133, 95, 20, 160, 104, 64, 141, 255, 216, 128, 77, 115, 39, 49, 6, 6, 21, 86, 202, 115, 168, 201, 96, 226, 123, 192, 140, 107];
    const twon8: f32 = 0.00390625;
    const two8: f32 = 256.0;
    const one: f32 = 1.0;
    static PIo2: [f32; 11] = [1.5703125, 0.00045776367, 0.000025987625, 7.543713e-8, 6.002665e-11, 7.3896445e-13, 5.3845817e-15, 5.6378513e-18, 8.300923e-20, 3.2756352e-22, 6.3331016e-25];

    let mut jz: i32 = 0;
    let mut jx: i32 = 0;
    let mut jv: i32 = 0;
    let mut jp: i32 = 0;
    let mut jk: i32 = 0;
    let mut carry: i32 = 0;
    let mut n: i32 = 0;
    let mut iq = [0_i32; 20];
    let mut i: i32 = 0;
    let mut j: i32 = 0;
    let mut k: i32 = 0;
    let mut m: i32 = 0;
    let mut q0: i32 = 0;
    let mut ih: i32 = 0;
    let mut z: f32 = 0.0;
    let mut fw: f32 = 0.0;
    let mut f = [0.0; 20];
    let mut fq = [0.0; 20];
    let mut q = [0.0; 20];
    jk = init_jk[prec as usize];
    jp = jk;
    jx = nx.wrapping_sub(1);
    jv = e0.wrapping_sub(3).wrapping_div(8);
    if jv < 0 {
        jv = 0;
    }
    q0 = e0.wrapping_sub(8_i32.wrapping_mul(jv.wrapping_add(1)));
    j = jv.wrapping_sub(jx);
    m = jx.wrapping_add(jk);
    i = 0;
    while i <= m {
        f[i as usize] = if j < 0 { zero } else { ipio2[j as usize] as f32 };
        i = i.wrapping_add(1);
        j = j.wrapping_add(1);
    }
    i = 0;
    while i <= jk {
        j = 0;
        fw = 0.0;
        while j <= jx {
            fw = fw + x[j as usize] * f[jx.wrapping_add(i).wrapping_sub(j) as usize];
            j = j.wrapping_add(1);
        }
        q[i as usize] = fw;
        i = i.wrapping_add(1);
    }
    jz = jk;
    'recompute: loop {
        i = 0;
        j = jz;
        z = q[jz as usize];
        while j > 0 {
            fw = toInt(twon8 * z) as f32;
            iq[i as usize] = toInt(z - two8 * fw);
            z = q[j.wrapping_sub(1) as usize] + fw;
            i = i.wrapping_add(1);
            j = j.wrapping_sub(1);
        }
        z = gm_scalbnf(z, q0);
        z = z - 8.0 * (z * 0.125_f32).floor();
        n = toInt(z);
        z = z - (n as f32);
        ih = 0;
        if q0 > 0 {
            i = iq[jz.wrapping_sub(1) as usize].wrapping_shr(8_i32.wrapping_sub(q0) as u32);
            n = n.wrapping_add(i);
            iq[jz.wrapping_sub(1) as usize] = iq[jz.wrapping_sub(1) as usize].wrapping_sub(i.wrapping_shl(8_i32.wrapping_sub(q0) as u32));
            ih = iq[jz.wrapping_sub(1) as usize].wrapping_shr(7_i32.wrapping_sub(q0) as u32);
        } else if q0 == 0 {
            ih = iq[jz.wrapping_sub(1) as usize] >> 7;
        } else if z >= 0.5 {
            ih = 2;
        }
        if ih > 0 {
            n = n.wrapping_add(1);
            carry = 0;
            i = 0;
            while i < jz {
                j = iq[i as usize];
                if carry == 0 {
                    if j != 0 {
                        carry = 1;
                        iq[i as usize] = 256_i32.wrapping_sub(j);
                    }
                } else {
                    iq[i as usize] = 255_i32.wrapping_sub(j);
                }
                i = i.wrapping_add(1);
            }
            if q0 > 0 {
                match q0 {
                    1 => {
                        iq[jz.wrapping_sub(1) as usize] = iq[jz.wrapping_sub(1) as usize] & 127;
                    }
                    2 => {
                        iq[jz.wrapping_sub(1) as usize] = iq[jz.wrapping_sub(1) as usize] & 63;
                    }
                    _ => {}
                }
            }
            if ih == 2 {
                z = one - z;
                if carry != 0 {
                    z = z - gm_scalbnf(one, q0);
                }
            }
        }
        if z == zero {
            j = 0;
            i = jz.wrapping_sub(1);
            while i >= jk {
                j = j | iq[i as usize];
                i = i.wrapping_sub(1);
            }
            if j == 0 {
                k = 1;
                while iq[jk.wrapping_sub(k) as usize] == 0 {
                    k = k.wrapping_add(1);
                }
                i = jz.wrapping_add(1);
                while i <= jz.wrapping_add(k) {
                    f[jx.wrapping_add(i) as usize] = ipio2[jv.wrapping_add(i) as usize] as f32;
                    j = 0;
                    fw = 0.0;
                    while j <= jx {
                        fw = fw + x[j as usize] * f[jx.wrapping_add(i).wrapping_sub(j) as usize];
                        j = j.wrapping_add(1);
                    }
                    q[i as usize] = fw;
                    i = i.wrapping_add(1);
                }
                jz = jz.wrapping_add(k);
                continue 'recompute;
            }
        }
        if z == 0.0 {
            jz = jz.wrapping_sub(1);
            q0 = q0.wrapping_sub(8);
            while iq[jz as usize] == 0 {
                jz = jz.wrapping_sub(1);
                q0 = q0.wrapping_sub(8);
            }
        } else {
            z = gm_scalbnf(z, q0.wrapping_neg());
            if z >= two8 {
                fw = toInt(twon8 * z) as f32;
                iq[jz as usize] = toInt(z - two8 * fw);
                jz = jz.wrapping_add(1);
                q0 = q0.wrapping_add(8);
                iq[jz as usize] = toInt(fw);
            } else {
                iq[jz as usize] = toInt(z);
            }
        }
        fw = gm_scalbnf(one, q0);
        i = jz;
        while i >= 0 {
            q[i as usize] = fw * (iq[i as usize] as f32);
            fw = fw * twon8;
            i = i.wrapping_sub(1);
        }
        i = jz;
        while i >= 0 {
            fw = 0.0;
            k = 0;
            while k <= jp && k <= jz.wrapping_sub(i) {
                fw = fw + PIo2[k as usize] * q[i.wrapping_add(k) as usize];
                k = k.wrapping_add(1);
            }
            fq[jz.wrapping_sub(i) as usize] = fw;
            i = i.wrapping_sub(1);
        }
        match prec {
            0 => {
                fw = 0.0;
                i = jz;
                while i >= 0 {
                    fw = fw + fq[i as usize];
                    i = i.wrapping_sub(1);
                }
                y[0] = if ih == 0 { fw } else { -fw };
            }
            1 | 2 => {
                fw = 0.0;
                i = jz;
                while i >= 0 {
                    fw = fw + fq[i as usize];
                    i = i.wrapping_sub(1);
                }
                y[0] = if ih == 0 { fw } else { -fw };
                fw = fq[0] - fw;
                i = 1;
                while i <= jz {
                    fw = fw + fq[i as usize];
                    i = i.wrapping_add(1);
                }
                y[1] = if ih == 0 { fw } else { -fw };
            }
            3 => {
                i = jz;
                while i > 0 {
                    fw = fq[i.wrapping_sub(1) as usize] + fq[i as usize];
                    fq[i as usize] = fq[i as usize] + (fq[i.wrapping_sub(1) as usize] - fw);
                    fq[i.wrapping_sub(1) as usize] = fw;
                    i = i.wrapping_sub(1);
                }
                i = jz;
                while i > 1 {
                    fw = fq[i.wrapping_sub(1) as usize] + fq[i as usize];
                    fq[i as usize] = fq[i as usize] + (fq[i.wrapping_sub(1) as usize] - fw);
                    fq[i.wrapping_sub(1) as usize] = fw;
                    i = i.wrapping_sub(1);
                }
                fw = 0.0;
                i = jz;
                while i >= 2 {
                    fw = fw + fq[i as usize];
                    i = i.wrapping_sub(1);
                }
                if ih == 0 {
                    y[0] = fq[0];
                    y[1] = fq[1];
                    y[2] = fw;
                } else {
                    y[0] = -fq[0];
                    y[1] = -fq[1];
                    y[2] = -fw;
                }
            }
            _ => {}
        }
        return n & 7;
    }
}

pub fn gm_copysignf(mut x: f32, mut y: f32) -> f32 {
    let mut ix: u32 = 0;
    let mut iy: u32 = 0;
    ix = x.to_bits();
    iy = y.to_bits();
    x = f32::from_bits((ix & 2147483647_u32) | (iy & 2147483648));
    return x;
}

fn __frexp_expf(mut x: f32, expt: &mut [i32]) -> f32 {
    const kln2: f32 = 162.88959;
    const k: u32 = 235_u32;

    let mut exp_x: f32 = 0.0;
    let mut hx: u32 = 0;
    exp_x = gm_expf(x - kln2);
    hx = exp_x.to_bits();
    expt[0] = (hx >> 23).wrapping_sub(127_i32.wrapping_add(127) as u32).wrapping_add(k) as i32;
    exp_x = f32::from_bits((hx & 8388607_u32) | ((127_i32.wrapping_add(127) << 23) as u32));
    return exp_x;
}

fn rnint(mut x: f64) -> f64 {
    return x + 6755399441055744.0 - 6755399441055744.0;
}

fn __kernel_rem_pio2(x: &mut [f64], y: &mut [f64], mut e0: i32, mut nx: i32, mut prec: i32) -> i32 {
    static init_jk: [i32; 4] = [3, 4, 4, 6];
    const zero: f64 = 0.0;
    static ipio2: [i32; 690] = [10680707, 7228996, 1387004, 2578385, 16069853, 12639074, 9804092, 4427841, 16666979, 11263675, 12935607, 2387514, 4345298, 14681673, 3074569, 13734428, 16653803, 1880361, 10960616, 8533493, 3062596, 8710556, 7349940, 6258241, 3772886, 3769171, 3798172, 8675211, 12450088, 3874808, 9961438, 366607, 15675153, 9132554, 7151469, 3571407, 2607881, 12013382, 4155038, 6285869, 7677882, 13102053, 15825725, 473591, 9065106, 15363067, 6271263, 9264392, 5636912, 4652155, 7056368, 13614112, 10155062, 1944035, 9527646, 15080200, 6658437, 6231200, 6832269, 16767104, 5075751, 3212806, 1398474, 7579849, 6349435, 12618859, 4703257, 12806093, 14477321, 2786137, 12875403, 9837734, 14528324, 13719321, 343717, 16713477, 4161075, 15217346, 14569368, 3308987, 12795174, 15690526, 6224031, 3809077, 13300351, 1935345, 2199676, 8135786, 16412373, 7810352, 4406037, 12981429, 10295747, 12764333, 4279596, 6094860, 4619654, 2978275, 10143387, 25139, 8180404, 9938868, 13980983, 16137943, 1577123, 16545357, 2792804, 11261808, 16284771, 5746810, 15144215, 5654976, 14276155, 3703975, 13312804, 7834326, 2315354, 12132096, 1772273, 14667289, 16724383, 6954598, 6379417, 4717484, 14188414, 12018978, 9037874, 6340582, 13485295, 603756, 13909853, 14147094, 14564184, 9608158, 2630354, 15238696, 5069026, 3328710, 1499912, 13336032, 5292055, 10952179, 6021144, 3412782, 6427267, 84099, 6000373, 8368301, 15919390, 4409928, 13854480, 14212522, 4349870, 13525354, 10758154, 11835859, 15902214, 8353628, 8635043, 8928353, 7893898, 5934255, 12441455, 6530605, 13352948, 15696269, 6799654, 4573781, 3594698, 13805608, 9265602, 7850258, 1320452, 10176018, 12868036, 4507080, 9548365, 15931136, 11355092, 15026473, 1103357, 16563712, 13407262, 15650416, 16072211, 8450540, 12838835, 2685127, 9700755, 4092353, 11733294, 15942923, 10228360, 8069291, 10466606, 12751431, 3093115, 7165196, 9480050, 2090859, 9882417, 4855417, 14842177, 9035764, 9934056, 8709858, 9908633, 7073160, 3563359, 982459, 11835976, 7119975, 4354673, 3300749, 12064159, 648636, 2437517, 3765495, 1836336, 68621, 6817867, 5828140, 9480775, 190324, 2414269, 10911223, 7489646, 15668895, 10917006, 16159156, 5329873, 15862479, 3381280, 8276981, 6841266, 6242013, 220480, 8358277, 2708053, 12608567, 1103981, 3295282, 7687259, 13922638, 7230533, 12650763, 6944042, 13985300, 10290983, 5243997, 14367668, 12941034, 1571207, 8219465, 12199709, 2714006, 11324614, 5510317, 7004816, 9034120, 5272108, 12493828, 9701239, 7352563, 2620416, 11039210, 4833894, 4055140, 8641943, 9912227, 16618563, 9209357, 14565681, 10303890, 9203933, 15185687, 3923720, 2832149, 10518620, 9666650, 9572624, 14215183, 11501676, 4980699, 1019960, 7739481, 1418594, 12307297, 12159431, 12402704, 324306, 2585929, 16168683, 12264155, 11146250, 3090057, 7766884, 3357449, 1741838, 11156049, 12755741, 11464111, 1189468, 5096045, 10254893, 9918144, 8601347, 16183305, 9191467, 10039661, 504889, 1384460, 6013912, 12882677, 4959686, 10865230, 13449127, 3582438, 9736875, 6832861, 14574361, 15699062, 5409640, 3660796, 11248046, 3216863, 10595840, 14351116, 6704484, 11994605, 3171625, 12539479, 3866439, 12188010, 15974005, 14652200, 3178667, 16157798, 1428228, 402170, 1959129, 10793789, 9378647, 642358, 15286862, 10796563, 11871027, 1747696, 11035983, 10863058, 999179, 13465691, 7797027, 297851, 7477129, 5482182, 14839407, 60399, 5786267, 12049092, 12215978, 13619062, 1901265, 3010993, 12687756, 7843267, 14305414, 10509815, 16023750, 3141804, 10153181, 12344383, 7200464, 2082704, 11983658, 3810723, 10137344, 9655213, 284598, 11808041, 8290379, 10946522, 961142, 10574203, 2757142, 2996188, 16639482, 16702345, 16629385, 7108324, 16558342, 7372862, 1404549, 16746493, 474664, 3368801, 8788010, 15383885, 11528115, 7237007, 3762069, 6012721, 4773764, 1498928, 4402631, 3498277, 13529289, 12110640, 16608447, 10616996, 14969861, 10542426, 4681505, 13767266, 8674489, 4809072, 14702187, 86681, 3626320, 12047646, 12906803, 6254099, 14954589, 11087493, 12825117, 3551905, 10794760, 13939178, 2225942, 14969231, 7864103, 8389388, 2965645, 10538319, 10069280, 13869747, 679215, 4389300, 13359633, 13680253, 12704667, 12392363, 8495818, 6056456, 1529134, 5570599, 15733887, 8783841, 6556436, 9257366, 14597767, 2817498, 11937131, 3443067, 16708357, 10403769, 5204584, 11020874, 5948495, 12384301, 9984727, 9816052, 9260301, 10893856, 6248356, 11616020, 9779328, 73932, 8838513, 11984585, 16081087, 1140045, 7014145, 11317388, 13680818, 4740433, 981790, 12808853, 3868323, 3489984, 8117254, 13387232, 16394574, 13159126, 4322280, 14574716, 14181531, 3260121, 12818340, 13916279, 12968809, 1301232, 3947194, 4593734, 6255957, 16104914, 13013614, 6106796, 15549454, 4341276, 8897633, 15334697, 15980263, 13270050, 3510639, 12967944, 9295871, 14838382, 13041072, 12650643, 7626108, 11709803, 10317517, 8090174, 6951366, 11128823, 14644009, 12241333, 5308599, 897762, 2407028, 6323685, 9099380, 2888973, 792705, 9725566, 1452289, 7764639, 12516861, 15680854, 3571417, 1300972, 12171915, 16553924, 2598961, 12807921, 3589524, 5679320, 11905204, 969935, 2984210, 3430255, 9000492, 14929561, 12132566, 11165291, 10234430, 13393681, 4852733, 16512225, 7158670, 2918114, 8705257, 11121916, 13758191, 13186350, 6371631, 4464952, 13162779, 720001, 6966011, 14162991, 8696915, 9214286, 13378132, 14439722, 14075584, 9836811, 12087322, 6591849, 6314534, 15618623, 987519, 1160692, 16108540, 2997300, 15645748, 13393384, 6315741, 10194535, 15676306, 12064713, 10180705, 12343265, 13009745, 1064664, 4747741, 14490669, 10557615, 4598817, 14152537, 9992921, 12604574, 16418383, 16516694, 11434469, 3547785, 2272568, 14455655, 11200597, 3679874, 10217418, 10751313, 11613081, 972713, 4719977, 15774309, 10979455, 9915528, 3592697, 11768353, 4883067, 2215832, 14458688, 5588956, 3831009, 4385639, 14654974, 6280286, 10774395, 8039610, 10679893, 2328619, 5618241, 552537, 8792609, 8603449, 15131529, 13934309, 4258633, 15292159, 13242140, 9066949, 2882196, 12960211, 13616399, 11426523, 8832327, 6439813, 3900961, 9730348, 8872208, 8080426, 1715328, 1228611, 9447048, 8993912, 14992552, 8117221, 12729028, 15397926, 9070583, 12554765, 2859877, 11637565, 752829, 14438820, 6544679, 14541161, 1676442, 9775528, 2674280, 11857161, 2137924, 13277262, 6521456, 2325630, 3324175, 9368999, 15160852, 586017, 2792885, 5078639, 5314981, 11270581, 14081922, 6413718, 144918, 10435268, 10592899, 7204210, 8031545, 11122818, 6042219, 5973830, 15545344, 7798994, 5633276, 5069057, 8417760];
    const twon24: f64 = 5.960464477539063e-8;
    const two24: f64 = 16777216.0;
    const one: f64 = 1.0;
    static PIo2: [f64; 8] = [1.570796251296997, 7.549789415861596e-8, 5.390302529957765e-15, 3.282003415807913e-22, 1.270655753080676e-29, 1.2293330898111133e-36, 2.7337005381646456e-44, 2.1674168387780482e-51];

    let mut jz: i32 = 0;
    let mut jx: i32 = 0;
    let mut jv: i32 = 0;
    let mut jp: i32 = 0;
    let mut jk: i32 = 0;
    let mut carry: i32 = 0;
    let mut n: i32 = 0;
    let mut iq = [0_i32; 20];
    let mut i: i32 = 0;
    let mut j: i32 = 0;
    let mut k: i32 = 0;
    let mut m: i32 = 0;
    let mut q0: i32 = 0;
    let mut ih: i32 = 0;
    let mut z: f64 = 0.0;
    let mut fw: f64 = 0.0;
    let mut f = [0.0; 20];
    let mut fq = [0.0; 20];
    let mut q = [0.0; 20];
    jk = init_jk[prec as usize];
    jp = jk;
    jx = nx.wrapping_sub(1);
    jv = e0.wrapping_sub(3).wrapping_div(24);
    if jv < 0 {
        jv = 0;
    }
    q0 = e0.wrapping_sub(24_i32.wrapping_mul(jv.wrapping_add(1)));
    j = jv.wrapping_sub(jx);
    m = jx.wrapping_add(jk);
    i = 0;
    while i <= m {
        f[i as usize] = if j < 0 { zero } else { ipio2[j as usize] as f64 };
        i = i.wrapping_add(1);
        j = j.wrapping_add(1);
    }
    i = 0;
    while i <= jk {
        j = 0;
        fw = 0.0;
        while j <= jx {
            fw = fw + x[j as usize] * f[jx.wrapping_add(i).wrapping_sub(j) as usize];
            j = j.wrapping_add(1);
        }
        q[i as usize] = fw;
        i = i.wrapping_add(1);
    }
    jz = jk;
    'recompute: loop {
        i = 0;
        j = jz;
        z = q[jz as usize];
        while j > 0 {
            fw = toInt(twon24 * z) as f64;
            iq[i as usize] = toInt(z - two24 * fw);
            z = q[j.wrapping_sub(1) as usize] + fw;
            i = i.wrapping_add(1);
            j = j.wrapping_sub(1);
        }
        z = gm_scalbn(z, q0);
        z = z - 8.0 * (z * 0.125_f64).floor();
        n = toInt(z);
        z = z - (n as f64);
        ih = 0;
        if q0 > 0 {
            i = iq[jz.wrapping_sub(1) as usize].wrapping_shr(24_i32.wrapping_sub(q0) as u32);
            n = n.wrapping_add(i);
            iq[jz.wrapping_sub(1) as usize] = iq[jz.wrapping_sub(1) as usize].wrapping_sub(i.wrapping_shl(24_i32.wrapping_sub(q0) as u32));
            ih = iq[jz.wrapping_sub(1) as usize].wrapping_shr(23_i32.wrapping_sub(q0) as u32);
        } else if q0 == 0 {
            ih = iq[jz.wrapping_sub(1) as usize] >> 23;
        } else if z >= 0.5 {
            ih = 2;
        }
        if ih > 0 {
            n = n.wrapping_add(1);
            carry = 0;
            i = 0;
            while i < jz {
                j = iq[i as usize];
                if carry == 0 {
                    if j != 0 {
                        carry = 1;
                        iq[i as usize] = 16777216_i32.wrapping_sub(j);
                    }
                } else {
                    iq[i as usize] = 16777215_i32.wrapping_sub(j);
                }
                i = i.wrapping_add(1);
            }
            if q0 > 0 {
                match q0 {
                    1 => {
                        iq[jz.wrapping_sub(1) as usize] = iq[jz.wrapping_sub(1) as usize] & 8388607;
                    }
                    2 => {
                        iq[jz.wrapping_sub(1) as usize] = iq[jz.wrapping_sub(1) as usize] & 4194303;
                    }
                    _ => {}
                }
            }
            if ih == 2 {
                z = one - z;
                if carry != 0 {
                    z = z - gm_scalbn(one, q0);
                }
            }
        }
        if z == zero {
            j = 0;
            i = jz.wrapping_sub(1);
            while i >= jk {
                j = j | iq[i as usize];
                i = i.wrapping_sub(1);
            }
            if j == 0 {
                k = 1;
                while iq[jk.wrapping_sub(k) as usize] == 0 {
                    k = k.wrapping_add(1);
                }
                i = jz.wrapping_add(1);
                while i <= jz.wrapping_add(k) {
                    f[jx.wrapping_add(i) as usize] = ipio2[jv.wrapping_add(i) as usize] as f64;
                    j = 0;
                    fw = 0.0;
                    while j <= jx {
                        fw = fw + x[j as usize] * f[jx.wrapping_add(i).wrapping_sub(j) as usize];
                        j = j.wrapping_add(1);
                    }
                    q[i as usize] = fw;
                    i = i.wrapping_add(1);
                }
                jz = jz.wrapping_add(k);
                continue 'recompute;
            }
        }
        if z == 0.0 {
            jz = jz.wrapping_sub(1);
            q0 = q0.wrapping_sub(24);
            while iq[jz as usize] == 0 {
                jz = jz.wrapping_sub(1);
                q0 = q0.wrapping_sub(24);
            }
        } else {
            z = gm_scalbn(z, q0.wrapping_neg());
            if z >= two24 {
                fw = toInt(twon24 * z) as f64;
                iq[jz as usize] = toInt(z - two24 * fw);
                jz = jz.wrapping_add(1);
                q0 = q0.wrapping_add(24);
                iq[jz as usize] = toInt(fw);
            } else {
                iq[jz as usize] = toInt(z);
            }
        }
        fw = gm_scalbn(one, q0);
        i = jz;
        while i >= 0 {
            q[i as usize] = fw * (iq[i as usize] as f64);
            fw = fw * twon24;
            i = i.wrapping_sub(1);
        }
        i = jz;
        while i >= 0 {
            fw = 0.0;
            k = 0;
            while k <= jp && k <= jz.wrapping_sub(i) {
                fw = fw + PIo2[k as usize] * q[i.wrapping_add(k) as usize];
                k = k.wrapping_add(1);
            }
            fq[jz.wrapping_sub(i) as usize] = fw;
            i = i.wrapping_sub(1);
        }
        match prec {
            0 => {
                fw = 0.0;
                i = jz;
                while i >= 0 {
                    fw = fw + fq[i as usize];
                    i = i.wrapping_sub(1);
                }
                y[0] = if ih == 0 { fw } else { -fw };
            }
            1 | 2 => {
                fw = 0.0;
                i = jz;
                while i >= 0 {
                    fw = fw + fq[i as usize];
                    i = i.wrapping_sub(1);
                }
                y[0] = if ih == 0 { fw } else { -fw };
                fw = fq[0] - fw;
                i = 1;
                while i <= jz {
                    fw = fw + fq[i as usize];
                    i = i.wrapping_add(1);
                }
                y[1] = if ih == 0 { fw } else { -fw };
            }
            3 => {
                i = jz;
                while i > 0 {
                    fw = fq[i.wrapping_sub(1) as usize] + fq[i as usize];
                    fq[i as usize] = fq[i as usize] + (fq[i.wrapping_sub(1) as usize] - fw);
                    fq[i.wrapping_sub(1) as usize] = fw;
                    i = i.wrapping_sub(1);
                }
                i = jz;
                while i > 1 {
                    fw = fq[i.wrapping_sub(1) as usize] + fq[i as usize];
                    fq[i as usize] = fq[i as usize] + (fq[i.wrapping_sub(1) as usize] - fw);
                    fq[i.wrapping_sub(1) as usize] = fw;
                    i = i.wrapping_sub(1);
                }
                fw = 0.0;
                i = jz;
                while i >= 2 {
                    fw = fw + fq[i as usize];
                    i = i.wrapping_sub(1);
                }
                if ih == 0 {
                    y[0] = fq[0];
                    y[1] = fq[1];
                    y[2] = fw;
                } else {
                    y[0] = -fq[0];
                    y[1] = -fq[1];
                    y[2] = -fw;
                }
            }
            _ => {}
        }
        return n & 7;
    }
}

fn __frexp_exp(mut x: f64, expt: &mut [i32]) -> f64 {
    const kln2: f64 = 1246.9717778273416;
    const k: u32 = 1799_u32;

    let mut exp_x: f64 = 0.0;
    let mut hx: u32 = 0;
    exp_x = gm_exp(x - kln2);
    hx = (exp_x.to_bits() >> 32) as u32;
    expt[0] = (hx >> 20).wrapping_sub(1023_i32.wrapping_add(1023) as u32).wrapping_add(k) as i32;
    {
        let mut sh_u: u64 = 0;
        sh_u = exp_x.to_bits();
        sh_u = (((hx & 1048575_u32) | ((1023_i32.wrapping_add(1023) << 20) as u32)) as u64) << 32 | sh_u & 0xffffffff;
        exp_x = f64::from_bits(sh_u);
    }
    return exp_x;
}

pub fn gm_scalbn(mut x: f64, mut n: i32) -> f64 {
    const two54: f64 = 18014398509481984.0;
    const tiny: f64 = 1e-300;
    const huge: f64 = 1e+300;
    const twom54: f64 = 5.551115123125783e-17;

    let mut k: i32 = 0;
    let mut hx: i32 = 0;
    let mut lx: i32 = 0;
    let bits = x.to_bits();
    hx = ((bits >> 32) as u32) as i32;
    lx = (bits as u32) as i32;
    k = (hx & 2146435072) >> 20;
    if k == 0 {
        if (lx | (hx & 2147483647)) == 0 {
            return x;
        }
        x = x * two54;
        hx = ((x.to_bits() >> 32) as u32) as i32;
        k = ((hx & 2146435072) >> 20).wrapping_sub(54);
        if n < -50000 {
            return tiny * x;
        }
    }
    if k == 2047 {
        return x + x;
    }
    k = k.wrapping_add(n);
    if k > 2046 {
        return huge * gm_copysign(huge, x);
    }
    if k > 0 {
        {
            let mut sh_u: u64 = 0;
            sh_u = x.to_bits();
            sh_u = ((((hx as u32) & 2148532223) | ((k << 20) as u32)) as u64) << 32 | sh_u & 0xffffffff;
            x = f64::from_bits(sh_u);
        }
        return x;
    }
    if k <= -54 {
        if n > 50000 {
            return huge * gm_copysign(huge, x);
        } else {
            return tiny * gm_copysign(tiny, x);
        }
    }
    k = k.wrapping_add(54);
    {
        let mut sh_u: u64 = 0;
        sh_u = x.to_bits();
        sh_u = ((((hx as u32) & 2148532223) | ((k << 20) as u32)) as u64) << 32 | sh_u & 0xffffffff;
        x = f64::from_bits(sh_u);
    }
    return x * twom54;
}

pub fn gm_copysign(mut x: f64, mut y: f64) -> f64 {
    let mut hx: u32 = 0;
    let mut hy: u32 = 0;
    hx = (x.to_bits() >> 32) as u32;
    hy = (y.to_bits() >> 32) as u32;
    {
        let mut sh_u: u64 = 0;
        sh_u = x.to_bits();
        sh_u = (((hx & 2147483647_u32) | (hy & 2147483648)) as u64) << 32 | sh_u & 0xffffffff;
        x = f64::from_bits(sh_u);
    }
    return x;
}
