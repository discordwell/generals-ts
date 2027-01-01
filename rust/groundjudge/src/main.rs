//! Answers what judge/rustground.ts has asked the engine in TypeScript of the same saved games, and says where the two differ: `groundjudge FILE.sav BESIDE ANSWERS ...`, with the folders of the games in ZEROHOUR and GENERALS.

use files::FileSystem;
use ground::TerrainLogic;
use math::basetype::{Coord2D, Coord3D, REAL_TO_INT, Region2D};
use object::*;
use partition::PartitionManager;
use std::collections::BTreeMap;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

/// The words of the other engine, one after the other
struct Words {
    data: Vec<u32>,
    at: usize,
}
impl Words {
    fn int(&mut self) -> i32 {
        self.at += 1;
        if self.at > self.data.len() {
            panic!("{} words", self.data.len())
        }
        self.data[self.at - 1] as i32
    }
    fn real(&mut self) -> Real {
        Real::from_bits(self.int() as u32)
    }
    fn pos(&mut self) -> Coord3D {
        Coord3D { x: self.real(), y: self.real(), z: self.real() }
    }
    fn list(&mut self) -> Vec<i32> {
        (0..self.int()).map(|_| self.int()).collect()
    }
}
/// How often the two agree in something, and the first time that they do not
#[derive(Default)]
struct Tally(BTreeMap<&'static str, (u32, u32, String)>);
impl Tally {
    fn same<T: PartialEq + std::fmt::Debug>(&mut self, what: &'static str, theirs: T, ours: T, of: impl FnOnce() -> String) {
        let (all, good, first) = self.0.entry(what).or_default();
        *all += 1;
        if theirs == ours {
            *good += 1
        } else if first.is_empty() {
            *first = format!("{}: TypeScript {theirs:?}, Rust {ours:?}", of()).chars().take(1800).collect()
        }
    }
}

/// The ground alone, and the whole game if it can be loaded
fn load(file: &str, beside: &str, rules: &Arc<Rules>) -> (World, std::result::Result<World, &'static str>) {
    let read = |file: &str| std::fs::read(file).map_err(|_| "no such file").and_then(|bytes| saves::SavedGame::read(&bytes).map_err(|error| error.0));
    let bytes = read(file).and_then(|game| game.beside(read(beside)?).write().map_err(|error| error.0)).unwrap_or_else(|error| panic!("{file}: {error}"));
    let threads = Arc::new(Threads::new(1));
    let mut empty = logic::begin(Order::Exact, 0, rules.clone(), 16, threads.clone());
    let ground = saves::SavedGame::read(&bytes).and_then(|game| game.ground(rules, true)).unwrap_or_else(|error| panic!("{file}: {}", error.0));
    logic::newMap(&mut empty, ground.expect("a map"));
    ground::loadBridges(&mut empty);
    (empty, saves::load(&bytes, rules.clone(), Order::Exact, 0, threads).map_err(|error| error.0))
}
fn files() -> Arc<FileSystem> {
    let mut files = FileSystem::default();
    let first = b"C:\\Generals\\";
    for (path, disk) in [&b""[..], first].into_iter().zip(page::folders()) {
        files.mount(path, disk)
    }
    files.init(first);
    Arc::new(files)
}
fn rules() -> Arc<Rules> {
    Arc::new(Rules::load(&files()).unwrap_or_else(|error| panic!("{error}")).finish(30))
}

fn places(w: &W, from: &mut Words, tally: &mut Tally) {
    let ground = w.the::<TerrainLogic>();
    for _ in 0..from.int() {
        let (x, y) = (from.real(), from.real());
        let of = || format!("at {x} {y}");
        let (height, normal) = (from.real(), from.pos());
        tally.same("height", height, ground.getGroundHeight(x, y), of);
        tally.same("normal", normal, ground.m_map.getNormal(x, y), of);
        tally.same("cliff", from.int() != 0, ground.m_map.isCliffCell(x, y), of);
        let (isUnder, waterZ) = (from.int() != 0, from.real());
        tally.same("water", isUnder.then_some(waterZ), ground.isUnderwater(x, y), of);
        let (other, highest, isClear) = (from.pos(), from.real(), from.int() != 0);
        let along = PartitionManager_highestTerrainAlongLine(w, &Coord3D { x, y, z: 0.0 }, &other);
        tally.same("highest ground on the way", highest, along.unwrap_or(-1e6), || format!("from {x} {y} to {other:?}"));
        tally.same("line of sight", isClear, ground.m_map.isClearLineOfSight(&Coord3D { x, y, z: height + 10.0 }, &other), || {
            format!("from {x} {y} to {other:?}")
        });
        let inside = from.list();
        tally.same("areas", inside, ground.areasAt(REAL_TO_INT(x), REAL_TO_INT(y)).map(|it| it.index() as i32).collect(), of);
        let pos = Coord3D { x, y, z: from.real() };
        let (near, high) = (from.real(), from.real());
        let heightOf =
            |layer: enums::PathfindLayerEnum| if layer == enums::PathfindLayerEnum::LAYER_GROUND { 0.0 } else { ground.getLayerHeight(w, x, y, layer) };
        tally.same("layer", near, heightOf(ground.getLayerForDestination(w, &pos)), of);
        tally.same("highest layer", high, heightOf(ground.getHighestLayerForDestination(w, &pos, false)), of)
    }
    let (countX, countY) = (from.int(), from.int());
    for (y, x) in (0..countY).flat_map(|y| (0..countX).map(move |x| (y, x))) {
        let cells = &w.the::<PartitionManager>().cells;
        let at = cells.getCellCenterPos((x, y));
        let highest = PartitionManager_highestTerrainAlongLine(w, &at, &at);
        tally.same("highest ground in a cell", Some(from.real()), highest, || format!("{x} {y}"))
    }
    let ways = &ground.m_waypoints.0;
    let ours =
        ways.iter().flat_map(|way| [way.m_id, way.m_links.len() as i32].into_iter().chain(way.m_links.iter().map(|link| ways[*link as usize].m_id))).collect();
    tally.same("waypoints", from.list(), ours, || "all".into());
    bridges(ground, from, tally)
}

fn bridges(ground: &TerrainLogic, from: &mut Words, tally: &mut Tally) {
    let count = from.int() as usize;
    tally.same("bridges", count, ground.m_bridges.len(), || "all".into());
    let none = ground::Bridge::default();
    for i in 0..count {
        let bridge = ground.m_bridges.get(i).unwrap_or(&none);
        let ends = [bridge.from, bridge.to, bridge.fromLeft, bridge.fromRight, bridge.toLeft, bridge.toRight];
        let of = || format!("the {i}th, {}", bridge.m_templateName);
        tally.same("layer of a bridge", from.int(), bridge.m_layer.0, of);
        tally.same("where a bridge lies", [(); 6].map(|()| from.pos()), ends, of);
        tally.same("how wide it is", from.real(), bridge.bridgeWidth, of);
        for _ in 0..from.int() {
            let (x, y) = (from.real(), from.real());
            let (pos, corner) = (Coord3D { x, y, z: 0.0 }, |at: Real| (at / 10.0).floor() * 10.0);
            let lo = Coord2D { x: corner(x), y: corner(y) };
            let cell = Region2D { lo, hi: Coord2D { x: lo.x + 10.0, y: lo.y + 10.0 } };
            tally.same("height of a bridge", from.real(), bridge.getBridgeHeight(&pos), of);
            let is = [bridge.isPointOnBridge(&pos), bridge.isCellOnEnd(&cell), bridge.isCellOnSide(&cell), bridge.isCellEntryPoint(&cell)];
            let bits = is.iter().enumerate().map(|(bit, it)| i32::from(*it) << bit).sum();
            tally.same("who is on a bridge", from.int(), bits, || format!("{x} {y} of the {i}th"))
        }
    }
}

fn searches(w: &mut Now, from: &mut Words, tally: &mut Tally) {
    for _ in 0..from.int() {
        let id = |it: Obj| w.getID(it).0;
        let me = from.int();
        let (pos, range, dc) = (from.pos(), from.real(), enums::DistanceCalculationType(from.int()));
        let around = if me == 0 { Around::Pos(pos) } else { w.findObjectByID(enums::ObjectID(me)).map_or(Around::Pos(pos), Around::Thing) };
        let of = || format!("{around:?} {me} {range} {dc:?}");
        let ours: Vec<i32> = iterateObjectsInRange(w, around, range, dc, |_| true).into_iter().map(|(it, _)| id(it)).collect();
        let theirs = from.list();
        let sorted = |list: &[i32]| {
            let mut list = list.to_vec();
            list.sort_unstable();
            list
        };
        tally.same("who is near", sorted(&theirs), sorted(&ours), of);
        tally.same("and in which order", theirs, ours, of);
        let closest = getClosestObject(w, around, range, dc, |it| id(it) % 3 == 1).map_or(0, |(it, _)| id(it));
        tally.same("the closest", from.int(), closest, of);
        let geom = GeometryInfo {
            m_type: enums::GeometryType(from.int()),
            m_isSmall: from.int() != 0,
            m_height: from.real(),
            m_majorRadius: from.real(),
            m_minorRadius: from.real(),
            m_boundingCircleRadius: from.real(),
            m_boundingSphereRadius: from.real(),
        };
        let angle = from.real();
        let touched = PartitionManager_iteratePotentialCollisions(w, &pos, &geom, angle, dc.0 == 1).into_iter().map(id).collect();
        tally.same("what a shape would touch", from.list(), touched, || format!("{geom:?} at {pos:?} {angle}"));
        let (center, minRadius, maxRadius, startAngle, maxZDelta) = (from.pos(), from.real(), from.real(), Some(from.real()), from.real());
        let (flags, relationshipObject, ignoreObject) = (from.int() as u32, w.find(from.int() as u32), w.find(from.int() as u32));
        let options = FindPositionOptions { flags, minRadius, maxRadius, startAngle, maxZDelta, relationshipObject, ignoreObject, ..Default::default() };
        let (isFound, place) = (from.int() != 0, from.pos());
        let ours = PartitionManager_findPositionAround(w, &center, &options);
        let cell = Pathfinder_getCellType(w, enums::PathfindLayerEnum::LAYER_GROUND, &center);
        // Off the map there is none.
        let theirs = from.int();
        if theirs >= 0 {
            tally.same("what a cell is for the path finder", Some(theirs), cell.map(|cell| cell.0), || format!("{center:?}"))
        }
        tally.same("a free place", isFound.then_some(place), ours, || {
            format!("near {center:?} of {minRadius} to {maxRadius} from {startAngle:?} with {flags:x}")
        })
    }
}

fn contacts(w: &mut World, from: &mut Words, tally: &mut Tally) {
    partition::touched(w);
    w.the_mut::<PartitionManager>().nobodyHasMoved();
    for _ in 0..from.int() {
        w.frame = from.int() as u32;
        for _ in 0..from.int() {
            let (it, pos, angle) = (from.int() as u32, from.pos(), from.real());
            let mut mtx = logic::at(pos.x, pos.y, pos.z);
            mtx.Rotate_Z(angle);
            if let Some(it) = w.find::<Object>(it) {
                w.now(it, |w| setTransformMatrix(w, &mtx))
            }
        }
        let heard = partition::touched(w);
        let (count, mut theirs) = (from.int(), std::collections::BTreeSet::new());
        tally.same("how many touch", count, heard.len() as i32, || "all".into());
        for i in 0..count as usize {
            let (me, other, loc, normal) = (from.int(), from.int(), from.pos(), from.pos());
            let ours = heard.get(i).map(|(me, other, contact)| (w.number(*me) as i32, w.number(*other) as i32, contact.loc, contact.normal));
            tally.same("who touches whom, where", Some((me, other, loc, normal)), ours, || format!("the {i}th"));
            theirs.insert((me, other));
        }
        for (me, other, contact) in &heard {
            let pair = (w.number(*me) as i32, w.number(*other) as i32);
            let of = |it: Obj| {
                let (name, it) = (text::shown(&w.rules::<Rules>().TheThingFactory[w[it].m_template].m_nameString), &w[it]);
                let status: Vec<String> = it.m_status.iter().map(|bit| format!("{bit:?}")).collect();
                format!("{name} at {:?} {:?} {:?} layer {:?} inside {}", it.getPosition(), it.m_geometryInfo, status, it.m_layer, it.m_containedBy.is_some())
            };
            tally.same("also there", theirs.contains(&pair), true, || format!("{pair:?} {contact:?} {} ;;; {}", of(*me), of(*other)))
        }
        let (round, cells, players) = (from.int(), from.int(), from.int() as u8);
        let p = w.the::<PartitionManager>();
        for cell in 0..cells as usize {
            let theirs: Vec<[i32; 2]> = (0..players).map(|_| [from.int(), from.int()]).collect();
            let ours = (0..players).map(|player| p.sight.levels(player, cell).map(i32::from)).collect();
            tally.same("who looks at a cell", theirs, ours, || format!("{:?} in round {round}", p.cells.xy(cell as u32)))
        }
        for player in 0..players {
            let (most, pos, value) = ([from.real(), from.real()], [from.real(), from.real()], from.int());
            let nearest = [from.real(), from.real()];
            let (ours, near) = w.now_nobody(|w| {
                let from = Coord3D { x: pos[0], y: pos[1], z: 0.0 };
                (PartitionManager_getMostValuableLocation(w, player), PartitionManager_getNearestGroupWithValue(w, player, &from, value))
            });
            let xy = |it: Option<Coord3D>| it.map_or([-1.0, -1.0], |it| [it.x, it.y]);
            let of = || format!("for {player} from {pos:?} with {value} in round {round}");
            tally.same("where his enemies have most", most, xy(ours), of);
            tally.same("the nearest that is worth something", nearest, xy(near), of)
        }
        for _ in 0..from.int() {
            let (it, whose, lastLook) = (from.int(), from.int(), from.int());
            let theirs = (0..players).map(|_| from.int()).collect::<Vec<_>>();
            let Some(object) = w.find::<Object>(it as u32) else { continue };
            let ours = w.ask(|w| (0..players).map(|player| Object_getShroudedStatus(w, object, player).0).collect());
            let more = w[object].m_more;
            let looks = more.map_or(0, |more| w[more].m_partitionLastLook.m_forWhom.mask() as i32);
            let ours_ = w.ask(|w| (Object::getPlayerIndex(w, object).map_or(-1, i32::from), looks));
            tally.same("whose it is and for whom it looks", (whose, lastLook), ours_, || format!("{it} in round {round}"));
            tally.same("who sees a thing", theirs, ours, || {
                let name = text::shown(&w.rules::<Rules>().TheThingFactory[w[object].m_template].m_nameString);
                format!("{it}, {name}, of {whose}, in round {round}")
            })
        }
    }
}

/// Of each map in the archives: its bridges, those with a thing of their own by its name, and everything else on it that has one of these modules
fn listOfMaps(rules: &Rules, modules: &[String]) {
    let files = files();
    for path in files.getFileListInDirectory(b"Maps\\", b"*.map", true) {
        let Some(bytes) = files.readFile(&path).and_then(files::decompressData) else { continue };
        let ground = match TerrainLogic::loadMap(&bytes, rules.TheNameKeyGenerator.clone(), (0.0, 0.0), true) {
            Ok(ground) => ground,
            Err(_) => continue,
        };
        let drawn = ground.bridgesBetweenPoints(rules).len();
        let mut found: BTreeMap<String, usize> = BTreeMap::new();
        for object in &ground.objects {
            let at = rules.thingNamed(&object.m_objectName);
            if at.is_none() {
                continue;
            }
            let thing = rules.thing(at);
            let has = |module: &String| thing.m_behaviorModuleInfo.iter().any(|info| info.first.as_bytes() == module.as_bytes());
            if thing.m_isBridge || modules.iter().any(has) {
                *found.entry(object.m_objectName.to_string()).or_default() += 1
            }
        }
        println!("{path}: {drawn} bridges between two points, {found:?}")
    }
}

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    if let [word, modules @ ..] = &words[..]
        && word == "maps"
    {
        return listOfMaps(&rules(), modules);
    }
    let (rules, mut isSame) = (rules(), true);
    for [file, beside, answers] in words.as_chunks::<3>().0 {
        let data = std::fs::read(answers).unwrap_or_else(|error| panic!("{answers}: {error}"));
        let mut from = Words { data: data.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect(), at: 0 };
        let ((mut ground, mut game), mut tally) = (load(file, beside, &rules), Tally::default());
        println!("{}", file.rsplit('/').next().unwrap_or(file));
        // Walls are things: the ground alone has none.
        let ofPlaces = game.as_mut().ok().unwrap_or(&mut ground);
        ofPlaces.now_nobody(|w| places(w, &mut from, &mut tally));
        match game {
            Ok(mut w) => {
                w.now_nobody(|w| searches(w, &mut from, &mut tally));
                contacts(&mut w, &mut from, &mut tally)
            }
            Err(error) => {
                println!("  who is near was not asked, since the game cannot be loaded: {error}");
                isSame = false
            }
        }
        for (what, (all, good, first)) in &tally.0 {
            isSame &= good == all;
            println!("  {what}: {good} of {all} the same{}", if first.is_empty() { String::new() } else { format!(", first {first}") })
        }
    }
    if !isSame {
        std::process::exit(1)
    }
}
