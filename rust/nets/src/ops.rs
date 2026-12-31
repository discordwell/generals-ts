//! What the nets are made of. A picture inside a net: for each point a list of numbers, point beside point, row below row.

use crate::quick::Quick;
use crate::wide::Wide;
use std::cell::Cell;

#[cfg(target_feature = "avx512f")]
mod lane {
    use std::arch::x86_64::*;
    pub type V = __m512;
    pub const W: usize = 16;
    pub const POINTS: usize = 12;
    #[inline(always)]
    pub unsafe fn load(p: *const f32) -> V {
        unsafe { _mm512_loadu_ps(p) }
    }
    #[inline(always)]
    pub unsafe fn store(p: *mut f32, v: V) {
        unsafe { _mm512_storeu_ps(p, v) }
    }
    #[inline(always)]
    pub unsafe fn all(x: f32) -> V {
        unsafe { _mm512_set1_ps(x) }
    }
    #[inline(always)]
    pub unsafe fn fma(a: V, b: V, c: V) -> V {
        unsafe { _mm512_fmadd_ps(a, b, c) }
    }
}
#[cfg(all(target_feature = "fma", not(target_feature = "avx512f")))]
mod lane {
    use std::arch::x86_64::*;
    pub type V = __m256;
    pub const W: usize = 8;
    pub const POINTS: usize = 6;
    #[inline(always)]
    pub unsafe fn load(p: *const f32) -> V {
        unsafe { _mm256_loadu_ps(p) }
    }
    #[inline(always)]
    pub unsafe fn store(p: *mut f32, v: V) {
        unsafe { _mm256_storeu_ps(p, v) }
    }
    #[inline(always)]
    pub unsafe fn all(x: f32) -> V {
        unsafe { _mm256_set1_ps(x) }
    }
    #[inline(always)]
    pub unsafe fn fma(a: V, b: V, c: V) -> V {
        unsafe { _mm256_fmadd_ps(a, b, c) }
    }
}
#[cfg(not(target_feature = "fma"))]
mod lane {
    pub type V = [f32; W];
    pub const W: usize = 4;
    pub const POINTS: usize = 6;
    #[inline(always)]
    pub unsafe fn load(p: *const f32) -> V {
        // SAFETY: the caller has W numbers there.
        unsafe { p.cast::<V>().read_unaligned() }
    }
    #[inline(always)]
    pub unsafe fn store(p: *mut f32, v: V) {
        // SAFETY: the caller has room for W numbers there.
        unsafe { p.cast::<V>().write_unaligned(v) }
    }
    #[inline(always)]
    pub unsafe fn all(x: f32) -> V {
        [x; W]
    }
    #[inline(always)]
    pub unsafe fn fma(a: V, b: V, c: V) -> V {
        std::array::from_fn(|i| if cfg!(target_arch = "aarch64") { a[i].mul_add(b[i], c[i]) } else { a[i] * b[i] + c[i] })
    }
}
use lane::*;
/// Outputs worked out at once
pub const O: usize = 2 * W;

thread_local! { static THREADS: Cell<usize> = const { Cell::new(1) }; }
/// How many threads one net may use that is run by the thread that asks
pub fn set_threads(n: usize) {
    THREADS.with(|t| t.set(n))
}

/// `act(first row, rows)` for parts of a picture whose rows are `pitch` numbers long.
pub fn rows(all: &mut [f32], pitch: usize, act: impl Fn(usize, &mut [f32]) + Sync) {
    let height = all.len() / pitch;
    let threads = THREADS.with(|t| t.get()).min(height).max(1);
    if threads == 1 {
        return act(0, all);
    }
    let each = height.div_ceil(threads);
    std::thread::scope(|scope| {
        for (i, part) in all.chunks_mut(each * pitch).enumerate() {
            let act = &act;
            scope.spawn(move || act(i * each, part));
        }
    });
}

#[derive(Clone, Default)]
pub struct T {
    pub w: usize,
    pub h: usize,
    pub d: usize,
    pub v: Vec<f32>,
}
impl T {
    pub fn new(w: usize, h: usize, d: usize) -> T {
        T { w, h, d, v: vec![0.0; w * h * d] }
    }
    pub fn at(&self, x: usize, y: usize) -> &[f32] {
        &self.v[(y * self.w + x) * self.d..][..self.d]
    }
    pub fn at_mut(&mut self, x: usize, y: usize) -> &mut [f32] {
        let d = self.d;
        &mut self.v[(y * self.w + x) * d..][..d]
    }
    pub fn with(mut self, other: &T) -> T {
        let pitch = self.w * self.d;
        rows(&mut self.v, pitch, |y, part| {
            let n = part.len();
            part.iter_mut().zip(&other.v[y * pitch..][..n]).for_each(|(a, b)| *a += b)
        });
        self
    }
    /// Each number by itself, 16 at once
    pub fn each(&mut self, act: impl Fn(&mut [f32; 16]) + Sync) {
        let pitch = self.w * self.d;
        rows(&mut self.v, pitch, |_, part| {
            let (whole, rest) = part.as_chunks_mut::<16>();
            whole.iter_mut().for_each(&act);
            let mut last = [0.0; 16];
            last[..rest.len()].copy_from_slice(rest);
            act(&mut last);
            rest.copy_from_slice(&last[..rest.len()]);
        });
    }
}

