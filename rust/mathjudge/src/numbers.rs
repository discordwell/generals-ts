//! The functions of GameMath over many numbers: tools/original/numbers.c.
use crate::judge::Judge;
use math::gamemath::*;

/** Half of the numbers have any bits at all, the others lie where the game works: up to 8, or up to 4096. */
fn number(j: &mut Judge) -> f32 {
    let kind = j.next() & 3;
    let bits = j.next();
    if kind < 2 { f32::from_bits(bits) } else { bits as i32 as f32 / if kind == 2 { 268435456.0 } else { 524288.0 } }
}
fn wide(j: &mut Judge) -> f64 {
    let kind = j.next() & 3;
    let low = j.next();
    let high = j.next();
    if kind < 2 {
        return f64::from_bits((high as u64) << 32 | low as u64);
    }
    (high as i32 as f64 + low as f64 / 4294967296.0) / if kind == 2 { 268435456.0 } else { 524288.0 }
}

pub enum Function {
    F1(fn(f32) -> f32),
    F2(fn(f32, f32) -> f32),
    D1(fn(f64) -> f64),
}
use Function::*;

pub const FUNCTIONS: &[(&str, Function)] = &[
    ("sinf", F1(gm_sinf)),
    ("cosf", F1(gm_cosf)),
    ("tanf", F1(gm_tanf)),
    ("asinf", F1(gm_asinf)),
    ("acosf", F1(gm_acosf)),
    ("atanf", F1(gm_atanf)),
    ("expf", F1(gm_expf)),
    ("logf", F1(gm_logf)),
    ("log10f", F1(gm_log10f)),
    ("sinhf", F1(gm_sinhf)),
    ("coshf", F1(gm_coshf)),
    ("tanhf", F1(gm_tanhf)),
    ("sqrtf", F1(|x| x.sqrt())),
    ("floorf", F1(|x| x.floor())),
    ("ceilf", F1(|x| x.ceil())),
    ("atan2f", F2(gm_atan2f)),
    ("powf", F2(gm_powf)),
    ("sin", D1(gm_sin)),
    ("cos", D1(gm_cos)),
    ("tan", D1(gm_tan)),
    ("asin", D1(gm_asin)),
    ("acos", D1(gm_acos)),
    ("exp", D1(gm_exp)),
    ("log", D1(gm_log)),
    ("log10", D1(gm_log10)),
    ("sinh", D1(gm_sinh)),
    ("cosh", D1(gm_cosh)),
    ("tanh", D1(gm_tanh)),
    ("sqrt", D1(|x| x.sqrt())),
    ("floor", D1(|x| x.floor())),
    ("ceil", D1(|x| x.ceil())),
];

/** One block: 65536 numbers. */
pub fn block(function: &Function, j: &mut Judge) {
    for _ in 0..65536 {
        match function {
            F1(f) => {
                let x = number(j);
                j.put(f(x));
            }
            F2(f) => {
                let (a, b) = (number(j), number(j));
                j.put(f(a, b));
            }
            D1(f) => {
                let x = wide(j);
                j.double(f(x));
            }
        }
    }
}

/** Every float there is, in 4096 parts of 2^20. None for a function of two numbers or of doubles. */
pub fn every(function: &Function, part: u32, j: &mut Judge) {
    if let F1(f) = function {
        for bits in part << 20..=(part << 20 | 0xfffff) {
            j.put(f(f32::from_bits(bits)));
        }
    }
}
