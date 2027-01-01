//! Many computers on one map, everybody against everybody, until one is left: how they stand, minute by minute, and what a frame costs.

use crate::{numberIn, wordIn};
use computer::PlayerPlayerAI;
use enums::KindOfType;
use object::{Object, Player, PlayerList, Players};
use players::VictoryConditions;
use std::fmt::Write;
use std::time::Instant;
use world::World;

/// The line of settings for so many, each in no team, on a place of his own, with the side, the color and the place by chance.
pub fn settings(words: &[String]) -> Result<String, String> {
    let count = numberIn(words, "count", 64)?;
    let levels = wordIn(words, "levels").unwrap_or("MH");
    let places = (count as usize).max(start::MAX_SLOTS);
    let side = wordIn(words, "side").unwrap_or("-1");
    let slot = |i: usize| if i < count as usize { format!("C{},-1,{side},-1,-1:", levels.as_bytes()[i % levels.len()] as char) } else { "X:".into() };
    let slots: String = (0..places).map(slot).collect();
    let (map, seed, cash) = (wordIn(words, "map").unwrap_or("Meridian"), numberIn(words, "seed", 1)?, numberIn(words, "cash", 10000)?);
    Ok(format!("US=1;SR=0;SC={cash};O=N;M=07maps/{map};MC=0;MS=0;SD={seed};C=100;S={slots};"))
}

/// What one of them has now
struct Stand {
    player: u8,
    units: usize,
    buildings: usize,
}
fn stands(w: &mut World) -> Vec<Stand> {
    let all = w.the::<PlayerList>().m_players.clone();
    let stand = |(i, player)| {
        w.now(player, |w| {
            let things: Vec<_> = Player::objects(w, player).filter(|it| !w[*it].isEffectivelyDead()).collect();
            let buildings = things.iter().filter(|it| Object::isKindOf(w, **it, KindOfType::KINDOF_STRUCTURE)).count();
            Stand { player: i as u8, units: things.len() - buildings, buildings }
        })
    };
    all.into_iter().enumerate().map(stand).collect()
}
/// Each thing: whose, or 0 for all who do not play, what kind, and where
fn things(w: &mut World, to: &mut String) {
    let who = w.the::<VictoryConditions>().m_players;
    let _ = writeln!(to, "frame {}", w.frame);
    for player in w.the::<PlayerList>().m_players.clone() {
        w.now(player, |w| {
            for it in Player::objects(w, player).filter(|it| !w[*it].isEffectivelyDead()) {
                let (at, kind) = (w[it].getPosition(), if Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) { 'b' } else { 'u' });
                let index = Some(w[player].m_playerIndex).filter(|index| who.has(*index)).unwrap_or(0);
                let _ = writeln!(to, "{index} {kind} {:.0} {:.0}", at.x, at.y);
            }
        })
    }
}
/// In megabytes, where the system says it
fn memory() -> usize {
    let status = std::fs::read_to_string("/proc/self/status").unwrap_or_default();
    let line = status.lines().find_map(|line| line.strip_prefix("VmRSS:"));
    line.and_then(|line| line.split_whitespace().next()?.parse::<usize>().ok()).unwrap_or(0) / 1024
}

pub struct Watch {
    began: Instant,
    frames: Vec<f64>,
    pub things: String,
    isLong: bool,
    wasAlive: Players,
}
impl Watch {
    /// Whoever is a computer takes part.
    pub fn new(words: &[String], w: &mut World) -> Watch {
        let computers = w.the::<PlayerList>().m_players.iter().map(|player| &w[*player]).filter(|player| player.m_isSkirmishAI);
        let all = computers.fold(Players::NONE, |all, player| all | Players::of(player.m_playerIndex));
        w.the_mut::<VictoryConditions>().m_players = all;
        Watch { began: Instant::now(), frames: Vec::new(), things: String::new(), isLong: wordIn(words, "long").is_some(), wasAlive: Players::NONE }
    }
    fn minutes(w: &World) -> f64 {
        w.frame as f64 / w.steps() as f64 / 60.0
    }
    /// Who is out since the frame before, and whether somebody has won
    pub fn frame(&mut self, w: &mut World, took: f64) -> bool {
        self.frames.push(took);
        let victory = w.the::<VictoryConditions>();
        let alive = Players(victory.m_players.0 & !victory.m_isDefeated.0);
        for player in self.wasAlive.iter().filter(|player| !alive.has(*player)) {
            println!("{:.1} min: {player} is out, {} are left", Self::minutes(w), alive.iter().count())
        }
        self.wasAlive = alive;
        w.the::<VictoryConditions>().m_singleAllianceRemaining
    }
    /// A line for all, and with `long` one for each
    pub fn report(&mut self, w: &mut World) {
        let all = stands(w);
        let alive = self.wasAlive;
        self.frames.sort_by(f64::total_cmp);
        let at = |share: f64| self.frames.get((self.frames.len() as f64 * share) as usize).copied().unwrap_or(0.0);
        let sum = |of: fn(&Stand) -> usize| all.iter().filter(|it| alive.has(it.player)).map(of).sum::<usize>();
        println!(
            "{:.1} min, frame {}: {} alive, {} units, {} buildings; {:.2} ms a frame, {:.2} in the middle, 1 of 100 above {:.2}, the slowest {:.2}; {} MB; {:.0} s since the beginning",
            Self::minutes(w),
            w.frame,
            alive.iter().count(),
            sum(|it| it.units),
            sum(|it| it.buildings),
            self.frames.iter().sum::<f64>() / self.frames.len().max(1) as f64,
            at(0.5),
            at(0.99),
            self.frames.last().copied().unwrap_or(0.0),
            memory(),
            self.began.elapsed().as_secs_f64()
        );
        self.frames.clear();
        if self.isLong {
            for stand in all.iter().filter(|it| alive.has(it.player)) {
                let player = w.the::<PlayerList>().getNthPlayer(stand.player);
                let (enemy, base) =
                    w.now(player, |w| (Player::getCurrentEnemy(w, player).map(|enemy| w[enemy].m_playerIndex), Player::getAiBaseCenter(w, player)));
                let (base, row) = (base.unwrap_or_default(), &w[player]);
                println!(
                    "    {} {} at {:.0} {:.0}: {} units, {} buildings, {} dollars, against {}, built {} and {}, lost {} and {}",
                    stand.player,
                    text::shown(&row.m_side),
                    base.x,
                    base.y,
                    stand.units,
                    stand.buildings,
                    row.m_money.countMoney(),
                    enemy.map_or("nobody".into(), |enemy| enemy.to_string()),
                    row.m_scoreKeeper.m_totalUnitsBuilt,
                    row.m_scoreKeeper.m_totalBuildingsBuilt,
                    row.m_scoreKeeper.m_totalUnitsLost,
                    row.m_scoreKeeper.m_totalBuildingsLost
                )
            }
        }
    }
    pub fn note(&mut self, w: &mut World) {
        things(w, &mut self.things)
    }
}
