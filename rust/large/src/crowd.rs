//! How the units of a large battle keep clear of each other. docs/large-battles.md has the whole, and src/engine/largecrowd.ts is the same in TypeScript.
//!
//! What everybody sees of the others (`Seen`) is written down before all think, side by side and in the order in which the partition manager has sorted them, and stays as it is until the next frame. So whoever looks around reads
//! a few lines that lie together, nobody's rows, and what he decides does not depend on whose turn it was first. What he remembers of his own way stands in a row that nobody else reads (`InCrowd`).
//! Speeds here are for one of thirty steps in a second, whatever the game has.

use crate::*;
use ai::AIUpdateInterfaceMembers;
use math::basetype::{Coord3D, REAL_TO_INT_FLOOR};
use partition::PartitionManager;
use partition::columns::{each_bit, fours};
use std::cell::RefCell;
use std::sync::atomic::{AtomicUsize, Ordering::Relaxed};

// Times are in frames of thirty in a second.
/// So many frames ahead a unit looks where it is going.
const AHEAD: Real = 45.0;
/// Neighbours farther away than this, beside the size of both, do not matter: so much and what it drives in AHEAD frames, but not more than the second number.
const LOOK: Real = 15.0;
const LOOK_MOST: Real = 55.0;
/// For who has turned to one side already and goes on
const SAME_SIDE: Real = 0.15;
/// Who is on his way and has come nearer within so many frames goes on, also when he has to turn or to wait for a moment: the others follow him and do not go around him.
const GOING: i32 = 15;
/// Several can lock each other for ever where their ways meet. As in the original who is stuck goes through others then: whoever has not come nearer for so many frames goes for a moment through those of his side who are on
/// their way too and have farther to go than he, so one of them is always free.
const LOCKED: i32 = 90;
const THROUGH: i32 = 45;
/// And whoever has not come nearer for so long, although he has looked for another way meanwhile, goes for so long past those who stand there, too, but no enemies: between two parked cars is a way for the path finder, and no room for him.
const BARRED: i32 = 150;
const PAST: i32 = 90;
/// Who is so near to what he attacks waits behind those who shoot already, and has to.
const SIEGE: Real = 400.0;
/// So near to what they want to get into soldiers go through each other.
const AT_DOOR: Real = 80.0;
/// So near to its goal nobody goes around somebody any more.
const AT_GOAL: Real = 15.0;
/// So far behind the place on which he settles down a soldier may come to a stand. If that were the wall of a building, he would see nobody from then on.
const SLIDES: Real = 6.0;
/// Nobody stands in the way of somebody who is so much higher or lower.
const HIGH: Real = 20.0;

// The directions that a unit thinks about: straight on its way, then 20, 40, 60, 80 and 105 degrees to the right and to the left of it
const TURNS: usize = 11;
const TURN_COS: [Real; TURNS] = [1.0, 0.9397, 0.9397, 0.766, 0.766, 0.5, 0.5, 0.1736, 0.1736, -0.2588, -0.2588];
const TURN_SIN: [Real; TURNS] = [0.0, -0.342, 0.342, -0.6428, 0.6428, -0.866, 0.866, -0.9848, 0.9848, -0.9659, 0.9659];
/// What a direction costs, as a part of the time that is free in it
const TURN_COST: [Real; TURNS] = [0.0, 0.1, 0.12, 0.2, 0.22, 0.32, 0.34, 0.45, 0.47, 0.65, 0.67];

// Of `Seen::is`, beside those of `crowd`
const DEAD: u32 = 1 << 8;
const ON_WAY: u32 = 1 << 9;
/// He was asked to let somebody pass a moment ago.
const ASKED: u32 = 1 << 10;
const ASIDE: u32 = 1 << 11;
/// Only his own side sees him.
const HIDES: u32 = 1 << 12;
const INFANTRY: u32 = inCrowd::INFANTRY as u32;
const SWARMS: u32 = inCrowd::SWARMS as u32;

/// What others see of somebody: as he was when all began to think
#[derive(Clone, Copy, Default)]
#[repr(C, align(64))]
struct Seen {
    x: Real,
    y: Real,
    z: Real,
    /// Where he looks
    headX: Real,
    headY: Real,
    /// Half his length and half his width
    long: Real,
    wide: Real,
    /// What the others think that he does: what he wants to, or if he does not get on what he has done in the last frame
    goesX: Real,
    goesY: Real,
    /// How far he has come in it
    goneX: Real,
    goneY: Real,
    /// How far he had to go still
    farOff: Real,
    is: u32,
    it: Option<Obj>,
    /// What he wants to get into, or attacks
    target: ObjectID,
    player: u8,
    crusher: u8,
    crushable: u8,
}
#[derive(Default)]
pub struct Crowd {
    /// Of the small ones and of the large ones
    seen: [Vec<Seen>; 2],
    /// Where those go who move aside
    asides: [Vec<(Real, Real)>; 2],
    /// The same by the places of their rows. It holds until somebody is touched.
    known: Vec<Known>,
    /// When it was filled last
    filledIn: Option<u32>,
    count: AtomicUsize,
}
#[derive(Default)]
struct Known {
    seen: Seen,
    aside: (Real, Real),
    /// Something of it hangs on how long ago it was: it is another in the next step.
    isBrief: bool,
}

