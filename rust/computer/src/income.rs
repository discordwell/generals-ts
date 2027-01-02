//! Not in the original: money that needs no supplies, when more than eight play (`isManyPlayers`): oil and whatever else on the map pays, black markets, supply drop zones, hackers. The original's computers have two or three of these.
//! Among many the supplies are gone after half an hour, and people build dozens.
//!
//! - **What pays** is known by its modules (`earns`), so a building of a pack that makes money is one of them.
//! - **When:** as long as one more pays for itself before it is likely to fall. What it costs, with the power that it needs, over what it earns in a minute, against how long this player's buildings have stood lately, and whether one
//!   has fallen just there. There is no number of them for a level: the levels differ in when they begin, how much they put aside for it, how sure they want to be and how well they guard them.
//! - **Of what money:** a share of what comes in is put aside, and neither soldiers nor factories touch that unless enemies stand in the base. Or else who is at war never has the price of one.
//! - **Where:** away from the enemies, each so far from the others that one bomb does not take two, and with a gun in reach that hits planes.
//! - **Hackers** are trained in a barracks of their own, so that soldiers do not stand in line behind them. They sit in houses made for it, and else in camps of nine.
//! - **What the map has** is taken by single soldiers, also from others, if it lies nearer to this base than to theirs.

use crate::*;
use economy::{BuildAssistant, ProductionUpdate, buttonsOf};
use math::basetype::PI;
use math::trig::{Cos, Sin, Sqrt};
use members::members;
use rules::{
    AutoDepositUpdateModuleData, HackInternetAIUpdateModuleData, InternetHackContainModuleData, ModuleInfo, MoneyCrateCollideModuleData, OCLUpdateModuleData,
    ObjectCreationListRef, ObjectCreationNugget, SpawnBehaviorModuleData, SpecialPowerModuleData,
};

/// How a level goes about it
pub struct Earning {
    /// It begins in this minute.
    pub from: u32,
    /// This share of what comes in is put aside for the next one.
    pub share: Real,
    /// So many are built at the same time.
    pub atOnce: usize,
    /// So many barracks train hackers and nobody else.
    pub schools: usize,
    /// It has to be likely to stand so many times as long as it needs to pay for itself.
    pub caution: Real,
    /// What earns so many dollars a minute may stand where no gun hits the planes that come for it.
    pub bare: Real,
    /// So many soldiers may be on their way to what pays on the map.
    pub captors: usize,
    /// They go for what lies at most so many times as far from this base as from those of others.
    pub reach: Real,
}

/// One bomb takes what lies so near to each other, in units of the map.
const ONE_BOMB: Real = 250.0;
/// A gun guards what stands so near to it.
const GUARDED: Real = 250.0;
/// Before anything has happened: so many minutes stands a building, all of them together, until one falls.
const STANDS: Real = 60.0;
/// So much counts one that has fallen just there
const FELL_HERE: Real = 2.0;
/// What is left of old times after a minute
const FADES: Real = 0.1;
/// So many minutes one remembers where something has fallen.
const REMEMBERS: u32 = 5;
/// With so much money in hand it is not income that it lacks.
const ENOUGH: u32 = 50000;
/// It puts aside what so many cost, at most.
const MOST_PUT_ASIDE: usize = 6;
/// What enemies in the base are worth, in money, when nothing is put aside any more
const DANGER: Real = 3000.0;
/// So many hackers sit together outside, so far from each other, in units of the map
const CAMP: usize = 9;
const SEAT: Real = 25.0;
/// Nobody sits so near to a building: it has doors.
const AROUND_A_HOUSE: Real = 70.0;
/// Where there is one barracks for all, a hacker comes after so many times as long as he is trained.
const ONE_IN: i32 = 3;
/// A factory has no more hackers in line: they are paid when they come into it.
const IN_LINE: usize = 3;
/// A captor comes so far in a second, and needs so many seconds when he is there. Who has not done it by then is a soldier like the others again.
const CAPTOR_COMES: Real = 15.0;
const CAPTOR_NEEDS: Real = 60.0;

