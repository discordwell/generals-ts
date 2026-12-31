//! Many bodies that push each other: the first word it prints is the same on 1 to 8 threads, natively and in WebAssembly, and the rest says how fast it was.
//! threads [BODIES] [STEPS], with THREADS=N

use std::time::Instant;
use threads::{Gathered, Threads};

fn main() {
    let word = |at: usize, usual: usize| std::env::args().nth(at).and_then(|word| word.parse().ok()).unwrap_or(usual);
    let (count, steps) = (word(1, 2000), word(2, 50));
    let threads = Threads::from_environment();
    let place = |body: usize, factor: u32| (body as u32 + 1).wrapping_mul(factor) as f32 / u32::MAX as f32 * 1000.0;
    let mut x: Vec<f32> = (0..count).map(|body| place(body, 0x9e37_79b1)).collect();
    let mut y: Vec<f32> = (0..count).map(|body| place(body, 0x85eb_ca77)).collect();
    let (mut dx, mut dy) = (vec![0.0_f32; count], vec![0.0_f32; count]);
    let mut outside = Gathered::default();
    let mut sum = 0_u32;
    let mut times = Vec::new();
    for _ in 0..steps {
        let start = Instant::now();
        threads.each((&mut dx[..], &mut dy[..]), 64, |first, (dx, dy)| {
            for (row, (dx, dy)) in dx.iter_mut().zip(dy).enumerate() {
                (*dx, *dy) = push(x[first + row], y[first + row], &x, &y);
            }
        });
        threads.each((&mut x[..], &mut y[..], &dx[..], &dy[..]), 512, |_, (x, y, dx, dy)| {
            for row in 0..x.len() {
                x[row] += dx[row] * 0.1;
                y[row] += dy[row] * 0.1;
            }
        });
        threads.gather(&mut outside, count, 256, |rows, outside| outside.extend(rows.filter(|&row| x[row] > 500.0)));
        for &row in outside.iter() {
            sum = (sum ^ x[row].to_bits()).wrapping_mul(0x0100_0193);
            sum = (sum ^ y[row].to_bits()).wrapping_mul(0x0100_0193);
        }
        times.push(start.elapsed().as_secs_f64() * 1e3);
    }
    times.sort_by(f64::total_cmp);
    const EMPTY: usize = 10_000;
    let start = Instant::now();
    for _ in 0..EMPTY {
        threads.run(threads.count(), |_| {});
    }
    let empty = start.elapsed().as_secs_f64() * 1e6 / EMPTY as f64;
    println!(
        "{sum:08x}   {} threads: a step {:.3} ms at best, {:.3} in the middle; {empty:.2} us for work with nothing in it",
        threads.count(),
        times[0],
        times[times.len() / 2]
    );
}

/// Its own function for the browser's sake: WebAssembly gets its fast code at the next call, and a loop in `main` waits for that in vain.
#[inline(never)]
fn push(x: f32, y: f32, xs: &[f32], ys: &[f32]) -> (f32, f32) {
    let (mut dx, mut dy) = (0.0, 0.0);
    for (other_x, other_y) in xs.iter().zip(ys) {
        let (away_x, away_y) = (x - other_x, y - other_y);
        let squared = away_x * away_x + away_y * away_y;
        if squared < 100.0 && squared > 0.0 {
            let length = squared.sqrt();
            dx += away_x / length;
            dy += away_y / length;
        }
    }
    (dx, dy)
}
