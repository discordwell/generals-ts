//! Not in the original: how a computer player grows when more than eight play (`isManyPlayers`). The original's follows a list of buildings made for one base and a small war: one factory of each kind, so many teams of a kind and
//! no more, and when the list is done the money lies there. Among many it asks every few seconds what its money is good for: a dozer, power, more supplies with somebody to guard them, another factory where all are busy,
//! upgrades, a superweapon; what makes money without supplies stands in income.rs. All of it goes the way of everything else: into the list of the base, to a dozer, and it is paid for.
//!
//! What a level can is a row of numbers and no program of its own. Where the army goes is not said here but in war.rs.

use crate::*;
use economy::{BuildAssistant, ProductionUpdate};
use math::basetype::PI;
use math::trig::{Cos, Sin};
use members::members;
use text::AsciiString;

pub struct Growth {
    /// Seconds from one decision to the next
    seconds: i32,
    /// Money that stays for what its scripts want
    keeps: u32,
    /// So many buildings at the same time, and so many teams of a kind
    sites: usize,
    /// So many factories of each kind for each base
    factories: usize,
    /// So many places with supplies, the first one is home
    bases: usize,
    /// What defends each of them but the home, which has its scripts
    guards: usize,
    /// While it is rich: so many times as many teams of a kind as its scripts allow
    teams: i32,
    /// What makes money without supplies: income.rs
    earning: Earning,
    superweapons: usize,
    buysUpgrades: bool,
}
const EASY: Growth = Growth {
    seconds: 45,
    keeps: 5000,
    sites: 1,
    factories: 2,
    bases: 1,
    guards: 0,
    teams: 1,
    earning: Earning { from: 10, share: 0.15, atOnce: 1, schools: 1, caution: 3.0, bare: 1.0e9, captors: 1, reach: 1.0 },
    superweapons: 0,
    buysUpgrades: false,
};
const MEDIUM: Growth = Growth {
    seconds: 15,
    keeps: 2500,
    sites: 1,
    factories: 2,
    bases: 2,
    guards: 1,
    teams: 2,
    earning: Earning { from: 6, share: 0.3, atOnce: 2, schools: 1, caution: 2.0, bare: 2500.0, captors: 2, reach: 1.0 },
    superweapons: 1,
    buysUpgrades: true,
};
const HARD: Growth = Growth {
    seconds: 5,
    keeps: 1500,
    sites: 3,
    factories: 3,
    bases: 12,
    guards: 2,
    teams: 4,
    earning: Earning { from: 3, share: 0.35, atOnce: 3, schools: 2, caution: 1.25, bare: 700.0, captors: 4, reach: 1.0 },
    superweapons: 4,
    buysUpgrades: true,
};
/// It buys what earns out of its own purse (many.rs): here it only takes what the map has, and seats its hackers.
const BRUTAL: Growth = Growth { earning: Earning { from: NEVER, share: 0.0, ..HARD.earning }, ..HARD };
const NEVER: u32 = 10000;
/// For so much more money in hand its armies may be as large once more.
const ANOTHER_ARMY: u32 = 10000;
/// With more units than that on the whole map it trains only what its scripts want. Where nobody is beaten for hours the money of the strongest would make armies of thousands, and at some time no machine could play them any more.
/// An ordinary war of sixty-four has 4,000 to 5,000 at its height. With 8,000 the clock of one that lasted four hours was just too slow on eight processors of 4.3 GHz.
const MOST_UNITS: u32 = 6000;
/// The same for one more factory of each kind, one more building at the same time, and one more superweapon
const ANOTHER_FACTORY: u32 = 10000;
const ANOTHER_SITE: u32 = 20000;
const ANOTHER_SUPERWEAPON: u32 = 40000;
/// Supplies that are worth a base
const WORTH_A_BASE: i32 = 5000;
/// So far around a supply centre stands what guards it, in units of the map.
const GUARDS_WITHIN: Real = 300.0;
const FACTORIES: [KindOfType; 3] = [KindOfType::KINDOF_FS_WARFACTORY, KindOfType::KINDOF_FS_BARRACKS, KindOfType::KINDOF_FS_AIRFIELD];