/// Dollars that lie in a thing of this kind, for whoever picks it up
fn cashInCrate(w: &W, thing: ThingTemplateRef) -> Real {
    let rules = rules(w);
    let modules = rules.thing(thing).m_behaviorModuleInfo.iter();
    modules.filter_map(|module| rules.moduleDatas.find::<MoneyCrateCollideModuleData>(module.data)).map(|crate_| crate_.m_moneyProvided as Real).sum()
}
/// Dollars in all that this list brings
fn cashBroughtBy(w: &W, list: ObjectCreationListRef) -> Real {
    if !list.is_some() {
        return 0.0;
    }
    let cash = |nugget: &ObjectCreationNugget| match nugget {
        ObjectCreationNugget::DeliverPayload(it) => {
            let load = it.m_payload.iter().filter_map(|load| Some(cashInCrate(w, findTemplate(w, &load.m_payloadName)?) * load.m_payloadCount as Real));
            load.sum::<Real>() * it.m_formationSize as Real
        }
        ObjectCreationNugget::Generic(it) => it.m_templates.iter().filter(|thing| thing.is_some()).map(|thing| cashInCrate(w, *thing)).sum(),
        _ => 0.0,
    };
    rules(w).TheObjectCreationListStore[list].m_nuggets.iter().map(cash).sum()
}
/// What comes every so many steps, in dollars a minute
fn perMinute(w: &W, cash: Real, every: u32) -> Real {
    cash * (60 * stepsPerSecond(w)) as Real / every.max(1) as Real
}
/// Dollars a minute that a thing of this kind makes for its owner by itself. 0: none
pub fn earns(w: &W, thing: ThingTemplateRef) -> Real {
    let rules = rules(w);
    let of = |module: &ModuleInfo| match module.class {
        classes::AUTO_DEPOSIT_UPDATE => {
            let data = rules.moduleDatas.get::<AutoDepositUpdateModuleData>(module.data);
            if data.m_isActualMoney { perMinute(w, data.m_depositAmount as Real, data.m_depositFrame) } else { 0.0 }
        }
        classes::OCL_UPDATE => {
            let data = rules.moduleDatas.get::<OCLUpdateModuleData>(module.data);
            perMinute(w, cashBroughtBy(w, data.m_ocl), (data.m_minDelay + data.m_maxDelay) / 2)
        }
        classes::HACK_INTERNET_AI_UPDATE => {
            let data = rules.moduleDatas.get::<HackInternetAIUpdateModuleData>(module.data);
            perMinute(w, data.m_regularCashAmount as Real, data.m_cashUpdateDelay)
        }
        _ => 0.0,
    };
    rules.thing(thing).m_behaviorModuleInfo.iter().map(of).sum()
}
/// The same of a thing that is there, with those who sit in it: what an enemy loses who loses it
pub fn worthOf(w: &W, obj: Obj) -> Real {
    let inside = w[obj].m_contain.map_or(0.0, |contain| w[contain].m_containList.iter().map(|rider| earns(w, w[*rider].m_template)).sum());
    earns(w, w[obj].m_template) + inside
}
/// How much more hackers of this kind earn in a minute in such a house than outside, if so many sit outside now
fn gainsAsHouse(w: &W, house: ThingTemplateRef, hacker: ThingTemplateRef, outside: usize) -> Real {
    let rules = rules(w);
    let house = rules.thing(house).m_behaviorModuleInfo.iter().find_map(|module| rules.moduleDatas.find::<InternetHackContainModuleData>(module.data));
    let hacks = rules.thing(hacker).m_behaviorModuleInfo.iter().find_map(|module| rules.moduleDatas.find::<HackInternetAIUpdateModuleData>(module.data));
    let Some((house, hacks)) = house.zip(hacks) else { return 0.0 };
    let cash = hacks.m_regularCashAmount as Real;
    (outside as i32).min(house.m_slotCapacity) as Real * (perMinute(w, cash, hacks.m_cashUpdateDelayFast) - perMinute(w, cash, hacks.m_cashUpdateDelay))
}
/// It shoots at planes, itself or by those who belong to it.
fn hitsPlanes(w: &W, thing: ThingTemplateRef) -> bool {
    let rules = rules(w);
    let shoots = |thing: ThingTemplateRef| {
        let weapons = rules.thing(thing).m_weaponTemplateSets.iter().flat_map(|set| set.m_template.iter()).filter(|weapon| weapon.is_some());
        weapons.into_iter().any(|weapon| rules.TheWeaponStore[*weapon].m_antiMask & WeaponAntiMaskType::WEAPON_ANTI_AIRBORNE_VEHICLE.0 as u32 != 0)
    };
    let spawns = rules.thing(thing).m_behaviorModuleInfo.iter().filter_map(|module| rules.moduleDatas.find::<SpawnBehaviorModuleData>(module.data));
    shoots(thing) || spawns.flat_map(|data| &data.m_spawnTemplateNameData).filter_map(|name| findTemplate(w, name)).any(shoots)
}
fn isGun(w: &W, thing: ThingTemplateRef) -> bool {
    rules(w).thing(thing).isKindOf(KindOfType::KINDOF_FS_BASE_DEFENSE) && hitsPlanes(w, thing)
}
/// Somebody whom a factory trains so that he earns money
fn isPupil(w: &W, thing: ThingTemplateRef) -> bool {
    !rules(w).thing(thing).isKindOf(KindOfType::KINDOF_STRUCTURE) && earns(w, thing) > 0.0
}
fn isHacker(w: &W, it: Obj) -> bool {
    w[it].m_ai.is_some_and(|ai| ai.class() == classes::HACK_INTERNET_AI_UPDATE)
}
/// A building that stands and shoots at planes
pub fn isGunAgainstPlanes(w: &W, it: Obj) -> bool {
    isStanding(w, it) && isGun(w, w[it].m_template)
}
fn isStanding(w: &W, it: Obj) -> bool {
    Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) && !w[it].isEffectivelyDead()
}
fn isFinished(w: &W, it: Obj) -> bool {
    isStanding(w, it) && !hasStatus(w, it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) && !hasStatus(w, it, ObjectStatusTypes::OBJECT_STATUS_SOLD)
}
/// Hackers work faster in it.
fn isHouse(w: &W, it: Obj) -> bool {
    Object::isKindOf(w, it, KindOfType::KINDOF_FS_INTERNET_CENTER) && w[it].m_contain.is_some()
}
/// What he can use to take a building, if he is ready for it
fn powerToCapture(w: &W, soldier: Obj) -> Option<SpecialPowerTemplateRef> {
    let kinds = [SpecialPowerType::SPECIAL_INFANTRY_CAPTURE_BUILDING, SpecialPowerType::SPECIAL_BLACKLOTUS_CAPTURE_BUILDING];
    let modules = w[soldier].m_behaviors.iter().filter_map(|module| w.down::<BehaviorModule, SpecialPowerModule>(*module));
    let powers = modules.map(|module| data::<SpecialPowerModuleData>(w, module).m_specialPowerTemplate).filter(|power| power.is_some());
    powers.into_iter().find(|power| kinds.contains(&rules(w).specialPower(*power).m_type) && SpecialPowerModule_isReady(w, soldier, *power))
}
/// Enemies who shoot stand there. Whose the building itself is does not count.
fn isHeld(w: &W, player: Idx<Player>, at: &Coord3D) -> bool {
    let shoots = |obj: Obj| {
        let isArmed = isFighter(w, obj) || isStanding(w, obj) && Object::isKindOf(w, obj, KindOfType::KINDOF_FS_BASE_DEFENSE);
        isArmed && getRelationship(w, player, obj) == Relationship::ENEMIES
    };
    getClosestObject(w, Around::Pos(*at), GUARDED, DistanceCalculationType::FROM_CENTER_2D, shoots).is_some()
}
fn isNear(a: &Coord3D, b: &Coord3D, far: Real) -> bool {
    distSqr(a, b) < far * far
}

