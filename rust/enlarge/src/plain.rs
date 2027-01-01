//! Making a picture larger without a net.

use crate::net::{Goes, Sheet};

/// Reads beyond the edges too.
struct Around<'a> {
    sheet: &'a Sheet,
    goes: Goes,
}
impl Around<'_> {
    fn place(at: i32, size: usize, goes: bool) -> usize {
        (if goes { at.rem_euclid(size as i32) } else { at.clamp(0, size as i32 - 1) }) as usize
    }
    fn at(&self, x: i32, y: i32) -> &[f32] {
        self.sheet.point(Self::place(x, self.sheet.width, self.goes[0]), Self::place(y, self.sheet.height, self.goes[1]))
    }
}

/// Keys' cubic, for the place `t` between the second and the third of four
fn cubic(t: f32) -> [f32; 4] {
    let a = -0.5;
    let near = |x: f32| ((a + 2.0) * x - (a + 3.0)) * x * x + 1.0;
    let far = |x: f32| (((x - 5.0) * x + 8.0) * x - 4.0) * a;
    [far(1.0 + t), near(t), near(1.0 - t), far(2.0 - t)]
}

pub fn bicubic(from: &Sheet, scale: usize, goes: Goes) -> Sheet {
    let mut to = Sheet::new(from.width * scale, from.height * scale, from.depth);
    for y in 0..to.height {
        for x in 0..to.width {
            let point = bicubic_at(from, scale, goes, x, y);
            to.point_mut(x, y).copy_from_slice(&point[..from.depth]);
        }
    }
    to
}
/// One point of it, for whoever needs no more at a time
pub fn bicubic_at(from: &Sheet, scale: usize, goes: Goes, x: usize, y: usize) -> [f32; 4] {
    let around = Around { sheet: from, goes };
    let [fx, fy] = [x, y].map(|at| (at as f32 + 0.5) / scale as f32 - 0.5);
    let [wx, wy] = [fx, fy].map(|at| cubic(at - at.floor()));
    let mut sum = [0.0; 4];
    for (j, wy) in wy.iter().enumerate() {
        for (i, wx) in wx.iter().enumerate() {
            let point = around.at(fx.floor() as i32 - 1 + i as i32, fy.floor() as i32 - 1 + j as i32);
            sum.iter_mut().zip(point).for_each(|(sum, number)| *sum += wx * wy * number);
        }
    }
    sum
}

/// The mean of `by` times `by` points
pub fn smaller(from: &Sheet, by: usize) -> Sheet {
    let mut to = Sheet::new((from.width / by).max(1), (from.height / by).max(1), from.depth);
    let part = 1.0 / (by * by) as f32;
    for y in 0..to.height {
        for x in 0..to.width {
            for j in 0..by {
                for i in 0..by {
                    let point = from.point((x * by + i).min(from.width - 1), (y * by + j).min(from.height - 1));
                    to.point_mut(x, y).iter_mut().zip(point).for_each(|(sum, number)| *sum += part * number);
                }
            }
        }
    }
    to
}

