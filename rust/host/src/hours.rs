//! What hours do to a match: one is played as fast as it goes, without lines and without guests, with everything that this program does for it otherwise. Each so many minutes it says how large everything has become and how long it takes. What grows without end is a fault, and the lines
//! below show whose: the parts of the state, and what lives how often.

use crate::game::{Game, files};
use crate::log::{Entry, Log};
use crate::play::newViewer;
use crate::setup::Setup;
use crate::{Words, made};
use door::{Door, Viewer};
use orders::Message;
use std::collections::BTreeMap;
use std::path::Path;
use std::sync::Arc;
use std::time::{Duration, Instant};
use threads::Threads;
use world::Spent;

/// Steps from one look of the door to the next, as in a match of many
const BEAT: u32 = 4;
/// So large a letter may be.
const ROOM: usize = 2400;
/// Behind a state much has to be worked out once that is no part of it, so these steps do not count.
const WARM: u32 = 20;
/// So many parts of the state are named in each line.
const NAMED: usize = 14;

pub fn order(kind: i32) -> Message {
    Message { kind: enums::GameMessage_Type(kind), player: 0, arguments: Vec::new() }
}
/// Memory of this program in megabytes: now, and at most since somebody has asked for it last
pub fn memory() -> [usize; 2] {
    let status = std::fs::read_to_string("/proc/self/status").unwrap_or_default();
    let of = |name| status.lines().find_map(|line| line.strip_prefix(name)?.split_whitespace().next()?.parse::<usize>().ok()).unwrap_or(0) / 1024;
    let all = [of("VmRSS:"), of("VmHWM:")];
    let _ = std::fs::write("/proc/self/clear_refs", "5");
    all
}
fn milliseconds<T>(does: impl FnOnce() -> T) -> (T, f64) {
    let began = Instant::now();
    let it = does();
    (it, began.elapsed().as_secs_f64() * 1000.0)
}
/// What took how long since the last line
#[derive(Default)]
struct Took {
    rules: Vec<f64>,
    reads: f64,
    letters: f64,
    bytes: usize,
}

