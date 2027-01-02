//! Does everybody find his way, on every map? One player sends a tank, a light vehicle and a soldier from his base to each other start, each supply source and each tech building, as groups, with one click each: who is not there in the end,
//! where does he stand, since when, and what does his AI do? The games lie in the folders that ZEROHOUR and GENERALS say; without GENERALS it is the first game.
//!
//!     travel [NAME=VALUE...]
//!         maps=A,B          these, by their folders. Without it all for several players
//!         ours=maps         also those of this folder: the maps of this repository. Then only they are played, unless `maps` says others
//!         from=1            the start from which they go
//!         seconds=600       so long at most
//!         steps=60          so many in a second
//!         order=exact       as Original
//!         part=1/4          only so many of the maps
//!         threads=1
//!         log=12            each second of this traveller
//!         places=yes        nobody goes: a line of JSON for each start instead, with how far what lies around it is by the engine's own ways, how wide these are, and where one may build. tools/maps/places.ts makes a table of it
//!         bridges=yes       nobody travels: behind each bridge somebody stands, from either side, and six tanks on the other one are to attack him. Who has not set out when he is still there?
//!
//! judge/travel.ts asks both engines the same.

use enums::*;
use files::FileSystem;
use ground::TerrainLogic;
use math::basetype::{Coord3D, RTS, Real};
use object::*;
use orders::{Argument, Message};
use std::sync::Arc;
use text::AsciiString;
use threads::Threads;
use world::{Now, Order, World};

mod places;

/// Who has not moved for so many seconds stands.
const STANDS: u32 = 25;
const MOST: usize = 100;

struct Goal {
    name: String,
    pos: Coord3D,
    near: Real,
}
struct Traveller {
    it: u32,
    goal: usize,
    at: Coord3D,
    since: u32,
    there: Option<u32>,
}

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    if let Err(error) = all(&words) {
        eprintln!("{error}");
        std::process::exit(1)
    }
}
fn all(words: &[String]) -> std::result::Result<(), String> {
    let word = |name: &str| words.iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='));
    let number = |name: &str, other: u32| word(name).map_or(Ok(other), |text| text.parse::<u32>().map_err(|_| format!("{text} is no number")));
    let folders = page::folders();
    RTS::setGenerals(folders[1].list("").is_empty());
    let mut files = FileSystem::default();
    let first = b"C:\\Generals\\";
    for (path, disk) in [&b""[..], first].into_iter().zip(folders) {
        files.mount(path, disk)
    }
    files.init(first);
    let ours = word("ours");
    if let Some(ours) = ours {
        files.mount(b"Maps\\", files::Folder::new(ours))
    }
    let files = Arc::new(files);
    let wanted: Vec<String> = word("maps").map_or_else(Vec::new, |maps| maps.split(',').map(str::to_lowercase).collect());
    let isOurs = |name: &str| ours.is_some_and(|folder| std::path::Path::new(folder).join(name).is_dir());
    let mut maps: Vec<String> = Vec::new();
    for path in files.getFileListInDirectory(b"Maps\\", b"*.map", true) {
        let path = text::shown(&path);
        let parts: Vec<&str> = path.split('\\').collect();
        let &[.., folder, _] = &parts[..] else { continue };
        let isWanted = if wanted.is_empty() { ours.is_none() || isOurs(folder) } else { wanted.contains(&folder.to_lowercase()) };
        if isWanted && !maps.iter().any(|it| it.eq_ignore_ascii_case(folder)) {
            maps.push(folder.into())
        }
    }
    let (part, parts) =
        word("part").and_then(|part| part.split_once('/')).map_or(Some((1, 1)), |(a, b)| Some((a.parse().ok()?, b.parse().ok()?))).ok_or("part=1/4")?;
    let bridges = word("bridges").is_some();
    let order = if word("order") == Some("exact") { Order::Exact } else { Order::Fast(1) };
    let steps = number("steps", if order == Order::Exact { 30 } else { 60 })?;
    let (from, seconds, threads, log) = (number("from", 1)?, number("seconds", 600)?, number("threads", 1)?, word("log").map(str::parse::<usize>));
    for name in maps.iter().skip(part - 1).step_by(parts) {
        let rules = Rules::load(&files).map_err(|error| error.to_string())?;
        let head = if RTS::GENERALS() { "" } else { "US=1;SR=0;SC=10000;O=N;" };
        let settings = format!(
            "{head}M=07maps/{name};MC=0;MS=0;SD=7;C=100;S=HA,1,0,TT,0,2,{},-1,1:{}:X:X:X:X:X:X:;",
            from - 1,
            if bridges { "HB,2,0,TT,1,2,-1,-1,1" } else { "X" }
        );
        let mut game = start::GameInfo::parse(&settings, &rules).ok_or("these settings are not understood")?;
        match start::startNewGame(rules, &files, &mut game, order, steps, Arc::new(Threads::new(threads as usize))) {
            Ok((mut world, _)) if word("places").is_some() => places::say(&mut world),
            Ok((mut world, _)) if bridges => overBridges(&mut world, name),
            Ok((mut world, _)) => travel(&mut world, name, from, seconds, log.clone().and_then(|it| it.ok())),
            Err(error) => println!("{name}: {error}"),
        }
    }
    println!("asked for and not there yet: {}", world::missing().join(", "));
    Ok(())
}

