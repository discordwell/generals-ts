//! One machine plays a match for all, without a window, and sends each player only what he can see. docs/hosted.md says how.
//!
//!     host play port=8100 map=Meridian people=2 computers=6 level=M    a match of its own: it says the ticket of each place. cash=10000 seed=1 steps=60 limit=0 pro=RULES teams=2, watchers=3 late=180 (seconds behind),
//!                                                                      led=yes (computers lead the armies of those who sit there), own=FILE (a ZIP archive with the map)
//!     host stand port=8100 other=ADDRESS:PORT key=FILE                 the second machine: it works the match of the first one out beside it, and goes on with it when that one is gone. Started again in the middle of a match it goes on with what
//!                                                                      lies in save=FOLDER. Both get `other`, and a file with the same key. lasting=yes, or LASTING in the environment: a war that does not end, in which computers lead the armies of people too. For trials
//!     host keep stand port=8100 ...                                    the same, started again whenever it has broken off
//!
//!     host again log=FOLDER watchers=1                                  plays a match that is over once more, for whoever watches: the last ten lie beside save=FOLDER, in FOLDER-past. It goes while somebody is there, and says their tickets
//!     host pace people=0 computers=64 level=MH at=300,780 on=1,2,4,8      how fast the clock can go on so many threads, from the same moments of one match
//!     host lays from=FILE save=FOLDER people=64 led=yes level=H seed=7     a state that `host hours` with the same words has left, as if the match had been played here until then: `host stand save=FOLDER led=yes` goes on with it when
//!                                                                      guests knock, whose tickets this says
//!     host tape from=FILE computers=64 level=H seed=7 seconds=60       what it weighs and takes to keep what the door reads, for those who watch later, and whether they get the same letters out of it byte for byte
//!     host hours people=0 computers=64 minutes=240 every=15 lasting=yes save=FOLDER
//!                                                                      what hours do to a match: how large everything has become, and how long it takes. `host opens` with the same words goes on with each state that it has left
//!     host guests at=127.0.0.1:8100 tickets=FILE seconds=60             guests that a program makes: rust/host/src/robots.rs
//!     host files to=FOLDER                                              copies what of the player's files the rules need: all that a rented machine gets
//!     host same as=FOLDER computers=8 until=3000                        plays a match with the player's files and with those, and says whether both come to the same. With states=600 in the place of a folder the second one takes the
//!                                                                      state of the first one each so many steps, as the second machine does, and with fresh=yes it has begun only then,
//!                                                                      with leads=900 the first one does each so many steps what a program does to the match when it begins to lead,
//!                                                                      and with rates=500 the match changes between sixty steps a second and thirty each so many
//!     host ill people=4 seeds=1-5 minutes=2                              guests who send anything that bytes can say, in matches without lines: rust/host/src/ill.rs
//!
//! The player's folders are ZEROHOUR and GENERALS, maps=FOLDER has more maps, and THREADS says on how many threads it runs.

// Nothing here is part of the rules: what a machine is told in which millisecond may differ.
#![allow(clippy::disallowed_methods, clippy::disallowed_types)]
// What is there only for sockets, or for trials, has no use in a page.
#![cfg_attr(target_family = "wasm", allow(dead_code))]

#[cfg(all(panic = "abort", not(target_family = "wasm")))]
compile_error!("A fault in the letters of one guest would end the match of all. rust/x builds this program so that it does not: `unwinds` in Cargo.toml");

mod along;
mod battle;
mod bytes;
mod curve;
mod disk;
mod faults;
mod flow;
mod form;
mod game;
mod gone;
mod hand;
mod hours;
mod ill;
#[cfg(target_family = "wasm")]
pub mod inpage;
mod late;
mod letters;
mod link;
mod log;
#[cfg(not(target_family = "wasm"))]
mod net;
/// In a page lines and folder are the relay's.
#[cfg(target_family = "wasm")]
#[path = "pagenet.rs"]
mod net;
mod ours;
mod ownmap;
mod pace;
mod pack;
mod people;
mod play;
mod rate;
mod replay;
mod robots;
mod setup;
mod shrink;
mod stand;
#[cfg(test)]
mod strange;
mod sum;
mod tape;
#[cfg(test)]
mod tests;
mod watch;
mod websocket;

