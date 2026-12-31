/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! The rules of the small fight, each of them once. They do not know in which order they run.

use crate::field::{self, Field};
use crate::partition::{self, Found};
use crate::things::*;
use math::four::F32x4;
use math::gamemath::{gm_atan2f, gm_cosf, gm_sinf};
use world::{Idx, Mine, Rank, UPDATE_SLEEP_FOREVER as FOREVER, W};

/// What is done to others when a batch is over, the lowest first.
pub const SPLASH: Rank = Rank::of(0);
pub const DAMAGE: Rank = Rank::of(1);
pub const EXPERIENCE: Rank = Rank::of(2);
/// How many each side has lost.
pub const COUNT: Rank = Rank::of(3);
pub const BIRTH: Rank = Rank::ofMakers(4);

pub fn normalizeAngle(mut a: f32) -> f32 {
    while a > PI {
        a -= TWO_PI
    }
    while a <= -PI {
        a += TWO_PI
    }
    a
}
#[inline(always)]
pub fn clamp(x: f32, lo: f32, hi: f32) -> f32 {
    if x < lo {
        lo
    } else if x > hi {
        hi
    } else {
        x
    }
}

impl Physics {
    pub fn update(w: &mut W, this: Mine<Physics>) -> u32 {
        let o = w.me();
        let (ax, ay) = (w[this].ax, w[this].ay);
        (w[this].ax, w[this].ay) = (0.0, 0.0);
        let (size, radius) = (w.the::<Field>().size, w[o].radius);
        let t = &mut w[o];
        let (c, s) = (t.m[0], t.m[4]);
        let forward = t.vx * c + t.vy * s;
        let lateral = t.vy * c - t.vx * s;
        let (ff, lf) = (forward * R::forwardFriction, lateral * R::lateralFriction);
        let mut vx = (t.vx + ax) - (c * ff - s * lf);
        let mut vy = (t.vy + ay) - (s * ff + c * lf);
        if vx * vx + vy * vy < R::stopSpeed * R::stopSpeed {
            (vx, vy) = (0.0, 0.0)
        }
        (t.vx, t.vy) = (vx, vy);
        if vx == 0.0 && vy == 0.0 {
            return FOREVER;
        }
        t.m[3] = clamp(t.m[3] + vx, radius, size - radius);
        t.m[7] = clamp(t.m[7] + vy, radius, size - radius);
        partition::moved(w);
        1
    }
}
impl Physics {
    pub fn applyForce(w: &mut W, this: Mine<Physics>, fx: f32, fy: f32) {
        let inv = 1.0 / w[w.me()].info().mass;
        w[this].ax += fx * inv;
        w[this].ay += fy * inv;
        w.awaken(this, w.getFrame() + 1)
    }
}

impl AI {
    pub fn update(w: &mut W, this: Mine<AI>) -> u32 {
        if w[w.me()].dead {
            return FOREVER;
        }
        match w[this].state {
            S_WAIT => {
                w[this].state = S_MARCH;
                1
            }
            S_MARCH => AI::march(w, this),
            S_AIM => AI::aim(w, this),
            S_FIRE => AI::fire(w, this),
            _ => AI::flee(w, this),
        }
    }
}
impl AI {
    fn setTarget(w: &mut W, this: Mine<AI>, id: u32) {
        w[this].target = id;
        w[this].aimed = false;
        if let Some(turret) = w[w.me()].turret {
            let turret = w.mine(turret);
            w.awaken(turret, w.getFrame() + 1)
        }
    }

    fn march(w: &mut W, this: Mine<AI>) -> u32 {
        let o = w.me();
        if w.getFrame() >= w[this].nextSeek && AI::seek(w, this) {
            return 1;
        }
        if (w.getFrame() + w.number(o.idx())) % 6 == 0 {
            let dx = w[this].goalX - w[o].x();
            let dy = w[this].goalY - w[o].y();
            if dx * dx + dy * dy < R::arrive * R::arrive {
                let size = w.the::<Field>().size;
                let edge = size * 0.1;
                w[this].goalX = w.real(edge, size - edge);
                w[this].goalY = w.real(edge, size - edge);
            }
        }
        let (x, y) = (w[this].goalX, w[this].goalY);
        AI::moveTo(w, this, x, y);
        1
    }

