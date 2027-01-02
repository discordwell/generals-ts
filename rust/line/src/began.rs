//! How a game begins: from what a page hands over, or from its settings alone.

use crate::Handed;
use enums::*;
use files::{Disk, FileSystem};
use ground::TerrainLogic;
use math::basetype::{Coord3D, RTS};
use object::*;
use orders::Message;
use players::VictoryConditions;
use scripts::{Begin, ScriptEngine};
use start::{GameInfo, rulesOnMap, startNewGame};
use std::result::Result;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};
use xfer::State;

#[derive(Clone, Debug, PartialEq)]
pub enum Start {
    /// The bytes of `Handed`
    Handed(Vec<u8>),
    /// The settings as they stand in the head of a recording, 30 or 60 frames a second, and by which rules: Optimized or Original. Whether several machines play it: then an order that a client would not let its player give does nothing. For whoever measures: so many units beside what the map has, half of them on their way to the others.
    Settings { text: String, units: u32, steps: u32, isOptimized: bool, isAmongOthers: bool },
    /// The same as in a room: by the rules that the settings say, and nobody sits at a screen. So it has the state of everybody's page.
    Room(String),
}
impl Default for Start {
    fn default() -> Start {
        Start::Handed(Vec::new())
    }
}
impl State for Start {
    fn put(&self, to: &mut Vec<u8>) {
        match self {
            Start::Handed(bytes) => {
                0u8.put(to);
                bytes.put(to)
            }
            Start::Settings { text, units, steps, isOptimized, isAmongOthers } => {
                1u8.put(to);
                text.as_bytes().to_vec().put(to);
                (*units, *steps).put(to);
                (*isOptimized, *isAmongOthers).put(to)
            }
            Start::Room(text) => {
                2u8.put(to);
                text.as_bytes().to_vec().put(to)
            }
        }
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        let (mut kind, mut bytes, mut numbers) = (0u8, Vec::new(), (0u32, 0u32));
        kind.take(from)?;
        bytes.take(from)?;
        let text = |bytes| String::from_utf8(bytes).map_err(|_| xfer::Error("STATE_TEXT"));
        *self = match kind {
            0 => Start::Handed(bytes),
            1 => {
                numbers.take(from)?;
                let mut are = (false, false);
                are.take(from)?;
                Start::Settings { text: text(bytes)?, units: numbers.0, steps: numbers.1, isOptimized: are.0, isAmongOthers: are.1 }
            }
            _ => Start::Room(text(bytes)?),
        };
        Ok(())
    }
}

/// The player's folders, and the map of a game if the page has handed it over: the name of its folder, and its files. What it does not have must not be looked for in a map of the game that has the same name.
fn filesOf(folders: &[Arc<dyn Disk>; 2], map: Option<(Vec<u8>, Vec<(Vec<u8>, Vec<u8>)>)>) -> Arc<FileSystem> {
    let mut files = FileSystem::default();
    files.mount(b"", folders[0].clone());
    files.mount(b"C:\\Generals\\", folders[1].clone());
    files.init(b"C:\\Generals\\");
    if let Some((folder, own)) = map {
        for (name, bytes) in ["map.ini", "solo.ini"].map(|name| (name.into(), Vec::new())).into_iter().chain(own) {
            files.writeFile(&[b"Maps\\", &folder[..], b"\\", &name].concat(), bytes, 0.0)
        }
    }
    Arc::new(files)
}

/// The same, for whoever begins many games one behind the other
pub fn openFiles(folders: &[Arc<dyn Disk>; 2]) -> Arc<FileSystem> {
    RTS::setGenerals(folders[1].list("").is_empty());
    filesOf(folders, None)
}

/// What the player's files say, without a map and without repairs
pub fn rulesOf(folders: &[Arc<dyn Disk>; 2]) -> Result<Rules, String> {
    RTS::setGenerals(folders[1].list("").is_empty());
    Rules::load(&filesOf(folders, None)).map_err(|error| error.to_string())
}

