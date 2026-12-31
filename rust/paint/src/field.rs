//! A square of numbers whose sides fit each other: what leaves on the right comes in on the left.

/// Dice that always fall the same.
#[derive(Clone)]
pub struct Dice(u64);
impl Dice {
    pub fn new(seed: u32) -> Dice {
        Dice(seed as u64 ^ 0x9e37_79b9_7f4a_7c15)
    }
    pub fn throw(&mut self) -> u32 {
        self.0 = self.0.wrapping_add(0x9e37_79b9_7f4a_7c15);
        let mut k = self.0;
        k = (k ^ k >> 30).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        k = (k ^ k >> 27).wrapping_mul(0x94d0_49bb_1331_11eb);
        (k ^ k >> 31) as u32
    }
    /// From 0 to 1
    pub fn part(&mut self) -> f32 {
        (self.throw() >> 8) as f32 / (1 << 24) as f32
    }
    pub fn between(&mut self, least: f32, most: f32) -> f32 {
        least + (most - least) * self.part()
    }
    /// Many near `least`, few near `most`: each size has as many of twice its size beside it as `steep` says, 2 for stones that broke by chance.
    pub fn size(&mut self, least: f32, most: f32, steep: f32) -> f32 {
        let [a, b] = [least, most].map(|k| k.powf(-steep));
        (a + (b - a) * self.part()).powf(-1.0 / steep)
    }
}

/// A number from 0 to 1 for two others
pub fn hash(x: u32, y: u32, seed: u32) -> f32 {
    let mut k = x.wrapping_mul(0x8da6_b343) ^ y.wrapping_mul(0xd816_3841) ^ seed.wrapping_mul(0xcb1a_b31f);
    k = (k ^ k >> 15).wrapping_mul(0x2c1b_3c6d);
    k = (k ^ k >> 12).wrapping_mul(0x297a_2d39);
    ((k ^ k >> 15) >> 8) as f32 / (1 << 24) as f32
}

pub fn smooth(least: f32, most: f32, k: f32) -> f32 {
    let k = ((k - least) / (most - least)).clamp(0.0, 1.0);
    k * k * (3.0 - 2.0 * k)
}

pub fn mix(a: f32, b: f32, k: f32) -> f32 {
    a + (b - a) * k
}

#[derive(Clone)]
pub struct Field {
    /// A power of two
    pub size: usize,
    pub points: Vec<f32>,
}

/// To which seed each point lies nearest, how far that and the next one are, in seeds
pub struct Cells {
    pub near: Field,
    pub next: Field,
    /// A number from 0 to 1 for each seed
    pub whose: Field,
    /// From the seed to the point
    pub across: Field,
    pub along: Field,
}

impl Field {
    pub fn flat(size: usize, value: f32) -> Field {
        Field { size, points: vec![value; size * size] }
    }
    /// `of` takes the column and the row.
    pub fn of(size: usize, of: impl Fn(usize, usize) -> f32) -> Field {
        Field { size, points: (0..size * size).map(|at| of(at % size, at / size)).collect() }
    }
    pub fn map(mut self, of: impl Fn(f32) -> f32) -> Field {
        self.points.iter_mut().for_each(|k| *k = of(*k));
        self
    }
    pub fn with(mut self, other: &Field, of: impl Fn(f32, f32) -> f32) -> Field {
        self.points.iter_mut().zip(&other.points).for_each(|(k, &l)| *k = of(*k, l));
        self
    }
    pub fn plus(self, other: &Field, times: f32) -> Field {
        self.with(other, |a, b| a + times * b)
    }
    pub fn place(&self, x: i32, y: i32) -> usize {
        let last = self.size as i32 - 1;
        ((y & last) * self.size as i32 + (x & last)) as usize
    }
    pub fn at(&self, x: i32, y: i32) -> f32 {
        self.points[self.place(x, y)]
    }
    /// Between four points
    pub fn sample(&self, x: f32, y: f32) -> f32 {
        let (left, below) = (x.floor(), y.floor());
        let (u, v, x, y) = (x - left, y - below, left as i32, below as i32);
        mix(mix(self.at(x, y), self.at(x + 1, y), u), mix(self.at(x, y + 1), self.at(x + 1, y + 1), u), v)
    }
    /// Each point from where the two others say, in points
    pub fn pushed(&self, x: &Field, y: &Field, times: f32) -> Field {
        Field::of(self.size, |column, row| {
            let at = row * self.size + column;
            self.sample(column as f32 + times * x.points[at], row as f32 + times * y.points[at])
        })
    }

    /// The middle of what lies up to `radius` points around, three times: nearly a bell.
    pub fn blurred(&self, radius: usize) -> Field {
        let mut from = self.clone();
        if radius == 0 {
            return from;
        }
        let (size, last) = (self.size, self.size - 1);
        let width = 1.0 / (2 * radius + 1) as f32;
        let mut to = vec![0.0; size * size];
        for _ in 0..3 {
            for (row, line) in from.points.chunks_exact(size).enumerate() {
                let mut sum: f32 = (0..=2 * radius).map(|k| line[(k + size - radius) & last]).sum();
                for (column, &gone) in (0..size).map(|column| (column, &line[(column + size - radius) & last])) {
                    to[row * size + column] = sum * width;
                    sum += line[(column + radius + 1) & last] - gone;
                }
            }
            let mut sums = vec![0.0; size];
            for k in 0..=2 * radius {
                let line = &to[((k + size - radius) & last) * size..][..size];
                sums.iter_mut().zip(line).for_each(|(sum, k)| *sum += k);
            }
            for row in 0..size {
                from.points[row * size..][..size].iter_mut().zip(&sums).for_each(|(k, sum)| *k = sum * width);
                let (gone, new) = (((row + size - radius) & last) * size, ((row + radius + 1) & last) * size);
                for column in 0..size {
                    sums[column] += to[new + column] - to[gone + column];
                }
            }
        }
        from
    }