    /// Looks for somebody to shoot at.
    fn seek(w: &mut W, this: Mine<AI>) -> bool {
        w[this].nextSeek = w.getFrame() + (R::seekEvery + w.int(0, R::seekVar)) as u32;
        let Some(t) = partition::findEnemy(w) else { return false };
        let id = w.number(t);
        if id != w[this].target {
            AI::setTarget(w, this, id)
        }
        w[this].state = S_AIM;
        true
    }

    /// The target, or nobody after it has been lost.
    fn getTarget(w: &mut W, this: Mine<AI>) -> Option<Idx<Object>> {
        let t = w.findObjectByID(w[this].target);
        if let Some(t) = t
            && !w[t].dead
        {
            return Some(t);
        }
        let ai = &mut w[this];
        ai.target = 0;
        ai.aimed = false;
        ai.state = S_WAIT;
        None
    }

    fn aim(w: &mut W, this: Mine<AI>) -> u32 {
        let Some(t) = AI::getTarget(w, this) else { return w.int(3, 12) as u32 };
        let (o, frame) = (w.me(), w.getFrame());
        if frame >= w[this].nextSeek {
            AI::seek(w, this);
            return 1;
        }
        let (tx, ty) = (w[t].x(), w[t].y());
        let (dx, dy) = (tx - w[o].x(), ty - w[o].y());
        let range = w[o].info().range + w[t].radius;
        if dx * dx + dy * dy > range * range {
            AI::moveTo(w, this, tx, ty);
            return 1;
        }
        AI::stopAndTurn(w, this, t);
        if w[this].aimed && frame >= w[this].ready {
            if partition::isClear(w, t) {
                w[this].state = S_FIRE
            } else {
                // go round whatever is in between
                AI::moveTo(w, this, tx - dy, ty + dx);
                w[this].ready = frame + 5;
            }
        }
        1
    }

    fn fire(w: &mut W, this: Mine<AI>) -> u32 {
        let Some(t) = AI::getTarget(w, this) else { return w.int(3, 12) as u32 };
        let (o, frame) = (w.me(), w.getFrame());
        let dx = w[t].x() - w[o].x();
        let dy = w[t].y() - w[o].y();
        let d2 = dx * dx + dy * dy;
        let info = w[o].info();
        let range = (info.range + w[t].radius) * 1.1;
        if d2 > range * range {
            w[this].state = S_AIM;
            return 1;
        }
        AI::stopAndTurn(w, this, t);
        if !w[this].aimed || frame < w[this].ready {
            return 1;
        }
        fireWeapon(w, t, d2.sqrt());
        let reload = info.reload * LEVEL_RELOAD[w[o].level as usize];
        w[this].ready = frame + reload as u32 + w.int(0, info.reloadVar) as u32;
        let ai = &mut w[this];
        ai.clip -= 1;
        if ai.clip == 0 {
            ai.clip = info.clip;
            ai.ready = frame + info.clipReload;
            ai.state = S_AIM;
        }
        1
    }

    fn flee(w: &mut W, this: Mine<AI>) -> u32 {
        let frame = w.getFrame();
        if frame >= w[this].until {
            w[this].state = S_MARCH;
            w[this].nextSeek = frame + R::seekEvery as u32;
            return 1;
        }
        let (x, y) = (w[this].fleeX, w[this].fleeY);
        AI::moveTo(w, this, x, y);
        1
    }

    /// Of the damage.
    fn startFlee(w: &mut W, this: Mine<AI>, from: Option<Idx<Object>>) {
        let o = w.me();
        w[this].state = S_FLEE;
        if w[this].target != 0 {
            AI::setTarget(w, this, 0)
        }
        w[this].until = w.getFrame() + R::fleeFor + w.int(0, R::fleeVar) as u32;
        let t = w[o].base;
        let (mut dx, mut dy) = (t.m[0], t.m[4]);
        if let Some(from) = from {
            dx = t.x() - w[from].x();
            dy = t.y() - w[from].y();
            let d = (dx * dx + dy * dy).sqrt();
            if d > 0.0 {
                dx /= d;
                dy /= d
            }
        }
        let size = w.the::<Field>().size;
        w[this].fleeX = clamp(t.x() + dx * R::fleeWay, 20.0, size - 20.0);
        w[this].fleeY = clamp(t.y() + dy * R::fleeWay, 20.0, size - 20.0);
        w.awaken(this, w.getFrame() + 1)
    }

