//! A picture made larger piece by piece. Each piece is done to its end and only the bytes of its points stay: for a whole picture of 1,024 by 1,024 the net alone wanted a gigabyte, and what is done with its answer half a one, and a
//! memory of WebAssembly never gets smaller again. Every step looks only so far around a point, so a piece that sees a little of what lies around it comes out as it would in the whole.

use crate::make::{Kind, Picture, UNSEEN, byte};
use crate::net::{Goes, Net, Sheet};
use crate::plain;
use crate::soft;

/// So much of the ground's grain comes back.
const GRAIN: f32 = 0.6;
/// So much more than in the player's picture may brightness go up and down on a thing: soft.rs. rust/artset/src/ways.rs has the same for the set.
const HARSHNESS: f32 = 1.15;
/// So much of the plain way comes into windows.
const PLAIN: f32 = 0.65;
/// How far what is done with the net's answer looks around a point, and a little more
const AROUND: usize = 16;

/// A part of a side: where it begins and how long it is, which points are looked at for it, how many of them come before it, and whether behind the last of them comes the first again.
struct Part {
    first: usize,
    size: usize,
    seen: Vec<usize>,
    before: usize,
    goes: bool,
}
/// Everything is a multiple of four, as the squares of `Quick` are. What is rounded in such a square reaches a little farther than the net sees, so a piece is the whole but for the last bits: some millionths.
fn parts(size: usize, goes: bool, around: usize, most: usize) -> Vec<Part> {
    if size <= most || !size.is_multiple_of(4) {
        return vec![Part { first: 0, size, seen: (0..size).collect(), before: 0, goes }];
    }
    let each = size.div_ceil(size.div_ceil(most)).next_multiple_of(4);
    let part = |first: usize| {
        let own = each.min(size - first);
        // Beyond the edge lies the other side. Where there is nothing each step does by itself what it does at the edge of the whole.
        let (before, behind) = if goes { (around, around) } else { (around.min(first), around.min(size - first - own)) };
        let seen = (0..before + own + behind).map(|i| (2 * size + first + i - before) % size).collect();
        Part { first, size: own, seen, before, goes: false }
    };
    (0..size).step_by(each).map(part).collect()
}

/// A picture on its way.
pub struct Making {
    source: Picture,
    /// The colours, and with holes once more without them, and of each whether it is painted point by point
    sheets: Vec<(Sheet, bool)>,
    scale: usize,
    kind: Kind,
    across: Vec<Part>,
    down: Vec<Part>,
    large: Picture,
}

impl Making {
    /// `scale`: 2 or 4. `most`: points along a side of what is done at once, without what lies around it. `reach`: how far the net looks around a point
    pub fn new(source: Picture, scale: usize, goes: Goes, kind: Kind, most: usize, reach: usize) -> Making {
        // Screens and lamps are painted point by point: a net makes pebbles of them.
        let sheets =
            source.sheets(goes).into_iter().map(|sheet| (kind == Kind::Thing && soft::is_dotted(&sheet), sheet)).map(|(is, sheet)| (sheet, is)).collect();
        let around = reach.next_multiple_of(4) + AROUND;
        let [across, down] = [(source.width, goes[0]), (source.height, goes[1])].map(|(size, goes)| parts(size, goes, around, most));
        let (width, height) = (scale * source.width, scale * source.height);
        let points = match source.larger_cover(scale, goes) {
            Some(cover) => cover.into_iter().map(|cover| [0, 0, 0, cover]).collect(),
            None => vec![[0, 0, 0, 255]; width * height],
        };
        let mut making = Making { source, sheets, scale, kind, across, down, large: Picture { width, height, points } };
        // Of a body nobody asks the net.
        if kind == Kind::Body {
            for number in 0..making.all() {
                let (small, goes) = making.seen(number);
                making.put(number, &plain::bicubic(&small, scale, goes));
            }
        }
        making
    }

    /// Each piece of each sheet
    fn all(&self) -> usize {
        self.across.len() * self.down.len() * self.sheets.len()
    }
    fn piece(&self, number: usize) -> [&Part; 2] {
        let (at, count) = (number / self.sheets.len(), self.across.len());
        [&self.across[at % count], &self.down[at / count]]
    }

    /// How many pictures the net has to make larger
    pub fn count(&self) -> usize {
        if self.kind == Kind::Body { 0 } else { self.all() }
    }

