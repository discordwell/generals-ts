//! This engine as one that answers scenes: `seconds --rate 30|60 --rules original|optimized [--repairs 3] [--generals] [--known] [--threads 4] [--flips 2]` reads scenes, as judge/seconds/scene.ts describes them, and writes what happens, in the same words. Of several scenes each has its
//! answer behind a line `scene NAME SEED`, up to a line `end`, in the order in which they are done. The games lie in the folders that ZEROHOUR and GENERALS say. judge/seconds.ts is the one that asks.
//!
//! Lines `battle NAME SEED SECONDS SETTINGS` in place of scenes are whole battles of computers (judge/seconds/battles.ts): it says who has won, and what each has earned, built and lost.
//!
//! It knows nothing of what is measured. A word that it does not know yet is named at the end, as all that the engine lacks, and the scene goes on.

mod battle;
mod play;
mod say;

use object::REPAIRS;
use play::play;
use std::collections::BTreeSet;
use std::io::{Read, Write as _};
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::{Duration, Instant};

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    let word = |name: &str| words.iter().position(|word| word == name).and_then(|at| words.get(at + 1)).map(String::as_str);
    let rate = word("--rate").map_or(30, |rate| rate.parse().expect("--rate 30 or 60"));
    let repairs = word("--repairs").map_or(REPAIRS, |repairs| repairs.parse().expect("--repairs 3"));
    let how = play::theRules(
        rate,
        word("--flips").map(|each| each.parse().expect("--flips 2")),
        if word("--rules") == Some("optimized") { repairs } else { 0 },
        words.iter().any(|word| word == "--generals"),
        word("--balance"),
        words.iter().any(|word| word == "--known"),
    );
    let mut text = String::new();
    std::io::stdin().read_to_string(&mut text).expect("scenes are text");
    for line in text.lines().filter_map(|line| line.strip_prefix("battle ")) {
        println!("battle {}\n{}end", line.splitn(3, ' ').take(2).collect::<Vec<_>>().join(" "), battle::play(line, &how))
    }
    let scenes: Vec<&str> = text.split("scene ").skip(1).collect();

    let (next, missing) = (AtomicUsize::new(0), Mutex::new(BTreeSet::new()));
    // Who is at work on which scene, and since when
    let threads = word("--threads").map_or(1, |count| count.parse().expect("--threads 4"));
    let (work, left) = (Mutex::new(vec![None; threads]), AtomicUsize::new(threads));
    std::thread::scope(|scope| {
        for thread in 0..threads {
            let (next, missing, work, left, scenes, how) = (&next, &missing, &work, &left, &scenes, &how);
            scope.spawn(move || {
                while let Some(scene) = scenes.get(next.fetch_add(1, Ordering::Relaxed)) {
                    work.lock().unwrap()[thread] = Some((Instant::now(), *scene));
                    // A rule that stops with an error stops its scene alone.
                    let answer = catch_unwind(AssertUnwindSafe(|| play(scene, how, missing))).unwrap_or_else(|error| {
                        stopped(error.downcast_ref::<String>().map(String::as_str).or(error.downcast_ref::<&str>().copied()).unwrap_or("?"))
                    });
                    if let Some((since, _)) = work.lock().unwrap()[thread]
                        && since.elapsed() > LONGEST / 15
                    {
                        eprintln!("scene {} took {:.1} s", scene.split(' ').next().unwrap_or(""), since.elapsed().as_secs_f32())
                    }
                    say(scene, &answer)
                }
                work.lock().unwrap()[thread] = None;
                left.fetch_sub(1, Ordering::Relaxed);
            });
        }
        // A rule that comes to no end ends the program. Whoever has asked asks again for what has no answer.
        while left.load(Ordering::Relaxed) > 0 {
            std::thread::sleep(Duration::from_millis(50));
            let slow = work.lock().unwrap().iter().flatten().find(|(since, _)| since.elapsed() > LONGEST).copied();
            if let Some((_, scene)) = slow {
                say(scene, &stopped("it comes to no end"));
                std::process::exit(0)
            }
        }
    });
    for name in world::missing().into_iter().map(String::from).chain(missing.lock().unwrap().iter().cloned()) {
        println!("missing {name}")
    }
}

const LONGEST: Duration = Duration::from_secs(150);

fn stopped(why: &str) -> String {
    format!("0 stopped {}\n", why.replace('\n', " "))
}
/// An answer goes out as soon as it is there.
fn say(scene: &str, answer: &str) {
    let head: Vec<&str> = scene.lines().next().unwrap_or("").split(' ').collect();
    let text = format!("scene {} {}\n{answer}end\n", head[0], head.last().unwrap());
    let _ = std::io::stdout().lock().write_all(text.as_bytes());
}