fn larger(a: Real, b: Real) -> Real {
    if b > a { b } else { a }
}
fn smaller(a: Real, b: Real) -> Real {
    if b < a { b } else { a }
}
/// So many frames of 30 a second in steps, one at least
fn steps(perSecond: u32, frames: i32) -> u32 {
    (frames as u32 * perSecond / LOGICFRAMES_PER_SECOND as u32).max(1)
}
/// How often this game has a step while the original has one frame
fn perFrame(steps: u32) -> Real {
    steps as Real / LOGICFRAMES_PER_SECOND as Real
}

impl Crowd {
    /// Everybody as he is now
    pub fn fill(&mut self, w: &World, threads: &Threads) {
        let p = w.the::<PartitionManager>();
        let before = self.filledIn.replace(w.frame);
        self.known.resize_with(p.places(), Known::default);
        threads.each(&mut self.known[..], 256, |first, all| {
            for (place, known) in (first..).zip(all) {
                if p.canMove(place) && (known.isBrief || before.is_none_or(|before| w.touchedSince(place, before))) {
                    *known = see(w, p, w.at_place(place))
                }
            }
        });
        let (known, count) = (&self.known[..], &self.count);
        count.store(0, Relaxed);
        for set in 0..2 {
            let columns = p.onTheMove(set);
            self.seen[set].resize(columns.count, Seen::default());
            self.asides[set].resize(columns.count, (0.0, 0.0));
            threads.each((&mut self.seen[set][..], &mut self.asides[set][..]), 256, |first, (seen, asides)| {
                let mut members = 0;
                for (at, (seen, aside)) in (first..).zip(seen.iter_mut().zip(asides)) {
                    // Who has gone meanwhile has no place there any more.
                    (*seen, *aside) = if columns.x.real(at).is_nan() {
                        Default::default()
                    } else {
                        let known = &known[columns.place.get(at) as usize];
                        (known.seen, known.aside)
                    };
                    members += (seen.is & inCrowd::MEMBER as u32) as usize
                }
                count.fetch_add(members, Relaxed);
            })
        }
    }
    /// The frames have other numbers now.
    pub fn forget(&mut self) {
        self.filledIn = None
    }

    pub fn count(&self) -> usize {
        self.count.load(Relaxed)
    }

    /// Calls `each` for the units that stand so close to a place, beside their own size.
    #[inline(always)]
    fn look(&self, p: &PartitionManager, x: Real, y: Real, distance: Real, mut each: impl FnMut(&Seen, &(Real, Real))) {
        use math::four::F32x4;
        let (fx, fy, fdistance) = (F32x4::splat(x), F32x4::splat(y), F32x4::splat(distance));
        for set in 0..2 {
            let (columns, seen, asides) = (p.onTheMove(set), &self.seen[set][..], &self.asides[set][..]);
            if columns.count == 0 {
                continue;
            }
            let ((x1, y1), (x2, y2)) = p.cells.window(x, y, distance + columns.largestReach);
            for row in y1..=y2 {
                for (at, there, [xs, ys, reaches]) in fours([&columns.x, &columns.y, &columns.reach], columns.span(&p.cells, (x1, x2), row)) {
                    let (dx, dy, far) = (xs - fx, ys - fy, reaches + fdistance);
                    each_bit((dx * dx + dy * dy).lt(far * far).bits() & there, |i| {
                        if seen[at + i].is & inCrowd::MEMBER as u32 != 0 {
                            each(&seen[at + i], &asides[at + i])
                        }
                    })
                }
            }
        }
    }
}

