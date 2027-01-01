//! Whole matches one after the other on each processor, and what they take.

use crate::{Words, files};
use door::{Limit, Match, Outcome, Rule};
use files::FileSystem;
use player::{Example, Idle, Net, Outside, Plan, Planned, Player};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Instant;
use world::clock;

/// What a match has taken, in seconds of its processor
pub(crate) struct Took {
    pub seed: u32,
    /// The places of the players in the list of who plays, turned round or not
    isTurned: bool,
    pub outcome: Outcome,
    /// The places in `players=` of those who have won
    winners: Vec<usize>,
    /// In the order of `players=`: 1 for a victory, 0 for a defeat, and his part of what all have when the time was over
    pub points: Vec<f64>,
    /// Units that all have lost
    pub lost: i32,
    pub begin: f64,
    pub steps: f64,
    pub players: f64,
    orders: usize,
    refused: u32,
    sum: u32,
}

fn someone(name: &str, seed: u32) -> Option<Box<dyn Player>> {
    if let Some(plan) = name.strip_prefix("plan:") {
        return Some(Box::new(Planned::new(Plan::read(plan).unwrap_or_else(|error| panic!("{error}")))));
    }
    if let Some(command) = name.strip_prefix("run:") {
        return Some(Box::new(Outside::start(command).unwrap_or_else(|error| panic!("{error}"))));
    }
    Some(match name {
        "example" => Box::new(Example::default()),
        "net" => Box::new(Net::new(seed)),
        "idle" => Box::new(Idle),
        _ => return None,
    })
}
/// What is played: who against whom, with which armies, on which map. What else there is to say stands in the words.
pub(crate) struct Table<'a> {
    pub words: &'a Words,
    pub files: &'a Arc<FileSystem>,
    pub map: String,
    pub who: Vec<String>,
    /// As numbers of the rules, in the order of `who`
    pub sides: Vec<String>,
}
/// Beginnings by their settings: a thread goes back to one that it has had already, for to make a world takes longer than some minutes of the game.
pub(crate) type Begun = Vec<(String, Match, door::Kept)>;

impl Table<'_> {
    /// Who sits behind the door has the slot of a person.
    fn settings(&self, order: &[usize], seed: u32) -> String {
        let slot = |i: usize| {
            let Some(at) = order.get(i) else { return "X".into() };
            let side = &self.sides[at % self.sides.len()];
            match &self.who[*at][..] {
                "easy" => format!("CE,-1,{side},-1,-1"),
                "medium" => format!("CM,-1,{side},-1,-1"),
                "hard" => format!("CH,-1,{side},-1,-1"),
                "brutal" => format!("CB,-1,{side},-1,-1"),
                _ => format!("HP{i},1,0,TT,-1,{side},-1,-1,1"),
            }
        };
        let slots: Vec<String> = (0..order.len().max(start::MAX_SLOTS)).map(slot).collect();
        format!("US=1;SR=0;SC={};O=N;M=07maps/{};MC=0;MS=0;SD={seed};C=100;S={}:;", self.words.number("cash", 10000), self.map, slots.join(":"))
    }
    /// One match, the places changed or not
    pub fn play(&self, seed: u32, isTurned: bool, begun: &mut Begun) -> std::result::Result<Took, String> {
        let words = self.words;
        let isOptimized = words.get("rules") != Some("original");
        let numbers: Vec<u32> = words.get("limit").unwrap_or("").split(',').filter_map(|number| number.parse().ok()).collect();
        let limit = |i: usize| numbers.get(i).copied().unwrap_or(0);
        let limit = Limit { minute: limit(0), burst: limit(1), delay: limit(2), group: limit(3) };
        let mut order: Vec<usize> = (0..self.who.len()).collect();
        if isTurned {
            order.reverse()
        }
        let names: Vec<String> = order.iter().map(|at| self.who[*at].clone()).collect();
        let settings = self.settings(&order, words.number("seed", 1));
        let begins = clock(true);
        if !begun.iter().any(|(of, ..)| *of == settings) {
            let rule = Rule { settings: settings.clone(), isOptimized, steps: if isOptimized { words.number("steps", 60) } else { 30 }, limit };
            let mut game = Match::begin(self.files, &rule)?;
            // In the first step much is worked out that stays.
            game.step();
            let start = game.keep();
            // That of the other places stays, and no others.
            begun.truncate(1);
            begun.insert(0, (settings.clone(), game, start))
        }
        let (_, game, start) = begun.iter_mut().find(|(of, ..)| *of == settings).expect("it is there or has just been made");
        game.goBack(start, seed)?;
        let begin = (clock(true) - begins).as_secs_f64();
        let (outcome, steps, asked) = one_match(words, game, &names, seed);
        if words.get("deep").is_some() {
            deep(game)
        }
        if words.get("twice").is_some() {
            let sum = game.sum();
            let history = line::History::read(&game.recording()).map_err(|error| error.0.to_string())?;
            let mut again = line::Game::begin(&page::folders(), history.began.clone(), 1)?;
            (0..history.steps).for_each(|step| {
                let at = history.orders.iter().find(|(at, _)| *at == step);
                again.frame(at.map_or(&[][..], |(_, orders)| &orders[..]));
            });
            game.goBack(start, seed)?;
            one_match(words, game, &names, seed);
            println!(
                "seed {seed}: {} when the same players play it again, {} out of its recording",
                if game.sum() == sum { "the same" } else { "ANOTHER GAME" },
                if again.sum() == sum { "the same" } else { "ANOTHER GAME" }
            )
        }
        if let Some(folder) = words.get("keep") {
            std::fs::write(format!("{folder}/match-{seed}.game"), game.recording()).map_err(|error| format!("{folder}: {error}"))?
        }
        let numbers = game.players();
        let winners = outcome.winners.iter().filter_map(|winner| numbers.iter().position(|player| player == winner)).map(|slot| order[slot]).collect();
        let worth: Vec<f64> = numbers.iter().map(|player| game.worth(*player) as f64).collect();
        let isOpen = outcome.seconds >= words.number("minutes", 30) * 60 && game.outcome().is_none();
        let pointsOf = |slot: usize| match isOpen {
            false => outcome.winners.contains(&numbers[slot]) as u32 as f64,
            // One dollar more, should nobody have anything
            true => worth[slot] / (worth.iter().sum::<f64>() + 1.0),
        };
        let points = (0..order.len()).map(|at| order.iter().position(|it| *it == at).map_or(0.0, pointsOf)).collect();
        let lost = numbers.iter().map(|player| game.lost(*player)).sum();
        Ok(Took {
            seed,
            isTurned,
            outcome,
            winners,
            points,
            lost,
            begin,
            steps,
            players: asked,
            orders: game.orders(),
            refused: game.refused(),
            sum: game.sum(),
        })
    }
}

