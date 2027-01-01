//! Looks at each picture that was made, whether it is still the one that it was.

use crate::list::Row;
use crate::ways;
use enlarge::make::Picture;
use enlarge::soft;

pub struct Verdict {
    pub numbers: String,
    pub faults: Vec<String>,
}

/// What the points of the picture are on the whole
struct Sums {
    /// Of the colours where they are seen
    mean: [f64; 3],
    spread: f64,
    cover: f64,
    /// What share is left where the original throws points away that are less than 0x60 there
    kept: f64,
}

/// `is_mask`: the last part hides nothing, so all colours count.
fn sums(picture: &Picture, is_mask: bool) -> Sums {
    let (mut mean, mut squares, mut weight, mut kept) = ([0.0; 3], 0.0, 1e-9, 0.0);
    let count = picture.points.len() as f64;
    for [r, g, b, a] in &picture.points {
        let share = if is_mask { 1.0 } else { *a as f64 / 255.0 };
        for (sum, part) in mean.iter_mut().zip([r, g, b]) {
            *sum += share * *part as f64;
        }
        let light = 0.3 * *r as f64 + 0.6 * *g as f64 + 0.1 * *b as f64;
        squares += share * light * light;
        weight += share;
        kept += (*a >= 0x60) as u32 as f64;
    }
    let mean = mean.map(|sum| sum / weight);
    let light = 0.3 * mean[0] + 0.6 * mean[1] + 0.1 * mean[2];
    let spread = squares / weight - light * light;
    Sums { mean, spread: if spread > 0.0 { spread.sqrt() } else { 0.0 }, cover: weight / count, kept: kept / count }
}

fn light(picture: &Picture, x: usize, y: usize) -> f64 {
    let [r, g, b, _] = picture.points[y * picture.width + x];
    0.3 * r as f64 + 0.6 * g as f64 + 0.1 * b as f64
}

/// How far the picture made as small as before is from what it was, where it is seen: 0 to 255
fn away(before: &Picture, after: &Picture, scale: usize) -> f64 {
    let (mut sum, mut weight) = (0.0, 1e-9);
    for (at, was) in before.points.iter().enumerate() {
        let (x, y) = (at % before.width * scale, at / before.width * scale);
        let mut mean = [0.0; 3];
        for j in 0..scale {
            for i in 0..scale {
                let is = after.points[(y + j) * after.width + x + i];
                for (mean, part) in mean.iter_mut().zip(is) {
                    *mean += part as f64;
                }
            }
        }
        let share = was[3] as f64 / 255.0;
        for (mean, part) in mean.iter().zip(was) {
            sum += share * (mean / (scale * scale) as f64 - *part as f64).powi(2);
        }
        weight += 3.0 * share;
    }
    (sum / weight).sqrt()
}

/// The step over the edge where the picture goes on with its other side, against the largest of those inside
fn seam(picture: &Picture, axis: usize) -> f64 {
    let (long, across) = if axis == 0 { (picture.width, picture.height) } else { (picture.height, picture.width) };
    let at = |along: usize, across: usize| if axis == 0 { light(picture, along, across) } else { light(picture, across, along) };
    let step = |from: usize| (0..across).map(|across| (at(from, across) - at((from + 1) % long, across)).abs()).sum::<f64>() / across as f64;
    let inside = (0..long - 1).map(step).fold(1.0, |most, now| if now > most { now } else { most });
    step(long - 1) / inside
}

/// How much stronger the steps between blocks of `side` points are than the other steps
fn blocks(picture: &Picture, side: usize) -> f64 {
    let (mut edges, mut others, mut counts) = (0.0, 0.0, [1e-9; 2]);
    for y in 0..picture.height {
        for x in 0..picture.width - 1 {
            let step = (light(picture, x, y) - light(picture, x + 1, y)).abs();
            if (x + 1) % side == 0 {
                edges += step;
                counts[0] += 1.0;
            } else if (x + 1) % side == side / 2 {
                others += step;
                counts[1] += 1.0;
            }
        }
    }
    (edges / counts[0] + 0.5) / (others / counts[1] + 0.5)
}

pub fn look(before: &Picture, after: &Picture, row: &Row, scale: usize) -> Verdict {
    let mut faults = Vec::new();
    let mut fault = |is: bool, name: &str| {
        if is {
            faults.push(name.to_owned())
        }
    };
    fault([after.width, after.height] != [scale * before.width, scale * before.height], "size");
    let [was, is] = [before, after].map(|picture| sums(picture, row.takes_colour()));
    let shift = was.mean.iter().zip(is.mean).map(|(was, is)| (was - is).abs()).fold(0.0, |most, now| if now > most { now } else { most });
    // The ground's files were sharpened until they were as rough as nothing is: some of that may go.
    let is_dotted = nets::looks_sharpened(before.width, &before.points);
    let is_ground = row.is("TerrainType") || is_dotted;
    fault(shift > if row.cover == "solid" { 2.5 + if is_ground { 0.03 * was.spread } else { 0.0 } } else { 3.5 }, "colour");
    fault(!row.takes_colour() && (was.cover - is.cover).abs() > if is_dotted || row.cover != "solid" { 0.03 } else { 0.01 }, "cover");
    if row.takes_colour() {
        let coloured = |picture: &Picture| picture.points.iter().filter(|point| point[3] != 255).count() as f64 / picture.points.len() as f64;
        fault((coloured(before) - coloured(after)).abs() > 0.03, "player");
    } else {
        fault(row.cover != "solid" && (was.kept - is.kept).abs() > 0.015, "holes");
    }
    fault(row.cover == "solid" && !row.takes_colour() && after.points.iter().any(|point| point[3] != 255), "clear");
    let away = away(before, after, scale);
    fault(away > 6.0 + if is_ground { 0.8 } else { 0.3 } * was.spread, "away");
    fault(is.spread < if is_ground { 0.65 } else { 0.85 } * was.spread - 0.5 || is.spread > 1.25 * was.spread + 2.0, "contrast");
    // Many pictures go on beyond an edge in one place only, and did not join there before.
    let seams = [0, 1].map(|axis| if row.goes[axis] { [seam(before, axis), seam(after, axis)] } else { [0.0; 2] });
    fault(seams.iter().any(|[was, is]| *is > 1.2 && *is > 1.5 * was), "seam");
    let blocks = [blocks(before, 4), blocks(after, 4 * scale)];
    fault(blocks[1] > 1.3 && blocks[1] > 1.25 * blocks[0], "blocks");
    let harshness = soft::harshness(before, after, row.goes);
    fault(ways::of(row).0.harshness.is_some_and(|most| harshness > most + 0.1) && away > 2.5, "harsh");
    let dotted = if is_dotted { " dotted" } else { "" };
    let numbers = format!(
        "colour {shift:.2} cover {:.4} holes {:.4} away {away:.2} spread {:.1} {:.1} seams {:.2} {:.2} blocks {:.2} {:.2} harsh {harshness:.2}{dotted}",
        is.cover - was.cover,
        is.kept - was.kept,
        was.spread,
        is.spread,
        seams[0][1],
        seams[1][1],
        blocks[0],
        blocks[1]
    );
    Verdict { numbers, faults }
}
