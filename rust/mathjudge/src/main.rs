//! What the crate math gives for many numbers, for judge/rust-math.ts, which holds it against the original's C and C++.
//!
//!   mathjudge                       the names of the tests
//!   mathjudge FROM TO NAME...       a line for each test: its name and one checksum for each block from FROM up to TO, on THREADS threads
//!   mathjudge where                 where this program lies, to be started without `rust/x`
//!   mathjudge speed                 how long the functions take
//!   mathjudge detail NAME BLOCK     each word of that block with the line of the test that gave it
#![allow(non_snake_case)]
#![allow(clippy::disallowed_methods, clippy::eq_op)] // a NaN is found by x != x

mod judge;
mod numbers;
mod random;
mod same;
mod speed;
mod wwmath;

use judge::Judge;
use math::basetype::RTS;
use threads::Threads;

/** The tests in one row. `every:` goes over all floats there are, `same:` compares the functions for four numbers with those for one. */
fn tests() -> Vec<String> {
    let numbers = numbers::FUNCTIONS.iter().map(|(name, _)| name.to_string());
    let every = numbers::FUNCTIONS.iter().filter(|(_, f)| matches!(f, numbers::Function::F1(_))).map(|(name, _)| format!("every:{name}"));
    let wwmath = wwmath::TESTS.iter().map(|(name, _)| name.to_string());
    let same = same::TESTS.iter().map(|(name, _)| name.to_string());
    numbers.chain(every).chain(wwmath).chain(["random:original".to_string(), "random:reference".to_string()]).chain(same).collect()
}

fn run(name: &str, block: u32, log: bool) -> Judge {
    // The same for all blocks of a test, which may run side by side.
    RTS::setGenerals(name.contains("generals:"));
    let mut j = Judge::new(block);
    if log {
        j.log = Some(Vec::new());
    }
    let function = |name: &str| numbers::FUNCTIONS.iter().find(|(n, _)| *n == name).map(|(_, f)| f);
    if let Some(name) = name.strip_prefix("every:") {
        numbers::every(function(name).expect(name), block, &mut j);
    } else if let Some(function) = function(name) {
        numbers::block(function, &mut j);
    } else if let Some((_, test)) = wwmath::TESTS.iter().find(|(n, _)| *n == name) {
        wwmath::block(*test, &mut j);
    } else if let Some((_, test)) = same::TESTS.iter().find(|(n, _)| *n == name) {
        j.hash = 0;
        test(block, &mut j);
    } else if name.starts_with("random:") {
        random::run(&mut j, name == "random:reference");
    } else {
        panic!("no test {name}");
    }
    j
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let words: Vec<&str> = args.iter().map(String::as_str).collect();
    match words[..] {
        [] => println!("{}", tests().join("\n")),
        ["where"] => println!("{}", std::env::current_exe().unwrap().display()),
        ["speed"] => speed::run(),
        ["detail", name, block] => {
            for (line, word) in run(name, block.parse().unwrap(), true).log.unwrap() {
                println!("{line} {word:08x}");
            }
        }
        [from, to, ref names @ ..] => {
            let (from, to): (u32, u32) = (from.parse().unwrap(), to.parse().unwrap());
            let threads = Threads::from_environment();
            for name in names {
                let mut hashes = vec![0; (to - from) as usize];
                // One test after the other: which game runs is the same for all threads.
                threads.each(&mut hashes[..], 1, |i, hash| hash[0] = run(name, from + i as u32, false).hash);
                println!("{name} {}", hashes.iter().map(|h| format!("{h:08x}")).collect::<Vec<_>>().join(" "));
            }
        }
        _ => panic!("see the head of mathjudge/src/main.rs"),
    }
}

#[cfg(test)]
mod tests {
    /** One test and not two: which game runs is the same for all threads. */
    #[test]
    fn the_same_as_the_original_and_four_as_one() {
        // The first block of each test, as the original's C and C++ give it: judge/rust-math.ts has compared far more of them.
        for line in include_str!("known.txt").lines() {
            let (name, hash) = line.split_once(' ').unwrap();
            assert_eq!(format!("{:08x}", super::run(name, 0, false).hash), hash, "{name}");
        }
        // Floats around 0, 1 and 128, or random ones.
        for (name, _) in super::same::TESTS {
            for block in [0, 1016, 1072] {
                assert_eq!(super::run(name, block, false).hash, 0, "{name}, block {block}");
            }
        }
    }
}
