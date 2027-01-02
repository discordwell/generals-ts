//! Not in the original: how a computer player of the level Brutal uses somebody who works unseen. Who hides by nature and can lay a charge beside a building goes alone for what an enemy lives on: where nobody stands who finds the hidden, as far as
//! it knows, round those who do, one building after the other. Who has been found and is shot at goes off and lies low for a while.

use crate::brutal::{Buy, within};
use crate::known::isKnownAs;
use crate::troops::{leaveFor, within2D};
use crate::worth::isSoldierKind;
use crate::*;
use math::trig::Sqrt;
use members::members;

/// So much farther than somebody finds the hidden he keeps away from him.
const KEEPS_AWAY: Real = 40.0;
/// Who finds the hidden and moves was there so many seconds ago, and may be still.
const STILL_THERE: i32 = 20;
/// Seconds in which he lies low after somebody has shot at him, and how far he goes for it
const LIES_LOW: i32 = 8;
const GOES_OFF: Real = 250.0;
/// Seconds in which he leaves a building alone: where he was found on his way there, and where his charge burns
const LEFT_ALONE: i32 = 60;
const BURNS: i32 = 25;
/// So near to a charge of his own he does nothing while it burns, and waits nowhere.
const BURSTS: Real = 120.0;
/// While he is at work he can be seen, and who needs more seconds for it does not come away: in matches most of those were found.
const IN_SIGHT: i32 = 8;
/// How little the way counts when he chooses
const NEAR: Real = 800.0;
/// All around
const SIDES: [(Real, Real); 8] = [(1.0, 0.0), (0.7, 0.7), (0.7, -0.7), (0.0, 1.0), (0.0, -1.0), (-0.7, 0.7), (-0.7, -0.7), (-1.0, 0.0)];
/// So far aside he goes round somebody who would find him.
const ASIDE: [Real; 6] = [300.0, -300.0, 600.0, -600.0, 1000.0, -1000.0];

/// By what he lays a charge, and for how many steps he is at it
#[derive(Clone, Copy)]
pub struct Work {
    power: SpecialPowerTemplateRef,
    takes: u32,
}
/// Somebody who finds the hidden, where he is as far as it knows, and how far he looks
pub struct Lookout {
    at: Coord3D,
    range: Real,
}
/// A building to work at, and the way there
pub struct Job {
    target: ObjectID,
    at: Coord3D,
    way: Vec<Coord3D>,
}

/// Does one of this kind hide by nature, and can he lay charges that go off by themselves, and is he quick at it?
fn workOf(w: &W, thing: ThingTemplateRef) -> Option<Work> {
    let (thing, datas) = (rules(w).thing(thing), &rules(w).moduleDatas);
    let hides = thing.m_behaviorModuleInfo.iter().filter_map(|module| datas.find::<StealthUpdateModuleData>(module.data)).any(|it| it.m_innateStealth);
    if !hides || !thing.isKindOf(KindOfType::KINDOF_INFANTRY) {
        return None;
    }
    let lays = |it: &&SpecialAbilityUpdateModuleData| {
        it.m_specialPowerTemplate.is_some() && rules(w).specialPower(it.m_specialPowerTemplate).m_type == SpecialPowerType::SPECIAL_TIMED_CHARGES
    };
    let it = thing.m_behaviorModuleInfo.iter().filter_map(|module| datas.find::<SpecialAbilityUpdateModuleData>(module.data)).find(lays)?;
    let work = Work { power: it.m_specialPowerTemplate, takes: it.m_unpackTime + it.m_preparationFrames };
    (work.takes <= seconds(w, IN_SIGHT) as u32).then_some(work)
}
/// How far somebody of this kind finds the hidden. Some find mines alone.
fn finds(w: &W, thing: &ThingTemplate) -> Option<Real> {
    let all = thing.m_behaviorModuleInfo.iter().filter_map(|module| rules(w).moduleDatas.find::<StealthDetectorUpdateModuleData>(module.data));
    let ranges = all
        .filter(|it| !it.m_initiallyDisabled && !it.m_extraDetectKindof.any())
        .map(|it| if it.m_detectionRange > 0.0 { it.m_detectionRange } else { thing.m_visionRange });
    ranges.fold(None, |most: Option<Real>, it| Some(most.map_or(it, |most| if it > most { it } else { most })))
}
fn isHiddenAt(lookouts: &[Lookout], at: &Coord3D) -> bool {
    !lookouts.iter().any(|it| within2D(&it.at, at, it.range))
}
/// All the way there, but for where he is now
fn isHiddenOn(lookouts: &[Lookout], from: &Coord3D, to: &Coord3D) -> bool {
    let steps = (Sqrt(distSqr(from, to)) / 80.0) as i32 + 1;
    (1..=steps).all(|step| {
        let share = step as Real / steps as Real;
        let at = Coord3D { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, z: 0.0 };
        within2D(&at, from, 120.0) || isHiddenAt(lookouts, &at)
    })
}