#[cfg(not(target_family = "wasm"))]
use form::LARGEST_UP;
use form::{Ticket, WATCHER};
use setup::{Seat, Setup};
use std::path::Path;
use std::sync::Arc;
use std::time::{Duration, Instant};
use threads::Threads;

/// Where the second machine comes, and the relay. How the lines of guests begin.
pub const SPARE: &str = "/spare";
pub const STEER: &str = "/steer";
pub const GUESTS: &str = "/play/";

pub struct Words(Vec<String>);
impl Words {
    fn text(&self, name: &str) -> Option<&str> {
        self.0.iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='))
    }
    fn number(&self, name: &str, other: u32) -> Result<u32, String> {
        self.text(name).map_or(Ok(other), |text| text.parse().map_err(|_| format!("{name}={text} is no number")))
    }
}

/// What src/main.rs does with its words
pub fn run() {
    let mut words = std::env::args().skip(1);
    let command = words.next().unwrap_or_default();
    let words = Words(words.collect());
    let done = match command.as_str() {
        "play" => stand(&words, true),
        "stand" => stand(&words, false),
        "keep" => keep(words.0),
        "where" => std::env::current_exe().map(|it| println!("{}", it.display())).map_err(|error| error.to_string()),
        "again" => again(&words),
        "pace" => pace::pace(&words),
        "lays" => lays(&words),
        "tape" => pace::tape(&words),
        "hours" => hours::hours(&words),
        "battle" => battle::battle(&words),
        "curve" => curve::curve(&words),
        "opens" => hours::opens(&words),
        "guests" => robots::guests(&words),
        "files" => pack(&words),
        "same" => same(&words),
        "ill" => ill::ill(&words),
        _ => Err("host play|stand|keep|again|pace|lays|tape|hours|battle|curve|opens|guests|files|same [NAME=VALUE...]: see rust/host/src/main.rs".into()),
    };
    if let Err(error) = done {
        eprintln!("{error}");
        std::process::exit(1)
    }
}

/// Bytes that nobody can guess
#[cfg(target_family = "wasm")]
pub use net::chance;
#[cfg(not(target_family = "wasm"))]
pub fn chance<const N: usize>() -> [u8; N] {
    use std::io::Read;
    let mut bytes = [0; N];
    std::fs::File::open("/dev/urandom").and_then(|mut file| file.read_exact(&mut bytes)).expect("the system has random numbers");
    bytes
}
pub fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|it| format!("{it:02x}")).collect()
}