    fn turnTo(w: &mut W, desired: f32) -> f32 {
        let o = w.me();
        let (angle, turnRate) = (w[o].angle, w[o].info().turnRate);
        let rel = normalizeAngle(desired - angle);
        if rel != 0.0 {
            w[o].setOrientation(normalizeAngle(angle + clamp(rel, -turnRate, turnRate)));
            partition::moved(w)
        }
        rel
    }

    /// So that the speed along the unit's own direction becomes `speed`.
    fn push(w: &mut W, speed: f32) {
        let o = w.me();
        let t = &w[o];
        let (c, s) = (t.m[0], t.m[4]);
        let now = t.vx * c + t.vy * s;
        let info = w[o].info();
        let a = clamp(speed - now, -R::brake, info.accel);
        if a == 0.0 {
            return;
        }
        let force = a * info.mass;
        let physics = w.mine(w[o].physics.unwrap());
        Physics::applyForce(w, physics, force * c, force * s)
    }

    fn stopAndTurn(w: &mut W, this: Mine<AI>, t: Idx<Object>) {
        let o = w.me();
        if w[o].turret.is_none() {
            let desired = gm_atan2f(w[t].y() - w[o].y(), w[t].x() - w[o].x());
            let rel = AI::turnTo(w, desired);
            w[this].aimed = rel.abs() < w[o].info().aimTolerance;
        }
        AI::push(w, 0.0)
    }

    fn moveTo(w: &mut W, this: Mine<AI>, x: f32, y: f32) {
        let o = w.me();
        AI::lookAround(w, this);
        let desired = gm_atan2f(y - w[o].y(), x - w[o].x()) + w[this].side * R::steerAngle;
        let rel = AI::turnTo(w, desired);
        let mut speed = w[o].info().speed * w[this].slow;
        if rel.abs() > 0.6 {
            speed *= 0.3
        }
        if w.getFrame() - w[this].blocked < 3 {
            speed *= 0.6
        }
        AI::push(w, speed)
    }

    /// Steers around who and what is near and ahead.
    fn lookAround(w: &mut W, this: Mine<AI>) {
        let o = w.me();
        let t = &w[o];
        let (x, y, c, s) = (t.x(), t.y(), t.m[0], t.m[4]);
        let now = t.vx * c + t.vy * s;
        let radius = w[o].radius;
        let (mut side, mut slow) = (0.0, 1.0);
        let mut found = Found::new();
        partition::near(w, &mut found);
        for n in found.all() {
            let (dx, dy) = (n.x - x, n.y - y);
            let ahead = dx * c + dy * s;
            if ahead <= 0.0 {
                continue;
            }
            let lateral = dy * c - dx * s;
            let reach = radius + n.radius + 4.0;
            if lateral.abs() >= reach {
                continue;
            }
            let d = (dx * dx + dy * dy).sqrt();
            let weight = 1.0 - d / (reach + R::steer);
            if weight <= 0.0 {
                continue;
            }
            side += if lateral >= 0.0 { -weight } else { weight };
            let other = n.vx * c + n.vy * s;
            if d < reach + 2.0 && other < now {
                slow = 0.5
            }
        }
        w[this].side = clamp(side, -1.0, 1.0);
        w[this].slow = slow;
    }
}

impl Turret {
    pub fn update(w: &mut W, this: Mine<Turret>) -> u32 {
        let o = w.me();
        if w[o].dead {
            return FOREVER;
        }
        let ai = w.mine(w[o].ai.unwrap());
        let info = w[o].info();
        let t = w.findObjectByID(w[ai].target);
        let mine = &w[o];
        let want = match t {
            Some(t) => gm_atan2f(w[t].y() - mine.y(), w[t].x() - mine.x()) - mine.angle,
            None => 0.0,
        };
        let rel = normalizeAngle(want - w[this].angle);
        w[this].angle = normalizeAngle(w[this].angle + clamp(rel, -info.turretRate, info.turretRate));
        w[ai].aimed = t.is_some() && rel.abs() < info.aimTolerance;
        if t.is_none() && w[this].angle == 0.0 { FOREVER } else { 1 }
    }
}

