//! Many computers on one map, everybody against everybody, until one is left: how they stand, minute by minute, and what a frame costs.

use crate::plans::Plans;
use crate::{numberIn, played::Played, sumOf, wordIn};
use computer::{AISkirmishPlayerIdles, AISkirmishPlayerPlaysBrutal, Manner, PlayerPlayerAI};
use enums::{KindOfType, ObjectID};
use losses::{Count, Losses};
use object::{AIPlayer, AISkirmishPlayer, Obj, Object, Player, PlayerList, Players, Turn};
use paths::Pathfinder;
use players::{PlayerMembers, VictoryConditions};
use std::collections::BTreeMap;
use std::fmt::Write;
use std::time::Instant;
use world::World;

/// A letter of `levels`: a level of the menus (E, M, H, B), or somebody who is there only to be measured by: N is Hard without the money that its scripts hand it, W waits and P presses (ways.rs of the crate `computer`).
fn slotOf(level: char) -> char {
    match level {
        'N' => 'H',
        'W' | 'P' => 'B',
        level => level,
    }
}
/// Before the first frame each becomes who he is. `waits=` and `presses=` put other numbers in place of theirs, as `ways=` does for Brutal.
pub fn cast(words: &[String], w: &mut World) -> Result<(), String> {
    for (name, manner) in [("waits", Manner::Waits), ("presses", Manner::Presses)] {
        wordIn(words, name).map_or(Ok(()), |numbers| computer::tryWaysOf(manner, numbers))?
    }
    let levels = wordIn(words, "levels").unwrap_or("MH").as_bytes();
    let computers = w.the::<VictoryConditions>().m_players;
    for (i, index) in computers.iter().enumerate() {
        let player = w.the::<PlayerList>().getNthPlayer(index);
        let Some(ai) = w[player].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)) else { continue };
        w.now(player, |w| match levels[i % levels.len()] {
            b'N' => w[ai].m_isPoor = true,
            b'W' => w[ai].m_brutal.m_manner = Manner::Waits as u8,
            b'P' => w[ai].m_brutal.m_manner = Manner::Presses as u8,
            _ => {}
        })
    }
    Ok(())
}