/// Twice as large along the edges: directional cubic convolution (Dengwen Zhou, 2012). First the points in the middle of four, then those between two.
pub fn along_edges(from: &Sheet, goes: Goes) -> Sheet {
    let (width, height, depth) = (2 * from.width, 2 * from.height, from.depth);
    let mut to = Sheet::new(width, height, depth);
    for y in 0..from.height {
        for x in 0..from.width {
            to.point_mut(2 * x, 2 * y).copy_from_slice(from.point(x, y));
        }
    }
    let light = |point: &[f32]| point.iter().zip([0.3, 0.6, 0.1, 0.0]).map(|(a, b)| a * b).sum::<f32>();
    let blend = |sums: [f32; 2], ways: [[&[f32]; 4]; 2]| {
        let along = |way: &[&[f32]; 4], c: usize| (9.0 * (way[1][c] + way[2][c]) - way[0][c] - way[3][c]) / 16.0;
        let [a, b] = sums;
        let weight = if 100.0 * (1.0 / 255.0 + a) > 115.0 * (1.0 / 255.0 + b) {
            0.0
        } else if 100.0 * (1.0 / 255.0 + b) > 115.0 * (1.0 / 255.0 + a) {
            1.0
        } else {
            let [a, b] = [a, b].map(|sum| 1.0 / (1.0 + (255.0 * sum).powi(5)));
            if a + b > 0.0 { a / (a + b) } else { 0.5 }
        };
        std::array::from_fn::<f32, 4, _>(|c| if c < depth { weight * along(&ways[0], c) + (1.0 - weight) * along(&ways[1], c) } else { 0.0 })
    };
    let around = Around { sheet: from, goes };
    let mut middles = Vec::with_capacity(from.width * from.height * depth);
    for y in 0..from.height as i32 {
        for x in 0..from.width as i32 {
            // Along each of the two diagonals: how much changes in the nine pairs around it
            let mut sums = [0.0; 2];
            for j in -1..=1 {
                for i in -1..=1 {
                    sums[0] += (light(around.at(x + i, y + j)) - light(around.at(x + i + 1, y + j + 1))).abs();
                    sums[1] += (light(around.at(x + i + 1, y + j)) - light(around.at(x + i, y + j + 1))).abs();
                }
            }
            let down = std::array::from_fn(|k| around.at(x - 1 + k as i32, y - 1 + k as i32));
            let up = std::array::from_fn(|k| around.at(x + 2 - k as i32, y - 1 + k as i32));
            middles.extend_from_slice(&blend(sums, [down, up])[..depth]);
        }
    }
    for (i, middle) in middles.chunks_exact(depth).enumerate() {
        to.point_mut(2 * (i % from.width) + 1, 2 * (i / from.width) + 1).copy_from_slice(middle);
    }
    drop(middles);
    let around = Around { sheet: &to, goes };
    let mut rest = Vec::with_capacity(2 * from.width * from.height * depth);
    for y in 0..height as i32 {
        for x in ((y + 1) % 2..width as i32).step_by(2) {
            // Across and down, on the points that are there
            let mut sums = [0.0; 2];
            for (i, j) in [(-1, 0), (1, 0), (0, -1), (0, 1), (-2, -1), (2, -1), (-2, 1), (2, 1), (-1, -2), (1, -2), (-1, 2), (1, 2)] {
                let here = light(around.at(x + i, y + j));
                if i < 1 {
                    sums[0] += (here - light(around.at(x + i + 2, y + j))).abs();
                }
                if j < 1 {
                    sums[1] += (here - light(around.at(x + i, y + j + 2))).abs();
                }
            }
            let across = std::array::from_fn(|k| around.at(x - 3 + 2 * k as i32, y));
            let down = std::array::from_fn(|k| around.at(x, y - 3 + 2 * k as i32));
            rest.extend_from_slice(&blend(sums, [across, down])[..depth]);
        }
    }
    for (i, point) in rest.chunks_exact(depth).enumerate() {
        let (x, y) = (i % from.width, i / from.width);
        to.point_mut(2 * x + (y + 1) % 2, y).copy_from_slice(point);
    }
    drop(rest);
    // The first point of a pair lies where the one of before lay: half a point is made up for.
    shift(&to, goes)
}

/// By a quarter of a point of before to the right and down, so that the middle stays where it was
fn shift(from: &Sheet, goes: Goes) -> Sheet {
    let around = Around { sheet: from, goes };
    let mut to = Sheet::new(from.width, from.height, from.depth);
    let weights = cubic(0.5);
    let mut half = to.clone();
    for y in 0..from.height as i32 {
        for x in 0..from.width as i32 {
            for (k, weight) in weights.iter().enumerate() {
                let point = around.at(x - 2 + k as i32, y);
                half.point_mut(x as usize, y as usize).iter_mut().zip(point).for_each(|(sum, number)| *sum += weight * number);
            }
        }
    }
    let around = Around { sheet: &half, goes };
    for y in 0..from.height as i32 {
        for x in 0..from.width as i32 {
            for (k, weight) in weights.iter().enumerate() {
                let point = around.at(x, y - 2 + k as i32);
                to.point_mut(x as usize, y as usize).iter_mut().zip(point).for_each(|(sum, number)| *sum += weight * number);
            }
        }
    }
    to
}

/// Each point takes a little from its neighbours, 1 2 1 across and down, twice.
pub fn blur(from: &Sheet, goes: Goes) -> Sheet {
    let mut now = from.clone();
    for (across, down) in [(1, 0), (0, 1), (1, 0), (0, 1)] {
        let around = Around { sheet: &now, goes };
        let mut to = Sheet::new(from.width, from.height, from.depth);
        for y in 0..from.height as i32 {
            for x in 0..from.width as i32 {
                let (one, own, two) = (around.at(x - across, y - down), around.at(x, y), around.at(x + across, y + down));
                for (c, to) in to.point_mut(x as usize, y as usize).iter_mut().enumerate() {
                    *to = 0.25 * (one[c] + two[c]) + 0.5 * own[c];
                }
            }
        }
        now = to;
    }
    now
}

/// The least and the most of 3 by 3 points
pub fn limits(from: &Sheet, goes: Goes) -> [Sheet; 2] {
    let around = Around { sheet: from, goes };
    let mut limits = [from.clone(), from.clone()];
    for y in 0..from.height as i32 {
        for x in 0..from.width as i32 {
            for (dx, dy) in [(-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1)] {
                let point = around.at(x + dx, y + dy);
                let [least, most] = &mut limits;
                least.point_mut(x as usize, y as usize).iter_mut().zip(point).for_each(|(to, number)| *to = to.min(*number));
                most.point_mut(x as usize, y as usize).iter_mut().zip(point).for_each(|(to, number)| *to = to.max(*number));
            }
        }
    }
    limits
}
