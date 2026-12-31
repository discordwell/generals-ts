//! From a picture of the game to a larger one: what the net gets to see, and what is made of its answer.

use crate::bc7;
use crate::net::{Goes, Net, Sheet};
use crate::plain;

/// Red, green, blue and how much hides what is behind, from the upper left corner on
pub struct Picture {
    pub width: usize,
    pub height: usize,
    pub points: Vec<[u8; 4]>,
}

/// Below this nobody sees the colour.
const UNSEEN: u8 = 16;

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

    /// The picture `scale` times as large, 2 or 4, out of what the net has made of `sheets`, 4 times as large each.
    pub fn finish(&self, larger: Vec<Sheet>, scale: usize, goes: Goes) -> Picture {
        self.finish_with(larger, scale, goes, 0.0)
    }

    /// `grain`: so much, from 0 to 1, comes back of what the net has taken for noise. The ground wants it, and was never packed.
    pub fn finish_with(&self, larger: Vec<Sheet>, scale: usize, goes: Goes, grain: f32) -> Picture {
        let sheets = self.sheets(goes);
        let mut larger = larger.into_iter().zip(&sheets).map(|(large, small)| {
            let large = keep_mean(large, small, goes, grain);
            if large.width > scale * self.width { plain::smaller(&large, large.width / (scale * self.width)) } else { large }
        });
        let plain = larger.next().unwrap();
        let filled = larger.next();
        let cover = self.points.iter().any(|point| point[3] != 255).then(|| self.larger_cover(scale, goes));
        let mut points = Vec::with_capacity(plain.width * plain.height);
        for y in 0..plain.height {
            for x in 0..plain.width {
                let cover = cover.as_ref().map_or(255, |cover| byte(cover.point(x, y)[0]));
                // Whoever draws the picture without looking at the holes finds in them what was there.
                let from =
                    if self.points[y / scale * self.width + x / scale][3] < UNSEEN && cover < UNSEEN { &plain } else { filled.as_ref().unwrap_or(&plain) };
                let [r, g, b] = from.point(x, y) else { unreachable!() };
                points.push([byte(*r), byte(*g), byte(*b), cover]);
            }
        }
        Picture { width: plain.width, height: plain.height, points }
    }

    fn larger_cover(&self, scale: usize, goes: Goes) -> Sheet {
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
        cover
    }

    /// Each half as large as the one before, down to a single point. Each point is the mean of four.
    pub fn levels(self) -> Vec<Picture> {
        let mut levels = vec![self];
        while let last = levels.last().unwrap()
            && (last.width > 1 || last.height > 1)
        {
            let (width, height) = ((last.width / 2).max(1), (last.height / 2).max(1));
            let (across, down) = (last.width / width, last.height / height);
            let part = |x: usize, y: usize, c: usize| {
                let four = [(0, 0), (1, 0), (0, 1), (1, 1)].map(|(i, j)| last.points[(y * down + j % down) * last.width + x * across + i % across][c] as u32);
                ((four.iter().sum::<u32>() + 2) / 4) as u8
            };
            let points = (0..width * height).map(|i| std::array::from_fn(|c| part(i % width, i / width, c))).collect();
            levels.push(Picture { width, height, points });
        }
        levels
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

    pub fn enlarge(&self, net: &Net, scale: usize, goes: Goes, threads: usize) -> Picture {
        self.enlarge_with(net, scale, goes, threads, 0.0)
    }
    pub fn enlarge_with(&self, net: &Net, scale: usize, goes: Goes, threads: usize, grain: f32) -> Picture {
        self.finish_with(self.sheets(goes).iter().map(|sheet| net.run(sheet, goes, threads)).collect(), scale, goes, grain)
    }
}

fn place(at: i32, size: i32, goes: bool) -> Option<i32> {
    if goes { Some(at.rem_euclid(size)) } else { (0..size).contains(&at).then_some(at) }
}

fn byte(number: f32) -> u8 {
    (number * 255.0 + 0.5) as u8
}

/// A net shifts colours a little. What a few points have in the mean has to be as before, and no point may leave the colours around it by much. Single points may differ: there lie the squares of the old packing.
fn keep_mean(mut large: Sheet, small: &Sheet, goes: Goes, grain: f32) -> Sheet {
    let scale = large.width / small.width;
    let mean = plain::smaller(&large, scale);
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
    let off = plain::bicubic(&even, scale, goes);
    let [least, most] = plain::limits(small, goes);
    for y in 0..large.height {
        for x in 0..large.width {
            let (least, most) = (least.point(x / scale, y / scale), most.point(x / scale, y / scale));
            for (c, number) in large.point_mut(x, y).iter_mut().enumerate() {
                let more = 0.008 + 0.2 * (most[c] - least[c]); // What is plain stays plain.
                *number = (*number + off.point(x, y)[c]).clamp((least[c] - more).max(0.0), (most[c] + more).min(1.0));
            }
        }
    }
    large
}
