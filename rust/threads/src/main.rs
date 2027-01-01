//! Many bodies that push each other: the first word it prints is the same on 1 to 8 threads, natively and in WebAssembly, and the rest says how fast it was.
//! threads [BODIES] [STEPS], with THREADS=N
//! threads grow [MEGABYTES]: all threads ask for memory at the same time and keep it, 8 MB in each job. Where one is told that what another has let grow is out of bounds, it stops (memory.rs).

use std::time::Instant;
use threads::{Gathered, Threads};

fn main() {
    if std::env::args().nth(1).as_deref() == Some("grow") {
        return grow(std::env::args().nth(2).and_then(|rounds| rounds.parse().ok()).unwrap_or(1400));
    }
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

fn grow(megabytes: usize) {
    const PARTS: usize = 16;
    const SIZE: usize = 8192;
    let threads = Threads::from_environment();
    let model: Vec<u8> = (0..SIZE).map(|i| (i * 7) as u8).collect();
    let mut all: Vec<Vec<Vec<u8>>> = (0..PARTS).map(|_| Vec::new()).collect();
    for _ in 0..megabytes / 8 {
        threads.each(&mut all[..], 1, |_, mine| fill(&mut mine[0], &model));
    }
    let sum = all.iter().flatten().fold(0x811c_9dc5_u32, |sum, one| (sum ^ one[sum as usize % SIZE] as u32).wrapping_mul(0x0100_0193));
    println!("{sum:08x}   {megabytes} MB on {} threads", threads.count())
}
/// Half a megabyte in small pieces, in one function: what it knows of the memory's end it knows from its beginning.
#[inline(never)]
fn fill(mine: &mut Vec<Vec<u8>>, model: &[u8]) {
    for _ in 0..64 {
        mine.push(model.to_vec())
    }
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
