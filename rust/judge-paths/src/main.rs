//! Answers what judge/rustpaths.ts has written down of the path finder in TypeScript, with the one in Rust, from the same state, and compares.
//!
//!     judge-paths FILE... FOLDER          the files, and the folder of the game with its rules
//!     judge-paths FILE... FOLDER show=5   the first so many that differ, whole. With game=generals the folder is that of the first game
//!     judge-paths cells FILE GAME.sav FOLDER
//!                                         makes the cells of the saved game's map with all that stands on it, and holds them against those of the file, which has the same game: --start "load GAME.sav" --at 0
//!     judge-paths FILE... FOLDER large=1  of a game with large battles: the crate large
#![allow(clippy::disallowed_types, clippy::disallowed_methods)] // A tool: no order of its maps counts.

mod march;

use enums::*;
use files::{FileSystem, Folder};
use ground::{Bridge, TerrainLogic, WorldHeightMap};
use math::basetype::{Coord3D, ICoord2D, IRegion2D};
use moving::LocomotorMembers;
use object::*;
use paths::*;
use std::sync::Arc;
use std::time::{Duration, Instant};
use weapons::ObjectWeapons;
use world::{Order, World};

/// The words of a file, one after the other
struct Words<'a>(&'a [u32], usize);
impl Words<'_> {
    fn int(&mut self) -> i32 {
        self.1 += 1;
        self.0[self.1 - 1] as i32
    }
    fn is(&mut self) -> bool {
        self.int() != 0
    }
    fn id(&mut self) -> ObjectID {
        ObjectID(self.int())
    }
    fn real(&mut self) -> Real {
        Real::from_bits(self.int() as u32)
    }
    fn coord(&mut self) -> Coord3D {
        Coord3D { x: self.real(), y: self.real(), z: self.real() }
    }
    fn cell(&mut self) -> ICoord2D {
        ICoord2D { x: self.int(), y: self.int() }
    }
    fn list(&mut self) -> Vec<u32> {
        (0..self.int()).map(|_| self.int() as u32).collect()
    }
    fn text(&mut self) -> Vec<u8> {
        self.list().into_iter().map(|letter| letter as u8).collect()
    }
    fn path(&mut self) -> Option<Path> {
        let (isThere, m_blockedByAlly, count) = (self.is(), self.is(), self.int());
        let mut path = Path { m_blockedByAlly, m_isOptimized: true, ..Default::default() };
        for _ in 0..count {
            let (m_pos, m_layer, m_canOptimize, next) = (self.coord(), PathfindLayerEnum(self.int()), self.is(), self.int());
            path.m_nodes.push(PathNode { m_pos, m_layer, m_canOptimize, m_nextOpti: (next >= 0).then_some(next as u32), ..Default::default() })
        }
        for at in 0..path.m_nodes.len() {
            if let Some(to) = path.m_nodes[at].m_nextOpti.map(|next| path.m_nodes[next as usize].m_pos) {
                path.m_nodes[at].setNextOptimized(&to)
            }
        }
        isThere.then_some(path)
    }
}

