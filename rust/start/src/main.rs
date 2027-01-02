//! A game from its beginning, in the engine without a picture. The games lie in the folders that ZEROHOUR and GENERALS say.
//!
//!     start "US=1;M=07maps/NAME;...;S=..." [NAME=VALUE...]    the settings as they stand in the head of a recording: judge/start.ts calls them `skirmish SETTINGS`
//!         last=900         up to this frame
//!         dump=OUT         the judge's dump of each frame, in detail=1-2 with all fields
//!         draws=OUT        each random number of a frame, and who has drawn it: the lines `d` of judge/rustturns.ts --log
//!         turns=OUT        what happens in each frame, turn by turn: judge/rustturns.ts --log writes the same of the other engine
//!         save=OUT         the game as it stands then, with the blocks that this engine knows
//!         order=fast       as Optimized, and not as the original: threads=4, on so many
//!         steps=60         so many in a second
//!         trace=OUT        each script that was asked and what it said, and each action that was done
//!         every=300        says how everybody stands, each so many frames, and the sum of the whole state: on other machines and threads it has to be the same
//!         balance=FILE     a balance set, as `judge/balance.ts --line` writes it
//!         ways=NAME:1,..   numbers of rust/computer/src/ways.rs, by which the level Brutal plays, as somebody wants to try them: for all who play at that level in this match
//!         memory=yes       who holds the memory at the peak, and at the end (src/memory.rs)
//!         maps=FOLDER      maps of one's own: a folder for each, as in maps/ of this repository
//!
//!     start everybody count=64 map=Meridian seed=1 levels=MH last=54000 every=1800 long=yes things=OUT
//!                          so many computers on one map, everybody against everybody, until one is left: how they stand, what a frame costs, and in OUT where everything is (judge/above.ts draws it).
//!                          losses=yes says at the end what each has lost and taken in money, and how much of his army fell alone (rust/losses).
//!                          idle=yes says for how many seconds of each minute money lay there with Brutal, and why.
//!                          plans=yes says at the end what the computers have cost in each step, and plans=deep which part of a turn did.
//!                          sizes=yes says each time which parts of the state are the largest.
//!                          lasting=yes: whoever has lost everything with which one builds begins anew, so the war goes on for as long as `last` says.
//!                          beat=20 beats somebody each 20 seconds from the fourth minute on, without a fight.
//!                          keep=FILE writes the whole state whenever it says how they stand, and from=FILE, with the same other words, goes on from there.
//!                          The sum of the whole state stands there after each 1,000 frames. flip=20000 turns one bit over in that frame, for whoever compares two runs. sums=no leaves the sums out.
//!                          write=OUT writes down second by second who stands where and who hurts whom, in the lines of judge/watch.ts (src/played.rs).
//!                          `sides=2,3`, `levels=BH` and `places=0,1` go round. Levels are those of the menus, and N, W and P for whoever is there to be measured by (src/everybody.rs). judge/sixtyfour.ts plays many such matches, judge/levels.ts holds two levels against each other
//!
//!     start where          says where this program lies

mod everybody;
mod plans;
mod played;

use everybody::Watch;
use files::FileSystem;
use object::{Player, PlayerList, Rules, Shown};
use start::memory;
use std::fmt::Write;
use std::sync::Arc;
use std::time::Instant;
use threads::Threads;
use world::{Order, World};