/// A match that nobody but this program has made up: people first, then computers, each for himself or in so many teams
fn made(words: &Words) -> Result<Setup, String> {
    let (people, computers) = (words.number("people", 2)?, words.number("computers", 0)?);
    let (watchers, teams, side) = (words.number("watchers", 0)?, words.number("teams", 0)?, words.text("side").unwrap_or("-1"));
    // One for all, or several that take turns: side=2,3
    let sides: Vec<&str> = side.split(',').collect();
    let sideOf = |slot: u32| sides[slot as usize % sides.len()];
    let isOriginal = words.text("rules") == Some("original");
    // Computers lead the armies of those who sit there, and they only look: a whole match with everything in it, without people.
    let isLed = words.text("led").is_some();
    let levels = words.text("level").unwrap_or("M").as_bytes();
    let count = people + computers;
    if !(2..=64).contains(&count) {
        return Err("2 to 64 can play".into());
    }
    let team = |slot: u32| if teams == 0 { -1 } else { (slot % teams) as i32 };
    let slot = |slot: u32| match slot {
        _ if slot < people && !isLed => format!("HP{slot},0,0,TT,-1,{},-1,{},1:", sideOf(slot), team(slot)),
        _ if slot < count => format!("C{},-1,{},-1,{}:", levels[slot as usize % levels.len()] as char, sideOf(slot), team(slot)),
        _ => "X:".into(),
    };
    let slots: String = (0..count.max(8)).map(slot).collect();
    let (map, seed, cash) = (words.text("map").unwrap_or("Meridian"), words.number("seed", u32::from_le_bytes(chance()) >> 1)?, words.number("cash", 10000)?);
    let seat = |slot: u8, name: String| Seat { ticket: chance(), slot, name, away: 0 };
    let seats: Vec<Seat> = (0..people as u8)
        .map(|slot| seat(slot, format!("Player {}", slot + 1)))
        .chain((0..watchers).map(|i| seat(WATCHER, format!("Watcher {}", i + 1))))
        .collect();
    Ok(Setup {
        name: format!("own-{}", hex(&chance::<4>())),
        number: 1,
        settings: format!(
            "US=1;SR={};SC={cash};O=N;M=07maps/{map};MC=0;MS=0;SD={seed};C=100;S={slots}{}P{}:;",
            words.number("limit", 0)?,
            if isOriginal { "" } else { "R1:" },
            words.text("pro").unwrap_or("")
        ),
        steps: words.number("steps", if isOriginal { 30 } else { 60 })?,
        wait: waiting(words, if count >= 32 { 20 } else { 30 })?,
        strength: 1,
        watchDelay: words.number("late", 0)?,
        gathering: words.number("gathering", 120)?,
        host: seats.first().map_or([0; 16], |it: &Seat| it.ticket),
        seats,
        map: words.text("own").map(std::fs::read).transpose().map_err(|error| error.to_string())?.unwrap_or_default(),
    })
}
/// `wait=10/60/lost`, as the host of a room sets it: src/net/protocol.ts
fn waiting(words: &Words, usual: u32) -> Result<setup::Waiting, String> {
    use setup::{Then, Waiting};
    let Some(text) = words.text("wait") else { return Ok(Waiting { each: usual, inAll: 1800, then: Then::Computer }) };
    let wrong = || format!("{text}: SECONDS/IN ALL/computer, lost, allies or stands");
    let parts: Vec<&str> = text.split('/').collect();
    let [each, inAll, then] = parts[..] else { return Err(wrong()) };
    let then = match then {
        "computer" => Then::Computer,
        "lost" => Then::Lost,
        "allies" => Then::Allies,
        "stands" => Then::Stands,
        _ => return Err(wrong()),
    };
    Ok(Waiting { each: each.parse().map_err(|_| wrong())?, inAll: inAll.parse().map_err(|_| wrong())?, then })
}
#[cfg(target_family = "wasm")]
fn listen(_: &Words) -> Result<net::Net, String> {
    Err("a page has no doors: rust/web/src/host.rs".into())
}
#[cfg(not(target_family = "wasm"))]
fn listen(words: &Words) -> Result<net::Net, String> {
    let proxies = words.text("proxies").unwrap_or("").split(',').filter_map(|it| it.parse().ok()).collect();
    let options = net::Options { proxies, most: LARGEST_UP, guests: GUESTS, ours: &[SPARE, STEER], ofLeader: SPARE };
    let address = format!("{}:{}", words.text("at").unwrap_or("0.0.0.0"), words.number("port", 8100)?);
    let net = net::Net::listen(&address, options).map_err(|error| format!("{address}: {error}"))?;
    println!("port {}", net.address.port());
    Ok(net)
}
/// The key of those who are ours, from a file that lies on both machines
fn key(words: &Words) -> Result<String, String> {
    let Some(file) = words.text("key") else { return Ok(hex(&chance::<32>())) };
    let key = std::fs::read_to_string(file).map_err(|error| format!("{file}: {error}"))?.trim().to_string();
    if key.len() < 32 { Err(format!("{file}: a key has 32 letters at least")) } else { Ok(key) }
}

