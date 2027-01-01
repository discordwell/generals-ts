//! Many computers on one map, everybody against everybody, until one is left: how they stand, minute by minute, and what a frame costs.

use crate::{numberIn, sumOf, wordIn};
use computer::PlayerPlayerAI;
use enums::KindOfType;
use losses::{Count, Losses};
use object::{Object, Player, PlayerList, Players};
use paths::Pathfinder;
use players::{PlayerMembers, VictoryConditions};
use std::collections::BTreeMap;
use std::fmt::Write;
use std::time::Instant;
use world::World;

/// The line of settings for so many, each in no team, on a place of his own, with the color by chance, and the side and the place too unless `sides=2,3` and `places=0,1` name them, in turn.
pub fn settings(words: &[String]) -> Result<String, String> {
    let count = numberIn(words, "count", 64)?;
    let levels = wordIn(words, "levels").unwrap_or("MH");
    let places = (count as usize).max(start::MAX_SLOTS);
    let (sides, seats): (Vec<&str>, Vec<&str>) =
        (wordIn(words, "sides").unwrap_or("-1").split(',').collect(), wordIn(words, "places").unwrap_or("-1").split(',').collect());
    let slot = |i: usize| match levels.as_bytes()[i % levels.len()] as char {
        level if i < count as usize => format!("C{level},-1,{},{},-1:", sides[i % sides.len()], seats[i % seats.len()]),
        _ => "X:".into(),
    };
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
fn things(w: &mut World, who: Players, to: &mut String) {
    let _ = writeln!(to, "frame {}", w.frame);
    for player in w.the::<PlayerList>().m_players.clone() {
        w.now(player, |w| {
            for it in Player::objects(w, player).filter(|it| !w[*it].isEffectivelyDead()) {
                let (at, kind) = (w[it].getPosition(), if Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) { 'b' } else { 'u' });
                let index = w[player].m_playerIndex;
                let number = if who.has(index) { who.iter().take_while(|it| *it <= index).count() } else { 0 };
                let _ = writeln!(to, "{number} {kind} {:.0} {:.0}", at.x, at.y);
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

/// `losses=yes`, or how far, how lately and how long ago counts, as in `losses=400,15,180`
fn countBy(how: &str) -> Count {
    let numbers: Vec<f32> = how.split(',').filter_map(|it| it.parse().ok()).collect();
    if let [reach, just, lately] = numbers[..] { Count::with(reach, just, lately) } else { Count::default() }
}
/// So many frames lie between two sums of the whole state.
const SUMS: u32 = 1000;

pub struct Watch {
    began: Instant,
    frames: Vec<f64>,
    /// All frames of the match, in hundredths of a millisecond: how often each
    took: BTreeMap<u32, u32>,
    /// The second of the game that is running, and the one that has taken the longest: its milliseconds, when it was, and how many units there were
    second: f64,
    worst: (f64, f64, usize),
    /// How many units have waited for a way since the last line: in all frames together, and at most
    waiting: (usize, usize),
    things: String,
    out: Option<String>,
    isLong: bool,
    hasSizes: bool,
    losses: Option<Losses>,
    /// From the fourth minute on somebody is beaten each so many seconds, without a fight: for whoever looks for what goes wrong then
    beat: u32,
    saysSums: bool,
    /// In this frame one bit of the state turns over: whoever compares two runs has to find it.
    flip: u32,
    computers: Players,
    wasAlive: Players,
}
impl Watch {
    pub fn new(words: &[String], w: &World) -> Result<Watch, String> {
        let computers = w.the::<VictoryConditions>().m_players;
        Ok(Watch {
            began: Instant::now(),
            frames: Vec::new(),
            took: BTreeMap::new(),
            second: 0.0,
            worst: (0.0, 0.0, 0),
            waiting: (0, 0),
            things: String::new(),
            out: wordIn(words, "things").map(Into::into),
            isLong: wordIn(words, "long").is_some(),
            hasSizes: wordIn(words, "sizes").is_some(),
            losses: wordIn(words, "losses").map(|how| Losses::new(computers, countBy(how))),
            beat: numberIn(words, "beat", 0)?,
            saysSums: wordIn(words, "sums") != Some("no"),
            flip: numberIn(words, "flip", u32::MAX)?,
            computers,
            wasAlive: computers,
        })
    }
    fn minutes(w: &World) -> f64 {
        w.frame as f64 / w.steps() as f64 / 60.0
    }
    /// What people call him: 1 for the first slot
    fn number(&self, player: u8) -> usize {
        self.computers.iter().take_while(|it| *it != player).count() + 1
    }
    /// Who is out since the frame before, and whether somebody has won
    pub fn frame(&mut self, w: &mut World, took: f64) -> bool {
        self.frames.push(took);
        *self.took.entry((took * 100.0) as u32).or_default() += 1;
        self.second += took;
        let waiting = w.the::<Pathfinder>().m_queuedPathfindRequests.len();
        self.waiting = (self.waiting.0 + waiting, self.waiting.1.max(waiting));
        if w.frame.is_multiple_of(w.steps()) {
            if self.second > self.worst.0 {
                self.worst = (self.second, Self::minutes(w), stands(w).iter().filter(|it| self.wasAlive.has(it.player)).map(|it| it.units).sum())
            }
            self.second = 0.0
        }
        if let Some(losses) = &mut self.losses {
            losses.frame(w)
        }
        if self.beat > 0 && w.frame > 240 * w.steps() && w.frame.is_multiple_of(self.beat * w.steps()) {
            let all: Vec<u8> = self.wasAlive.iter().collect();
            let next = w.the::<PlayerList>().getNthPlayer(all[(w.frame / w.steps() / self.beat) as usize * 7 % all.len()]);
            w.now(next, |w| Player::killPlayer(w, next))
        }
        if w.frame == self.flip {
            eprintln!("turned over: {}", w.spoil(self.flip as u64).unwrap_or("nothing".into()))
        }
        if self.saysSums && w.frame.is_multiple_of(SUMS) {
            println!("sum {} {:016x}", w.frame, sumOf(w))
        }
        let victory = w.the::<VictoryConditions>();
        let alive = Players(victory.m_players.0 & !victory.m_isDefeated.0);
        for player in self.wasAlive.iter().filter(|player| !alive.has(*player)) {
            println!("{:.1} min: {} is out, {} are left", Self::minutes(w), self.number(player), alive.iter().count())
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
            "{:.1} min, frame {}: {} alive, {} units, {} buildings; {:.2} ms a frame, {:.2} in the middle, 1 of 100 above {:.2}, the slowest {:.2}; {} wait for a way, at most {}; {} MB; {:.0} s since the beginning",
            Self::minutes(w),
            w.frame,
            alive.iter().count(),
            sum(|it| it.units),
            sum(|it| it.buildings),
            self.frames.iter().sum::<f64>() / self.frames.len().max(1) as f64,
            at(0.5),
            at(0.99),
            self.frames.last().copied().unwrap_or(0.0),
            self.waiting.0 / self.frames.len().max(1),
            self.waiting.1,
            memory(),
            self.began.elapsed().as_secs_f64(),
        );
        if self.hasSizes {
            let mut sizes = w.weigh();
            sizes.sort_by_key(|(_, _, bytes)| std::cmp::Reverse(*bytes));
            let part = |(name, rows, bytes): &(&str, usize, usize)| format!("{name} {rows}: {} KB", bytes / 1024);
            println!("    {}", sizes.iter().take(16).map(part).collect::<Vec<_>>().join(", "))
        }
        self.frames.clear();
        self.waiting = (0, 0);
        if self.isLong {
            for stand in all.iter().filter(|it| alive.has(it.player)) {
                let player = w.the::<PlayerList>().getNthPlayer(stand.player);
                let (enemy, base) =
                    w.now(player, |w| (Player::getCurrentEnemy(w, player).map(|enemy| w[enemy].m_playerIndex), Player::getAiBaseCenter(w, player)));
                let (base, row) = (base.unwrap_or_default(), &w[player]);
                println!(
                    "    {} {} at {:.0} {:.0}: {} units, {} buildings, {} dollars, against {}, built {} and {}, lost {} and {}",
                    self.number(stand.player),
                    text::shown(&row.m_side),
                    base.x,
                    base.y,
                    stand.units,
                    stand.buildings,
                    row.m_money.countMoney(),
                    enemy.map_or("nobody".into(), |enemy| self.number(enemy).to_string()),
                    row.m_scoreKeeper.m_totalUnitsBuilt,
                    row.m_scoreKeeper.m_totalBuildingsBuilt,
                    row.m_scoreKeeper.m_totalUnitsLost,
                    row.m_scoreKeeper.m_totalBuildingsLost
                )
            }
        }
    }
    /// Where everything is. The file is whole after each time.
    pub fn note(&mut self, w: &mut World) -> Result<(), String> {
        let Some(out) = &self.out else { return Ok(()) };
        things(w, self.computers, &mut self.things);
        std::fs::write(out, &self.things).map_err(|error| error.to_string())
    }
    /// The line of the whole match, which judge/sixtyfour.ts reads
    pub fn end(&self, w: &World) {
        for line in self.losses.iter().flat_map(Losses::lines) {
            println!("LOSSES {line}")
        }
        let who = match self.wasAlive.iter().collect::<Vec<_>>()[..] {
            [one] => format!("{} ({}) has won", self.number(one), text::shown(&w[w.the::<PlayerList>().getNthPlayer(one)].m_side)),
            ref some => format!("nobody has won, {} are alive", some.len()),
        };
        let (frames, mut before) = (self.took.values().sum::<u32>(), 0);
        let middle = self.took.iter().find(|(_, count)| {
            before += **count;
            before * 2 >= frames
        });
        println!(
            "END {who} after {:.1} min; {:.2} ms a frame in the middle; the worst second {:.0} ms at {:.1} min with {} units; {} MB; {:016x}",
            Self::minutes(w),
            middle.map_or(0.0, |(took, _)| *took as f64 / 100.0),
            self.worst.0,
            self.worst.1,
            self.worst.2,
            memory(),
            sumOf(w)
        )
    }
}
