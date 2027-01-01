//! This engine as one that answers scenes: `seconds --rate 30|60 --rules original|optimized` reads scenes, as judge/seconds/scene.ts describes them, and writes what happens, in the same words. Of several scenes each has its
//! answer behind a line `scene NAME SEED`, up to a line `end`. The games lie in the folders that ZEROHOUR and GENERALS say. judge/seconds.ts is the one that asks.
//!
//! It knows nothing of what is measured. A word that it does not know yet is named at the end, as all that the engine lacks, and the scene goes on.

mod play;
mod say;

use play::play;
use std::collections::BTreeSet;
use std::fmt::Write as _;
use std::io::{Read, Write as _};
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    let word = |name: &str| words.iter().position(|word| word == name).and_then(|at| words.get(at + 1)).map(String::as_str);
    let rate = word("--rate").map_or(30, |rate| rate.parse().expect("--rate 30 or 60"));
    let how = play::theRules(rate, word("--rules") == Some("optimized"));
    let mut text = String::new();
    std::io::stdin().read_to_string(&mut text).expect("scenes are text");
    let scenes: Vec<&str> = text.split("scene ").skip(1).collect();

    let (next, answers, missing) = (AtomicUsize::new(0), Mutex::new(vec![None; scenes.len()]), Arc::new(Mutex::new(BTreeSet::new())));
    let threads = word("--threads").map_or(1, |count| count.parse().expect("--threads 4"));
    std::thread::scope(|scope| {
        for _ in 0..threads {
            scope.spawn(|| {
                while let Some(scene) = scenes.get(next.fetch_add(1, Ordering::Relaxed)) {
                    let at = scenes.iter().position(|other| std::ptr::eq(*other, *scene)).unwrap_or(0);
                    // A rule that stops with an error stops its scene alone.
                    let answer = catch_unwind(AssertUnwindSafe(|| play(scene, &how, &missing))).unwrap_or_else(|error| {
                        let says = error.downcast_ref::<String>().map(String::as_str).or(error.downcast_ref::<&str>().copied()).unwrap_or("?");
                        format!("0 stopped {}\n", says.replace('\n', " "))
                    });
                    answers.lock().unwrap()[at] = Some(answer)
                }
            });
        }
    });
    let mut out = String::new();
    for (scene, answer) in scenes.iter().zip(answers.into_inner().unwrap()) {
        let head: Vec<&str> = scene.lines().next().unwrap_or("").split(' ').collect();
        let _ = write!(out, "scene {} {}\n{}end\n", head[0], head.last().unwrap(), answer.unwrap_or_default());
    }
    for name in world::missing().into_iter().map(String::from).chain(missing.lock().unwrap().iter().cloned()) {
        let _ = writeln!(out, "missing {name}");
    }
    let _ = std::io::stdout().write_all(out.as_bytes());
}
