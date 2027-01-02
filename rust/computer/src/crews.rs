//! Not in the original: the hand of a computer player of the level Brutal in a fight: who reaches farther than those before him and drives faster keeps his distance. He stands where he reaches them and they do not reach him, goes back as they
//! come, and shoots on; all of them shoot at one, and who is badly hurt stays behind the others.
//!
//! It knows no kind by its name: who is led so follows from weapons, also those of whoever shoots out of a vehicle, from speed and size. Each second each of them looks at some places around him and takes the one at which he does most harm for
//! what he risks there. It is one order a second to each, as a hand could give it, and of the others it knows only whom one of its own sees now.

use crate::brutal::{costOf, within};
use crate::rides::crewOf;
use crate::troops::healthOf;
use crate::worth::{Fighter, fighter, isSoldierKind};
use crate::*;
use math::trig::{Cos, Sin, Sqrt};
use members::members;

/// Who is so far away from one of its own can be in the fight within some seconds.
const IN_SIGHT: Real = 480.0;
/// Who stands so near to another one is led together with him.
const BESIDE: Real = 200.0;
/// Directions in which it looks
const WAYS: usize = 16;
/// How far, in seconds of its way
const LONG: [Real; 4] = [0.3, 0.6, 0.9, 1.3];

/// Each kind once, as he fights out of a vehicle
#[derive(Default)]
struct Kinds(Vec<(ThingTemplateRef, Fighter, Real)>);
impl Kinds {
    fn of(&mut self, w: &W, thing: ThingTemplateRef) -> usize {
        self.0.iter().position(|(other, ..)| *other == thing).unwrap_or_else(|| {
            self.0.push((thing, fighter(w, thing).riding(), rules(w).thing(thing).m_geometryInfo.getBoundingCircleRadius()));
            self.0.len() - 1
        })
    }
}
struct Foe {
    obj: Obj,
    id: ObjectID,
    kind: usize,
    at: Coord3D,
    /// How he moves, in a second
    goes: (Real, Real),
    /// What he is worth, and what is left of his health
    worth: Real,
    health: Real,
}
/// One of its own, and each of the others for him: what he takes of him in a second, and from how far, between their middles; and the same the other way
struct One {
    obj: Obj,
    id: ObjectID,
    at: Coord3D,
    speed: Real,
    cost: Real,
    health: Real,
    /// Who sits inside shoots while it drives.
    hasCrew: bool,
    /// He has something in the barrel.
    isLoaded: bool,
    takes: Vec<(Real, Real)>,
    risks: Vec<(Real, Real)>,
    /// How far his own weapon reaches: for that he has to stand.
    own: Vec<Real>,
}
fn far(a: &Coord3D, x: Real, y: Real) -> Real {
    Sqrt((a.x - x) * (a.x - x) + (a.y - y) * (a.y - y))
}

