//! A small net that makes a picture larger, on the processor. Two kinds, written after what their authors say of them: a row of convolutions (SRVGGNetCompact, in Real-ESRGAN), and SPAN, whose blocks weigh what they add
//! by itself (Wan and others, "Swift Parameter-free Attention Network for Efficient Super-Resolution"). `textures.net` is of the second kind.
//!
//! What a layer knows of a picture is a list of numbers for each point, point beside point, row below row, with a rim of one point around it. The rim holds what lies beyond the edge: the other side, where a picture goes
//! on there, or the edge once more. So a tile fits to itself behind each layer.

use crate::lane::{self, WIDTH};
use crate::quick::Quick;

/// Outputs that are worked out at once, two registers full of them, and points
pub(crate) const OUTPUTS: usize = 2 * WIDTH;
const POINTS: usize = 4;

/// Whether a picture goes on beyond its edges with its other side: across, down
pub type Goes = [bool; 2];

#[derive(Clone)]
pub struct Sheet {
    pub width: usize,
    pub height: usize,
    pub depth: usize,
    numbers: Vec<f32>,
}

impl Sheet {
    pub fn new(width: usize, height: usize, depth: usize) -> Sheet {
        Sheet { width, height, depth, numbers: vec![0.0; (width + 2) * (height + 2) * depth] }
    }
    fn pitch(&self) -> usize {
        (self.width + 2) * self.depth
    }
    fn at(&self, x: usize, y: usize) -> usize {
        (y + 1) * self.pitch() + (x + 1) * self.depth
    }
    pub fn point(&self, x: usize, y: usize) -> &[f32] {
        &self.numbers[self.at(x, y)..][..self.depth]
    }
    pub fn point_mut(&mut self, x: usize, y: usize) -> &mut [f32] {
        let (at, depth) = (self.at(x, y), self.depth);
        &mut self.numbers[at..][..depth]
    }
    fn fill_rim(&mut self, goes: Goes) {
        let (pitch, depth, width, height) = (self.pitch(), self.depth, self.width, self.height);
        let [left, right] = if goes[0] { [width, 1] } else { [1, width] }.map(|x| x * depth);
        for row in self.numbers.chunks_exact_mut(pitch).skip(1).take(height) {
            row.copy_within(left..left + depth, 0);
            row.copy_within(right..right + depth, (width + 1) * depth);
        }
        let [above, below] = if goes[1] { [height, 1] } else { [1, height] }.map(|y| y * pitch);
        self.numbers.copy_within(above..above + pitch, 0);
        self.numbers.copy_within(below..below + pitch, (height + 1) * pitch);
    }
    /// So many points of a row from `x` on, both counted from the rim on
    pub(crate) fn row_with_rim(&self, y: usize, x: usize, count: usize) -> &[f32] {
        &self.numbers[y * self.pitch() + x * self.depth..][..count * self.depth]
    }
    /// The rows without the rim, in as many parts as there are threads, each but the last with a multiple of four
    fn parts(&mut self, threads: usize) -> impl Iterator<Item = (usize, &mut [f32])> {
        let (pitch, rows) = (self.pitch(), self.height.div_ceil(threads).next_multiple_of(4));
        self.numbers[pitch..(self.height + 1) * pitch].chunks_mut(rows * pitch).enumerate().map(move |(i, part)| (i * rows, part))
    }
}

/// Does it for each part, each on a thread of its own if there are several and the machine has any.
fn each<'a>(parts: impl Iterator<Item = (usize, &'a mut [f32])>, act: impl Fn(usize, &mut [f32]) + Sync) {
    let mut parts: Vec<_> = parts.collect();
    if parts.len() == 1 || cfg!(target_family = "wasm") {
        return parts.iter_mut().for_each(|(first, part)| act(*first, part));
    }
    std::thread::scope(|scope| {
        for (first, part) in parts {
            let act = &act;
            scope.spawn(move || act(first, part));
        }
    });
}

/// Each output is worked out from 3 by 3 points, or from one.
struct Layer {
    inputs: usize,
    outputs: usize,
    side: usize,
    /// For OUTPUTS of them: for each point, for each input, one for each output
    weights: Vec<[f32; OUTPUTS]>,
    more: Vec<[f32; OUTPUTS]>,
    /// The same with fewer products, for pictures that fall into squares of 4 by 4 points
    quick: Option<Quick>,
}

