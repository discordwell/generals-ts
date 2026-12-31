//! A strip to look at for each picture: whole before and after, then its middle before and after.

use enlarge::make::Picture;

const SIDE: usize = 256;

/// The part of the picture that begins at `from` and is `side` points long and high, as large as a square of the strip: between points where it is made larger, the mean of all below where smaller. What one sees through lies
/// on grey squares.
fn seen(picture: &Picture, from: [f32; 2], side: f32, at: [usize; 2]) -> [u8; 4] {
    let step = side / SIDE as f32;
    let count = (step.ceil() as usize).max(1);
    let back = if (at[0] / 16 + at[1] / 16).is_multiple_of(2) { 96.0 } else { 136.0 };
    let mut sum = [0.0; 3];
    for j in 0..count {
        for i in 0..count {
            let [x, y] = [(0, i), (1, j)].map(|(axis, part)| from[axis] + (at[axis] as f32 + (part as f32 + 0.5) / count as f32) * step - 0.5);
            let [right, below] = [x - x.floor(), y - y.floor()];
            for (k, share) in [(1.0 - right) * (1.0 - below), right * (1.0 - below), (1.0 - right) * below, right * below].into_iter().enumerate() {
                let (x, y) = (x.floor() as i32 + (k & 1) as i32, y.floor() as i32 + (k >> 1) as i32);
                let is_inside = x <= picture.width as i32 && y <= picture.height as i32;
                let [x, y] = [x.clamp(0, picture.width as i32 - 1), y.clamp(0, picture.height as i32 - 1)];
                let [r, g, b, a] = if is_inside { picture.points[y as usize * picture.width + x as usize] } else { [20, 20, 40, 255] };
                let cover = a as f32 / 255.0;
                for (sum, part) in sum.iter_mut().zip([r, g, b]) {
                    *sum += share * (part as f32 * cover + back * (1.0 - cover)) / (count * count) as f32;
                }
            }
        }
    }
    let [r, g, b] = sum.map(|part| (part + 0.5) as u8);
    [r, g, b, 255]
}

pub fn strip(before: &Picture, after: &Picture, scale: usize) -> Picture {
    let whole = before.width.max(before.height) as f32;
    // Four of the strip's points for each point of before
    let part = (SIDE / 4) as f32;
    let middle = [before.width, before.height].map(|size| ((size as f32 - part) / 2.0).floor().max(0.0));
    let scale = scale as f32;
    let views = [(before, [0.0; 2], whole), (after, [0.0; 2], whole * scale), (before, middle, part), (after, middle.map(|at| at * scale), part * scale)];
    let points = (0..SIDE * SIDE * 4).map(|at| {
        let (picture, from, side) = views[at / SIDE % 4];
        seen(picture, from, side, [at % SIDE, at / (4 * SIDE)])
    });
    Picture { width: 4 * SIDE, height: SIDE, points: points.collect() }
}