#[members(Grows)]
impl AIPlayer {
    /// How it grows, or None where it is the original's
    pub fn growth(w: &W, this: Idx<AIPlayer>) -> Option<&'static Growth> {
        (isManyPlayers(w) && Self::isSkirmishAI(w, this)).then(|| match w[this].m_difficulty {
            GameDifficulty::DIFFICULTY_EASY => &EASY,
            GameDifficulty::DIFFICULTY_NORMAL => &MEDIUM,
            GameDifficulty::DIFFICULTY_BRUTAL => &BRUTAL,
            _ => &HARD,
        })
    }
    fn isRich(w: &W, this: Idx<AIPlayer>, growth: &Growth) -> bool {
        w[w[this].m_player].m_money.countMoney() > growth.keeps + Self::putAside(w, this)
    }
    /// How many teams of a kind there may be, and how many of them in the making: so many as its scripts allow, and more as its money grows.
    pub fn mostTeams(w: &W, this: Idx<AIPlayer>, proto: Idx<TeamPrototype>) -> (i32, usize) {
        let info = &w[proto].m_teamTemplate;
        let growth = Self::growth(w, this).filter(|growth| !w[this].m_income.m_isCrowded && Self::isRich(w, this, growth));
        let Some(growth) = growth else { return (info.m_maxInstances, 1) };
        // Of those who do not fight there are so many as the scripts want: hackers are trained by income.rs, in a barracks of their own.
        if costOfFighters(w, proto) == 0 {
            return (info.m_maxInstances, 1);
        }
        let more = Self::more(w, this, ANOTHER_ARMY);
        (info.m_maxInstances.saturating_mul(growth.teams.saturating_mul(1 + more as i32)), growth.sites + more)
    }
    /// How often this much money lies in its hand: for what there may be more of then
    fn more(w: &W, this: Idx<AIPlayer>, each: u32) -> usize {
        (w[w[this].m_player].m_money.countMoney() / each) as usize
    }
    pub(crate) fn isTimeToGrow(w: &W, this: Idx<AIPlayer>) -> bool {
        Self::growth(w, this).is_some_and(|growth| isTimeFor(w, 11 * w[this].m_playerIndex as u32, seconds(w, growth.seconds) as u32))
    }
    /// One decision, if it is time for one. Not all think in the same frame.
    pub fn grow(w: &mut Now, this: Idx<AIPlayer>) {
        let Some(growth) = Self::growth(w, this) else { return };
        let player = w[this].m_player;
        if !Self::isTimeToGrow(w, this) || !w[player].m_canBuildBase {
            return;
        }
        let units = w.the::<PlayerList>().m_players.iter().map(|player| Player::strength(w, *player).0).sum::<u32>();
        w[this].m_income.m_isCrowded = units > MOST_UNITS;
        Self::forgetWhatNobodyBuilds(w, this);
        Self::earnMore(w, this, &growth.earning, growth.keeps);
        if !Self::isRich(w, this, growth) || Self::waitsForItsFirstCenter(w, this, growth) {
            return;
        }
        if growth.buysUpgrades {
            Self::buyAnyUpgrade(w, this, growth)
        }
        // As many teams as its money is good for, while a factory does nothing. Brutal trains no teams, and lets no factory wait.
        let teams = if units > MOST_UNITS || AISkirmishPlayer::isBrutal(w, this) { 0 } else { Self::more(w, this, ANOTHER_ARMY) };
        for i in 0..teams {
            let queued = w[this].m_teamBuildQueue.len();
            if !Self::trainMore(w, this) {
                break;
            }
            // Its factories begin at once, or the next team would count on the same ones. Of those that wait already there is nothing new behind the first time: one with 800,000 dollars asked all its teams eighty times for all its units, and the match stood still for a second.
            if i == 0 { Self::queueUnits(w, this) } else { Self::queueUnitsFrom(w, this, queued) }
        }
        let standing: Vec<Obj> = Player::structures(w, player).collect();
        let centers = Self::placesWithSupplies(w, this, &standing);
        // One more dozer for each place, and for each building that is built at the same time
        let dozers = Player::workers(w, player).filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_DOZER) && !isGatherer(w, *it)).count();
        let sites = growth.sites + Self::more(w, this, ANOTHER_SITE);
        let earners = Self::sitesForIncome(w, this) + 1;
        if dozers < (sites + earners.min(growth.earning.atOnce)).max(centers.len()).min(8 + Self::more(w, this, ANOTHER_FACTORY)) {
            Self::queueDozer(w, this)
        }
        let free = sites.saturating_sub(Self::sites(w, this));
        if free > 0 && Self::buildMore(w, this, growth, &standing, &centers) {
            // With much money in hand more factories at once
            for _ in 1..free.min(Self::more(w, this, ANOTHER_FACTORY)) {
                if !Self::buildFactory(w, this, growth, &standing, centers.len()) {
                    break;
                }
            }
        }
    }

    /// Its scripts give up whoever has less than 2,000 dollars and neither a finished supply center, nor somebody who fetches, nor oil: he sells all that he has, and is out. They reckon with the money of a small war and with nobody who spends
    /// it beside them. Who bought barracks and dozers of it at once was out in the second minute, hit by nobody: up to one in three of the Air Force General's. So the first center comes before all that is bought here, but where there is more money
    /// than that, or none stands after so long.
    fn waitsForItsFirstCenter(w: &W, this: Idx<AIPlayer>, growth: &Growth) -> bool {
        const SMALL_WAR: u32 = 10000;
        const PATIENCE: i32 = 180;
        let player = w[this].m_player;
        // Workers of the GLA fetch too, and it has one from the beginning.
        let isIncome = |it: Obj| {
            let isBuilt = !hasStatus(w, it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
            Object::isKindOf(w, it, KindOfType::KINDOF_HARVESTER) || isBuilt && Object::isKindOf(w, it, KindOfType::KINDOF_FS_SUPPLY_CENTER)
        };
        w.getFrame() < seconds(w, PATIENCE) as u32 && w[player].m_money.countMoney() <= SMALL_WAR + growth.keeps && !Player::objects(w, player).any(isIncome)
    }
    /// What comes next, could be paid for and has still not been begun after two minutes comes next no more: there is no room for it, or nobody gets there. Only the first of these is ever tried, so one such place once kept a computer with
    /// 60,000 dollars from building anything else. Its scripts may ask for it again.
    fn forgetWhatNobodyBuilds(w: &mut Now, this: Idx<AIPlayer>) {
        let (player, now, patience) = (w[this].m_player, w.getFrame(), seconds(w, 120) as u32);
        let money = w[player].m_money.countMoney();
        let mut waits = Vec::new();
        for i in 0..w[player].m_pBuildList.len() {
            let info = &w[player].m_pBuildList[i];
            let isNext = info.m_priorityBuild && info.isBuildable() && w.findObjectByID(info.m_objectID).is_none();
            let Some(thing) = findTemplate(w, &info.m_templateName).filter(|_| isNext) else { continue };
            if ThingTemplate::calcCostToBuild(w, thing, Some(player)) as u32 > money {
                continue;
            }
            let m_at = info.m_location;
            let m_since = w[this].m_income.m_unbegun.iter().find(|it| it.m_at == m_at).map_or(now, |it| it.m_since);
            if m_since + patience > now { waits.push(Spot { m_at, m_since }) } else { w[player].m_pBuildList[i].m_priorityBuild = false }
        }
        w[this].m_income.m_unbegun = waits;
        // What was to be built once and has fallen or comes no more goes from the list, which would grow for as long as somebody is strong: after three hours one had 7,300 such places, and looked at each of them every two seconds.
        w[player].m_pBuildList.retain(|info| !info.m_isExtra || info.m_priorityBuild || info.m_objectID != ObjectID::INVALID_ID)
    }

    /// Its scripts want few teams at a time, and late in a war it earns more than these cost. So while money lies there and a factory does nothing it makes a team that fights, whatever its scripts say: of two that it could make the dearer one. False: there is none.
    fn trainMore(w: &mut Now, this: Idx<AIPlayer>) -> bool {
        let all = &w[w[this].m_player].m_playerTeamPrototypes;
        let mut kinds: Vec<(Idx<TeamPrototype>, u32)> = all.iter().map(|kind| (*kind, costOfFighters(w, *kind))).filter(|(_, cost)| *cost > 0).collect();
        let mut factories = Factories::new();
        kinds.retain(|(kind, _)| Self::mayHaveAnother(w, this, *kind) && Self::isPossibleToBuildTeam(w, this, *kind, true, &mut factories).0);
        if kinds.is_empty() {
            return false;
        }
        let mut draw = || kinds[w.int(0, kinds.len() as i32 - 1) as usize];
        let (one, other) = (draw(), draw());
        Self::buildSpecificAITeam(w, this, if one.1 >= other.1 { one.0 } else { other.0 }, false);
        true
    }

    /// What is being built, and what comes next and could begin at once. What is for income has a line of its own.
    fn sites(w: &Now, this: Idx<AIPlayer>) -> usize {
        let player = w[this].m_player;
        let money = w[player].m_money.countMoney();
        let isOne = |info: &&BuildListInfo| match w.findObjectByID(info.m_objectID) {
            Some(building) => hasStatus(w, building, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) && !Self::isForIncome(w, w[building].m_template),
            None => {
                let Some(thing) = findTemplate(w, &info.m_templateName).filter(|_| info.m_priorityBuild && info.isBuildable()) else { return false };
                if Self::isForIncome(w, thing) {
                    return false;
                }
                ThingTemplate::calcCostToBuild(w, thing, Some(player)) as u32 <= money && Self::isLocationSafe(w, this, &info.m_location, thing)
            }
        };
        w[player].m_pBuildList.iter().filter(isOne).count()
    }
    /// Its supply centres that still have something to fetch
    fn placesWithSupplies(w: &W, this: Idx<AIPlayer>, standing: &[Obj]) -> Vec<Obj> {
        let player = w[this].m_player;
        let isCenter = |it: &Obj| Object::isKindOf(w, *it, KindOfType::KINDOF_FS_SUPPLY_CENTER);
        let hasSupplies = |it: &Obj| {
            let isFull = |source| cashIn(w, source).is_some_and(|cash| cash > 0) && getRelationship(w, player, source) != Relationship::ENEMIES;
            findCloseBy(w, *it, KindOfType::KINDOF_SUPPLY_SOURCE, isFull).is_some()
        };
        standing.iter().copied().filter(isCenter).filter(hasSupplies).collect()
    }
    /// The first of these that it lacks, can have and has room for. What has no room holds up nothing. False: there is nothing.
    fn buildMore(w: &mut Now, this: Idx<AIPlayer>, growth: &Growth, standing: &[Obj], centers: &[Obj]) -> bool {
        let player = w[this].m_player;
        let count = |w: &W, kind: KindOfType| standing.iter().filter(|it| Object::isKindOf(w, **it, kind)).count();
        let home = w[this].m_baseCenter;
        // Where no building makes dozers any more the last one is the last. Who loses him then never builds again: one computer lived so for an hour, with 600,000 dollars in hand.
        let makesDozers = |it: &Obj| {
            economy::buttonsOf(w, *it)
                .any(|button| button.m_thingTemplate.is_some() && rules(w).thing(button.m_thingTemplate).isKindOf(KindOfType::KINDOF_DOZER))
        };
        if !standing.iter().any(makesDozers)
            && Self::planned(w, this, |w, thing| rules(w).thing(thing).isKindOf(KindOfType::KINDOF_COMMANDCENTER)).is_empty()
            && let Some(center) = Self::canHave(w, this, KindOfType::KINDOF_COMMANDCENTER)
            && Self::buildAround(w, this, center, &home)
        {
            return true;
        }
        if !w[player].m_energy.hasSufficientPower(w.getFrame())
            && let Some(plant) = Self::canHave(w, this, KindOfType::KINDOF_FS_POWER)
            && Self::buildAround(w, this, plant, &home)
        {
            return true;
        }
        // Who cannot train anybody any more begins again, and if not at home then wherever something of his stands.
        if count(w, KindOfType::KINDOF_FS_WARFACTORY) + count(w, KindOfType::KINDOF_FS_BARRACKS) == 0 {
            let first = [KindOfType::KINDOF_FS_BARRACKS, KindOfType::KINDOF_FS_WARFACTORY, KindOfType::KINDOF_COMMANDCENTER];
            if let Some(factory) = first.into_iter().find_map(|kind| Self::canHave(w, this, kind)) {
                let places = std::iter::once(home).chain(standing.iter().map(|it| *w[*it].getPosition())).take(8).collect::<Vec<_>>();
                return places.iter().any(|place| Self::buildAround(w, this, factory, place));
            }
        }
        // With much money in hand it is not land that it lacks, but somebody who makes soldiers of it.
        if Self::more(w, this, ANOTHER_FACTORY) > 0 && Self::buildFactory(w, this, growth, standing, centers.len()) {
            return true;
        }
        // Land. What guards it comes before the next place.
        let outside: Vec<Coord3D> = centers.iter().map(|it| *w[*it].getPosition()).filter(|at| distSqr(at, &home) > GUARDS_WITHIN * GUARDS_WITHIN).collect();
        for at in outside {
            let isNear = |it: &&Obj| {
                Object::isKindOf(w, **it, KindOfType::KINDOF_FS_BASE_DEFENSE) && distSqr(w[**it].getPosition(), &at) < GUARDS_WITHIN * GUARDS_WITHIN
            };
            if standing.iter().filter(isNear).count() < growth.guards
                && let Some(guard) = Self::canHave(w, this, KindOfType::KINDOF_FS_BASE_DEFENSE)
                && Self::buildAround(w, this, guard, &at)
            {
                return true;
            }
        }
        if centers.len() < growth.bases
            && Self::findSupplyCenter(w, this, WORTH_A_BASE).and_then(|source| cashIn(w, source)).is_some_and(|cash| cash * 2 >= WORTH_A_BASE)
            && let Some(center) = Self::canHave(w, this, KindOfType::KINDOF_FS_SUPPLY_CENTER)
        {
            let (name, before) = (nameOf(w, center), w[player].m_pBuildList.len());
            Self::buildBySupplies(w, this, WORTH_A_BASE, &name);
            if w[player].m_pBuildList.len() > before {
                return true;
            }
        }
        if Self::buildFactory(w, this, growth, standing, centers.len()) {
            return true;
        }
        let superweapons = if growth.superweapons > 0 { growth.superweapons + Self::more(w, this, ANOTHER_SUPERWEAPON) } else { 0 };
        count(w, KindOfType::KINDOF_FS_SUPERWEAPON) < superweapons
            && Self::canHave(w, this, KindOfType::KINDOF_FS_SUPERWEAPON).is_some_and(|thing| Self::buildAround(w, this, thing, &home))
    }
    /// Another factory of the kind of which it has the fewest, if all of them are at work
    fn buildFactory(w: &mut Now, this: Idx<AIPlayer>, growth: &Growth, standing: &[Obj], places: usize) -> bool {
        let home = w[this].m_baseCenter;
        let more = Self::more(w, this, ANOTHER_FACTORY);
        let (most, isRich) = (growth.factories * places.max(1) + more, more > 1);
        // A barracks of the hackers is none for soldiers.
        let standing: Vec<Obj> = standing.iter().copied().filter(|it| !w[this].m_income.m_schools.contains(&w.getID(*it))).collect();
        let planned = |kind: KindOfType| Self::planned(w, this, |w, thing| rules(w).thing(thing).isKindOf(kind)).len();
        let mut kinds = FACTORIES.map(|kind| (standing.iter().filter(|it| Object::isKindOf(w, **it, kind)).count() + planned(kind), kind));
        kinds.sort_by_key(|(count, _)| *count);
        for (count, kind) in kinds {
            // One that is being built will be idle soon: only who has much money does not wait for it.
            let isSite = |it: &Obj| hasStatus(w, *it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
            let isIdle = |it: &Obj| {
                Object::isKindOf(w, *it, kind) && ProductionUpdate::of(w, *it).is_some_and(|it| w[it].m_productionCount == 0) && !(isRich && isSite(it))
            };
            if count < most
                && !standing.iter().any(isIdle)
                && let Some(factory) = Self::canHave(w, this, kind)
                && Self::buildAround(w, this, factory, &home)
            {
                return true;
            }
        }
        false
    }
    /// What of this kind one of its dozers has a button for, and it may build now and can pay beside what it keeps
    fn canHave(w: &Now, this: Idx<AIPlayer>, kind: KindOfType) -> Option<ThingTemplateRef> {
        Self::canHaveOne(w, this, |w, thing| rules(w).thing(thing).isKindOf(kind))
    }
    pub(crate) fn canHaveOne(w: &Now, this: Idx<AIPlayer>, isOne: impl Fn(&W, ThingTemplateRef) -> bool) -> Option<ThingTemplateRef> {
        let player = w[this].m_player;
        let dozer = Player::workers(w, player).find(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_DOZER))?;
        let money = w[player].m_money.countMoney();
        let can = |thing: &ThingTemplateRef| {
            isOne(w, *thing)
                && BuildAssistant::isPossibleToMakeUnit(w, dozer, *thing)
                && Player::canBuildMoreOfType(w, player, *thing)
                && ThingTemplate::calcCostToBuild(w, *thing, Some(player)) as u32 <= money
        };
        economy::buttonsOf(w, dozer).map(|button| button.m_thingTemplate).filter(|thing| thing.is_some()).find(can)
    }
    /// Somewhere near `middle` where there is room. If there is none in some tries, it thinks again the next time.
    fn buildAround(w: &mut Now, this: Idx<AIPlayer>, thing: ThingTemplateRef, middle: &Coord3D) -> bool {
        // Whoever has much has a large base, and looks farther out for room.
        let tries = 16 + 4 * Self::more(w, this, ANOTHER_FACTORY).min(10) as i32;
        let (player, angle) = (w[this].m_player, rules(w).thing(thing).m_placementViewAngle);
        for i in 0..tries {
            let radius = if w[this].m_baseRadius > 200.0 { w[this].m_baseRadius } else { 200.0 };
            let far = 80.0 + radius * 1.5 * i as Real / 16.0;
            let direction = w.real(0.0, 2.0 * PI);
            let at = Coord3D { x: middle.x + far * Cos(direction), y: middle.y + far * Sin(direction), z: 0.0 };
            if isLegal(w, player, thing, &at, angle, FREE_AND_REACHABLE) && Self::isLocationSafe(w, this, &at, thing) {
                let name = nameOf(w, thing);
                Self::addToPriorityBuildList(w, this, &name, &at, angle);
                return true;
            }
        }
        false
    }
    /// The first upgrade that one of its buildings has a button for, and that leaves it what it keeps
    fn buyAnyUpgrade(w: &mut Now, this: Idx<AIPlayer>, growth: &Growth) {
        let player = w[this].m_player;
        let spare = w[player].m_money.countMoney().saturating_sub(growth.keeps);
        let isWanted = |upgrade: &UpgradeTemplateRef| {
            let template = &rules(w).TheUpgradeCenter[*upgrade];
            template.m_type == UpgradeType::UPGRADE_TYPE_PLAYER
                && !w[player].hasUpgradeInProduction(template.m_upgradeMask)
                && !w[player].hasUpgradeComplete(template.m_upgradeMask)
                && template.calcCostToBuild() as u32 <= spare
        };
        let buildings = Player::objects(w, player).filter(|it| ProductionUpdate::of(w, *it).is_some_and(|it| w[it].m_productionCount == 0));
        let found = buildings.flat_map(|it| economy::buttonsOf(w, it).map(move |button| (it, button)));
        let found = found.filter(|(it, button)| {
            button.m_command == GUICommandType::GUI_COMMAND_PLAYER_UPGRADE
                && button.m_upgradeTemplate.is_some()
                && isWanted(&button.m_upgradeTemplate)
                && economy::canProduceUpgrade(w, *it, button.m_upgradeTemplate)
        });
        let first = found.map(|(_, button)| button.m_upgradeTemplate).next();
        if let Some(upgrade) = first {
            let name = rules(w).TheUpgradeCenter[upgrade].m_name.clone();
            Self::buildUpgrade(w, this, &name)
        }
    }
}
/// What a team of this kind costs when it is complete. 0: somebody in it does not fight, or it is nobody at all.
fn costOfFighters(w: &W, proto: Idx<TeamPrototype>) -> u32 {
    let mut sum = 0;
    for unit in &w[proto].m_teamTemplate.m_unitsInfo {
        let Some(thing) = findTemplate(w, &unit.unitThingName).map(|thing| rules(w).thing(thing)) else { return 0 };
        if !thing.isKindOf(KindOfType::KINDOF_CAN_ATTACK) {
            return 0;
        }
        sum += thing.m_buildCost as u32 * unit.maxUnits.max(0) as u32
    }
    sum
}
fn isGatherer(w: &W, it: Obj) -> bool {
    Object::getSupplyTruckAI(w, it).is_some_and(|truck| isGathering(w, truck))
}
fn nameOf(w: &W, thing: ThingTemplateRef) -> AsciiString {
    rules(w).thing(thing).m_nameString.clone()
}