pub fn play(words: &Words) -> std::result::Result<(), String> {
    let map = words.get("map").ok_or("play: map=NAME is missing")?;
    if words.number("steps", 60) < 30 && (words.get("keep").is_some() || words.get("twice").is_some()) {
        return Err("macro mode has no recordings".into());
    }
    let files = files(words);
    let list = |name: &str, other: &str| -> Vec<String> { words.get(name).unwrap_or(other).split(',').map(String::from).collect() };
    let (who, sides) = (list("players", "example,easy"), list("sides", "2,3"));
    let table = Table { words, files: &files, map: map.into(), who: who.clone(), sides };
    let count = words.number("matches", 1);
    let processors = std::thread::available_parallelism().map_or(1, |count| count.get()) as u32;
    let (next, first) = (AtomicU32::new(0), words.number("seed", 1));
    let all: Mutex<Vec<std::result::Result<Took, String>>> = Mutex::new(Vec::new());
    let began = Instant::now();
    std::thread::scope(|scope| {
        for _ in 0..words.number("jobs", processors).clamp(1, count.max(1)) {
            scope.spawn(|| {
                let mut begun = Begun::new();
                loop {
                    let i = next.fetch_add(1, Ordering::Relaxed);
                    if i >= count {
                        return;
                    }
                    let took = table.play(first + i, i % 2 == 1, &mut begun);
                    if let Ok(it) = &took {
                        println!(
                            "seed {}: {} after {}:{:02}, {}. {} orders, {} refused; {:.2} s to begin, {:.1} s for the game, {:.1} s for its players, state {:08x}{}",
                            it.seed,
                            if it.winners.is_empty() { "nobody wins".into() } else { it.winners.iter().map(|at| format!("{} ({}) wins", who[*at], at + 1)).collect::<Vec<_>>().join(", ") },
                            it.outcome.seconds / 60,
                            it.outcome.seconds % 60,
                            it.outcome.why,
                            it.orders,
                            it.refused,
                            it.begin,
                            it.steps,
                            it.players,
                            it.sum,
                            if it.isTurned { ", places changed" } else { "" }
                        )
                    }
                    all.lock().expect("nobody has panicked").push(took)
                }
            });
        }
    });
    let real = began.elapsed().as_secs_f64();
    let all = all.into_inner().expect("nobody has panicked").into_iter().collect::<std::result::Result<Vec<_>, _>>()?;
    let sum = |of: &dyn Fn(&Took) -> f64| all.iter().map(of).sum::<f64>();
    let game = sum(&|it| it.outcome.seconds as f64);
    let (begin, steps, players) = (sum(&|it| it.begin), sum(&|it| it.steps), sum(&|it| it.players));
    println!(
        "\n{} matches of {:.1} minutes in the middle: {}",
        all.len(),
        game / 60.0 / all.len() as f64,
        (0..who.len())
            .map(|at| format!("{} ({}) {}", who[at], at + 1, all.iter().filter(|it| it.winners.contains(&at)).count()))
            .collect::<Vec<_>>()
            .join(", ")
    );
    println!(
        "{:.0} seconds of the game in a second of one processor; a 30th of a second takes {:.3} ms, {:.3} of it for the players; {:.2} s to begin a match; {} MB at the end",
        game / (begin + steps + players),
        (steps + players) * 1000.0 / game / 30.0,
        players * 1000.0 / game / 30.0,
        begin / all.len() as f64,
        memory()
    );
    println!(
        "{:.0} matches an hour on one processor by its own time, {:.0} here with everything else that this machine does",
        all.len() as f64 * 3600.0 / (begin + steps + players),
        all.len() as f64 * 3600.0 / real
    );
    println!("Not there yet: {}", world::missing().join(", "));
    Ok(())
}
/// One match, by these players, until it is over: how it ends, and the seconds of the processor that the game and its players have taken
fn one_match(words: &Words, game: &mut Match, names: &[String], seed: u32) -> (Outcome, f64, f64) {
    let (every, most) = (words.number("every", 8).max(1), words.number("minutes", 30) * 60);
    let mut players: Vec<Box<dyn Player>> = names.iter().enumerate().filter_map(|(i, name)| someone(name, seed * 31 + i as u32)).collect();
    for (player, begin) in players.iter_mut().zip(game.begins(every)) {
        player.begin(&begin)
    }
    if words.get("deep").is_some() {
        game.world.watch_it(true)
    }
    // Nobody waits until the last house is found when one has so many times as much as all others.
    let (over, mut isClear) = (words.number("over", 0) as i64, false);
    let (mut steps, mut asked, begins, mut next) = (0.0, 0.0, clock(true), 0);
    let outcome = loop {
        if game.frame() >= next {
            next += every;
            let begins = clock(true);
            for (seat, player) in players.iter_mut().enumerate() {
                game.ask(seat, &mut **player)
            }
            asked += (clock(true) - begins).as_secs_f64()
        }
        game.step();
        if words.get("long").is_some() && game.frame() % 1800 == 0 {
            for (player, name) in game.players().into_iter().zip(names) {
                println!("seed {seed}, minute {}, {name}: {}", game.seconds() / 60, game.standing(player))
            }
        }
        if let Some(outcome) = game.outcome() {
            break outcome;
        }
        if over > 0 && game.frame() % 900 == 0 {
            let mut all: Vec<(i64, u8)> = game.players().into_iter().map(|player| (game.worth(player) + game.money(player), player)).collect();
            all.sort_unstable();
            let first = all.pop().unwrap_or_default();
            let wasClear = std::mem::replace(&mut isClear, first.0 > over * all.iter().map(|it| it.0).sum::<i64>());
            if isClear && wasClear {
                break Outcome { winners: vec![first.1], seconds: game.seconds(), why: "he has many times as much as the others" };
            }
        }
        if game.seconds() >= most {
            let mut worth: Vec<(i64, u8)> = game.players().into_iter().map(|player| (game.worth(player), player)).collect();
            worth.sort_unstable();
            let isTied = worth.len() < 2 || worth[worth.len() - 1].0 == worth[worth.len() - 2].0;
            break Outcome {
                winners: if isTied { Vec::new() } else { worth.last().map(|it| it.1).into_iter().collect() },
                seconds: most,
                why: "the time is over, and his things are worth more",
            };
        }
    };
    steps += (clock(true) - begins).as_secs_f64() - asked;
    (outcome, steps, asked)
}

/// What the time of a match went for, in milliseconds for each 30th of a second
fn deep(game: &Match) {
    let Some(watch) = &game.world.watch else { return };
    let per = |time: std::time::Duration| time.as_secs_f64() * 1000.0 / game.frame().max(1) as f64;
    let mut all: Vec<(f64, String)> = watch.stages.iter().map(|it| (per(it.time), format!("stage {}", it.name))).collect();
    all.extend(watch.turns.iter().map(|(name, it)| (per(it.all), format!("turns of {name}, {} times", it.count))));
    all.extend(watch.sites.iter().map(|(name, it)| (per(it.all), format!("deeds of {name}, {} times", it.count))));
    all.sort_by(|a, b| b.0.total_cmp(&a.0));
    all.iter().take(45).for_each(|(time, name)| println!("{time:8.4} ms {name}"))
}
/// The most that this process has had, in megabytes, where the system says it
fn memory() -> usize {
    let status = std::fs::read_to_string("/proc/self/status").unwrap_or_default();
    let line = status.lines().find_map(|line| line.strip_prefix("VmHWM:"));
    line.and_then(|line| line.split_whitespace().next()?.parse::<usize>().ok()).unwrap_or(0) / 1024
}