/// `host play` begins with a match that it makes up itself, `host stand` with what the other machine or its own disk has.
fn stand(words: &Words, isFirst: bool) -> Result<(), String> {
    // Started again after a fault it goes on with the match that lies there.
    let tries = words.number("tries", 0)? as usize;
    let first = if isFirst && tries == 0 { Some(made(words)?) } else { None };
    let stand = stand::Stand {
        files: game::files(words.text("maps").map(Path::new)),
        folders: folders(words.text("maps")),
        threads: Arc::new(Threads::from_environment()),
        other: words.text("other").map(Into::into),
        key: key(words)?,
        save: words.text("save").unwrap_or("build/host").into(),
        isLed: words.text("led").is_some(),
        slow: Duration::from_millis(u64::from(words.number("slow", 0)?)),
        tries,
        // tools/machine.ts gives a machine words for its environment.
        isLasting: words.text("lasting").is_some() || std::env::var_os("LASTING").is_some(),
    };
    let net = listen(words)?;
    for Seat { ticket, slot, .. } in first.iter().flat_map(|it| &it.seats) {
        println!("ticket {slot} {}", hex(ticket as &Ticket))
    }
    stand.run(net, first.map(|setup| ours::Next { setup, ..Default::default() }), isFirst)
}

/// As `line::Along` reads them: the maps lie among those of the game.
pub(crate) fn folders(maps: Option<&str>) -> [Arc<dyn files::Disk>; 2] {
    let [zeroHour, generals] = page::folders();
    [maps.map_or(zeroHour.clone(), |maps| files::withMaps(zeroHour, files::Folder::new(maps))), generals]
}

fn again(words: &Words) -> Result<(), String> {
    let folder = Path::new(words.text("log").ok_or("log=FOLDER")?);
    let (entries, state) = log::Log::read(folder).map_err(|error| format!("{}: {error}", folder.display()))?;
    let Some(log::Entry::Begin(mut setup)) = entries.first().cloned() else { return Err("a match without a beginning".into()) };
    // Nobody knows the tickets of those who have played it.
    setup.seats.iter_mut().for_each(|it| it.ticket = chance());
    let players = setup.seats.len();
    setup.seats.extend((1..=words.number("watchers", 1)?).map(|i| Seat { ticket: chance(), slot: WATCHER, name: format!("Watcher {i}"), away: 0 }));
    (setup.watchDelay, setup.gathering) = (0, 0);
    let (files, threads) = (game::files(words.text("maps").map(Path::new)), Arc::new(Threads::from_environment()));
    let mut game = game::Game::begin(&files, &setup, threads)?;
    let before = match state {
        Some(log::Entry::State { step, rate, bytes, .. }) => {
            game.step(&[]);
            game.take(&bytes, rate)?;
            Some(play::Before { step, ..Default::default() })
        }
        _ => None,
    };
    let net = listen(words)?;
    for Seat { ticket, slot, .. } in &setup.seats[players..] {
        println!("ticket {slot} {}", hex(ticket))
    }
    let ours = ours::Ours::new(&key(words)?);
    let place = play::Place { folder, other: None, isLasting: false, isLed: false };
    play::Play::new(net, ours, setup, game, before, None, place).again(entries).run();
    Ok(())
}

