//! Saved games in the engine without a picture. The games lie in the folders that ZEROHOUR and GENERALS say.
//!
//!     saves again FILE...                  each is loaded and written again: is it the same byte for byte?
//!     saves things                         every thing of the game is made once, and there are ten frames: does one of them stop the engine?
//!     saves frames FILE [NAME=VALUE...]    loads it and runs it on, in the original's order, as judge/port.ts --start "load FILE" does. The words are its options:
//!         last=6030        up to this frame
//!         dump=OUT         the judge's dump of each frame, in detail=6001-6002 with all fields
//!         turns= parts= holes= deeds=OUT    frames with holes: object/src/holes.rs
//!         beside=FILE      what the saved game does not say of the map: judge/port.ts --beside writes it
//!         save=OUT         the game as it stands then
//!         draws=77         how many random numbers the other engine had drawn when it had loaded the file
//!     saves turns FILE log=OUT [last=6030] [like=LOG] [want=FILE]    what happens in each frame, turn by turn: src/judge.rs. For judge/rustjudge.ts, as `saves where`, which says where this program lies

use files::FileSystem;
use object::{Holes, ModuleClasses, Obj, PlayerList, Rules, ThingTemplateRef, setTransformMatrix, swallowed};
use saves::SavedGame;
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
    Arc::new(Rules::load(&Arc::new(files)).unwrap_or_else(|error| panic!("{error}")))
}
fn load(file: &str, beside: Option<&str>, rules: &Arc<Rules>, order: Order, threads: usize) -> xfer::Result<World> {
    let read = |file: &str| std::fs::read(file).unwrap_or_else(|error| panic!("{file}: {error}"));
    let mut bytes = read(file);
    if let Some(beside) = beside {
        bytes = SavedGame::read(&bytes)?.beside(SavedGame::read(&read(beside))?).write()?
    }
    saves::load(&bytes, rules.clone(), order, 0, Arc::new(Threads::new(threads)))
}

fn again(files: &[String]) {
    let rules = theRules();
    let mut good = 0;
    for file in files {
        let bytes = std::fs::read(file).unwrap_or_else(|error| panic!("{file}: {error}"));
        for order in [Order::Exact, Order::Fast(1)] {
            match saves::read(&bytes, rules.clone(), order, 0, Arc::new(Threads::new(1)), |_| {}).and_then(|mut w| saves::save(&mut w, rules.clone())) {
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

fn things() {
    let rules = theRules();
    for order in [Order::Exact, Order::Fast(1)] {
        let mut w = logic::begin(order, 1, rules.clone(), 2, Arc::new(Threads::new(1)));
        let team = w[w.the::<PlayerList>().getNthPlayer(0)].m_defaultTeam;
        let all: Vec<ThingTemplateRef> = rules.TheThingFactory.iter().map(|(at, _)| at).collect();
        for (i, template) in all.iter().enumerate() {
            // Where it stood when it stopped says what it was.
            eprint!("{}\r", text::shown(&rules.TheThingFactory[*template].m_nameString));
            w.now(Obj::default(), |w| {
                let it = logic::newObject(w, *template, team);
                setTransformMatrix(&mut w.be(it), &logic::at((i % 64) as f32 * 50.0, (i / 64) as f32 * 50.0, 0.0))
            });
        }
        (0..10).for_each(|_| logic::update(&mut w));
        println!("{order:?}: {} things, {} after ten frames", all.len(), w.the::<logic::GameLogic>().objects.len())
    }
}

fn frames(file: &str, words: &[String]) -> Result<(), String> {
    let word = |name: &str| words.iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='));
    let number = |text: &str| text.parse::<u32>().map_err(|_| format!("{text} is no number"));
    let rules = theRules();
    let mut w = load(file, word("beside"), &rules, Order::Exact, 1).map_err(|error| error.0.to_string())?;
    // The constructors here have drawn some of them already.
    for _ in w.random.draws..word("draws").map_or(Ok(0), number)? {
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
    if let Some(out) = word("save") {
        let bytes = saves::save(&mut w, rules).map_err(|error| error.0.to_string())?;
        std::fs::write(out, bytes).map_err(|error| error.to_string())?
    }
    println!("the logic stands at frame {}. Not there yet: {}", w.frame, world::missing().join(", "));
    Ok(())
}

/// As judge/rustturns.ts does it with the other engine.
fn turns(file: &str, words: &[String]) -> Result<(), String> {
    let word = |name: &str| words.iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='));
    let read = |name: &str| word(name).map_or(Ok(String::new()), std::fs::read_to_string).map_err(|error| error.to_string());
    let rules = theRules();
    let mut w = load(file, word("beside"), &rules, Order::Exact, 1).map_err(|error| error.0.to_string())?;
    let (seeds, wanted) = (saves::seedsOf(&read("like")?), saves::wantedOf(&read("want")?));
    let last = word("last").and_then(|last| last.parse().ok()).unwrap_or(w.frame);
    let mut out = std::fs::File::create(word("log").ok_or("log= is missing")?).map_err(|error| error.to_string())?;
    let mut text = saves::listen(&mut w, &rules, &wanted);
    loop {
        std::io::Write::write_all(&mut out, text.as_bytes()).map_err(|error| error.to_string())?;
        if w.frame >= last {
            break;
        }
        text = saves::frame(&mut w, &rules, &seeds, &wanted)
    }
    println!("{}", world::missing().join("\n"));
    Ok(())
}

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    match (words.first().map(String::as_str), &words.get(1..)) {
        (Some("again"), Some(files)) => again(files),
        (Some("things"), _) => things(),
        (Some("frames"), Some([file, words @ ..])) => {
            if let Err(error) = frames(file, words) {
                eprintln!("{error}");
                std::process::exit(1)
            }
        }
        (Some("where"), _) => println!("{}", std::env::current_exe().map(|path| path.display().to_string()).unwrap_or_default()),
        (Some("turns"), Some([file, words @ ..])) => {
            if let Err(error) = turns(file, words) {
                eprintln!("{error}");
                std::process::exit(1)
            }
        }
        _ => println!("saves again FILE... | saves things | saves frames FILE [NAME=VALUE...]"),
    }
}
