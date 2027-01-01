//! The functions for four numbers against those for one. The checksum of a block is the number of lanes that differ: 0.
use crate::judge::Judge;
use math::basetype::{self, Coord2D, Coord3D, RTS};
use math::four::{self, F32x4, I32x4, Vector3x4};
use math::matrix3d::{Matrix3D, makeAlignToNormalMatrix, orientationMatrix};
use math::randomvalue::RandomStream;
use math::real::{realBits, toInt};
use math::trig::{ACos, Cos, Sin, normalizeAngle};
use math::unitrandom::{UnitRandom, mix, mix4, unitRandomReal4, unitRandomValue, unitRandomValue4};
use math::vector3::Vector3;
use math::wwmath::WWMath;

type Test = fn(u32, &mut Judge);

/** Those of one number go over all floats there are, in 4096 parts of 2^20. */
pub const TESTS: &[(&str, Test)] = &[
    ("same:sin", |part, j| every(part, j, |x| four::sinCos(x).0, Sin)),
    ("same:cos", |part, j| every(part, j, |x| four::sinCos(x).1, Cos)),
    ("same:acos", |part, j| every(part, j, four::acos, ACos)),
    ("same:toInt", |part, j| every(part, j, |x| F32x4::from_bits(x.to_int()), |x| f32::from_bits(toInt(x) as u32))),
    ("same:round", |part, j| whole(part, j, basetype::fast_float2long_round, round_as_written)),
    ("same:floor", |part, j| whole(part, j, basetype::REAL_TO_INT_FLOOR, |x| round_as_written(floor_as_written(x)))),
    ("same:ceil", |part, j| whole(part, j, basetype::REAL_TO_INT_CEIL, |x| round_as_written(ceil_as_written(x)))),
    ("same:generals:floor", |part, j| whole(part, j, basetype::REAL_TO_INT_FLOOR, |x| round_as_written(floor_as_written(x)))),
    ("same:generals:ceil", |part, j| whole(part, j, basetype::REAL_TO_INT_CEIL, |x| round_as_written(ceil_as_written(x)))),
    ("same:sqrt", |part, j| every(part, j, F32x4::sqrt, f32::sqrt)),
    ("same:atan2_1", |part, j| every(part, j, |y| four::atan2(y, F32x4::splat(1.0)), |y| WWMath::Atan2(y, 1.0))),
    ("same:atan2_left", |part, j| every(part, j, |y| four::atan2(y, F32x4::splat(-3.7)), |y| WWMath::Atan2(y, -3.7))),
    ("same:atan2", |_, j| pairs(j, four::atan2, WWMath::Atan2)),
    ("same:toAngle", |_, j| pairs(j, four::toAngle, |x, y| Coord2D::new(x, y).toAngle())),
    ("same:length", |_, j| pairs(j, |x, y| four::lengthSqr2D(x, y).sqrt(), |x, y| Coord2D::new(x, y).length())),
    ("same:generals:toAngle", |_, j| pairs(j, four::toAngle, |x, y| Coord2D::new(x, y).toAngle())),
    ("same:normalizeAngle", |_, j| {
        for _ in 0..65536 {
            // Up to 128, and what is no angle any more: there the original would never come to an end.
            let x: [f32; 4] = std::array::from_fn(|_| j.next() as i32 as f32 / 16777216.0);
            let x = match j.next() & 15 {
                0 => [f32::NAN, x[1] / 128.0, x[2] / 1048576.0, 0.0],
                1 => [f32::INFINITY, -f32::INFINITY, x[2] * 1e30, if x[3] < 0.0 { -65536.0 } else { 65536.0 }],
                _ => x,
            };
            j.compare(four::normalizeAngle(F32x4::from_array(x)).to_array(), x.map(normalizeAngle));
        }
    }),
    ("same:vectors", vectors),
    ("same:matrices", matrices),
    ("same:random", random),
];

impl Judge {
    fn compare(&mut self, four: [f32; 4], one: [f32; 4]) {
        for lane in 0..4 {
            self.hash += (realBits(four[lane]) != realBits(one[lane])) as u32;
        }
    }
    /** As f() of tools/original/wwmath.cpp, and more often zeros, ones and numbers of equal size. */
    fn some(&mut self) -> f32 {
        let (kind, bits) = (self.next() % 10, self.next());
        let i = bits as i32 as f32;
        match kind {
            0..3 => f32::from_bits(bits),
            3 => f32::from_bits(bits & 0x80000000),
            4 => ((bits % 9) as i32 - 4) as f32 * 0.5,
            5 => f32::from_bits(bits & 0x807fffff | 0x3f800000),
            6 => f32::from_bits(bits & 0x83ffffff | 0x3e000000),
            7 => i / 268435456.0,
            _ => i / 524288.0,
        }
    }
    fn four(&mut self) -> [f32; 4] {
        std::array::from_fn(|_| self.some())
    }
}

#[inline(never)]
fn every(part: u32, j: &mut Judge, four: impl Fn(F32x4) -> F32x4, one: impl Fn(f32) -> f32) {
    for bits in (part << 20..=(part << 20 | 0xfffff)).step_by(4) {
        let x: [f32; 4] = std::array::from_fn(|lane| f32::from_bits(bits + lane as u32));
        j.compare(four(F32x4::from_array(x)).to_array(), x.map(&one));
    }
}