    /// The same with 0 in the middle and 1 as the usual distance from it
    pub fn levelled(self) -> Field {
        let count = self.points.len() as f32;
        let middle = self.points.iter().sum::<f32>() / count;
        let spread = (self.points.iter().map(|k| (k - middle) * (k - middle)).sum::<f32>() / count).sqrt();
        self.map(|k| (k - middle) / spread.max(1e-9))
    }

    /// Soft hills, about from -1 to 1, so many from one side to the other
    pub fn noise(size: usize, across: usize, seed: u32) -> Field {
        let mut points = Vec::with_capacity(size * size);
        let step = across as f32 / size as f32;
        let slope = |x: usize, y: usize| {
            let turn = std::f32::consts::TAU * hash((x % across) as u32, (y % across) as u32, seed);
            [turn.cos(), turn.sin()]
        };
        let slopes: Vec<[f32; 2]> = (0..across * across).map(|at| slope(at % across, at / across)).collect();
        let ease = |k: f32| k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
        for row in 0..size {
            let y = (row as f32 + 0.5) * step;
            let below = y as usize;
            let v = y - below as f32;
            let (low, high) = (&slopes[below % across * across..][..across], &slopes[(below + 1) % across * across..][..across]);
            let up = ease(v);
            for column in 0..size {
                let x = (column as f32 + 0.5) * step;
                let left = x as usize;
                let u = x - left as f32;
                let (left, right) = (left % across, (left + 1) % across);
                let hill = |[a, b]: [f32; 2], u: f32, v: f32| a * u + b * v;
                let low = mix(hill(low[left], u, v), hill(low[right], u - 1.0, v), ease(u));
                let high = mix(hill(high[left], u, v - 1.0), hill(high[right], u - 1.0, v - 1.0), ease(u));
                points.push(1.5 * mix(low, high, up));
            }
        }
        Field { size, points }
    }

    /// Hills on hills: each layer has twice as many as the one before, `gain` times as high.
    pub fn clouds(size: usize, across: usize, layers: u32, gain: f32, seed: u32) -> Field {
        let mut all = Field::flat(size, 0.0);
        let mut height = 1.0;
        for layer in 0..layers {
            let across = across << layer;
            if 2 * across > size {
                break;
            }
            all = all.plus(&Field::noise(size, across, seed.wrapping_add(layer * 7919)), height);
            height *= gain;
        }
        all
    }

    /// Sharp backs in place of soft hills, 0 to 1
    pub fn backs(size: usize, across: usize, layers: u32, gain: f32, seed: u32) -> Field {
        let mut all = Field::flat(size, 0.0);
        let (mut height, mut sum) = (1.0, 0.0);
        for layer in 0..layers {
            let across = across << layer;
            if 2 * across > size {
                break;
            }
            all = all.with(&Field::noise(size, across, seed.wrapping_add(layer * 6971)), |k, l| k + height * (1.0 - (l.abs() * 1.6).min(1.0)));
            sum += height;
            height *= gain;
        }
        all.map(|k| k / sum)
    }

    /// Seeds in a net of `across` by `down`, each somewhere in its own mesh; `wild` from 0 to 1 says how far from its middle. `push` moves the points, in seeds.
    pub fn cells(size: usize, across: usize, down: usize, wild: f32, seed: u32, push: Option<(&Field, &Field, f32)>) -> Cells {
        let seeds: Vec<[f32; 3]> = (0..across * down)
            .map(|at| {
                let (x, y) = ((at % across) as u32, (at / across) as u32);
                [0.5 + wild * (hash(x, y, seed) - 0.5), 0.5 + wild * (hash(x, y, seed + 1) - 0.5), hash(x, y, seed + 2)]
            })
            .collect();
        let empty = || Field::flat(size, 0.0);
        let mut cells = Cells { near: empty(), next: empty(), whose: empty(), across: empty(), along: empty() };
        for at in 0..size * size {
            let (pushed_x, pushed_y) = push.map_or((0.0, 0.0), |(x, y, times)| (times * x.points[at], times * y.points[at]));
            let x = ((at % size) as f32 + 0.5) * across as f32 / size as f32 + pushed_x;
            let y = ((at / size) as f32 + 0.5) * down as f32 / size as f32 + pushed_y;
            let (left, below) = (x.floor(), y.floor());
            let (mut near, mut next, mut whose, mut to) = (9.0f32, 9.0f32, 0.0, [0.0; 2]);
            for k in 0..9 {
                let (i, j) = ((k % 3) as f32 - 1.0, (k / 3) as f32 - 1.0);
                let [u, v, name] = seeds[(below + j).rem_euclid(down as f32) as usize % down * across + (left + i).rem_euclid(across as f32) as usize % across];
                let (dx, dy) = (x - left - i - u, y - below - j - v);
                let far = (dx * dx + dy * dy).sqrt();
                if far < near {
                    (next, near, whose, to) = (near, far, name, [dx, dy]);
                } else if far < next {
                    next = far;
                }
            }
            cells.near.points[at] = near;
            cells.next.points[at] = next;
            cells.whose.points[at] = whose;
            [cells.across.points[at], cells.along.points[at]] = to;
        }
        cells
    }
}