/// Somebody and a computer. Whose ally he is says the team.
const PLAYERS: [PlayerType; 2] = [PlayerType::PLAYER_HUMAN, PlayerType::PLAYER_COMPUTER];
const QUESTIONS: [&str; 20] = [
    "",
    "findPath",
    "findClosestPath",
    "findAttackPath",
    "findSafePath",
    "patchPath",
    "getMoveAwayFromPath",
    "findGroundPath",
    "adjustDestination",
    "adjustToPossibleDestination",
    "adjustToLandingDestination",
    "adjustTargetDestination",
    "snapClosestGoalPosition",
    "isLinePassable",
    "isAttackViewBlockedByObstacle",
    "clientSafeQuickDoesPathExist",
    "getAircraftPath",
    "largeFindAttackPath",
    "largeGroupPlaces",
    "placeAttackers",
];
#[derive(Default, Clone)]
struct Count {
    asked: u32,
    other: u32,
    /// For other cells looked at, with the same answer
    otherWork: u32,
    time: Duration,
    longest: Duration,
    cells: u64,
}

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    let (options, mut files): (Vec<_>, Vec<_>) = words.into_iter().partition(|word| word.contains('='));
    let show = options.iter().find_map(|word| word.strip_prefix("show=")?.parse().ok()).unwrap_or(3);
    let isLarge = options.iter().any(|word| word == "large=1");
    let folder = files.pop().expect("the folder of the game");
    math::basetype::RTS::setGenerals(options.iter().any(|word| word == "game=generals"));
    let mut all = FileSystem::default();
    all.mount(b"", Folder::new(&folder));
    all.init(b"");
    let all = Arc::new(all);
    let rules = Arc::new(Rules::load(&all).unwrap_or_else(|error| panic!("{error}")));
    if let [word, file, game] = &files[..]
        && word == "cells"
    {
        return compareCells(file, game, rules, show);
    }
    let numbers = |name: &str, or: u32| -> Vec<u32> {
        let word = options.iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='));
        word.map_or(vec![or], |word| word.split(',').filter_map(|number| number.parse().ok()).collect())
    };
    let mut isGood = true;
    if let [last] = numbers("march", 0)[..]
        && last > 0
    {
        for file in &files {
            for steps in numbers("steps", 30) {
                let (mut sums, threads, runs) = (Vec::new(), numbers("threads", 1), numbers("runs", 1)[0]);
                let mut fastest = vec![march::Steps::new(); threads.len()];
                for run in 0..runs {
                    for (i, threads) in threads.iter().enumerate() {
                        let rules = Arc::new(Rules::load(&all).unwrap_or_else(|error| panic!("{error}")).finish(steps));
                        let (mut w, scene) = begin(&read(file), rules, *threads as usize);
                        let (sum, times) = march::march(&mut w, &scene, last, run == 0 && i == 0);
                        sums.push(sum);
                        march::takeFaster(&mut fastest[i], times)
                    }
                }
                march::table(&threads, &fastest);
                isGood &= sums.iter().all(|sum| *sum == sums[0])
            }
        }
        println!("not there yet: {}", world::missing().join(", "));
        std::process::exit(!isGood as i32)
    }
    for file in files {
        isGood &= compare(&file, &read(&file), rules.clone(), show, isLarge)
    }
    std::process::exit(!isGood as i32)
}

fn read(file: &str) -> Vec<u32> {
    let bytes = std::fs::read(file).unwrap_or_else(|error| panic!("{file}: {error}"));
    bytes.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect()
}
/// The world of a file that has a scene and no questions
fn begin(words: &[u32], rules: Arc<Rules>, threads: usize) -> (World, march::Scene) {
    let (mut w, _, scene) = answer("", words, rules, 0, Order::Fast(1), threads);
    w.frame = 60 * w.steps() / 30;
    (w, scene.expect("judge/rustpaths.ts --many writes a scene"))
}

fn compare(file: &str, words: &[u32], rules: Arc<Rules>, show: u32, isLarge: bool) -> bool {
    let order = if isLarge { Order::Fast(1) } else { Order::Exact };
    let (_, counts, _) = answer(file, words, rules, show, order, 1);
    println!("{file}:");
    for (name, count) in QUESTIONS.iter().zip(&counts).filter(|(_, count)| count.asked > 0) {
        let middle = count.time.as_secs_f64() * 1e6 / count.asked as f64;
        println!(
            "  {name}: {} asked, {} other answers, {} other work; {middle:.1} us each, {:.0} us the longest, {} cells",
            count.asked,
            count.other,
            count.otherWork,
            count.longest.as_secs_f64() * 1e6,
            count.cells / count.asked as u64
        )
    }
    counts.iter().all(|count| count.other == 0)
}
/// Reads what was written down and answers each question on its way.
fn answer(file: &str, words: &[u32], rules: Arc<Rules>, show: u32, order: Order, threads: usize) -> (World, Vec<Count>, Option<march::Scene>) {
    let isLarge = order != Order::Exact;
    let mut from = Words(words, 0);
    let mut w = logic::begin(order, 1, rules, PLAYERS.len(), Arc::new(threads::Threads::new(threads)));
    for (i, m_playerType) in PLAYERS.into_iter().enumerate() {
        let player = w.the::<PlayerList>().getNthPlayer(i as u8);
        w[player].m_playerType = m_playerType
    }
    let mut scene = None;
    // What a thing makes for itself, a gun on top of it, has the next number here as it had there, and is told of next.
    slots::TheThingFactory_newObject.fill(logic::newObject);
    let mut teams = Vec::new();
    let mut counts = vec![Count::default(); QUESTIONS.len()];
    let mut shown = 0;
    loop {
        match from.int() {
            0 => break,
            1 => map(&mut w, &mut from),
            9 => heights(&mut w, &mut from),
            2 => cells(&mut w, &mut from),
            3 => zones(&mut w, &mut from),
            4 => thing(&mut w, &mut from, &mut teams),
            5 => {
                let all = from.list();
                w.the_mut::<PlayerList>().m_hasTeamRelations = true;
                for (team, row) in teams.iter().zip(all.chunks(all.len().isqrt().max(1))) {
                    w[*team].m_teamRelations = (0..).zip(row.iter().map(|it| Relationship(*it as i32))).collect()
                }
            }
            6 => {
                if let Some(it) = w.find::<Object>(from.int() as u32) {
                    w.with(|logic: &mut logic::GameLogic, _| logic.objects.retain(|object| *object != it));
                    teams.iter().for_each(|team| w[*team].m_members.retain(|member| *member != it));
                    let modules = w[it].m_behaviors.clone();
                    w.leaveModules(it, &modules);
                    w.end(it)
                }
            }
            7 => {
                let at = from.1;
                if isLarge {
                    // A frame begins, if it is another one.
                    let frame = std::mem::replace(&mut w.frame, words[at + 1]);
                    if frame != w.frame { Large_beginFrame(&mut w) } else { Large_beforeWays(&mut w) }
                }
                let (kind, difference, time, cells) = ask(&mut w, &mut from);
                let count = &mut counts[kind];
                count.asked += 1;
                count.cells += cells as u64;
                count.time += time;
                count.longest = count.longest.max(time);
                match difference {
                    None => {}
                    Some(Other::Work(text)) => {
                        count.otherWork += 1;
                        if shown < show {
                            println!("{file}, word {at}: {} {text}", QUESTIONS[kind])
                        }
                        shown += 1
                    }
                    Some(Other::Answer(text)) => {
                        count.other += 1;
                        if shown < show {
                            println!("{file}, word {at}: {} {text}", QUESTIONS[kind])
                        }
                        shown += 1
                    }
                }
            }
            10 => scene = Some(march::Scene::read(&mut from)),
            8 => w.the_mut::<Pathfinder>().m_logicalExtent = IRegion2D { lo: from.cell(), hi: from.cell() },
            kind => panic!("{file}: {kind} at word {}", from.1),
        }
    }
    (w, counts, scene)
}

