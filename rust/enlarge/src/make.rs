//! From a picture of the game to a larger one: what the net gets to see, and what is made of its answer.

use crate::bc7;
use crate::net::{Goes, Sheet};
use crate::plain;

/// Red, green, blue and how much hides what is behind, from the upper left corner on
#[derive(Clone)]
pub struct Picture {
    pub width: usize,
    pub height: usize,
    pub points: Vec<[u8; 4]>,
}

/// What a picture is on
#[derive(Clone, Copy, PartialEq)]
pub enum Kind {
    /// Clean as a drawing: as the net makes it
    Pointer,
    /// Its grain is meant, and a net takes it for noise.
    Ground,
    /// Units, buildings, trees: soft paint, of which a net makes streaks and rims.
    Thing,
    /// Whoever lives: cloth and skin on few points, and a net makes foil of them. None sees them.
    Body,
    /// Windows and their small pictures were made for a screen, and sharpened: the net draws rims beside their lines.
    Window,
}
impl Kind {
    pub fn of(number: u32) -> Kind {
        [Kind::Pointer, Kind::Ground, Kind::Thing, Kind::Body, Kind::Window].get(number as usize).copied().unwrap_or(Kind::Thing)
    }
}
/// Below this nobody sees the colour.
pub(crate) const UNSEEN: u8 = 16;

impl Picture {
    fn sheet(&self, depth: usize, number: impl Fn(&[u8; 4], usize) -> u8) -> Sheet {
        let mut sheet = Sheet::new(self.width, self.height, depth);
        for (i, point) in self.points.iter().enumerate() {
            for (c, to) in sheet.point_mut(i % self.width, i / self.width).iter_mut().enumerate() {
                *to = number(point, c) as f32 / 255.0;
            }
        }
        sheet
    }
    /// The colours alone, from 0 to 1
    pub fn colours(&self) -> Sheet {
        self.sheet(3, |point, c| point[c])
    }
    /// The other way round
    pub fn of(colours: &Sheet) -> Picture {
        let (width, height) = (colours.width, colours.height);
        let point = |i: usize| {
            let from = colours.point(i % width, i / width);
            [byte(from[0]), byte(from[1]), byte(from[2]), 255]
        };
        Picture { width, height, points: (0..width * height).map(point).collect() }
    }
    fn has_holes(&self) -> bool {
        self.points.iter().any(|point| point[3] < UNSEEN) && self.points.iter().any(|point| point[3] >= UNSEEN)
    }

    /// What the net has to make larger: the colours as they are, and with holes once more with the colours at their edges grown into them, so that no edge is seen where only the cover ends.
    pub fn sheets(&self, goes: Goes) -> Vec<Sheet> {
        let mut sheets = vec![self.colours()];
        if self.has_holes() {
            sheets.push(self.sheet_without_holes(goes));
        }
        sheets
    }

    fn sheet_without_holes(&self, goes: Goes) -> Sheet {
        let (width, height) = (self.width as i32, self.height as i32);
        let mut points: Vec<Option<[f32; 3]>> =
            self.points.iter().map(|point| (point[3] >= UNSEEN).then(|| std::array::from_fn(|c| point[c] as f32))).collect();
        let seen: Vec<[f32; 3]> = points.iter().flatten().copied().collect();
        let mean: [f32; 3] = std::array::from_fn(|c| seen.iter().map(|point| point[c]).sum::<f32>() / seen.len() as f32);
        // As far as the net looks around a point, more or less
        for _ in 0..12 {
            let grown: Vec<_> = (0..points.len())
                .map(|i| {
                    points[i].or_else(|| {
                        let (x, y) = (i as i32 % width, i as i32 / width);
                        let (mut sum, mut count) = ([0.0; 3], 0.0);
                        for (dx, dy) in [(-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1)] {
                            let Some((x, y)) = place(x + dx, width, goes[0]).zip(place(y + dy, height, goes[1])) else { continue };
                            if let Some(point) = points[(y * width + x) as usize] {
                                sum = std::array::from_fn(|c| sum[c] + point[c]);
                                count += 1.0;
                            }
                        }
                        (count > 0.0).then(|| sum.map(|part| part / count))
                    })
                })
                .collect();
            points = grown;
        }
        let mut sheet = Sheet::new(self.width, self.height, 3);
        for (i, point) in points.iter().enumerate() {
            sheet.point_mut(i % self.width, i / self.width).copy_from_slice(&point.unwrap_or(mean).map(|part| part / 255.0));
        }
        sheet
    }

