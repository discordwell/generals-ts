//! Not in the original: how a computer player of the level Brutal raids, and what an enemy lives on. A party of quick ones stays at home between raids and guards it. Together they go for who gathers, supply centers, oil and power plants where they are
//! the stronger ones by all that has been seen, round whoever stands on their way, take what costs an enemy the most in the time that they have, and turn round at once when they find more there than they reckoned with.
//!
//! It names no thing: what something is worth is out of its price and of what it does, and who goes out of speed, reach and weapons.

use crate::aiming::{isLocking, shootAt};
use crate::brutal::{Buy, costOf, within};
use crate::known::isKnownAs;
use crate::troops::{healthOf, leaveFor, mightOf, within2D};
use crate::worth::{Fighter, fighter, isSoldierKind, speedOf};
use crate::*;
use bitflags::KindOfMaskType;
use math::trig::Sqrt;
use members::members;

/// What is lost to an enemy beside the price until there is another one, in money: with one who gathers and with one who builds so many times his price, with a supply center, a power plant, and a house that makes money by itself. By a thousand battles
/// in which one of them was taken from him every so often for nothing: a supply center was worth the most, then a power plant and a dozer, and who gathers the least.
const GATHERS: Real = 1.0;
const BUILDS: Real = 3.0;
const SUPPLIES: Real = 4000.0;
const POWER: Real = 3500.0;
const EARNS: Real = 1500.0;
/// Out of its hole a house stands up again by itself: so much of its price and of its work is lost then.
const PRICE_WITH_HOLE: Real = 0.3;
const WORK_WITH_HOLE: Real = 0.2;

/// Quick is who comes so far in a second.
const QUICK: Real = 35.0;
/// No more go than are worth so much, in money.
const MOST: Real = 3000.0;
/// They go where so much of 1 of them will be left when they have beaten whoever is known to be there.
const LEAD: Real = 0.5;
/// More than it knows of may stand where nobody looks, in money.
const UNKNOWN: Real = 300.0;
/// What they take has to be worth so much more than what they lose, in money.
const GAIN: Real = 1000.0;
/// Seconds that they reckon to stay, and what they do not get to on the way, at a house and behind somebody who drives off
const STAYS: Real = 45.0;
const AT_A_HOUSE: Real = 2.0;
const BEHIND_ONE: Real = 4.0;
/// What stands so near to each other is one place. Who stands so near to it fights for it, or comes in so many seconds.
const PLACE: Real = 300.0;
const THEIRS: Real = 450.0;
const COMES: Real = 10.0;
/// The same of somebody whom they meet on their way
const MEETS: Real = 350.0;
const COMES_UP: Real = 3.0;
/// Who gathers and was seen so many seconds ago comes that way again.
const COMES_AGAIN: i32 = 60;
/// How far each goes for something, and how far from the place
const CHASE: Real = 500.0;
/// At this distance from the place the first wait for the last.
const GATHER_AT: Real = 800.0;
/// Who is so near to the middle of its base is at home.
const AT_HOME: Real = 900.0;
/// So far aside they go round somebody, on one side or on the other.
const ASIDE: [Real; 6] = [500.0, -500.0, 900.0, -900.0, 1400.0, -1400.0];

/// Something that can be taken from an enemy
pub struct Prey {
    id: ObjectID,
    at: Coord3D,
    what: Fighter,
    /// What it costs him when it falls
    worth: Real,
    /// A share of the whole
    health: Real,
    isHouse: bool,
    /// How far its edge is from its middle
    size: Real,
}
/// Somebody's soldiers by kinds, each with what they are worth by their health, in money
type Force = Vec<(ThingTemplateRef, Real)>;