impl Start {
    /// A game of settings in its frame 0, with these files: whoever plays many of them has them open already. All who begin one do it here, so that it can be played again out of its recording.
    pub fn settled(&self, files: &Arc<FileSystem>, threads: Arc<Threads>) -> Result<(World, Arc<Rules>), String> {
        let Start::Settings { text, units, steps, isOptimized, isAmongOthers } = self else { return Err("no game of settings".into()) };
        orders::fill();
        let mut rules = Rules::load(files).map_err(|error| error.to_string())?;
        let mut game = GameInfo::parse(text, &rules).ok_or("these settings are not understood")?;
        if *isOptimized {
            rules.repairFiles(game.repairs())
        }
        let order = if *isOptimized { Order::Fast(1) } else { Order::Exact };
        let (mut world, rules) = startNewGame(rules, files, &mut game, order, *steps, threads)?;
        if !isAmongOthers {
            // Whoever plays a recording watches.
            let list = world.the::<PlayerList>();
            let watcher = list.m_players.iter().position(|player| world[*player].m_playerName == "ReplayObserver").map(|at| at as u8);
            world.the_mut::<ScriptEngine>().m_localPlayer = watcher
        }
        // As where a page begins it: among others nobody sits here, and the scripts that follow him have no turn.
        world.the_mut::<ScriptEngine>().leaveToPages();
        crowd(&mut world, *units);
        Ok((world, rules))
    }
    /// The world, its rules, and how many frames of a game that begins here the page has had already
    pub(crate) fn world(&self, folders: &[Arc<dyn Disk>; 2], threads: Arc<Threads>) -> Result<(World, Arc<Rules>, u32), String> {
        orders::fill();
        // The first game has no other one beside it.
        RTS::setGenerals(folders[1].list("").is_empty());
        match self {
            Start::Handed(bytes) => {
                let mut handed = Handed::read(bytes);
                let files = handed.files(folders);
                let mut rules = Rules::load(&files).map_err(|error| error.to_string())?;
                rules.repairFiles(handed.repairs);
                let order = if handed.repairs != 0 { Order::Fast(1) } else { Order::Exact };
                let isNew = !handed.settings.is_empty() || handed.mission.is_some();
                // Also when a script has stopped the time in the first of them.
                let first = if isNew { handed.frame.max(1) } else { 0 };
                let (world, rules) = if isNew { beginHere(rules, &files, handed, order, threads) } else { goOn(rules, handed, order, threads) }?;
                Ok((world, rules, first))
            }
            Start::Settings { .. } => {
                let (world, rules) = self.settled(&filesOf(folders, None), threads)?;
                Ok((world, rules, 0))
            }
            Start::Room(text) => {
                let files = filesOf(folders, None);
                let fresh = || Rules::load(&files).map_err(|error| error.to_string());
                let mut game = GameInfo::parse(text, &fresh()?).ok_or("these settings are not understood")?;
                let (order, steps) = if game.m_isLargeBattle { (Order::Fast(1), 60) } else { (Order::Exact, 30) };
                let begin = |game: &mut GameInfo| {
                    let mut rules = fresh()?;
                    if order != Order::Exact {
                        rules.repairFiles(game.repairs())
                    }
                    startNewGame(rules, &files, game, order, steps, threads.clone())
                };
                // By Optimized a page lets chance choose sides, colours and places first, and then begins with what has been chosen and with the same dice anew. By Original it begins once.
                if order != Order::Exact
                    && game.m_slot.iter().any(|slot| slot.isOccupied() && (slot.m_playerTemplate < 0 || slot.m_color < 0 || slot.m_startPos < 0))
                {
                    begin(&mut game)?;
                }
                let (mut world, rules) = begin(&mut game)?;
                let scripts = world.the_mut::<ScriptEngine>();
                scripts.m_localPlayer = None;
                scripts.leaveToPages();
                Ok((world, rules, 1))
            }
        }
    }
}

impl Start {
    /// The rules of this game once more, for so many steps a second: the same as `world` makes them. The game goes by Optimized, since that of the original has 30 steps and keeps them.
    pub(crate) fn rules(&self, folders: &[Arc<dyn Disk>; 2], steps: u32) -> Result<Arc<Rules>, String> {
        let load = |files: &Arc<FileSystem>| Rules::load(files).map_err(|error| error.to_string());
        let gameOf = |settings: &str, rules: &Rules| GameInfo::parse(settings, rules).ok_or("these settings are not understood");
        let rules = match self {
            Start::Settings { text, .. } | Start::Room(text) => {
                let files = filesOf(folders, None);
                let mut rules = load(&files)?;
                let game = gameOf(text, &rules)?;
                rules.repairFiles(game.repairs());
                rulesOnMap(rules, &files, &game)?.0
            }
            Start::Handed(bytes) => {
                let mut handed = Handed::read(bytes);
                let files = handed.files(folders);
                let mut rules = load(&files)?;
                rules.repairFiles(handed.repairs);
                if handed.settings.is_empty() {
                    readRulesOfMap(&mut rules, &mut handed)?;
                    rules
                } else {
                    let game = handed.game(&rules)?;
                    rulesOnMap(rules, &files, &game)?.0
                }
            }
        };
        Ok(Arc::new(rules.finish(steps)))
    }
}
impl Handed {
    /// The player's folders, and the map's files if it has brought them
    fn files(&mut self, folders: &[Arc<dyn Disk>; 2]) -> Arc<FileSystem> {
        let map = (!self.mapFiles.is_empty()).then(|| self.mapFiles.split_off(1));
        filesOf(folders, map.map(|files| (self.mapFiles[0].0.clone(), files)))
    }
    /// What its settings say. The name of a map may be any bytes, and stands in them as text.
    fn game(&self, rules: &Rules) -> Result<GameInfo, String> {
        let settings = String::from_utf8_lossy(&self.settings);
        let mut game = GameInfo::parse(&settings, rules).ok_or_else(|| format!("these settings are not understood: {settings}"))?;
        if let Some((folder, _)) = self.mapFiles.first() {
            game.m_map = [b"Maps\\", &folder[..]].concat().into()
        }
        Ok(game)
    }
}
/// Of a game that stands at the page already: what its map changes, and the file of balance that it is played with
fn readRulesOfMap(rules: &mut Rules, handed: &mut Handed) -> Result<(), String> {
    for text in std::mem::take(&mut handed.rulesOfMap) {
        rules.loadMapText(b"map.ini", text).map_err(|error| error.to_string())?
    }
    if let Some(list) = saves::SavedGame::read(&handed.game).and_then(|game| game.balance()).map_err(|error| error.0)? {
        Changes::read(&list).and_then(|changes| rules.change(&changes.all)).map_err(|error| error.to_string())?
    }
    Ok(())
}