    /// How much hides what is behind, `scale` times as large; nothing where all of it does
    pub(crate) fn larger_cover(&self, scale: usize, goes: Goes) -> Option<Vec<u8>> {
        if self.points.iter().all(|point| point[3] == 255) {
            return None;
        }
        let mut cover = self.sheet(1, |point, _| point[3]);
        // Leaves and fences have nearly nothing between seen and unseen: their edges stay as narrow as they were. A beam that is faint all over is none of these.
        let [between, seen] = [8..224, 224..256].map(|part| self.points.iter().filter(|point| part.contains(&(point[3] as u32))).count());
        let is_cut_out = between * 8 < self.points.len() && between < 2 * seen;
        for _ in 0..scale.trailing_zeros() {
            cover = plain::along_edges(&cover, goes);
            if is_cut_out {
                for y in 0..cover.height {
                    for x in 0..cover.width {
                        let number = &mut cover.point_mut(x, y)[0];
                        *number = ((*number - 0.5) * 1.6 + 0.5).clamp(0.0, 1.0);
                    }
                }
            }
        }
        Some((0..cover.width * cover.height).map(|i| byte(cover.point(i % cover.width, i / cover.width)[0])).collect())
    }

    /// Each half as large as the one before, down to a single point, as a card makes them: each point is the mean of four.
    pub fn means(self) -> Vec<Picture> {
        let mut levels = vec![self];
        while let last = levels.last().unwrap()
            && (last.width > 1 || last.height > 1)
        {
            let [width, height] = [last.width, last.height].map(|side| (side / 2).max(1));
            let point = |x: usize, y: usize| last.points[y.min(last.height - 1) * last.width + x.min(last.width - 1)];
            let mean = |x: usize, y: usize| {
                let four = [point(2 * x, 2 * y), point(2 * x + 1, 2 * y), point(2 * x, 2 * y + 1), point(2 * x + 1, 2 * y + 1)];
                std::array::from_fn(|c| ((four.iter().map(|point| point[c] as u32).sum::<u32>() + 2) / 4) as u8)
            };
            let points = (0..width * height).map(|i| mean(i % width, i / width)).collect();
            levels.push(Picture { width, height, points });
        }
        levels
    }

    /// Each half as large as the one before, down to a single point. A colour is made of four points across and four down, of which the outer ones count against it: so a level keeps a tenth more of what is fine than with
    /// the mean of four, and it is these levels that one sees at the game's usual camera. The cover is the mean: of a leaf or a fence there stays as much as there was.
    pub fn levels(self) -> Vec<Picture> {
        let mut levels = vec![self];
        while let last = levels.last().unwrap()
            && (last.width > 1 || last.height > 1)
        {
            levels.push(last.half());
        }
        levels
    }

    fn half(&self) -> Picture {
        const BY: [i32; 4] = [-1, 9, 9, -1];
        let (width, height) = ((self.width / 2).max(1), (self.height / 2).max(1));
        // The four that count for a point along one side. Where there is only one point left, it stays.
        let four = |at: usize, size: usize| std::array::from_fn::<usize, 4, _>(|i| if size == 1 { 0 } else { (2 * at + i).saturating_sub(1).min(size - 1) });
        let across: Vec<[usize; 4]> = (0..width).map(|x| four(x, self.width)).collect();
        // First across, sixteen times as large, then down
        let rows: Vec<[i32; 4]> = (0..self.height)
            .flat_map(|y| {
                let row = &self.points[y * self.width..][..self.width];
                across.iter().map(|four| {
                    let points = four.map(|x| row[x]);
                    let part = |c: usize| (0..4).map(|i| BY[i] * points[i][c] as i32).sum();
                    [part(0), part(1), part(2), 8 * (points[1][3] as i32 + points[2][3] as i32)]
                })
            })
            .collect();
        let points = (0..height)
            .flat_map(|y| {
                let four = four(y, self.height).map(|y| &rows[y * width..][..width]);
                (0..width).map(move |x| {
                    let part = |c: usize| ((0..4).map(|i| BY[i] * four[i][x][c]).sum::<i32>() + 128) / 256;
                    [part(0), part(1), part(2), (four[1][x][3] + four[2][x][3] + 16) / 32].map(|part| part.clamp(0, 255) as u8)
                })
            })
            .collect();
        Picture { width, height, points }
    }

    /// In blocks of BC7
    pub fn pack(&self) -> Vec<u8> {
        self.pack_as(bc7::pack)
    }
    /// In blocks of 4 by 4 points, of bc7 or of astc
    pub fn pack_as(&self, pack: impl Fn(&[[u8; 4]; 16]) -> [u8; 16]) -> Vec<u8> {
        let mut bytes = Vec::with_capacity(self.width.div_ceil(4) * self.height.div_ceil(4) * 16);
        for top in (0..self.height).step_by(4) {
            for left in (0..self.width).step_by(4) {
                bytes.extend(pack(&std::array::from_fn(|i| self.points[(top + i / 4).min(self.height - 1) * self.width + (left + i % 4).min(self.width - 1)])));
            }
        }
        bytes
    }
}

fn place(at: i32, size: i32, goes: bool) -> Option<i32> {
    if goes { Some(at.rem_euclid(size)) } else { (0..size).contains(&at).then_some(at) }
}

pub(crate) fn byte(number: f32) -> u8 {
    (number * 255.0 + 0.5) as u8
}
