//! Packs points into blocks of BC7, 16 bytes for 4 by 4 of them. Of its eight modes only the sixth is written: one line through the colours with 16 steps, and see-through as a fourth part beside the colours. A picture that
//! was made larger is smooth within four points, so this line comes near all of them.

const STEPS: [i32; 16] = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64];

type Four = [f32; 4];

fn sum(list: impl Iterator<Item = f32>) -> f32 {
    list.fold(0.0, |sum, one| sum + one)
}
fn dot(a: &Four, b: &Four) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
}

/// The end of a line as the block has it: seven bits for each part, and a last one for all four
fn round_end(end: &Four, is_opaque: bool) -> ([i32; 4], i32) {
    let with = |last: i32| {
        let parts: [i32; 4] = std::array::from_fn(|c| (((end[c] - last as f32) / 2.0).round() as i32).clamp(0, 127));
        let off = sum((0..4).map(|c| (end[c] - (2 * parts[c] + last) as f32).powi(2)));
        (off, parts, last)
    };
    let (one, zero) = (with(1), with(0));
    // What nobody can see through stays so.
    let (_, parts, last) = if is_opaque || one.0 <= zero.0 { one } else { zero };
    (parts, last)
}

pub fn pack(points: &[[u8; 4]; 16]) -> [u8; 16] {
    let from: [Four; 16] = points.map(|point| point.map(|part| part as f32));
    let is_opaque = points.iter().all(|point| point[3] == 255);
    let mean: Four = std::array::from_fn(|c| sum(from.iter().map(|point| point[c])) / 16.0);
    let away: [Four; 16] = from.map(|point| std::array::from_fn(|c| point[c] - mean[c]));

    // The way in which the points differ most
    let mut spread = [[0.0; 4]; 4];
    for point in &away {
        for a in 0..4 {
            for b in 0..4 {
                spread[a][b] += point[a] * point[b];
            }
        }
    }
    let widest = (0..4).max_by(|&a, &b| spread[a][a].total_cmp(&spread[b][b])).unwrap();
    let mut way = spread[widest];
    for _ in 0..6 {
        let next: Four = std::array::from_fn(|c| dot(&spread[c], &way));
        let long = next.iter().fold(0.0f32, |most, part| most.max(part.abs()));
        if long < 1e-6 {
            break;
        }
        way = next.map(|part| part / long);
    }
    let long = dot(&way, &way);
    let (mut low, mut high) = (mean, mean);
    if long > 1e-6 {
        let along = away.map(|point| dot(&point, &way) / long);
        let (least, most) = along.iter().fold((f32::MAX, f32::MIN), |(least, most), &at| (least.min(at), most.max(at)));
        low = std::array::from_fn(|c| mean[c] + way[c] * least);
        high = std::array::from_fn(|c| mean[c] + way[c] * most);
    }

    let mut best = (f32::MAX, [([0; 4], 0); 2], [0usize; 16]);
    for _ in 0..3 {
        let ends = [round_end(&low, is_opaque), round_end(&high, is_opaque)];
        let [a, b]: [Four; 2] = ends.map(|(parts, last)| parts.map(|part| (2 * part + last) as f32));
        let line: Four = std::array::from_fn(|c| b[c] - a[c]);
        let long = dot(&line, &line);
        let mut off = 0.0;
        let steps: [usize; 16] = std::array::from_fn(|i| {
            let point: Four = std::array::from_fn(|c| from[i][c] - a[c]);
            let at = if long > 0.0 { (dot(&point, &line) / long).clamp(0.0, 1.0) } else { 0.0 };
            // The steps lie nearly even.
            let near = (at * 15.0 + 0.5) as usize;
            let far = |step: usize| (STEPS[step] as f32 / 64.0 - at).abs();
            let step = (near.saturating_sub(1)..=(near + 1).min(15)).min_by(|&a, &b| far(a).total_cmp(&far(b))).unwrap();
            let there = STEPS[step] as f32 / 64.0;
            off += sum((0..4).map(|c| (point[c] - there * line[c]).powi(2)));
            step
        });
        if off < best.0 {
            best = (off, ends, steps);
        }
        // The two ends that suit these steps best
        let (mut aa, mut ab, mut bb) = (0.0, 0.0, 0.0);
        let (mut to_a, mut to_b) = ([0.0; 4], [0.0; 4]);
        for (point, &step) in from.iter().zip(&steps) {
            let t = STEPS[step] as f32 / 64.0;
            aa += (1.0 - t) * (1.0 - t);
            ab += (1.0 - t) * t;
            bb += t * t;
            for c in 0..4 {
                to_a[c] += (1.0 - t) * point[c];
                to_b[c] += t * point[c];
            }
        }
        let whole = aa * bb - ab * ab;
        if off == 0.0 || whole < 1e-4 {
            break;
        }
        low = std::array::from_fn(|c| ((to_a[c] * bb - to_b[c] * ab) / whole).clamp(0.0, 255.0));
        high = std::array::from_fn(|c| ((to_b[c] * aa - to_a[c] * ab) / whole).clamp(0.0, 255.0));
    }

    let (_, mut ends, mut steps) = best;
    // The first step has no room for its highest bit.
    if steps[0] >= 8 {
        ends.swap(0, 1);
        steps = steps.map(|step| 15 - step);
    }
    let (mut block, mut at) = (1u128 << 6, 7);
    let mut put = |value: u128, bits: u32| {
        block |= value << at;
        at += bits;
    };
    for c in 0..4 {
        put(ends[0].0[c] as u128, 7);
        put(ends[1].0[c] as u128, 7);
    }
    put(ends[0].1 as u128, 1);
    put(ends[1].1 as u128, 1);
    for (i, &step) in steps.iter().enumerate() {
        put(step as u128, if i == 0 { 3 } else { 4 });
    }
    block.to_le_bytes()
}

/// What a card makes of a block that `pack` has written, for whoever wants to know how near it is.
pub fn unpack(block: &[u8; 16]) -> [[u8; 4]; 16] {
    let block = u128::from_le_bytes(*block);
    let part = |at: usize| (block >> at & 127) as i32;
    let end = |which: usize| -> [i32; 4] { std::array::from_fn(|c| 2 * part(7 + 14 * c + 7 * which) + (block >> (63 + which) & 1) as i32) };
    let (a, b) = (end(0), end(1));
    std::array::from_fn(|i| {
        let step = STEPS[if i == 0 { block >> 65 & 7 } else { block >> (64 + 4 * i) & 15 } as usize];
        std::array::from_fn(|c| ((a[c] * (64 - step) + b[c] * step + 32) >> 6) as u8)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_block_there_and_back() {
        let smooth: [[u8; 4]; 16] = std::array::from_fn(|i| [40 + 9 * i as u8, 200 - 5 * i as u8, 90 + 2 * i as u8, 255]);
        let holes: [[u8; 4]; 16] = std::array::from_fn(|i| [90, 120, 60, if i % 4 < 2 { 0 } else { 255 }]);
        for points in [smooth, holes, [[13, 77, 200, 255]; 16], [[0; 4]; 16]] {
            let back = unpack(&pack(&points));
            for (a, b) in points.iter().flatten().zip(back.iter().flatten()) {
                assert!(a.abs_diff(*b) <= 2, "{points:?} {back:?}");
            }
        }
    }
}