/// e^x
#[inline(always)]
pub fn exp(x: f32) -> f32 {
    let x = x.clamp(-87.0, 88.0);
    let n = (x * std::f32::consts::LOG2_E + 12582912.0) - 12582912.0;
    let r = n.mul_add(-0.693_145_75, x);
    let r = n.mul_add(-1.428_606_8e-6, r);
    let p = r.mul_add(1.388_888_9e-3, 8.333_333e-3);
    let p = r.mul_add(p, 4.166_666_8e-2);
    let p = r.mul_add(p, 1.666_666_7e-1);
    let p = r.mul_add(p, 0.5);
    let p = r.mul_add(p, 1.0);
    let p = r.mul_add(p, 1.0);
    f32::from_bits((p.to_bits() as i32).wrapping_add(((n + 12582912.0).to_bits() as i32).wrapping_sub(0x4B40_0000) << 23) as u32)
}
#[inline(always)]
pub fn sigmoid(x: f32) -> f32 {
    1.0 / (1.0 + exp(-x))
}
#[inline(always)]
pub fn mish(x: f32) -> f32 {
    let e = exp(x.min(40.0));
    let q = e * (e + 2.0);
    x * q / (q + 2.0)
}
/// x times the part of a normal distribution that lies below x
#[inline(always)]
pub fn gelu(x: f32) -> f32 {
    let z = x.abs() * std::f32::consts::FRAC_1_SQRT_2;
    let t = 1.0 / z.mul_add(0.327_591_1, 1.0);
    let p = t.mul_add(1.061_405_4, -1.453_152);
    let p = t.mul_add(p, 1.421_413_7);
    let p = t.mul_add(p, -0.284_496_74);
    let p = t.mul_add(p, 0.254_829_6);
    let tail = 0.5 * p * t * exp(-z * z);
    if x > 0.0 { x - x * tail } else { x * tail }
}

/// Each output out of all inputs of `side` by `side` points.
pub struct Dense {
    /// Outputs worked out at once: O, or W where there are no more
    block: usize,
    pub side: usize,
    pub inputs: usize,
    pub outputs: usize,
    weights: Vec<f32>,
    more: Vec<f32>,
    /// Where it is worth it: then it has the weights.
    quick: Option<Quick>,
    wide: Option<Box<Wide>>,
}

impl Dense {
    /// PyTorch's order: outputs, inputs, rows, columns
    pub fn new(weights: &[f32], more: Option<&[f32]>, inputs: usize, outputs: usize, side: usize) -> Dense {
        if side == 3 && inputs >= 8 && outputs > W {
            let quick = Some(Quick::new(weights, more, inputs, outputs));
            return Dense { block: O, side, inputs, outputs, weights: Vec::new(), more: Vec::new(), quick, wide: None };
        }
        if Wide::fits(inputs, outputs, side) {
            let wide = Some(Box::new(Wide::new(weights, more, inputs, outputs, side)));
            return Dense { block: O, side, inputs, outputs, weights: Vec::new(), more: Vec::new(), quick: None, wide };
        }
        Dense::plain(weights, more, inputs, outputs, side)
    }
    pub fn plain(weights: &[f32], more: Option<&[f32]>, inputs: usize, outputs: usize, side: usize) -> Dense {
        assert_eq!(weights.len(), inputs * outputs * side * side);
        let block = if outputs <= W { W } else { O };
        let blocks = outputs.div_ceil(block);
        let mut packed = vec![0.0; blocks * side * side * inputs * block];
        for o in 0..outputs {
            for i in 0..inputs {
                for k in 0..side * side {
                    packed[((o / block * side * side + k) * inputs + i) * block + o % block] = weights[(o * inputs + i) * side * side + k];
                }
            }
        }
        let mut bias = vec![0.0; blocks * block];
        if let Some(more) = more {
            bias[..outputs].copy_from_slice(more);
        }
        Dense { block, side, inputs, outputs, weights: packed, more: bias, quick: None, wide: None }
    }

