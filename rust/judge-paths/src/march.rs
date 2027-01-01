//! A scene of tools/many.ts goes on in this engine: many units get an order, as in judge/many.ts, which says what the numbers are.
//!
//!     judge-paths FILE FOLDER large=1 march=900 threads=1,8 steps=30,60 runs=5
//!
//! It is the same work in each run, so with `runs` the table at the end has for each stage of each step the fastest time of them all: what else the machine does falls out.

use crate::Words;
use enums::*;
use math::basetype::Coord3D;
use object::*;
use std::collections::BTreeMap;
use std::time::{Duration, Instant};
use world::World;

pub struct Scene {
    near: Real,
    orders: Vec<Order>,
    units: Vec<Unit>,
}
struct Order {
    isAttack: bool,
    to: Coord3D,
    who: Vec<u32>,
}
#[derive(Clone)]
struct Unit {
    id: u32,
    goal: (Real, Real),
    from: (Real, Real),
    started: Option<u32>,
    went: Option<u32>,
    arrived: Option<u32>,
}
impl Scene {
    pub fn read(from: &mut Words) -> Scene {
        let near = from.real();
        let orders = (0..from.int()).map(|_| {
            from.int();
            Order { isAttack: from.is(), to: from.coord(), who: from.list() }
        });
        let orders = orders.collect();
        let unit =
            |from: &mut Words| Unit { id: from.int() as u32, goal: (from.real(), from.real()), from: (0.0, 0.0), started: None, went: None, arrived: None };
        Scene { near, orders, units: (0..from.int()).map(|_| unit(from)).collect() }
    }
}
fn away(a: (Real, Real), b: (Real, Real)) -> Real {
    ((a.0 - b.0) * (a.0 - b.0) + (a.1 - b.1) * (a.1 - b.1)).sqrt()
}

/// How many are alive, have a way, wait for one, have gone, have arrived and stand elsewhere
fn look(w: &World, units: &mut [Unit], near: Real, frame: u32) -> [usize; 6] {
    let mut now = [0; 6];
    for unit in units {
        if let Some(it) = w.find::<Object>(unit.id).filter(|it| !w[*it].isEffectivelyDead())
            && let Some(ai) = w[it].m_ai
        {
            let (pos, ai) = (w[it].getPosition(), &w[ai]);
            let at = (pos.x, pos.y);
            now[0] += 1;
            now[2] += ai.m_waitingForPath as usize;
            if !ai.m_waitingForPath && ai.m_hasPath {
                unit.started.get_or_insert(frame);
            }
            if away(at, unit.from) > 15.0 {
                unit.went.get_or_insert(frame);
            }
            if ai.isInState(AIStateType::AI_IDLE) && frame > 1 {
                let isThere = away(at, unit.goal) < near;
                now[4] += isThere as usize;
                now[5] += (!isThere && unit.went.is_some()) as usize;
                if isThere {
                    unit.arrived.get_or_insert(frame);
                }
            }
        }
        now[1] += unit.started.is_some() as usize;
        now[3] += unit.went.is_some() as usize
    }
    now
}

/// Of each step how long each stage took, and how much of it on one thread
pub type Steps = Vec<BTreeMap<&'static str, (Duration, Duration)>>;

pub fn takeFaster(best: &mut Steps, times: Steps) {
    if best.is_empty() {
        return *best = times;
    }
    for (best, step) in best.iter_mut().zip(times) {
        for (name, (time, alone)) in step {
            let best = best.entry(name).or_insert((time, alone));
            *best = (best.0.min(time), best.1.min(alone))
        }
    }
}
/// For docs/rust.md: a row for each stage, a column for each number of threads
pub fn table(threads: &[u32], all: &[Steps]) {
    let micros = |time: Duration, steps: &Steps| time.as_secs_f64() * 1e6 / steps.len() as f64;
    let sums: Vec<BTreeMap<&str, (f64, f64)>> = all
        .iter()
        .map(|steps| {
            let mut sums = BTreeMap::new();
            for (name, (time, alone)) in steps.iter().flatten() {
                for name in [*name, "all"] {
                    let sum: &mut (f64, f64) = sums.entry(name).or_default();
                    *sum = (sum.0 + micros(*time, steps), sum.1 + micros(*alone, steps))
                }
            }
            sums
        })
        .collect();
    let mut names: Vec<(&str, f64)> = sums[0].iter().map(|(name, (time, _))| (*name, *time)).collect();
    names.sort_by(|a, b| b.1.total_cmp(&a.1));
    println!("| microseconds of a step, and of them on one thread |{} |", threads.iter().map(|n| format!(" {n} |")).collect::<String>().trim_end_matches('|'));
    println!("|---|{}", "--:|".repeat(threads.len()));
    for (name, _) in names.iter().filter(|(_, time)| *time >= 10.0) {
        let cell = |sums: &BTreeMap<&str, (f64, f64)>| sums.get(name).map_or(" |".into(), |(time, alone)| format!(" {time:.0} ({alone:.0}) |"));
        println!("| {name} |{}", sums.iter().map(cell).collect::<String>())
    }
}