fn lays(words: &Words) -> Result<(), String> {
    let (setup, folder) = (made(words)?, Path::new(words.text("save").unwrap_or("build/host")));
    let bytes = std::fs::read(words.text("from").ok_or("from=FILE")?).map_err(|error| error.to_string())?;
    let Some(log::Entry::State { step, .. }) = log::Log::stateIn(&bytes) else { return Err("from=FILE is no state".into()) };
    let error = |error: std::io::Error| error.to_string();
    log::Log::begin(folder, &setup).map_err(error)?.add(&log::Entry::Ran(step).write()).map_err(error)?;
    std::fs::write(folder.join(format!("state-{step}")), bytes).map_err(error)?;
    setup.seats.iter().for_each(|Seat { ticket, slot, .. }| println!("ticket {slot} {}", hex(ticket)));
    Ok(())
}

fn pack(words: &Words) -> Result<(), String> {
    let to = Path::new(words.text("to").ok_or("to=FOLDER")?);
    if to.read_dir().is_ok_and(|mut all| all.next().is_some()) {
        return Err(format!("{}: something is there already", to.display()));
    }
    for (kind, (count, size)) in pack::pack(&game::files(words.text("maps").map(Path::new)), to)? {
        println!("{count} files .{kind}, {:.1} MB", size as f64 / 1e6)
    }
    Ok(())
}

/// Who has run for so long without a fault begins to count anew.
const STEADY: Duration = Duration::from_secs(90);
/// Runs this program with these words and starts it again when it breaks off, by a fault of its own or because somebody has ended it. It is over when the program says so itself.
fn keep(words: Vec<String>) -> Result<(), String> {
    let program = std::env::current_exe().map_err(|error| error.to_string())?;
    let mut tries = 0;
    loop {
        let began = Instant::now();
        let status = std::process::Command::new(&program).args(&words).arg(format!("tries={tries}")).status().map_err(|error| error.to_string())?;
        if status.success() {
            return Ok(());
        }
        tries = if began.elapsed() > STEADY { 0 } else { tries + 1 };
        println!("it has broken off ({status}), and starts again");
        std::thread::sleep(Duration::from_millis(300))
    }
}

fn same(words: &Words) -> Result<(), String> {
    let (maps, states, rates) = (words.text("maps").map(Path::new), words.number("states", 0)?, words.number("rates", 0)?);
    let leads = words.number("leads", 0)?;
    let isFresh = words.text("fresh").is_some();
    let setup = made(words)?;
    let begin = |files| game::Game::begin(&files, &setup, Arc::new(Threads::from_environment()));
    let others = words.text("as").map_or_else(|| game::files(maps), |other| game::filesIn([files::Folder::new(other), files::Folder::new("")], None));
    let mut both = [begin(game::files(maps))?, begin(others)?];
    for step in 0..words.number("until", 3000)? {
        if states > 0 && step % states == 0 && step > 0 {
            let state = both[0].state();
            if isFresh {
                both[1] = begin(game::files(maps))?;
                both[1].step(&[])
            }
            both[1].take(&state, both[0].rate())?
        }
        if rates > 0 && step % rates == 0 && step > 0 {
            let rate = if both[0].rate() == rate::FEW { setup.steps } else { rate::FEW };
            both[0].goOnWith(rate);
            // As the second machine hears of it in time, or comes only then.
            if step / rates % 2 == 0 {
                both[1].goOnWith(rate)
            } else {
                let state = both[0].state();
                both[1].take(&state, rate)?
            }
        }
        if leads > 0 && step % leads == 0 && step > 0 {
            let mut door = door::Door::new(&mut both[0].world);
            door.look(&mut both[0].world);
            both[0].armies();
        }
        if step % if states + rates + leads > 0 { 10 } else { 100 } == 0 && both[0].sum() != both[1].sum() {
            for it in both[0].world.differences(&both[1].state(), 3).map_err(|error| error.0)? {
                println!("  {} {}: {}: {}  |  {}", it.part, it.whose, it.field, it.mine, it.its)
            }
            return Err(format!("they differ in step {step}"));
        }
        for game in &mut both {
            game.step(&[]);
            game.forgetShown()
        }
    }
    println!("the same: {:016x}", both[0].sum());
    Ok(())
}