impl Layer {
    /// From the order of PyTorch: outputs, inputs, rows, columns; then what is added to each output.
    fn read(numbers: &mut &[f32], inputs: usize, outputs: usize, side: usize) -> Option<Layer> {
        let weights = numbers.split_off(..outputs * inputs * side * side)?;
        let more = numbers.split_off(..outputs)?;
        let blocks = outputs.div_ceil(OUTPUTS);
        let one = |block: usize, k: usize, i: usize| {
            std::array::from_fn(|o| weights.get(((block * OUTPUTS + o) * inputs + i) * side * side + k).copied().unwrap_or(0.0))
        };
        Some(Layer {
            inputs,
            outputs,
            side,
            weights: (0..blocks).flat_map(|b| (0..side * side).flat_map(move |k| (0..inputs).map(move |i| (b, k, i)))).map(|(b, k, i)| one(b, k, i)).collect(),
            more: (0..blocks).map(|b| std::array::from_fn(|o| more.get(b * OUTPUTS + o).copied().unwrap_or(0.0))).collect(),
            quick: (side == 3).then(|| Quick::new(weights, inputs, outputs)),
        })
    }

    fn run(&self, from: &Sheet, threads: usize) -> Sheet {
        let mut to = Sheet::new(from.width, from.height, self.outputs);
        let pitch = to.pitch();
        let quick = self.quick.as_ref().filter(|_| from.width.is_multiple_of(4) && from.height.is_multiple_of(4));
        each(to.parts(threads), |first, part| {
            if let Some(quick) = quick {
                return part.chunks_exact_mut(4 * pitch).enumerate().for_each(|(four, to)| quick.four_rows(from, first + 4 * four, &self.more, to));
            }
            for (row, to) in part.chunks_exact_mut(pitch).enumerate() {
                let mut x = 0;
                while x + POINTS <= from.width {
                    self.points::<POINTS>(from, x, first + row, to);
                    x += POINTS;
                }
                (x..from.width).for_each(|x| self.points::<1>(from, x, first + row, to));
            }
        });
        to
    }

    #[inline]
    fn points<const N: usize>(&self, from: &Sheet, x: usize, y: usize, to: &mut [f32]) {
        let Layer { inputs, outputs, side, .. } = *self;
        let corner = from.at(x, y) - (side / 2) * (from.pitch() + inputs);
        for (block, (weights, more)) in self.weights.chunks_exact(side * side * inputs).zip(&self.more).enumerate() {
            let sums: [_; N] = sums_of(
                more,
                weights.chunks_exact(side * inputs).enumerate().map(|(row, weights)| {
                    let from = &from.numbers[corner + row * from.pitch()..][..(side + N - 1) * inputs];
                    (weights, std::array::from_fn(|n| &from[n * inputs..][..side * inputs]))
                }),
            );
            let at = block * OUTPUTS;
            for (n, sums) in sums.iter().enumerate() {
                let to = &mut to[(x + n + 1) * outputs + at..][..OUTPUTS.min(outputs - at)];
                to.copy_from_slice(&sums[..to.len()]);
            }
        }
    }
}

/// For each of N points: `more`, and all its numbers times their weights.
#[inline(always)]
pub(crate) fn sums_of<'a, const N: usize>(
    more: &[f32; OUTPUTS],
    rows: impl IntoIterator<Item = (&'a [[f32; OUTPUTS]], [&'a [f32]; N])>,
) -> [[f32; OUTPUTS]; N] {
    let two = |from: &[f32; OUTPUTS]| [lane::load(from[..WIDTH].try_into().unwrap()), lane::load(from[WIDTH..].try_into().unwrap())];
    let mut sums = [two(more); N];
    for (weights, points) in rows {
        let points: [&[f32]; N] = points.map(|point| &point[..weights.len()]);
        for (i, weights) in weights.iter().enumerate() {
            let [low, high] = two(weights);
            sums = std::array::from_fn(|n| {
                let number = lane::all(points[n][i]);
                [lane::add_product(sums[n][0], number, low), lane::add_product(sums[n][1], number, high)]
            });
        }
    }
    sums.map(|two| {
        let mut all = [0.0; OUTPUTS];
        all.as_chunks_mut::<WIDTH>().0.iter_mut().zip(two).for_each(|(to, lane)| *to = lane::store(lane));
        all
    })
}

fn from_half(half: u16) -> f32 {
    let (sign, rest) = ((half as u32 & 0x8000) << 16, half as u32 & 0x7fff);
    // The exponent of the short form lies 112 lower.
    let number = f32::from_bits(rest << 13) * f32::from_bits((127 + 112) << 23);
    f32::from_bits(number.to_bits() | sign)
}