    /// One of them, and whether it goes on with its other side
    pub fn seen(&self, number: usize) -> (Sheet, Goes) {
        let (sheet, [across, down]) = (&self.sheets[number % self.sheets.len()].0, self.piece(number));
        let mut small = Sheet::new(across.seen.len(), down.seen.len(), sheet.depth);
        for (y, &from) in down.seen.iter().enumerate() {
            for (x, &from_x) in across.seen.iter().enumerate() {
                small.point_mut(x, y).copy_from_slice(sheet.point(from_x, from));
            }
        }
        (small, [across.goes, down.goes])
    }

    /// What the net has made of it, `by` times as large, four bytes for each point
    pub fn take(&mut self, number: usize, larger: &[u32], by: usize) {
        let (small, goes) = self.seen(number);
        let grain = if self.kind == Kind::Ground { GRAIN } else { 0.0 };
        let large = keep_mean(larger, by, &small, goes, grain, (by / self.scale).max(1));
        let large = match self.kind {
            Kind::Thing => soft::soften(&small, large, goes, if self.sheets[number % self.sheets.len()].1 { 1.0 } else { HARSHNESS }),
            Kind::Window => soft::mix(&small, large, goes, PLAIN),
            _ => large,
        };
        self.put(number, &large);
    }

    fn put(&mut self, number: usize, large: &Sheet) {
        let (scale, count) = (self.scale, self.sheets.len());
        let [(first, wide, before), (top, high, above)] = self.piece(number).map(|part| (scale * part.first, scale * part.size, scale * part.before));
        for y in 0..high {
            for x in 0..wide {
                let (to_x, to_y) = (first + x, top + y);
                let to = &mut self.large.points[to_y * self.large.width + to_x];
                // Whoever draws the picture without looking at the holes finds in them what was there.
                let is_hole = self.source.points[to_y / scale * self.source.width + to_x / scale][3] < UNSEEN && to[3] < UNSEEN;
                if count == 1 || is_hole == (number % count == 0) {
                    let from = large.point(before + x, above + y);
                    (0..3).for_each(|c| to[c] = byte(from[c]));
                }
            }
        }
    }

    /// When all have been taken
    pub fn done(self) -> Picture {
        self.large
    }
}

impl Picture {
    /// All at once, for whoever has the memory and no graphics card
    pub fn enlarge(&self, net: &Net, scale: usize, goes: Goes, threads: usize, kind: Kind) -> Picture {
        let mut making = Making::new(self.clone(), scale, goes, kind, 512, net.reach());
        (0..making.count()).for_each(|number| net.draw(&mut making, number, threads));
        making.done()
    }
}

impl Net {
    /// One of them without a graphics card
    pub fn draw(&self, making: &mut Making, number: usize, threads: usize) {
        let (small, goes) = making.seen(number);
        let large: Vec<u32> = Picture::of(&self.run(&small, goes, threads)).points.into_iter().map(u32::from_le_bytes).collect();
        making.take(number, &large, self.scale);
    }
}

