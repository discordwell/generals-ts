//! A battle as large as one likes, for whoever measures what a machine bears: a match, or a state of one that `host hours` has kept, is filled up with units that fight each other (start/src/placed.rs). It is played as fast as it goes, and its states are kept for `host lays` and `host pace`.

use crate::game::{Game, files};
use crate::log::{Entry, Log};
use crate::setup::Setup;
use crate::{Words, hours, made};
use enums::{KindOfType, ObjectStatusTypes};
use files::FileSystem;
use object::{Obj, Object, Player, PlayerList};
use std::collections::BTreeMap;
use std::path::Path;
use std::sync::Arc;
use std::time::Instant;
use threads::Threads;
use weapons::ObjectWeapons;
use world::W;

/// Seconds from one line to the next
const EACH: u32 = 10;

/// Of each player, by his place in this list, how many units live, and of all how many are attacking, how many have shot in the last seconds, and how many buildings and things there are
pub struct Standing {
    pub units: Vec<u32>,
    pub attack: usize,
    pub shoot: usize,
    pub buildings: u32,
    pub things: usize,
}
pub fn standing(w: &W, players: &[u8]) -> Standing {
    let list = w.the::<PlayerList>();
    let strengths: Vec<(u32, u32)> = players.iter().map(|it| Player::strength(w, list.getNthPlayer(*it))).collect();
    let since = w.getFrame().saturating_sub(EACH * w.steps());
    let isUnit = |it: &Obj| !w[*it].isEffectivelyDead() && !Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE);
    let all = &w.the::<object::GameLogic>().objects;
    let attack = all.iter().filter(|it| isUnit(it) && w[**it].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING)).count();
    let shoot = all.iter().filter(|it| isUnit(it) && Object::getLastShotFiredFrame(w, **it) > since).count();
    Standing { units: strengths.iter().map(|it| it.0).collect(), attack, shoot, buildings: strengths.iter().map(|it| it.1).sum(), things: all.len() }
}
/// What the units of all are, the most first
fn kinds(w: &W, players: &[u8]) -> String {
    let list = w.the::<PlayerList>();
    let mut counts = BTreeMap::new();
    for it in players.iter().flat_map(|it| Player::objects(w, list.getNthPlayer(*it))).filter(|it| !Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE)) {
        *counts.entry(Object::getTemplate(w, it).m_nameString.to_string()).or_insert(0) += 1
    }
    let mut counts: Vec<(String, usize)> = counts.into_iter().collect();
    counts.sort_by_key(|(_, count)| std::cmp::Reverse(*count));
    format!("{} kinds: {}", counts.len(), counts.iter().take(40).map(|(name, count)| format!("{count} {name}")).collect::<Vec<_>>().join(", "))
}

/// The match as the words say it, in its first step, or `from=FILE` in that of a state which `host hours` has kept of it
pub fn begun(words: &Words, files: &Arc<FileSystem>, setup: &Setup) -> Result<(Game, u32), String> {
    let mut game = Game::begin(files, setup, Arc::new(Threads::from_environment()))?;
    game.step(&[]);
    let Some(file) = words.text("from") else { return Ok((game, 0)) };
    let Some(Entry::State { step, rate, bytes, .. }) = Log::stateIn(&std::fs::read(file).map_err(|error| format!("{file}: {error}"))?) else {
        return Err(format!("{file} is no state"));
    };
    game.take(&bytes, rate)?;
    game.goOnWith(setup.steps);
    Ok((game, step))
}

/// `total=10000` units in all, each player as many, in `deep=8` rows, with the words of `host play` for the match itself, or `from=FILE` a state of it. `lasts=200` seconds. `after=0,60`: these seconds are kept in `save=FOLDER`. Every ten seconds it says who lives and what a step has taken.
pub fn battle(words: &Words) -> Result<(), String> {
    let (files, setup) = (files(words.text("maps").map(Path::new)), made(words)?);
    let (total, lasts) = (words.number("total", 10000)? as usize, words.number("lasts", 200)?);
    let after = words.text("after").unwrap_or("0").split(',').map(|it| it.parse().map_err(|_| format!("after={it} is no number")));
    let after: Vec<u32> = after.collect::<Result<_, _>>()?;
    let folder = Path::new(words.text("save").unwrap_or("build/host-battle"));
    let error = |error: std::io::Error| error.to_string();
    std::fs::create_dir_all(folder).map_err(error)?;
    let (mut game, mut step) = begun(words, &files, &setup)?;
    let armies = start::placed::battle(&mut game.world, total, words.number("deep", 8)? as usize);
    let players: Vec<u8> = armies.iter().map(|it| it.0).collect();
    let begun: usize = armies.iter().map(|it| it.1).sum();
    let each = || armies.iter().map(|it| it.1);
    println!("{} armies with {begun} units in all, {} to {} each", armies.len(), each().min().unwrap_or(0), each().max().unwrap_or(0));
    println!("{}", game.world.ask(|w| kinds(w, &players)));
    let mut took = Vec::new();
    for second in 0..=lasts {
        if after.contains(&second) {
            let state = Entry::State { step, rate: game.rate(), stands: Vec::new(), bytes: game.state() }.write();
            Log::writeState(folder, step, &state).map_err(error)?;
            println!("second {second} is kept as state-{step}, {:.1} MB", state.len() as f64 / 1e6)
        }
        if second > 0 && second.is_multiple_of(EACH) {
            let Standing { units, attack, shoot, buildings, things } = game.world.ask(|w| standing(w, &players));
            let alive: u32 = units.iter().sum();
            let each = if units.len() > 4 { String::new() } else { format!(" ({units:?})") };
            took.sort_by(f64::total_cmp);
            println!(
                "second {second}: {alive} units live{each}, {:+} since the beginning, {attack} attack and {shoot} have shot in the last {EACH} seconds; {buildings} buildings, {things} things; {:.1} ms a step, {:.1} in the worst; {} MB",
                i64::from(alive) - begun as i64,
                took.iter().sum::<f64>() / took.len() as f64,
                took.last().copied().unwrap_or(0.0),
                hours::memory()[0]
            );
            took.clear()
        }
        for _ in 0..setup.steps {
            let began = Instant::now();
            game.step(&[]);
            took.push(began.elapsed().as_secs_f64() * 1000.0);
            game.forgetShown();
            step += 1
        }
    }
    Ok(())
}