/// e^x / (e^x + 1), good to some 1/10,000
#[inline(always)]
fn sigmoid(x: f32) -> f32 {
    let x = x.clamp(-20.0, 20.0) * std::f32::consts::LOG2_E;
    let whole = (x + 64.0) as i32 - 64;
    let part = x - whole as f32;
    let power = 1.0 + part * (0.695_976_1 + part * (0.224_940_4 + part * 0.079_440_24));
    let power = f32::from_bits((power.to_bits() as i32 + (whole << 23)) as u32);
    power / (power + 1.0)
}

#[allow(clippy::large_enum_variant)] // There is one.
enum Kind {
    /// Behind each layer but the last, what is below 0 is made smaller by a number of its own for each output.
    Row {
        layers: Vec<(Layer, Vec<f32>)>,
        last: Layer,
    },
    Span {
        first: Layer,
        blocks: Vec<[Layer; 3]>,
        behind: Layer,
        all: Layer,
        last: Layer,
        is_centred: bool,
    },
}

/// A picture of no more than so many points along a side is worked out as a whole, and the pieces of a larger one have at most so many, without what is around them.
const WHOLE: usize = 512;
const PIECE: usize = 384;

/// A piece of a side: where it begins and how long it is, which points the net sees for it, how many of them come before it, and whether behind the last of them comes the first again.
struct Piece {
    first: usize,
    size: usize,
    seen: Vec<usize>,
    before: usize,
    goes: bool,
}
/// Everything is a multiple of four, as the squares of `Quick` are. What is rounded in such a square reaches a little farther than the net sees, so a piece is the whole but for the last bits: some millionths.
fn pieces(size: usize, goes: bool, around: usize) -> Vec<Piece> {
    if size <= WHOLE || !size.is_multiple_of(4) {
        return vec![Piece { first: 0, size, seen: (0..size).collect(), before: 0, goes }];
    }
    let each = size.div_ceil(size.div_ceil(PIECE)).next_multiple_of(4);
    (0..size)
        .step_by(each)
        .map(|first| {
            let own = each.min(size - first);
            // Beyond the edge lies the other side. Where there is nothing each layer does by itself what it does at the edge of the whole.
            let (before, behind) = if goes { (around, around) } else { (around.min(first), around.min(size - first - own)) };
            let seen = (0..before + own + behind).map(|i| (size + first + i - before) % size).collect();
            Piece { first, size: own, seen, before, goes: false }
        })
        .collect()
}

pub struct Net {
    kind: Kind,
    pub scale: usize,
}

impl Net {
    /// A file: `NET1` for numbers of 32 bits or `NET2` for those of 16, then the kind, the number of blocks, how many numbers a point has, and the scale, then all numbers in the order in which they are used.
    pub fn read(bytes: &[u8]) -> Option<Net> {
        let (name, rest) = bytes.split_first_chunk::<4>()?;
        let (head, rest) = rest.split_at_checked(16)?;
        let [kind, blocks, width, scale] = std::array::from_fn(|i| u32::from_le_bytes(head[4 * i..][..4].try_into().unwrap()) as usize);
        let is_centred = scale & 256 != 0;
        let scale = scale & 255;
        let numbers: Vec<f32> = match name {
            b"NET1" => rest.as_chunks().0.iter().map(|&four| f32::from_le_bytes(four)).collect(),
            b"NET2" => rest.as_chunks().0.iter().map(|&two| from_half(u16::from_le_bytes(two))).collect(),
            _ => return None,
        };
        let rest = &mut &numbers[..];
        let outputs = 3 * scale * scale;
        let kind = if kind == 0 {
            let mut layers = Vec::new();
            for i in 0..=blocks {
                layers.push((Layer::read(rest, if i == 0 { 3 } else { width }, width, 3)?, rest.split_off(..width)?.to_vec()));
            }
            Kind::Row { layers, last: Layer::read(rest, width, outputs, 3)? }
        } else {
            let first = Layer::read(rest, 3, width, 3)?;
            let mut all = Vec::new();
            for _ in 0..blocks {
                let mut one = || Layer::read(rest, width, width, 3);
                all.push([one()?, one()?, one()?]);
            }
            let behind = Layer::read(rest, width, width, 3)?;
            Kind::Span { first, blocks: all, behind, all: Layer::read(rest, 4 * width, width, 1)?, last: Layer::read(rest, width, outputs, 3)?, is_centred }
        };
        rest.is_empty().then_some(Net { kind, scale })
    }

