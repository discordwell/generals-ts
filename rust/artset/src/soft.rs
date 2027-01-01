//! Sharper than the player's picture, but no harsher. What makes a unit look harsh is not an edge that became narrow: it is rims beside the edges, streaks in what was a soft shine, and grain. Along a line across the picture
//! brightness goes up and down; all these steps together are the same for a wide edge and a narrow one, and more for each rim, streak and grain. So this sum may not grow by more than a little, at any place.

use enlarge::make::Picture;
use enlarge::net::{Goes, Sheet};
use enlarge::plain;

/// Steps of brightness that nobody calls a streak, of 255, for a point of the player's picture
const QUIET: f32 = 1.5;
/// So far may a point be brighter or darker than those around it in the player's picture: of their difference, and of 255.
const BEYOND: [f32; 2] = [0.05, 2.0];

fn light(sheet: &Sheet, x: usize, y: usize) -> f32 {
    let [r, g, b] = sheet.point(x, y) else { unreachable!() };
    0.3 * r + 0.6 * g + 0.1 * b
}

/// The sum of the steps across and down within each point of the player's picture, `scale` times as large, for one line of points; with what lies around it
fn steps(large: &Sheet, scale: usize, goes: Goes) -> Sheet {
    let (width, height) = (large.width, large.height);
    let mut sums = Sheet::new(width / scale, height / scale, 1);
    for y in 0..height {
        for x in 0..width {
            let here = light(large, x, y);
            let across = (x + 1 < width || goes[0]).then(|| (light(large, (x + 1) % width, y) - here).abs());
            let down = (y + 1 < height || goes[1]).then(|| (light(large, x, (y + 1) % height) - here).abs());
            sums.point_mut(x / scale, y / scale)[0] += (across.unwrap_or(0.0) + down.unwrap_or(0.0)) / (2 * scale) as f32;
        }
    }
    (0..2).fold(sums, |sums, _| plain::blur(&sums, goes))
}

/// How much more the brightness goes up and down than in the player's picture drawn as large: 1 is as much.
pub fn harshness(source: &Picture, large: &Picture, goes: Goes) -> f32 {
    let scale = large.width / source.width;
    let whole = |sheet: &Sheet| {
        let steps = steps(sheet, scale, goes);
        let seen = (0..source.points.len()).filter(|&at| source.points[at][3] > 16);
        seen.map(|at| steps.point(at % source.width, at / source.width)[0]).sum::<f32>()
    };
    let quiet = QUIET * source.points.len() as f32;
    (whole(&colours(large)) + quiet) / (whole(&plain::bicubic(&colours(source), scale, goes)) + quiet)
}

fn colours(picture: &Picture) -> Sheet {
    let mut sheet = Sheet::new(picture.width, picture.height, 3);
    for (at, point) in picture.points.iter().enumerate() {
        sheet.point_mut(at % picture.width, at / picture.width).iter_mut().zip(point).for_each(|(to, number)| *to = *number as f32);
    }
    sheet
}

/// Where the steps are more than `most` times as large as those of the player's picture, so much of that picture comes in, smoothly drawn out, that they are not.
pub fn soften(source: &Picture, large: Picture, goes: Goes, most: f32) -> Picture {
    let scale = large.width / source.width;
    let small = colours(source);
    let smooth = plain::bicubic(&small, scale, goes);
    let [least, greatest] = plain::limits(&small, goes);
    let mut sharp = colours(&large);
    for y in 0..large.height {
        for x in 0..large.width {
            let [least, greatest] = [&least, &greatest].map(|sheet| sheet.point(x / scale, y / scale));
            for (part, number) in sharp.point_mut(x, y).iter_mut().enumerate() {
                let beyond = BEYOND[0] * (greatest[part] - least[part]) + BEYOND[1];
                *number = number.clamp(least[part] - beyond, greatest[part] + beyond);
            }
        }
    }
    let [is, was] = [&sharp, &smooth].map(|sheet| steps(sheet, scale, goes));
    let mut shares = Sheet::new(source.width, source.height, 1);
    for at in 0..source.points.len() {
        let (x, y) = (at % source.width, at / source.width);
        let [is, was] = [is.point(x, y)[0], was.point(x, y)[0]];
        // The steps of a mixture are at most the mixture of the steps.
        let room = (most - 1.0) * was + QUIET;
        shares.point_mut(x, y)[0] = if is - was > room { room / (is - was) } else { 1.0 };
    }
    let shares = plain::bicubic(&plain::blur(&shares, goes), scale, goes);
    let mut points = large.points;
    for (at, point) in points.iter_mut().enumerate() {
        let (x, y) = (at % large.width, at / large.width);
        let share = shares.point(x, y)[0].clamp(0.0, 1.0);
        for (part, number) in point.iter_mut().take(3).enumerate() {
            *number = (smooth.point(x, y)[part] + share * (sharp.point(x, y)[part] - smooth.point(x, y)[part]) + 0.5).clamp(0.0, 255.0) as u8;
        }
    }
    Picture { width: large.width, height: large.height, points }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn grey(width: usize, height: usize, brightness: impl Fn(usize, usize) -> u8) -> Picture {
        let points = (0..width * height).map(|at| [brightness(at % width, at / width); 3]).map(|[r, g, b]| [r, g, b, 255]).collect();
        Picture { width, height, points }
    }

    #[test]
    fn a_narrow_edge_stays_and_a_streak_goes() {
        let source = grey(16, 16, |x, _| if x < 8 { 60 } else { 140 });
        let edge = grey(64, 64, |x, _| if x < 32 { 60 } else { 140 });
        let kept = soften(&source, grey(64, 64, |x, _| if x < 32 { 60 } else { 140 }), [false; 2], 1.1);
        assert!(harshness(&source, &edge, [false; 2]) < 1.05);
        assert!(kept.points.iter().zip(&edge.points).all(|(a, b)| a[0].abs_diff(b[0]) <= 2));

        let streak = |x, _| {
            if x == 12 || x == 13 {
                240
            } else if x < 32 {
                60
            } else {
                140
            }
        };
        assert!(harshness(&source, &grey(64, 64, streak), [false; 2]) > 2.0);
        let soft = soften(&source, grey(64, 64, streak), [false; 2], 1.1);
        assert!(soft.points.iter().enumerate().all(|(at, point)| at % 64 >= 28 || point[0] < 66));
    }
}