    /// From the first `inputs` of the numbers of each point
    pub fn run(&self, from: &T) -> T {
        let mut to = T::new(from.w, from.h, self.outputs);
        self.run_into(from, &mut to, 0);
        to
    }

    /// Writes its outputs behind the first `at` numbers of each point.
    pub fn run_into(&self, from: &T, to: &mut T, at: usize) {
        self.run_from(from, 0, to, at)
    }
    /// From the numbers behind the first `skip` of each point
    pub fn run_from(&self, from: &T, skip: usize, to: &mut T, at: usize) {
        if let Some(quick) = &self.quick {
            return quick.run(from, skip, to, at);
        }
        if let Some(wide) = &self.wide {
            return wide.run(from, skip, to, at);
        }
        let (w, h, i, r) = (from.w, from.h, self.inputs, self.side / 2);
        let padded;
        let (source, step) = if r == 0 {
            (&from.v[skip..], from.d)
        } else {
            let pitch = (w + 2 * r) * i;
            let mut all = vec![0.0; pitch * (h + 2 * r)];
            rows(&mut all[r * pitch..(h + r) * pitch], pitch, |first, part| {
                for (y, row) in part.chunks_exact_mut(pitch).enumerate() {
                    for x in 0..w {
                        row[(x + r) * i..][..i].copy_from_slice(&from.v[((first + y) * w + x) * from.d + skip..][..i]);
                    }
                }
            });
            padded = all;
            (&padded[..], i)
        };
        let pitch = if r == 0 { w * step } else { (w + 2 * r) * step };
        let (depth, out_pitch) = (to.d, to.w * to.d);
        rows(&mut to.v, out_pitch, |first, part| {
            let last = part.len() / out_pitch;
            // Weights of one block stay in the cache for some rows.
            for (b, more) in self.more.chunks_exact(self.block).enumerate() {
                let size = self.side * self.side * i * self.block;
                let weights = &self.weights[b * size..][..size];
                let count = self.block.min(self.outputs - b * self.block);
                let points = if self.block == W { 2 * POINTS } else { POINTS };
                for y in 0..last {
                    let source = &source[(first + y) * pitch..];
                    let row = &mut part[y * out_pitch..][..out_pitch];
                    let mut x = 0;
                    while x < w {
                        let n = points.min(w - x);
                        // SAFETY: `source` holds `side` rows of w + 2r points from here on, `row` w points.
                        unsafe {
                            let (from, to) = (source.as_ptr().add(x * step), row.as_mut_ptr().add(x * depth + at + b * self.block));
                            kernels(self.block, n, weights.as_ptr(), self.side, self.side * i, from, pitch, step, more.as_ptr(), to, depth, count);
                        }
                        x += n;
                    }
                }
            }
        });
    }
}

#[inline(always)]
unsafe fn kernels(
    block: usize,
    n: usize,
    w: *const f32,
    side: usize,
    count: usize,
    from: *const f32,
    pitch: usize,
    step: usize,
    more: *const f32,
    to: *mut f32,
    depth: usize,
    outs: usize,
) {
    // SAFETY: the caller has n points at `from` and at `to`, and hands on what it was given.
    unsafe {
        if block == W && n == 2 * POINTS {
            return kernel::<{ 2 * POINTS }, 1>(w, side, count, from, pitch, step, more, to, depth, outs);
        }
        if block == O && n == POINTS {
            return kernel::<POINTS, 2>(w, side, count, from, pitch, step, more, to, depth, outs);
        }
        let mut at = 0;
        while at < n {
            let (from, to) = (from.add(at * step), to.add(at * depth));
            let many = if n - at >= 4 { 4 } else { 1 };
            match (many, block == W) {
                (4, true) => kernel::<4, 1>(w, side, count, from, pitch, step, more, to, depth, outs),
                (4, false) => kernel::<4, 2>(w, side, count, from, pitch, step, more, to, depth, outs),
                (_, true) => kernel::<1, 1>(w, side, count, from, pitch, step, more, to, depth, outs),
                (_, false) => kernel::<1, 2>(w, side, count, from, pitch, step, more, to, depth, outs),
            }
            at += many;
        }
    }
}

