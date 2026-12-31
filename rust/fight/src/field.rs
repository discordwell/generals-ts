//! The field: who there is, how a fight begins, and its frame.

use crate::partition::{self, Partition};
use crate::things::*;
use math::randomvalue::RandomStream;
use math::unitrandom::UnitRandom;
use std::sync::Arc;
use threads::Threads;
use world::{Class, Idx, Mine, Now, One, Order, PHASE_FINAL, PHASE_INITIAL, PHASE_NORMAL, PHASE_PHYSICS, Sees, SleepTime, UpdateModule, W, World};
use xfer::State;

/// All that there is, by number, and the units among them.
#[derive(Default)]
pub struct Field {
    pub size: f32,
    pub lost: Vec<u32>,
    pub objects: Vec<Obj>,
    pub units: Vec<Obj>,
}
impl One for Field {
    const NUMBER: usize = 0;
}
impl State for Field {
    fn put(&self, to: &mut Vec<u8>) {
        self.lost.put(to);
        self.objects.put(to);
        self.units.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.lost.take(from)?;
        self.objects.take(from)?;
        self.units.take(from)
    }
}

/// A module of the one whose turn it is. In the game a table of the classes says which function it is, and nobody who is disabled is called.
fn turn(w: &mut W, module: Mine<UpdateModule>) -> SleepTime {
    match module.idx().class() {
        Physics::NUMBER => Physics::update(w, module.cast()),
        AI::NUMBER => AI::update(w, module.cast()),
        Turret::NUMBER => Turret::update(w, module.cast()),
        Healer::NUMBER => Healer::update(w, module.cast()),
        Veteran::NUMBER => Veteran::update(w, module.cast()),
        Death::NUMBER => Death::update(w, module.cast()),
        Projectile::NUMBER => Projectile::update(w, module.cast()),
        _ => Debris::update(w, module.cast()),
    }
}
/// Module by module: physics after all have thought, but before all others.
fn phase(module: Idx<UpdateModule>) -> u8 {
    match module.class() {
        AI::NUMBER => PHASE_INITIAL,
        Physics::NUMBER | Debris::NUMBER => PHASE_PHYSICS,
        Veteran::NUMBER => PHASE_FINAL,
        _ => PHASE_NORMAL,
    }
}

fn addObject(w: &mut Now, object: Object) -> Obj {
    let o = w.begin(object);
    w.the_mut::<Partition>().enter(o);
    w.the_mut::<Field>().objects.push(o);
    o
}
/// A projectile has its first turn in the frame of the shot, debris in the next one.
pub fn addProjectile(w: &mut Now, shell: Object, projectile: Projectile) {
    let o = addObject(w, shell);
    let module = w.add(projectile, o);
    w[o].projectile = Some(module);
    let now = w.getFrame();
    w.enter(module, PHASE_NORMAL, now)
}
pub fn addDebris(w: &mut Now, thing: Thing, debris: Debris) {
    let nobody = w.the::<Field>().lost.len() as u8;
    let o = addObject(w, Object::new(DEBRIS, nobody, thing));
    let module = w.add(debris, o);
    w[o].debris = Some(module);
    let next = w.getFrame() + 1;
    w.enter(module, PHASE_PHYSICS, next)
}

