//! A line through the colours of 4 by 4 points: what BC7 and ASTC keep of them in 16 bytes, its two ends and how far along it each point lies.

pub type Four = [f32; 4];
type Part = [f32; 16];

/// Red, green, blue and how much hides what is behind, each of all points together, so that the processor takes four of them at once
pub struct Points {
    parts: [Part; 4],
    pub is_opaque: bool,
}

fn sum(numbers: Part) -> f32 {
    let mut four = [0.0; 4];
    for row in numbers.as_chunks::<4>().0 {
        for i in 0..4 {
            four[i] += row[i];
        }
    }
    four[0] + four[1] + four[2] + four[3]
}
fn each(number: impl Fn(usize) -> f32) -> Part {
    let mut all = [0.0; 16];
    for (i, to) in all.iter_mut().enumerate() {
        *to = number(i);
    }
    all
}
fn dot(a: &Four, b: &Four) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
}

impl Points {
    pub fn new(points: &[[u8; 4]; 16]) -> Points {
        let mut parts = [[0.0; 16]; 4];
        for (i, point) in points.iter().enumerate() {
            for c in 0..4 {
                parts[c][i] = point[c] as f32;
            }
        }
        Points { parts, is_opaque: points.iter().all(|point| point[3] == 255) }
    }

    /// Goes through the mean, the way in which the points differ most, and as far as they do.
    fn line(&self) -> [Four; 2] {
        let mean: Four = std::array::from_fn(|c| sum(self.parts[c]) / 16.0);
        let away: [Part; 4] = std::array::from_fn(|c| each(|i| self.parts[c][i] - mean[c]));
        let mut spread = [[0.0; 4]; 4];
        let most = if self.is_opaque { 3 } else { 4 };
        for a in 0..most {
            for b in a..most {
                spread[a][b] = sum(each(|i| away[a][i] * away[b][i]));
                spread[b][a] = spread[a][b];
            }
        }
        let widest = (0..4).max_by(|&a, &b| spread[a][a].total_cmp(&spread[b][b])).unwrap();
        let mut way = spread[widest];
        for _ in 0..4 {
            let next: Four = std::array::from_fn(|c| dot(&spread[c], &way));
            let long = next.iter().fold(0.0f32, |most, part| most.max(part.abs()));
            if long < 1e-6 {
                return [mean, mean];
            }
            way = next.map(|part| part / long);
        }
        let long = dot(&way, &way);
        let along = each(|i| (away[0][i] * way[0] + away[1][i] * way[1] + away[2][i] * way[2] + away[3][i] * way[3]) / long);
        let (least, most) = along.iter().fold((f32::MAX, f32::MIN), |(least, most), &at| (least.min(at), most.max(at)));
        [least, most].map(|at| std::array::from_fn(|c| mean[c] + way[c] * at))
    }

    /// The step of each point between these ends, from 0 to `last`, and how far off that is in all
    fn steps(&self, [a, b]: &[Four; 2], last: f32) -> (Part, f32) {
        let line: Four = std::array::from_fn(|c| b[c] - a[c]);
        let long = dot(&line, &line).max(1e-6);
        let parts = &self.parts;
        let steps = each(|i| {
            let along = (parts[0][i] - a[0]) * line[0] + (parts[1][i] - a[1]) * line[1] + (parts[2][i] - a[2]) * line[2] + (parts[3][i] - a[3]) * line[3];
            let step = along / long * last + 0.5;
            // As whole numbers, and none beyond the ends
            (if step > last {
                last
            } else if step > 0.0 {
                step
            } else {
                0.0
            }) as i32 as f32
        });
        let off = each(|i| {
            let there = steps[i] / last;
            let apart = |c: usize| parts[c][i] - a[c] - there * line[c];
            let (r, g, b, a) = (apart(0), apart(1), apart(2), apart(3));
            r * r + g * g + b * b + a * a
        });
        (steps, sum(off))
    }

    /// The two ends that suit these steps best
    fn ends(&self, steps: &Part, last: f32) -> Option<[Four; 2]> {
        let there = each(|i| steps[i] / last);
        let rest = each(|i| 1.0 - there[i]);
        let product = |a: &Part, b: &Part| sum(each(|i| a[i] * b[i]));
        let (aa, ab, bb) = (product(&rest, &rest), product(&rest, &there), product(&there, &there));
        let whole = aa * bb - ab * ab;
        if whole < 1e-4 {
            return None;
        }
        let [to_a, to_b]: [Four; 2] = [&rest, &there].map(|share| std::array::from_fn(|c| product(share, &self.parts[c])));
        let end = |own: Four, other: Four, squares: f32| -> Four { std::array::from_fn(|c| ((own[c] * squares - other[c] * ab) / whole).clamp(0.0, 255.0)) };
        Some([end(to_a, to_b, bb), end(to_b, to_a, aa)])
    }

    /// The two ends as a block has them, and the step of each point between them, from 0 to `last`. `round` says what a block makes of an end: how it writes it, and which colour that is.
    pub fn fit<End: Copy>(&self, last: u8, round: impl Fn(&Four) -> (End, Four)) -> ([End; 2], [u8; 16]) {
        let last = last as f32;
        let tried = |ends: &[Four; 2]| {
            let [(first, a), (second, b)] = [round(&ends[0]), round(&ends[1])];
            let (steps, off) = self.steps(&[a, b], last);
            ([first, second], steps, off)
        };
        let mut best = tried(&self.line());
        for _ in 0..2 {
            let Some(ends) = self.ends(&best.1, last).filter(|_| best.2 > 0.0) else { break };
            let next = tried(&ends);
            if next.2 >= best.2 {
                break;
            }
            best = next;
        }
        (best.0, best.1.map(|step| step as u8))
    }
}
