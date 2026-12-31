//! Paints models as the game's camera sees them, by the processor alone.

use crate::Drawn;
use assets::Picture;
use draw::gl;
use draw::model::{Blend, Look, Stage};
use draw::pose::{Vector, cross, dot};
use std::collections::BTreeMap;

const CELL: usize = 240;
/// So many points of the paint for one of the sheet, each way
const FINER: usize = 2;
const COLUMNS: usize = 6;
pub const ON_A_SHEET: usize = 48;

const GROUND: Vector = [88.0, 96.0, 84.0];

pub struct Paint {
    width: usize,
    height: usize,
    points: Vec<[u8; 4]>,
}

pub fn skins(all: Vec<(u32, Picture)>) -> BTreeMap<u32, Paint> {
    all.into_iter().map(|(number, picture)| (number, open(&picture))).collect()
}

fn open(Picture { head, bytes }: &Picture) -> Paint {
    let (width, height) = (head.width as usize, head.height as usize);
    let mut points = vec![[0; 4]; width * height];
    let wide = |v: u32, bits: u32| (v * 255 / ((1 << bits) - 1)) as u8;
    if head.kind == 0 {
        let size = if head.internal <= gl::S3TC_DXT1 { 8 } else { 16 };
        for (number, block) in bytes.chunks_exact(size).take(width.div_ceil(4) * height.div_ceil(4)).enumerate() {
            let colours = &block[size - 8..];
            let [a, b] = [0, 2].map(|at| u16::from_le_bytes([colours[at], colours[at + 1]]) as u32);
            let [p, q] = [a, b].map(|c| [wide(c >> 11, 5) as u32, wide(c >> 5 & 63, 6) as u32, wide(c & 31, 5) as u32]);
            let of = |k: usize| -> [u8; 4] {
                let mix = |s: u32, t: u32, whole: u32| std::array::from_fn(|c| if c < 3 { ((p[c] * s + q[c] * t) / whole) as u8 } else { 255 });
                match (k, a > b || size == 16) {
                    (0, _) => mix(1, 0, 1),
                    (1, _) => mix(0, 1, 1),
                    (2, true) => mix(2, 1, 3),
                    (3, true) => mix(1, 2, 3),
                    (2, false) => mix(1, 1, 2),
                    _ => [0; 4],
                }
            };
            for i in 0..16 {
                let (x, y) = (number % width.div_ceil(4) * 4 + i % 4, number / width.div_ceil(4) * 4 + i / 4);
                let mut point = of((colours[4 + i / 4] >> (2 * (i % 4)) & 3) as usize);
                if size == 16 && head.internal == gl::S3TC_DXT1 + 1 {
                    point[3] = (block[i / 2] >> (4 * (i % 2)) & 15) * 17;
                } else if size == 16 {
                    let bits = u64::from_le_bytes(block[..8].try_into().unwrap()) >> 16 >> (3 * i) & 7;
                    let (a, b) = (block[0] as u32, block[1] as u32);
                    point[3] = match (bits as u32, a > b) {
                        (0, _) => a,
                        (1, _) => b,
                        (k, true) => ((8 - k) * a + (k - 1) * b) / 7,
                        (6, false) => 0,
                        (7, false) => 255,
                        (k, false) => ((6 - k) * a + (k - 1) * b) / 5,
                    } as u8;
                }
                if x < width && y < height {
                    points[y * width + x] = point;
                }
            }
        }
    } else if head.kind == gl::UNSIGNED_BYTE {
        points.iter_mut().zip(bytes.chunks_exact(4)).for_each(|(point, from)| point.copy_from_slice(from));
    } else {
        for (point, from) in points.iter_mut().zip(bytes.chunks_exact(2)) {
            let c = u16::from_le_bytes([from[0], from[1]]) as u32;
            *point = match head.kind {
                0x8033 => [wide(c >> 12, 4), wide(c >> 8 & 15, 4), wide(c >> 4 & 15, 4), wide(c & 15, 4)],
                0x8034 => [wide(c >> 11, 5), wide(c >> 6 & 31, 5), wide(c >> 1 & 31, 5), if c & 1 != 0 { 255 } else { 0 }],
                _ => [wide(c >> 11, 5), wide(c >> 5 & 63, 6), wide(c & 31, 5), 255],
            };
        }
    }
    Paint { width, height, points }
}