#[members(Earns)]
impl AIPlayer {
    /// All of it, each time that it thinks of its growth
    pub fn earnMore(w: &mut Now, this: Idx<AIPlayer>, earning: &Earning, keeps: u32) {
        w.timed("countEarners", |w| Self::countEarners(w, this, earning));
        w.timed("seatHackers", |w| Self::seatHackers(w, this));
        w.timed("takeWhatPays", |w| Self::takeWhatPays(w, this, earning));
        let hasBegun = w.getFrame() >= seconds(w, 60 * earning.from as i32) as u32;
        let isShort = w[w[this].m_player].m_money.countMoney() < ENOUGH;
        w[this].m_income.m_wants = if hasBegun && isShort && !w[this].m_income.m_isInDanger {
            w.timed("trainHackers", |w| Self::trainHackers(w, this, earning, keeps)) + w.timed("buildEarner", |w| Self::buildEarner(w, this, earning, keeps))
        } else {
            0.0
        }
    }
    /// Money that is put aside. Who digs, builds or fetches is paid all the same.
    pub fn putAside(w: &W, this: Idx<AIPlayer>) -> u32 {
        let income = &w[this].m_income;
        if income.m_isInDanger { 0 } else { income.m_purse as u32 }
    }
    /// There is a barracks for hackers, and this is the wrong one for this unit, or the wrong unit for this one.
    pub fn isNoSchoolFor(w: &W, this: Idx<AIPlayer>, factory: Obj, thing: ThingTemplateRef) -> bool {
        let schools = &w[this].m_income.m_schools;
        let Some(first) = schools.iter().find_map(|school| w.findObjectByID(*school)) else { return false };
        if schools.contains(&w.getID(factory)) {
            return !isPupil(w, thing);
        }
        w[first].m_template == w[factory].m_template && isPupil(w, thing)
    }