fn see(w: &World, p: &PartitionManager, it: Obj) -> Known {
    let standing = p.standing(it);
    if standing.crowd & inCrowd::MEMBER == 0 || !w.isThere(it) {
        return Default::default();
    }
    let obj = &w[it];
    let (Some(physics), Some(ai)) = (obj.m_physics, obj.m_ai) else { return Default::default() };
    let Some(states) = w[ai].m_states else { return Default::default() };
    let (frame, k, mine) = (w.frame, perFrame(w.steps()), &w[states].m_inCrowd);
    let (gone, pos) = (&w[physics].m_vel, obj.getPosition());
    let since = |then: u32, count: i32| then + steps(w.steps(), count);
    // In the last frame
    let isOnWay = mine.onWay != 0 && mine.onWay + 1 >= frame;
    let getsOn = isOnWay && since(mine.nearestIn, GOING) + 1 > frame;
    let (goneX, goneY) = (gone.x * k, gone.y * k);
    let (goesX, goesY) = if getsOn { (mine.wishX, mine.wishY) } else { (goneX, goneY) };
    let isAsked = mine.askedIn != 0 && since(mine.askedIn, 20) >= frame;
    let mut is = standing.crowd as u32;
    for (bit, holds) in [(DEAD, obj.isEffectivelyDead()), (ON_WAY, isOnWay), (ASKED, isAsked), (ASIDE, mine.aside != Aside::Stands), (HIDES, isHiding(obj))] {
        is |= if holds { bit } else { 0 }
    }
    let heading = obj.getUnitDirectionVector2D();
    let shape = &obj.m_geometryInfo;
    let seen = Seen {
        x: pos.x,
        y: pos.y,
        z: pos.z,
        headX: heading.x,
        headY: heading.y,
        long: shape.m_majorRadius,
        wide: shape.m_minorRadius,
        goesX,
        goesY,
        goneX,
        goneY,
        farOff: mine.nearest,
        is,
        it: Some(it),
        target: w[ai].m_ignoreObstacleID,
        player: standing.player,
        crusher: standing.crusher,
        crushable: standing.crushable,
    };
    Known { seen, aside: (mine.asideX, mine.asideY), isBrief: isOnWay || isAsked }
}

/// What the loops ask of those who count, side by side
const FIELDS: usize = 12;
#[derive(Default)]
struct Near {
    /// From him to them
    dx: Vec<Real>,
    dy: Vec<Real>,
    headX: Vec<Real>,
    headY: Vec<Real>,
    long: Vec<Real>,
    wide: Vec<Real>,
    /// 1, or SHOULDER between two soldiers
    size: Vec<Real>,
    goesX: Vec<Real>,
    goesY: Vec<Real>,
    goneX: Vec<Real>,
    goneY: Vec<Real>,
    who: Vec<Seen>,
}
impl Near {
    fn clear(&mut self) {
        for column in [
            &mut self.dx,
            &mut self.dy,
            &mut self.headX,
            &mut self.headY,
            &mut self.long,
            &mut self.wide,
            &mut self.size,
            &mut self.goesX,
            &mut self.goesY,
            &mut self.goneX,
            &mut self.goneY,
        ] as [&mut Vec<Real>; FIELDS - 1]
        {
            column.clear()
        }
        self.who.clear()
    }
    fn push(&mut self, me: &Me, seen: &Seen) {
        let size = if me.is & seen.is & INFANTRY != 0 { SHOULDER } else { 1.0 };
        self.dx.push(seen.x - me.x);
        self.dy.push(seen.y - me.y);
        self.headX.push(seen.headX);
        self.headY.push(seen.headY);
        self.long.push(size * seen.long);
        self.wide.push(size * seen.wide);
        self.size.push(size);
        self.goesX.push(seen.goesX);
        self.goesY.push(seen.goesY);
        self.goneX.push(seen.goneX);
        self.goneY.push(seen.goneY);
        self.who.push(*seen)
    }
}
thread_local! {
    static NEAR: RefCell<Near> = RefCell::default();
}

/// Whose turn it is, as he is now
struct Me {
    it: Obj,
    states: Mine<AIStates>,
    x: Real,
    y: Real,
    z: Real,
    headX: Real,
    headY: Real,
    long: Real,
    wide: Real,
    reach: Real,
    is: u32,
    player: u8,
    crusher: u8,
    target: ObjectID,
    /// Who of them hides is seen by him all the same.
    friends: Players,
    viewer: Viewer,
}
impl Me {
    /// None if he is no part of the crowd, or stands nowhere.
    fn of(w: &W, this: Mine<AIUpdateInterface>) -> Option<Me> {
        let it = w.me().idx();
        let p = w.the::<PartitionManager>();
        if !p.isRegistered(it) {
            return None;
        }
        let (standing, obj) = (p.standing(it), &w[w.me()]);
        if standing.crowd & inCrowd::MEMBER == 0 {
            return None;
        }
        let (pos, head, shape) = (obj.getPosition(), obj.getUnitDirectionVector2D(), &obj.m_geometryInfo);
        let viewer = w.the::<Pathfinder>().m_known.viewerOf(Some(standing.player));
        let friends =
            if viewer == Viewer::Nobody { Players(u128::MAX) } else { w.the::<PlayerList>().alliesOf(standing.player) | Players::of(standing.player) };
        Some(Me {
            it,
            states: w.mine(w[this].m_states?),
            x: pos.x,
            y: pos.y,
            z: pos.z,
            headX: head.x,
            headY: head.y,
            long: shape.m_majorRadius,
            wide: shape.m_minorRadius,
            reach: larger(shape.m_boundingCircleRadius, shape.m_majorRadius),
            is: standing.crowd as u32,
            player: standing.player,
            crusher: standing.crusher,
            target: w[this].m_ignoreObstacleID,
            friends,
            viewer,
        })
    }
    fn isOther(&self, seen: &Seen) -> bool {
        seen.it != Some(self.it) && seen.is & DEAD == 0 && (seen.z - self.z).abs() <= HIGH && !self.isBlindTo(seen)
    }
    /// Somebody hides there, and they do not touch: he goes on as if nobody stood there. Since the repairs of number 9.
    fn isBlindTo(&self, seen: &Seen) -> bool {
        seen.is & HIDES != 0 && !self.friends.has(seen.player) && {
            let (dx, dy, near) = (seen.x - self.x, seen.y - self.y, self.wide + seen.wide);
            dx * dx + dy * dy > near * near
        }
    }
}

