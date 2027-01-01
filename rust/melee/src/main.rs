//! Computer players, everybody against everybody, until one is left, and what one has to know to say whether that is a good game: who lives, who is after whom and how far away he is, who shoots at whom, money and where it comes from, who stands
//! idle, and whose superweapons strike whom. `judge/melee.ts` starts it, and makes tables and pictures of what it says.
//!
//!     melee OUT map=NAME [count=8] [levels=MH] [sides=2,3,4] [seed=1] [cash=10000] [minutes=60] [steps=60] [threads=1] [maps=FOLDER] [order=exact] [teams=3] [sums=yes] [track=FILE] [pro=RULES] [balance=FILE]
//!
//! OUT gets a line of JSON for each minute and for each thing that happens. `teams=3` adds what the teams of player 3 are at, `sums=yes` the sum of the whole state for each minute: games of two builds are the same when it is. `track=FILE` writes what tools/warmap.ts draws. `pro` has the rules of docs/pro-rules.md.
//! `balance=FILE` is a balance set, as `judge/balance.ts --line` writes it.

mod look;
mod track;

use files::FileSystem;
use look::Look;
use object::{Player, PlayerList, REPAIRS, Rules};
use std::sync::Arc;
use std::time::Instant;
use threads::Threads;
use track::Track;
use world::{Idx, Order, World};

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    if let Err(error) = play(&words) {
        eprintln!("{error}");
        std::process::exit(1)
    }
}
fn play(words: &[String]) -> Result<(), String> {
    let out = words.first().ok_or("usage: melee OUT map=NAME [count=8] [levels=MH] ...")?;
    let word = |name: &str| words[1..].iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='));
    let number = |name: &str, other: u32| word(name).map_or(Ok(other), |text| text.parse::<u32>().map_err(|_| format!("{text} is no number")));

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
    let isExact = word("order") == Some("exact");
    let mut rules = Rules::load(&files).map_err(|error| error.to_string())?;
    if !isExact {
        rules.repairFiles(REPAIRS)
    }
    let steps = number("steps", if isExact { 30 } else { 60 })?;
    let settings = settings(
        word("map").ok_or("map=NAME is missing")?,
        number("count", 8)? as usize,
        word("levels").unwrap_or("MH"),
        word("sides").unwrap_or("-1"),
        number("seed", 1)?,
        number("cash", 10000)?,
        word("pro").unwrap_or_default(),
    );
    let settings = start::withBalance(&settings, word("balance"))?;
    let mut game = start::GameInfo::parse(&settings, &rules).ok_or("these settings are not understood")?;
    let order = if isExact { Order::Exact } else { Order::Fast(1) };
    let threads = Arc::new(Threads::new(number("threads", 1)? as usize));
    let (mut w, _) = start::startNewGame(rules, &files, &mut game, order, steps, threads)?;

    let file = std::fs::File::create(out).map_err(|error| format!("{out}: {error}"))?;
    let mut look = Look::new(&mut w, std::io::BufWriter::new(file), word("teams").and_then(|player| player.parse().ok()));
    let failed = |error: std::io::Error| error.to_string();
    let all = computers(&w);
    let mut track = word("track").map(|path| Track::new(&mut w, path, all)).transpose().map_err(failed)?;
    let (last, mut began) = (number("minutes", 60)? * 60 * steps, Instant::now());
    while w.frame < last && !look.isOver {
        logic::update(&mut w);
        look.frame(&mut w);
        if let Some(track) = track.as_mut().filter(|_| w.frame % steps == 0) {
            track.second(&mut w, &look.latest.0, &look.latest.1).map_err(failed)?
        }
        if w.frame % (60 * steps) == 0 || look.isOver {
            let took = std::mem::replace(&mut began, Instant::now()).elapsed().as_secs_f64();
            look.minute(&mut w, took);
            if word("sums").is_some() {
                look.sum(&w)
            }
        }
    }
    if let Some(track) = &mut track {
        track.end().map_err(failed)?
    }
    println!("{}", look.end(&mut w));
    println!("Not there yet: {}", world::missing().join(", "));
    Ok(())
}
/// So many computers, each in no team, with a colour and a place by chance. `sides` and `levels` go round.
fn settings(map: &str, count: usize, levels: &str, sides: &str, seed: u32, cash: u32, pro: &str) -> String {
    let sides: Vec<&str> = sides.split(',').collect();
    let slot = |i: usize| if i < count { format!("C{},-1,{},-1,-1", &levels[i % levels.len()..][..1], sides[i % sides.len()]) } else { "X".into() };
    let slots: Vec<String> = (0..count.max(start::MAX_SLOTS)).map(slot).collect();
    format!("US=1;SR=0;SC={cash};O=N;M=07maps/{map};MC=0;MS=0;SD={seed};C=100;S={}:P{pro}:;", slots.join(":"))
}
/// Those who play here
fn computers(w: &World) -> Vec<Idx<Player>> {
    w.the::<PlayerList>().m_players.iter().copied().filter(|player| w[*player].m_isSkirmishAI).collect()
}