    /// So far around a point the net looks: one point for each layer of 3 by 3.
    fn reach(&self) -> usize {
        match &self.kind {
            Kind::Row { layers, .. } => layers.len() + 1,
            Kind::Span { blocks, .. } => 3 * blocks.len() + 3,
        }
    }

    /// Red, green and blue from 0 to 1, larger by `scale`.
    ///
    /// Each layer knows up to 48 numbers of each point, and some of them wait until the end: of a picture of 1,024 by 1,024 that was a gigabyte. So a large one is worked out in pieces, each with as much around it as the net sees.
    pub fn run(&self, picture: &Sheet, goes: Goes, threads: usize) -> Sheet {
        let Sheet { width, height, depth, .. } = *picture;
        let around = self.reach().next_multiple_of(4);
        let [across, down] = [(width, goes[0]), (height, goes[1])].map(|(size, goes)| pieces(size, goes, around));
        if across.len() * down.len() == 1 {
            return self.run_whole(picture, goes, threads);
        }
        let mut large = Sheet::new(self.scale * width, self.scale * height, 3);
        for down in &down {
            for across in &across {
                let mut piece = Sheet::new(across.seen.len(), down.seen.len(), depth);
                for (y, &from) in down.seen.iter().enumerate() {
                    for (x, &from_x) in across.seen.iter().enumerate() {
                        piece.point_mut(x, y).copy_from_slice(picture.point(from_x, from));
                    }
                }
                let done = self.run_whole(&piece, [across.goes, down.goes], threads);
                for y in 0..self.scale * down.size {
                    for x in 0..self.scale * across.size {
                        let from = done.point(self.scale * across.before + x, self.scale * down.before + y);
                        large.point_mut(self.scale * across.first + x, self.scale * down.first + y).copy_from_slice(from);
                    }
                }
            }
        }
        large
    }