/// Can somebody like him be there, as far as the ground goes?
fn isOpen(w: &W, this: Mine<AIUpdateInterface>, me: &Me, x: Real, y: Real) -> bool {
    let pf = w.the::<Pathfinder>();
    if !pf.m_isMapReady {
        return true;
    }
    let Some(set) = w[this].m_locomotorSet.map(|set| w.mine(set)) else { return false };
    let cellOf = |at: Real| REAL_TO_INT_FLOOR(at / PATHFIND_CELL_SIZE_F);
    let cell = pf.getCell(w[w.me()].m_layer, cellOf(x), cellOf(y));
    pf.m_known.of(&pf.m_cells, me.viewer).validMovementPosition(me.crusher > 0, w[set].m_validLocomotorSurfaces as u32, cell, ObjectID::INVALID_ID)
}

/// On its way to `goal` a unit goes around whoever stands or drives there. `goal` becomes the point to drive to now, and the answer is how fast: `speed`, or less when somebody is in front of it. `left` is how far it has to go.
pub fn steer(w: &mut W, this: Mine<AIUpdateInterface>, goal: &mut Coord3D, left: Real, speed: Real) -> Option<Real> {
    let me = Me::of(w, this)?;
    let k = perFrame(w.steps());
    let free = NEAR.with_borrow_mut(|near| steerAmong(w, this, &me, near, goal, left, speed * k)) / k;
    Some(smaller(free, speed))
}
fn steerAmong(w: &mut W, this: Mine<AIUpdateInterface>, me: &Me, near: &mut Near, goal: &mut Coord3D, left: Real, speed: Real) -> Real {
    let (now, perSecond, k) = (w.getFrame(), w.steps(), perFrame(w.steps()));
    let of = |count: i32| steps(perSecond, count);
    let mine = &mut w[me.states].m_inCrowd;
    let isNew = mine.onWay == 0 || mine.onWay + 1 < now;
    // Who has waited for another way for a moment is still where he was barred.
    let begins = mine.onWay == 0 || mine.onWay + of(GOING) < now;
    if begins || left < mine.nearest - 4.0 || left > mine.nearest + 60.0 {
        (mine.nearest, mine.nearestIn) = (left, now)
    }
    mine.onWay = now;
    mine.aside = Aside::Stands;
    if mine.aimUntil > now && !isNew {
        if mine.turn != 0 {
            (goal.x, goal.y) = (me.x + mine.aimX, me.y + mine.aimY)
        }
        return smaller(speed, mine.aimSpeed);
    }
    mine.isBehind = false;
    let (mut wayX, mut wayY) = (goal.x - me.x, goal.y - me.y);
    let distance = (wayX * wayX + wayY * wayY).sqrt();
    if distance < 0.5 {
        return speed;
    }
    wayX /= distance;
    wayY /= distance;
    (mine.wishX, mine.wishY) = (wayX * speed, wayY * speed);
    let isLate = |frames: i32| mine.nearestIn + of(frames) < now;
    let hasNotGotOn = isLate(30);
    let (isLocked, isBarredFor) = (isLate(LOCKED), isLate(BARRED));
    if isLocked && (left > SIEGE || !w[this].m_isAttackPath) {
        w[me.states].m_inCrowd.through = now + of(THROUGH)
    }
    // Who attacks, too: he has a place of his own to shoot from, or he would have no way.
    if isBarredFor {
        w[me.states].m_inCrowd.past = now + of(PAST)
    }
    let mine = &w[me.states].m_inCrowd;
    let (isLocked, goesPast, farOff, lastTurn) = (mine.through > now, mine.past > now, mine.nearest, mine.turn);

    // Who counts
    let (crowd, p) = (&w.the::<Large>().crowd, w.the::<PartitionManager>());
    let isInfantry = me.is & INFANTRY != 0;
    let goesThrough = ai::goesThroughOthers(w, this);
    let hasTarget = me.target != ObjectID::INVALID_ID;
    let isAtDoor = isInfantry && left < AT_DOOR && hasTarget && w[this].isInState(AIStateType::AI_ENTER);
    near.clear();
    crowd.look(p, me.x, me.y, me.reach + smaller(LOOK_MOST, LOOK + speed * AHEAD / 2.0), |seen, _| {
        if !me.isOther(seen) || me.is & seen.is & SWARMS != 0 || goesThrough && seen.is & ON_WAY == 0 {
            return;
        }
        let Some(other) = seen.it else { return };
        if isLocked && letsThrough(w, me, farOff, seen, other)
            || goesPast && seen.is & ON_WAY == 0 && Object::getRelationship(w, me.it, other) != Relationship::ENEMIES
        {
            return;
        }
        // Whoever can be run over is no obstacle.
        let canBe = me.crusher > seen.crushable || me.crusher > 0 && seen.is & inCrowd::SQUISHABLE as u32 != 0;
        if canBe && me.player != seen.player && Object::canCrushOrSquish(w, me.it, other, CrushSquishTestType::TEST_CRUSH_OR_SQUISH) {
            return;
        }
        // Those who get into the same thing do not wait for each other at its door.
        if hasTarget && (w.getID(other) == me.target || isAtDoor && seen.is & INFANTRY != 0 && seen.target == me.target) {
            return;
        }
        near.push(me, seen)
    });
    if near.who.is_empty() {
        w[me.states].m_inCrowd.turn = 0;
        return speed;
    }

    // How long each direction stays free
    let side = if lastTurn == 0 { 0 } else { 2 - (lastTurn & 1) };
    let (mut best, mut bestValue, mut bestTime) = (0, -1.0, 0.0);
    // Whoever bars the straight way stands and has no way to go. And it is a soldier whom a vehicle bars.
    let (mut isBarred, mut isBehindVehicle) = (false, false);
    for turn in 0..if left < AT_GOAL { 1 } else { TURNS } {
        let (cos, sin) = (TURN_COS[turn], TURN_SIN[turn]);
        let (x1, y1) = (wayX * cos - wayY * sin, wayX * sin + wayY * cos);
        let extra = if turn > 0 && side != 0 && 2 - (turn as u8 & 1) == side { SAME_SIDE } else { 0.0 };
        if 1.0 - TURN_COST[turn] + extra <= bestValue {
            continue;
        }
        let (time, by) = freeTime(near, me, (x1, y1), left, speed);
        if turn == 0 {
            isBarred = by.is_some_and(|by| near.who[by].is & ON_WAY == 0);
            isBehindVehicle = isInfantry && by.is_some_and(|by| near.who[by].is & (ON_WAY | INFANTRY) == 0)
        }
        let value = time / AHEAD - TURN_COST[turn] + extra;
        if value <= bestValue || turn > 0 && !isOpen(w, this, me, me.x + x1 * (me.long + 12.0), me.y + y1 * (me.long + 12.0)) {
            continue;
        }
        (best, bestValue, bestTime) = (turn, value, time);
        if turn == 0 && time == AHEAD {
            break;
        }
    }
    let mut free = speed;
    // Who is in front of it now, wherever it wants to go
    let (x1, y1) = (me.headX, me.headY);
    let closes = (1.0 - eachStep(w, 0.85)) * k;
    for i in 0..near.who.len() {
        let (dx, dy, size) = (near.dx[i], near.dy[i], near.size[i]);
        let along = dx * x1 + dy * y1;
        if along <= 0.0 {
            continue;
        }
        let (facing, aside) = ((near.headX[i] * x1 + near.headY[i] * y1).abs(), (near.headX[i] * y1 - near.headY[i] * x1).abs());
        if (dx * y1 - dy * x1).abs() >= size * me.wide + near.long[i] * aside + near.wide[i] * facing {
            continue;
        }
        let gap = along - size * (me.long + MARGIN) - near.long[i] * facing - near.wide[i] * aside;
        if gap >= left {
            continue;
        }
        // Whoever is behind falls back until they no longer touch.
        let ahead = larger(0.0, near.goneX[i] * x1 + near.goneY[i] * y1);
        free = smaller(free, if gap > 0.0 { ahead + gap * closes } else { ahead * larger(0.5, 1.0 + gap * 0.1) })
    }
    if bestTime == 0.0 && free > 0.1 && left >= AT_GOAL {
        free = 0.1
    }
    if bestTime < 20.0 || best > 4 || isBarred && hasNotGotOn {
        askToPass(w, me, near, (wayX, wayY), left, hasNotGotOn)
    }
    let (id, squeezes) = (w.number(me.it), w[this].m_isAttackPath && w.repairs() >= 6);
    let mine = &mut w[me.states].m_inCrowd;
    (mine.turn, mine.isBehind) = (best as u8, isBarred);
    // In the original soldiers walk through what stands there. Here whoever goes to attack looks for a way around it for a second, and goes past it then: his own tanks shoot from farther away than he.
    if isBehindVehicle && hasNotGotOn && squeezes {
        mine.past = now + of(PAST)
    }
    if best != 0 {
        let (cos, sin) = (TURN_COS[best], TURN_SIN[best]);
        let far = larger(40.0, smaller(distance, 60.0));
        (mine.aimX, mine.aimY) = ((wayX * cos - wayY * sin) * far, (wayX * sin + wayY * cos) * far);
        (goal.x, goal.y) = (me.x + mine.aimX, me.y + mine.aimY)
    }
    // This holds for two frames, and for four when it stands and waits. Not all look in the same one.
    mine.aimSpeed = if free < speed { free } else { FAST_AS_POSSIBLE };
    mine.aimUntil = now + of(if free == 0.0 { 4 } else { 2 }) - if isNew { id % of(2) } else { 0 };
    free
}

