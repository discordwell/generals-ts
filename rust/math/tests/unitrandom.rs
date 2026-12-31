//! No unit is favoured by its number, and nobody can tell from one number what the next one is, be it that of the neighbour, of the next frame or of the next draw. The inputs are fixed, so the result is too.
#![allow(non_snake_case)]
use math::randomvalue::RandomStream;
use math::unitrandom::{UnitRandom, lots, mix};

const UNITS: u32 = 1000;
const FRAMES: u32 = 4000;

/// How far the counts scatter from what chance gives, in standard deviations: about -3 to 3 is chance. `variance` is that of one count.
fn deviations(counts: &[u32], expected: f64, variance: f64) -> f64 {
    let free = (counts.len() - 1) as f64;
    let squares: f64 = counts.iter().map(|&count| (count as f64 - expected) * (count as f64 - expected) / variance).sum();
    (squares - free) / (2.0 * free).sqrt()
}

#[test]
fn no_unit_and_no_frame_is_favoured() {
    for seed in [0, 1, 0xffffffff, 1234567] {
        for (lo, hi, wanted) in [(0, 1, 1), (0, 99, 25), (1, 3, 1)] {
            let (mut by_unit, mut by_frame) = (vec![0; UNITS as usize], vec![0; FRAMES as usize]);
            for frame in 0..FRAMES {
                for unit in 0..UNITS {
                    if UnitRandom::new(seed, unit + 1, frame, 0).int(lo, hi) < lo + wanted {
                        by_unit[unit as usize] += 1;
                        by_frame[frame as usize] += 1;
                    }
                }
            }
            let chance = wanted as f64 / (hi - lo + 1) as f64;
            let of = |counts: &[u32], times: u32| deviations(counts, times as f64 * chance, times as f64 * chance * (1.0 - chance));
            let (units, frames) = (of(&by_unit, FRAMES), of(&by_frame, UNITS));
            assert!(units.abs() < 4.0 && frames.abs() < 4.0, "seed {seed}, {lo} to {hi}: units {units:.1}, frames {frames:.1}");
        }
    }
}

#[test]
fn neighbours_know_nothing_of_each_other() {
    let value = |seed: u32, unit: u32, frame: u32, batch: u16, draw: u32| {
        let mut stream = UnitRandom::new(seed, unit, frame, batch);
        (0..draw).for_each(|_| _ = stream.randomValue());
        stream.randomValue()
    };
    type Other = fn(u32, u32) -> (u32, u32, u32, u16, u32);
    let others: [(&str, Other); 7] = [
        ("the next unit", |unit, frame| (7, unit + 1, frame, 0, 0)),
        ("a unit 256 further on", |unit, frame| (7, unit + 256, frame, 0, 0)),
        ("the next frame", |unit, frame| (7, unit, frame + 1, 0, 0)),
        ("a second later", |unit, frame| (7, unit, frame + 30, 0, 0)),
        ("the next batch", |unit, frame| (7, unit, frame, 1, 0)),
        ("the next draw", |unit, frame| (7, unit, frame, 0, 1)),
        ("the next game", |unit, frame| (8, unit, frame, 0, 0)),
    ];
    // Both numbers in one of 16 parts, by their highest and by their lowest bits: 256 pairs that have to be equally frequent.
    for (name, other) in others {
        let (mut high, mut low) = (vec![0; 256], vec![0; 256]);
        for unit in 1..=UNITS {
            for frame in 0..1024 {
                let (a, (seed, unit, frame, batch, draw)) = (value(7, unit, frame, 0, 0), other(unit, frame));
                let b = value(seed, unit, frame, batch, draw);
                high[(a >> 28 << 4 | b >> 28) as usize] += 1;
                low[((a & 15) << 4 | b & 15) as usize] += 1;
            }
        }
        let expected = (UNITS * 1024) as f64 / 256.0;
        let (high, low) = (deviations(&high, expected, expected), deviations(&low, expected, expected));
        assert!(high.abs() < 4.0 && low.abs() < 4.0, "{name}: {high:.1} and {low:.1}");
    }
}

/** Who shoots first, two of three hits: the many small lots of a battle. Each of two neighbours wins half of them. */
#[test]
fn duels_are_fair() {
    let mut won = [0; 2];
    for frame in 0..100_000 {
        let hits = |unit| {
            let mut stream = UnitRandom::new(99, unit, frame, 2);
            (0..3).filter(|_| stream.real(0.0, 1.0) < 0.5).count()
        };
        let unit = 1 + frame % 500 * 2;
        match hits(unit).cmp(&hits(unit + 1)) {
            std::cmp::Ordering::Greater => won[0] += 1,
            std::cmp::Ordering::Less => won[1] += 1,
            std::cmp::Ordering::Equal => {}
        }
    }
    let of = (won[0] + won[1]) as f64;
    let away = (won[0] as f64 - of / 2.0) / (of / 4.0).sqrt();
    assert!(away.abs() < 4.0, "{won:?}: {away:.1}");
}

/** Of two neighbours each is first in half of the batches, and of eight each is first in an eighth of them. */
#[test]
fn lots_are_fair() {
    const BATCHES: u32 = 200_000;
    for (first, step) in [(1, 1), (1000, 1), (1, 8), (4096, 256)] {
        let mut won = [0; 8];
        for at in 0..BATCHES {
            let lots = lots(1234567, at / 5, at % 5);
            won[(0..8).min_by_key(|number| mix(lots ^ (first + number * step))).unwrap() as usize] += 1;
        }
        let expected = BATCHES as f64 / 8.0;
        let away = deviations(&won, expected, expected);
        assert!(away.abs() < 4.0, "numbers from {first} by {step}: {won:?}, {away:.1}");
    }
}

/** test/unitrandom.test.ts has the same sum: both engines draw the same numbers in the fast order. */
#[test]
fn both_engines_draw_the_same() {
    let mut sum = 2166136261_u32;
    let mut add = |word: u32| sum = (sum ^ word).wrapping_mul(16777619).rotate_left(5);
    for n in 0..100_000_u32 {
        let (seed, unit, frame) = (mix(n), n.wrapping_mul(77), n.wrapping_mul(2654435761));
        let mut stream = UnitRandom::new(seed, unit, frame, n as u16);
        add(stream.randomValue());
        add(stream.int(-3, (n % 1000) as i32) as u32);
        add(stream.real(-1.5, n as f32 * 0.25).to_bits());
        add(stream.int(5, 5) as u32);
        add(stream.real(2.0, 2.0).to_bits());
        add(stream.randomValue());
        add(lots(seed, frame, n % 5));
    }
    assert_eq!(format!("{sum:08x}"), "746e1f1e");
}