/// A game that stands at the page already
fn goOn(mut rules: Rules, mut handed: Handed, order: Order, threads: Arc<Threads>) -> Result<(World, Arc<Rules>), String> {
    readRulesOfMap(&mut rules, &mut handed)?;
    let rules = Arc::new(rules.finish(handed.steps as u32));
    let prepare = |w: &mut World| w.the_mut::<TerrainLogic>().m_map.m_data = handed.heights;
    let mut world = saves::loadOn(&handed.game, rules.clone(), order, handed.seed, threads, prepare)
        .map_err(|error| format!("the game that the page hands over: {}", error.0))?;
    let isPlaying = |(at, takesPart): (usize, &bool)| if *takesPart { Players::of(at as u8) } else { Players::NONE };
    let victory = world.the_mut::<VictoryConditions>();
    victory.m_victoryConditions = handed.victoryConditions;
    victory.m_players = handed.takesPart.iter().enumerate().map(isPlaying).fold(Players::NONE, |all, it| all | it);
    world.random.words = handed.randomWords;
    Ok((world, rules))
}
/// A skirmish, a game against others or a mission from its beginning
fn beginHere(rules: Rules, files: &FileSystem, mut handed: Handed, order: Order, threads: Arc<Threads>) -> Result<(World, Arc<Rules>), String> {
    let mut game = match handed.mission.take() {
        Some(mission) => mission.info(),
        None => handed.game(&rules)?,
    };
    let (mut world, rules) = startNewGame(rules, files, &mut game, order, handed.steps as u32, threads)?;
    // See `Game::hearPage`.
    if !handed.scripts.is_empty() {
        knowPage(&mut world, &handed)?
    }
    Ok((world, rules))
}
/// What the page alone knows of a game that has begun here
pub(crate) fn knowPage(world: &mut World, handed: &Handed) -> Result<(), String> {
    let broken = |error: xfer::Error| format!("what the page hands over: {}", error.0);
    world.the_mut::<saves::Kept>().know(saves::SavedGame::read(&handed.game).map_err(broken)?);
    let mut page = Begin::default();
    page.take(&mut &handed.scripts[..]).map_err(broken)?;
    let scripts = world.the_mut::<ScriptEngine>();
    (scripts.m_hasPage, scripts.m_audioLengths) = (page.hasPage, page.audioLengths);
    // Of several who play a mission together (docs/own-armies.md) the page is another one's each time, and scripts mean all.
    scripts.m_localPlayer = scripts.m_party.first().copied().or(page.localPlayer);
    scripts.m_isCrew = page.isCrew;
    scripts.leaveToPages();
    Ok(())
}