/// How many frames he can go this way until he meets somebody, AHEAD at most, and whom he meets first
fn freeTime(near: &Near, me: &Me, (x1, y1): (Real, Real), left: Real, speed: Real) -> (Real, Option<usize>) {
    let count = near.who.len();
    let (dx, dy, headX, headY) = (&near.dx[..count], &near.dy[..count], &near.headX[..count], &near.headY[..count]);
    let (long, wide, size) = (&near.long[..count], &near.wide[..count], &near.size[..count]);
    let (goesX, goesY) = (&near.goesX[..count], &near.goesY[..count]);
    let (mut time, mut by) = (AHEAD, None);
    for i in 0..count {
        let along = dx[i] * x1 + dy[i] * y1;
        if along <= 0.0 {
            continue;
        }
        let across = (dx[i] * y1 - dy[i] * x1).abs();
        let (facing, aside) = ((headX[i] * x1 + headY[i] * y1).abs(), (headX[i] * y1 - headY[i] * x1).abs());
        if across >= size[i] * (me.wide + MARGIN) + long[i] * aside + wide[i] * facing {
            continue;
        }
        let closing = speed - goesX[i] * x1 - goesY[i] * y1;
        if closing <= 0.02 {
            continue;
        }
        let gap = along - size[i] * (me.long + MARGIN) - long[i] * facing - wide[i] * aside;
        if gap >= left {
            continue; // He stops before.
        }
        let free = if gap <= 0.0 { 0.0 } else { gap / closing };
        if free < time {
            (time, by) = (free, Some(i))
        }
        if time == 0.0 {
            break;
        }
    }
    (time, by)
}