impl Healer {
    pub fn update(w: &mut W, _this: Mine<Healer>) -> u32 {
        let frame = w.getFrame();
        let me = w.me();
        let o = &mut w[me];
        if o.dead || o.health >= o.maxHealth {
            return FOREVER;
        }
        let wait = (o.lastDamage + R::healDelay) as i32 - frame as i32;
        if wait > 0 {
            return wait as u32;
        }
        let healed = o.health + o.info().heal * (1.0 + o.level as f32 * 0.5);
        o.health = if healed < o.maxHealth { healed } else { o.maxHealth };
        R::healEvery
    }
}

impl Veteran {
    pub fn update(w: &mut W, this: Mine<Veteran>) -> u32 {
        if w[w.me()].dead {
            return FOREVER;
        }
        let frame = w.getFrame();
        if w[this].promoted {
            w[this].promoted = false;
            w[this].bonus = R::frenzy;
            w[this].until = frame + R::frenzyFor + w.int(0, R::frenzyVar) as u32;
        }
        if frame < w[this].until {
            return w[this].until - frame;
        }
        w[this].bonus = 1.0;
        FOREVER
    }
}

impl Death {
    fn begin(w: &mut W, this: Mine<Death>) {
        let info = w[w.me()].info();
        w[this].until = w.getFrame() + info.burn + w.int(0, 30) as u32;
        w.awaken(this, w.getFrame() + 1);
        for _ in 0..w.int(1, info.debris) {
            throwDebris(w)
        }
    }
}
impl Death {
    pub fn update(w: &mut W, this: Mine<Death>) -> u32 {
        let (o, frame) = (w.me(), w.getFrame());
        if !w[o].dead {
            return FOREVER;
        }
        if frame >= w[this].until {
            destroyObject(w);
            return FOREVER;
        }
        if w[o].kind == SOLDIER {
            return w[this].until - frame;
        }
        splash(w, 0.0, R::burnRadius, R::burnDamage, D_FIRE, 0);
        if w.int(0, 3) == 0 {
            throwDebris(w)
        }
        R::burnEvery
    }
}

impl Projectile {
    pub fn update(w: &mut W, this: Mine<Projectile>) -> u32 {
        let o = w.me();
        if w[o].destroyed {
            return FOREVER;
        }
        let rocket = w[o].kind == ROCKET;
        let t = &mut w[o];
        t.m[3] += t.vx;
        t.m[7] += t.vy;
        t.m[11] += t.vz;
        if rocket {
            t.vz -= R::gravity
        }
        partition::moved(w);
        if w[o].z() <= 0.0 || w.getFrame() >= w[this].end {
            Projectile::detonate(w, this, None);
            return FOREVER;
        }
        1
    }
}
impl Projectile {
    fn detonate(w: &mut W, this: Mine<Projectile>, hit: Option<Idx<Object>>) {
        let p = w[this].clone();
        if p.outer > 0.0 {
            splash(w, p.inner, p.outer, p.damage, p.damageType, p.launcher)
        } else if let Some(hit) = hit {
            damage(w, hit, p.damage, p.damageType, p.launcher)
        }
        destroyObject(w)
    }
}

impl Debris {
    pub fn update(w: &mut W, this: Mine<Debris>) -> u32 {
        if w.getFrame() >= w[this].end {
            destroyObject(w);
            return FOREVER;
        }
        let spin = w[this].spin;
        let me = w.me();
        let t = &mut w[me];
        t.vz -= R::gravity;
        t.m[3] += t.vx;
        t.m[7] += t.vy;
        let mut z = t.m[11] + t.vz;
        if z <= 0.0 {
            z = 0.0;
            t.vz = -t.vz * 0.4;
            t.vx *= 0.7;
            t.vy *= 0.7;
        }
        t.m[11] = z;
        let angle = normalizeAngle(t.angle + spin);
        t.setOrientation(angle);
        partition::moved(w);
        1
    }
}

fn throwDebris(w: &mut W) {
    let o = w.me();
    let (angle, speed, up, spin, life) = (w.real(-PI, PI), w.real(0.5, 2.5), w.real(1.0, 3.0), w.real(-0.4, 0.4), w.int(25, 60) as u32);
    let mut t = Thing::new();
    t.setPosition(w[o].x(), w[o].y(), w[o].info().height);
    t.vx = speed * gm_cosf(angle);
    t.vy = speed * gm_sinf(angle);
    t.vz = up;
    let u = Debris { end: w.getFrame() + life, spin, ..Default::default() };
    w.then(BIRTH, o.idx(), move |w| field::addDebris(w, t, u))
}

