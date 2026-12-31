//! From a picture of a game to one four times as wide and high: what the nets get to see, and what is made of their answers.

use crate::kinds::Net;
use crate::ops::T;

/// Red, green, blue and how much hides what is behind, from the upper left corner on
pub struct Small<'a> {
    pub width: usize,
    pub height: usize,
    pub points: &'a [[u8; 4]],
    /// Whether it goes on with its other side beyond its edges: across, down
    pub goes: [bool; 2],
    /// It was packed in blocks (DXT). What is narrower than their noise is not held to it.
    pub is_packed: bool,
    /// It was sharpened until a point had nothing of the one beside it, as the ground of these games is. Nets take that for lines and draw worms: they see it softer, and what they drew gets its contrast back.
    pub is_sharpened: bool,
    /// Its cover says where the player's colour goes, and hides nothing.
    pub is_mask: bool,
}

/// Below this nobody sees the colour.
const UNSEEN: u8 = 16;
/// What the nets see around the picture. With it the sides of 64, 128 and 256 points are as DAT wants them, a number of times 32.
pub(crate) const RIM: usize = 16;

/// Four times as wide and high: the mean of what several nets make of it, by their shares, held to the colours of the small one. Where nets see the same line, it stays sharp; what only one invents goes under.
/// The cover goes through a net of its own, as a grey picture, so that slanting edges come out straight.
pub fn larger(small: &Small, shares: &[(&Net, f32)], for_cover: &Net) -> Vec<[u8; 4]> {
    let Small { width: w, height: h, goes, .. } = *small;
    let part =
        |depth: usize, from: usize| T { w, h, d: depth, v: small.points.iter().flat_map(|p| (from..from + depth).map(|c| p[c] as f32 / 255.0)).collect() };
    let mut colours = part(3, 0);
    if !small.is_mask {
        fill_edges(&mut colours, small);
    }
    let cover = part(1, 3);
    let softer = small.is_sharpened.then(|| blur(&colours, 0.6, goes));
    let mut mixed = T::new(4 * w, 4 * h, 3);
    for (net, share) in shares {
        mixed.v.iter_mut().zip(&run(net, softer.as_ref().unwrap_or(&colours), goes).v).for_each(|(to, from)| *to += share * from);
    }
    let mut large = held(mixed, &colours, if small.is_packed || small.is_sharpened { 1.2 } else { 0.7 }, goes);
    if small.is_sharpened {
        strengthen(&mut large, &colours, goes);
    }
    let is_solid = small.points.iter().all(|p| p[3] == 255);
    let cover = if is_solid { vec![1.0; 16 * w * h] } else { larger_cover(for_cover, &cover, goes) };
    let byte = |number: f32| (number * 255.0 + 0.5) as u8;
    large.v.as_chunks::<3>().0.iter().zip(&cover).map(|(p, &a)| [byte(p[0]), byte(p[1]), byte(p[2]), byte(a)]).collect()
}

fn run(net: &Net, small: &T, goes: [bool; 2]) -> T {
    let large = net.run(&rimmed(small, goes));
    assert_eq!(large.w, 4 * (small.w + 2 * RIM), "only nets for four times");
    cut(&large, 4 * RIM)
}

/// Whether a picture was sharpened as `Small::is_sharpened` says: how much a point has of the one beside it and below it, once what is wide is taken away. A photograph has 0.6 to 0.9.
pub fn looks_sharpened(width: usize, points: &[[u8; 4]]) -> bool {
    let whole = T { w: width, h: points.len() / width, d: 3, v: points.iter().flat_map(|p| [0, 1, 2].map(|c| p[c] as f32)).collect() };
    let mut fine = blur(&whole, 3.0, [true; 2]);
    fine.v.iter_mut().zip(&whole.v).for_each(|(wide, x)| *wide = x - *wide);
    let alike = |by: usize| fine.v.iter().zip(&fine.v[by..]).map(|(a, b)| a * b).sum::<f32>();
    alike(3) + alike(3 * width) < 0.6 * alike(0)
}