/// LOCKED: is the other one on his way, too, and is it I who goes first?
fn letsThrough(w: &W, me: &Me, farOff: Real, seen: &Seen, other: Obj) -> bool {
    if seen.is & ON_WAY == 0 || seen.farOff < farOff || seen.farOff == farOff && w.number(other) < w.number(me.it) {
        return false;
    }
    me.player == seen.player || Object::getRelationship(w, me.it, other) == Relationship::ALLIES
}

/// Who stands in the way and has nothing to do shall let him pass.
fn askToPass(w: &mut W, me: &Me, near: &Near, (wayX, wayY): (Real, Real), left: Real, hasNotGotOn: bool) {
    for seen in &near.who {
        if seen.player != me.player || seen.is & (ON_WAY | ASKED) != 0 {
            continue;
        }
        let (dx, dy) = (seen.x - me.x, seen.y - me.y);
        let along = dx * wayX + dy * wayY;
        // A soldier goes around a tank, unless he has not got on for a while.
        if along <= 0.0 || me.is & INFANTRY != 0 && seen.is & INFANTRY == 0 && !hasNotGotOn {
            continue;
        }
        let across = dy * wayX - dx * wayY;
        let (facing, aside) = ((seen.headX * wayX + seen.headY * wayY).abs(), (seen.headX * wayY - seen.headY * wayX).abs());
        // Only who really stands before the goal
        if along - me.long - seen.long * facing - seen.wide * aside > smaller(left - 2.0 * MARGIN, 45.0) {
            continue;
        }
        let need = me.wide + seen.long * aside + seen.wide * facing + 2.0 * MARGIN;
        let Some(other) = seen.it.filter(|_| across.abs() < need) else { continue };
        let ask = Ask { way: (wayX, wayY), across, need, reach: me.reach };
        w.tell(rank::ORDER, other, move |w| letPass(w, &ask))
    }
}
struct Ask {
    /// Where he who asks wants to go
    way: (Real, Real),
    /// How far beside his way the other one stands, and how far he has to
    across: Real,
    need: Real,
    reach: Real,
}
/// Of the one who is asked
fn letPass(w: &mut W, ask: &Ask) {
    let Some(this) = w[w.me()].m_ai.map(|ai| w.mine(ai)) else { return };
    let Some(me) = Me::of(w, this) else { return };
    let (now, soon) = (w.getFrame(), frames(w, 20));
    let mine = &mut w[me.states].m_inCrowd;
    if mine.askedIn != 0 && mine.askedIn + soon > now {
        return;
    }
    mine.askedIn = now;
    if !AIInterface::isIdle(w, this.idx()) {
        return;
    }
    // To the side on which he stands already, or else to the other one. When neighbours stand there, out of their row and to the side.
    let (wayX, wayY) = ask.way;
    let side = if ask.across > 0.0 || ask.across == 0.0 && w.number(me.it) & 1 == 0 { 1.0 } else { -1.0 };
    let out = ask.reach + 2.0 * me.reach + MARGIN;
    for (side, on) in [(side, 0.0), (-side, 0.0), (side, out), (-side, out), (side, -out), (-side, -out)] {
        let to = side * ask.need - ask.across;
        let (toX, toY) = (me.x - wayY * to + wayX * on, me.y + wayX * to + wayY * on);
        if !isFree(w, this, &me, toX, toY) {
            continue;
        }
        let mine = &mut w[me.states].m_inCrowd;
        if mine.aside == Aside::Stands {
            (mine.homeX, mine.homeY) = (me.x, me.y)
        }
        (mine.aside, mine.asideX, mine.asideY) = (Aside::Goes, toX, toY);
        return AIUpdateInterface::wakeUpNow(w, this);
    }
}