/// He is quick, and has a weapon that reaches.
fn isQuick(w: &W, thing: ThingTemplateRef) -> bool {
    let template = rules(w).thing(thing);
    isSoldierKind(template) && !template.isKindOf(KindOfType::KINDOF_AIRCRAFT) && speedOf(w, template) >= QUICK && fighter(w, thing).reach() > 40.0
}
/// What is left of 1 of whoever wins when these fight those: above 0 of the first. By the square of the numbers, as where all shoot at once, each counted by what he takes of those on the other side. Nobody knows of what kind `unknown` is.
fn endOf(w: &W, mine: &Force, his: &Force, unknown: Real) -> Real {
    let fighters = |all: &Force| -> Vec<(Fighter, Real)> { all.iter().map(|(thing, worth)| (fighter(w, *thing), *worth)).collect() };
    let (mine, his) = (fighters(mine), fighters(his));
    let against = |who: &[(Fighter, Real)], them: &[(Fighter, Real)]| -> Real {
        let all: Real = them.iter().map(|it| it.1).sum();
        let worth = |it: &Fighter| if all > 0.0 { them.iter().map(|(other, much)| 2.0 * it.against(w, other) * much).sum::<Real>() / all } else { 1.0 };
        who.iter().map(|(it, much)| worth(it) * much).sum()
    };
    let (a, b) = (against(&mine, &his), against(&his, &mine) + unknown);
    if a + b <= 0.0 {
        0.0
    } else if a >= b {
        Sqrt(1.0 - (b / a) * (b / a))
    } else {
        -Sqrt(1.0 - (a / b) * (a / b))
    }
}
fn forceOf(w: &W, soldiers: &[Obj]) -> Force {
    let mut all = Force::new();
    for it in soldiers {
        let (thing, might) = (w[*it].m_template, mightOf(w, *it));
        match all.iter_mut().find(|(other, _)| *other == thing) {
            Some((_, sum)) => *sum += might,
            None => all.push((thing, might)),
        }
    }
    all
}
fn sum(all: &Force) -> Real {
    all.iter().map(|it| it.1).sum()
}