/// For whoever measures: units of every kind that the player of each can build, in rows over the middle of the map, and every other row has the order to go and attack.
fn crowd(w: &mut World, count: u32) {
    if count == 0 {
        return;
    }
    let extent = w.the::<TerrainLogic>().getExtent();
    let players: Vec<u8> = (0..w.the::<PlayerList>().getPlayerCount() as u8).filter(|at| w[w.the::<PlayerList>().getNthPlayer(*at)].m_isPlayableSide).collect();
    let each = count / players.len().max(1) as u32;
    let across = (count as f32).sqrt().ceil() as u32;
    let (width, height) = ((extent.hi.x - extent.lo.x) * 0.8, (extent.hi.y - extent.lo.y) * 0.8);
    let place = |at: u32| {
        let (x, y) = ((at % across) as f32 / across as f32, (at / across) as f32 / across as f32);
        Coord3D { x: extent.lo.x + width * (x + 0.125), y: extent.lo.y + height * (y + 0.125), z: 0.0 }
    };
    for (row, player) in players.iter().enumerate() {
        let (side, team) = {
            let it = &w[w.the::<PlayerList>().getNthPlayer(*player)];
            (it.m_side.clone(), it.m_defaultTeam)
        };
        let fights = |it: &ThingTemplate| {
            let is = |kind| it.m_kindof.test(kind);
            it.m_defaultOwningSide == side
                && it.m_buildCost > 0
                && (is(KindOfType::KINDOF_VEHICLE) || is(KindOfType::KINDOF_INFANTRY))
                && is(KindOfType::KINDOF_CAN_ATTACK)
                && !is(KindOfType::KINDOF_AIRCRAFT)
                && !is(KindOfType::KINDOF_DRONE)
        };
        let kinds: Vec<ThingTemplateRef> = w.rules::<Rules>().TheThingFactory.iter().filter(|(_, it)| fights(it)).map(|(at, _)| at).collect();
        let mut going = Vec::new();
        for i in (0..if kinds.is_empty() { 0 } else { each }).rev() {
            let at = place(row as u32 * each + i);
            if w.the::<TerrainLogic>().isUnderwater(at.x, at.y).is_some() {
                continue;
            }
            let unit = w.now_nobody(|w| {
                let unit = logic::newObject(w, kinds[i as usize % kinds.len()], team);
                let z = w.the::<TerrainLogic>().getGroundHeight(at.x, at.y);
                setPosition(&mut w.be(unit), &Coord3D { z, ..at });
                unit
            });
            if i / across % 2 == 0 {
                going.push(w.number(unit))
            }
        }
        for group in going.chunks(200) {
            let argument = |it: u32| orders::Argument([it, 0, 0, 0]);
            let chosen = std::iter::once(argument(1)).chain(group.iter().map(|id| argument(*id))).collect();
            let goal = place(count.div_ceil(2) + across / 2);
            let orders = [
                Message { kind: GameMessage_Type::MSG_CREATE_SELECTED_GROUP, player: *player, arguments: chosen },
                Message {
                    kind: GameMessage_Type::MSG_DO_ATTACKMOVETO,
                    player: *player,
                    arguments: vec![orders::Argument([goal.x.to_bits(), goal.y.to_bits(), goal.z.to_bits(), 0])],
                },
            ];
            orders.iter().for_each(|order| orders::dispatch(w, order))
        }
    }
    logic::settle(w)
}

#[cfg(test)]
mod tests {
    use super::*;
    use files::DiskEntry;

    /// A folder with one archive in it, which has one file
    struct Archive(Vec<u8>);
    impl Disk for Archive {
        fn list(&self, path: &str) -> Vec<DiskEntry> {
            let it = DiskEntry { name: "Maps.big".into(), isDirectory: false, size: self.0.len() as u64, time: 0.0 };
            if path.is_empty() { vec![it] } else { Vec::new() }
        }
        fn read(&self, _: &str, offset: u64, buffer: &mut [u8]) -> usize {
            let rest = &self.0[offset as usize..];
            let count = rest.len().min(buffer.len());
            buffer[..count].copy_from_slice(&rest[..count]);
            count
        }
    }

    /// It has letters that are not English, in UTF-8 as on a disk or in one byte each as in old archives, and the game has a map of this name with rules of its own.
    #[test]
    fn a_map_of_ones_own_is_found_by_any_name_and_takes_nothing_of_the_games() {
        for folder in ["Müller".as_bytes(), b"M\xfcller", b"Lake"] {
            let (path, text) = ([b"Maps\\", folder, b"\\map.ini\0"].concat(), b"the game's");
            let table = 24 + path.len() as u32;
            let numbers = [1, table, table, text.len() as u32].map(u32::to_be_bytes).concat();
            let archive = [b"BIGF\0\0\0\0", &numbers[..], &path, text].concat();
            let mut handed = Handed {
                settings: [b"US=1;M=07maps/", folder, b";MC=0;MS=0;SD=3;C=100;SR=0;SC=0;O=N;S=X:X:X:X:X:X:X:X:;"].concat(),
                mapFiles: vec![(folder.into(), Vec::new()), ([folder, b".map"].concat(), b"my own".into())],
                ..Default::default()
            };
            let files = handed.files(&[Arc::new(Archive(archive)), files::Folder::new("")]);
            let rules = Rules::default();
            let game = handed.game(&rules).unwrap();
            let (_, place) = rulesOnMap(rules, &files, &game).unwrap();
            let read = |name: &[u8]| files.readFile(&[&place[..], b"\\", name].concat());
            assert_eq!((read(&[folder, b".map"].concat()), read(b"map.ini")), (Some(b"my own".to_vec()), Some(Vec::new())))
        }
    }
}