/// The colours at the edges of holes grown a little into them, so that no edge is seen where only the cover ends. Deeper inside they stay: some models draw the picture without its cover.
fn fill_edges(colours: &mut T, small: &Small) {
    let (w, h) = (small.width, small.height);
    let mut known: Vec<bool> = small.points.iter().map(|p| p[3] >= UNSEEN).collect();
    if known.iter().all(|&known| !known) {
        return;
    }
    let step = |at: usize, by: i32, size: usize, goes: bool| {
        let to = at as i32 + by;
        if goes { Some(to.rem_euclid(size as i32) as usize) } else { (0..size as i32).contains(&to).then_some(to as usize) }
    };
    for _ in 0..4 {
        let mut new = Vec::new();
        for i in (0..w * h).filter(|&i| !known[i]) {
            let (mut sum, mut count) = ([0.0; 3], 0.0);
            for (dx, dy, by) in [(-1, -1, 0.7), (0, -1, 1.0), (1, -1, 0.7), (-1, 0, 1.0), (1, 0, 1.0), (-1, 1, 0.7), (0, 1, 1.0), (1, 1, 0.7)] {
                let Some((x, y)) = step(i % w, dx, w, small.goes[0]).zip(step(i / w, dy, h, small.goes[1])) else { continue };
                if known[y * w + x] {
                    sum.iter_mut().zip(colours.at(x, y)).for_each(|(sum, part)| *sum += by * part);
                    count += by;
                }
            }
            if count > 0.0 {
                new.push((i, sum.map(|part| part / count)));
            }
        }
        for (i, colour) in new {
            colours.v[3 * i..][..3].copy_from_slice(&colour);
            known[i] = true;
        }
    }
}

fn larger_cover(net: &Net, cover: &T, goes: [bool; 2]) -> Vec<f32> {
    let grey = T { v: cover.v.iter().flat_map(|&a| [a; 3]).collect(), d: 3, ..*cover };
    let large = held(run(net, &grey, goes), &grey, 0.7, goes);
    // What is all there or all gone, with all around it, stays so.
    let [least, most] = limits(cover, goes);
    let mean = |(i, p): (usize, &[f32; 3])| {
        let at = i / large.w / 4 * cover.w + i % large.w / 4;
        ((p[0] + p[1] + p[2]) / 3.0).clamp(least.v[at], most.v[at])
    };
    large.v.as_chunks::<3>().0.iter().enumerate().map(mean).collect()
}

fn beyond(at: i32, size: usize, goes: bool) -> usize {
    let n = size as i32;
    (if goes {
        at.rem_euclid(n)
    } else if n == 1 {
        0
    } else {
        let m = at.rem_euclid(2 * n - 2);
        if m < n { m } else { 2 * n - 2 - m }
    }) as usize
}
/// With what lies beyond its edges around it: the other side, or a mirror
pub(crate) fn rimmed(t: &T, goes: [bool; 2]) -> T {
    let mut to = T::new(t.w + 2 * RIM, t.h + 2 * RIM, t.d);
    for y in 0..to.h {
        for x in 0..to.w {
            let (sx, sy) = (beyond(x as i32 - RIM as i32, t.w, goes[0]), beyond(y as i32 - RIM as i32, t.h, goes[1]));
            to.at_mut(x, y).copy_from_slice(t.at(sx, sy));
        }
    }
    to
}
pub(crate) fn cut(t: &T, rim: usize) -> T {
    let mut to = T::new(t.w - 2 * rim, t.h - 2 * rim, t.d);
    for y in 0..to.h {
        for x in 0..to.w {
            to.at_mut(x, y).copy_from_slice(t.at(x + rim, y + rim));
        }
    }
    to
}
pub(crate) fn smaller(t: &T, by: usize) -> T {
    let mut to = T::new(t.w / by, t.h / by, t.d);
    for y in 0..to.h * by {
        for x in 0..to.w * by {
            to.at_mut(x / by, y / by).iter_mut().zip(t.at(x, y)).for_each(|(a, b)| *a += b / (by * by) as f32);
        }
    }
    to
}
/// Smooth, by four points across and four down
fn bicubic(t: &T, by: usize, goes: [bool; 2]) -> T {
    let near = |x: f32| (1.5 * x - 2.5) * x * x + 1.0;
    let far = |x: f32| ((x - 5.0) * x + 8.0) * x * -0.5 + 2.0;
    let weights: Vec<[f32; 4]> = (0..by)
        .map(|i| {
            let f = ((i as f32 + 0.5) / by as f32 - 0.5).rem_euclid(1.0);
            [far(1.0 + f), near(f), near(1.0 - f), far(2.0 - f)]
        })
        .collect();
    let first = |at: usize| ((at as f32 + 0.5) / by as f32 - 0.5).floor() as i32 - 1;
    let mut mid = T::new(t.w * by, t.h, t.d);
    for y in 0..t.h {
        for x in 0..mid.w {
            for (i, w) in weights[x % by].iter().enumerate() {
                let from = t.at(beyond_flat(first(x) + i as i32, t.w, goes[0]), y);
                mid.at_mut(x, y).iter_mut().zip(from).for_each(|(a, b)| *a += w * b);
            }
        }
    }
    let mut to = T::new(mid.w, t.h * by, t.d);
    for y in 0..to.h {
        for (i, w) in weights[y % by].iter().enumerate() {
            let from = beyond_flat(first(y) + i as i32, t.h, goes[1]);
            for x in 0..to.w {
                to.at_mut(x, y).iter_mut().zip(mid.at(x, from)).for_each(|(a, b)| *a += w * b);
            }
        }
    }
    to
}
fn beyond_flat(at: i32, size: usize, goes: bool) -> usize {
    if goes { at.rem_euclid(size as i32) as usize } else { at.clamp(0, size as i32 - 1) as usize }
}
/// What is fine is made stronger, place by place, until it has the contrast of the small one. Of that two fifths are left out: from afar nobody saw the step from point to point.
fn strengthen(large: &mut T, small: &T, goes: [bool; 2]) {
    let now = smaller(large, 4);
    let power = |t: &T| {
        let mut fine = blur(t, 2.0, goes);
        fine.v.as_chunks_mut::<3>().0.iter_mut().zip(t.v.as_chunks::<3>().0).for_each(|(wide, p)| {
            *wide = [(0..3).map(|c| (p[c] - wide[c]).powi(2)).sum(); 3];
        });
        blur(&fine, 4.0, goes)
    };
    let mut gain = power(small);
    gain.v.iter_mut().zip(&power(&now).v).for_each(|(was, is)| *was = (0.6 * *was / (is + 1e-6)).sqrt().clamp(1.0, 1.3));
    let gain = bicubic(&gain, 4, goes);
    let wide = bicubic(&blur(&now, 2.0, goes), 4, goes);
    for ((x, wide), gain) in large.v.iter_mut().zip(&wide.v).zip(&gain.v) {
        *x = (wide + (*x - wide) * gain).clamp(0.0, 1.0);
    }
}