/// A tank, a light vehicle and a soldier that the sides of the game can build, each the one in the middle by price
fn three(rules: &Rules) -> [ThingTemplateRef; 3] {
    let is = |it: &ThingTemplate, kind: KindOfType| it.isKindOf(kind);
    let sides: [&[u8]; 3] = [b"America", b"China", b"GLA"];
    let fights = |it: &ThingTemplate| {
        // Who needs no building before him is there for a film.
        !it.m_prereqInfo.is_empty()
            && it.isBuildableItem()
            && it.m_buildable == BuildableStatus::BSTATUS_YES
            && sides.contains(&&it.m_defaultOwningSide[..])
            && is(it, KindOfType::KINDOF_CAN_ATTACK)
            && is(it, KindOfType::KINDOF_SELECTABLE)
    };
    let isOther = |it: &ThingTemplate| {
        [KindOfType::KINDOF_AIRCRAFT, KindOfType::KINDOF_DOZER, KindOfType::KINDOF_HARVESTER, KindOfType::KINDOF_DRONE, KindOfType::KINDOF_MOB_NEXUS]
            .iter()
            .any(|kind| is(it, *kind))
    };
    let middle = |may: &dyn Fn(&ThingTemplate) -> bool| {
        let mut some: Vec<_> =
            rules.TheThingFactory.iter().filter(|(_, it)| fights(it) && !isOther(it) && may(it)).map(|(at, it)| (it.m_buildCost, at)).collect();
        some.sort_by_key(|(cost, at)| (*cost, at.index()));
        some[some.len() / 2].1
    };
    let isVehicle = |it: &ThingTemplate| is(it, KindOfType::KINDOF_VEHICLE) && !is(it, KindOfType::KINDOF_TRANSPORT);
    [
        middle(&|it| isVehicle(it) && it.m_crusherLevel > 1),
        middle(&|it| isVehicle(it) && it.m_crusherLevel == 0),
        middle(&|it| is(it, KindOfType::KINDOF_INFANTRY)),
    ]
}

fn goals(w: &World, from: u32) -> Vec<Goal> {
    let own = format!("Player_{from}_Start");
    let isStart = |name: &AsciiString| name.starts_with(b"Player_") && name.ends_with(b"_Start") && text::shown(name) != own;
    let ways = &w.the::<TerrainLogic>().m_waypoints.0;
    let mut all: Vec<Goal> =
        ways.iter().filter(|way| isStart(&way.m_name)).map(|way| Goal { name: text::shown(&way.m_name), pos: way.m_location, near: 150.0 }).collect();
    for it in w.the::<GameLogic>().objects.iter() {
        let template = rules_of(w).thing(w[*it].m_template);
        if template.isKindOf(KindOfType::KINDOF_TECH_BUILDING) || template.isKindOf(KindOfType::KINDOF_SUPPLY_SOURCE) {
            let (name, near) = (format!("{} {}", text::shown(&template.m_nameString), w.number(*it)), 200.0 + w[*it].m_geometryInfo.m_boundingCircleRadius);
            all.push(Goal { name, pos: *w[*it].getPosition(), near })
        }
    }
    all.sort_by(|a, b| a.name.cmp(&b.name));
    // On the largest maps there are five hundred, and no base has room for so many.
    let every = all.len().div_ceil(MOST);
    all.into_iter().step_by(every.max(1)).collect()
}
fn rules_of(w: &World) -> &Rules {
    w.rules::<Rules>()
}
fn far(a: &Coord3D, b: &Coord3D) -> Real {
    let (x, y) = (a.x - b.x, a.y - b.y);
    math::trig::Sqrt(x * x + y * y)
}