#[members(Raids)]
impl AISkirmishPlayer {
    /// He is out with a raid, or works unseen.
    pub(crate) fn isRaider(w: &W, this: Idx<AISkirmishPlayer>, id: ObjectID) -> bool {
        w[this].m_brutal.m_troops.iter().any(|troop| matches!(troop.m_duty, Duty::Raid | Duty::Unseen) && troop.m_soldiers.contains(&id))
    }
    /// What it costs an enemy when this falls, in money
    pub(crate) fn costsHim(w: &W, it: &Sighting) -> Real {
        use KindOfType as K;
        let (thing, datas) = (rules(w).thing(it.m_thing), &rules(w).moduleDatas);
        let price = thing.m_buildCost as Real;
        if thing.isKindOf(K::KINDOF_HARVESTER) {
            return price * (1.0 + GATHERS);
        }
        if !thing.isKindOf(K::KINDOF_STRUCTURE) {
            return if isSoldierKind(thing) { price } else { price * (1.0 + BUILDS) };
        }
        let earns = KindOfMaskType::of([K::KINDOF_FS_SUPPLY_DROPZONE, K::KINDOF_FS_BLACK_MARKET, K::KINDOF_FS_INTERNET_CENTER]);
        let work = if thing.isKindOf(K::KINDOF_FS_SUPPLY_CENTER) {
            SUPPLIES
        } else if thing.isKindOf(K::KINDOF_FS_POWER) {
            POWER
        } else if thing.isAnyKindOf(earns) || thing.m_behaviorModuleInfo.iter().any(|module| datas.find::<AutoDepositUpdateModuleData>(module.data).is_some()) {
            EARNS
        } else {
            0.0
        };
        let hasHole = thing.m_behaviorModuleInfo.iter().any(|module| datas.find::<RebuildHoleExposeDieModuleData>(module.data).is_some());
        if hasHole { PRICE_WITH_HOLE * price + WORK_WITH_HOLE * work } else { price + work }
    }
    /// What there is to be taken, as far as it knows: houses, and who gathers or builds and has been seen in the last seconds. In a fight also who shoots, and is in sight
    fn preyOf(w: &W, this: Idx<AISkirmishPlayer>, lately: i32, inFight: bool) -> Vec<Prey> {
        let (now, long) = (w.getFrame(), seconds(w, lately) as u32);
        let works = KindOfMaskType::of([KindOfType::KINDOF_HARVESTER, KindOfType::KINDOF_DOZER]);
        let isOne = |it: &&Sighting| {
            let thing = rules(w).thing(it.m_thing);
            if thing.isKindOf(KindOfType::KINDOF_FS_BASE_DEFENSE) {
                inFight
            } else if thing.isKindOf(KindOfType::KINDOF_STRUCTURE) {
                true
            } else {
                it.m_frame + long >= now && thing.isAnyKindOf(works) || inFight && it.m_frame == now && isSoldierKind(thing)
            }
        };
        let prey = |it: &Sighting| Prey {
            id: it.m_id,
            at: it.m_pos,
            what: fighter(w, it.m_thing),
            worth: Self::costsHim(w, it),
            health: within(it.m_health, 0.05, 1.0),
            isHouse: isKnownAs(w, it, KindOfType::KINDOF_STRUCTURE),
            size: rules(w).thing(it.m_thing).m_geometryInfo.getBoundingCircleRadius(),
        };
        w[this].m_brutal.m_known.iter().filter(isOne).map(prey).collect()
    }
    /// Who of his is so near to a place, or can be in so many seconds, as far as it knows
    fn hisAt(w: &W, this: Idx<AISkirmishPlayer>, at: &Coord3D, near: Real, soon: Real) -> Force {
        let (now, second) = (w.getFrame(), stepsPerSecond(w) as Real);
        let share = |it: &Sighting| {
            let (thing, away) = (rules(w).thing(it.m_thing), Sqrt(distSqr(&it.m_pos, at)));
            if thing.isKindOf(KindOfType::KINDOF_FS_BASE_DEFENSE) {
                return if away < 400.0 && away < fighter(w, it.m_thing).reach() + 100.0 { 1.5 } else { 0.0 };
            }
            if !isSoldierKind(thing) {
                return 0.0;
            }
            // Where somebody is whom it has not seen for a while nobody knows.
            let fresh = within(1.0 - ((now - it.m_frame) as Real / second - 10.0) / 60.0, 0.2, 1.0);
            if away < near {
                fresh
            } else if away - near < soon * speedOf(w, thing) {
                0.5 * fresh
            } else {
                0.0
            }
        };
        let worth = |it: &Sighting| (it.m_thing, share(it) * rules(w).thing(it.m_thing).m_buildCost as Real * (0.3 + 0.7 * it.m_health));
        w[this].m_brutal.m_known.iter().map(worth).filter(|it| it.1 > 0.0).collect()
    }
    /// What these take at a place while they stay, in money: first what brings the most for its time
    fn takes(w: &W, soldiers: &[Obj], at: &Coord3D, prey: &[Prey]) -> Real {
        let fighters: Vec<Fighter> = soldiers.iter().map(|it| fighter(w, w[*it].m_template)).collect();
        let time =
            |it: &Prey| it.health / fighters.iter().map(|mine| mine.biteOf(w, &it.what)).sum::<Real>() + if it.isHouse { AT_A_HOUSE } else { BEHIND_ONE };
        let near = prey.iter().filter(|it| within2D(&it.at, at, PLACE)).map(|it| (it.worth, time(it)));
        let mut all: Vec<(Real, Real)> = near.filter(|it| it.1 < 1000.0).collect();
        all.sort_by(|a, b| (b.0 / b.1).total_cmp(&(a.0 / a.1)));
        let (mut left, mut taken) = (STAYS, 0.0);
        for (worth, takes) in all {
            if takes > left {
                // What has not fallen is made whole again.
                return taken + worth * 0.3 * left / takes;
            }
            (left, taken) = (left - takes, taken + worth)
        }
        taken
    }
    /// The best that these can do now, as they stand in a row: no more of the first ones go than it takes. Those who are out already all go.
    fn planRaid(w: &W, this: Idx<AISkirmishPlayer>, ready: &[Obj], areOut: bool) -> Option<(Coord3D, Vec<Obj>)> {
        let prey = Self::preyOf(w, this, COMES_AGAIN, false);
        let (from, now, brutal) = (middleOf(w, ready), w.getFrame(), &w[this].m_brutal);
        let isShunned = |at: &Coord3D| brutal.m_visited.iter().any(|been| been.m_until > now && within2D(&been.m_pos, at, PLACE));
        // Two places at a time, and not one twice
        let isAnothers = |at: &Coord3D| {
            let others = brutal.m_troops.iter().filter(|troop| troop.m_duty == Duty::Raid && !troop.m_isComingHome);
            let mut others = others.filter(|troop| !ready.iter().any(|it| troop.m_soldiers.contains(&w.getID(*it))));
            others.any(|troop| within2D(&troop.m_goal, at, PLACE))
        };
        let (mut goals, mut best): (Vec<Coord3D>, Option<(Real, Coord3D, Vec<Obj>)>) = (Vec::new(), None);
        for it in &prey {
            if goals.iter().any(|goal| within2D(goal, &it.at, 100.0)) || isShunned(&it.at) || isAnothers(&it.at) {
                continue;
            }
            goals.push(it.at);
            let his = Self::hisAt(w, this, &it.at, THEIRS, COMES);
            for many in if areOut { ready.len()..=ready.len() } else { 1..=ready.len() } {
                let group = &ready[..many];
                let mine = forceOf(w, group);
                let (might, isLast) = (sum(&mine), many == ready.len() || sum(&mine) > MOST);
                let lead = if might < ways::RAID() && !areOut { -1.0 } else { endOf(w, &mine, &his, UNKNOWN) };
                if lead < LEAD && !isLast {
                    continue;
                }
                let gain = Self::takes(w, group, &it.at, &prey) * lead - might * (1.0 - lead);
                if lead >= LEAD && gain > GAIN {
                    let slowest =
                        group.iter().map(|it| speedOf(w, Object::getTemplate(w, *it))).fold(Real::MAX, |least, it| if it < least { it } else { least });
                    let score = gain / (60.0 + Sqrt(distSqr(&from, &it.at)) / within(slowest, 5.0, Real::MAX) + STAYS);
                    if best.as_ref().is_none_or(|best| score > best.0) {
                        best = Some((score, it.at, group.to_vec()))
                    }
                }
                break;
            }
        }
        best.map(|(_, goal, group)| (goal, group))
    }
    /// By where they go so that they meet nobody on the way who is too strong for them, as far as it knows: nowhere else, or round him. None: there is no such way.
    fn wayRound(w: &W, this: Idx<AISkirmishPlayer>, soldiers: &[Obj], goal: &Coord3D) -> Option<Vec<Coord3D>> {
        let (from, mine) = (middleOf(w, soldiers), forceOf(w, soldiers));
        let far = Sqrt(distSqr(&from, goal));
        if far < GATHER_AT {
            return Some(vec![]);
        }
        let isGood = |from: &Coord3D, to: &Coord3D, isLast: bool| {
            let steps = (Sqrt(distSqr(from, to)) / 200.0) as i32 + 1;
            (1..=steps).all(|step| {
                let share = step as Real / steps as Real;
                let at = Coord3D { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, z: 0.0 };
                // Who stands at the place itself has been reckoned with.
                if isLast && within2D(&at, to, THEIRS) || within2D(&at, from, 200.0) {
                    return true;
                }
                let his = Self::hisAt(w, this, &at, MEETS, 2.0);
                sum(&his) < 200.0 || endOf(w, &mine, &his, 0.0) >= LEAD * 0.5
            })
        };
        if isGood(&from, goal, true) {
            return Some(vec![]);
        }
        let map = TerrainLogic_getMaximumPathfindExtent(w);
        let by = |aside: Real| Coord3D {
            x: within((from.x + goal.x) * 0.5 + (goal.y - from.y) / far * aside, map.lo.x + 50.0, map.hi.x - 50.0),
            y: within((from.y + goal.y) * 0.5 - (goal.x - from.x) / far * aside, map.lo.y + 50.0, map.hi.y - 50.0),
            z: 0.0,
        };
        let isWay = |by: &Coord3D| isGood(&from, by, false) && isGood(by, goal, true) && Pathfinder_isQuickPathAvailable(w, soldiers[0], by);
        ASIDE.into_iter().map(by).find(isWay).map(|by| vec![by])
    }