/// Each point the mean of those around it, by a bell
fn blur(t: &T, wide: f32, goes: [bool; 2]) -> T {
    let reach = (2.5 * wide).ceil() as i32;
    let mut bell: Vec<f32> = (-reach..=reach).map(|i| (-(i * i) as f32 / (2.0 * wide * wide)).exp()).collect();
    let sum: f32 = bell.iter().sum();
    bell.iter_mut().for_each(|b| *b /= sum);
    let mut mid = T::new(t.w, t.h, t.d);
    for y in 0..t.h {
        for x in 0..t.w {
            for (i, b) in bell.iter().enumerate() {
                let from = t.at(beyond(x as i32 + i as i32 - reach, t.w, goes[0]), y);
                mid.at_mut(x, y).iter_mut().zip(from).for_each(|(a, c)| *a += b * c);
            }
        }
    }
    let mut to = T::new(t.w, t.h, t.d);
    for y in 0..t.h {
        for (i, b) in bell.iter().enumerate() {
            let from = beyond(y as i32 + i as i32 - reach, t.h, goes[1]);
            for x in 0..t.w {
                to.at_mut(x, y).iter_mut().zip(mid.at(x, from)).for_each(|(a, c)| *a += b * c);
            }
        }
    }
    to
}

/// Made smaller again it is the small one but for what is narrower than `wide` points: that difference is put back.
fn held(mut large: T, small: &T, wide: f32, goes: [bool; 2]) -> T {
    let mut off = smaller(&large, 4);
    off.v.iter_mut().zip(&small.v).for_each(|(is, was)| *is = was - *is);
    let off = bicubic(&blur(&off, wide, goes), 4, goes);
    large.v.iter_mut().zip(&off.v).for_each(|(a, b)| *a += b);
    large.v.iter_mut().for_each(|x| *x = x.clamp(0.0, 1.0));
    large
}
/// The least and the most of the nine points around each
fn limits(t: &T, goes: [bool; 2]) -> [T; 2] {
    let (mut least, mut most) = (t.clone(), t.clone());
    for y in 0..t.h {
        for x in 0..t.w {
            for (dx, dy) in [(-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1)] {
                let near = t.at(beyond_flat(x as i32 + dx, t.w, goes[0]), beyond_flat(y as i32 + dy, t.h, goes[1]));
                least.at_mut(x, y).iter_mut().zip(near).for_each(|(a, b)| *a = a.min(*b));
                most.at_mut(x, y).iter_mut().zip(near).for_each(|(a, b)| *a = a.max(*b));
            }
        }
    }
    [least, most]
}
