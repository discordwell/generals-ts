//! Computer players, everybody against everybody, until one is left, and what one has to know to say whether that is a good game: who lives, who is after whom and how far away he is, who shoots at whom, money and where it comes from, who stands
//! idle, and whose superweapons strike whom. `judge/melee.ts` starts it, and makes tables and pictures of what it says.
//!
//!     melee OUT map=NAME [count=8] [levels=MH] [sides=2,3,4] [seed=1] [cash=10000] [minutes=60] [steps=60] [threads=1] [maps=FOLDER] [order=exact] [teams=3] [sums=yes] [falls=yes] [deeds=yes] [ways=NAME:1,OTHER:0.5] [deal=yes] [allied=2] [track=FILE] [sweep=FILE] [pro=RULES] [balance=FILE] [keep=FILE] [from=FILE]
//!
//! OUT gets a line of JSON for each minute and for each thing that happens. `teams=3` adds what the teams of player 3 are at, `sums=yes` the sum of the whole state for each minute: games of two builds are the same when it is. `ways` sets numbers of computer/src/ways.rs, by which Brutal plays. `falls=yes` says every ten seconds what one has to know to say why somebody fell. `allied=2` lets each two who follow each other in `levels` play together. `deal=yes` deals the places evenly, for whoever asks who wins from where. `track=FILE` writes what tools/warmap.ts draws, and `sweep=FILE` beside it which squads search the map for somebody who hides. `pro` has the rules of docs/pro-rules.md.
//! `deeds=yes` counts what is done beside driving and shooting: powers, captured houses, planes, bridges, crates, tunnels.
//! `keep=FILE` writes the whole state every ten minutes, into FILE.10, FILE.20 and so on, and `from=FILE.20` with the same other words goes on from there, in a program with the same rows: so the end of a long war can be tried with other rules without its beginning.
//! `balance=FILE` is a balance set, as `judge/balance.ts --line` writes it.

mod deeds;
mod falls;
mod look;

use files::FileSystem;
use look::{Look, squadsOf};
use object::{AIPlayer, AISkirmishPlayer, Player, PlayerList, REPAIRS, Rules, Shown};
use std::io::Write;
use std::sync::Arc;
use std::time::Instant;
use threads::Threads;
use warmap::{Warmap, Who};
use world::{Idx, Order, World};