#[inline(never)]
unsafe fn kernel<const N: usize, const L: usize>(
    mut w: *const f32,
    side: usize,
    count: usize,
    from: *const f32,
    pitch: usize,
    step: usize,
    more: *const f32,
    to: *mut f32,
    depth: usize,
    outs: usize,
) {
    // SAFETY: the caller has `side` rows of N points at `from`, `count` numbers each, as many rows of L * W weights at `w`, and N points at `to`.
    unsafe {
        let mut sums: [[V; L]; N] = [std::array::from_fn(|l| load(more.add(l * W))); N];
        for r in 0..side {
            let from = from.add(r * pitch);
            for j in 0..count {
                let weights: [V; L] = std::array::from_fn(|l| load(w.add(l * W)));
                w = w.add(L * W);
                for (n, sum) in sums.iter_mut().enumerate() {
                    let x = all(*from.add(n * step + j));
                    for (sum, &weight) in sum.iter_mut().zip(&weights) {
                        *sum = fma(x, weight, *sum);
                    }
                }
            }
        }
        for (n, sum) in sums.iter().enumerate() {
            let to = to.add(n * depth);
            if outs == L * W {
                (0..L).for_each(|l| store(to.add(l * W), sum[l]));
            } else {
                let mut last = [0.0f32; O];
                (0..L).for_each(|l| store(last.as_mut_ptr().add(l * W), sum[l]));
                std::ptr::copy_nonoverlapping(last.as_ptr(), to, outs);
            }
        }
    }
}

/// `to[p][o] = sum of from[p][j] * weights[j][o]` for O outputs that lie together; `to` rows are `depth` apart.
pub fn product(points: usize, from: &[f32], step: usize, weights: &[f32], count: usize, to: &mut [f32], depth: usize) {
    static ZERO: [f32; O] = [0.0; O];
    assert!(from.len() >= (points - 1) * step + count && weights.len() >= count * O && to.len() >= (points - 1) * depth + O);
    let mut p = 0;
    while p < points {
        let n = POINTS.min(points - p);
        // SAFETY: checked above
        unsafe { kernels(O, n, weights.as_ptr(), 1, count, from.as_ptr().add(p * step), 0, step, ZERO.as_ptr(), to.as_mut_ptr().add(p * depth), depth, O) };
        p += n;
    }
}

/// Each number of a point only out of the same number of the 3 by 3 points around it
pub struct Each3 {
    weights: Vec<f32>,
    more: Vec<f32>,
}
impl Each3 {
    pub fn new(weights: &[f32], more: &[f32]) -> Each3 {
        let d = more.len();
        Each3 { weights: (0..9).flat_map(|k| (0..d).map(move |c| weights[c * 9 + k])).collect(), more: more.to_vec() }
    }
    /// Of the numbers `at..at + d` of each point
    pub fn run(&self, from: &T, at: usize) -> T {
        let d = self.more.len();
        let mut to = T::new(from.w, from.h, d);
        rows(&mut to.v, from.w * d, |first, part| {
            for (y, row) in part.chunks_exact_mut(from.w * d).enumerate() {
                for (x, to) in row.chunks_exact_mut(d).enumerate() {
                    to.copy_from_slice(&self.more);
                    for k in 0..9 {
                        let (px, py) = (x + k % 3, first + y + k / 3);
                        if px == 0 || py == 0 || px > from.w || py > from.h {
                            continue;
                        }
                        let point = &from.v[((py - 1) * from.w + px - 1) * from.d + at..][..d];
                        for ((to, w), p) in to.iter_mut().zip(&self.weights[k * d..][..d]).zip(point) {
                            *to = w.mul_add(*p, *to);
                        }
                    }
                }
            }
        });
        to
    }
}

/// Four times as many points, each with a quarter of the numbers
pub fn shuffle(from: &T, by: usize) -> T {
    let d = from.d / (by * by);
    let mut to = T::new(from.w * by, from.h * by, d);
    let pitch = to.w * d;
    rows(&mut to.v, pitch, |first, part| {
        for (y, row) in part.chunks_exact_mut(pitch).enumerate() {
            let y = first + y;
            for (x, to) in row.chunks_exact_mut(d).enumerate() {
                let point = &from.v[((y / by) * from.w + x / by) * from.d..][..from.d];
                let inside = (y % by) * by + x % by;
                for (c, to) in to.iter_mut().enumerate() {
                    *to = point[c * by * by + inside];
                }
            }
        }
    });
    to
}
/// Each point four times
pub fn doubled(from: &T) -> T {
    let mut to = T::new(from.w * 2, from.h * 2, from.d);
    let pitch = to.w * to.d;
    rows(&mut to.v, pitch, |first, part| {
        for (y, row) in part.chunks_exact_mut(pitch).enumerate() {
            for (x, to) in row.chunks_exact_mut(from.d).enumerate() {
                to.copy_from_slice(&from.v[((first + y) / 2 * from.w + x / 2) * from.d..][..from.d]);
            }
        }
    });
    to
}