/// The cells that the file begins with, and those that this engine makes for the same saved game
fn compareCells(file: &str, game: &str, rules: Arc<Rules>, show: u32) {
    let read = |file: &str| std::fs::read(file).unwrap_or_else(|error| panic!("{file}: {error}"));
    let bytes = read(file);
    let words: Vec<u32> = bytes.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect();
    let threads = || Arc::new(threads::Threads::new(1));
    let mut there = logic::begin(Order::Exact, 1, rules.clone(), 1, threads());
    let mut from = Words(&words, 0);
    loop {
        match from.int() {
            1 => map(&mut there, &mut from),
            2 => cells(&mut there, &mut from),
            3 => zones(&mut there, &mut from),
            8 => there.the_mut::<Pathfinder>().m_logicalExtent = IRegion2D { lo: from.cell(), hi: from.cell() },
            9 => heights(&mut there, &mut from),
            _ => break,
        }
    }
    let begin = Instant::now();
    let prepare = |w: &mut World| {
        // No file without a picture says what has been dug.
        w.the_mut::<TerrainLogic>().m_map.m_data = there.the::<TerrainLogic>().m_map.m_data.clone()
    };
    let here = saves::loadOn(&read(game), rules, Order::Exact, 1, threads(), prepare).unwrap_or_else(|error| panic!("{game}: {}", error.0));
    println!("loaded in {:.0} ms", begin.elapsed().as_secs_f64() * 1e3);
    let (a, b) = (&there.the::<Pathfinder>().m_cells, &here.the::<Pathfinder>().m_cells);
    assert_eq!((a.len(), a.m_extent), (b.len(), b.m_extent), "how many cells there are");
    let mut others = [0; 7];
    let mut shown = 0;
    for at in 0..a.len() {
        let differ = [
            a.m_type[at] != b.m_type[at],
            a.m_pinched[at] != b.m_pinched[at],
            a.m_connectsToLayer[at] != b.m_connectsToLayer[at],
            a.m_obstacleID[at] != b.m_obstacleID[at] || a.m_obstacleFlags[at] != b.m_obstacleFlags[at],
            a.m_zone[at] != b.m_zone[at],
            a.m_posUnit[at] != b.m_posUnit[at],
            a.m_goalUnit[at] != b.m_goalUnit[at] || a.m_goalAircraft[at] != b.m_goalAircraft[at],
        ];
        others.iter_mut().zip(differ).for_each(|(count, it)| *count += it as u32);
        if differ.contains(&true) && shown < show {
            shown += 1;
            let of = |cells: &Cells| {
                let units = (cells.m_posUnit[at].0, cells.m_goalUnit[at].0, cells.m_goalAircraft[at].0);
                format!(
                    "{} {} {} {} {} {units:?}",
                    cells.m_type[at], cells.m_pinched[at], cells.m_connectsToLayer[at], cells.m_obstacleID[at].0, cells.m_zone[at]
                )
            };
            println!("  {}, {}: {}, there {}", at as i32 / a.column(), at as i32 % a.column(), of(b), of(a))
        }
    }
    let [kinds, pinched, connects, obstacles, zones, units, goals] = others;
    println!(
        "{game}: {} cells, others: {kinds} kinds, {pinched} pinched, {connects} to layers, {obstacles} obstacles, {zones} zones, {units} units, {goals} goals",
        a.len()
    )
}

