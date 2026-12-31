//! Saved games in the engine without a picture. The games lie in the folders that ZEROHOUR and GENERALS say.
//!
//!     saves again FILE...                  each is loaded and written again: is it the same byte for byte?
//!     saves frames FILE [NAME=VALUE...]    loads it and runs it on, in the original's order, as judge/port.ts --start "load FILE" does. The words are its options:
//!         last=6030        up to this frame
//!         dump=OUT         the judge's dump of each frame, in detail=6001-6002 with all fields
//!         turns= parts= holes= deeds=OUT    frames with holes: object/src/holes.rs
//!         draws=77         how many random numbers the other engine had drawn when it had loaded the file

use files::FileSystem;
use object::{Holes, ModuleClasses, Rules, swallowed};
use std::fmt::Write;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

fn theRules() -> Arc<Rules> {
    let mut files = FileSystem::default();
    let first = b"C:\\Generals\\";
    for (path, disk) in [&b""[..], first].into_iter().zip(page::folders()) {
        files.mount(path, disk)
    }
    files.init(first);
    let mut rules = Rules::load(&files).unwrap_or_else(|error| panic!("{error}"));
    // AIData.ini says so, and nobody reads it yet.
    rules.m_enableRepulsors = true;
    Arc::new(rules)
}
fn load(file: &str, rules: &Arc<Rules>, order: Order, threads: usize) -> xfer::Result<World> {
    let bytes = std::fs::read(file).unwrap_or_else(|error| panic!("{file}: {error}"));
    saves::load(&bytes, rules.clone(), order, 0, Arc::new(Threads::new(threads)))
}

fn again(files: &[String]) {
    let rules = theRules();
    let mut good = 0;
    for file in files {
        let bytes = std::fs::read(file).unwrap_or_else(|error| panic!("{file}: {error}"));
        for order in [Order::Exact, Order::Fast(1)] {
            match load(file, &rules, order, 1).and_then(|mut w| saves::save(&mut w, rules.clone())) {
                Err(error) => println!("{file} {order:?}: {}", error.0),
                Ok(again) if again == bytes => good += 1,
                Ok(again) => {
                    let at = bytes.iter().zip(&again).position(|(a, b)| a != b).unwrap_or(bytes.len().min(again.len()));
                    println!("{file} {order:?}: another byte at {at} of {} ({} written)", bytes.len(), again.len());
                    if std::env::var_os("KEEP").is_some() {
                        std::fs::write(format!("{file}.again"), &again).unwrap_or_else(|error| panic!("{error}"))
                    }
                }
            }
        }
    }
    println!("{good} of {} the same", 2 * files.len())
}

fn frames(file: &str, words: &[String]) -> Result<(), String> {
    let word = |name: &str| words.iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='));
    let number = |text: &str| text.parse::<u32>().map_err(|_| format!("{text} is no number"));
    let rules = theRules();
    let mut w = load(file, &rules, Order::Exact, 1).map_err(|error| error.0.to_string())?;
    for _ in 0..word("draws").map_or(Ok(0), number)? {
        math::randomvalue::RandomStream::randomValue(&mut w.random);
    }
    let holes = Holes::new(w.the::<ModuleClasses>(), word("turns").unwrap_or("all"), word("parts").unwrap_or("all"), word("holes").unwrap_or(""))?;
    w.put(holes);
    let last = word("last").map_or(Ok(w.frame), number)?;
    let detail = match word("detail").and_then(|range| range.split_once('-')) {
        Some((first, last)) => number(first)?..=number(last)?,
        None => u32::MAX..=u32::MAX,
    };
    let (mut dump, mut deeds) = (String::new(), String::new());
    while w.frame < last {
        logic::update(&mut w);
        let is_detail = detail.contains(&w.frame);
        dump.push_str(&saves::dump(&mut w, rules.clone(), is_detail).map_err(|error| error.0.to_string())?);
        deeds.push_str(&swallowed())
    }
    let _ = writeln!(dump, "end");
    for (name, text) in [("dump", dump), ("deeds", deeds)] {
        if let Some(out) = word(name) {
            std::fs::write(out, text).map_err(|error| error.to_string())?
        }
    }
    println!("the logic stands at frame {}. Not there yet: {}", w.frame, world::missing().join(", "));
    Ok(())
}

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    match (words.first().map(String::as_str), &words.get(1..)) {
        (Some("again"), Some(files)) => again(files),
        (Some("frames"), Some([file, words @ ..])) => {
            if let Err(error) = frames(file, words) {
                eprintln!("{error}");
                std::process::exit(1)
            }
        }
        _ => println!("saves again FILE... | saves frames FILE [NAME=VALUE...]"),
    }
}
