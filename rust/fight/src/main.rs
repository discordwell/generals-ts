//! fight time N FRAMES [ROUNDS] [exact]   N against N: of each frame the least of so many rounds, since other work on the machine only adds. THREADS=4
//! fight sums N FRAMES [exact]            the checksum of each frame
//! fight check START SUMS [exact]         holds them against a file, one in a line. With BACKWARDS=1 every batch from its end
//! fight state N FRAMES                   the state as bytes: how large, how long, and whether another world goes on the same
//! fight fair N FRAMES GAMES [exact]      each start twice, the second time with the other side made first

#![allow(clippy::disallowed_methods)]

use fight::field::Field;
use fight::field::{begin, checksum, twoArmies, update};
use std::sync::Arc;
use std::time::Instant;
use threads::Threads;
use world::{Order, World};

#[inline(never)]
fn frame(w: &mut World) {
    update(w)
}

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    let word = |i: usize| words.get(i).map_or("", |w| w.as_str());
    let number = |i: usize| word(i).parse::<usize>().ok();
    let isExact = words.iter().any(|w| w == "exact");
    let (order, name) = if isExact { (Order::Exact, "exact") } else { (Order::Fast(1), "fast") };
    let threads = Arc::new(Threads::new(std::env::var("THREADS").ok().and_then(|n| n.parse().ok()).unwrap_or(1)));
    let start = |n: usize| twoArmies(n, 2026);
    match word(0) {
        "time" => {
            let (n, frames, rounds) = (number(1).unwrap(), number(2).unwrap(), number(3).unwrap_or(8));
            let start = start(n);
            let mut best = vec![f64::INFINITY; frames];
            let (mut sum, mut bytes) = (0, 0);
            let counters = counters::Counters::new();
            let (mut from, mut to) = (counters.read(), counters.read());
            for _ in 0..rounds {
                let mut w = begin(&start, order, threads.clone());
                from = counters.read();
                for best in &mut best {
                    let t = Instant::now();
                    frame(&mut w);
                    *best = best.min(t.elapsed().as_secs_f64() * 1000.0)
                }
                to = counters.read();
                (sum, bytes) = (checksum(&w), w.room().iter().map(|it| it.1).sum())
            }
            let mean = best.iter().sum::<f64>() / frames as f64;
            best.sort_by(f64::total_cmp);
            let k: Vec<String> =
                counters::NAMES.iter().zip(from.iter().zip(&to)).map(|(name, (a, b))| format!("{name} {:.1}k", (b - a) as f64 / frames as f64 / 1e3)).collect();
            println!(
                "{sum:08x} {n} {name} {} threads: middle {:.3} ms, 95 of 100 {:.3}, mean {mean:.3}; {}; rows {} KB",
                threads.count(),
                best[frames / 2],
                best[frames * 95 / 100],
                k.join(", "),
                bytes >> 10
            )
        }
        "sums" => {
            let mut w = begin(&start(number(1).unwrap()), order, threads);
            println!("{:08x}", checksum(&w));
            for _ in 0..number(2).unwrap() {
                frame(&mut w);
                println!("{:08x}", checksum(&w))
            }
        }
        "check" => {
            let start: Vec<u32> = std::fs::read(word(1)).unwrap().chunks_exact(4).map(|b| u32::from_le_bytes(b.try_into().unwrap())).collect();
            let sums = std::fs::read_to_string(word(2)).unwrap();
            let mut w = begin(&start, order, threads.clone());
            w.backwards = std::env::var("BACKWARDS").is_ok();
            for (i, sum) in sums.lines().enumerate() {
                if i > 0 {
                    frame(&mut w)
                }
                let is = format!("{:08x}", checksum(&w));
                if is != sum {
                    println!("{} {name}: frame {i} differs: {is} and not {sum}", word(1));
                    std::process::exit(1)
                }
            }
            println!("{} {name} {} threads: all {} the same", word(1), threads.count(), sums.lines().count());
            world::readAgain().iter().for_each(|place| println!("reads somebody again after a deed: {place}"))
        }
        "state" => {
            let start = start(number(1).unwrap());
            let mut w = begin(&start, order, threads.clone());
            (0..number(2).unwrap()).for_each(|_| frame(&mut w));
            let mut other = begin(&start, order, threads);
            for _ in 0..3 {
                let mut bytes = Vec::new();
                let t = Instant::now();
                w.put_state(&mut bytes);
                let out = t.elapsed();
                let t = Instant::now();
                other.take_state(&mut &bytes[..]).unwrap();
                fight::partition::fill(&mut other);
                let back = t.elapsed();
                let t = Instant::now();
                let sums = w.sums();
                let summed = t.elapsed();
                assert!(sums == other.sums());
                println!("{} KB, out {out:?}, in {back:?}, {} sums in {summed:?}", bytes.len() >> 10, sums.len());
                for _ in 0..50 {
                    frame(&mut w);
                    frame(&mut other);
                    assert_eq!(checksum(&w), checksum(&other), "it goes on otherwise")
                }
            }
            println!("the other one goes on the same")
        }
        "fair" => {
            let (n, frames, games) = (number(1).unwrap(), number(2).unwrap(), number(3).unwrap());
            let (mut first, mut second, mut more, mut squares) = (0, 0, 0.0, 0.0);
            for game in 0..games {
                let mut start = twoArmies(n, 1 + game as u32 / 2);
                let from = 6 + start[4] as usize * 3;
                if game % 2 == 1 {
                    for pair in start[from..].chunks_exact_mut(14) {
                        let (a, b) = pair.split_at_mut(7);
                        a.swap_with_slice(b)
                    }
                }
                let ahead = start[from + 1] as usize;
                let mut w = begin(&start, order, threads.clone());
                (0..frames).for_each(|_| frame(&mut w));
                let lost = &w.the::<Field>().lost;
                let d = lost[1 - ahead] as f64 - lost[ahead] as f64;
                first += (d > 0.0) as u32;
                second += (d < 0.0) as u32;
                more += d;
                squares += d * d
            }
            let n = games as f64;
            println!(
                "{name}: whoever is made first in each pair wins {first} of {games} and loses {second}, and has {:+.2} more left (error {:.2})",
                more / n,
                ((squares / n - (more / n) * (more / n)) / n).sqrt()
            )
        }
        _ => println!("fight time | sums | check | state | fair"),
    }
}