fn heights(w: &mut World, from: &mut Words) {
    w.the_mut::<TerrainLogic>().m_map.m_data = from.list().into_iter().map(|it| it as u8).collect()
}
/// The ground with its heights and bridges, and the cells of the path finder as far as they do not change
fn map(w: &mut World, from: &mut Words) {
    math::basetype::RTS::setGenerals(from.is());
    let extent = IRegion2D { lo: ICoord2D::default(), hi: from.cell() };
    let (m_width, m_height, m_borderSize) = (from.int(), from.int(), from.int());
    let m_boundaries = from.list().as_chunks::<2>().0.iter().map(|[x, y]| ICoord2D { x: *x as i32, y: *y as i32 }).collect();
    let m_data = from.list().into_iter().map(|it| it as u8).collect();
    let mut heights = WorldHeightMap { m_boundaries, ..WorldHeightMap::of(m_width, m_height, m_borderSize, m_data) };
    heights.initCliffFlagsFromHeights();
    w.put(TerrainLogic::new(heights));
    let wallHeight = from.real();
    for _ in 0..from.int() {
        let mut bridge = Bridge { m_layer: PathfindLayerEnum(from.int()), curDamageState: BodyDamageType(from.int()), ..Default::default() };
        for point in [&mut bridge.from, &mut bridge.to, &mut bridge.fromLeft, &mut bridge.fromRight, &mut bridge.toLeft, &mut bridge.toRight] {
            *point = from.coord()
        }
        bridge.calcBounds();
        w.the_mut::<TerrainLogic>().m_bridges.push(bridge)
    }
    let hasLimits = w.isExact();
    let pf = w.the_mut::<Pathfinder>();
    *pf = Pathfinder::default();
    pf.m_cells = Cells::new(hasLimits, extent);
    pf.m_zoneManager.allocateBlocks(&extent);
    for at in 0..LAYERS_COUNT {
        let layer = &mut pf.m_layers[at];
        (layer.m_isBridge, layer.m_destroyed, layer.m_layer) = (from.is(), from.is(), PathfindLayerEnum(from.int()));
        (layer.m_xOrigin, layer.m_yOrigin, layer.m_width, layer.m_height) = (from.int(), from.int(), from.int(), from.int());
        (layer.m_startCell, layer.m_endCell) = (from.cell(), from.cell());
        layer.m_first = pf.m_cells.add((layer.m_width * layer.m_height) as usize, layer.m_layer.0 as u8)
    }
    pf.m_wallPieces = from.list().into_iter().map(|id| ObjectID(id as i32)).collect();
    pf.m_wallHeight = wallHeight;
    pf.m_isMapReady = true
}
const LAYERS_COUNT: usize = paths::LAYERS;