/** From float to int in fewer steps, against the steps of the C++. */
fn whole(part: u32, j: &mut Judge, short: fn(f32) -> i32, written: impl Fn(f32) -> i32) {
    for bits in part << 20..=(part << 20 | 0xfffff) {
        let x = f32::from_bits(bits);
        j.hash += (short(x) != written(x)) as u32;
    }
}
fn round_as_written(f: f32) -> i32 {
    let f = f as f64;
    toInt(if f < 0.0 { -(0.5 - f).floor() } else { (f + 0.5).floor() })
}
fn floor_as_written(x: f32) -> f32 {
    if RTS::GENERALS() { x.floor() } else { basetype::fast_float_floor(x) }
}
fn ceil_as_written(x: f32) -> f32 {
    if RTS::GENERALS() { x.ceil() } else { basetype::fast_float_ceil(x) }
}

#[inline(never)]
fn pairs(j: &mut Judge, four: impl Fn(F32x4, F32x4) -> F32x4, one: impl Fn(f32, f32) -> f32) {
    for _ in 0..65536 {
        let (a, b) = (j.four(), j.four());
        j.compare(four(F32x4::from_array(a), F32x4::from_array(b)).to_array(), std::array::from_fn(|lane| one(a[lane], b[lane])));
    }
}

fn together(of: [Vector3; 4]) -> Vector3x4 {
    Vector3x4 { X: F32x4::from_array(of.map(|v| v.X)), Y: F32x4::from_array(of.map(|v| v.Y)), Z: F32x4::from_array(of.map(|v| v.Z)) }
}
fn three(j: &mut Judge) -> [Vector3; 4] {
    std::array::from_fn(|_| Vector3::new(j.some(), j.some(), j.some()))
}

fn vectors(_: u32, j: &mut Judge) {
    for _ in 0..16384 {
        let (a, b) = (three(j), three(j));
        let (a4, b4) = (together(a), together(b));
        let pair = |one: fn(&Vector3, &Vector3) -> f32| std::array::from_fn(|lane| one(&a[lane], &b[lane]));
        j.compare(Vector3x4::Dot_Product(&a4, &b4).to_array(), pair(Vector3::Dot_Product));
        j.compare((a4 - b4).length().to_array(), pair(Vector3::Distance));
        let cross = Vector3x4::Cross_Product(&a4, &b4);
        j.compare(cross.X.to_array(), pair(Vector3::Cross_Product_X));
        j.compare(cross.Y.to_array(), pair(Vector3::Cross_Product_Y));
        j.compare(cross.Z.to_array(), pair(Vector3::Cross_Product_Z));
        let unit = a4.normalize();
        let one = a.map(|v| {
            let mut c = Coord3D::from(v);
            c.normalize();
            c
        });
        j.compare(unit.X.to_array(), one.map(|c| c.x));
        j.compare(unit.Y.to_array(), one.map(|c| c.y));
        j.compare(unit.Z.to_array(), one.map(|c| c.z));
    }
}

fn matrices(_: u32, j: &mut Judge) {
    let same = |j: &mut Judge, four: [Matrix3D; 4], one: [Matrix3D; 4]| {
        for i in 0..3 {
            for k in 0..4 {
                j.compare(four.map(|m| m[i][k]), one.map(|m| m[i][k]));
            }
        }
    };
    for _ in 0..16384 {
        let (angle, pos, mut normal) = (j.four(), three(j), three(j));
        if j.next() & 1 != 0 {
            normal.iter_mut().for_each(Vector3::Normalize);
        }
        let angle4 = F32x4::from_array(angle);
        same(j, four::orientationMatrix(angle4, &together(pos)).to_array(), std::array::from_fn(|lane| orientationMatrix(angle[lane], &pos[lane])));
        same(
            j,
            four::makeAlignToNormalMatrix(angle4, &together(pos), &together(normal)).to_array(),
            std::array::from_fn(|lane| makeAlignToNormalMatrix(angle[lane], &pos[lane], &normal[lane])),
        );
    }
}

fn random(_: u32, j: &mut Judge) {
    for _ in 0..16384 {
        let (seed, frame, batch) = (j.next(), j.next(), j.next() as u16);
        let unit: [i32; 4] = std::array::from_fn(|_| j.next() as i32);
        let (lo, hi) = (j.four(), j.four());
        let count = (batch as u32) << 16;
        let four = unitRandomValue4(seed, I32x4::from_array(unit), frame, count).to_array();
        j.hash += (four.map(|v| v as u32) != unit.map(|unit| unitRandomValue(seed, unit as u32, frame, count))) as u32;
        j.hash += (mix4(I32x4::from_array(unit)).to_array() != unit.map(|unit| mix(unit as u32) as i32)) as u32;
        let four = unitRandomReal4(seed, I32x4::from_array(unit), frame, count, F32x4::from_array(lo), F32x4::from_array(hi));
        j.compare(four.to_array(), std::array::from_fn(|lane| UnitRandom::new(seed, unit[lane] as u32, frame, batch).real(lo[lane], hi[lane])));
    }
}
