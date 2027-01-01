//! Saved games in the engine without a picture. The games lie in the folders that ZEROHOUR and GENERALS say.
//!
//!     saves again FILE...                  each is loaded and written again: is it the same byte for byte?
//!     saves things                         every thing of the game is made once, and there are ten frames: does one of them stop the engine?
//!     saves battle FILE beside=FILE [last=54000] [every=1800] [order=exact] [steps=60] [threads=4] [long=yes] [facts=yes] [scripts=WORD] [seed=WORDS] [number=7]    computer players fight to the end, and a line for each minute says how they stand
//!         The frames are the original's, 30 a second. In the fast order the files are repaired, as in Optimized.
//!     saves frames FILE [NAME=VALUE...]    loads it and runs it on, in the original's order, as judge/port.ts --start "load FILE" does. The words are its options:
//!         last=6030        up to this frame
//!         dump=OUT         the judge's dump of each frame, in detail=6001-6002 with all fields
//!         turns= parts= holes= deeds=OUT    frames with holes: object/src/holes.rs
//!         beside=FILE      what the saved game does not say of the map: judge/port.ts --beside writes it
//!         save=OUT         the game as it stands then
//!         trace=OUT        what scripts were asked and have done in each frame, for judge/rustscripts.ts
//!         draws=77         how many random numbers the other engine had drawn when it had loaded the file
//!     ... play .. watch=1                  and where the time of a frame goes
//!     saves play FILE... [seconds=180] [steps=30] [threads=1]    each as people play it, in the fast order: does it stop, and what is asked for that nobody has written? With any number of threads the sum is the same. For judge/rustmaps.ts
//!     saves turns FILE log=OUT [last=6030] [like=LOG] [want=FILE] [turns= parts= holes=] [from=6000] [seed=WORDS] [brief=OUT] [victory=yes] [trace=OUT]    what happens in each frame, turn by turn: src/judge.rs. For judge/rustjudge.ts, as `saves where`, which says where this program lies

mod battle;
mod facts;

use enums::VictoryType;
use files::FileSystem;
use object::{Holes, ModuleClasses, Obj, PlayerList, REPAIRS, Rules, ThingTemplateRef, setTransformMatrix, swallowed};
use players::VictoryConditions;
use saves::SavedGame;
use std::fmt::Write;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

/// Those of the files, for a game of Optimized with their repairs, and for a saved game also those of its map: missions have many of their own.
fn theRules(game: Option<&str>, isOptimized: bool) -> Rules {
    let mut files = FileSystem::default();
    let first = b"C:\\Generals\\";
    // The first game has no other one beside it.
    math::basetype::RTS::setGenerals(page::folders()[1].list("").is_empty());
    for (path, disk) in [&b""[..], first].into_iter().zip(page::folders()) {
        files.mount(path, disk)
    }
    files.init(first);
    let files = Arc::new(files);
    let mut rules = Rules::load(&files).unwrap_or_else(|error| panic!("{error}"));
    let game = game.and_then(|file| SavedGame::read(&std::fs::read(file).ok()?).ok());
    if isOptimized {
        // One by the rules of the original is played as if it had begun today.
        rules.repairFiles(game.as_ref().and_then(|game| game.repairs().ok()).filter(|repairs| *repairs > 0).unwrap_or(REPAIRS))
    }
    let map = game.as_ref().and_then(|game| game.mapName().ok()?);
    if let Some(at) = map.as_ref().and_then(|map| map.iter().rposition(|byte| *byte == b'\\')) {
        for name in ["map.ini", "solo.ini"] {
            if let Some(text) = files.readFile(&[&map.as_ref().unwrap()[..=at], name.as_bytes()].concat()) {
                rules.loadMapText(name.as_bytes(), text).unwrap_or_else(|error| panic!("{error}"))
            }
        }
    }
    if let Some(list) = game.and_then(|game| game.balance().unwrap_or_else(|error| panic!("{}", error.0))) {
        object::Changes::read(&list).and_then(|changes| rules.change(&changes.all)).unwrap_or_else(|error| panic!("{error}"))
    }
    rules
}
fn load(file: &str, beside: Option<&str>, rules: &Arc<Rules>, order: Order, threads: usize) -> xfer::Result<World> {
    loadAs(file, beside, rules, order, 0, threads)
}
/// `seed`: of the random numbers in the fast order
fn loadAs(file: &str, beside: Option<&str>, rules: &Arc<Rules>, order: Order, seed: u32, threads: usize) -> xfer::Result<World> {
    let read = |file: &str| std::fs::read(file).unwrap_or_else(|error| panic!("{file}: {error}"));
    let mut bytes = read(file);
    if let Some(beside) = beside {
        bytes = SavedGame::read(&bytes)?.beside(SavedGame::read(&read(beside))?).write()?
    }
    saves::load(&bytes, rules.clone(), order, seed, Arc::new(Threads::new(threads)))
}

