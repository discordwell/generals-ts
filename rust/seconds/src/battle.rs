//! A whole battle of computer players, from its settings as they stand in the head of a recording until one of the two has lost.

use crate::play::How;
use object::*;
use players::*;
use std::fmt::Write;
use std::sync::Arc;
use threads::Threads;
use world::Order;

/// `NAME SEED SECONDS SETTINGS`
pub fn play(line: &str, how: &How) -> String {
    let mut words = line.splitn(4, ' ');
    let (_, _, seconds, settings) = (words.next(), words.next(), words.next().unwrap(), words.next().expect("a battle has settings"));
    let last = seconds.parse::<u32>().expect("so many seconds at most") * how.rate;
    let mut rules = Rules::load(&how.files).unwrap_or_else(|error| panic!("{error}"));
    if how.isOptimized {
        rules.repairFiles()
    }
    let mut game = start::GameInfo::parse(settings, &rules).expect("these settings are not understood");
    let order = if how.isOptimized { Order::Fast(1) } else { Order::Exact };
    let (mut w, _) = start::startNewGame(rules, &how.files, &mut game, order, how.rate, Arc::new(Threads::new(1))).unwrap_or_else(|error| panic!("{error}"));
    let both: Vec<u8> = (0u8..).zip(&w.the::<PlayerList>().m_players).filter(|(_, player)| w[**player].m_isSkirmishAI).map(|(i, _)| i).collect();
    assert!(both.len() == 2, "a battle is one of two computers");
    let mut lost = vec![false; both.len()];
    while w.frame < last && !lost.contains(&true) {
        logic::update(&mut w);
        lost = w.now_nobody(|w| both.iter().map(|player| VictoryConditions::hasSinglePlayerBeenDefeated(w, *player)).collect())
    }
    let now = w.frame as f64 / how.rate as f64;
    let mut text = String::new();
    if let Some(winner) = lost.contains(&true).then(|| lost.iter().position(|lost| !lost).map_or(0, |i| i + 1)) {
        let _ = writeln!(text, "{now} over {winner}");
    }
    for (i, player) in both.iter().enumerate() {
        let score = &w[w.the::<PlayerList>().m_players[*player as usize]].m_scoreKeeper;
        let numbers = [
            ("earned", score.m_totalMoneyEarned),
            ("spent", score.m_totalMoneySpent),
            ("units", score.m_totalUnitsBuilt),
            ("buildings", score.m_totalBuildingsBuilt),
            ("unitsLost", score.m_totalUnitsLost),
            ("buildingsLost", score.m_totalBuildingsLost),
        ];
        for (what, number) in numbers {
            let _ = writeln!(text, "{now} score {} {what} {number}", i + 1);
        }
    }
    text
}
