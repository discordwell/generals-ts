//! Somebody who tries to get around the pro rules of a game (docs/pro-rules.md), and a warden who looks after every frame whether anybody has what he may not have. It is played with the player's own files: ZEROHOUR and GENERALS.
//!
//!     cheater map=NAME slots=HHCE... pro=RULES [sides=2,3,4] [teams=0,0,1,1] [minutes=6] [cheat=0.5] [seed=1] [cash=1000000] [steps=60] [threads=1] [order=exact] [maps=FOLDER]
//!
//! H is a person, who gives forged orders for what the rules forbid and sends whatever he has against the others; E, M and B are computers. In place of `pro` alone `warden=RULES` says by which rules the warden looks: in a game without them he has to
//! find all that they forbid, or nobody has tried. The first word of the last line is the sum of the whole state: the same on each machine and with any number of threads.

mod people;
mod things;
mod warden;

use files::FileSystem;
use math::randomvalue::RandomValue;
use object::{ProRules, Rules};
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    match play(&words) {
        Ok(isClean) if isClean => {}
        Ok(_) => std::process::exit(2),
        Err(error) => {
            eprintln!("{error}");
            std::process::exit(1)
        }
    }
}

/// Numbers by chance that are none of the game's
pub struct Dice(RandomValue);
impl Dice {
    pub fn below(&mut self, count: usize) -> usize {
        self.0.GameLogicRandomValue(0, count.max(1) as i32 - 1) as usize
    }
    pub fn between(&mut self, lo: f32, hi: f32) -> f32 {
        self.0.GameLogicRandomValueReal(lo, hi)
    }
    pub fn chance(&mut self, of: f32) -> bool {
        self.between(0.0, 1.0) < of
    }
    pub fn one<T: Copy>(&mut self, all: &[T]) -> Option<T> {
        (!all.is_empty()).then(|| all[self.below(all.len())])
    }
}

fn play(words: &[String]) -> Result<bool, String> {
    let word = |name: &str| words.iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='));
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
        rules.repairFiles()
    }
    let seed = number("seed", 1)?;
    let mut dice = Dice(RandomValue::default());
    dice.0.InitRandom(seed ^ 0x5eed);
    let text = things::text(&rules, &mut dice);
    rules.loadMapText(b"map.ini", text.into_bytes()).map_err(|error| error.to_string())?;

    let pro = word("pro").unwrap_or_default();
    let settings = settings(&word, seed, number("cash", 1_000_000)?, pro)?;
    let mut game = start::GameInfo::parse(&settings, &rules).ok_or_else(|| format!("these settings are not understood: {settings}"))?;
    let (order, steps) = if isExact { (Order::Exact, 30) } else { (Order::Fast(1), number("steps", 60)?) };
    orders::fill();
    let (mut w, rules) = start::startNewGame(rules, &files, &mut game, order, steps, Arc::new(Threads::new(number("threads", 1)? as usize)))?;
    w.put(orders::Selections::new(w.the::<object::PlayerList>().getPlayerCount()));

    let agreed = |text: &str| ProRules::read(text, &rules).ok_or_else(|| format!("no such rules: {text}"));
    let cheats: f32 = word("cheat").unwrap_or("0.5").parse().map_err(|_| "cheat= says how often")?;
    let mut warden = warden::Warden::new(&mut w, agreed(word("warden").unwrap_or(pro))?);
    let mut people = people::People::new(&mut w, cheats);
    let last = number("minutes", 6)? * 60 * steps;
    while w.frame < last {
        if w.frame == 5 * steps {
            warden.giveGifts(&mut w, &people.all)
        }
        if w.frame == 40 * steps {
            warden.changeHands(&mut w, &people.all)
        }
        let given = if w.frame > 2 { people.orders(&mut w, &mut dice) } else { Vec::new() };
        logic::updateWith(&mut w, |w| given.iter().for_each(|it| orders::dispatch(w, it)));
        warden.look(&mut w)
    }
    let sum = w.sums().iter().fold(0, |sum: u64, (_, it)| sum.rotate_left(7) ^ it);
    println!("{sum:016x} after {} s, {} things, {people}. {warden}", w.frame / steps, w.all::<object::Object>().count());
    let missing = world::missing();
    if !missing.is_empty() {
        println!("Not there yet: {}", missing.join(", "))
    }
    Ok(warden.found.is_empty())
}

/// The line that stands at the head of a recording
fn settings<'a>(word: &impl Fn(&str) -> Option<&'a str>, seed: u32, cash: u32, pro: &str) -> Result<String, String> {
    let list = |name: &str| word(name).unwrap_or("-1").split(',').collect::<Vec<_>>();
    let (sides, teams) = (list("sides"), list("teams"));
    let slot = |(i, kind): (usize, char)| {
        let (side, team) = (sides[i % sides.len()], teams[i % teams.len()]);
        match kind {
            'H' => format!("H{i},0,0,TT,-1,{side},-1,{team},1"),
            'E' | 'M' | 'B' => format!("C{},-1,{side},-1,{team}", if kind == 'B' { 'H' } else { kind }),
            _ => "X".into(),
        }
    };
    let asked = word("slots").unwrap_or("HH");
    let slots: Vec<String> = asked.chars().chain(std::iter::repeat('X')).take(asked.len().max(start::MAX_SLOTS)).enumerate().map(slot).collect();
    let rules = if word("order") == Some("exact") { "" } else { "R1:" };
    let pro = if pro.is_empty() { String::new() } else { format!("P{pro}:") };
    let map = word("map").ok_or("map=NAME is missing")?;
    Ok(format!("US=1;SR={};SC={cash};O=N;M=07maps/{map};MC=0;MS=0;SD={seed};C=100;S={}:{rules}{pro};", word("limit").unwrap_or("0"), slots.join(":")))
}
/// A question to a world that stands still
pub fn ask<R>(w: &mut World, question: impl FnOnce(&object::W) -> R) -> R {
    w.ask(|w| question(w))
}