/// What the processor counts of the thread that calls: Linux on x86-64, with `sudo`. Elsewhere all are 0.
mod counters {
    pub const NAMES: [&str; 5] = ["instructions", "cycles", "L1 misses", "far misses", "branch misses"];
    #[cfg(all(target_os = "linux", target_arch = "x86_64"))]
    pub struct Counters([i32; 5]);
    #[cfg(all(target_os = "linux", target_arch = "x86_64"))]
    impl Counters {
        pub fn new() -> Self {
            Counters([(0u64, 1u64), (0, 0), (3, 0x10000), (0, 3), (0, 5)].map(|(kind, config)| {
                let mut attributes = [0u64; 16];
                (attributes[0], attributes[1]) = (kind | 128 << 32, config);
                // neither the kernel nor the hypervisor
                attributes[5] = 1 << 5 | 1 << 6;
                call(298, [attributes.as_ptr() as usize, 0, usize::MAX, usize::MAX, 0]) as i32
            }))
        }
        pub fn read(&self) -> [u64; 5] {
            self.0.map(|file| {
                let mut count = 0u64;
                if file >= 0 {
                    call(0, [file as usize, &raw mut count as usize, 8, 0, 0]);
                }
                count
            })
        }
    }
    /// perf_event_open and read
    #[cfg(all(target_os = "linux", target_arch = "x86_64"))]
    fn call(number: usize, a: [usize; 5]) -> isize {
        let result: isize;
        // SAFETY: the two calls above, with memory that is there until they return.
        unsafe {
            std::arch::asm!("syscall", inlateout("rax") number as isize => result, in("rdi") a[0], in("rsi") a[1], in("rdx") a[2], in("r10") a[3], in("r8") a[4], lateout("rcx") _, lateout("r11") _)
        };
        result
    }
    #[cfg(not(all(target_os = "linux", target_arch = "x86_64")))]
    pub struct Counters;
    #[cfg(not(all(target_os = "linux", target_arch = "x86_64")))]
    impl Counters {
        pub fn new() -> Self {
            Counters
        }
        pub fn read(&self) -> [u64; 5] {
            [0; 5]
        }
    }
}