/// GameLogic::destroyObject for oneself
fn destroyObject(w: &mut W) {
    let me = w.me();
    if !std::mem::replace(&mut w[me].destroyed, true) {
        w.go()
    }
}

fn fireWeapon(w: &mut W, t: Idx<Object>, distance: f32) {
    let o = w.me();
    let (kind, k, id, team) = (w[o].kind, w[o].info(), w.number(o.idx()), w[o].team);
    let bonus = w[w.mine(w[o].veteran.unwrap())].bonus;
    let amount = k.damage * LEVEL_DAMAGE[w[o].level as usize] * bonus;
    if kind == SOLDIER {
        let chance = 85 - (distance * 0.3) as i32;
        if w.int(0, 99) < chance {
            damage(w, t, amount, k.damageType, id)
        }
        return;
    }
    let time = distance / k.projectileSpeed;
    let target = &w[t];
    let (mut x, mut y) = (target.x() + target.vx * time, target.y() + target.vy * time);
    let scatter = if kind == BUGGY { 12.0 } else { 3.0 };
    x += w.real(-scatter, scatter);
    y += w.real(-scatter, scatter);
    let mine = &w[o];
    let angle = match w[o].turret {
        Some(turret) => normalizeAngle(mine.angle + w[w.mine(turret)].angle),
        None => mine.angle,
    };
    let muzzle = w[o].radius + 2.0;
    let mut p = Thing::new();
    p.setOrientation(angle);
    p.setPosition(mine.x() + muzzle * p.m[0], mine.y() + muzzle * p.m[4], k.height);
    p.vx = (x - p.x()) / time;
    p.vy = (y - p.y()) / time;
    p.vz = if kind == BUGGY { R::gravity * time * 0.5 - k.height / time } else { (w[t].info().height * 0.5 - k.height) / time };
    let u = Projectile {
        launcher: id,
        end: w.getFrame() + (time * 1.3) as u32 + 2,
        damage: amount,
        damageType: k.damageType,
        inner: k.inner,
        outer: k.outer,
        ..Default::default()
    };
    let shell = Object::new(if kind == BUGGY { ROCKET } else { SHELL }, team, p);
    w.then(BIRTH, o.idx(), move |w| field::addProjectile(w, shell, u))
}

// ---- what is done to others

fn damage(w: &mut W, victim: Idx<Object>, amount: f32, damageType: u32, source: u32) {
    w.tell(DAMAGE, victim, move |w| attemptDamage(w, amount, damageType, source))
}
/// Damage to all who stand within `outer`, but not to `source`: whole within `inner`, half beyond.
fn splash(w: &mut W, inner: f32, outer: f32, amount: f32, damageType: u32, source: u32) {
    let o = w.me();
    let (x, y) = (w[o].x(), w[o].y());
    w.tell(SPLASH, o.idx(), move |w| {
        for &v in partition::victims(w, x, y, outer).all() {
            if w.number(v) == source {
                continue;
            }
            let (dx, dy) = (w[v].x() - x, w[v].y() - y);
            damage(w, v, if dx * dx + dy * dy <= inner * inner { amount } else { amount * 0.5 }, damageType, source)
        }
    })
}

/// The rule of damage, one after the other for each victim.
fn attemptDamage(w: &mut W, amount: f32, damageType: u32, source: u32) {
    let (v, frame) = (w.me(), w.getFrame());
    if w[v].dead {
        return;
    }
    let victim = &mut w[v];
    victim.health -= amount * ARMOR[victim.kind as usize][damageType as usize];
    victim.lastDamage = frame;
    let ai = w.mine(w[v].ai.unwrap());
    if w[v].health <= 0.0 {
        w[v].health = 0.0;
        w[v].dead = true;
        partition::died(w);
        let team = w[v].team as usize;
        w.then(COUNT, v.idx(), move |w| w.the_mut::<Field>().lost[team] += 1);
        let dying = &mut w[ai];
        dying.state = S_DEAD;
        dying.target = 0;
        dying.aimed = false;
        if let Some(killer) = w.findObjectByID(source) {
            let xp = w[v].info().xp * (w[v].level as i32 + 1);
            w.tell(EXPERIENCE, killer, move |w| gainExperience(w, xp))
        }
        let death = w.mine(w[v].death.unwrap());
        Death::begin(w, death);
        return;
    }
    partition::healthChanged(w);
    let healer = w.mine(w[v].healer.unwrap());
    w.awaken(healer, frame + R::healDelay);
    if source != 0 {
        w[v].lastAttacker = source
    }
    if w[ai].state == S_FLEE {
        return;
    }
    let from = w.findObjectByID(source);
    if w[v].level < 2 && w[v].health < w[v].maxHealth * R::fleeHealth && w.int(0, 99) < R::fleeChance {
        AI::startFlee(w, ai, from)
    } else if let Some(from) = from
        && w[from].team != w[v].team
        && (w[ai].state == S_MARCH || w[ai].state == S_WAIT)
    {
        AI::setTarget(w, ai, source);
        w[ai].state = S_AIM;
        w.awaken(ai, frame + 1)
    }
}