/// `minutes=240 every=15`, and the words of `host play` for the match itself. `lasting=yes`: whoever has lost everything begins anew. `from=FILE`: it goes on from such a state, and with `log=FOLDER` it is the match of a machine. `viewers=64`: for so many letters are written. `save=FOLDER`: the log lies there as with a match that is played, and the state of each line, for
/// `host opens`. `memory=yes`: with each line who holds the memory. It takes longer then.
pub fn hours(words: &Words) -> Result<(), String> {
    let isWatched = words.text("memory").is_some();
    if isWatched {
        start::memory::watch()
    }
    let (files, setup) = (files(words.text("maps").map(Path::new)), setupOf(words)?);
    let (steps, isLasting) = (setup.steps, words.text("lasting").is_some());
    let (last, every) = (words.number("minutes", 240)? * 60 * steps, words.number("every", 15)? * 60 * steps);
    let folder = Path::new(words.text("save").unwrap_or("build/host-hours"));
    let error = |error: std::io::Error| error.to_string();
    let mut game = Game::begin(&files, &setup, Arc::new(Threads::from_environment()))?;
    let mut log = Log::begin(folder, &setup).map_err(error)?;
    game.step(&[]);
    let first = match words.text("from").map(std::fs::read).transpose().map_err(error)? {
        Some(bytes) => match Log::stateIn(&bytes) {
            Some(Entry::State { step, rate, bytes, .. }) => {
                game.take(&bytes, rate)?;
                step
            }
            _ => return Err("from=FILE is no state".into()),
        },
        None => 0,
    };
    let firstState = game.state();
    let mut lastState = firstState.clone();
    let mut door = Door::new(&mut game.world);
    door.look(&mut game.world);
    let players: Vec<u8> = game.players.iter().flatten().copied().cycle().take(words.number("viewers", 64)? as usize).collect();
    let mut viewers: Vec<(Viewer, i32, usize)> = players.iter().map(|it| (newViewer(Some(*it), 7, &door, &game.world), 0, 0)).collect();
    let threads = game.world.threads.clone();
    let middle = f64::from(door.world.across) / 2.0;
    let (began, mut took, mut before) = (Instant::now(), Took::default(), BTreeMap::new());
    for step in first..last {
        let orders = if isLasting && step.is_multiple_of(steps) { vec![order(start::KEEP_ALIVE)] } else { Vec::new() };
        if !orders.is_empty() {
            log.add(&Entry::Step { step, stands: Vec::new(), orders: orders.clone() }.write()).map_err(error)?
        } else if step.is_multiple_of(steps / 30) {
            log.add(&Entry::Ran(step).write()).map_err(error)?
        }
        took.rules.push(milliseconds(|| game.step(&orders)).1);
        if (step + 1).is_multiple_of(BEAT) {
            took.reads += milliseconds(|| door.read(&mut game.world)).1;
            let (_, sees) = milliseconds(|| door.see());
            let at = (step / BEAT) as usize * 37 % 4096;
            let view = seen::View { x: middle * (0.2 + (at % 64) as f64 / 40.0), y: middle * (0.2 + (at / 64) as f64 / 40.0), across: 1200.0, up: 900.0 };
            let write = |(viewer, number, size): &mut (Viewer, i32, usize)| {
                viewer.look(&door);
                *size = viewer.letter(&door, &view, ROOM).len();
                // It comes back a tenth of a second later.
                viewer.confirm(*number - 2, u64::MAX);
                *number += 1
            };
            let (_, letters) = milliseconds(|| threads.each(&mut viewers[..], 1, |_, some| some.iter_mut().for_each(write)));
            took.letters += sees + letters;
            took.bytes += viewers.iter().map(|(.., size)| size).sum::<usize>()
        }
        if (step + 1).is_multiple_of(every) || step + 1 == last {
            let counts: Vec<_> = viewers.iter().map(|(viewer, ..)| viewer.counts()).collect();
            let told = (0..counts.first().map_or(0, |it| it.len())).map(|i| {
                let (name, all) = (counts[0][i].0, counts.iter().map(|it| it[i].1));
                format!("{name} {} ({} at most)", all.clone().sum::<usize>() / counts.len(), all.max().unwrap_or(0))
            });
            println!("    a viewer has {}", told.collect::<Vec<_>>().join(", "));
            let mut all: Vec<Viewer> = viewers.iter().map(|(viewer, ..)| viewer.clone()).collect();
            let (_, anew) = milliseconds(|| all.iter_mut().for_each(Viewer::again));
            println!("    for all of them to begin anew, one after the other: {anew:.0} ms");
            let (kinds, whole) = (viewers.iter().map(|(viewer, ..)| viewer.sureOf()), viewers.len());
            let mut most = kinds.max_by_key(|it| it.values().sum::<usize>()).unwrap_or_default().into_iter().collect::<Vec<_>>();
            most.sort_by_key(|(_, count)| std::cmp::Reverse(*count));
            println!("    of {whole} the one with the most events that must not get lost has, by their kinds: {:?}", most.iter().take(8).collect::<Vec<_>>());
            said(&mut game, step + 1, began, &std::mem::take(&mut took), folder, &mut before)?;
            let state = game.state();
            let (less, shrinks) = milliseconds(|| crate::shrink::shrink(&firstState, &state));
            let (again, stretches) = milliseconds(|| crate::shrink::unshrink(&firstState, &less));
            let isSame = if again.as_ref() == Some(&state) { "" } else { ", AND IT IS NOT THE SAME AGAIN" };
            println!("    without what the first state has: {} kB, {shrinks:.0} ms to shrink it and {stretches:.0} ms back{isSame}", less.len() / 1000);
            std::fs::write(folder.join(format!("less-{}", step + 1)), less).map_err(error)?;
            let less = crate::shrink::shrink(&lastState, &state);
            println!("    without what the one before has: {} kB", less.len() / 1000);
            std::fs::write(folder.join(format!("lesser-{}", step + 1)), less).map_err(error)?;
            lastState = state;
            if isWatched {
                println!("{}", start::memory::now())
            }
        }
        if game.isOver() {
            println!("somebody has won");
            break;
        }
    }
    Ok(())
}
fn said(game: &mut Game, step: u32, began: Instant, took: &Took, folder: &Path, before: &mut BTreeMap<&'static str, usize>) -> Result<(), String> {
    let (mut rules, [now, most]) = (took.rules.clone(), memory());
    rules.sort_by(f64::total_cmp);
    let (count, at) = (rules.len().max(1) as f64, |share: f64| rules.get((rules.len() as f64 * share) as usize).copied().unwrap_or(0.0));
    let (bytes, puts) = milliseconds(|| game.state());
    let (entry, packs) = milliseconds(|| Entry::State { step, rate: game.rate(), stands: Vec::new(), bytes }.write());
    let (written, writes) = milliseconds(|| Log::writeState(folder, step, &entry));
    written.map_err(|error| error.to_string())?;
    let (_, sums) = milliseconds(|| game.sum());
    let log = std::fs::metadata(folder.join("match")).map_or(0, |it| it.len());
    let armies = game.everybody();
    println!(
        "minute {}: {} armies, {} units, {} buildings, {} things since the beginning; {:.1} ms a step for the rules, {:.1} in the middle, {:.1} of 99, {:.0} the longest; {:.1} to read the engine, {:.1} for letters of {:.0} kB a step; {now} MB, at most {most}; the state {:.1} MB: {puts:.0} ms to take it, {packs:.0} to pack, {writes:.0} to write, {sums:.0} for its sum; the log {:.1} MB; {:.0} s since the beginning",
        step / 60 / game.world.steps(),
        armies.len(),
        armies.iter().map(|it| it.units).sum::<u32>(),
        armies.iter().map(|it| it.buildings).sum::<u32>(),
        game.world.nextObjectID(),
        rules.iter().sum::<f64>() / count,
        at(0.5),
        at(0.99),
        at(0.999_999),
        took.reads / count,
        took.letters / count,
        took.bytes as f64 / 1e3 / count,
        entry.len() as f64 / 1e6,
        log as f64 / 1e6,
        began.elapsed().as_secs_f64()
    );
    let mut parts = game.world.weigh();
    parts.sort_by_key(|(_, _, bytes)| std::cmp::Reverse(*bytes));
    let part = |(name, rows, bytes): &(&'static str, usize, usize)| {
        let was = before.insert(name, *bytes).unwrap_or(0);
        format!("{name} {rows}: {} kB ({:+})", bytes / 1000, (*bytes as i64 - was as i64) / 1000)
    };
    println!("    {}", parts.iter().take(NAMED).map(part).collect::<Vec<_>>().join(", "));
    Ok(())
}