/// Lets it go on for so many frames of thirty a second. Gives the sum of the state at the end, and how long each step took.
pub fn march(w: &mut World, scene: &Scene, last: u32, isShown: bool) -> (u64, Steps) {
    let map = w.now_nobody(|w| TerrainLogic_getMaximumPathfindExtent(w));
    let cellSize = w.rules::<Rules>().TheGlobalData.m_partitionCellSize;
    w.put(partition::PartitionManager::new(map, cellSize, w.isExact()));
    slots::TheThingFactory_newObject.fill(logic::newObject);
    let objects: Vec<Obj> = w.all::<Object>().collect();
    for object in objects {
        // Nobody knows here who has shot it, and whoever sits in something is made with it once more.
        let isNotHere = w.now(object, |w| w[object].m_containedBy.take().is_some() || Object::isKindOf(w, object, KindOfType::KINDOF_PROJECTILE));
        if isNotHere {
            w.now(object, |w| TheGameLogic_destroyObject(w, object));
            continue;
        }
        w.now(object, |w| {
            PartitionManager_registerObject(w, object);
            let angle = w[object].m_cachedAngle;
            setOrientation(w, angle)
        })
    }
    // Each army is a player's, and all are enemies.
    w.the_mut::<PlayerList>().m_hasTeamRelations = false;
    for (player, order) in scene.orders.iter().enumerate() {
        let player = w.the::<PlayerList>().getNthPlayer(player as u8);
        w[player].m_playerType = PlayerType::PLAYER_HUMAN;
        let team = w[player].m_defaultTeam;
        for id in &order.who {
            if let Some(it) = w.find::<Object>(*id) {
                w.now(it, |w| Object_setTeam(w, it, team))
            }
        }
    }
    logic::settle(w);
    let k = w.steps() / 30;
    for _ in 0..2 * k {
        logic::update(w)
    }
    let mut units = scene.units.clone();
    for unit in &mut units {
        if let Some(it) = w.find::<Object>(unit.id) {
            let pos = w[it].getPosition();
            unit.from = (pos.x, pos.y)
        }
    }
    if isShown {
        println!(
            "bytes of a row: Object {}, AIUpdateInterface {}, AIStates {}, AIAttackState {}, PhysicsBehavior {}, LocomotorSet {}, Path {}, TurretAI {}, Weapon {}, ActiveBody {}",
            size_of::<Object>(),
            size_of::<AIUpdateInterface>(),
            size_of::<AIStates>(),
            size_of::<AIAttackState>(),
            size_of::<PhysicsBehavior>(),
            size_of::<LocomotorSet>(),
            size_of::<Path>(),
            size_of::<TurretAI>(),
            size_of::<Weapon>(),
            size_of::<ActiveBody>()
        )
    }
    w.watch_it(true);
    let begin = Instant::now();
    for order in &scene.orders {
        let who: Vec<Obj> = order.who.iter().filter_map(|id| w.find::<Object>(*id)).collect();
        let Some(&first) = who.first() else { continue };
        let source = CommandSourceType::CMD_FROM_PLAYER;
        w.now(first, |w| {
            if order.isAttack {
                AIGroup_groupAttackMoveToPosition(w, &who, &order.to, NO_MAX_SHOTS_LIMIT, source)
            } else {
                AIGroup_groupMoveToPosition(w, &who, &order.to, false, source)
            }
        })
    }
    if isShown {
        println!("the order: {:.1} ms", begin.elapsed().as_secs_f64() * 1e3);
        println!("  frame   alive started waiting    gone arrived gave up |  logic: 50%     95%     99%  longest")
    }
    let (mut times, mut shown) = (Vec::new(), 0);
    let (mut steps, mut sofar) = (Steps::new(), BTreeMap::new());
    let share = |list: &[f64], part: f64| {
        let mut list = list.to_vec();
        list.sort_by(f64::total_cmp);
        list[((part * list.len() as f64) as usize).min(list.len() - 1)]
    };
    let parts = |list: &[f64]| [0.5, 0.95, 0.99, 1.0].map(|part| format!("{:9.2}", share(list, part))).concat();
    for frame in 1..=last {
        for _ in 0..k {
            let begin = Instant::now();
            logic::update(w);
            times.push(begin.elapsed().as_secs_f64() * 1e3);
            let stages = w.watch.as_ref().map_or(Vec::new(), |watch| watch.stages.clone());
            let mut step = BTreeMap::new();
            for stage in stages.iter().filter(|stage| stage.name != "between frames") {
                let now = (stage.time, stage.time.saturating_sub(stage.shared));
                let before = sofar.insert(stage.name, now).unwrap_or_default();
                step.insert(stage.name, (now.0 - before.0, now.1.saturating_sub(before.1)));
            }
            steps.push(step)
        }
        let now = look(w, &mut units, scene.near, frame);
        let isOver = frame == last || now[4] == now[0];
        if isShown && (isOver || [1, 30, 90].contains(&frame) || frame % 300 == 0) {
            let counts = now.map(|n| format!("{n:8}")).concat();
            println!("{frame:7}{counts} |{}", parts(&times[shown..]));
            shown = times.len()
        }
        if isOver {
            break;
        }
    }
    let arrivals: Vec<f64> = units.iter().filter_map(|unit| unit.arrived).map(|at| at as f64).collect();
    let never = units.iter().filter(|unit| unit.went.is_none() && unit.arrived.is_none()).count();
    if isShown && !arrivals.is_empty() {
        println!("{never} never go; half of those that arrive are there after {} frames, 95 of 100 after {}", share(&arrivals, 0.5), share(&arrivals, 0.95))
    }
    if let Some(watch) = w.watch.take() {
        let count = times.len() as f64;
        let of = |time: std::time::Duration| time.as_secs_f64() * 1e6 / count;
        let mut stages: Vec<(&str, f64, f64)> = watch
            .stages
            .iter()
            .filter(|stage| stage.name != "between frames")
            .map(|stage| (stage.name, of(stage.time), of(stage.time.saturating_sub(stage.shared))))
            .collect();
        stages.sort_by(|a, b| b.1.total_cmp(&a.1));
        let sum = |of: fn(&(&str, f64, f64)) -> f64| stages.iter().map(of).sum::<f64>();
        let (all, alone) = (sum(|it| it.1), sum(|it| it.2));
        println!("{} threads: {all:.0} us in each step, {alone:.0} of them on one thread; stages and what of them is on one thread:", w.threads.count());
        let text = |(name, time, alone): &(&str, f64, f64)| format!("{name} {time:.0} ({alone:.0})");
        let deeds = watch.deeds.iter().map(|((batch, rank), (done, told))| (format!("{batch}/{rank}"), *done as f64 / count, *told as f64 / count));
        let deeds: Vec<String> = deeds.filter(|it| it.1 + it.2 >= 1.0).map(|(name, done, told)| format!("{name} {done:.0}+{told:.0}")).collect();
        println!("    deeds in a step by batch and rank, and what was told: {}", deeds.join(", "));
        let mut turns: Vec<(&str, f64, f64)> = watch.turns.iter().map(|(name, it)| (*name, of(it.all), it.count as f64 / count)).collect();
        turns.sort_by(|a, b| b.1.total_cmp(&a.1));
        let turns: Vec<String> = turns.iter().take(16).map(|(name, time, n)| format!("{name} {time:.0} ({n:.0})")).collect();
        let mut sites: Vec<(&str, f64, f64)> = watch.sites.iter().map(|(name, it)| (*name, of(it.all), it.count as f64 / count)).collect();
        sites.sort_by(|a, b| b.1.total_cmp(&a.1));
        // Of the name of a closure in a closure: the function in which it stands
        let site = |name: &str| {
            let inner = name.rsplit_once('<').map_or(name, |(_, inner)| inner);
            let words: Vec<&str> = inner.split("::").filter(|word| !word.starts_with("{{")).collect();
            words[words.len().saturating_sub(2)..].join("::")
        };
        let sites: Vec<String> = sites.iter().take(20).map(|(name, time, n)| format!("{} {time:.0} ({n:.0})", site(name))).collect();
        println!("    deeds, how long and how many in a step: {}", sites.join(", "));
        println!("    turns, how long and how many in a step: {}", turns.join(", "));
        println!("    {}", stages.iter().filter(|it| it.1 >= 1.0).map(text).collect::<Vec<_>>().join(", "))
    }
    let sum = w.sums().iter().fold(0, |sum: u64, (_, it)| sum.rotate_left(7) ^ it);
    println!("{} steps a second, {} threads: a step takes{} ms, the state {sum:016x}", w.steps(), w.threads.count(), parts(&times));
    (sum, steps)
}
