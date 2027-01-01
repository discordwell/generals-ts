//! Answers what judge/rustpaths.ts has written down of the path finder in TypeScript, with the one in Rust, from the same state, and compares.
//!
//!     judge-paths FILE... FOLDER          the files, and the folder of the game with its rules
//!     judge-paths FILE... FOLDER show=5   the first so many that differ, whole
#![allow(clippy::disallowed_types, clippy::disallowed_methods)] // A tool: no order of its maps counts.

use enums::*;
use files::{FileSystem, Folder};
use ground::{TerrainLogic, WorldHeightMap};
use math::basetype::{Coord3D, ICoord2D, IRegion2D};
use object::*;
use paths::*;
use std::cell::RefCell;
use std::collections::BTreeMap;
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

thread_local! {
    /// Which places the ground says to be on a bridge or on a wall: the crate of the ground is not asked here.
    static LAYERS: RefCell<Vec<(Coord3D, PathfindLayerEnum)>> = const { RefCell::new(Vec::new()) };
    static COMPUTERS: RefCell<Vec<bool>> = const { RefCell::new(Vec::new()) };
}

const QUESTIONS: [&str; 17] = [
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
    let folder = files.pop().expect("the folder of the game");
    let mut all = FileSystem::default();
    all.mount(b"", Folder::new(&folder));
    all.init(b"");
    let rules = Arc::new(Rules::load(&Arc::new(all)).unwrap_or_else(|error| panic!("{error}")));
    let mut isGood = true;
    for file in files {
        let bytes = std::fs::read(&file).unwrap_or_else(|error| panic!("{file}: {error}"));
        let words: Vec<u32> = bytes.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect();
        isGood &= compare(&file, &words, rules.clone(), show)
    }
    std::process::exit(!isGood as i32)
}