fn again(files: &[String]) {
    let rules = Arc::new(theRules(None, false));
    let mut good = 0;
    for file in files {
        let bytes = std::fs::read(file).unwrap_or_else(|error| panic!("{file}: {error}"));
        // In the exact order a dozer keeps what the original leaves him when it loads, and the file does not have that.
        for order in [Order::Fast(1)] {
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
    println!("{good} of {} the same", files.len())
}

fn things() {
    let rules = Arc::new(theRules(None, false));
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
    let rules = Arc::new(theRules(Some(file), false));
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
    w.the_mut::<scripts::ScriptEngine>().m_trace = word("trace").map(|_| Vec::new());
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
    if let (Some(out), Some(trace)) = (word("trace"), w.the_mut::<scripts::ScriptEngine>().m_trace.take()) {
        std::fs::write(out, trace.join("\n")).map_err(|error| error.to_string())?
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
    let rules = Arc::new(theRules(Some(file), false));
    let mut w = load(file, word("beside"), &rules, Order::Exact, 1).map_err(|error| error.0.to_string())?;
    let holes = Holes::new(w.the::<ModuleClasses>(), word("turns").unwrap_or("all"), word("parts").unwrap_or("all"), word("holes").unwrap_or(""))?;
    w.put(holes);
    if word("victory").is_some() {
        VictoryConditions::cachePlayerPtrs(&mut w);
        w.the_mut::<VictoryConditions>().m_victoryConditions = VictoryType::VICTORY_NOBUILDINGS.0;
        // Somebody watches, and when one is left the game is over for him: from then on no script does anything.
        let watcher = w.the::<PlayerList>().m_players.iter().position(|player| w[*player].m_observer).map(|at| at as u8);
        w.the_mut::<scripts::ScriptEngine>().m_localPlayer = watcher
    }
    let (seeds, wanted) = (saves::seedsOf(&read("like")?), saves::wantedOf(&read("want")?));
    let last = word("last").and_then(|last| last.parse().ok()).unwrap_or(w.frame);
    if let Some(words) = word("seed") {
        saves::startFrom(&mut w, words)
    }
    let create = |path: &str| std::fs::File::create(path).map_err(|error| error.to_string());
    let write = |out: &mut std::fs::File, text: String| std::io::Write::write_all(out, text.as_bytes()).map_err(|error| error.to_string());
    if let Some(path) = word("brief") {
        let mut out = create(path)?;
        write(&mut out, saves::brief(&mut w, &rules))?;
        while w.frame < last {
            logic::update(&mut w);
            write(&mut out, saves::brief(&mut w, &rules))?
        }
    } else {
        let mut out = create(word("log").ok_or("log= is missing")?)?;
        let from = word("from").and_then(|from| from.parse().ok()).unwrap_or(0);
        while w.frame < from {
            logic::update(&mut w)
        }
        w.the_mut::<scripts::ScriptEngine>().m_trace = word("trace").map(|_| Vec::new());
        let mut text = saves::listen(&mut w, &rules, &wanted);
        loop {
            write(&mut out, text)?;
            if w.frame >= last {
                break;
            }
            text = saves::frame(&mut w, &rules, &seeds, &wanted)
        }
        if let (Some(out), Some(trace)) = (word("trace"), w.the_mut::<scripts::ScriptEngine>().m_trace.take()) {
            std::fs::write(out, trace.join("\n")).map_err(|error| error.to_string())?
        }
    }
    println!("{}", world::missing().join("\n"));
    Ok(())
}

/// Each file as people play it: in the fast order, `steps` a second, for so many seconds. A line for what has become of it, and one for each thing that it has asked for and nobody has written, with how often.
fn play(files: &[String], words: &[String]) {
    let word = |name: &str| words.iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('=')?.parse::<u32>().ok());
    let (steps, seconds, threads) = (word("steps").unwrap_or(30), word("seconds").unwrap_or(180), word("threads").unwrap_or(1));
    std::panic::set_hook(Box::new(|info| eprintln!("  {info}\n{}", whereOf(&std::backtrace::Backtrace::force_capture().to_string()))));
    for file in files {
        let rules = Arc::new(theRules(Some(file), true).finish(steps));
        let beside = file.replace(".sav", ".beside");
        let beside = std::path::Path::new(&beside).exists().then_some(&beside[..]);
        let (mut frame, mut slowest, begin) = (0, std::time::Duration::ZERO, std::time::Instant::now());
        let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| -> Result<String, String> {
            let mut w = load(file, beside, &rules, Order::Fast(1), threads as usize).map_err(|error| error.0.to_string())?;
            let (from, began) = (w.frame, w.all::<object::Object>().count());
            if word("watch").is_some() {
                w.watch_it(true)
            }
            while w.frame < from + seconds * steps {
                let begin = std::time::Instant::now();
                logic::update(&mut w);
                slowest = slowest.max(begin.elapsed());
                frame = w.frame
            }
            if let Some(watch) = w.watch.take() {
                let of = |time: std::time::Duration| time.as_secs_f64() * 1e6 / f64::from(w.frame - from);
                let mut stages: Vec<(&str, f64, f64)> = watch.stages.iter().map(|it| (it.name, of(it.time), of(it.time.saturating_sub(it.shared)))).collect();
                stages.sort_by(|a, b| b.1.total_cmp(&a.1));
                println!("  microseconds of a frame, and what of them is on one thread:");
                stages.iter().filter(|it| it.1 >= 1.0).for_each(|(name, all, alone)| println!("    {name}\t{all:.0}\t{alone:.0}"))
            }
            let sum = w.sums().iter().fold(0u64, |all, (_, sum)| all.rotate_left(5) ^ sum);
            Ok(format!("{began} things, then {}; {}; all sums {sum:016x}", w.all::<object::Object>().count(), whoHasWhat(&mut w)))
        }));
        let end = match result {
            Ok(Ok(end)) => end,
            Ok(Err(error)) => format!("NOT LOADED: {error}"),
            Err(_) => "STOPPED".into(),
        };
        println!("{file}: to frame {frame}, {:.2} ms a frame, the slowest {slowest:.1?}: {end}", begin.elapsed().as_secs_f64() * 1e3 / f64::from(frame.max(1)));
        for (what, times) in world::missingTimes() {
            println!("  missing\t{times}\t{what}")
        }
    }
}
/// Of each player who can win: how many buildings and how many others he has, and his money. judge/rustmaps.ts says the same of the other engine.
fn whoHasWhat(w: &mut World) -> String {
    let all: Vec<Obj> = w.all().collect();
    w.ask(|w| {
        let count = |player: u8, isBuilding: bool| {
            let is = |it: &&Obj| {
                !w[**it].isEffectivelyDead()
                    && object::Object::getPlayerIndex(w, **it) == Some(player)
                    && object::Object::isKindOf(w, **it, enums::KindOfType::KINDOF_STRUCTURE) == isBuilding
            };
            all.iter().filter(is).count()
        };
        let list = w.the::<object::PlayerList>();
        let row = |player: u8| {
            let it = &w[list.getNthPlayer(player)];
            format!("{}+{} ${}", count(player, true), count(player, false), it.m_money.m_money)
        };
        // The neutral one, the civilians and whoever watches
        (0..list.getPlayerCount() as u8).filter(|player| w[list.getNthPlayer(*player)].m_ai.is_some()).map(row).collect::<Vec<_>>().join(", ")
    })
}
/// Of a trace of calls those that are ours
fn whereOf(trace: &str) -> String {
    let lines: Vec<&str> = trace.lines().collect();
    let ours = |two: &&[&str]| two[1].trim_start().starts_with("at ") && !two[1].contains("rustc") && !two[1].contains("library/");
    lines.windows(2).filter(ours).take(14).map(|two| format!("    {} {}\n", two[0].trim(), two[1].trim())).collect()
}

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    match (words.first().map(String::as_str), &words.get(1..)) {
        (Some("again"), Some(files)) => again(files),
        (Some("things"), _) => things(),
        (Some("battle"), Some([file, words @ ..])) => {
            let word = |name: &str| words.iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='));
            let number = |name: &str, other: u32| word(name).and_then(|it| it.parse().ok()).unwrap_or(other);
            let order = if word("order") == Some("exact") { Order::Exact } else { Order::Fast(1) };
            let rules = Arc::new(theRules(Some(file), order != Order::Exact).finish(number("steps", 30)));
            match loadAs(file, word("beside"), &rules, order, number("number", 0), number("threads", 1) as usize) {
                Ok(mut w) => {
                    if let (Order::Exact, Some(words)) = (order, word("seed")) {
                        saves::startFrom(&mut w, words)
                    }
                    let facts = word("facts").map(|_| facts::Facts::default());
                    battle::battle(w, number("last", 54000), number("every", 1800), word("long").is_some(), word("scripts"), facts)
                }
                Err(error) => {
                    eprintln!("{}", error.0);
                    std::process::exit(1)
                }
            }
        }
        (Some("frames"), Some([file, words @ ..])) => {
            if let Err(error) = frames(file, words) {
                eprintln!("{error}");
                std::process::exit(1)
            }
        }
        (Some("play"), Some(words)) => {
            let (options, files): (Vec<String>, Vec<String>) = words.iter().cloned().partition(|word| word.contains('='));
            play(&files, &options)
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