/// N against N: words of 32 bits. Magic number, seed, cells, 0, obstacles, units; for each obstacle x, y, radius; for each unit kind, team, x, y, angle, goal x, goal y.
pub fn twoArmies(n: usize, seed: u32) -> Vec<u32> {
    let mut state = math::unitrandom::mix(seed.wrapping_add(77));
    let mut random = move || {
        state = math::unitrandom::mix(state.wrapping_add(0x9e3779b9));
        state as f64 / 4294967296.0
    };
    let cells = 32 * 2.max((2.0 * (n as f64 / 1000.0).sqrt() - 0.01).ceil() as u32);
    let size = (cells * 32) as f64;
    let rows = (n as f64 * 1.6).sqrt().round() as usize;
    let (columns, step) = (n.div_ceil(rows) as f64, 26.0);
    let mut obstacles: Vec<[f64; 3]> = Vec::new();
    while (obstacles.len() as f64) < n as f64 / 1000.0 * 14.0 {
        let r = 12.0 + random() * 26.0;
        let x = size / 2.0 + (random() - 0.5) * 380.0;
        let y = size * (0.08 + random() * 0.84);
        if obstacles.iter().all(|[a, b, c]| ((a - x) * (a - x) + (b - y) * (b - y)).sqrt() > r + c + 40.0) {
            obstacles.push([x, y, r])
        }
    }
    let real = |x: f64| (x as f32).to_bits();
    let mut words = vec![0x314c535a, seed, cells, 0, obstacles.len() as u32, 2 * n as u32];
    words.extend(obstacles.iter().flatten().map(|x| real(*x)));
    for i in 0..n {
        for team in 0..2u32 {
            let (row, column) = (i % rows, (i / rows) as f64);
            let kind = random();
            let side = if team == 0 { -1.0 } else { 1.0 };
            words.push(if kind < 0.35 {
                TANK
            } else if kind < 0.75 {
                SOLDIER
            } else {
                BUGGY
            } as u32);
            words.push(team);
            words.push(real(size / 2.0 + side * (240.0 + column * step + random() * 6.0)));
            let y = size / 2.0 + (row as f64 - rows as f64 / 2.0 + 0.5) * step + random() * 6.0;
            words.push(real(y));
            words.push(if team == 0 { 0 } else { PI.to_bits() });
            words.push(real(size / 2.0 - side * (240.0 + (columns * step) / 2.0 + random() * 100.0)));
            words.push(real(y))
        }
    }
    words
}

/// The world of a start.
pub fn begin(start: &[u32], order: Order, threads: Arc<Threads>) -> World {
    let real = |at: usize| f32::from_bits(start[at]);
    let (seed, cells) = (start[1], start[2] as i32);
    let mut w = World::new(order, seed, Arc::new(()), threads);
    w.put(Field { size: cells as f32 * R::cell, lost: vec![0; 2], ..Default::default() });
    w.put(Partition::new(cells, w.isExact(), 2));
    w.knows(&CLASSES);
    let mut at = 6;
    let nobody = Idx::<Object>::default();
    w.now(nobody, |w| {
        for _ in 0..start[4] {
            let mut t = Thing::new();
            t.setPosition(real(at), real(at + 1), 0.0);
            let o = addObject(w, Object { radius: real(at + 2), ..Object::new(OBSTACLE, 2, t) });
            w.the_mut::<Partition>().addObstacle(o, &t, real(at + 2));
            at += 3
        }
        for _ in 0..start[5] {
            let mut t = Thing::new();
            t.setPosition(real(at + 2), real(at + 3), 0.0);
            t.setOrientation(real(at + 4));
            let o = addObject(w, Object::new(start[at] as u8, start[at + 1] as u8, t));
            let info = w[o].info();
            let next = if w.isExact() { w.int(0, R::seekEvery) } else { UnitRandom::new(seed, w.number(o), 0, 0).int(0, R::seekEvery) };
            let physics = w.add(Physics::default(), o);
            let ai = w.add(AI { goalX: real(at + 5), goalY: real(at + 6), slow: 1.0, clip: info.clip, nextSeek: 1 + next as u32, ..Default::default() }, o);
            let turret = (info.turretRate > 0.0).then(|| w.add(Turret::default(), o));
            let (healer, veteran, death) = (w.add(Healer::default(), o), w.add(Veteran::default(), o), w.add(Death::default(), o));
            let row = &mut w[o];
            (row.physics, row.ai, row.turret, row.healer, row.veteran, row.death) = (Some(physics), Some(ai), turret, Some(healer), Some(veteran), Some(death));
            for module in w[o].modules() {
                w.enter(module, phase(module), 1)
            }
            w.the_mut::<Field>().units.push(o);
            at += 7
        }
    });
    w.next_frame();
    updatePartition(&mut w);
    w
}