/// Middle and size of what the camera sees of it
fn frame(drawn: &Drawn, hidden: u32) -> [f32; 3] {
    let mut both = [[f32::MAX; 2], [f32::MIN; 2]];
    for corners in faces(drawn, hidden).flat_map(|(_, corners)| corners) {
        let [x, y, _] = seen(drawn.places[corners]);
        both = [[both[0][0].min(x), both[0][1].min(y)], [both[1][0].max(x), both[1][1].max(y)]];
    }
    let [least, most] = both;
    [(least[0] + most[0]) * 0.5, (least[1] + most[1]) * 0.5, (most[0] - least[0]).max(most[1] - least[1]) * 1.06]
}

fn unit(a: Vector) -> Vector {
    a.map(|k| k / dot(a, a).sqrt().max(1e-9))
}

/// To the right, up, and towards the camera, which looks down by 37.5 degrees as that of the game
fn seen(place: Vector) -> Vector {
    let to = unit([0.55 * 0.793, -0.835 * 0.793, 0.609]);
    let right = unit(cross([0.0, 0.0, 1.0], to));
    [dot(place, right), dot(place, cross(to, right)), dot(place, to)]
}

fn faces(drawn: &Drawn, hidden: u32) -> impl Iterator<Item = (usize, [usize; 3])> + '_ {
    let is_seen = |look: &Look| matches!(look.blend, Blend::None | Blend::Alpha) && look.stage != Stage::Levels;
    let batches = drawn.batches.iter().enumerate().filter(move |(_, (look, _))| is_seen(look));
    let all = batches.flat_map(|(number, &(_, (first, count)))| {
        let own = &drawn.indices[first as usize..(first + count) as usize];
        own.chunks_exact(3).map(move |corners| (number, [0, 1, 2].map(|k| corners[k] as usize)))
    });
    all.filter(move |(_, corners)| {
        let mesh = drawn.vertices[corners[0]].mesh;
        mesh >= 32 || hidden >> mesh & 1 == 0
    })
}

fn paint(drawn: &Drawn, hidden: u32, [x, y, size]: [f32; 3], skins: &BTreeMap<u32, Paint>) -> Vec<[f32; 3]> {
    let wide = CELL * FINER;
    let mut points = vec![GROUND; wide * wide];
    let mut depth = vec![f32::MIN; wide * wide];
    let sun = unit([-0.75, -0.2, 0.62]);
    for (number, corners) in faces(drawn, hidden) {
        let look = &drawn.batches[number].0;
        let places = corners.map(|corner| {
            let [a, b, c] = seen(drawn.places[corner]);
            [((a - x) / size + 0.5) * wide as f32, (0.5 - (b - y) / size) * wide as f32, c]
        });
        let whole = (places[1][0] - places[0][0]) * (places[2][1] - places[0][1]) - (places[2][0] - places[0][0]) * (places[1][1] - places[0][1]);
        if whole == 0.0 || (whole > 0.0 && !look.two_sided) {
            continue;
        }
        let range = |axis: usize| {
            let all = places.map(|place| place[axis]);
            let least = all.into_iter().fold(f32::MAX, f32::min).floor().max(0.0) as usize;
            least..(all.into_iter().fold(0.0, f32::max).ceil() as usize + 1).min(wide)
        };
        let skin = skins.get(&look.texture);
        for row in range(1) {
            for column in range(0) {
                let (px, py) = (column as f32 + 0.5, row as f32 + 0.5);
                let across = |a: Vector, b: Vector| ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / whole;
                let parts = [across(places[1], places[2]), across(places[2], places[0]), across(places[0], places[1])];
                if parts.iter().any(|&part| part < 0.0) {
                    continue;
                }
                let mix = |of: &dyn Fn(usize) -> f32| (0..3).map(|k| parts[k] * of(corners[k])).sum::<f32>();
                let at = row * wide + column;
                let near = (0..3).map(|k| parts[k] * places[k][2]).sum::<f32>();
                if near < depth[at] {
                    continue;
                }
                let vertices = &drawn.vertices;
                let [u, v] = [0, 1].map(|k| mix(&|corner| vertices[corner].coordinates[k]));
                let colour = skin.map_or([160, 160, 160, 255], |skin| {
                    let place = |k: f32, size: usize| ((k - k.floor()) * size as f32) as usize % size;
                    skin.points[place(v, skin.height) * skin.width + place(u, skin.width)]
                });
                if (look.alpha_test || look.blend == Blend::Alpha) && colour[3] < 96 {
                    continue;
                }
                let normal = unit([0, 1, 2].map(|k| mix(&|corner| drawn.normals[corner][k])));
                let light = 0.42 + 0.95 * dot(normal, sun).max(0.0);
                depth[at] = near;
                points[at] = [0, 1, 2].map(|k| (colour[k] as f32 * light).min(255.0));
            }
        }
    }
    points
}

