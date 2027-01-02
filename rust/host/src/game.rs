//! The engine with one match in it: it begins, runs its steps, and gives and takes its whole state.

use crate::form::{Player, Score};
use crate::hand::Chosen;
use crate::ours::{Army, Row};
use crate::ownmap::OwnMap;
use crate::rate::FEW;
use crate::setup::Setup;
use door::Door;
use enums::{GameMessage_Type, PlayerType};
use files::{Disk, FileSystem, Folder};
use object::{GameLogic, Player as Side, PlayerList, Rules, Shown};
use orders::Message;
use players::VictoryConditions;
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::path::Path;
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering::Relaxed};
use threads::Threads;
use warmap::{Warmap, Who};
use weapons::DumbProjectileBehavior;
use world::{Order, W, World};

/// The ground for the window of a stream has so many points on a side: a map is not much larger than a thousand there.
const GROUND: usize = 640;

pub struct Game {
    pub world: World,
    pub rules: Arc<Rules>,
    /// The same for each number of steps a second that it can have
    byRate: Vec<Arc<Rules>>,
    /// Of each slot his number in the engine
    pub players: Vec<Option<u8>>,
    /// The line of settings with what chance has decided
    info: start::GameInfo,
    /// What is counted once a second for those who watch and for the window of a stream
    pub war: Warmap,
    /// The ground and who takes part, for that window. It is worked out before the match, since it takes some hundredths of a second.
    pub ground: Vec<u8>,
    /// The last of these seconds, until somebody takes it
    pub second: Option<Vec<u8>>,
    /// The order that is being carried out, by its place among those of this step, or none of them: faults.rs asks for it when a step breaks off.
    pub at: Arc<AtomicUsize>,
    /// It has made no step yet.
    isNew: bool,
}
/// The player's folders, as rust/page says where they are, and maps of one's own beside them
pub fn files(maps: Option<&Path>) -> Arc<FileSystem> {
    filesIn(page::folders(), maps)
}
pub fn filesIn(folders: [Arc<dyn Disk>; 2], maps: Option<&Path>) -> Arc<FileSystem> {
    let mut files = FileSystem::default();
    let first = b"C:\\Generals\\";
    for (path, disk) in [&b""[..], first].into_iter().zip(folders) {
        files.mount(path, disk)
    }
    for map in maps.into_iter().flat_map(|folder| std::fs::read_dir(folder).into_iter().flatten().flatten()) {
        files.mount(format!("Maps\\{}", map.file_name().to_string_lossy()).as_bytes(), Folder::new(map.path()))
    }
    files.init(first);
    Arc::new(files)
}
/// Who shall build where something stands that his player has never seen goes there, and then both see why not. A page does not ask for what it knows to be barred, so whoever does has changed his own.
fn goThere(build: &Message) -> Message {
    Message { kind: GameMessage_Type::MSG_DO_MOVETO, player: build.player, arguments: build.arguments.get(1).copied().into_iter().collect() }
}
impl Game {
    /// A map may come from anybody, and when the rules stop at it that is an answer like any other.
    pub fn begin(files: &Arc<FileSystem>, setup: &Setup, threads: Arc<Threads>) -> Result<Game, String> {
        let files = if setup.map.is_empty() {
            files.clone()
        } else {
            let map = OwnMap::unpack(&setup.map).ok_or("the map that came with it is damaged")?;
            Arc::new(files.with(OwnMap::folder(&setup.settings).ok_or("these settings are not understood")?.as_bytes(), Arc::new(map)))
        };
        catch_unwind(AssertUnwindSafe(|| Game::beginWith(&files, setup, threads))).unwrap_or_else(|_| Err("the rules stop at its map".into()))
    }
    fn beginWith(files: &Arc<FileSystem>, setup: &Setup, threads: Arc<Threads>) -> Result<Game, String> {
        let mut rules = Rules::load(files).map_err(|error| error.to_string())?;
        orders::fill();
        let locked = files.readFile(start::GENERALS).map(|file| start::lockedSides(&file)).unwrap_or_default();
        let mut info = start::GameInfo::parseOfRoom(&setup.settings, &rules, &locked).ok_or("these settings are not understood")?;
        info.m_isPlayedElsewhere = true;
        let order = if info.m_isLargeBattle { Order::Fast(1) } else { Order::Exact };
        if info.m_isLargeBattle {
            rules.repairFiles(info.repairs())
        }
        rules.known = true;
        // The same rules for half as many steps, before anybody waits for them.
        let slower = if order == Order::Exact || setup.steps <= FEW {
            None
        } else {
            let mut rules = Rules::load(files).map_err(|error| error.to_string())?;
            rules.repairFiles(info.repairs());
            rules.known = true;
            Some(Arc::new(start::rulesOnMap(rules, files, &info)?.0.finish(FEW)))
        };
        let (mut world, rules) = start::startNewGame(rules, files, &mut info, order, setup.steps, threads)?;
        // Who begins in the middle, with the second machine or behind a fault, has to know what he has seen.
        Door::keepMemories(&mut world);
        // No two start at the same place. The map has players of its own, who start nowhere and take no part.
        let list = world.the::<PlayerList>().m_players.clone();
        let takesPart = world.the::<VictoryConditions>().m_players;
        let numberOf = |slot: &start::GameSlot| takesPart.iter().find(|at| world[list[usize::from(*at)]].m_mpStartIndex == slot.m_startPos);
        let players: Vec<Option<u8>> = info.m_slot.iter().map(|slot| if slot.isOccupied() && !slot.isObserver() { numberOf(slot) } else { None }).collect();
        let who = |(slot, index): (usize, &Option<u8>)| Some(Who { player: list[usize::from((*index)?)], number: slot as u8 + 1, name: String::new() });
        let war = Warmap::new(&world, players.iter().enumerate().filter_map(who).collect());
        let ground = war.head(&mut world, GROUND);
        Ok(Game {
            war,
            ground,
            second: None,
            world,
            byRate: slower.into_iter().chain([rules.clone()]).collect(),
            rules,
            players,
            info,
            at: Arc::new(AtomicUsize::new(usize::MAX)),
            isNew: true,
        })
    }
    /// The number of the newest thing that is there
    pub fn newest(&self) -> u32 {
        self.world.the::<GameLogic>().objects.last().map_or(0, |it| self.world.number(*it))
    }
    /// How many steps make a second now
    pub fn rate(&self) -> u32 {
        self.world.steps()
    }
    fn rulesFor(&self, rate: u32) -> Option<Arc<Rules>> {
        self.byRate.iter().find(|it| it.steps() == rate).cloned()
    }
    /// From now on with so many, and everything lasts as long as before and is as fast. All machines do it before the same step.
    pub fn goOnWith(&mut self, rate: u32) {
        if let Some(rules) = self.rulesFor(rate).filter(|_| rate != self.rate()) {
            self.world.goOnWith(rate, rules.clone());
            DumbProjectileBehavior::goOnWith(&mut self.world, rate);
            self.rules = rules
        }
    }
    /// How many units this player has chosen, and how many are in each of his groups
    pub fn chosen(&self, player: u8) -> Chosen {
        let player = &self.world[self.world.the::<PlayerList>().getNthPlayer(player)];
        Chosen { units: player.m_currentSelection.len(), groups: std::array::from_fn(|at| player.m_squads[at].len()) }
    }
    /// What is to be seen and heard gathers in the world until somebody takes it: the door, or `forgetShown`.
    pub fn step(&mut self, all: &[Message]) {
        let (at, before) = (&self.at, self.world.the::<Shown>().0.len());
        logic::updateWith(&mut self.world, |w| {
            for (i, one) in all.iter().enumerate() {
                at.store(i, Relaxed);
                if one.kind.0 == start::KEEP_ALIVE {
                    start::keepAlive(w);
                    continue;
                }
                let does = if start::isLasting(w) { orders::dispatchBesideComputer } else { orders::dispatch };
                if door::isLegal(w, one) { does(w, one) } else { does(w, &goThere(one)) }
            }
            at.store(usize::MAX, Relaxed)
        });
        self.war.heard(self.world.the::<Shown>().0.iter().skip(before));
        if self.world.frame.is_multiple_of(self.world.steps()) {
            self.second = Some(self.war.second(&mut self.world))
        }
        if std::mem::take(&mut self.isNew) {
            crate::disk::begins(|| self.state())
        }
    }
    /// What those who watch are told of each player, for the door
    pub fn stands(&self) -> Vec<(u8, Vec<i32>)> {
        self.war.rows.iter().map(|row| (row.player, row.words().map(|word| word as i32).to_vec())).collect()
    }
    /// For whoever only follows
    pub fn forgetShown(&mut self) {
        self.world.the_mut::<Shown>().0.clear()
    }
    pub fn sum(&self) -> u64 {
        self.world.sums().iter().fold(0, |sum: u64, (_, it)| sum.rotate_left(7) ^ it)
    }
    /// The sum of one of sixty shares of the state, one after the other: in a tenth of a minute all of it has been asked for.
    pub fn shareOf(&self, turn: u32) -> u64 {
        const SHARES: u32 = 60;
        self.world.sum_of_share((turn % SHARES) as usize, SHARES as usize)
    }
    pub fn state(&self) -> Vec<u8> {
        let mut bytes = Vec::new();
        self.world.put_state(&mut bytes);
        bytes
    }
    /// `rate`: what `rate` said where it comes from
    pub fn take(&mut self, mut state: &[u8], rate: u32) -> Result<(), &'static str> {
        if rate != self.rate() {
            self.rules = self.rulesFor(rate).ok_or("a state of a match with other steps")?;
            self.world.readFor(rate, self.rules.clone())
        }
        self.world.take_state(&mut state).map_err(|error| error.0)?;
        self.war.goesOn(&self.world);
        if state.is_empty() { Ok(()) } else { Err("there is more than a state") }
    }
    /// Who has lost, by his number in the engine
    pub fn isDefeated(&self, player: u8) -> bool {
        self.world.the::<VictoryConditions>().m_isDefeated.has(player)
    }
    /// A pack's events may say that it is over, for all alike: true when it is won.
    fn saidByEvents(&self) -> Option<bool> {
        let scripts = self.world.the::<scripts::ScriptEngine>();
        (self.rules.eventArmy().is_some() && scripts.isGameEnding()).then_some(!scripts.m_isLost)
    }
    pub fn isOver(&self) -> bool {
        let isAgainstArmy = self.rules.eventArmy().is_some() && !start::playersAgainstEachOther(&self.info);
        isAtItsEnd(self.saidByEvents().is_some(), isAgainstArmy, self.world.the::<VictoryConditions>().m_singleAllianceRemaining)
    }
    fn hasWon(&self, player: u8) -> bool {
        self.isOver() && self.saidByEvents().unwrap_or(!self.isDefeated(player))
    }
    /// Who plays, as the one in slot `me` may know it at the start: what chance has decided for somebody who is not on his side he sees when he sees him. `names` are those of people.
    pub fn playersFor(&self, settings: &str, me: Option<usize>, names: &[Option<String>]) -> Vec<Player> {
        let asked = askedFor(settings);
        let teamOf = |slot: usize| self.info.m_slot[slot].m_teamNumber;
        let isOurs = |slot: usize| me.is_none_or(|me| me == slot || teamOf(me) >= 0 && teamOf(me) == teamOf(slot));
        let row = |(slot, index): (usize, &Option<u8>)| {
            let it = &self.info.m_slot[slot];
            let index = (*index)?;
            let known = |is: i32, asked: Option<i32>| if isOurs(slot) || asked != Some(-1) { (is + 1) as u32 } else { 0 };
            let [side, start] = asked.get(slot).copied().unwrap_or([None; 2]);
            let name = names.get(slot).cloned().flatten();
            Some(Player {
                slot: slot as u8,
                index,
                // Somebody who has come late may have his army now.
                isComputer: !it.isHuman() && name.is_none(),
                name: name.unwrap_or_default(),
                // A colour is no secret: every thing of his has it.
                color: (it.m_color + 1) as u32,
                side: known(it.m_playerTemplate, side),
                start: known(it.m_startPos, start),
                team: (it.m_teamNumber + 1) as u32,
            })
        };
        self.players.iter().enumerate().filter_map(row).collect()
    }
    /// A computer plays here from the beginning on, whoever has its army now.
    pub fn isComputers(&self, slot: usize) -> bool {
        self.players.get(slot).is_some_and(|it| it.is_some()) && !self.info.m_slot[slot].isHuman()
    }
    /// A computer has the army of this slot now: its own, or that of somebody who is gone.
    pub fn isLed(&mut self, slot: usize) -> bool {
        let Some(player) = self.players.get(slot).copied().flatten() else { return false };
        self.world.ask(|w| w[w.the::<PlayerList>().getNthPlayer(player)].m_playerType != PlayerType::PLAYER_HUMAN || scripts::isAway(w, player))
    }
    /// What the computers have that are not beaten
    pub fn armies(&mut self) -> Vec<Army> {
        let mut all = self.everybody();
        all.retain(|it| self.isComputers(usize::from(it.slot)));
        all
    }
    /// The same with the people
    pub fn everybody(&mut self) -> Vec<Army> {
        let here = |slot: &usize| self.players[*slot].is_some_and(|it| !self.isDefeated(it));
        let slots: Vec<usize> = (0..self.players.len()).filter(here).collect();
        let Game { world, players, info, .. } = self;
        world.ask(|w| slots.iter().filter_map(|slot| Self::armyOf(w, *slot, players[*slot]?, info)).collect())
    }
    fn armyOf(w: &W, slot: usize, player: u8, info: &start::GameInfo) -> Option<Army> {
        let (units, buildings) = Side::strength(w, w.the::<PlayerList>().getNthPlayer(player));
        let side = u32::try_from(info.m_slot[slot].m_playerTemplate).ok()?;
        Some(Army { slot: slot as u8, side, units, buildings })
    }
    /// What a record says of each: also whoever has fallen has won when his allies have.
    pub fn rows(&mut self, outAt: &[Option<u32>]) -> Vec<Row> {
        let (scores, said) = (self.scores(outAt), self.saidByEvents());
        let more = |score: &Score| {
            let slot = usize::from(score.slot);
            let player = self.players.get(slot).copied().flatten()?;
            let isLed = self.isLed(slot);
            let (side, hasWon) = self.world.ask(|w| {
                let of = w.the::<PlayerList>().getNthPlayer(player);
                (String::from_utf8_lossy(&w[of].m_side).into_owned(), said.unwrap_or_else(|| VictoryConditions::hasAchievedVictory(w, player)))
            });
            Some(Row { slot: score.slot, side, isLed, hasWon, out: outAt.get(slot).copied().flatten(), numbers: std::array::from_fn(|i| score.numbers[i]) })
        };
        scores.iter().filter_map(more).collect()
    }
    pub fn scores(&self, outAt: &[Option<u32>]) -> Vec<Score> {
        let seconds = self.world.frame / self.world.steps();
        let row = |(slot, index): (usize, &Option<u8>)| {
            let index = (*index)?;
            let score = &self.world[self.world.the::<PlayerList>().getNthPlayer(index)].m_scoreKeeper;
            let others = |all: &std::collections::BTreeMap<u8, i32>| all.iter().filter(|(whose, _)| **whose != index).map(|(_, count)| count).sum();
            let numbers: [i32; 7] = [
                score.m_totalUnitsBuilt,
                score.m_totalUnitsLost,
                others(&score.m_totalUnitsDestroyed),
                score.m_totalBuildingsBuilt,
                score.m_totalBuildingsLost,
                others(&score.m_totalBuildingsDestroyed),
                score.m_totalMoneyEarned,
            ];
            let mut all = [outAt.get(slot).copied().flatten().unwrap_or(seconds); 8];
            all.iter_mut().zip(numbers).for_each(|(to, it)| *to = it.max(0) as u32);
            Some(Score { slot: slot as u8, hasWon: self.hasWon(index), numbers: all })
        };
        self.players.iter().enumerate().filter_map(row).collect()
    }
}
/// Who plays together against the army of a pack is the only alliance from the first step on. Then the events alone say when it ends.
fn isAtItsEnd(isSaidByEvents: bool, isAgainstArmy: bool, isOneAllianceLeft: bool) -> bool {
    isSaidByEvents || isOneAllianceLeft && !isAgainstArmy
}
/// Of each slot the side and the place as the line of settings asks for them, -1 for by chance: behind the colour of a computer, and of a person behind his address, his port and whether he is ready
fn askedFor(settings: &str) -> Vec<[Option<i32>; 2]> {
    let slots = settings.split(';').find_map(|pair| pair.strip_prefix("S=")).unwrap_or("");
    let one = |slot: &str| {
        let words: Vec<&str> = slot.split(',').collect();
        let first = if slot.starts_with('H') { 5 } else { 2 };
        [first, first + 1].map(|at| words.get(at)?.parse().ok())
    };
    slots.split(':').map(one).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// packs/towers for two was over in its first step, before anybody had a tower.
    #[test]
    fn who_plays_together_against_an_army_plays_until_its_events_end_it() {
        assert!(!isAtItsEnd(false, true, true), "the only alliance, and the army still comes");
        assert!(isAtItsEnd(true, true, true), "lost or won, as the events say");
        assert!(isAtItsEnd(false, false, true), "any other match, when one alliance is left");
        assert!(!isAtItsEnd(false, false, false))
    }
    #[test]
    fn what_was_left_to_chance_is_found_in_the_settings() {
        let asked = askedFor("M=07maps/x;SD=5;S=HAnn,7f000001,8088,TT,-1,3,-1,0:CH,-1,-1,2,-1:X:;");
        assert_eq!(asked[..3], [[Some(3), Some(-1)], [Some(-1), Some(2)], [None, None]])
    }
}
