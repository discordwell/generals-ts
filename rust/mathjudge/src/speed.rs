//! How long the functions take, for one number at a time and for four at once: nanoseconds for each number.
use crate::judge::Judge;
use math::basetype::{Coord2D, REAL_TO_INT_FLOOR};
use math::four::{self, F32x4, I32x4, Vector3x4};
use math::matrix3d::{Matrix3D, makeAlignToNormalMatrix, orientationMatrix};
use math::randomvalue::{RandomStream, Seed};
use math::trig::{ACos, Cos, Sin};
use math::unitrandom::{unitRandomValue, unitRandomValue4};
use math::vector3::Vector3;
use math::wwmath::WWMath;
use std::hint::black_box;
use std::time::Instant;

/// So many units.
const COUNT: usize = 4096;

/// The best of some rounds: what else runs on the machine only makes it longer.
fn time(name: &str, mut work: impl FnMut()) {
    let mut best = f64::MAX;
    for _ in 0..200 {
        let start = Instant::now();
        for _ in 0..4 {
            work();
        }
        best = best.min(start.elapsed().as_secs_f64());
    }
    println!("{name:34} {:7.2} ns", best * 1e9 / (4 * COUNT) as f64);
}

#[inline(never)]
fn one(x: &[f32], y: &[f32], to: &mut [f32], f: impl Fn(f32, f32) -> f32) {
    for ((x, y), to) in x.iter().zip(y).zip(to) {
        *to = f(*x, *y);
    }
}
#[inline(never)]
fn four(x: &[f32], y: &[f32], to: &mut [f32], f: impl Fn(F32x4, F32x4) -> F32x4) {
    for ((x, y), to) in x.chunks_exact(4).zip(y.chunks_exact(4)).zip(to.chunks_exact_mut(4)) {
        f(F32x4::load(x), F32x4::load(y)).store(to);
    }
}

pub fn run() {
    let mut j = Judge::new(1);
    let mut row = |size: f32| -> Vec<f32> { (0..COUNT).map(|_| j.next() as i32 as f32 / 2147483648.0 * size).collect() };
    let (angle, x, y, z, up) = (row(std::f32::consts::PI), row(500.0), row(500.0), row(0.2), row(1.0));
    let mut to = vec![0.0; COUNT];
    let mut pair = |name: &str, f: fn(f32, f32) -> f32, f4: fn(F32x4, F32x4) -> F32x4, a: &[f32], b: &[f32]| {
        time(name, || one(black_box(a), b, black_box(&mut to), f));
        time(&format!("{name}, four"), || four(black_box(a), b, black_box(&mut to), f4));
    };
    pair(
        "sine and cosine",
        |a, _| Sin(a) + Cos(a),
        |a, _| {
            let (s, c) = four::sinCos(a);
            s + c
        },
        &angle,
        &angle,
    );
    pair("atan2", WWMath::Atan2, four::atan2, &y, &x);
    pair("acos", |a, _| ACos(a), |a, _| four::acos(a), &up, &up);
    pair("toAngle of Coord2D", |x, y| Coord2D::new(x, y).toAngle(), four::toAngle, &x, &y);
    pair("distance", |x, y| Coord2D::new(x, y).length(), |x, y| four::lengthSqr2D(x, y).sqrt(), &x, &y);
    pair("tan and pow (one only)", |x, y| WWMath::Tan(x) + WWMath::Powf(y.abs(), 0.7), |x, _| x, &angle, &y);
    pair("REAL_TO_INT_FLOOR (one only)", |x, _| REAL_TO_INT_FLOOR(x) as f32, |x, _| x, &x, &x);

    let mut matrices = vec![Matrix3D::default(); COUNT];
    let at = |i: usize| Vector3::new(x[i], y[i], 10.0);
    let at4 = |i: usize| Vector3x4 { X: F32x4::load(&x[i..]), Y: F32x4::load(&y[i..]), Z: F32x4::splat(10.0) };
    let normal = |i: usize| Vector3::new(z[i], 0.1, 0.97);
    let normal4 = |i: usize| Vector3x4 { X: F32x4::load(&z[i..]), Y: F32x4::splat(0.1), Z: F32x4::splat(0.97) };
    time("orientationMatrix", || matrices.iter_mut().enumerate().for_each(|(i, m)| *m = orientationMatrix(angle[i], &at(i))));
    time("orientationMatrix, four", || {
        for (i, m) in matrices.chunks_exact_mut(4).enumerate() {
            m.copy_from_slice(&four::orientationMatrix(F32x4::load(&angle[4 * i..]), &at4(4 * i)).to_array());
        }
    });
    time("makeAlignToNormalMatrix", || matrices.iter_mut().enumerate().for_each(|(i, m)| *m = makeAlignToNormalMatrix(angle[i], &at(i), &normal(i))));
    time("makeAlignToNormalMatrix, four", || {
        for (i, m) in matrices.chunks_exact_mut(4).enumerate() {
            m.copy_from_slice(&four::makeAlignToNormalMatrix(F32x4::load(&angle[4 * i..]), &at4(4 * i), &normal4(4 * i)).to_array());
        }
    });
    let turn = matrices[7];
    let mut products = matrices.clone();
    time("Matrix3D times Matrix3D", || {
        products.iter_mut().zip(black_box(&matrices)).for_each(|(to, m)| *to = turn * *m);
        black_box(&mut products);
    });
    time("Matrix3D times Vector3", || {
        products.iter_mut().zip(black_box(&matrices)).enumerate().for_each(|(i, (to, m))| to.Set_Translation(&(*m * at(i))));
        black_box(&mut products);
    });

    let mut numbers = vec![0; COUNT];
    let mut seed = Seed::seedRandom(5);
    time("the original's random number", || {
        numbers.iter_mut().for_each(|n| *n = seed.randomValue());
        black_box(&mut numbers);
    });
    time("a unit's random number", || {
        numbers.iter_mut().enumerate().for_each(|(i, n)| *n = black_box(unitRandomValue(5, i as u32, 77, 0)));
    });
    let units: Vec<i32> = (0..COUNT as i32).collect();
    time("a unit's random number, four", || {
        for (unit, n) in black_box(&units).chunks_exact(4).zip(numbers.chunks_exact_mut(4)) {
            n.copy_from_slice(&unitRandomValue4(5, I32x4::load(unit), 77, 0).to_array().map(|n| n as u32));
        }
        black_box(&mut numbers);
    });
}