/// Can he stand there, beside all that do not move?
fn isFree(w: &W, this: Mine<AIUpdateInterface>, me: &Me, x: Real, y: Real) -> bool {
    isOpen(w, this, me, x, y) && isApart(w, me, x, y)
}
fn isApart(w: &W, me: &Me, x: Real, y: Real) -> bool {
    let (crowd, p) = (&w.the::<Large>().crowd, w.the::<PartitionManager>());
    let mut isApart = true;
    crowd.look(p, x, y, me.wide + MARGIN + LOOK, |seen, to| {
        if seen.it == Some(me.it) || seen.is & DEAD != 0 || me.isBlindTo(seen) {
            return;
        }
        let apart = me.wide + seen.wide + MARGIN;
        let isNear = |atX: Real, atY: Real| (atX - x) * (atX - x) + (atY - y) * (atY - y) < apart * apart;
        // Or he goes there himself.
        if isNear(seen.x, seen.y) || seen.is & ASIDE != 0 && isNear(to.0, to.1) {
            isApart = false
        }
    });
    isApart
}

/// A soldier who has come to the end of his way and stands in somebody goes on to the next free place: those who leave a transport all have the same goal. Not so who builds or carries supplies: he has work where he is.
pub fn settleDown(w: &mut W, this: Mine<AIUpdateInterface>) {
    let Some(me) = Me::of(w, this) else { return };
    if me.is & (INFANTRY | SWARMS | inCrowd::WORKS as u32) != INFANTRY || isApart(w, &me, me.x, me.y) {
        return;
    }
    // All who come to the same spot in one frame choose at the same time, each without the others: so the third of them, by their numbers, takes the third free place, and all count from the same one on.
    let (mut before, number) = (0, w.number(me.it));
    let mut first = number;
    w.the::<Large>().crowd.look(w.the::<PartitionManager>(), me.x, me.y, me.wide + MARGIN + LOOK, |seen, _| {
        let apart = me.wide + seen.wide + MARGIN;
        let isOnSpot = (seen.x - me.x) * (seen.x - me.x) + (seen.y - me.y) * (seen.y - me.y) < apart * apart;
        let settles = seen.is & (INFANTRY | SWARMS | DEAD | ASIDE | inCrowd::WORKS as u32) == INFANTRY;
        if let Some(other) = seen.it.filter(|_| isOnSpot && settles).map(|it| w.number(it)) {
            before += (other < number) as i32;
            first = first.min(other)
        }
    });
    let step = 2.0 * me.wide + 2.0 * MARGIN;
    for ring in 1..=3 {
        for turn in 0..8 * ring {
            // Who comes to a stand near by in the same step does not see where they go, so others begin elsewhere.
            let i = (turn + (first % 24) as i32) % (8 * ring);
            // Around the square, from its edge on, so that no angle has to be worked out
            let at = i % (2 * ring) - ring;
            let (x, y) = match i / (2 * ring) {
                0 => (at, -ring),
                1 => (ring, at),
                2 => (-at, ring),
                _ => (-ring, -at),
            };
            let (x, y) = (me.x + step * x as Real, me.y + step * y as Real);
            let isInTheOpen = [-SLIDES, SLIDES].iter().all(|dx| [-SLIDES, SLIDES].iter().all(|dy| isOpen(w, this, &me, x + dx, y + dy)));
            if isInTheOpen && isFree(w, this, &me, x, y) {
                before -= 1;
                if before >= 0 {
                    continue;
                }
                let now = w.getFrame();
                let mine = &mut w[me.states].m_inCrowd;
                (mine.aside, mine.askedIn) = (Aside::Goes, now);
                (mine.asideX, mine.asideY, mine.homeX, mine.homeY) = (x, y, x, y);
                return;
            }
        }
    }
}