/// The line of settings for so many, each in no team, on a place of his own, with the color by chance, and the side and the place too unless `sides=2,3` and `places=0,1` name them, in turn.
pub fn settings(words: &[String]) -> Result<String, String> {
    let count = numberIn(words, "count", 64)?;
    let levels = wordIn(words, "levels").unwrap_or("MH");
    let places = (count as usize).max(start::MAX_SLOTS);
    let (sides, seats): (Vec<&str>, Vec<&str>) =
        (wordIn(words, "sides").unwrap_or("-1").split(',').collect(), wordIn(words, "places").unwrap_or("-1").split(',').collect());
    let slot = |i: usize| match levels.as_bytes()[i % levels.len()] as char {
        level if i < count as usize => format!("C{},-1,{},{},-1:", slotOf(level), sides[i % sides.len()], seats[i % seats.len()]),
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
    /// What all of it has cost, and what the units have
    worth: i32,
    field: i32,
}
fn stands(w: &mut World) -> Vec<Stand> {
    let all = w.the::<PlayerList>().m_players.clone();
    let stand = |(i, player)| {
        w.now(player, |w| {
            let things: Vec<_> = Player::objects(w, player).filter(|it| !w[*it].isEffectivelyDead()).collect();
            let buildings = things.iter().filter(|it| Object::isKindOf(w, **it, KindOfType::KINDOF_STRUCTURE)).count();
            let cost = |it: &Obj| i32::from(Object::getTemplate(w, *it).m_buildCost);
            let field = things.iter().filter(|it| !Object::isKindOf(w, **it, KindOfType::KINDOF_STRUCTURE)).map(cost).sum();
            Stand { player: i as u8, units: things.len() - buildings, buildings, worth: things.iter().map(cost).sum(), field }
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
/// Whose, what, where, and who has shot at him last
type There = (u8, String, f32, f32, String, f32);
/// Of all of one kind that a player has had: what they have taken from others, what was taken from them, and what all of them have cost, in money
type Account = BTreeMap<(u8, String), [f32; 3]>;
/// What one kind has taken from another one
type Pairs = BTreeMap<(String, String), f32>;
/// `by`: "NAME of PLAYER", as `There` has it
fn take(account: &mut Account, pairs: &mut Pairs, by: &str, from: (u8, String), worth: f32) {
    if let Some((name, player)) = by.rsplit_once(" of ").and_then(|(name, player)| Some((name, player.parse().ok()?)))
        && player != from.0
    {
        *pairs.entry((name.into(), from.1.clone())).or_default() += worth;
        account.entry((player, name.into())).or_default()[0] += worth;
        account.entry(from).or_default()[1] += worth
    }
}
/// In fewer fights than these, in what has fallen in them together, one learns nothing of an army.
const A_FIGHT: f32 = 1000.0;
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
    plans: Option<Plans>,
    /// Of each player in each minute: for which reason money lay there, for how many seconds, and how much of it
    idle: Option<BTreeMap<(u8, u32, String), (u32, u64)>>,
    /// From the fourth minute on somebody is beaten each so many seconds, without a fight: for whoever looks for what goes wrong then
    beat: u32,
    saysSums: bool,
    /// In this frame one bit of the state turns over: whoever compares two runs has to find it.
    flip: u32,
    computers: Players,
    wasAlive: Players,
    /// Everybody of the frame before, if each death is said
    there: Option<BTreeMap<ObjectID, There>>,
    account: Account,
    pairs: Pairs,
    played: Option<Played>,
}
impl Watch {
    pub fn new(words: &[String], w: &mut World) -> Result<Watch, String> {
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
            plans: wordIn(words, "plans").map(|how| Plans::new(w, how == "deep")),
            idle: wordIn(words, "idle").map(|_| BTreeMap::new()),
            beat: numberIn(words, "beat", 0)?,
            saysSums: wordIn(words, "sums") != Some("no"),
            flip: numberIn(words, "flip", u32::MAX)?,
            computers,
            wasAlive: computers,
            there: wordIn(words, "deaths").map(|_| BTreeMap::new()),
            account: BTreeMap::new(),
            pairs: BTreeMap::new(),
            played: wordIn(words, "write").map(|out| Played::new(out, w)),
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
        if let Some(plans) = &mut self.plans {
            plans.frame(w)
        }
        if let Some(idle) = self.idle.as_mut().filter(|_| w.frame.is_multiple_of(w.steps())) {
            for index in self.wasAlive.iter() {
                let player = w.the::<PlayerList>().getNthPlayer(index);
                let Some(ai) = w[player].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)) else { continue };
                let why = w.now(player, |w| if AISkirmishPlayer::isBrutal(w, ai.up()) { AISkirmishPlayer::whyIdle(w, ai) } else { None });
                if let Some((has, why)) = why {
                    let it = idle.entry((index, w.frame / w.steps() / 60, why)).or_default();
                    *it = (it.0 + 1, it.1 + u64::from(has))
                }
            }
        }
        if let Some(played) = &mut self.played {
            played.frame(w)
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
        self.deaths(w);
        let victory = w.the::<VictoryConditions>();
        let alive = Players(victory.m_players.0 & !victory.m_isDefeated.0);
        for player in self.wasAlive.iter().filter(|player| !alive.has(*player)) {
            println!("{:.1} min: {} is out, {} are left", Self::minutes(w), self.number(player), alive.iter().count())
        }
        self.wasAlive = alive;
        w.the::<VictoryConditions>().m_singleAllianceRemaining
    }
    /// Who has gone since the frame before, where he was, and by whose shot
    fn deaths(&mut self, w: &mut World) {
        let Some(there) = &mut self.there else { return };
        let mut now = BTreeMap::new();
        for index in self.computers.iter() {
            let player = w.the::<PlayerList>().getNthPlayer(index);
            w.now(player, |w| {
                for it in Player::objects(w, player).filter(|it| !w[*it].isEffectivelyDead()) {
                    let nameOf = |it| text::shown(&Object::getTemplate(w, it).m_nameString).to_string();
                    let Some(body) = Object::getActiveBody(w, it) else { continue };
                    let killer = w.findObjectByID(w[body].m_lastDamageInfo.in_.m_sourceID);
                    // Whoever has shot at him last may have gone before him.
                    let by = killer.map(|it| format!("{} of {}", nameOf(it), Object::getPlayerIndex(w, it).unwrap_or(0)));
                    let by = by.or_else(|| there.get(&w.getID(it)).map(|it: &There| it.4.clone())).unwrap_or_else(|| "?".into());
                    let (at, cost) = (w[it].getPosition(), f32::from(Object::getTemplate(w, it).m_buildCost));
                    // What is left of what it has cost, by its health
                    let left = cost * w[body].m_currentHealth / w[body].m_maxHealth;
                    match there.get(&w.getID(it)) {
                        Some(before) if before.5 > left => take(&mut self.account, &mut self.pairs, &by, (index, nameOf(it)), before.5 - left),
                        None => self.account.entry((index, nameOf(it))).or_default()[2] += cost,
                        _ => {}
                    }
                    now.insert(w.getID(it), (index, nameOf(it), at.x, at.y, by, left));
                }
            })
        }
        let minutes = Self::minutes(w);
        for (_, (index, name, x, y, by, left)) in there.iter().filter(|(id, _)| !now.contains_key(id)) {
            take(&mut self.account, &mut self.pairs, by, (*index, name.clone()), *left);
            println!("{minutes:.2} min: {name} of {index} dies at {x:.0} {y:.0} by {by}")
        }
        *there = now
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
                    "    {} {} at {:.0} {:.0}: {} units, {} buildings, {} dollars, against {}, built {} and {}, lost {} and {}, earned {}, worth {}, units {}",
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
                    row.m_scoreKeeper.m_totalBuildingsLost,
                    row.m_scoreKeeper.m_totalMoneyEarned,
                    stand.worth,
                    stand.field
                );
                let says = w.now(player, |w| {
                    let ai = w[player].m_ai?;
                    w.down::<AIPlayer, AISkirmishPlayer>(ai).map(|ai| AISkirmishPlayer::says(w, ai))
                });
                if let Some(says) = says {
                    println!("        {says}")
                }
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
    pub fn end(&self, w: &World) -> Result<(), String> {
        for line in self.losses.iter().flat_map(Losses::lines) {
            println!("LOSSES {line}")
        }
        for (count, player) in self.losses.iter().flat_map(|losses| self.computers.iter().map(|player| (&losses.count, player))) {
            let all = count.total(player);
            println!("TRADE {} took {:.0} lost {:.0}", self.number(player), all.taken.iter().sum::<f32>(), all.lost.iter().sum::<f32>() + all.spent)
        }
        for (player, door) in self.losses.iter().flat_map(|losses| &losses.count.fights.doors) {
            let (number, seconds) = (self.number(*player), door.seconds);
            let of = |part: f32, all: f32| if all > 0.0 { 100.0 * part / all } else { 0.0 };
            println!(
                "DOOR {number} for {seconds:.0} s: {:.0} of others at its houses, of 100 {:.0} shoot; {:.0} of its own at hand, of 100 {:.0} shoot; in {:.0} of 100 seconds a gun of its own reaches one",
                door.others / seconds,
                of(door.othersShot, door.others),
                door.own / seconds,
                of(door.ownShot, door.own),
                of(door.guarded, seconds)
            )
        }
        for fight in self.losses.iter().flat_map(|losses| losses.count.fights.all()).filter(|fight| fight.size() >= A_FIGHT) {
            for (player, side) in &fight.sides {
                let (number, place, long) = (self.number(*player), if side.isHome { "home" } else { "away" }, fight.last - fight.began);
                println!(
                    "FIGHT {number} {place} at {:.0} s for {long:.0} s: {:.0} there, {:.0} came, took {:.0} lost {:.0}",
                    fight.began, side.there, side.came, side.took, side.lost
                )
            }
        }
        for ((player, minute, why), (seconds, money)) in self.idle.iter().flatten() {
            println!("IDLE {} in minute {minute} for {seconds} s with {}: {why}", self.number(*player), money / u64::from(*seconds))
        }
        for line in self.plans.iter().flat_map(|plans| plans.lines(w)) {
            println!("PLANS {line}")
        }
        for ((player, name), [taken, lost, cost]) in self.account.iter().filter(|(_, it)| it[2] > 0.0) {
            println!("ACCOUNT {player} {name} took {taken:.0} lost {lost:.0} of {cost:.0}")
        }
        for ((one, other), taken) in self.pairs.iter().filter(|(_, taken)| **taken >= 50.0) {
            println!("PAIR {one} {other} {taken:.0}")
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
        );
        self.played.as_ref().map_or(Ok(()), Played::end)
    }
}
