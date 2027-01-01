//! Lays the pictures of the crate out so that one can look at them: paint FOLDER [KIND...], a PPM for each.
//!
//! On the left as from the usual camera of the game on a screen with small points, 9 of them in a unit of the map, on the right from twice as far. A sun from above left, and a colour that the ground may have.
#![allow(clippy::disallowed_methods)]

use std::io::Write;
use std::time::Instant;

use paint::ground::{KINDS, Kind, Picture, paint};
use paint::puff;

/// The middle colour, and what the tone does to it
fn colours(kind: Kind) -> ([f32; 3], [f32; 3], f32) {
    match kind {
        Kind::Sand => ([0.70, 0.60, 0.46], [-0.05, 0.0, 0.10], 0.16),
        Kind::Dunes => ([0.74, 0.62, 0.45], [0.04, 0.0, -0.05], 0.16),
        Kind::Earth => ([0.50, 0.40, 0.29], [-0.04, 0.01, 0.10], 0.22),
        Kind::Gravel => ([0.55, 0.49, 0.40], [-0.06, 0.0, 0.10], 0.24),
        Kind::Rock => ([0.50, 0.45, 0.38], [0.05, 0.0, -0.06], 0.22),
        Kind::Cliff => ([0.55, 0.45, 0.34], [0.08, 0.0, -0.10], 0.24),
        Kind::Grass => ([0.32, 0.36, 0.18], [0.22, 0.10, 0.10], 0.28),
        Kind::Tufts => ([0.60, 0.53, 0.36], [-0.16, 0.0, -0.18], 0.20),
        Kind::Snow => ([0.84, 0.86, 0.90], [-0.05, -0.01, 0.03], 0.07),
        Kind::SnowyRock => ([0.68, 0.69, 0.72], [0.02, -0.02, -0.06], 0.36),
        Kind::Concrete => ([0.56, 0.55, 0.52], [0.02, 0.0, -0.04], 0.13),
        Kind::Asphalt => ([0.30, 0.30, 0.31], [0.03, 0.0, -0.03], 0.20),
        Kind::Thaw => ([0.62, 0.60, 0.58], [0.06, 0.0, -0.12], 0.30),
        Kind::Cobbles => ([0.46, 0.43, 0.39], [0.05, 0.0, -0.06], 0.26),
    }
}

fn point(kind: Kind, Picture { size, look, slope }: &Picture, x: usize, y: usize) -> [f32; 3] {
    let at = y % size * size + x % size;
    let (middle, other, contrast) = colours(kind);
    let [fine, tone, _, broad] = look[at].map(|k| k as f32 / 127.5 - 1.0);
    let [across, up] = slope[at].map(|k| (k as f32 - 128.0) / 127.0);
    let sun = (1.0 + 0.9 * (across * 0.7 - up * 0.7)).max(0.0) / (1.0 + across * across + up * up).sqrt();
    let light = (1.0 + 2.9 * contrast * (0.7 * fine + 0.5 * broad)) * (0.6 + 0.4 * sun);
    std::array::from_fn(|k| middle[k] * light * (1.0 + 2.0 * other[k] * tone))
}

/// All variants of each puff on sand and on grass, as large as a middle one is seen
fn puffs(folder: &str) -> std::io::Result<()> {
    let (size, shown) = (512, 320);
    let (width, height) = (shown * puff::VARIANTS, shown * puff::KINDS.len());
    let mut bytes = vec![[0u8; 3]; width * height];
    for (row, kind) in puff::KINDS.into_iter().enumerate() {
        for variant in 0..puff::VARIANTS {
            let begun = Instant::now();
            let points = puff::puff(kind, variant, size);
            println!("{kind:?} {variant}: {} ms", begun.elapsed().as_millis());
            for at in 0..shown * shown {
                let (x, y) = (at % shown, at / shown);
                let [much, side, up, bright] = points[(shown - 1 - y) * size / shown * size + x * size / shown].map(|k| k as f32 / 255.0);
                let ground = if variant % 2 == 0 { [0.62, 0.50, 0.36] } else { [0.30, 0.34, 0.20] };
                let lit = (0.5 + 0.5 * (-(2.0 * side - 1.0) * 0.55 + (2.0 * up - 1.0) * 0.6 + 0.58)).clamp(0.0, 1.3);
                let light = (0.55 + 0.75 * lit) * (0.7 + 0.6 * bright);
                let colour: [f32; 3] = match kind {
                    puff::Kind::Fire => std::array::from_fn(|k| ground[k] + 1.1 * much.powf([0.9, 1.9, 4.2][k])),
                    _ => {
                        let own = match kind {
                            puff::Kind::Smoke => [0.36, 0.35, 0.34],
                            puff::Kind::Dust => [0.62, 0.54, 0.43],
                            _ => [0.33, 0.26, 0.19],
                        };
                        std::array::from_fn(|k| ground[k] * (1.0 - much) + own[k] * light * much)
                    }
                };
                bytes[(row * shown + y) * width + variant * shown + x] = colour.map(|k| (k * 255.0).clamp(0.0, 255.0) as u8);
            }
        }
    }
    let mut file = std::fs::File::create(format!("{folder}/puffs.ppm"))?;
    write!(file, "P6\n{width} {height}\n255\n")?;
    file.write_all(bytes.as_flattened())
}