/// For a unit without an order: the place to which it should go now to let somebody pass, or back again, and how fast. None if it can stay where it is.
pub fn placeAside(w: &mut W, this: Mine<AIUpdateInterface>, maxSpeed: Real) -> Option<(Coord3D, Real)> {
    let me = Me::of(w, this)?;
    let now = w.getFrame();
    let (long, soon, second) = (frames(w, 600), frames(w, 150), frames(w, 60));
    let mine = &w[me.states].m_inCrowd;
    if mine.aside == Aside::Stands {
        return None;
    }
    let (dx, dy) = (mine.asideX - me.x, mine.asideY - me.y);
    if dx * dx + dy * dy < 9.0 || mine.askedIn + soon < now {
        if mine.aside == Aside::Returns {
            w[me.states].m_inCrowd.aside = Aside::Stands;
            return None;
        }
        if mine.askedIn + second > now {
            return None;
        }
        let isFree = isFree(w, this, &me, mine.homeX, mine.homeY);
        let hasSettled = (mine.asideX, mine.asideY) == (mine.homeX, mine.homeY);
        if !isFree && hasSettled && !isApart(w, &me, me.x, me.y) {
            // Two from different spots have chosen the same place.
            settleDown(w, this);
            if w[me.states].m_inCrowd.askedIn == now {
                return None;
            }
        }
        let mine = &mut w[me.states].m_inCrowd;
        if !isFree {
            if mine.askedIn + long < now {
                mine.aside = Aside::Stands
            }
            return None;
        }
        (mine.aside, mine.askedIn) = (Aside::Returns, now);
        (mine.asideX, mine.asideY) = (mine.homeX, mine.homeY)
    }
    let mine = &w[me.states].m_inCrowd;
    let k = perFrame(w.steps());
    Some((Coord3D { x: mine.asideX, y: mine.asideY, z: me.z }, paceAside(w, &me, maxSpeed * k) / k))
}
/// How fast a unit that moves aside may go without running into somebody in front of it, as at the end of `steer`
fn paceAside(w: &W, me: &Me, mut speed: Real) -> Real {
    let (x1, y1) = (me.headX, me.headY);
    let closes = (1.0 - eachStep(w, 0.85)) * perFrame(w.steps());
    w.the::<Large>().crowd.look(w.the::<PartitionManager>(), me.x, me.y, me.reach + LOOK, |seen, _| {
        let (dx, dy) = (seen.x - me.x, seen.y - me.y);
        let along = dx * x1 + dy * y1;
        // Two who stand in one another go apart, and do not each wait for the other.
        if !me.isOther(seen) || along <= 0.0 || dx * dx + dy * dy < me.wide * me.wide {
            return;
        }
        let (facing, aside) = ((seen.headX * x1 + seen.headY * y1).abs(), (seen.headX * y1 - seen.headY * x1).abs());
        let size = if me.is & seen.is & INFANTRY != 0 { SHOULDER } else { 1.0 };
        if (dx * y1 - dy * x1).abs() >= size * (me.wide + seen.long * aside + seen.wide * facing) {
            return;
        }
        let gap = along - size * (me.long + seen.long * facing + seen.wide * aside);
        speed = smaller(speed, larger(0.0, seen.goneX * x1 + seen.goneY * y1) + larger(0.0, gap * closes))
    });
    speed
}
pub fn isAside(w: &W, this: Mine<AIUpdateInterface>) -> bool {
    w[this].m_states.is_some_and(|states| w[w.mine(states)].m_inCrowd.aside != Aside::Stands)
}

/// It has not come nearer for two seconds, and that is not since it waits in a queue.
pub fn isBarred(w: &W, this: Mine<AIUpdateInterface>) -> bool {
    let now = w.getFrame();
    if Me::of(w, this).is_none() {
        return w[this].m_blockedFrames as u32 > frames(w, 60);
    }
    w[this].m_states.is_some_and(|states| {
        let mine = &w[w.mine(states)].m_inCrowd;
        mine.isBehind && mine.onWay + 1 >= now && mine.nearestIn + frames(w, 60) < now
    })
}

/// Shall a unit on its way stay where it is? The place is full: it has not come nearer for a while, and in front of it stands somebody of its own side who is not going anywhere. Near its own place always, and in a group anywhere at
/// the edge of the block.
pub fn isPlaceFull(w: &W, this: Mine<AIUpdateInterface>, goal: &Coord3D) -> bool {
    let Some(me) = Me::of(w, this) else { return false };
    let (now, mine) = (w.getFrame(), &w[me.states].m_inCrowd);
    if mine.onWay == 0 || mine.onWay + 1 < now || mine.nearestIn + frames(w, 45) > now {
        return false;
    }
    let order = w[this].m_largeOrder.as_ref().filter(|order| order.x == goal.x && order.y == goal.y);
    let within = 60.0 + order.map_or(0.0, |order| order.block as Real * PATHFIND_CELL_SIZE_F * 1.3);
    let (wayX, wayY) = (goal.x - me.x, goal.y - me.y);
    if wayX * wayX + wayY * wayY > within * within {
        return false;
    }
    let mut isFull = false;
    w.the::<Large>().crowd.look(w.the::<PartitionManager>(), me.x, me.y, me.reach + 12.0, |seen, _| {
        let stands = seen.it != Some(me.it) && seen.player == me.player && seen.is & (ON_WAY | DEAD) == 0;
        isFull |= stands && (seen.x - me.x) * wayX + (seen.y - me.y) * wayY > 0.0
    });
    isFull
}
const _: () = assert!(size_of::<Seen>() == 64);