fn compare(file: &str, words: &[u32], rules: Arc<Rules>, show: u32) -> bool {
    let mut from = Words(words, 0);
    let mut w = logic::begin(Order::Exact, 1, rules, 1, Arc::new(threads::Threads::new(1)));
    slots::TerrainLogic_getLayerForDestination
        .fill(|_, pos| LAYERS.with_borrow(|layers| layers.iter().find(|(at, _)| at == pos).map_or(PathfindLayerEnum::LAYER_GROUND, |(_, layer)| *layer)));
    slots::TheThingFactory_newObject
        .fill(|w, template, _| panic!("{} makes something by itself", text(&w.rules::<Rules>().TheThingFactory[template].m_nameString)));
    slots::Player_isComputer.fill(|_, player| COMPUTERS.with_borrow(|all| all.get(player as usize).copied().unwrap_or(false)));
    let mut teams = Vec::new();
    let mut counts = vec![Count::default(); QUESTIONS.len()];
    let (mut shown, mut size) = (0, [0; 3]);
    loop {
        match from.int() {
            0 => break,
            1 => size = map(&mut w, &mut from),
            9 => heights(&mut w, size, &mut from),
            2 => cells(&mut w, &mut from),
            3 => zones(&mut w, &mut from),
            4 => thing(&mut w, &mut from, &mut teams),
            5 => {
                let all = from.list();
                let count = all.len().isqrt();
                for (this, row) in all.chunks(count.max(1)).enumerate() {
                    for (that, r) in row.iter().enumerate() {
                        w.the_mut::<PlayerList>().setPlayerRelationship(this as u8, that as u8, Relationship(*r as i32))
                    }
                }
            }
            6 => {
                if let Some(it) = w.find::<Object>(from.int() as u32) {
                    w.with(|logic: &mut logic::GameLogic, _| logic.objects.retain(|object| *object != it));
                    w.end(it)
                }
            }
            7 => {
                let at = from.1;
                let (kind, difference, time, cells) = ask(&mut w, &mut from);
                let count = &mut counts[kind];
                count.asked += 1;
                count.cells += cells as u64;
                count.time += time;
                count.longest = count.longest.max(time);
                match difference {
                    None => {}
                    Some(Other::Work) => count.otherWork += 1,
                    Some(Other::Answer(text)) => {
                        count.other += 1;
                        if shown < show {
                            println!("{file}, word {at}: {} {text}", QUESTIONS[kind])
                        }
                        shown += 1
                    }
                }
            }
            8 => w.the_mut::<Pathfinder>().m_logicalExtent = IRegion2D { lo: from.cell(), hi: from.cell() },
            kind => panic!("{file}: {kind} at word {}", from.1),
        }
    }
    println!("{file}:");
    let mut by = BTreeMap::new();
    for (name, count) in QUESTIONS.iter().zip(&counts).filter(|(_, count)| count.asked > 0) {
        by.insert(name, count);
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

fn heights(w: &mut World, [width, height, border]: [i32; 3], from: &mut Words) {
    let data: Vec<u8> = from.list().into_iter().map(|it| it as u8).collect();
    w.put(TerrainLogic::new(WorldHeightMap::of(width, height, border, data)))
}
/// Returns how wide and high its heights are, and how wide their border is.
fn map(w: &mut World, from: &mut Words) -> [i32; 3] {
    math::basetype::RTS::setGenerals(from.is());
    let extent = IRegion2D { lo: ICoord2D::default(), hi: from.cell() };
    let size = [from.int(), from.int(), from.int()];
    heights(w, size, from);
    let pf = w.the_mut::<Pathfinder>();
    *pf = Pathfinder::default();
    pf.m_cells = Cells::new(true, extent);
    pf.m_zoneManager.allocateBlocks(&extent);
    for at in 0..LAYERS_COUNT {
        let layer = &mut pf.m_layers[at];
        (layer.m_isBridge, layer.m_destroyed, layer.m_layer) = (from.is(), from.is(), PathfindLayerEnum(from.int()));
        (layer.m_xOrigin, layer.m_yOrigin, layer.m_width, layer.m_height) = (from.int(), from.int(), from.int(), from.int());
        (layer.m_startCell, layer.m_endCell) = (from.cell(), from.cell());
        layer.m_first = pf.m_cells.add((layer.m_width * layer.m_height) as usize, layer.m_layer.0 as u8)
    }
    pf.m_wallPieces = from.list().into_iter().map(|id| ObjectID(id as i32)).collect();
    pf.m_isMapReady = true;
    size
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
    let (container, goalCell) = (from.id(), from.cell());
    let (pos, angle, radius) = (from.coord(), from.real(), from.real());
    let (locomotor, weapon) = (from.text(), from.text());
    while (teams.len() as i32) <= team {
        let m_player = teams.len() as u8;
        teams.push(w.add_free(Team { m_id: m_player as u32, m_player, ..Default::default() }))
    }
    if team >= 0 {
        COMPUTERS.with_borrow_mut(|all| {
            all.resize(teams.len().max(all.len()), false);
            all[team as usize] = isComputers
        })
    }
    let team = (team >= 0).then(|| teams[team as usize]);
    let rules = w.rules::<Rules>();
    let key = |name: &[u8]| rules.TheNameKeyGenerator.findKey(name);
    let (template, locomotor, weapon) = (
        key(&name).map(|key| rules.TheThingFactory.find(key)).unwrap_or_else(|| panic!("no template {}", text(&name))),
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
        it.m_disabledMask.set(DisabledType::DISABLED_DEFAULT, isDisabled);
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
        let Some(set) = w[ai].m_locomotorSet else { return };
        w[ai].m_curLocomotor = locomotor.filter(|it| it.is_some()).map(|m_template| {
            w[set].m_locomotors = vec![Locomotor { m_template, ..Default::default() }];
            0
        })
    })
}
fn text(name: &[u8]) -> String {
    String::from_utf8_lossy(name).into_owned()
}

enum Other {
    Work,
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
        3 | 14 => {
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
        _ => panic!("nobody asks {kind}"),
    }
    // What came of it there
    let givesPath = matches!(kind, 1..=7 | 16);
    let path = if givesPath { from.path() } else { None };
    let answer = if givesPath { 0 } else { from.int() };
    let changed = matches!(kind, 2 | 8..=12).then(|| from.coord());
    let cells = from.int();
    from.list();
    LAYERS.with_borrow_mut(|layers| {
        layers.clear();
        layers.extend((0..from.int()).map(|_| (from.coord(), PathfindLayerEnum(from.int()))))
    });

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
            3 => gotPath = weapon.and_then(|weapon| Pathfinder_findAttackPath(w, need(), &reals[0], others[0], &reals[1], weapon)),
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
                got = Pathfinder_isLinePassable(w, me, ints[0] as u32, PathfindLayerEnum(ints[1]), &reals[0], &reals[1], ints[2] != 0, ints[3] != 0) as i32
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
    let other = if !why.is_empty() {
        let name = object.map_or(String::new(), |it| {
            let rules = w.rules::<Rules>();
            text(&rules.TheThingFactory[w[it].m_template].m_nameString)
        });
        Some(Other::Answer(format!(
            "of {} {name} in frame {frame}, {reals:?} {ints:?}, {gotCells} cells and there {cells}:\n    {}",
            who.0,
            why.join("\n    ")
        )))
    } else if isOtherWork {
        Some(Other::Work)
    } else {
        None
    };
    (kind, other, time, gotCells)
}
/// The way there and the one here
fn differ(there: Option<&Path>, here: Option<&Path>) -> Option<String> {
    let (there, here) = match (there, here) {
        (None, None) => return None,
        (Some(there), Some(here)) => (there, here),
        (there, _) => return Some(format!("a way only {}", if there.is_some() { "there" } else { "here" })),
    };
    if there.m_nodes.len() != here.m_nodes.len() {
        return Some(format!("{} nodes, there {}", here.m_nodes.len(), there.m_nodes.len()));
    }
    for (i, (a, b)) in there.m_nodes.iter().zip(&here.m_nodes).enumerate() {
        let isOnGround = a.m_layer == PathfindLayerEnum::LAYER_GROUND;
        let isSame = a.m_pos.x == b.m_pos.x && a.m_pos.y == b.m_pos.y && (a.m_pos.z == b.m_pos.z || !isOnGround) && a.m_layer == b.m_layer;
        if !isSame || a.m_canOptimize != b.m_canOptimize || a.m_nextOpti != b.m_nextOpti {
            return Some(format!("node {i} of {}: {b:?},\n    there {a:?}", there.m_nodes.len()));
        }
    }
    (there.m_blockedByAlly != here.m_blockedByAlly).then(|| format!("blocked by an ally: {}", here.m_blockedByAlly))
}