/// A net shifts colours a little. What a few points have in the mean has to be as before, and no point may leave the colours around it by much. Single points may differ: there lie the squares of the old packing.
/// `large` is `scale` times as large as `small`, and what comes out of it `less` times smaller.
fn keep_mean(large: &[u32], scale: usize, small: &Sheet, goes: Goes, grain: f32, less: usize) -> Sheet {
    let wide = scale * small.width;
    let number = |x: usize, y: usize, c: usize| large[y * wide + x].to_le_bytes()[c] as f32 / 255.0;
    let each = || (0..scale * small.height).flat_map(|y| (0..wide).map(move |x| (x, y)));
    let mut mean = Sheet::new(small.width, small.height, 3);
    let part = 1.0 / (scale * scale) as f32;
    for (x, y) in each() {
        mean.point_mut(x / scale, y / scale).iter_mut().enumerate().for_each(|(c, sum)| *sum += part * number(x, y, c));
    }
    let mut off = Sheet::new(small.width, small.height, small.depth);
    for y in 0..small.height {
        for x in 0..small.width {
            for ((to, was), is) in off.point_mut(x, y).iter_mut().zip(small.point(x, y)).zip(mean.point(x, y)) {
                *to = was - is;
            }
        }
    }
    let mut even = plain::blur(&off, goes);
    for y in 0..small.height {
        for x in 0..small.width {
            even.point_mut(x, y).iter_mut().zip(off.point(x, y)).for_each(|(even, own)| *even += grain * (own - *even));
        }
    }
    let [least, most] = plain::limits(small, goes);
    let mut to = Sheet::new(wide / less, scale * small.height / less, 3);
    let part = 1.0 / (less * less) as f32;
    for (x, y) in each() {
        let (least, most, off) = (least.point(x / scale, y / scale), most.point(x / scale, y / scale), plain::bicubic_at(&even, scale, goes, x, y));
        for (c, sum) in to.point_mut(x / less, y / less).iter_mut().enumerate() {
            let more = 0.008 + 0.2 * (most[c] - least[c]); // What is plain stays plain.
            *sum += part * (number(x, y, c) + off[c]).clamp((least[c] - more).max(0.0), (most[c] + more).min(1.0));
        }
    }
    to
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Steps of brightness, grain, and holes with soft edges where `has_holes`
    fn painted(width: usize, height: usize, has_holes: bool) -> Picture {
        let mut seed = 7u32;
        let point = |i: usize| {
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            let (x, y) = (i % width, i / width);
            let base = (x / 8 + y / 8) % 5 * 48;
            let cover = if has_holes { ((x + y / 3) % 40 * 20).saturating_sub(250).min(255) as u8 } else { 255 };
            [0, 4, 8].map(|c| (base + (seed >> (8 + c) & 31) as usize) as u8).into_iter().chain([cover]).collect::<Vec<_>>().try_into().unwrap()
        };
        Picture { width, height, points: (0..width * height).map(point).collect() }
    }
    fn made(net: &Net, source: Picture, scale: usize, goes: Goes, kind: Kind, most: usize) -> Picture {
        let mut making = Making::new(source, scale, goes, kind, most, net.reach());
        (0..making.count()).for_each(|number| net.draw(&mut making, number, 4));
        making.done()
    }

    /// With edges that go on and with others: one of 255 steps may fall to the other side, where the whole lies in the middle between two.
    #[test]
    fn a_large_picture_in_pieces_is_the_same() {
        let net = Net::read(include_bytes!("../textures.net")).unwrap();
        for (width, height, goes, kind, scale) in [
            (160, 32, [true, true], Kind::Thing, 2),
            (24, 140, [false, false], Kind::Ground, 2),
            (132, 68, [true, false], Kind::Window, 4),
            (68, 132, [false, true], Kind::Pointer, 2),
            (132, 64, [true, true], Kind::Body, 4),
        ] {
            for has_holes in [false, true] {
                let [whole, pieces] = [4096, 64].map(|most| made(&net, painted(width, height, has_holes), scale, goes, kind, most));
                assert_eq!((pieces.width, pieces.height), (scale * width, scale * height));
                let apart = |(a, b): (&[u8; 4], &[u8; 4])| a.iter().zip(b).map(|(a, b)| a.abs_diff(*b)).max().unwrap();
                let (most, count) =
                    whole.points.iter().zip(&pieces.points).map(apart).fold((0, 0), |(most, count), apart| (most.max(apart), count + (apart > 0) as usize));
                assert!(most <= 1 && count * 1000 < whole.points.len(), "{width} by {height}: {count} points differ, by {most} at most");
            }
        }
    }

    #[test]
    fn colours_stay_in_the_mean() {
        // A net that answers with everything a little too bright
        let source = painted(32, 32, false);
        let mut making = Making::new(source, 2, [true; 2], Kind::Pointer, 4096, 24);
        let (small, _) = making.seen(0);
        let bright: Vec<u32> = (0..128 * 128)
            .map(|i| small.point(i % 128 / 4, i / 128 / 4))
            .map(|p| u32::from_le_bytes([byte(p[0] + 0.05), byte(p[1] + 0.05), byte(p[2] + 0.05), 255]))
            .collect();
        making.take(0, &bright, 4);
        let (source, large) = (painted(32, 32, false), making.done());
        let mean = |picture: &Picture| picture.points.iter().map(|point| point[0] as f32).sum::<f32>() / picture.points.len() as f32;
        assert!((mean(&source) - mean(&large)).abs() < 1.5, "{} {}", mean(&source), mean(&large));
    }
}