#[global_allocator]
static MEMORY: memory::Watched = memory::Watched;

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    if let Err(error) = play(&words) {
        eprintln!("{error}");
        std::process::exit(1)
    }
}
pub(crate) fn wordIn<'a>(words: &'a [String], name: &str) -> Option<&'a str> {
    words[1..].iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='))
}
fn number(text: &str) -> Result<u32, String> {
    text.parse::<u32>().map_err(|_| format!("{text} is no number"))
}
pub(crate) fn numberIn(words: &[String], name: &str, other: u32) -> Result<u32, String> {
    wordIn(words, name).map_or(Ok(other), number)
}
fn play(words: &[String]) -> Result<(), String> {
    let settings = words
        .first()
        .ok_or("usage: start SETTINGS|everybody [last=FRAME] [dump=OUT] [detail=1-2] [order=fast] [threads=4] [every=300] [changes=take:1@900,back:1@9000]")?;
    let (word, numberOf) = (|name: &str| wordIn(words, name), |name: &str, other: u32| numberIn(words, name, other));
    if settings == "where" {
        println!("{}", std::env::current_exe().map_err(|error| error.to_string())?.display());
        return Ok(());
    }
    if let Some(line) = word("ways") {
        computer::tryWays(line)?
    }
    let isEverybody = settings == "everybody";
    let isWatched = word("memory").is_some();
    if isWatched {
        memory::watch()
    }
    let settings = if isEverybody { everybody::settings(words)? } else { settings.clone() };
    let settings = start::withBalance(&settings, word("balance"))?;
    let order = if word("order").unwrap_or(if isEverybody { "fast" } else { "" }) == "fast" { Order::Fast(1) } else { Order::Exact };
    let mut files = FileSystem::default();
    let first = b"C:\\Generals\\";
    for (path, disk) in [&b""[..], first].into_iter().zip(page::folders()) {
        files.mount(path, disk)
    }
    for map in word("maps").into_iter().flat_map(|folder| std::fs::read_dir(folder).into_iter().flatten().flatten()) {
        files.mount(format!("Maps\\{}", map.file_name().to_string_lossy()).as_bytes(), files::Folder::new(map.path()))
    }
    files.init(first);
    let files = Arc::new(files);
    let mut rules = Rules::load(&files).map_err(|error| error.to_string())?;
    let mut game = start::GameInfo::parse(&settings, &rules).ok_or("these settings are not understood")?;
    if order != Order::Exact {
        rules.repairFiles(game.repairs())
    }
    if isWatched {
        println!("the rules are read: {:.0} MB", memory::taken())
    }
    let threads = Arc::new(Threads::new(numberOf("threads", 1)? as usize));
    let (mut w, rules) = start::startNewGame(rules, &files, &mut game, order, numberOf("steps", 30)?, threads)?;

    if isWatched {
        println!("the game has begun: {:.0} MB", memory::taken())
    }
    let detail = match word("detail").map(|detail| detail.split_once('-').unwrap_or((detail, detail))) {
        Some((first, last)) => number(first)?..=number(last)?,
        None => u32::MAX..=u32::MAX,
    };
    let (last, every) = (numberOf("last", 1)?, numberOf("every", u32::MAX)?);
    if let Some(from) = word("from") {
        let state = std::fs::read(from).map_err(|error| error.to_string())?;
        w.take_state(&mut &state[..]).map_err(|error| error.0.to_string())?
    }
    if isEverybody {
        everybody::cast(words, &mut w)?
    }
    let (mut dump, mut draws) = (String::new(), String::new());
    w.drawn = word("draws").map(|_| Vec::new());
    let mut turns = if word("turns").is_some() { saves::listen(&mut w, &rules, &Default::default()) } else { String::new() };
    let mut trace = String::new();
    w.the_mut::<scripts::ScriptEngine>().m_trace = word("trace").map(|_| Vec::new());
    let mut watch = if isEverybody { Some(Watch::new(words, &mut w)?) } else { None };
    if watch.is_none() {
        println!("{}", standing(&mut w))
    }
    let mut changes = start::changesOf(word("changes").unwrap_or_default())?;
    let (mut isOver, isLasting) = (false, word("lasting").is_some());
    while w.frame < last && !isOver {
        let now = w.frame;
        changes.extract_if(.., |it| it.0 == now).for_each(|(_, change)| orders::dispatch(&mut w, &change));
        if isLasting && now.is_multiple_of(w.steps()) {
            start::keepAlive(&mut w)
        }
        let began = Instant::now();
        if word("turns").is_some() {
            turns += &saves::frame(&mut w, &rules, &Default::default(), &Default::default())
        } else {
            logic::update(&mut w)
        }
        if let Some(said) = &mut w.the_mut::<scripts::ScriptEngine>().m_trace {
            said.drain(..).for_each(|line| trace += &format!("{line}\n"))
        }
        // Nobody looks.
        w.the_mut::<Shown>().0.clear();
        if let Some(watch) = &mut watch {
            isOver = watch.frame(&mut w, began.elapsed().as_secs_f64() * 1000.0);
            if w.frame % every == 0 || isOver {
                watch.report(&mut w);
                if isWatched && (w.frame / every).is_multiple_of(10) {
                    println!("{}", memory::now())
                }
                watch.note(&mut w)?;
                if let Some(keep) = word("keep") {
                    let mut state = Vec::new();
                    w.put_state(&mut state);
                    std::fs::write(keep, state).map_err(|error| error.to_string())?
                }
            }
            continue;
        }
        if let Some(drawn) = &mut w.drawn {
            let _ = writeln!(draws, "frame {}", w.frame);
            drawn.drain(..).for_each(|line| draws += &format!("{line}\n"))
        }
        if word("dump").is_some() {
            let isDetail = detail.contains(&w.frame);
            dump.push_str(&saves::dump(&mut w, rules.clone(), isDetail).map_err(|error| error.0.to_string())?)
        }
        if w.frame % every == 0 {
            println!("{}", standing(&mut w))
        }
    }
    if let Some(out) = word("dump") {
        let _ = writeln!(dump, "end");
        std::fs::write(out, dump).map_err(|error| error.to_string())?
    }
    if let Some(out) = word("turns") {
        std::fs::write(out, turns).map_err(|error| error.to_string())?
    }
    if let Some(out) = word("trace") {
        std::fs::write(out, trace).map_err(|error| error.to_string())?
    }
    if let Some(out) = word("draws") {
        std::fs::write(out, draws).map_err(|error| error.to_string())?
    }
    if let Some(out) = word("save") {
        let bytes = saves::save(&mut w, rules).map_err(|error| error.0.to_string())?;
        std::fs::write(out, bytes).map_err(|error| error.to_string())?
    }
    match &watch {
        Some(watch) => watch.end(&w)?,
        None => println!("{}", standing(&mut w)),
    }
    if isWatched {
        println!("{}", memory::told())
    }
    println!("Not there yet: {}", world::missing().join(", "));
    Ok(())
}
/// Of the whole state
pub(crate) fn sumOf(w: &World) -> u64 {
    w.sums().iter().fold(0, |sum, (_, it)| sum.rotate_left(7) ^ it)
}
/// What each player has
fn standing(w: &mut World) -> String {
    let mut text = format!("frame {}, the sum of all {:016x}:", w.frame, sumOf(w));
    for player in w.the::<PlayerList>().m_players.clone() {
        let things = w.now(player, |w| Player::objects(w, player).filter(|it| !w[*it].isEffectivelyDead()).count());
        let row = &w[player];
        let _ = write!(
            text,
            " | {} {}: {} things, {} dollars, power {} of {}",
            row.m_playerIndex,
            text::shown(&row.m_side),
            things,
            row.m_money.countMoney(),
            row.m_energy.m_energyConsumption,
            row.m_energy.m_energyProduction
        );
    }
    text
}