    /// What has stood and what has fallen since the last look, and what is put aside
    fn countEarners(w: &mut Now, this: Idx<AIPlayer>, earning: &Earning) {
        let (player, now) = (w[this].m_player, w.getFrame());
        let (mut all, mut standing) = (Vec::new(), 0);
        for obj in Player::objects(w, player).filter(|obj| !w[*obj].isEffectivelyDead()) {
            standing += isStanding(w, obj) as u32;
            if earns(w, w[obj].m_template) > 0.0 {
                all.push(Earner { m_id: w.getID(obj), m_at: *w[obj].getPosition() })
            }
        }
        let isNew = |it: &&Earner| !w[this].m_income.m_earners.iter().any(|was| was.m_id == it.m_id);
        let begun = all.iter().filter(isNew).filter_map(|it| w.findObjectByID(it.m_id)).filter(|it| isStanding(w, *it) && !isFinished(w, *it));
        let paid: Real = begun.map(|it| ThingTemplate::calcCostToBuild(w, w[it].m_template, Some(player)) as Real).sum();
        let isMine = |it: &Earner| w.findObjectByID(it.m_id).is_some_and(|obj| Object::getControllingPlayer(w, obj) == Some(player));
        let fallen: Vec<Spot> = w[this].m_income.m_earners.iter().filter(|it| !isMine(it)).map(|it| Spot { m_at: it.m_at, m_since: now }).collect();
        let danger = w.down::<AIPlayer, AISkirmishPlayer>(this).map_or(0.0, |this| AISkirmishPlayer::dangerAtHome(w, this));
        let (minute, forgets) = (seconds(w, 60) as Real, seconds(w, 60 * REMEMBERS as i32) as u32);
        let score = &w[player].m_scoreKeeper;
        let (earned, lost) = (score.m_totalMoneyEarned, score.m_totalBuildingsLost);

        let it = &mut w[this].m_income;
        let minutes = (now - it.m_lookedIn) as Real / minute;
        let stays = if minutes * FADES < 1.0 { 1.0 - minutes * FADES } else { 0.0 };
        it.m_stood = it.m_stood * stays + minutes * standing as Real;
        it.m_fell = it.m_fell * stays + lost.saturating_sub(it.m_lost).max(0) as Real;
        it.m_falls.extend(fallen);
        it.m_falls.retain(|fall| fall.m_since + forgets > now);
        let purse = it.m_purse + earned.saturating_sub(it.m_earned).max(0) as Real * earning.share - paid;
        // As much as some of them cost: what nobody uses is the soldiers' again.
        let most = it.m_wants * earning.atOnce.min(MOST_PUT_ASIDE) as Real;
        let purse = if purse < most { purse } else { most };
        it.m_purse = if purse > 0.0 { purse } else { 0.0 };
        (it.m_lookedIn, it.m_earned, it.m_lost, it.m_earners, it.m_isInDanger) = (now, earned, lost, all, danger > DANGER)
    }
    /// For how many minutes something of his is likely to stand there
    fn lastsAt(w: &W, this: Idx<AIPlayer>, at: &Coord3D) -> Real {
        let it = &w[this].m_income;
        let here = it.m_falls.iter().filter(|fall| isNear(&fall.m_at, at, ONE_BOMB)).count();
        (it.m_stood + STANDS) / (it.m_fell + 1.0 + FELL_HERE * here as Real)
    }
    /// It is there, and nobody else wants it: what is put aside, or what lies there beside what his scripts want
    fn hasMoneyFor(w: &W, this: Idx<AIPlayer>, price: Real, keeps: u32) -> bool {
        let money = w[w[this].m_player].m_money.countMoney() as Real;
        money >= price && (w[this].m_income.m_purse >= price || money >= price + keeps as Real)
    }

    // ---- buildings

