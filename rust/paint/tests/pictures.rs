//! A picture has no line in it that is not meant: neither where its sides meet nor inside.
#![allow(clippy::disallowed_methods)]
use paint::ground::{KINDS, Kind, paint};

#[test]
fn nothing_jumps_from_one_row_to_the_next() {
    for kind in KINDS.into_iter().filter(|kind| !matches!(kind, Kind::Concrete | Kind::Asphalt | Kind::Cobbles)) {
        let picture = paint(kind, 512);
        let size = picture.size;
        // The layers of a wall lie from side to side.
        for across in [false, true].into_iter().skip(matches!(kind, Kind::Cliff | Kind::SnowyRock) as usize) {
            let at = |line: usize, k: usize| if across { k * size + line % size } else { line % size * size + k };
            // How far the slope up or to the side is from what it is on both sides of it: a step makes a thin line there.
            let steps: Vec<f32> = (0..size)
                .map(|line| {
                    let slope = |line: usize, k: usize| picture.slope[at(line, k)][!across as usize] as f32;
                    (0..size).map(|k| (2.0 * slope(line + 2, k) - slope(line, k) - slope(line + 4, k)).max(-60.0).min(60.0)).sum::<f32>().abs() / size as f32
                })
                .collect();
            let mut sorted = steps.clone();
            sorted.sort_by(f32::total_cmp);
            let usual = sorted[size * 9 / 10];
            let (line, most) = steps.iter().copied().enumerate().max_by(|a, b| a.1.total_cmp(&b.1)).unwrap();
            println!("{kind:?} {across}: {most:.2} in line {}, usually {usual:.2}", (line + 2) % size);
            assert!(
                most < 2.7 * usual + 1.0,
                "{kind:?} has a line {} at {}",
                if across { "from top to bottom" } else { "from side to side" },
                (line + 2) % size
            );
        }
    }
}