#[members(WorksUnseen)]
impl AISkirmishPlayer {
    /// He works unseen: nobody else gives him an order.
    pub(crate) fn isUnseen(w: &W, this: Idx<AISkirmishPlayer>, id: ObjectID) -> bool {
        w[this].m_brutal.m_troops.iter().any(|troop| troop.m_duty == Duty::Unseen && troop.m_soldiers.contains(&id))
    }
    fn unseen(w: &W, this: Idx<AISkirmishPlayer>) -> Vec<Obj> {
        let isOne = |it: &Obj| !w[*it].isEffectivelyDead() && w[*it].m_containedBy.is_none() && workOf(w, w[*it].m_template).is_some();
        Player::objects(w, w[this].m_player).filter(isOne).collect()
    }
    /// One of its houses could train such a one if all stood that he needs, and enough is open to him by all that it has seen.
    pub(crate) fn hasWorkForUnseen(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> bool {
        if ways::UNSEEN() <= 0.0 || isManyPlayers(w) {
            return false;
        }
        let trains = |factory: &Obj| {
            let mut buttons =
                economy::buttonsOf(w, *factory).filter(|button| button.m_command == GUICommandType::GUI_COMMAND_UNIT_BUILD && button.m_thingTemplate.is_some());
            buttons.any(|button| workOf(w, button.m_thingTemplate).is_some())
        };
        standing.iter().copied().find(trains).is_some_and(|factory| Self::areEnough(w, this, factory))
    }
    fn areEnough(w: &Now, this: Idx<AISkirmishPlayer>, factory: Obj) -> bool {
        let houses = ways::UNSEEN_HOUSES() as usize;
        Self::jobsFor(w, this, w[factory].getPosition(), houses).len() >= houses
    }
    /// One more of them, if there are houses that he could get at
    pub(crate) fn wantOfUnseen(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> Option<Buy> {
        let minutes = w.getFrame() as Real / seconds(w, 60) as Real;
        let most = if isManyPlayers(w) { 0 } else { ways::UNSEEN() as usize };
        if most == 0 || minutes < ways::UNSEEN_FROM() || Self::unseen(w, this).len() >= most {
            return None;
        }
        let makers = standing.iter().filter_map(|it| economy::ProductionUpdate::of(w, *it));
        if makers.flat_map(|it| &w[it].m_productionQueue).any(|it| it.m_objectToProduce.is_some() && workOf(w, it.m_objectToProduce).is_some()) {
            return None;
        }
        let (factory, thing) = Self::cheapest(w, this, standing, |thing| workOf(w, thing).is_some())?;
        Self::areEnough(w, this, factory).then_some(Buy::Soldier(factory, thing))
    }
    fn lookouts(w: &W, this: Idx<AISkirmishPlayer>) -> Vec<Lookout> {
        let (now, long) = (w.getFrame(), seconds(w, STILL_THERE) as u32);
        let isThere = |it: &&Sighting| isKnownAs(w, it, KindOfType::KINDOF_STRUCTURE) || it.m_frame + long > now;
        let lookout = |it: &Sighting| finds(w, rules(w).thing(it.m_thing)).map(|range| Lookout { at: it.m_pos, range: range + KEEPS_AWAY });
        w[this].m_brutal.m_known.iter().filter(isThere).filter_map(lookout).collect()
    }
    /// What costs an enemy most, for the way there, of all that he can get at unseen: the first so many
    fn jobsFor(w: &W, this: Idx<AISkirmishPlayer>, from: &Coord3D, most: usize) -> Vec<Job> {
        let brutal = &w[this].m_brutal;
        let isOne = |it: &&Sighting| {
            isKnownAs(w, it, KindOfType::KINDOF_STRUCTURE)
                && !isKnownAs(w, it, KindOfType::KINDOF_FS_BASE_DEFENSE)
                && !brutal.m_visited.iter().any(|been| within2D(&been.m_pos, &it.m_pos, BURSTS))
        };
        let score = |it: &Sighting| Self::costsHim(w, it) / (NEAR + Sqrt(distSqr(&it.m_pos, from)));
        let mut all: Vec<(Real, &Sighting)> = brutal.m_known.iter().filter(isOne).map(|it| (score(it), it)).collect();
        all.sort_by(|a, b| b.0.total_cmp(&a.0));
        let lookouts = Self::lookouts(w, this);
        let job = |(_, it): (Real, &Sighting)| {
            let far = within(Sqrt(distSqr(from, &it.m_pos)), 1.0, Real::MAX);
            let (x, y) = ((from.x - it.m_pos.x) / far, (from.y - it.m_pos.y) / far);
            let at = Coord3D { z: 0.0, ..it.m_pos };
            if !isHiddenAt(&lookouts, &at) {
                return None;
            }
            if isHiddenOn(&lookouts, from, &at) {
                return Some(Job { target: it.m_id, at: it.m_pos, way: vec![at] });
            }
            ASIDE.iter().find_map(|aside| {
                let by = Coord3D { x: (from.x + at.x) * 0.5 - y * aside, y: (from.y + at.y) * 0.5 + x * aside, z: 0.0 };
                let isGood = isHiddenOn(&lookouts, from, &by) && isHiddenOn(&lookouts, &by, &at);
                isGood.then(|| Job { target: it.m_id, at: it.m_pos, way: vec![by, at] })
            })
        };
        all.into_iter().filter_map(job).take(most).collect()
    }
    /// The next second of each of them
    pub(crate) fn leadUnseen(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let most = if isManyPlayers(w) { 0 } else { ways::UNSEEN() as usize };
        if most == 0 {
            return;
        }
        let now = w.getFrame();
        w[this].m_brutal.m_visited.retain(|it| it.m_until > now);
        for it in Self::unseen(w, this) {
            let id = w.getID(it);
            let isHis = |troop: &Troop| troop.m_duty == Duty::Unseen && troop.m_soldiers.contains(&id);
            let Some(work) = workOf(w, w[it].m_template) else { continue };
            let troops = &w[this].m_brutal.m_troops;
            let i = match troops.iter().position(isHis) {
                Some(i) => i,
                // Of some there are whole armies: the others go with these.
                None if Self::isTaken(w, this, id) || troops.iter().filter(|it| it.m_duty == Duty::Unseen).count() >= most => continue,
                None if !SpecialPowerModule_isReady(w, it, work.power) => continue,
                None => {
                    w[this].m_brutal.m_troops.push(Troop { m_soldiers: vec![id], m_duty: Duty::Unseen, m_since: now, ..Default::default() });
                    w[this].m_brutal.m_troops.len() - 1
                }
            };
            let mut his = w[this].m_brutal.m_troops[i].clone();
            Self::leadOneUnseen(w, this, it, &work, &mut his);
            w[this].m_brutal.m_troops[i] = his
        }
    }
    fn leadOneUnseen(w: &mut Now, this: Idx<AISkirmishPlayer>, it: Obj, work: &Work, his: &mut Troop) {
        let (now, second, at) = (w.getFrame(), stepsPerSecond(w), *w[it].getPosition());
        let isHit =
            Object::getActiveBody(w, it).is_some_and(|body| w[body].m_lastDamageTimestamp != u32::MAX && w[body].m_lastDamageTimestamp + 2 * second > now);
        if his.m_isComingHome {
            his.m_isComingHome = now < his.m_since + seconds(w, LIES_LOW) as u32
        } else if isHit {
            if his.m_target != ObjectID::INVALID_ID {
                let m_until = now + seconds(w, LEFT_ALONE) as u32;
                w[this].m_brutal.m_visited.push(Visited { m_pos: his.m_goal, m_until })
            }
            (his.m_isComingHome, his.m_hasGathered, his.m_since, his.m_target) = (true, false, now, ObjectID::INVALID_ID);
            his.m_way.clear();
            let away = Self::awayFrom(w, this, &at);
            leaveFor(w, &[it], &away)
        } else if his.m_hasGathered && now < his.m_since + work.takes + second {
            // He is at work.
        } else if !his.m_way.is_empty() && !Self::isWayHidden(w, this, &at, &his.m_way) {
            // Somebody stands there of whom it did not know when he set out.
            match Self::jobsFor(w, this, &at, 1).pop() {
                Some(job) => Self::beginWay(w, it, job, his),
                None => {
                    (his.m_target, his.m_hasGathered) = (ObjectID::INVALID_ID, false);
                    his.m_way.clear();
                    leaveFor(w, &[it], &at)
                }
            }
        } else if let Some(next) = his.m_way.first().copied() {
            if within2D(&at, &next, 40.0) || isIdle(w, it) {
                his.m_way.remove(0);
                match his.m_way.first().copied() {
                    Some(next) => leaveFor(w, &[it], &next),
                    None => Self::beginWork(w, this, it, work, his),
                }
            }
        } else if let Some(job) = Self::jobsFor(w, this, &at, 1).pop() {
            Self::beginWay(w, it, job, his)
        } else {
            (his.m_target, his.m_hasGathered) = (ObjectID::INVALID_ID, false);
            let burns = w[this].m_brutal.m_visited.iter().map(|been| been.m_pos).find(|been| within2D(been, &at, BURSTS));
            if let Some(burns) = burns.filter(|_| isIdle(w, it)) {
                let (lookouts, map) = (Self::lookouts(w, this), TerrainLogic_getMaximumPathfindExtent(w));
                let beside = |(x, y): &(Real, Real)| Coord3D {
                    x: within(burns.x + GOES_OFF * x, map.lo.x + 30.0, map.hi.x - 30.0),
                    y: within(burns.y + GOES_OFF * y, map.lo.y + 30.0, map.hi.y - 30.0),
                    z: 0.0,
                };
                if let Some(to) = SIDES.iter().map(beside).find(|to| isHiddenOn(&lookouts, &at, to)) {
                    leaveFor(w, &[it], &to)
                }
            }
        }
    }
    fn beginWay(w: &mut Now, it: Obj, job: Job, his: &mut Troop) {
        leaveFor(w, &[it], &job.way[0]);
        (his.m_target, his.m_goal, his.m_way, his.m_hasGathered, his.m_since) = (job.target, job.at, job.way, false, w.getFrame())
    }
    fn isWayHidden(w: &W, this: Idx<AISkirmishPlayer>, at: &Coord3D, way: &[Coord3D]) -> bool {
        let lookouts = Self::lookouts(w, this);
        std::iter::once(at).chain(way).zip(way).all(|(from, to)| isHiddenOn(&lookouts, from, to))
    }
    fn beginWork(w: &mut Now, this: Idx<AISkirmishPlayer>, it: Obj, work: &Work, his: &mut Troop) {
        let (now, burns) = (w.getFrame(), seconds(w, BURNS) as u32);
        w[this].m_brutal.m_visited.push(Visited { m_pos: his.m_goal, m_until: now + burns });
        if let Some(target) = w.findObjectByID(his.m_target).filter(|target| !w[*target].isEffectivelyDead()) {
            (his.m_since, his.m_hasGathered) = (now, true);
            let id = rules(w).specialPower(work.power).m_id;
            AIGroup_groupDoSpecialPowerAtObject(w, &[it], id, target, 0)
        }
    }
    /// A place farther from everybody armed whom it knows around there, or in front of its base
    fn awayFrom(w: &W, this: Idx<AISkirmishPlayer>, at: &Coord3D) -> Coord3D {
        let (now, long) = (w.getFrame(), seconds(w, STILL_THERE) as u32);
        let isArmed = |it: &&Sighting| {
            let isSoldier = isSoldierKind(rules(w).thing(it.m_thing)) && it.m_frame + long > now;
            (isSoldier || isKnownAs(w, it, KindOfType::KINDOF_FS_BASE_DEFENSE)) && within2D(&it.m_pos, at, 500.0)
        };
        // The nearer one of them is the more he counts.
        let (x, y) = w[this].m_brutal.m_known.iter().filter(isArmed).fold((0.0, 0.0), |(x, y), it| {
            let far = within(distSqr(&it.m_pos, at), 400.0, Real::MAX);
            (x + (at.x - it.m_pos.x) / far, y + (at.y - it.m_pos.y) / far)
        });
        let long = Sqrt(x * x + y * y);
        if long < 1.0e-6 {
            return Self::frontOf(w, this);
        }
        let map = TerrainLogic_getMaximumPathfindExtent(w);
        let inside = |x: Real, lo: Real, hi: Real| within(x, lo + 30.0, hi - 30.0);
        Coord3D { x: inside(at.x + GOES_OFF * x / long, map.lo.x, map.hi.x), y: inside(at.y + GOES_OFF * y / long, map.lo.y, map.hi.y), z: 0.0 }
    }
}