    // ---- who goes

    /// The quick ones of those at home who stay there between raids, in place of going out with an army
    pub(crate) fn keptForRaids(w: &W, reserve: &[Obj]) -> Vec<Obj> {
        if ways::RAIDS() <= 0.0 {
            return Vec::new();
        }
        let mut quick: Vec<Obj> = reserve.iter().copied().filter(|it| isQuick(w, w[*it].m_template)).collect();
        quick.sort_by_key(|it| (-(costOf(w, *it) * healthOf(w, *it)) as i32, w.getID(*it)));
        let mut left = ways::RAID_KEEP();
        quick.retain(|it| {
            let stays = left > 0.0;
            left -= costOf(w, *it);
            stays
        });
        quick
    }
    /// Somebody quick, as long as it has too few of them
    pub(crate) fn wantOfRaiders(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> Option<Buy> {
        let minutes = w.getFrame() as Real / seconds(w, 60) as Real;
        if ways::RAIDS() <= 0.0 || isManyPlayers(w) || minutes < ways::RAIDS_FROM() - 1.0 {
            return None;
        }
        let quick = Self::soldiers(w, w[this].m_player).into_iter().filter(|it| isQuick(w, w[*it].m_template));
        if quick.map(|it| costOf(w, it)).sum::<Real>() >= ways::RAID_KEEP() {
            return None;
        }
        Self::bestOf(w, this, standing, |thing| isQuick(w, thing)).map(|(factory, thing)| Buy::Soldier(factory, thing))
    }
    pub(crate) fn beginRaid(w: &mut Now, this: Idx<AISkirmishPlayer>, all: &[Obj], front: &Coord3D) {
        let now = w.getFrame();
        let out = w[this].m_brutal.m_troops.iter().filter(|troop| troop.m_duty == Duty::Raid).count();
        if out as Real >= ways::RAIDS() || now < seconds(w, (60.0 * ways::RAIDS_FROM()) as i32) as u32 {
            return;
        }
        w[this].m_brutal.m_visited.retain(|it| it.m_until > now);
        let mut ready = Self::free(w, this, all);
        ready.retain(|it| isQuick(w, w[*it].m_template) && healthOf(w, *it) > 0.6 && within2D(w[*it].getPosition(), front, 500.0));
        ready.sort_by_key(|it| (-(speedOf(w, Object::getTemplate(w, *it)) as i32), -(costOf(w, *it) as i32), w.getID(*it)));
        if sum(&forceOf(w, &ready)) < ways::RAID() {
            return;
        }
        let Some((m_goal, soldiers)) = Self::planRaid(w, this, &ready, false) else { return };
        if Self::staysAtHome(w, this, &soldiers) < ways::RAID_STAYS() {
            return;
        }
        let Some(m_way) = Self::wayRound(w, this, &soldiers, &m_goal) else {
            // Whoever is on the way there will be somewhere else soon.
            let m_until = now + seconds(w, 10) as u32;
            return w[this].m_brutal.m_visited.push(Visited { m_pos: m_goal, m_until });
        };
        leaveFor(w, &soldiers, m_way.first().unwrap_or(&m_goal));
        let m_soldiers = soldiers.iter().map(|it| w.getID(*it)).collect();
        w[this].m_brutal.m_troops.push(Troop { m_soldiers, m_goal, m_way, m_duty: Duty::Raid, m_since: now, ..Default::default() })
    }
    /// What is at home without these: soldiers, and guns that stand, in money
    fn staysAtHome(w: &W, this: Idx<AISkirmishPlayer>, without: &[Obj]) -> Real {
        let (player, base) = (w[this].m_player, w[this].m_baseCenter);
        let isGun =
            |it: &Obj| Object::isKindOf(w, *it, KindOfType::KINDOF_FS_BASE_DEFENSE) && !hasStatus(w, *it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
        let all = Self::soldiers(w, player).into_iter().filter(|it| !without.contains(it)).chain(Player::objects(w, player).filter(isGun));
        all.filter(|it| within2D(w[*it].getPosition(), &base, AT_HOME)).map(|it| mightOf(w, it)).sum()
    }

    // ---- what they do

    pub(crate) fn leadRaids(w: &mut Now, this: Idx<AISkirmishPlayer>, front: &Coord3D) {
        let mut aims = Vec::new();
        for i in 0..w[this].m_brutal.m_troops.len() {
            if w[this].m_brutal.m_troops[i].m_duty == Duty::Raid {
                let mut raid = w[this].m_brutal.m_troops[i].clone();
                // Who keeps his distance from somebody just now has his orders (crews.rs).
                let soldiers = raid.m_soldiers.iter().filter(|id| !Self::isLed(w, this, **id)).filter_map(|id| w.findObjectByID(*id));
                let soldiers: Vec<Obj> = soldiers.filter(|it| !w[*it].isEffectivelyDead()).collect();
                if !soldiers.is_empty() {
                    aims.append(&mut Self::leadRaid(w, this, &mut raid, &soldiers, front))
                }
                w[this].m_brutal.m_troops[i] = raid
            }
        }
        aims.sort();
        w[this].m_brutal.m_raidAims = aims
    }
    /// The next second of a raid, and who of it shoots at what
    fn leadRaid(w: &mut Now, this: Idx<AISkirmishPlayer>, raid: &mut Troop, soldiers: &[Obj], front: &Coord3D) -> Vec<(ObjectID, ObjectID)> {
        let (now, at) = (w.getFrame(), middleOf(w, soldiers));
        let idle: Vec<Obj> = soldiers.iter().copied().filter(|it| isIdle(w, *it)).collect();
        let goal = if raid.m_isComingHome { *front } else { raid.m_goal };
        let isThere = within2D(&at, &goal, 350.0);
        if !raid.m_isComingHome {
            let his = if isThere { Self::hisAt(w, this, &at, THEIRS, COMES * 0.5) } else { Self::hisAt(w, this, &at, MEETS, COMES_UP) };
            let isMet = sum(&his) > 200.0;
            // Who has just turned aside is still near to him.
            let turnsAside = !raid.m_way.is_empty() && now < raid.m_since + seconds(w, 8) as u32;
            if isMet && !turnsAside && endOf(w, &forceOf(w, soldiers), &his, 0.0) < 0.0 {
                let mayTurn = !isThere && raid.m_way.is_empty() && !raid.m_hasGathered;
                match Self::wayRound(w, this, soldiers, &raid.m_goal).filter(|way| mayTurn && !way.is_empty()) {
                    Some(way) => {
                        leaveFor(w, soldiers, &way[0]);
                        (raid.m_way, raid.m_since) = (way, now)
                    }
                    None => Self::goHome(w, this, raid, soldiers, front, 120),
                }
                return Vec::new();
            }
            // The first wait for the last, out of sight of the place.
            let spread = soldiers.iter().map(|it| distSqr(w[*it].getPosition(), &at)).fold(0.0, |most: Real, it| if it > most { it } else { most });
            if raid.m_way.is_empty() && !raid.m_hasGathered && within2D(&at, &goal, GATHER_AT) {
                if !isMet && !raid.m_isGathering && spread > 200.0 * 200.0 {
                    (raid.m_isGathering, raid.m_since) = (true, now);
                    leaveFor(w, soldiers, &at);
                    return Vec::new();
                }
                if !isMet && raid.m_isGathering && spread > 150.0 * 150.0 && now < raid.m_since + seconds(w, 12) as u32 {
                    return Vec::new();
                }
                (raid.m_hasGathered, raid.m_isGathering) = (true, false);
                leaveFor(w, soldiers, &goal)
            }
        }
        if let Some(by) = raid.m_way.first().copied() {
            if isThere || within2D(&at, &by, 250.0) {
                raid.m_way.clear();
                leaveFor(w, soldiers, &goal)
            } else {
                leaveFor(w, &idle, &by)
            }
            return Vec::new();
        }
        if raid.m_isComingHome {
            leaveFor(w, &idle, &goal);
            return Vec::new();
        }
        let aims = Self::aimRaid(w, this, raid, soldiers, isThere);
        for &(who, whom) in &aims {
            let isNew = w[this].m_brutal.m_raidAims.binary_search(&(who, whom)).is_err();
            if let (Some(who), Some(whom)) = (w.findObjectByID(who), w.findObjectByID(whom))
                // Or he has given up, since he found no way there or was pushed aside.
                && (isNew || isIdle(w, who) && !isLocking(w, who))
            {
                shootAt(w, who, whom)
            }
        }
        if aims.is_empty() && isThere {
            // Nothing is left here: to the next place, if they are still so many, or home.
            let m_until = now + seconds(w, 60) as u32;
            w[this].m_brutal.m_visited.push(Visited { m_pos: raid.m_goal, m_until });
            let areEnough = sum(&forceOf(w, soldiers)) > 0.5 * ways::RAID();
            match areEnough.then(|| Self::planRaid(w, this, soldiers, true)).flatten() {
                Some((next, _)) => {
                    (raid.m_goal, raid.m_since) = (next, now);
                    leaveFor(w, soldiers, &next)
                }
                None => Self::goHome(w, this, raid, soldiers, front, 60),
            }
        } else if now > raid.m_since + seconds(w, 240) as u32 {
            // They get nowhere.
            Self::goHome(w, this, raid, soldiers, front, 60)
        } else {
            let free: Vec<Obj> = idle.into_iter().filter(|it| !aims.iter().any(|aim| aim.0 == w.getID(*it))).collect();
            leaveFor(w, &free, &goal)
        }
        aims
    }
    /// And nobody goes to that place for so many seconds
    fn goHome(w: &mut Now, this: Idx<AISkirmishPlayer>, raid: &mut Troop, soldiers: &[Obj], front: &Coord3D, shuns: i32) {
        let (now, m_until) = (w.getFrame(), w.getFrame() + seconds(w, shuns) as u32);
        w[this].m_brutal.m_visited.push(Visited { m_pos: raid.m_goal, m_until });
        (raid.m_isComingHome, raid.m_isGathering, raid.m_since) = (true, false, now);
        raid.m_way = Self::wayRound(w, this, soldiers, front).unwrap_or_default();
        leaveFor(w, soldiers, raid.m_way.first().unwrap_or(front))
    }
    /// Each shoots at what costs an enemy the most for the time that it takes, and stays with it. On the way only at who works or fights, and is near
    fn aimRaid(w: &W, this: Idx<AISkirmishPlayer>, raid: &Troop, soldiers: &[Obj], isThere: bool) -> Vec<(ObjectID, ObjectID)> {
        let isNear = |it: &Prey| {
            isThere && within2D(&it.at, &raid.m_goal, CHASE) || !it.isHouse && soldiers.iter().any(|mine| within2D(w[*mine].getPosition(), &it.at, PLACE))
        };
        let mut prey: Vec<(Prey, Real)> =
            Self::preyOf(w, this, 0, true).into_iter().filter(isNear).map(|it| (it.health, it)).map(|(left, it)| (it, left)).collect();
        let mut aims: Vec<(ObjectID, ObjectID)> = Vec::new();
        for &soldier in soldiers {
            let (id, at, mine) = (w.getID(soldier), *w[soldier].getPosition(), fighter(w, w[soldier].m_template));
            let speed = within(speedOf(w, Object::getTemplate(w, soldier)), 5.0, Real::MAX);
            let before = w[this].m_brutal.m_raidAims.iter().find(|aim| aim.0 == id).map(|aim| aim.1);
            let mut best = None::<(Real, usize, Real)>;
            for (i, (it, left)) in prey.iter().enumerate() {
                let (bite, reach) = mine.biteAndReach(w, &it.what);
                let far = Sqrt(distSqr(&it.at, &at)) - it.size;
                if bite <= 0.0 || far > CHASE {
                    continue;
                }
                // Who shoots back comes first, and one who will be dead by the shots of others last.
                let worth = it.worth * if it.what.isArmed() { 1.5 } else { 1.0 } * if *left > 0.0 { 1.0 } else { 0.3 };
                let stays = if before == Some(it.id) { 1.4 } else { 1.0 };
                let score = worth * bite / it.health / (1.0 + within(far - reach, 0.0, CHASE) / speed / BEHIND_ONE) * stays;
                if best.is_none_or(|best| score > best.0) {
                    best = Some((score, i, bite))
                }
            }
            if let Some((_, i, bite)) = best {
                if !prey[i].0.isHouse {
                    prey[i].1 -= bite * 2.0
                }
                aims.push((id, prey[i].0.id))
            }
        }
        aims
    }
}