fn gainExperience(w: &mut W, xp: i32) {
    let o = w.me();
    if w[o].dead {
        return;
    }
    w[o].xp += xp;
    while w[o].level < 3 && w[o].xp >= LEVEL_XP[w[o].level as usize + 1] {
        let row = &mut w[o];
        row.level += 1;
        let most = row.info().health * LEVEL_HEALTH[row.level as usize];
        row.health = row.health * most / row.maxHealth;
        row.maxHealth = most;
        partition::healthChanged(w);
        let veteran = w.mine(w[o].veteran.unwrap());
        w[veteran].promoted = true;
        w.awaken(veteran, w.getFrame() + 1)
    }
}

// ---- touching

/// I touch `other`; the normal points from me to him.
pub fn onCollide(w: &mut W, other: Idx<Object>, nx: f32, ny: f32, distance: f32) {
    let o = w.me();
    if w[o].isProjectile() {
        if canHit(&w[o], &w[other]) {
            let this = w.mine(w[o].projectile.unwrap());
            let hit = if w[other].isUnit() { Some(other) } else { None };
            Projectile::detonate(w, this, hit)
        }
        return;
    }
    if !w[o].isUnit() || w[other].isProjectile() {
        return;
    }
    let overlap = w[o].radius + w[other].radius - distance;
    let mass = w[o].info().mass;
    let share = if w[other].isImmobile() { 2.0 } else { w[other].info().mass / (w[other].info().mass + mass) };
    let push = overlap * R::push;
    let force = (if push < R::pushMost { push } else { R::pushMost }) * share * mass;
    let physics = w.mine(w[o].physics.unwrap());
    Physics::applyForce(w, physics, -nx * force, -ny * force);
    let t = &w[o];
    if nx * t.m[0] + ny * t.m[4] > 0.7 {
        let (ai, frame) = (w.mine(w[o].ai.unwrap()), w.getFrame());
        w[ai].blocked = frame
    }
}
#[inline(always)]
pub fn canHit(p: &Object, other: &Object) -> bool {
    !other.isProjectile() && other.team != p.team
}

/// In the plane and in height: the distance, if they touch.
#[inline(always)]
pub fn touch(a: &Object, b: &Object) -> Option<f32> {
    let (dx, dy) = (b.x() - a.x(), b.y() - a.y());
    let (d2, r) = (dx * dx + dy * dy, a.radius + b.radius);
    if d2 > r * r || a.z() > b.z() + b.info().height || b.z() > a.z() + a.info().height {
        return None;
    }
    Some(d2.sqrt())
}
/// The normal of two that touch, from `a` to `b`. `isFirst`: `a` has the lower number.
#[inline(always)]
pub fn normal(a: &Object, b: &Object, d: f32, isFirst: bool) -> (f32, f32) {
    if d > 0.0 { ((b.x() - a.x()) / d, (b.y() - a.y()) / d) } else { (if isFirst { 1.0 } else { -1.0 }, 0.0) }
}
/// Which of the enemies in sight is worth a shot: the lowest. `worth` is a half and half of the share of health that is left.
#[inline(always)]
pub fn score(d2: F32x4, worth: F32x4, likes: F32x4) -> F32x4 {
    d2.sqrt() * worth / likes
}
#[inline(always)]
pub fn worth(o: &Object) -> f32 {
    0.5 + 0.5 * (o.health / o.maxHealth)
}