    /// What of this kind he plans to build: it comes next, and has not been begun.
    pub fn planned(w: &Now, this: Idx<AIPlayer>, isOne: impl Fn(&W, ThingTemplateRef) -> bool) -> Vec<Coord3D> {
        let list =
            w[w[this].m_player].m_pBuildList.iter().filter(|info| info.m_priorityBuild && info.isBuildable() && w.findObjectByID(info.m_objectID).is_none());
        list.filter(|info| findTemplate(w, &info.m_templateName).is_some_and(|thing| isOne(w, thing))).map(|info| info.m_location).collect()
    }
    /// How many of these are being built or come next
    pub fn sitesForIncome(w: &Now, this: Idx<AIPlayer>) -> usize {
        let begun = Player::structures(w, w[this].m_player).filter(|it| isStanding(w, *it) && !isFinished(w, *it) && Self::isForIncome(w, w[*it].m_template));
        begun.count() + Self::planned(w, this, Self::isForIncome).len()
    }
    /// It is built to earn something.
    pub fn isForIncome(w: &W, thing: ThingTemplateRef) -> bool {
        let thing_ = rules(w).thing(thing);
        thing_.isKindOf(KindOfType::KINDOF_STRUCTURE) && (thing_.isKindOf(KindOfType::KINDOF_FS_INTERNET_CENTER) || earns(w, thing) > 0.0)
    }
    /// One more building that earns, or a gun for those that stand there without one. What it puts money aside for
    fn buildEarner(w: &mut Now, this: Idx<AIPlayer>, earning: &Earning, keeps: u32) -> Real {
        let (player, home) = (w[this].m_player, w[this].m_baseCenter);
        let Some(dozer) = Player::workers(w, player).find(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_DOZER)) else { return 0.0 };
        if let Some(at) = Self::barePlace(w, this, earning)
            && let Some(gun) = Self::canHaveOne(w, this, isGun)
            && Self::buildAround(w, this, gun, &at)
        {
            return 0.0;
        }
        let price = |w: &Now, thing: ThingTemplateRef| ThingTemplate::calcCostToBuild(w, thing, Some(player)) as Real;
        let can: Vec<ThingTemplateRef> = buttonsOf(w, dozer).map(|button| button.m_thingTemplate).filter(|thing| thing.is_some()).collect();
        // What so much power costs
        let plant =
            can.iter().map(|thing| (rules(w).thing(*thing), *thing)).find(|(it, _)| it.isKindOf(KindOfType::KINDOF_FS_POWER) && it.m_energyProduction > 0);
        let power = plant.map_or(0.0, |(it, thing)| price(w, thing) / it.m_energyProduction as Real);
        let hacker = Self::whoHacks(w, this).last().map(|(_, hacker)| *hacker);
        let outside = w[this].m_income.m_camps.iter().filter(|camp| camp.m_house == ObjectID::INVALID_ID).map(|camp| camp.m_hackers.len()).sum();
        let mut best = None::<(ThingTemplateRef, Real)>;
        for thing in can {
            let earned = earns(w, thing) + hacker.map_or(0.0, |hacker| gainsAsHouse(w, thing, hacker, outside));
            if !(earned > 0.0) || !BuildAssistant::isPossibleToMakeUnit(w, dozer, thing) || !Player::canBuildMoreOfType(w, player, thing) {
                continue;
            }
            let needs = rules(w).thing(thing).m_energyProduction.min(0).unsigned_abs() as Real;
            let pays = (price(w, thing) + needs * power) / earned;
            if best.is_none_or(|(_, least)| pays < least) {
                best = Some((thing, pays))
            }
        }
        let Some((thing, pays)) = best.filter(|(_, pays)| Self::lastsAt(w, this, &home) > earning.caution * pays) else { return 0.0 };
        let price = price(w, thing);
        let planned = Self::planned(w, this, Self::isForIncome).len();
        if Self::sitesForIncome(w, this) >= earning.atOnce || !Self::hasMoneyFor(w, this, price * (planned + 1) as Real, keeps) {
            return price;
        }
        let angle = rules(w).thing(thing).m_placementViewAngle;
        let isGood = |w: &W, at: &Coord3D| {
            isLegal(w, player, thing, at, angle, FREE_AND_REACHABLE)
                && Self::isLocationSafe(w, this, at, thing)
                && Self::lastsAt(w, this, at) > earning.caution * pays
        };
        if let Some(at) = Self::placeApart(w, this, isGood) {
            let name = rules(w).thing(thing).m_nameString.clone();
            Self::addToPriorityBuildList(w, this, &name, &at, angle);
            w[this].m_buildDelay = 0
        }
        price
    }
    /// The first place where something earns and no gun reaches the planes that come for it, when all such places together earn more than the level lets stand like that
    fn barePlace(w: &Now, this: Idx<AIPlayer>, earning: &Earning) -> Option<Coord3D> {
        let guns = Player::structures(w, w[this].m_player).filter(|it| isGunAgainstPlanes(w, *it)).map(|it| *w[it].getPosition());
        let planned = Self::planned(w, this, isGun);
        let guns: Vec<Coord3D> = guns.chain(planned.iter().copied()).collect();
        let bare = w[this].m_income.m_earners.iter().filter(|it| !guns.iter().any(|gun| isNear(gun, &it.m_at, GUARDED)));
        let (mut first, mut sum) = (None, 0.0);
        for it in bare {
            first = first.or(Some(it.m_at));
            sum += w.findObjectByID(it.m_id).map_or(0.0, |obj| earns(w, w[obj].m_template))
        }
        first.filter(|_| sum > earning.bare && planned.is_empty())
    }
    /// The best of some places around the base that is good: away from the enemies, away from what earns already, and where a gun reaches
    fn placeApart(w: &mut Now, this: Idx<AIPlayer>, isGood: impl Fn(&W, &Coord3D) -> bool) -> Option<Coord3D> {
        const TRIES: usize = 24;
        let (player, home, base) = (w[this].m_player, w[this].m_baseCenter, w[this].m_baseRadius);
        let others = Self::basesOfOthers(w, player);
        let nearest = |all: &mut dyn Iterator<Item = Coord3D>, at: &Coord3D| {
            let far = all.map(|it| distSqr(&it, at)).fold(None::<Real>, |least, far| if least.is_none_or(|least| far < least) { Some(far) } else { least });
            far.map(Sqrt)
        };
        let safety = |at: &Coord3D| nearest(&mut others.iter().copied(), at).unwrap_or(0.0);
        let guns: Vec<Coord3D> = Player::structures(w, player).filter(|it| isGunAgainstPlanes(w, *it)).map(|it| *w[it].getPosition()).collect();
        // Hackers sit close to each other and count as one. What is only planned stands there already.
        let mut earners = Self::planned(w, this, Self::isForIncome);
        earners.extend(w[this].m_income.m_earners.iter().filter(|it| w.findObjectByID(it.m_id).is_some_and(|obj| isStanding(w, obj))).map(|it| it.m_at));
        earners.extend(w[this].m_income.m_camps.iter().map(|camp| camp.m_at));
        let radius = (if base > 200.0 { base } else { 200.0 }) + 200.0 + 15.0 * earners.len() as Real;
        let atHome = safety(&home);
        let mut places = Vec::new();
        for _ in 0..TRIES {
            let (direction, far) = (w.real(0.0, 2.0 * PI), w.real(100.0, radius));
            let at = Coord3D { x: home.x + far * Cos(direction), y: home.y + far * Sin(direction), z: 0.0 };
            let apart = nearest(&mut earners.iter().copied(), &at).filter(|far| *far < ONE_BOMB).unwrap_or(ONE_BOMB) / ONE_BOMB;
            let isGuarded = guns.iter().any(|gun| isNear(gun, &at, GUARDED));
            let falls = w[this].m_income.m_falls.iter().filter(|fall| isNear(&fall.m_at, &at, ONE_BOMB)).count();
            places.push(((safety(&at) - atHome) / radius + 1.5 * apart + if isGuarded { 0.5 } else { 0.0 } - falls as Real, at))
        }
        places.sort_by(|a, b| b.0.total_cmp(&a.0));
        places.into_iter().map(|(_, at)| at).find(|at| isGood(w, at))
    }

    // ---- hackers

    /// His finished factories that can train somebody who earns, and whom, the newest one last
    fn whoHacks(w: &Now, this: Idx<AIPlayer>) -> Vec<(Obj, ThingTemplateRef)> {
        let makes = |it: Obj| {
            let things = buttonsOf(w, it).map(|button| button.m_thingTemplate).filter(|thing| thing.is_some());
            things.into_iter().find(|thing| isPupil(w, *thing)).filter(|thing| BuildAssistant::isPossibleToMakeUnit(w, it, *thing))
        };
        let factories = Player::structures(w, w[this].m_player).filter(|it| isFinished(w, *it) && ProductionUpdate::of(w, *it).is_some());
        let mut all: Vec<(Obj, ThingTemplateRef)> = factories.filter_map(|it| Some((it, makes(it)?))).collect();
        all.sort_by_key(|(it, _)| w.number(*it));
        all
    }
    /// One more, as long as he pays for himself. What it puts money aside for
    fn trainHackers(w: &mut Now, this: Idx<AIPlayer>, earning: &Earning, keeps: u32) -> Real {
        let (player, home) = (w[this].m_player, w[this].m_baseCenter);
        let all = Self::whoHacks(w, this);
        let Some(&(last, hacker)) = all.last() else { return 0.0 };
        let price = |w: &Now, thing: ThingTemplateRef| ThingTemplate::calcCostToBuild(w, thing, Some(player)) as Real;
        let (costs, earned, lasts) = (price(w, hacker), earns(w, hacker), Self::lastsAt(w, this, &home));
        // Where there are several barracks, one of them is for hackers alone, and it stays so. Another one comes when one alone cannot train as many as it has put money aside for.
        let mut schools: Vec<Obj> = all.iter().map(|(it, _)| *it).filter(|it| w[this].m_income.m_schools.contains(&w.getID(*it))).collect();
        let line = earning.atOnce.min(IN_LINE);
        let isFull = w[this].m_income.m_purse >= (schools.len().max(1) * line) as Real * costs;
        let wants = if isFull { (schools.len() + 1).min(earning.schools) } else { schools.len().max(1) };
        for (it, _) in all.iter().rev() {
            // One is always left to the soldiers.
            if schools.len() < wants.min(all.len() - 1) && !schools.contains(it) {
                schools.push(*it)
            }
        }
        w[this].m_income.m_schools = schools.iter().map(|it| w.getID(*it)).collect();
        if !(lasts > earning.caution * costs / earned) {
            return 0.0;
        }
        let kind = w[last].m_template;
        if schools.len() < wants && Self::planned(w, this, |_, thing| thing == kind).is_empty() {
            let isOneBegun = Player::structures(w, player).any(|it| w[it].m_template == kind && isStanding(w, it) && !isFinished(w, it));
            let pays = (price(w, kind) + CAMP as Real * costs) / (CAMP as Real * earned);
            if !isOneBegun && lasts > earning.caution * pays && Self::canHaveOne(w, this, |_, thing| thing == kind).is_some() {
                Self::buildAround(w, this, kind, &home);
            }
        }
        // As long as there is none, one comes to the barracks of the soldiers now and then.
        let (now, mayShare) = (w.getFrame(), (ONE_IN * ThingTemplate::calcTimeToBuild(w, hacker, player)) as u32);
        let (factories, most) = if !schools.is_empty() {
            (schools, line)
        } else if now >= w[this].m_income.m_trainedIn + mayShare {
            (vec![last], 1)
        } else {
            return costs;
        };
        for factory in factories {
            let Some(production) = ProductionUpdate::of(w, factory).filter(|it| (w[*it].m_productionCount as usize) < most) else { continue };
            if !Self::hasMoneyFor(w, this, costs, keeps) {
                break;
            }
            let id = ProductionUpdate::requestUniqueUnitID(w, production);
            if ProductionUpdate::queueCreateUnit(w, production, hacker, id) {
                let income = &mut w[this].m_income;
                income.m_trainedIn = now;
                income.m_purse = if income.m_purse > costs { income.m_purse - costs } else { 0.0 }
            }
        }
        costs
    }
    /// Who hacks and does nothing gets a seat: in a house, or else in a camp behind the base.
    fn seatHackers(w: &mut Now, this: Idx<AIPlayer>) {
        let player = w[this].m_player;
        let hackers: Vec<Obj> = Player::objects(w, player).filter(|it| isHacker(w, *it) && !w[*it].isEffectivelyDead()).collect();
        if hackers.is_empty() && w[this].m_income.m_camps.is_empty() {
            return;
        }
        let mut camps = std::mem::take(&mut w[this].m_income.m_camps);
        let isMine = |id: &ObjectID| w.findObjectByID(*id).is_some_and(|it| !w[it].isEffectivelyDead() && Object::getControllingPlayer(w, it) == Some(player));
        camps.iter_mut().for_each(|camp| camp.m_hackers.retain(isMine));
        camps.retain(|camp| if camp.m_house == ObjectID::INVALID_ID { !camp.m_hackers.is_empty() } else { isMine(&camp.m_house) });
        for house in Player::structures(w, player).filter(|it| isFinished(w, *it) && isHouse(w, *it)) {
            let id = w.getID(house);
            if !camps.iter().any(|camp| camp.m_house == id) {
                camps.insert(0, Camp { m_at: *w[house].getPosition(), m_house: id, m_hackers: Vec::new() })
            }
            // Those whom scripts have sent there
            let inside: Vec<ObjectID> = w[house].m_contain.iter().flat_map(|contain| &w[*contain].m_containList).map(|rider| w.getID(*rider)).collect();
            camps.iter_mut().filter(|camp| camp.m_house != id).for_each(|camp| camp.m_hackers.retain(|it| !inside.contains(it)));
            let camp = camps.iter_mut().find(|camp| camp.m_house == id).expect("it has just been put there");
            camp.m_hackers.retain(|it| !inside.contains(it));
            camp.m_hackers.splice(0..0, inside);
        }
        let room = |w: &Now, camp: &Camp| match w.findObjectByID(camp.m_house).and_then(|house| w[house].m_contain) {
            Some(contain) => ContainModuleInterface::getContainMax(w, contain).max(0) as usize,
            None => CAMP,
        };
        for it in hackers {
            if w[it].m_containedBy.is_some() || !isIdle(w, it) {
                continue;
            }
            let id = w.getID(it);
            // Who was sent to a house and does nothing now has found no room there.
            let isOpen = |camp: &Camp| {
                let house = w.findObjectByID(camp.m_house);
                house.is_none_or(|house| ActionManager_canEnterObject(w, it, house, CommandSourceType::CMD_FROM_AI, CanEnterType::CHECK_CAPACITY))
            };
            camps.iter_mut().filter(|camp| !isOpen(camp)).for_each(|camp| camp.m_hackers.retain(|other| *other != id));
            let at = camps.iter().position(|camp| camp.m_hackers.contains(&id));
            let at = at.or_else(|| camps.iter().position(|camp| camp.m_hackers.len() < room(w, camp) && isOpen(camp)));
            let at = at.or_else(|| {
                let isGood = |w: &W, at: &Coord3D| {
                    let isHouse = |obj: Obj| Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE);
                    Pathfinder_isQuickPathAvailable(w, it, at)
                        && getClosestObject(w, Around::Pos(*at), AROUND_A_HOUSE, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D, isHouse).is_none()
                };
                let m_at = Self::placeApart(w, this, isGood)?;
                camps.push(Camp { m_at, ..Default::default() });
                Some(camps.len() - 1)
            });
            // Nowhere is room: he works where he stands.
            let Some(camp) = at.map(|at| &mut camps[at]) else {
                order(w, it, AICommandParms::new(AICommandType::AICMD_HACK_INTERNET, CommandSourceType::CMD_FROM_AI));
                continue;
            };
            if !camp.m_hackers.contains(&id) {
                camp.m_hackers.push(id)
            }
            // No team takes him from there.
            if let Some(ai) = w[it].m_ai {
                w[ai].m_isRecruitable = false
            }
            if let Some(house) = w.findObjectByID(camp.m_house) {
                orderTo(w, it, AICommandType::AICMD_ENTER, house, CommandSourceType::CMD_FROM_AI);
                continue;
            }
            let seat = camp.m_hackers.iter().position(|other| *other == id).unwrap_or(0) as i32;
            let seat = Coord3D { x: camp.m_at.x + (seat % 3 - 1) as Real * SEAT, y: camp.m_at.y + (seat / 3 - 1) as Real * SEAT, z: 0.0 };
            if isNear(w[it].getPosition(), &seat, 2.0 * SEAT) {
                order(w, it, AICommandParms::new(AICommandType::AICMD_HACK_INTERNET, CommandSourceType::CMD_FROM_AI))
            } else {
                moveTo(w, it, &seat)
            }
        }
        w[this].m_income.m_camps = camps
    }

    // ---- what the map has

    /// A soldier for each building that pays and lies within reach, whoever has it now
    fn takeWhatPays(w: &mut Now, this: Idx<AIPlayer>, earning: &Earning) {
        let (player, now, home) = (w[this].m_player, w.getFrame(), w[this].m_baseCenter);
        if w[this].m_income.m_onMap.is_none() {
            let pays = |it: &Obj| isStanding(w, *it) && !Object::isFactionStructure(w, *it) && earns(w, w[*it].m_template) > 0.0;
            let all: Vec<ObjectID> = allObjects(w).filter(pays).map(|it| w.getID(it)).collect();
            w[this].m_income.m_onMap = Some(all)
        }
        let isOut = |it: &Captor| {
            let isMine = |id: ObjectID| w.findObjectByID(id).is_some_and(|obj| Object::getControllingPlayer(w, obj) == Some(player));
            isMine(it.m_id) && !isMine(it.m_target) && w.findObjectByID(it.m_target).is_some() && it.m_until > now
        };
        let mut captors: Vec<Captor> = w[this].m_income.m_captors.iter().copied().filter(isOut).collect();
        let others = Self::basesOfOthers(w, player);
        let isWanted = |it: &Obj| {
            let (at, whose) = (w[*it].getPosition(), getRelationship(w, player, *it));
            whose != Relationship::ALLIES
                && Object::getControllingPlayer(w, *it) != Some(player)
                && !w[*it].isEffectivelyDead()
                && others.iter().all(|other| distSqr(at, other) * earning.reach * earning.reach >= distSqr(at, &home))
                && !captors.iter().any(|captor| captor.m_target == w.getID(*it))
                && !isHeld(w, player, at)
        };
        let mut targets: Vec<Obj> = w[this].m_income.m_onMap.iter().flatten().filter_map(|id| w.findObjectByID(*id)).filter(isWanted).collect();
        targets.sort_by(|a, b| distSqr(w[*a].getPosition(), &home).total_cmp(&distSqr(w[*b].getPosition(), &home)));
        for target in targets {
            if captors.len() >= earning.captors {
                break;
            }
            let at = *w[target].getPosition();
            let can = |it: Obj| {
                let isFree = w[it].m_containedBy.is_none() && !captors.iter().any(|captor| captor.m_id == w.getID(it)) && isIdle(w, it);
                let power = powerToCapture(w, it).filter(|_| isFree)?;
                let may = ActionManager_canDoSpecialPower(w, it, power, Some(target), None, CommandSourceType::CMD_FROM_AI, 0);
                may.then(|| (it, power, distSqr(w[it].getPosition(), &at)))
            };
            let soldiers = Player::objects(w, player).filter_map(can);
            let Some((soldier, power, far)) = soldiers.min_by(|a, b| a.2.total_cmp(&b.2)) else { break };
            Object_doSpecialPowerAtObject(w, soldier, power, target, 0, false);
            let m_until = now + ((CAPTOR_NEEDS + Sqrt(far) / CAPTOR_COMES) * stepsPerSecond(w) as Real) as u32;
            captors.push(Captor { m_id: w.getID(soldier), m_target: w.getID(target), m_until })
        }
        w[this].m_income.m_captors = captors
    }
}