fn travel(w: &mut World, map: &str, from: u32, seconds: u32, log: Option<usize>) {
    let second = w.steps();
    // The one who sits in the first slot
    let player = (0..w.the::<PlayerList>().getPlayerCount() as u8).find(|at| {
        w[w.the::<PlayerList>().getNthPlayer(*at)].m_playerType == PlayerType::PLAYER_HUMAN && w[w.the::<PlayerList>().getNthPlayer(*at)].m_isPlayableSide
    });
    let Some(player) = player else { return println!("{map}: nobody plays") };
    let start = format!("Player_{from}_Start");
    let Some(home) = w.the::<TerrainLogic>().m_waypoints.getWaypointByName(start.as_bytes()).map(|at| w.the::<TerrainLogic>().m_waypoints.0[at].m_location)
    else {
        return;
    };
    (0..5).for_each(|_| logic::update(w));
    let (goals, kinds) = (goals(w, from), three(rules_of(w)));
    let team = w[w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam;
    let mut all: Vec<Traveller> = Vec::new();
    for (goal, _) in goals.iter().enumerate() {
        for kind in kinds {
            if let Some(it) = w.now_nobody(|w| place(w, kind, team, &home)) {
                all.push(Traveller { it: w.number(it), goal, at: *w[it].getPosition(), since: 0, there: None })
            }
        }
    }
    (0..second).for_each(|_| logic::update(w));
    for (goal, to) in goals.iter().enumerate() {
        let ids = all.iter().filter(|it| it.goal == goal).map(|it| Argument([it.it, 0, 0, 0]));
        let select = std::iter::once(Argument([1, 0, 0, 0])).chain(ids).collect();
        orders::dispatch(w, &Message { kind: GameMessage_Type::MSG_CREATE_SELECTED_GROUP, player, arguments: select });
        let place = Argument([to.pos.x.to_bits(), to.pos.y.to_bits(), to.pos.z.to_bits(), 0]);
        orders::dispatch(w, &Message { kind: GameMessage_Type::MSG_DO_MOVETO, player, arguments: vec![place] })
    }
    let begins = std::time::Instant::now();
    let mut frames = 0u32;
    for now in 1..=seconds {
        (0..second).for_each(|_| logic::update(w));
        frames += second;
        let mut isGoing = false;
        for (number, one) in all.iter_mut().enumerate() {
            let Some(it) = w.find::<Object>(one.it) else { continue };
            let pos = *w[it].getPosition();
            if log == Some(number) {
                println!("  {now} s: {}", doing(w, one.it))
            }
            if far(&pos, &one.at) > 8.0 {
                (one.at, one.since) = (pos, now)
            }
            if one.there.is_none() && far(&pos, &goals[one.goal].pos) < goals[one.goal].near {
                one.there = Some(now)
            }
            isGoing |= now - one.since < STANDS
        }
        if !isGoing {
            break;
        }
    }
    let time = begins.elapsed().as_secs_f64() * 1000.0 / frames.max(1) as f64;
    let isThere = |one: &Traveller| w.find::<Object>(one.it).is_some() && far(&one.at, &goals[one.goal].pos) < goals[one.goal].near;
    let isOnHisWay = |one: &Traveller| seconds - one.since < STANDS;
    let there = all.iter().filter(|one| isThere(one)).count();
    let stand = all.iter().filter(|one| !isThere(one) && !isOnHisWay(one)).count();
    println!("{map}: {there} of {} there, {stand} stand, {time:.2} ms a step", all.len());
    for (number, one) in all.iter().enumerate().filter(|(_, one)| !isThere(one) && !isOnHisWay(one)) {
        let goal = &goals[one.goal];
        let what = w.find::<Object>(one.it).map_or("dead".into(), |it| {
            let name = text::shown(&rules_of(w).thing(w[it].m_template).m_nameString).to_string();
            format!("{name}, {:.0} away since {} s: {}", far(&one.at, &goal.pos), one.since, doing(w, one.it))
        });
        println!("  {number} to {} at {:.0},{:.0}: {what}", goal.name, goal.pos.x, goal.pos.y)
    }
}
fn overBridges(w: &mut World, map: &str) {
    (0..5).for_each(|_| logic::update(w));
    let list = w.the::<PlayerList>();
    let people: Vec<u8> = (0..list.getPlayerCount() as u8)
        .filter(|at| {
            let player = &w[list.getNthPlayer(*at)];
            player.m_playerType == PlayerType::PLAYER_HUMAN && player.m_isPlayableSide
        })
        .collect();
    let &[player, other] = &people[..] else { return println!("{map}: there are no two players") };
    let team = |w: &World, player: u8| w[w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam;
    let tank = three(rules_of(w))[0];
    let dozers = |it: &ThingTemplate| it.isKindOf(KindOfType::KINDOF_DOZER) && it.isKindOf(KindOfType::KINDOF_VEHICLE);
    let Some(dozer) = rules_of(w).TheThingFactory.iter().find(|(_, it)| dozers(it)).map(|(at, _)| at) else { return };
    let ends: Vec<[Coord3D; 2]> = w.the::<TerrainLogic>().m_bridges.iter().map(|it| [it.from, it.to]).collect();
    let (mut tries, mut dead, mut stand) = (0, 0, Vec::new());
    for (number, [from, to]) in ends.iter().enumerate().flat_map(|(i, [a, b])| [(i, [*a, *b]), (i, [*b, *a])]) {
        let long = far(&from, &to);
        let along = |from: &Coord3D, by: Real| Coord3D { x: from.x + (to.x - from.x) / long * by, y: from.y + (to.y - from.y) / long * by, z: from.z };
        let (mine, his) = (team(w, player), team(w, other));
        let Some(victim) = w.now_nobody(|w| place(w, dozer, his, &along(&to, 60.0))).map(|it| w.number(it)) else { continue };
        let mut tanks: Vec<(u32, Coord3D)> = Vec::new();
        for _ in 0..6 {
            if let Some(it) = w.now_nobody(|w| place(w, tank, mine, &along(&from, -250.0))) {
                tanks.push((w.number(it), *w[it].getPosition()))
            }
        }
        if tanks.is_empty() {
            continue;
        }
        logic::update(w);
        let select = std::iter::once(Argument([1, 0, 0, 0])).chain(tanks.iter().map(|(it, _)| Argument([*it, 0, 0, 0]))).collect();
        orders::dispatch(w, &Message { kind: GameMessage_Type::MSG_CREATE_SELECTED_GROUP, player, arguments: select });
        orders::dispatch(w, &Message { kind: GameMessage_Type::MSG_DO_ATTACK_OBJECT, player, arguments: vec![Argument([victim, 0, 0, 0])] });
        tries += 1;
        let isGone = |w: &World| w.find::<Object>(victim).is_none_or(|it| w[it].isEffectivelyDead());
        for _ in 0..30 * w.steps() {
            if isGone(w) {
                break;
            }
            logic::update(w)
        }
        let still = tanks.iter().filter(|(it, at)| w.find::<Object>(*it).is_some_and(|it| far(w[it].getPosition(), at) < 20.0)).count();
        if isGone(w) {
            dead += 1
        } else {
            stand.push(format!("bridge {number} from {:.0},{:.0}: {still} of {} stand", from.x, from.y, tanks.len()))
        }
        for it in tanks.iter().map(|(it, _)| *it).chain([victim]) {
            if let Some(it) = w.find::<Object>(it) {
                w.now_nobody(|w| TheGameLogic_destroyObject(w, it))
            }
        }
        logic::update(w)
    }
    println!("{map}: {} bridges, {tries} attacks over them, {dead} times he is gone within half a minute. {}", ends.len(), stand.join("; "))
}
/// Somewhere near the base where he can set out from
fn place(w: &mut Now, kind: ThingTemplateRef, team: Option<world::Idx<Team>>, home: &Coord3D) -> Option<Obj> {
    let it = logic::newObject(w, kind, team);
    setPosition(&mut w.be(it), home);
    let options = FindPositionOptions { maxRadius: 1500.0, ignoreObject: Some(it), sourceToPathToDest: Some(it), startAngle: Some(0.0), ..Default::default() };
    let Some(pos) = PartitionManager_findPositionAround(w, home, &options) else {
        TheGameLogic_destroyObject(w, it);
        return None;
    };
    setPosition(&mut w.be(it), &pos);
    Some(it)
}
/// Where he stands and what his AI does
fn doing(w: &World, number: u32) -> String {
    let Some(it) = w.find::<Object>(number) else { return "gone".into() };
    let at = w[it].getPosition();
    let mut line = format!("at {:.0}, {:.0}, {:.0}", at.x, at.y, at.z);
    if let Some(ai) = w[it].m_ai.map(|ai| &w[ai]) {
        let (machine, goal) = (&ai.m_stateMachine, ai.m_stateMachine.m_goalPosition);
        line += &format!(", state {}, goal {:.0}, {:.0}, source {:?}", machine.m_currentState, goal.x, goal.y, ai.m_lastCommandSource);
        for (is, what) in [
            (ai.m_hasPath, "has a way"),
            (ai.m_waitingForPath, "waits for one"),
            (ai.m_isBlocked, "blocked"),
            (ai.m_isBlockedAndStuck, "stuck"),
            (ai.m_movementComplete, "has arrived"),
        ] {
            if is {
                line += ", ";
                line += what
            }
        }
    }
    line
}