/// Many of them over each other, as in an explosion and above a wreck: a picture of 640 points for each of fire, smoke and both
fn heaps(folder: &str) -> std::io::Result<()> {
    let (size, side) = (512usize, 640usize);
    let puffs: Vec<_> = puff::KINDS.iter().map(|&kind| (0..puff::VARIANTS).map(|variant| puff::puff(kind, variant, size)).collect::<Vec<_>>()).collect();
    let mut bytes = vec![[0u8; 3]; 3 * side * side];
    for scene in 0..3 {
        let mut dice = paint::field::Dice::new(7 + scene as u32);
        let mut sheet = vec![[0.52f32, 0.36, 0.20]; side * side];
        for number in 0..40 {
            let is_fire = scene == 0 || (scene == 2 && number % 2 == 1);
            let k = number as f32 / 40.0;
            let (x, y) = (side as f32 * (0.5 + dice.between(-0.2, 0.2)), side as f32 * if scene == 1 { 0.9 - 0.8 * k } else { 0.5 + dice.between(-0.2, 0.2) });
            let (wide, turn) = (side as f32 * dice.between(0.22, 0.4), dice.between(0.0, 6.28));
            let points = &puffs[if is_fire { 2 } else { 0 }][number % puff::VARIANTS];
            let (sine, cosine) = turn.sin_cos();
            for (at, point) in sheet.iter_mut().enumerate() {
                let (u, v) = (((at % side) as f32 - x) / wide, (y - (at / side) as f32) / wide);
                let (u, v) = (u * cosine + v * sine + 0.5, v * cosine - u * sine + 0.5);
                if !(0.0..1.0).contains(&u) || !(0.0..1.0).contains(&v) {
                    continue;
                }
                let [much, to_side, up, bright] = points[(v * size as f32) as usize * size + (u * size as f32) as usize].map(|k| k as f32 / 255.0);
                let under = *point;
                *point = if is_fire {
                    let colour: [f32; 3] = [0.9, 1.9, 4.0].map(|power| 0.9 * much.powf(power));
                    std::array::from_fn(|k| (colour[k] + under[k] * (1.0 - 0.55 * colour[0].min(1.0))).min(1.0))
                } else {
                    let (a, b) = (2.0 * to_side - 1.0, 2.0 * up - 1.0);
                    let (a, b) = (a * cosine - b * sine, a * sine + b * cosine);
                    let lit = 0.5 + 0.5 * (-0.55 * a + 0.55 * b + 0.62 * (1.0 - a * a - b * b).max(0.0).sqrt());
                    let light = (0.35 + 0.95 * lit) * (0.72 + 0.56 * bright);
                    let cover = 0.5 * much;
                    std::array::from_fn(|k| under[k] * (1.0 - cover) + [0.40, 0.39, 0.38][k] * light * cover)
                };
            }
        }
        for at in 0..side * side {
            bytes[at / side * 3 * side + scene * side + at % side] = sheet[at].map(|k| (k * 255.0).clamp(0.0, 255.0) as u8);
        }
    }
    let mut file = std::fs::File::create(format!("{folder}/heaps.ppm"))?;
    write!(file, "P6\n{} {side}\n255\n", 3 * side)?;
    file.write_all(bytes.as_flattened())
}

fn main() -> std::io::Result<()> {
    let mut words = std::env::args().skip(1);
    let folder = words.next().expect("paint FOLDER [KIND...]");
    let wanted: Vec<String> = words.map(|word| word.to_lowercase()).collect();
    std::fs::create_dir_all(&folder)?;
    if wanted.is_empty() || wanted.iter().any(|word| word == "puffs") {
        puffs(&folder)?;
        heaps(&folder)?;
    }
    for kind in KINDS {
        let name = format!("{kind:?}").to_lowercase();
        if !wanted.is_empty() && !wanted.contains(&name) {
            continue;
        }
        let begun = Instant::now();
        let picture = paint(kind, 1024);
        println!("{name}: {} ms", begun.elapsed().as_millis());
        let (width, height) = (1080, 720);
        let step = 1024.0 / kind.extent();
        let mut bytes = Vec::with_capacity(3 * width * height);
        for y in 0..height {
            for x in 0..width {
                let (zoom, x) = if x < 720 { (step / 9.0, x) } else { (step / 4.5, x - 720) };
                // As many points as fall into one of the screen
                let many = 4;
                let mut sum = [0.0; 3];
                for i in 0..many * many {
                    let [u, v] = [(x, i % many), (height - 1 - y, i / many)].map(|(k, part)| (k as f32 + (part as f32 + 0.5) / many as f32) * zoom);
                    let colour = point(kind, &picture, u as usize, v as usize);
                    sum = std::array::from_fn(|k| sum[k] + colour[k]);
                }
                bytes.extend(sum.map(|k| (k / (many * many) as f32 * 255.0).clamp(0.0, 255.0) as u8));
            }
        }
        let mut file = std::fs::File::create(format!("{folder}/{name}.ppm"))?;
        write!(file, "P6\n{width} {height}\n255\n")?;
        file.write_all(&bytes)?;
    }
    Ok(())
}