/// That of the match whose log lies in `log=FOLDER`, or what the words say
fn setupOf(words: &Words) -> Result<Setup, String> {
    let Some(folder) = words.text("log") else { return made(words) };
    match Log::read(Path::new(folder), 0).map_err(|error| format!("{folder}: {error}"))?.0.into_iter().next() {
        Some(Entry::Begin(setup)) => Ok(setup),
        _ => Err("a match without a beginning".into()),
    }
}

/// `save=FOLDER`: each state that `host hours` has left there, with the words of its match, or `log=FOLDER`: those of a match that a machine plays or has played. How long it takes to read it and to go on with it, and what a step costs then, on `on=4,8` threads: how large a machine has to be
/// for that hour of a match. `deep=yes`: and what of it goes where.
pub fn opens(words: &Words) -> Result<(), String> {
    let files = files(words.text("maps").map(Path::new));
    let folder = Path::new(words.text("log").or(words.text("save")).unwrap_or("build/host-hours"));
    let setup = setupOf(words)?;
    let names = std::fs::read_dir(folder)
        .map_err(|error| error.to_string())?
        .flatten()
        .filter_map(|it| it.file_name().to_str()?.strip_prefix("state-")?.parse::<u32>().ok());
    let mut all: Vec<u32> = names.collect();
    all.sort();
    let counts = words
        .text("on")
        .map_or(Ok(vec![Threads::from_environment().count()]), |text| text.split(',').map(|it| it.parse().map_err(|_| "on=4,8")).collect::<Result<_, _>>())?;
    for (step, count) in all.iter().flat_map(|step| counts.iter().map(move |count| (*step, *count))) {
        let (game, begins) = milliseconds(|| Game::begin(&files, &setup, Arc::new(Threads::new(count))));
        let mut game = game?;
        game.step(&[]);
        let (entry, reads) = milliseconds(|| Log::state(folder, step));
        let Some(Entry::State { rate, bytes, .. }) = entry else { return Err(format!("the state of step {step} cannot be read")) };
        let (taken, takes) = milliseconds(|| game.take(&bytes, rate));
        taken?;
        let (_, first) = milliseconds(|| game.step(&[]));
        println!(
            "second {}: {:.1} MB; {begins:.0} ms to begin a game, {reads:.0} to read the state, {takes:.0} to take it, {first:.0} for the first step; {} MB",
            step / setup.steps,
            bytes.len() as f64 / 1e6,
            memory()[0]
        );
        for rate in [60, 30] {
            game.goOnWith(rate);
            let (mut door, many) = (Door::new(&mut game.world), 20 * rate);
            door.look(&mut game.world);
            (0..WARM).for_each(|_| game.step(&[]));
            let (mut rules, mut looks) = (Vec::new(), 0.0);
            if words.text("deep").is_some() {
                game.world.watch_it(true)
            }
            for i in 1..=many {
                rules.push(milliseconds(|| game.step(&[])).1);
                if i.is_multiple_of(rate / 15) {
                    looks += milliseconds(|| door.read(&mut game.world)).1;
                    door.see()
                }
            }
            let (all, worst) = (rules.iter().sum::<f64>() / 20.0, rules.chunks(rate as usize).map(|it| it.iter().sum::<f64>()).fold(0.0, f64::max));
            println!(
                "    {count} threads, {rate} steps a second: the clock needs {:.0} ms of each second, {all:.0} for the rules ({worst:.0} in the worst second) and {:.0} to read the engine; the sum behind it is {:016x}",
                all + looks / 20.0,
                looks / 20.0,
                game.sum()
            );
            let Some(watch) = game.world.watch.take() else { continue };
            let inSecond = |it: Duration| it.as_secs_f64() * 1000.0 / 20.0;
            let mut stages: Vec<_> =
                watch.stages.iter().map(|it| (inSecond(it.time), format!("{} {:.0} ({:.0})", it.name, inSecond(it.time), inSecond(it.shared)))).collect();
            let named = |(name, it): (&&str, &Spent)| {
                (inSecond(it.all), format!("{name} {:.0} in {}, {:.0} the longest", inSecond(it.all), it.count / 20, it.longest.as_secs_f64() * 1000.0))
            };
            let (mut turns, mut deeds) = (watch.turns.iter().map(named).collect::<Vec<_>>(), watch.sites.iter().map(named).collect::<Vec<_>>());
            for (what, all) in
                [("the stages, milliseconds of a second, and those of them that are shared", &mut stages), ("the turns", &mut turns), ("the deeds", &mut deeds)]
            {
                all.sort_by(|a, b| b.0.total_cmp(&a.0));
                println!("      {what}: {}", all.iter().take(NAMED).map(|(_, text)| text.as_str()).collect::<Vec<_>>().join(", "))
            }
        }
    }
    Ok(())
}