    fn run_whole(&self, picture: &Sheet, goes: Goes, threads: usize) -> Sheet {
        let again = |layer: &Layer, from: &mut Sheet| {
            from.fill_rim(goes);
            layer.run(from, threads)
        };
        let layer = |layer: &Layer, mut from: Sheet| again(layer, &mut from);
        let last = match &self.kind {
            Kind::Row { layers, last } => {
                let mut now = picture.clone();
                for (one, slopes) in layers {
                    now = layer(one, now);
                    for point in now.numbers.chunks_exact_mut(slopes.len()) {
                        for (number, slope) in point.iter_mut().zip(slopes) {
                            *number = if *number < 0.0 { *number * slope } else { *number };
                        }
                    }
                }
                layer(last, now)
            }
            Kind::Span { first, blocks, behind, all, last, is_centred } => {
                let mut picture = picture.clone();
                if *is_centred {
                    for point in picture.numbers.chunks_exact_mut(3) {
                        point.iter_mut().zip([0.4488, 0.4371, 0.4040]).for_each(|(number, mean)| *number = (*number - mean) * 255.0);
                    }
                }
                let begun = layer(first, picture);
                let bend = |sheet: &mut Sheet| sheet.numbers.iter_mut().for_each(|number| *number *= sigmoid(*number));
                let mut now = begun.clone();
                let (mut early, mut late) = (None, None);
                for (i, [a, b, c]) in blocks.iter().enumerate() {
                    let mut one = again(a, &mut now);
                    if i + 1 == blocks.len() {
                        late = Some(one.clone());
                    }
                    bend(&mut one);
                    let mut two = layer(b, one);
                    bend(&mut two);
                    let three = layer(c, two);
                    now.numbers.iter_mut().zip(&three.numbers).for_each(|(number, three)| *number = (*number + three) * (sigmoid(*three) - 0.5));
                    if i == 0 {
                        early = Some(now.clone());
                    }
                }
                let now = layer(behind, now);
                let four = [&begun, &now, early.as_ref().unwrap(), late.as_ref().unwrap()];
                // Row by row: this layer looks at one point alone.
                let (mut joined, mut done) = (Sheet::new(now.width, 1, 4 * now.depth), Sheet::new(now.width, now.height, now.depth));
                for y in 0..now.height {
                    for x in 0..now.width {
                        for (part, from) in joined.point_mut(x, 0).chunks_exact_mut(now.depth).zip(four) {
                            part.copy_from_slice(from.point(x, y));
                        }
                    }
                    let row = all.run(&joined, 1);
                    (0..now.width).for_each(|x| done.point_mut(x, y).copy_from_slice(row.point(x, 0)));
                }
                layer(last, done)
            }
        };
        let scale = self.scale;
        let mut large = Sheet::new(scale * picture.width, scale * picture.height, 3);
        let adds = matches!(self.kind, Kind::Row { .. });
        for y in 0..large.height {
            for x in 0..large.width {
                let from = last.point(x / scale, y / scale);
                let base = picture.point(x / scale, y / scale);
                let inside = (y % scale) * scale + x % scale;
                for (c, number) in large.point_mut(x, y).iter_mut().enumerate() {
                    *number = from[c * scale * scale + inside] + if adds { base[c] } else { 0.0 };
                }
            }
        }
        large
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn numbers_of_16_bits() {
        for (half, number) in [(0x3c00, 1.0), (0xc000, -2.0), (0x3555, 0.333_251_95), (0x0001, 5.960_464_5e-8), (0x8000, -0.0), (0x7bff, 65504.0)] {
            assert_eq!(from_half(half), number);
        }
    }

    #[test]
    fn half_of_one_and_one_half() {
        for x in -100..100 {
            let x = x as f32 / 8.0;
            assert!((sigmoid(x) - 1.0 / (1.0 + (-x).exp())).abs() < 2e-4, "{x} {}", sigmoid(x));
        }
    }

    #[test]
    fn with_fewer_products_it_is_the_same() {
        let mut seed = 1u32;
        let mut some = |count: usize| -> Vec<f32> {
            let one = |_| {
                seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                (seed >> 8) as f32 / 8_388_608.0 - 1.0
            };
            (0..count).map(one).collect()
        };
        for (width, height, inputs, outputs) in [(72, 12, 3, 48), (20, 8, 48, 21)] {
            let numbers = some(outputs * (inputs * 9 + 1));
            let mut layer = Layer::read(&mut &numbers[..], inputs, outputs, 3).unwrap();
            let mut from = Sheet { width, height, depth: inputs, numbers: some((width + 2) * (height + 2) * inputs) };
            from.fill_rim([true, false]);
            let quick = layer.run(&from, 2);
            layer.quick = None;
            let plain = layer.run(&from, 1);
            for i in 0..width * height {
                for (a, b) in quick.point(i % width, i / width).iter().zip(plain.point(i % width, i / width)) {
                    assert!((a - b).abs() < 1e-3, "{a} {b}");
                }
            }
        }
    }

    /// Whatever the net has learned: a picture of one colour comes back as one, also at its edges, where it goes on with its other side.
    #[test]
    fn the_net_that_players_get() {
        let net = Net::read(include_bytes!("../textures.net")).unwrap();
        let mut picture = Sheet::new(24, 16, 3);
        (0..24 * 16).for_each(|i| picture.point_mut(i % 24, i / 24).copy_from_slice(&[0.5, 0.4, 0.3]));
        let large = net.run(&picture, [true, true], 2);
        assert_eq!((large.width, large.height), (96, 64));
        for i in 0..96 * 64 {
            for (is, was) in large.point(i % 96, i / 96).iter().zip([0.5, 0.4, 0.3]) {
                assert!((is - was).abs() < 0.05, "{is} {was}");
            }
        }
    }

    /// In pieces as in one piece, with edges that go on and with others: a step of a picture's brightness is a thousand times as large as what is rounded otherwise.
    #[test]
    fn a_large_picture_in_pieces_is_the_same() {
        let net = Net::read(include_bytes!("../textures.net")).unwrap();
        for (width, height, goes) in [(640, 32, [true, true]), (24, 600, [false, false]), (520, 520, [true, false])] {
            let mut picture = Sheet::new(width, height, 3);
            let mut seed = 7u32;
            for i in 0..width * height {
                seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                let base = ((i % width) / 8 + (i / width) / 8) % 5;
                picture
                    .point_mut(i % width, i / width)
                    .copy_from_slice(&std::array::from_fn::<f32, 3, _>(|c| base as f32 * 0.2 + (seed >> (8 + 4 * c) & 15) as f32 / 100.0));
            }
            let (whole, pieces) = (net.run_whole(&picture, goes, 4), net.run(&picture, goes, 4));
            let mut most = 0.0f32;
            for i in 0..whole.width * whole.height {
                for (a, b) in whole.point(i % whole.width, i / whole.width).iter().zip(pieces.point(i % whole.width, i / whole.width)) {
                    most = if (a - b).abs() > most { (a - b).abs() } else { most }
                }
            }
            assert!(most < 4e-6, "{width} by {height}: {most}");
        }
    }
}