#[members(Handles)]
impl AISkirmishPlayer {
    /// Those whom it leads so in this second. Nobody else gives them an order then.
    pub(crate) fn lead(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let before = std::mem::take(&mut w[this].m_brutal.m_hands);
        if ways::HAND() <= 0.0 {
            return;
        }
        let mut kinds = Kinds::default();
        let foes = foesInSight(w, this, &mut kinds);
        let soldiers = Self::soldiers(w, w[this].m_player).into_iter().filter(|it| !Self::isUnseen(w, this, w.getID(*it)));
        let units: Vec<One> = soldiers.filter_map(|it| One::of(w, this, it, &foes, &mut kinds)).collect();
        let wasLed = |id: ObjectID| before.iter().find(|(it, _)| *it == id);
        let all: Vec<One> = units.into_iter().filter(|it| it.keepsAway(&foes, &kinds, wasLed(it.id).is_some())).collect();
        // Who is led does nothing by himself: else a unit of a computer goes for whoever comes near.
        for (id, _) in before.iter().filter(|(id, _)| !all.iter().any(|it| it.id == *id)) {
            Self::setAttitude(w, *id, AttitudeType::AI_NORMAL)
        }
        for it in &all {
            Self::setAttitude(w, it.id, AttitudeType::AI_PASSIVE)
        }
        let mut hands = Vec::new();
        for group in groupsOf(all) {
            leadGroup(w, &group, &foes, &kinds, |id| wasLed(id).map(|(_, whom)| *whom), &mut hands)
        }
        hands.sort_by_key(|(id, _)| *id);
        w[this].m_brutal.m_hands = hands
    }
    fn setAttitude(w: &mut Now, id: ObjectID, attitude: AttitudeType) {
        if let Some(ai) = w.findObjectByID(id).and_then(|it| w[it].m_ai) {
            w[ai].m_attitude = attitude
        }
    }
    pub(crate) fn isLed(w: &W, this: Idx<AISkirmishPlayer>, id: ObjectID) -> bool {
        w[this].m_brutal.m_hands.iter().any(|(it, _)| *it == id)
    }
}
/// One group's next second: at most two orders, each to some of them: shoot at this one, or all of you so far in this direction. That each keeps his place among the others is what an order to a formation does.
fn leadGroup(w: &mut Now, group: &[One], foes: &[Foe], kinds: &Kinds, before: impl Fn(ObjectID) -> Option<ObjectID>, hands: &mut Vec<(ObjectID, ObjectID)>) {
    // So many of them stand where each of the others could hit them: he hits only one of them.
    let share: Vec<Real> = (0..foes.len())
        .map(|f| group.iter().filter(|it| it.risks[f].0 > 0.0 && far(&foes[f].at, it.at.x, it.at.y) < it.risks[f].1 + 40.0).count().max(1) as Real)
        .collect();
    let target = preyOf(group, foes, before(group[0].id));
    let plans: Vec<Plan> = group.iter().map(|one| Plan::of(one, foes, kinds, &share, target)).collect();
    hands.extend(group.iter().map(|one| (one.id, target.map_or(ObjectID::INVALID_ID, |f| foes[f].id))));
    let mut left: Vec<usize> = (0..group.len()).collect();
    let mut acts = ways::HAND_ACTS() as i32;
    if let Some(f) = target {
        let shoots: Vec<usize> = left.iter().copied().filter(|i| plans[*i].mayShoot(f)).collect();
        let others: Vec<Obj> = shoots.iter().map(|i| group[*i].obj).filter(|it| w[*it].m_ai.is_some_and(|ai| w[ai].m_currentVictimID != foes[f].id)).collect();
        if !others.is_empty() {
            acts -= 1;
            AIGroup_groupAttackObject(w, &others, foes[f].obj, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_SCRIPT)
        }
        left.retain(|i| !shoots.contains(i))
    }
    let speed = group.iter().map(|it| it.speed).fold(1000.0, |least: Real, it| if it < least { it } else { least });
    let mut ways: Vec<(Real, Real)> = Vec::with_capacity(WAYS * LONG.len());
    for i in 0..WAYS {
        let angle = i as Real * std::f32::consts::TAU / WAYS as Real;
        ways.extend(LONG.map(|long| (Cos(angle) * speed * long, Sin(angle) * speed * long)))
    }
    // What each of them gains by each of these ways over what he does now
    let gains: Vec<Vec<Real>> = left
        .iter()
        .map(|&i| {
            let now = plans[i].value(onHisWay(w, &group[i]));
            ways.iter().map(|way| larger(plans[i].value(*way) - now, 0.0)).collect()
        })
        .collect();
    let mut waits = vec![true; left.len()];
    while acts > 0 {
        acts -= 1;
        let sum = |d: usize| (0..left.len()).filter(|i| waits[*i]).map(|i| gains[i][d]).sum::<Real>();
        let mut best: Vec<(Real, usize)> = (0..ways.len()).map(|d| (sum(d), d)).filter(|(sum, _)| *sum > ways::MOVES()).collect();
        best.sort_by(|a, b| b.0.total_cmp(&a.0));
        let goes = |w: &Now, d: usize| -> Vec<usize> {
            let to = |one: &One| Coord3D { x: one.at.x + ways[d].0, y: one.at.y + ways[d].1, z: 0.0 };
            (0..left.len())
                .filter(|i| waits[*i] && gains[*i][d] > 0.0)
                .filter(|i| Pathfinder_isQuickPathAvailable(w, group[left[*i]].obj, &to(&group[left[*i]])))
                .collect()
        };
        // The best one that most of them can go
        let Some((d, who)) = best.iter().take(8).map(|(_, d)| (*d, goes(w, *d))).max_by(|a, b| {
            let worth = |it: &(usize, Vec<usize>)| it.1.iter().map(|i| gains[*i][it.0]).sum::<Real>();
            worth(a).total_cmp(&worth(b))
        }) else {
            break;
        };
        if who.is_empty() {
            break;
        }
        for i in who {
            waits[i] = false;
            let one = &group[left[i]];
            let m_pos = Coord3D { x: one.at.x + ways[d].0, y: one.at.y + ways[d].1, z: 0.0 };
            // An order from the AI to one who shoots holds only until he is there: then he goes back to whom he shot at.
            order(w, one.obj, AICommandParms { m_pos, ..AICommandParms::new(AICommandType::AICMD_MOVE_TO_POSITION, CommandSourceType::CMD_FROM_SCRIPT) })
        }
    }
}
/// Whom one of its own sees now
fn foesInSight(w: &W, this: Idx<AISkirmishPlayer>, kinds: &mut Kinds) -> Vec<Foe> {
    let (now, steps) = (w.getFrame(), stepsPerSecond(w) as Real);
    let mut foes: Vec<Foe> = Vec::new();
    for it in w[this].m_brutal.m_known.iter().filter(|it| it.m_frame == now) {
        let (Some(obj), thing) = (w.findObjectByID(it.m_id), rules(w).thing(it.m_thing)) else { continue };
        let works = thing.isKindOf(KindOfType::KINDOF_DOZER) || thing.isKindOf(KindOfType::KINDOF_HARVESTER);
        let share = if isSoldierKind(thing) || thing.isKindOf(KindOfType::KINDOF_FS_BASE_DEFENSE) {
            1.0
        } else if works {
            0.7
        } else {
            0.05
        };
        let goes = w[obj].m_physics.map_or((0.0, 0.0), |it| (w[it].m_vel.x, w[it].m_vel.y));
        foes.push(Foe {
            obj,
            id: it.m_id,
            kind: kinds.of(w, it.m_thing),
            at: it.m_pos,
            goes: (goes.0 * steps, goes.1 * steps),
            worth: thing.m_buildCost as Real * share + 30.0,
            health: within(it.m_health, 0.05, 1.0),
        })
    }
    foes
}
impl One {
    /// What counts of him. None: he has something else to do, or nobody is near.
    fn of(w: &W, this: Idx<AISkirmishPlayer>, it: Obj, foes: &[Foe], kinds: &mut Kinds) -> Option<One> {
        let (id, at, brutal) = (w.getID(it), *w[it].getPosition(), &w[this].m_brutal);
        if brutal.m_patients.contains(&id) || brutal.m_scout == id || brutal.m_captures.iter().any(|it| it.m_id == id) {
            return None;
        }
        if !foes.iter().any(|foe| far(&foe.at, at.x, at.y) < IN_SIGHT) {
            return None;
        }
        let mine = kinds.of(w, w[it].m_template);
        let crew: Vec<usize> = crewOf(w, it).into_iter().map(|it| kinds.of(w, w[it].m_template)).collect();
        let (mut takes, mut risks, mut own) = (Vec::new(), Vec::new(), Vec::new());
        for foe in foes {
            let (me, him) = (&kinds.0[mine], &kinds.0[foe.kind]);
            let (bite, reach) = me.1.biteAndReach(w, &him.1);
            let (mut all, mut from) = (bite, reach + me.2 + him.2);
            own.push(from);
            if !crew.is_empty() {
                let (mut theirs, mut most) = (0.0, 0.0);
                for rider in &crew {
                    let rider = &kinds.0[*rider];
                    let (bite, reach) = rider.1.biteAndReach(w, &him.1);
                    theirs += bite;
                    if bite > 0.0 && reach + rider.2 + him.2 > most {
                        most = reach + rider.2 + him.2
                    }
                }
                // Whoever of the two does more says from where.
                if theirs > bite {
                    from = most
                }
                all += theirs
            }
            takes.push((all, from));
            let (bite, reach) = him.1.biteAndReach(w, &me.1);
            risks.push((bite, reach + me.2 + him.2))
        }
        let isLoaded = w[it].m_weaponSet.m_weapons.iter().flatten().any(|weapon| {
            let status = w[*weapon].statusAt(w.getFrame());
            status != WeaponStatus::RELOADING_CLIP && status != WeaponStatus::OUT_OF_AMMO
        });
        let cost = costOf(w, it) + crewOf(w, it).into_iter().map(|it| costOf(w, it)).sum::<Real>();
        let (health, hasCrew) = (healthOf(w, it), !crew.is_empty());
        Some(One { obj: it, id, at, speed: kinds.0[mine].1.speed, cost, health, hasCrew, isLoaded, takes, risks, own })
    }
    /// Most of those who could hurt him he reaches from where they do not reach him, and he is faster than they are.
    fn keepsAway(&self, foes: &[Foe], kinds: &Kinds, isLed: bool) -> bool {
        let it = self;
        let (mut all, mut beaten) = (0.0, 0.0);
        for (f, foe) in foes.iter().enumerate() {
            let (bite, reach) = it.risks[f];
            // From who stands for ever nobody has to keep away who reaches farther: he stands and shoots.
            if bite <= 0.0 || kinds.0[foe.kind].1.speed <= 0.0 || far(&foe.at, it.at.x, it.at.y) > IN_SIGHT {
                continue;
            }
            all += foe.worth;
            if it.takes[f].0 > 0.0 && it.takes[f].1 > reach + ways::LONGER() && it.speed > kinds.0[foe.kind].1.speed * 1.1 {
                beaten += foe.worth
            }
        }
        all > 0.0 && beaten > all * if isLed { 0.35 } else { 0.5 }
    }
}
/// Where he is told to go, seen from where he is
fn onHisWay(w: &W, it: &One) -> (Real, Real) {
    let Some(ai) = w[it.obj].m_ai.filter(|ai| !AIInterface::isIdle(w, *ai) && w[*ai].m_currentVictimID == ObjectID::INVALID_ID) else { return (0.0, 0.0) };
    let goal = w[ai].m_stateMachine.m_goalPosition;
    (goal.x - it.at.x, goal.y - it.at.y)
}
/// Who stands near to each other is led as one.
fn groupsOf(all: Vec<One>) -> Vec<Vec<One>> {
    let mut groups: Vec<Vec<One>> = Vec::new();
    for it in all {
        let (near, others): (Vec<_>, Vec<_>) = groups.into_iter().partition(|group| group.iter().any(|other| far(&other.at, it.at.x, it.at.y) < BESIDE));
        groups = others;
        let mut group: Vec<One> = near.into_iter().flatten().collect();
        group.push(it);
        group.sort_by_key(|it| it.id);
        groups.push(group)
    }
    groups
}
/// The one at whom a group shoots: whom it takes the most of for what is left of him, near it. It stays with him until he is gone.
fn preyOf(group: &[One], foes: &[Foe], before: Option<ObjectID>) -> Option<usize> {
    let mut best = None::<(usize, Real)>;
    for (f, foe) in foes.iter().enumerate() {
        let takes = |it: &One| {
            let (bite, reach) = it.takes[f];
            bite / (1.0 + within(far(&foe.at, it.at.x, it.at.y) - reach, 0.0, 1000.0) / 40.0)
        };
        let score = group.iter().map(takes).sum::<Real>() * foe.worth / foe.health * if before == Some(foe.id) { 1.4 } else { 1.0 };
        if score > best.map_or(0.0, |best| best.1) {
            best = Some((f, score))
        }
    }
    best.map(|(f, _)| f)
}
/// What one of them has to reckon with
struct Plan<'a> {
    it: &'a One,
    foes: &'a [Foe],
    share: &'a [Real],
    target: Option<usize>,
    /// How fast each of the others comes nearer: as he does now, and a little at least, since he can turn.
    comes: Vec<Real>,
    isHurt: bool,
}
impl<'a> Plan<'a> {
    fn of(it: &'a One, foes: &'a [Foe], kinds: &'a Kinds, share: &'a [Real], target: Option<usize>) -> Plan<'a> {
        let comes = |foe: &Foe| {
            let (dx, dy) = (it.at.x - foe.at.x, it.at.y - foe.at.y);
            let now = (foe.goes.0 * dx + foe.goes.1 * dy) / larger(Sqrt(dx * dx + dy * dy), 1.0);
            larger(now, ways::CHASE() * kinds.0[foe.kind].1.speed)
        };
        Plan { it, foes, share, target, comes: foes.iter().map(comes).collect(), isHurt: it.health < ways::LAST() }
    }
    /// What he takes and what he risks when he goes this way, in money a second, in the next two seconds
    fn value(&self, way: (Real, Real)) -> Real {
        let (it, long) = (self.it, larger(Sqrt(way.0 * way.0 + way.1 * way.1), 0.001));
        let after = |seconds: Real| {
            let part = within(it.speed * (seconds - 0.2) / long, 0.0, 1.0);
            self.worth(it.at.x + way.0 * part, it.at.y + way.1 * part, seconds)
        };
        after(1.0) + 0.5 * after(2.0) + self.pull(it.at.x + way.0, it.at.y + way.1)
    }
    fn worth(&self, x: Real, y: Real, after: Real) -> Real {
        let (it, mut gain, mut risk) = (self.it, 0.0, 0.0);
        for (f, foe) in self.foes.iter().enumerate() {
            let (bite, reach) = it.risks[f];
            let mut gap = far(&foe.at, x, y);
            let stands = if bite > 0.0 { reach * 0.9 } else { 1.0e9 };
            if gap > stands {
                gap = larger(gap - self.comes[f] * after, stands)
            }
            if bite > 0.0 {
                risk += bite * it.cost / self.share[f] * within((reach + ways::KEEP() - gap) / 20.0, 0.0, 1.0)
            }
            let (bite, reach) = it.takes[f];
            if bite > 0.0 {
                let much = bite * foe.worth * within((reach - gap) / 10.0, 0.0, 1.0) * if Some(f) == self.target { 1.0 } else { 0.6 };
                gain = larger(gain, much)
            }
        }
        if !it.hasCrew && !it.isLoaded {
            gain *= 0.3
        }
        gain - risk * ways::DARE() * if self.isHurt { 4.0 } else { 1.0 }
    }
    /// From too far away for all this he goes nearer, and who is hurt goes away.
    fn pull(&self, x: Real, y: Real) -> Real {
        let Some(f) = self.target else { return 0.0 };
        -ways::PULL() * within(far(&self.foes[f].at, x, y) - self.it.takes[f].1, 0.0, 400.0) * if self.isHurt { -1.0 } else { 1.0 }
    }
    /// For his own weapon he has to stand, and the order to shoot takes him near enough for it: only where nobody hits him there.
    fn mayShoot(&self, f: usize) -> bool {
        let (it, at) = (self.it, &self.foes[f].at);
        if self.isHurt || !it.hasCrew && !it.isLoaded {
            return false;
        }
        let (gap, stands) = (far(at, it.at.x, it.at.y), it.own[f] * 0.9);
        let part = if gap > stands { (gap - stands) / gap } else { 0.0 };
        let (x, y) = (it.at.x + (at.x - it.at.x) * part, it.at.y + (at.y - it.at.y) * part);
        let long = gap * part / larger(it.speed, 1.0) + 1.0;
        let isOut = |f: usize| it.risks[f].0 <= 0.0 || far(&self.foes[f].at, x, y) - self.comes[f] * long > it.risks[f].1 + ways::KEEP();
        long < 4.0 && (0..self.foes.len()).all(isOut)
    }
}
fn larger(a: Real, b: Real) -> Real {
    if a > b { a } else { b }
}