/// The picture of the ground has so many points on a side.
const GROUND: usize = 1080;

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
    computer::tryWays(word("ways").unwrap_or_default())?;
    let steps = number("steps", if isExact { 30 } else { 60 })?;
    let settings = settings(
        word("map").ok_or("map=NAME is missing")?,
        number("count", 8)? as usize,
        word("levels").unwrap_or("MH"),
        word("sides").unwrap_or("-1"),
        number("seed", 1)?,
        number("cash", 10000)?,
        word("pro").unwrap_or_default(),
        word("deal").is_some(),
        number("allied", 1)? as usize,
    );
    let settings = start::withBalance(&settings, word("balance"))?;
    let mut game = start::GameInfo::parse(&settings, &rules).ok_or("these settings are not understood")?;
    let order = if isExact { Order::Exact } else { Order::Fast(1) };
    let threads = Arc::new(Threads::new(number("threads", 1)? as usize));
    let (mut w, _) = start::startNewGame(rules, &files, &mut game, order, steps, threads)?;

    // N: Hard, without the money that its scripts hand it
    let levels = word("levels").unwrap_or("MH").as_bytes();
    for (_, player) in computers(&w).into_iter().enumerate().filter(|(i, _)| levels[i % levels.len()] == b'N') {
        if let Some(ai) = w[player].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)) {
            w.now(player, |w| w[ai].m_isPoor = true)
        }
    }
    if let Some(from) = word("from") {
        let state = std::fs::read(from).map_err(|error| format!("{from}: {error}"))?;
        w.take_state(&mut &state[..]).map_err(|error| error.0.to_string())?
    }
    let file = std::fs::File::create(out).map_err(|error| format!("{out}: {error}"))?;
    let mut look = Look::new(&mut w, std::io::BufWriter::new(file), word("teams").and_then(|player| player.parse().ok()));
    let mut falls = word("falls").map(|_| falls::Falls::default());
    let mut deeds = word("deeds").map(|_| deeds::Deeds::default());
    let failed = |error: std::io::Error| error.to_string();
    let all = computers(&w);
    let mut track = match word("track") {
        Some(path) => {
            let who = |(i, player)| Who { player, number: i as u8 + 1, name: String::new() };
            let war = Warmap::new(&w, all.into_iter().enumerate().map(who).collect());
            let mut file = std::io::BufWriter::new(std::fs::File::create(path).map_err(failed)?);
            file.write_all(&war.head(&mut w, GROUND)).map_err(failed)?;
            Some((war, file))
        }
        None => None,
    };
    let mut sweep = word("sweep").map(std::fs::File::create).transpose().map_err(failed)?.map(std::io::BufWriter::new);
    let (last, mut began) = (number("minutes", 60)? * 60 * steps, Instant::now());
    while w.frame < last && !look.isOver {
        logic::update(&mut w);
        if let Some(falls) = &mut falls {
            look.fell(&mut w, falls)
        }
        look.frame(&mut w);
        let shown = std::mem::take(&mut w.the_mut::<Shown>().0);
        if let Some(line) = deeds.as_mut().and_then(|deeds| deeds.frame(&mut w, &shown)) {
            look.say(&line)
        }
        if let Some((war, file)) = &mut track {
            war.heard(&shown);
            if w.frame.is_multiple_of(steps) {
                file.write_all(&war.second(&mut w)).map_err(failed)?
            }
        }
        if let Some(file) = &mut sweep
            && w.frame.is_multiple_of(steps)
            && let Some(line) = squadsOf(&mut w)
        {
            file.write_all(line.as_bytes()).map_err(failed)?
        }
        if w.frame % (60 * steps) == 0 || look.isOver {
            let took = std::mem::replace(&mut began, Instant::now()).elapsed().as_secs_f64();
            look.minute(&mut w, took);
            if word("sums").is_some() {
                look.sum(&w)
            }
            if let Some(keep) = word("keep").filter(|_| w.frame % (600 * steps) == 0) {
                let (path, mut state) = (format!("{keep}.{}", w.frame / (60 * steps)), Vec::new());
                w.put_state(&mut state);
                std::fs::write(&path, state).map_err(|error| format!("{path}: {error}"))?
            }
        }
    }
    if let Some((war, file)) = &mut track {
        // Who has won is seen when the last of the others has fallen.
        for _ in 0..3 {
            (0..steps).for_each(|_| logic::update(&mut w));
            file.write_all(&war.second(&mut w)).map_err(failed)?
        }
        file.flush().map_err(failed)?
    }
    if let Some(deeds) = &deeds {
        let line = deeds.say(&mut w);
        look.say(&line)
    }
    println!("{}", look.end(&mut w));
    println!("Not there yet: {}", world::missing().join(", "));
    Ok(())
}
/// So many computers, each in no team, with a colour and a place by chance. `sides` and `levels` go round. With `deal` the first places of the map are dealt out evenly: the game puts the second player as far from the first as it can and so on,
/// so a place has always about the same number in the row, and who is asked first takes the better enemy.
#[allow(clippy::too_many_arguments)]
fn settings(map: &str, count: usize, levels: &str, sides: &str, seed: u32, cash: u32, pro: &str, deal: bool, allied: usize) -> String {
    let (mut places, mut chance): (Vec<i32>, u64) = ((0..count as i32).collect(), u64::from(seed) + 1);
    for i in (1..count).rev() {
        chance = chance.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        places.swap(i, (chance >> 33) as usize % (i + 1))
    }
    let place = |i: usize| if deal { places[i] } else { -1 };
    let sides: Vec<&str> = sides.split(',').collect();
    let slot = |i: usize| {
        if i < count {
            format!(
                "C{},-1,{},{},{}",
                levels[i % levels.len()..][..1].replace('N', "H"),
                sides[i % sides.len()],
                place(i),
                if allied > 1 { (i / allied) as i32 } else { -1 }
            )
        } else {
            "X".into()
        }
    };
    let slots: Vec<String> = (0..count.max(start::MAX_SLOTS)).map(slot).collect();
    format!("US=1;SR=0;SC={cash};O=N;M=07maps/{map};MC=0;MS=0;SD={seed};C=100;S={}:P{pro}:;", slots.join(":"))
}
/// Those who play here
fn computers(w: &World) -> Vec<Idx<Player>> {
    w.the::<PlayerList>().m_players.iter().copied().filter(|player| w[*player].m_isSkirmishAI).collect()
}