fn updatePartition(w: &mut World) {
    if w.isExact() {
        return partition::updateExact(w);
    }
    partition::fill(w);
    // the obstacles, the units and the projectiles; debris touches nobody
    let flying: Vec<Obj> = w.all::<Projectile>().filter_map(|p| w.owner(p)).collect();
    let units = w.the::<Partition>().living();
    w.batch(4, units + flying.len(), Sees::All, |w, i| {
        if i < units {
            let who: Obj = w.at_place(w.the::<Partition>().unit(i));
            w.begin(who, 1);
            partition::collide_unit(w, i)
        } else {
            w.begin(flying[i - units], 1);
            partition::collide_projectile(w)
        }
    })
}

fn processDestroyList(w: &mut World) {
    let gone = w.take_gone::<Object>();
    if gone.is_empty() {
        return;
    }
    for o in gone {
        let modules: Vec<_> = w[o].modules().collect();
        w.leave(o, modules.iter().copied());
        w.the_mut::<Partition>().forget(o);
        modules.into_iter().for_each(|module| w.give_back(module));
        w.end(o)
    }
    w.with(|field: &mut Field, w| {
        field.units.retain(|o| w.isThere(*o));
        field.objects.retain(|o| w.isThere(*o))
    })
}

/// A frame.
pub fn update(w: &mut World) {
    w.update_modules(turn, [Sees::All, Sees::Themselves, Sees::All, Sees::Themselves], |_, _| {});
    updatePartition(w);
    processDestroyList(w);
    w.next_frame()
}

/// The whole state as words, the lowest number first
pub fn dump(w: &World) -> Vec<u32> {
    let field = w.the::<Field>();
    let mut out = vec![w.frame, w.nextObjectID(), field.objects.len() as u32];
    out.extend(&field.lost);
    if let Some(waiting) = w.waiting() {
        out.push(waiting as u32);
        out.extend(w.random.words)
    }
    for &o in &field.objects {
        let row = &w[o];
        out.extend([w.number(o), row.kind as u32 | (row.team as u32) << 8 | if row.dead { 0x10000 } else { 0 }]);
        out.extend(row.m.iter().chain([&row.angle, &row.vx, &row.vy, &row.vz]).map(|x| x.to_bits()));
        out.extend(row.modules().map(|module| w[module].friend_getNextCallFrame()));
        let f = |x: f32| x.to_bits();
        if let (Some(ai), Some(p), Some(v), Some(d)) = (row.ai, row.physics, row.veteran, row.death) {
            let (ai, p, v, d) = (&w[ai], &w[p], &w[v], &w[d]);
            out.extend([f(row.health), f(row.maxHealth), row.level, row.xp as u32, row.lastDamage, row.lastAttacker, f(p.ax), f(p.ay)]);
            out.extend([
                ai.state | if ai.aimed { 0x100 } else { 0 },
                ai.target,
                f(ai.goalX),
                f(ai.goalY),
                f(ai.fleeX),
                f(ai.fleeY),
                ai.nextSeek,
                ai.until,
                f(ai.side),
                f(ai.slow),
                ai.blocked,
                ai.ready,
                ai.clip as u32,
            ]);
            out.extend([f(row.turret.map_or(0.0, |t| w[t].angle)), v.promoted as u32, f(v.bonus), v.until, d.until])
        } else if let Some(p) = row.projectile {
            out.extend([w[p].launcher, w[p].end, f(w[p].damage)])
        } else if let Some(d) = row.debris {
            out.extend([w[d].end, f(w[d].spin)])
        }
    }
    let partition = w.the::<Partition>();
    out.extend((0..2).map(|team| sum(partition.lookers(team))));
    out
}
fn sum(words: impl Iterator<Item = u32>) -> u32 {
    words.fold(0u32, |h, w| (h.rotate_left(5) ^ w).wrapping_mul(0x9e3779b1))
}
pub fn checksum(w: &World) -> u32 {
    sum(dump(w).into_iter())
}