/// Where the plain model has something and the rounded one has not, though it has all around. Without pictures
pub fn holes(was: &Drawn, is: &Drawn, hidden: u32) -> usize {
    let frame = frame(was, hidden);
    let none = BTreeMap::new();
    let covers = |drawn: &Drawn| paint(drawn, hidden, frame, &none).iter().map(|point| *point != GROUND).collect::<Vec<bool>>();
    let (was, is) = (covers(was), covers(is));
    let wide = CELL * FINER;
    let all_around = |x: usize, y: usize| {
        (0..9).all(|k| (was[(y + k / 3 * 6 - 6) * wide + x + k % 3 * 6 - 6]) && (k == 4 || is[(y + k / 3 * 6 - 6) * wide + x + k % 3 * 6 - 6]))
    };
    (6..wide - 6).flat_map(|y| (6..wide - 6).map(move |x| (x, y))).filter(|&(x, y)| !is[y * wide + x] && all_around(x, y)).count()
}

/// Six in a row, each one plain and then rounded
pub fn sheet(all: &[(f32, String, Drawn, Drawn, u32)], skins: &BTreeMap<u32, Paint>) -> Vec<u8> {
    let (width, height) = (COLUMNS * 2 * CELL, all.len().div_ceil(COLUMNS) * CELL);
    let mut rgb = vec![40; 3 * width * height];
    std::thread::scope(|scope| {
        let cells: Vec<_> = all
            .iter()
            .map(|(_, _, was, is, hidden)| {
                scope.spawn(move || {
                    let frame = frame(was, *hidden);
                    [was, is].map(|drawn| paint(drawn, *hidden, frame, skins))
                })
            })
            .collect();
        for (number, both) in cells.into_iter().enumerate() {
            for (half, points) in both.join().unwrap().into_iter().enumerate() {
                let (left, top) = ((number % COLUMNS * 2 + half) * CELL, number / COLUMNS * CELL);
                for y in 0..CELL {
                    for x in 0..CELL - 1 - half * 3 {
                        let mut sum = [0.0; 3];
                        for i in 0..FINER * FINER {
                            let point = points[(y * FINER + i / FINER) * CELL * FINER + x * FINER + i % FINER];
                            sum = std::array::from_fn(|k| sum[k] + point[k]);
                        }
                        let to = 3 * ((top + y) * width + left + x);
                        rgb[to..to + 3].copy_from_slice(&sum.map(|k| (k / (FINER * FINER) as f32) as u8));
                    }
                }
            }
        }
    });
    png(width, height, &rgb)
}

/// Without any squeezing
fn png(width: usize, height: usize, rgb: &[u8]) -> Vec<u8> {
    let table: Vec<u32> = (0..256u32).map(|n| (0..8).fold(n, |c, _| if c & 1 != 0 { 0xedb8_8320 ^ c >> 1 } else { c >> 1 })).collect();
    let mut to = b"\x89PNG\r\n\x1a\n".to_vec();
    let mut chunk = |kind: &[u8; 4], bytes: &[u8]| {
        to.extend((bytes.len() as u32).to_be_bytes());
        let own = [&kind[..], bytes].concat();
        to.extend(&own);
        to.extend((!own.iter().fold(!0u32, |c, &byte| table[((c ^ byte as u32) & 255) as usize] ^ c >> 8)).to_be_bytes());
    };
    chunk(b"IHDR", &[&(width as u32).to_be_bytes()[..], &(height as u32).to_be_bytes(), &[8, 2, 0, 0, 0]].concat());
    let raw: Vec<u8> = rgb.chunks_exact(3 * width).flat_map(|row| std::iter::once(0).chain(row.iter().copied())).collect();
    let mut packed = vec![0x78, 1];
    let mut blocks = raw.chunks(65535).peekable();
    while let Some(block) = blocks.next() {
        packed.push(blocks.peek().is_none() as u8);
        packed.extend((block.len() as u16).to_le_bytes());
        packed.extend((!(block.len() as u16)).to_le_bytes());
        packed.extend(block);
    }
    let (a, b) = raw.iter().fold((1u32, 0u32), |(a, b), &byte| {
        let a = (a + byte as u32) % 65521;
        (a, (b + a) % 65521)
    });
    packed.extend((b << 16 | a).to_be_bytes());
    chunk(b"IDAT", &packed);
    chunk(b"IEND", &[]);
    to
}