fn cells(w: &mut World, from: &mut Words) {
    let cells = &mut w.the_mut::<Pathfinder>().m_cells;
    for row in from.list().chunks(10) {
        let cell = Cell(row[0]);
        let id = |at: usize| ObjectID(row[at] as i32);
        cells.reset(cell);
        let kind = row[1] as u8;
        if kind == CELL_OBSTACLE {
            cells.setTypeAsObstacle(cell, id(5), false, row[6] & 1 != 0, row[6] & 2 != 0);
        } else {
            cells.setType(cell, kind)
        }
        cells.setPinched(cell, row[1] >> 16 != 0);
        cells.setConnectLayer(cell, row[2] as u8);
        cells.setZone(cell, row[4]);
        cells.setGoalUnit(cell, id(8));
        cells.m_posUnit[cell.0 as usize] = id(7);
        cells.setGoalAircraft(cell, id(9));
        // Both again, so that the flags are those of both.
        cells.setGoalUnit(cell, id(8));
        assert_eq!(cells.getFlags(cell), (row[1] >> 8) as u8, "the flags of cell {}", row[0])
    }
}
fn zones(w: &mut World, from: &mut Words) {
    let pf = w.the_mut::<Pathfinder>();
    let zm = &mut pf.m_zoneManager;
    zm.m_maxZone = from.int() as u32;
    (zm.m_groundCliffZones, zm.m_groundWaterZones, zm.m_groundRubbleZones) = (from.list(), from.list(), from.list());
    (zm.m_terrainZones, zm.m_crusherZones, zm.m_hierarchicalZones) = (from.list(), from.list(), from.list());
    for block in &mut zm.m_zoneBlocks {
        (block.m_firstZone, block.m_numZones, block.m_interactsWithBridge) = (from.int() as u32, from.int() as u32, from.is());
        if block.m_numZones > 1 {
            (block.m_groundCliffZones, block.m_groundWaterZones) = (from.list(), from.list());
            (block.m_groundRubbleZones, block.m_crusherZones) = (from.list(), from.list())
        }
    }
    pf.m_layers.iter_mut().for_each(|layer| layer.m_zone = from.int() as u32)
}

fn thing(w: &mut World, from: &mut Words, teams: &mut Vec<Idx<Team>>) {
    let (id, name) = (from.id(), from.text());
    let (team, isComputers, layer) = (from.int(), from.is(), PathfindLayerEnum(from.int()));
    let (hasAI, canPathThroughUnits, ignored, isIdle, isDisabled) = (from.is(), from.is(), from.id(), from.is(), from.is());
    let (container, slaver, goalCell) = (from.id(), from.id(), from.cell());
    let (isSite, leaves) = (from.is(), from.is());
    let (pos, angle, radius) = (from.coord(), from.real(), from.real());
    let (locomotor, weapon) = (from.text(), from.text());
    while (teams.len() as i32) <= team {
        let m_id = teams.len() as u32;
        teams.push(w.now_nobody(|w| players::addTeam(w, Some(m_id), Default::default(), isComputers as u8)))
    }
    let team = (team >= 0).then(|| teams[team as usize]);
    let rules = w.rules::<Rules>();
    let key = |name: &[u8]| rules.TheNameKeyGenerator.findKey(name);
    let (template, locomotor, weapon) = (
        key(&name).map(|key| rules.TheThingFactory.find(key)).filter(|it| it.is_some()).unwrap_or_else(|| panic!("no template {}", text(&name))),
        key(&locomotor).map(|key| rules.TheLocomotorStore.find(key)),
        key(&weapon).map(|key| rules.TheWeaponStore.find(key)),
    );
    let object = w.find::<Object>(id.0 as u32).unwrap_or_else(|| {
        w.nextNumber(id.0 as u32);
        let object = w.now_nobody(|w| logic::newObject(w, template, team));
        assert!(w.number(object) == id.0 as u32, "the things come by their numbers");
        object
    });
    let container = w.find::<Object>(container.0 as u32);
    w.now(object, |w| {
        let it = &mut w[object];
        (it.m_team, it.m_layer, it.m_containedBy) = (team, layer, container);
        it.keepTransform(&logic::at(pos.x, pos.y, pos.z));
        (it.m_cachedPos, it.m_cachedAngle, it.m_geometryInfo.m_boundingCircleRadius) = (pos, angle, radius);
        it.m_constructionPercent = if isSite { 0.0 } else { object::CONSTRUCTION_COMPLETE };
        it.m_disabledMask.set(DisabledType::DISABLED_DEFAULT, isDisabled);
        if let Some(it) = Object::findModule::<ai::SlavedUpdate>(w, object) {
            w[it].m_slaver = slaver
        }
        if let Some(it) = Object::findModule::<ai::MobMemberSlavedUpdate>(w, object) {
            w[it].m_slaver = slaver
        }
        if let Some(weapon) = weapon.filter(|it| it.is_some()) {
            let has = |slot: &usize| w[object].m_weaponSet.m_weapons[*slot].is_some_and(|it| w[it].m_template == weapon);
            let slot = (0..3).find(has).unwrap_or_else(|| {
                Object::makeWeapons(w, object, &[weapon, WeaponTemplateRef::NONE, WeaponTemplateRef::NONE]);
                0
            });
            w[object].m_weaponSet.m_curWeapon = WeaponSlotType(slot as i32)
        }
        assert!(
            hasAI == w[object].m_ai.is_some(),
            "{}: whether it thinks: {:?}",
            text(&name),
            w[object].m_behaviors.iter().map(|it| moduleClass(w, *it).class.name).collect::<Vec<_>>()
        );
        let Some(ai) = w[object].m_ai else { return };
        (w[ai].m_canPathThroughUnits, w[ai].m_ignoreObstacleID, w[ai].m_pathfindGoalCell) = (canPathThroughUnits, ignored, goalCell);
        w[ai].m_stateMachine.m_currentState = if isIdle { AIStateType::AI_IDLE } else { AIStateType::AI_MOVE_TO }.0 as u32;
        w[ai].m_waitingForPath = leaves;
        let Some(set) = w[ai].m_locomotorSet else { return };
        w[ai].m_curLocomotor = locomotor.filter(|it| it.is_some()).map(|template| {
            let at = w[set].m_locomotors.iter().position(|it| it.m_template == template);
            at.unwrap_or_else(|| {
                let new = Locomotor::new(&mut w.be(object), template);
                w[set].m_locomotors.push(new);
                w[set].m_locomotors.len() - 1
            }) as u32
        })
    })
}
fn text(name: &[u8]) -> String {
    String::from_utf8_lossy(name).into_owned()
}

