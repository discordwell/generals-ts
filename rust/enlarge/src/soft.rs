//! Sharper than the player's picture, but no harsher. What makes a unit look harsh is not an edge that became narrow: it is rims beside the edges, streaks in what was a soft shine, and grain. Along a line across the picture
//! brightness goes up and down; all these steps together are the same for a wide edge and a narrow one, and more for each rim, streak and grain. So this sum may not grow by more than a little, at any place.

use crate::make::Picture;
use crate::net::{Goes, Sheet};
use crate::plain;

/// Steps of brightness that nobody calls a streak, for a point of the player's picture
const QUIET: f32 = 1.5 / 255.0;
/// So far may a point be brighter or darker than those around it in the player's picture: of their difference, and for itself.
const BEYOND: [f32; 2] = [0.05, 2.0 / 255.0];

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
    (whole(&large.colours()) + quiet) / (whole(&plain::bicubic(&source.colours(), scale, goes)) + quiet)
}

/// Where the steps are more than `most` times as large as those of the player's picture `small`, so much of that picture comes in, smoothly drawn out, that they are not.
pub fn soften(small: &Sheet, mut large: Sheet, goes: Goes, most: f32) -> Sheet {
    let scale = large.width / small.width;
    let smooth = plain::bicubic(small, scale, goes);
    let [least, greatest] = plain::limits(small, goes);
    for y in 0..large.height {
        for x in 0..large.width {
            let [least, greatest] = [&least, &greatest].map(|sheet| sheet.point(x / scale, y / scale));
            for (part, number) in large.point_mut(x, y).iter_mut().enumerate() {
                let beyond = BEYOND[0] * (greatest[part] - least[part]) + BEYOND[1];
                *number = number.clamp(least[part] - beyond, greatest[part] + beyond);
            }
        }
    }
    let [is, was] = [&large, &smooth].map(|sheet| steps(sheet, scale, goes));
    let mut shares = Sheet::new(small.width, small.height, 1);
    for y in 0..small.height {
        for x in 0..small.width {
            let [is, was] = [is.point(x, y)[0], was.point(x, y)[0]];
            // The steps of a mixture are at most the mixture of the steps.
            let room = (most - 1.0) * was + QUIET;
            shares.point_mut(x, y)[0] = if is - was > room { room / (is - was) } else { 1.0 };
        }
    }
    let shares = plain::bicubic(&plain::blur(&shares, goes), scale, goes);
    for y in 0..large.height {
        for x in 0..large.width {
            let share = shares.point(x, y)[0].clamp(0.0, 1.0);
            for (number, smooth) in large.point_mut(x, y).iter_mut().zip(smooth.point(x, y)) {
                *number = (smooth + share * (*number - smooth)).clamp(0.0, 1.0);
            }
        }
    }
    large
}

/// The same for a picture whose cover is made larger already. `is_mask`: the cover hides nothing. Else the colours in its holes come to no edge.
pub fn softened(source: &Picture, large: &Picture, goes: Goes, most: f32, is_mask: bool) -> Picture {
    let small = if is_mask { source.colours() } else { source.sheets(goes).pop().unwrap() };
    let mut softer = Picture::of(&soften(&small, large.colours(), goes, most));
    softer.points.iter_mut().zip(&large.points).for_each(|(to, from)| to[3] = from[3]);
    softer
}

/// `share` of the plain way comes into it, and no point leaves the colours of the nine around it in the small picture by more than a tenth of their spread. So a line is sharper than it was, and nothing bright or dark comes beside it.
pub fn mix(small: &Sheet, mut large: Sheet, goes: Goes, share: f32) -> Sheet {
    let scale = large.width / small.width;
    let (plain, [least, most]) = (plain::bicubic(small, scale, goes), plain::limits(small, goes));
    for y in 0..large.height {
        for x in 0..large.width {
            let [plain, least, most] = [plain.point(x, y), least.point(x / scale, y / scale), most.point(x / scale, y / scale)];
            for (part, number) in large.point_mut(x, y).iter_mut().enumerate() {
                let more = 0.008 + 0.1 * (most[part] - least[part]);
                *number = (*number + share * (plain[part] - *number)).clamp((least[part] - more).max(0.0), (most[part] + more).min(1.0));
            }
        }
    }
    large
}

/// Whether a point has nothing of the one beside it and below it, once what is wide is taken away: `looks_sharpened` of rust/nets
pub fn is_dotted(small: &Sheet) -> bool {
    let wide = (0..9).fold(small.clone(), |wide, _| plain::blur(&wide, [true; 2]));
    let fine = |x: usize, y: usize| {
        std::array::from_fn::<f32, 3, _>(|part| small.point(x % small.width, y % small.height)[part] - wide.point(x % small.width, y % small.height)[part])
    };
    let alike = |right: usize, down: usize| {
        let pairs = (0..small.width * small.height).map(|at| (at % small.width, at / small.width));
        pairs.map(|(x, y)| fine(x, y).iter().zip(fine(x + right, y + down)).map(|(a, b)| a * b).sum::<f32>()).sum::<f32>()
    };
    alike(1, 0) + alike(0, 1) < 0.6 * alike(0, 0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_rim_beside_a_line_goes_and_the_line_stays() {
        // Grey with a dark line, which a net has given white rims
        let small = Picture { width: 8, height: 8, points: (0..64).map(|i| if i % 8 == 4 { [20, 20, 20, 255] } else { [120, 120, 120, 9] }).collect() };
        let line = |x: usize| {
            if (16..20).contains(&x) {
                20
            } else if (14..22).contains(&x) {
                255
            } else {
                120
            }
        };
        let large = Picture { width: 32, height: 32, points: (0..1024).map(|i| [line(i % 32); 3]).map(|[r, g, b]| [r, g, b, 255]).collect() };
        let large = Picture::of(&mix(&small.colours(), large.colours(), [false; 2], 0.25));
        let row = &large.points[512..544];
        assert!(row.iter().all(|point| point[0] <= 134));
        assert!(row[16..20].iter().all(|point| point[0] < 60));
        assert!(row[..8].iter().all(|point| (115..=125).contains(&point[0])));
    }

    fn grey(width: usize, height: usize, brightness: impl Fn(usize, usize) -> u8) -> Picture {
        let points = (0..width * height).map(|at| [brightness(at % width, at / width); 3]).map(|[r, g, b]| [r, g, b, 255]).collect();
        Picture { width, height, points }
    }

    #[test]
    fn a_narrow_edge_stays_and_a_streak_goes() {
        let source = grey(16, 16, |x, _| if x < 8 { 60 } else { 140 });
        let edge = grey(64, 64, |x, _| if x < 32 { 60 } else { 140 });
        let kept = softened(&source, &edge, [false; 2], 1.1, false);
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
        let soft = softened(&source, &grey(64, 64, streak), [false; 2], 1.1, false);
        assert!(soft.points.iter().enumerate().all(|(at, point)| at % 64 >= 28 || point[0] < 66));
    }
}
