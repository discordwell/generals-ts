//! Packs two numbers of each point into blocks of BC5, 16 bytes for 4 by 4 points: each of the two has its own least and most and eight steps from one to the other. What is no colour, and whose numbers do not go together, comes out
//! of it near to what it was, where BC7 lays one line through all four of them.

/// Of one number: BC4
fn half(values: [u8; 16]) -> u64 {
    let (least, most) = values.iter().fold((255, 0), |(least, most), &value| (value.min(least), value.max(most)));
    let far = (most - least) as u32;
    // The first step is the most, the second the least, and the six others lie between them. With both the same the block has another meaning, in which the first one is that value too.
    let steps = values.iter().enumerate().map(|(i, &value)| {
        let step = if far == 0 { 0 } else { ((most - value) as u32 * 14 + far) / (2 * far) };
        (match step {
            0 => 0,
            7 => 1,
            step => step as u64 + 1,
        }) << (3 * i)
    });
    most as u64 | (least as u64) << 8 | steps.sum::<u64>() << 16
}

/// The numbers `first` and `first + 1` of each point
pub fn pack(points: &[[u8; 4]; 16], first: usize) -> [u8; 16] {
    let of = |part: usize| half(points.map(|point| point[part])) as u128;
    (of(first) | of(first + 1) << 64).to_le_bytes()
}

/// What a card makes of a block
pub fn unpack(block: &[u8; 16]) -> [[u8; 2]; 16] {
    let block = u128::from_le_bytes(*block);
    let parts = [block as u64, (block >> 64) as u64].map(|half| {
        let (a, b) = (half as u32 & 255, half as u32 >> 8 & 255);
        std::array::from_fn::<u8, 16, _>(|i| match half >> (16 + 3 * i) & 7 {
            0 => a as u8,
            1 => b as u8,
            k => (((8 - k as u32) * a + (k as u32 - 1) * b) as f32 / 7.0).round() as u8,
        })
    });
    std::array::from_fn(|i| [parts[0][i], parts[1][i]])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn two_numbers_there_and_back() {
        let uneven: [[u8; 4]; 16] = std::array::from_fn(|i| [0, 3, (i * 37 % 64) as u8 + 90, 200 - (i * 53 % 128) as u8]);
        for (points, off) in [([[9, 9, 128, 77]; 16], 0), (uneven, 10)] {
            for (point, back) in points.iter().zip(unpack(&pack(&points, 2))) {
                assert!(point[2].abs_diff(back[0]) <= off && point[3].abs_diff(back[1]) <= off, "{point:?} {back:?}");
            }
        }
    }
}