enum Other {
    /// The same answer after another number of cells
    Work(String),
    Answer(String),
}
fn ask(w: &mut World, from: &mut Words) -> (usize, Option<Other>, Duration, u32) {
    let (kind, frame, who, ignore) = (from.int() as usize, from.int(), from.id(), from.id());
    w.frame = frame as u32;
    let (surfaces, downhillOnly) = (from.int(), from.is());
    // What is asked with
    let mut reals: Vec<Coord3D> = Vec::new();
    let (mut ints, mut number, mut paths) = (Vec::new(), 0.0, Vec::new());
    let coords = |from: &mut Words, reals: &mut Vec<Coord3D>, count| reals.extend((0..count).map(|_| from.coord()));
    match kind {
        1 | 15 => coords(from, &mut reals, 2),
        2 => {
            coords(from, &mut reals, 2);
            ints.push(from.int());
            number = from.real()
        }
        3 | 14 | 17 => {
            coords(from, &mut reals, 1);
            ints.push(from.int());
            coords(from, &mut reals, 1)
        }
        4 => {
            coords(from, &mut reals, 3);
            number = from.real()
        }
        5 => {
            paths.push(from.path());
            ints.push(from.int())
        }
        6 => {
            for _ in 0..2 {
                ints.push(from.int());
                paths.push(from.path())
            }
        }
        7 => {
            coords(from, &mut reals, 2);
            ints.extend([from.int(), from.int()])
        }
        8 => {
            coords(from, &mut reals, 1);
            ints.push(from.int());
            coords(from, &mut reals, 1)
        }
        9 | 10 | 12 | 16 => coords(from, &mut reals, 1),
        11 => {
            ints.push(from.int());
            coords(from, &mut reals, 2)
        }
        13 => {
            ints.extend([from.int(), from.int(), from.int(), from.int()]);
            coords(from, &mut reals, 2)
        }
        18 | 19 => {
            ints = (0..from.int()).map(|_| from.int()).collect();
            if kind == 18 { coords(from, &mut reals, 1) } else { ints.push(from.int()) }
        }
        _ => panic!("nobody asks {kind}"),
    }
    if kind >= 17 {
        return askLarge(w, from, kind, who, &reals, &ints);
    }
    // What came of it there
    let givesPath = matches!(kind, 1..=7 | 16);
    let path = if givesPath { from.path() } else { None };
    let answer = if givesPath { 0 } else { from.int() };
    let changed = matches!(kind, 2 | 8..=12).then(|| from.coord());
    let cells = from.int();

    // And here
    let object = w.find::<Object>(who.0 as u32);
    let asker = object.or_else(|| w.all::<Object>().next()).expect("somebody is there");
    let others: Vec<Option<Obj>> = ints.iter().map(|id| w.find::<Object>(*id as u32)).collect();
    for (other, path) in others.iter().zip(&paths).filter(|_| kind == 6) {
        if let (Some(row), Some(path)) = (other.and_then(|it| w[it].m_ai).and_then(|ai| w[ai].m_path), path) {
            w[row] = path.clone()
        }
    }
    if let Some(ai) = object.and_then(|it| w[it].m_ai) {
        if let Some(set) = w[ai].m_locomotorSet {
            if kind != 6 && surfaces != 0 {
                (w[set].m_validLocomotorSurfaces, w[set].m_downhillOnly) = (surfaces, downhillOnly)
            }
        }
        if let (5, Some(row)) = (kind, w[ai].m_path) {
            w[row] = paths[0].clone().unwrap_or_default();
            w[ai].m_hasPath = paths[0].is_some()
        }
    }
    let mut place = match kind {
        2 => reals[1],
        11 => reals[1],
        _ => reals.first().copied().unwrap_or_default(),
    };
    let (gotPath, got, gotCells, time) = w.now(asker, |w| {
        paths::takeCellsExamined();
        let set = w[w.me()].m_ai.and_then(|ai| w[ai].m_locomotorSet).map(|set| w.mine(set));
        let need = || set.expect("it has locomotors");
        let weapon = w[w.me()].getCurrentWeapon();
        let begin = Instant::now();
        let (mut gotPath, mut got) = (None, 0);
        match kind {
            1 => gotPath = Pathfinder_findPath(w, need(), &reals[0], &reals[1], ignore),
            2 => gotPath = Pathfinder_findClosestPath(w, need(), &reals[0], &mut place, ints[0] != 0, number, false, ignore),
            3 => gotPath = weapon.and_then(|weapon| Pathfinder_findAttackPath(w, need(), &reals[0], others[0], &reals[1], weapon, ignore)),
            4 => gotPath = Pathfinder_findSafePath(w, need(), &reals[0], &reals[1], &reals[2], number),
            5 => gotPath = Pathfinder_patchPath(w, need(), ints[0] != 0, ignore),
            6 => {
                let pathOf = |w: &Now, it: Option<Obj>| it.and_then(|it| w[it].m_ai).and_then(|ai| w[ai].m_path);
                if let (Some(other), Some(path)) = (others[0], pathOf(w, others[0])) {
                    let second = paths[1].as_ref().and_then(|_| pathOf(w, others[1]));
                    gotPath = Pathfinder_getMoveAwayFromPath(w, other, path, others[1], second)
                }
            }
            7 => gotPath = Pathfinder_findGroundPath(w, &reals[0], &reals[1], ints[0], ints[1] != 0),
            8 => got = Pathfinder_adjustDestination(w, need(), &mut place, (ints[0] != 0).then_some(&reals[1])) as i32,
            9 => got = Pathfinder_adjustToPossibleDestination(w, need(), &mut place) as i32,
            10 => got = Pathfinder_adjustToLandingDestination(w, &mut place) as i32,
            11 => got = weapon.is_some_and(|weapon| Pathfinder_adjustTargetDestination(w, others[0], &reals[0], weapon, &mut place)) as i32,
            12 => Pathfinder_snapClosestGoalPosition(w, &mut place),
            13 => {
                let me = w.me().idx();
                got = Pathfinder_isLinePassable(
                    w,
                    me,
                    ints[0] as u32,
                    PathfindLayerEnum(ints[1]),
                    &reals[0],
                    &reals[1],
                    ints[2] != 0,
                    ints[3] != 0,
                    ObjectID::INVALID_ID,
                ) as i32
            }
            14 => got = Pathfinder_isAttackViewBlockedByObstacle(w, w.me().idx(), &reals[0], others[0], &reals[1]) as i32,
            15 => {
                let pf = w.the::<Pathfinder>();
                got = pf.quickDoesPathExist(w, surfaces as u32, &reals[0], &reals[1], ignore) as i32
            }
            _ => gotPath = Pathfinder_getAircraftPath(w, &reals[0]),
        }
        let time = begin.elapsed();
        (gotPath, got, paths::takeCellsExamined(), time)
    });
    if let (5, Some(ai)) = (kind, object.and_then(|it| w[it].m_ai)) {
        w[ai].m_hasPath = false
    }

    let mut why = Vec::new();
    if givesPath {
        why.extend(differ(path.as_ref(), gotPath.as_ref()))
    } else if got != answer {
        why.push(format!("answers {got}, there {answer}"))
    }
    if let Some(changed) = changed
        && (changed.x != place.x || changed.y != place.y)
    {
        why.push(format!("leaves {place:?}, there {changed:?}"))
    }
    let isOtherWork = gotCells as i32 != cells;
    let name = || object.map_or(String::new(), |it| text(&w.rules::<Rules>().TheThingFactory[w[it].m_template].m_nameString));
    let asked = || format!("of {} {} in frame {frame}, {reals:?} {ints:?}, {gotCells} cells and there {cells}", who.0, name());
    let other = if !why.is_empty() {
        Some(Other::Answer(format!("{}:\n    {}", asked(), why.join("\n    "))))
    } else if isOtherWork {
        Some(Other::Work(asked()))
    } else {
        None
    };
    (kind, other, time, gotCells)
}
/// What the crate large alone is asked
fn askLarge(w: &mut World, from: &mut Words, kind: usize, who: ObjectID, reals: &[Coord3D], ints: &[i32]) -> (usize, Option<Other>, Duration, u32) {
    let (mut answer, mut path, mut places) = (0, None, Vec::new());
    match kind {
        17 => {
            answer = from.int();
            path = if answer == 1 { from.path() } else { None }
        }
        18 => places = (0..from.int()).map(|_| (from.int(), from.coord())).collect(),
        _ => {}
    }
    let all: Vec<Option<Obj>> = ints.iter().map(|id| w.find::<Object>(*id as u32)).collect();
    let units: Vec<Obj> = all.iter().copied().flatten().collect();
    let asker = w.find::<Object>(who.0 as u32).expect("he is there");
    let begin = Instant::now();
    let why = w.now(asker, |w| match kind {
        17 => {
            let set = w[w[asker].m_ai.expect("he thinks")].m_locomotorSet.map(|set| w.mine(set)).expect("he has locomotors");
            let weapon = w[asker].getCurrentWeapon().expect("he has a weapon");
            let (got, way) = match Large_findAttackPath(w, set, &reals[0], all[0], &reals[1], weapon).expect("a large battle") {
                LargeAttackWay::NoWay => (0, None),
                LargeAttackWay::Way(way) => (1, Some(way)),
                LargeAttackWay::Stays => (2, None),
            };
            if got == answer { differ(path.as_ref(), way.as_ref()) } else { Some(format!("answers {got}, there {answer}")) }
        }
        18 => {
            let got = Large_groupPlaces(w, &units, &reals[0]);
            let isSame = |((id, a), (it, b)): (&(i32, Coord3D), &(Obj, Coord3D))| *id == w.getID(*it).0 && a.x == b.x && a.y == b.y;
            let wrong = places.iter().zip(&got).filter(|both| !isSame(*both)).count();
            let first = places.iter().zip(&got).position(|both| !isSame(both)).unwrap_or(0);
            let text = |(id, pos): (i32, Coord3D)| format!("{id} {} {}", pos.x, pos.y);
            let here: Vec<String> = got.iter().map(|(it, pos)| text((w.getID(*it).0, *pos))).collect();
            let there: Vec<String> = places.iter().map(|it| text(*it)).collect();
            let at = |all: &[String]| {
                let mut all: Vec<&str> = all.iter().filter_map(|it| it.split_once(' ')).map(|it| it.1).collect();
                all.sort_unstable();
                all.join(", ")
            };
            let samePlaces = at(&here) == at(&there);
            let some = |all: &[String]| all[first..all.len().min(first + 6)].join(", ");
            (wrong > 0 || got.len() != places.len()).then(|| {
                format!(
                    "{wrong} of {} places are others, from {first} on, the same places: {samePlaces}: {}\n    there {}",
                    places.len(),
                    some(&here),
                    some(&there)
                )
            })
        }
        _ => {
            let (victim, attackers) = units.split_last().expect("a victim");
            Large_placeAttackers(w, attackers, *victim);
            None
        }
    });
    let other = why.map(|why| Other::Answer(format!("of {}, {} units, {reals:?}:\n    {why}", who.0, units.len())));
    (kind, other, begin.elapsed(), 0)
}
/// The way there and the one here
fn differ(there: Option<&Path>, here: Option<&Path>) -> Option<String> {
    let (there, here) = match (there, here) {
        (None, None) => return None,
        (Some(there), Some(here)) => (there, here),
        (there, _) => return Some(format!("a way only {}", if there.is_some() { "there" } else { "here" })),
    };
    if there.m_nodes.len() != here.m_nodes.len() {
        let all = |path: &Path| path.m_nodes.iter().take(40).map(|node| format!("{} {}", node.m_pos.x, node.m_pos.y)).collect::<Vec<_>>().join(", ");
        return Some(format!("{} nodes, there {}: {}\n    there {}", here.m_nodes.len(), there.m_nodes.len(), all(here), all(there)));
    }
    for (i, (a, b)) in there.m_nodes.iter().zip(&here.m_nodes).enumerate() {
        let isSame = a.m_pos == b.m_pos && a.m_layer == b.m_layer;
        if !isSame || a.m_canOptimize != b.m_canOptimize || a.m_nextOpti != b.m_nextOpti {
            return Some(format!("node {i} of {}: {b:?},\n    there {a:?}", there.m_nodes.len()));
        }
    }
    (there.m_blockedByAlly != here.m_blockedByAlly).then(|| format!("blocked by an ally: {}", here.m_blockedByAlly))
}
