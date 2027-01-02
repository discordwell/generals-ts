//! Not in the original: Brutal, the fourth level of computer players, above Hard.
//!
//! It is stronger because it plays better. It has no money from nowhere, which the scripts of the other levels give them, it sees no more than its own see (known.rs), and it gives the orders that a player can give, at most once a second
//! to one and the same. What it does:
//!
//! - it builds its base in an order of its own, from what its dozers have buttons for, and lets no money lie: who gathers and what makes money first, then several factories that are always at work,
//! - it trains what is best against those whom it has seen (worth.rs),
//! - its soldiers gather and set out together, turn back from who is stronger, and go to be repaired (troops.rs),
//! - it uses what its general has learned, and its superweapons, where it knows the most of an enemy (strikes.rs).
//!
//! It knows no thing by name and asks each what it has, so it plays every side, also one of a pack.

use crate::*;
use economy::{BuildAssistant, ProductionEntry, ProductionUpdate};
use members::members;

/// So many dozers
const DOZERS: usize = 3;
/// So many buildings at the same time
const SITES: usize = 3;
/// It trains more than one at a time in a factory when it has so much money.
const RICH: u32 = 6000;

/// What its money is for. Each has a share of it, and whoever has had the least of his share is next: so nobody starves when several want something, and where nobody wants anything the others have it all.
#[derive(Clone, Copy, PartialEq)]
pub enum Purse {
    /// What brings more money: supply centers, who gathers, dozers, and what soldiers have to learn to capture oil
    Income,
    /// Soldiers, and guns for the base
    Army,
    /// Factories, and what lets them train more and better
    Base,
}
const PURSES: [Purse; 3] = [Purse::Income, Purse::Army, Purse::Base];
/// Something that it can have now if it pays for it
pub enum Buy {
    Building(ThingTemplateRef, KindOfType),
    Soldier(Obj, ThingTemplateRef),
    Dozer,
    Gatherer,
    Upgrade(text::AsciiString),
}
/// Whom it knows of its enemies and what they have cost together, and by kinds what it has against them, the guns of its base too
pub struct Sides {
    others: Vec<(Fighter, Real)>,
    own: Vec<(ThingTemplateRef, Real)>,
}

#[members(PlaysBrutal)]
impl AISkirmishPlayer {
    pub fn isBrutal(w: &W, this: Idx<AIPlayer>) -> bool {
        w[this].m_difficulty == GameDifficulty::DIFFICULTY_BRUTAL
    }
    pub(crate) fn isTimeForBrutal(w: &W, this: Idx<AISkirmishPlayer>) -> bool {
        isTimeFor(w, 7 * w[this].m_playerIndex as u32, stepsPerSecond(w))
    }
    /// Its turn, once a second. Not all think in the same step.
    pub fn playBrutal(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        if !Self::isTimeForBrutal(w, this) {
            return;
        }
        if !w[this].m_brutal.m_hasBegun {
            let places = Self::placesOfOthers(w, this);
            let brutal = &mut w[this].m_brutal;
            (brutal.m_hasBegun, brutal.m_unseenPlaces) = (true, places)
        }
        w.timed("look", |w| {
            Self::lookAround(w, this);
            Self::mourn(w, this)
        });
        w.timed("learn", |w| Self::learn(w, this));
        w.timed("build", |w| {
            Self::saveWorkers(w, this);
            Self::lookAfterSites(w, this)
        });
        w.timed("spend", |w| {
            Self::spend(w, this);
            Self::hack(w, this)
        });
        w.timed("hand", |w| Self::lead(w, this));
        w.timed("lead", |w| Self::leadTroops(w, this));
        if ways::AIM() > 0.0 {
            w.timed("aim", |w| Self::aim(w, this))
        }
        w.timed("strike", |w| Self::strike(w, this))
    }

    // ---- what its money is for

    /// What it has in hand, without what is put aside for something that earns
    pub(crate) fn purse(w: &W, this: Idx<AISkirmishPlayer>) -> u32 {
        w[w[this].m_player].m_money.countMoney().saturating_sub(AIPlayer::putAside(w, this.up()))
    }

    fn spend(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let now = w.getFrame();
        w[this].m_brutal.m_vain.retain(|it| it.m_until > now);
        if ways::FADES() > 0.0 {
            w[this].m_brutal.m_spent.iter_mut().for_each(|it| *it *= 1.0 - 1.0 / ways::FADES())
        }
        // No more than some orders in a second
        let mut failed: Vec<Purse> = Vec::new();
        for _ in 0..8 {
            let Some((purse, buy)) = Self::nextOf(w, this, &failed) else { return };
            let cost = Self::priceOf(w, this, &buy);
            if cost > Self::purse(w, this) {
                return; // It saves for it.
            }
            let kind = if let Buy::Building(_, kind) = buy { Some(kind) } else { None };
            if Self::buy(w, this, buy) {
                w[this].m_brutal.m_spent[purse as usize] += cost as Real
            } else if let Some(kind) = kind {
                let m_until = now + seconds(w, 8) as u32;
                w[this].m_brutal.m_vain.push(Vain { m_kind: kind.0, m_until })
            } else {
                failed.push(purse)
            }
        }
    }
    /// What it buys next, and out of which purse. Not out of those in which just now nothing could be had after all
    pub(crate) fn nextOf(w: &mut Now, this: Idx<AISkirmishPlayer>, failed: &[Purse]) -> Option<(Purse, Buy)> {
        let player = w[this].m_player;
        let mut wants: Vec<Purse> = PURSES.into_iter().filter(|purse| !failed.contains(purse)).collect();
        let standing = Self::buildings(w, player);
        let first = Self::opening(w, this, &standing);
        let hasBarracks = standing.iter().any(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_FS_BARRACKS));
        let shares = Self::shares(w, this, &standing);
        let first = first.filter(|_| !hasBarracks || shares[2] > 0.0);
        let least = |w: &Now, purse: Purse| {
            if shares[purse as usize] > 0.0 { w[this].m_brutal.m_spent[purse as usize] / shares[purse as usize] } else { Real::MAX }
        };
        // The first buildings come before all shares.
        let isSafe = shares[Purse::Income as usize] > 0.0;
        let oil = || if isSafe && !isManyPlayers(w) { Self::wantOfOil(w, this, &standing) } else { None };
        if let Some(buy) = Self::wantAmongMany(w, this, &standing, isSafe).or_else(oil) {
            Some((Purse::Income, buy))
        } else if isSafe && Self::missingGatherers(w, this) > 0 && AIPlayer::findMaker(w, this.up(), KindOfType::KINDOF_HARVESTER, false).is_some() {
            // Each who gathers has brought what he has cost after a minute or two.
            Some((Purse::Income, Buy::Gatherer))
        } else if let Some(buy) = first {
            Some((Purse::Base, buy))
        } else {
            wants.sort_by(|a, b| least(w, *a).total_cmp(&least(w, *b)));
            let mut found = None;
            while let Some(&purse) = wants.first() {
                if let Some(buy) = Self::wantOf(w, this, purse, &standing) {
                    found = Some((purse, buy));
                    break;
                }
                wants.remove(0);
            }
            found
        }
    }
    /// The shares of its money. Who has less at home than an enemy brings there, or than is wise at this time of a game, needs nothing but soldiers and guns: then the others get none.
    fn shares(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> [Real; 3] {
        let minutes = w.getFrame() as Real / seconds(w, 60) as Real;
        let base = w[this].m_baseCenter;
        let guns = standing.iter().filter(|it| Object::isKindOf(w, **it, KindOfType::KINDOF_FS_BASE_DEFENSE));
        let isAtHome = |it: &&Obj| distSqr(w[**it].getPosition(), &base) < 1200.0 * 1200.0;
        let has: Real = Self::soldiers(w, w[this].m_player).iter().chain(guns).filter(isAtHome).map(|it| costOf(w, *it)).sum();
        // Among many the next base is so near that those who stand in it would be an alarm that never ends.
        let danger = if isManyPlayers(w) { Self::mightOfInvaders(w, this, 1200.0) } else { Self::mightAround(w, this, &base, 1200.0) };
        let wise = within(ways::WISE() * (minutes - ways::WISE_FROM()), 0.0, 12000.0);
        if has < danger * ways::ALARM() {
            return [0.0, 1.0, 0.0];
        }
        // At first nobody comes: nothing but what earns and what one needs for the rest.
        if minutes < ways::WISE_FROM() {
            return [1.0, 0.0, 1.0];
        }
        if has < wise {
            return [ways::LOW_INCOME(), 1.0, ways::LOW_BASE()];
        }
        let income = if minutes < ways::EARLY() { ways::INCOME_EARLY() } else { ways::INCOME() };
        [income + ways::INCOME_LATER() * minutes, ways::ARMY() + ways::ARMY_LATER() * minutes, ways::BASE()]
    }
    /// The buildings without which nothing goes, in this order, as soon as each can be had. Vehicles cost much, so their factory comes when somebody gathers and the first soldiers are there.
    fn opening(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> Option<Buy> {
        use KindOfType as K;
        let minutes = w.getFrame() as Real / seconds(w, 60) as Real;
        let order = [K::KINDOF_FS_POWER, K::KINDOF_FS_BARRACKS, K::KINDOF_FS_SUPPLY_CENTER, K::KINDOF_FS_WARFACTORY];
        let isMissing = |kind: &K| !standing.iter().any(|it| Object::isKindOf(w, *it, *kind));
        let isTime = |kind: &K| *kind != K::KINDOF_FS_WARFACTORY || minutes > ways::FIRST_FACTORY();
        let first = order.into_iter().filter(isMissing).filter(isTime).find_map(|kind| Self::buildingOf(w, this, kind, standing));
        // Before one can be trained who works unseen some of these has to stand.
        let tech = [K::KINDOF_FS_STRATEGY_CENTER, K::KINDOF_FS_TECHNOLOGY, K::KINDOF_FS_ADVANCED_TECH];
        first.or_else(|| {
            let isWanted = minutes > ways::UNSEEN_TECH() && tech.iter().all(isMissing) && Self::hasWorkForUnseen(w, this, standing);
            tech.into_iter().filter(|_| isWanted).find_map(|kind| Self::buildingOf(w, this, kind, standing))
        })
    }
    fn wantOf(w: &mut Now, this: Idx<AISkirmishPlayer>, purse: Purse, standing: &[Obj]) -> Option<Buy> {
        match purse {
            Purse::Income => Self::wantOfIncome(w, this, standing),
            Purse::Army => Self::wantOfArmy(w, this, standing),
            Purse::Base => Self::wantOfBase(w, this, standing),
        }
    }
    fn wantOfIncome(w: &mut Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> Option<Buy> {
        use KindOfType as K;
        let (ai, player) = (this.up::<AIPlayer>(), w[this].m_player);
        let isQuiet = Self::isQuiet(w, this, &{ w[this].m_baseCenter });
        let dozers = Player::objects(w, player).filter(|it| Object::isKindOf(w, *it, K::KINDOF_DOZER) && !isGathering_(w, *it)).count();
        let most = if w.getFrame() < seconds(w, 150) as u32 { 2 } else { DOZERS };
        if dozers < if isQuiet { most } else { 1 } && !AIPlayer::dozerInQueue(w, ai) {
            return Some(Buy::Dozer);
        }
        let missing = Self::missingGatherers(w, this);
        if missing > 0 && AIPlayer::findMaker(w, ai, K::KINDOF_HARVESTER, false).is_some() {
            return Some(Buy::Gatherer);
        }
        let count = |kind: K| standing.iter().filter(|it| Object::isKindOf(w, **it, kind)).count();
        let minutes = w.getFrame() as Real / seconds(w, 60) as Real;
        let most = if minutes < ways::MORE_CENTERS() { if minutes < ways::SECOND() { 1.0 } else { ways::CENTERS_EARLY() } } else { ways::CENTERS() };
        if missing < 2
            && count(K::KINDOF_FS_SUPPLY_CENTER) < most as usize
            && let Some(buy) = Self::buildingOf(w, this, K::KINDOF_FS_SUPPLY_CENTER, standing)
        {
            return Some(buy);
        }
        if isManyPlayers(w) {
            return Self::wantOfWealth(w, this, standing);
        }
        for kind in [K::KINDOF_FS_SUPPLY_DROPZONE, K::KINDOF_FS_BLACK_MARKET, K::KINDOF_FS_INTERNET_CENTER] {
            if count(kind) < ways::MARKETS() as usize
                && let Some(buy) = Self::buildingOf(w, this, kind, standing)
            {
                return Some(buy);
            }
        }
        // Who earns without going anywhere, where there is such a one
        if minutes > ways::HACKERS_FROM() && Player::objects(w, player).filter(|it| isHacker(w, w[*it].m_template)).count() < ways::HACKERS() as usize {
            return Self::cheapest(w, this, standing, |thing| isHacker(w, thing)).map(|(factory, thing)| Buy::Soldier(factory, thing));
        }
        None
    }
    /// They sit down in a building made for them if there is room, or where they are.
    fn hack(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let player = w[this].m_player;
        let isOne = |it: &Obj| isHacker(w, w[*it].m_template) && isIdle(w, *it) && w[*it].m_containedBy.is_none() && !w[*it].isEffectivelyDead();
        let hackers: Vec<Obj> = Player::objects(w, player).filter(isOne).collect();
        if hackers.is_empty() {
            return;
        }
        let hasRoom = |it: &Obj| {
            Object::isKindOf(w, *it, KindOfType::KINDOF_FS_INTERNET_CENTER)
                && !hasStatus(w, *it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
                && w[*it]
                    .m_contain
                    .is_some_and(|contain| (ContainModuleInterface::getContainCount(w, contain) as i32) < ContainModuleInterface::getContainMax(w, contain))
        };
        let center = Player::objects(w, player).find(hasRoom);
        match center {
            Some(center) => AIGroup_groupEnter(w, &hackers[..1], center, CommandSourceType::CMD_FROM_AI),
            None => AIGroup_groupHackInternet(w, &hackers, CommandSourceType::CMD_FROM_AI),
        }
    }
    fn wantOfArmy(w: &mut Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> Option<Buy> {
        if let Some(buy) = Self::wantOfUnseen(w, this, standing) {
            return Some(buy);
        }
        let player = w[this].m_player;
        let minutes = w.getFrame() as Real / seconds(w, 60) as Real;
        let (guns, soldiers) =
            (standing.iter().filter(|it| Object::isKindOf(w, **it, KindOfType::KINDOF_FS_BASE_DEFENSE)).count(), Self::soldiers(w, player).len());
        if let Some((factory, thing)) = Self::finderToTrain(w, this, standing) {
            return Some(Buy::Soldier(factory, thing));
        }
        if let Some(buy) = Self::wantOfCrew(w, this, standing) {
            return Some(buy);
        }
        if (guns as Real) < within(ways::GUARDS() * (minutes - ways::GUARDS_FROM()), 0.0, ways::MOST_GUARDS())
            && soldiers as Real >= ways::MEN_FOR_A_GUN() * guns as Real
            && let Some(buy) = Self::buildingOf(w, this, KindOfType::KINDOF_FS_BASE_DEFENSE, standing)
        {
            return Some(buy);
        }
        if let Some(name) = Self::anyUpgrade(w, this, standing, true) {
            return Some(Buy::Upgrade(name));
        }
        if let Some(buy) = Self::wantOfRaiders(w, this, standing) {
            return Some(buy);
        }
        Self::bestOf(w, this, standing, |_| true).map(|(factory, thing)| Buy::Soldier(factory, thing))
    }
    fn wantOfBase(w: &mut Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> Option<Buy> {
        use KindOfType as K;
        let minutes = w.getFrame() as Real / seconds(w, 60) as Real;
        let count = |w: &Now, kind: K| standing.iter().filter(|it| Object::isKindOf(w, **it, kind)).count();
        let isIdle = |w: &Now, it: Obj| ProductionUpdate::of(w, it).is_some_and(|it| w[it].m_productionCount == 0);
        let areAtWork = |w: &Now, kind: K| !standing.iter().any(|it| Object::isKindOf(w, *it, kind) && isIdle(w, *it));
        let mut wants: Vec<(K, usize)> = Vec::new();
        if minutes > ways::FACTORY() && areAtWork(w, K::KINDOF_FS_WARFACTORY) {
            wants.push((K::KINDOF_FS_WARFACTORY, ways::FACTORIES() as usize))
        }
        if minutes > ways::AIRFIELD() {
            wants.push((K::KINDOF_FS_AIRFIELD, 1))
        }
        if minutes > ways::TECH() {
            wants.extend([(K::KINDOF_FS_STRATEGY_CENTER, 1), (K::KINDOF_FS_TECHNOLOGY, 1), (K::KINDOF_FS_ADVANCED_TECH, 1)])
        }
        if minutes > ways::BARRACKS() && areAtWork(w, K::KINDOF_FS_BARRACKS) {
            wants.push((K::KINDOF_FS_BARRACKS, 2))
        }
        if minutes > ways::SUPERWEAPONS() {
            wants.push((K::KINDOF_FS_SUPERWEAPON, 1))
        }
        for (kind, most) in wants {
            if count(w, kind) < most
                && let Some(buy) = Self::buildingOf(w, this, kind, standing)
            {
                return Some(buy);
            }
        }
        if let Some(name) = Self::anyUpgrade(w, this, standing, false) {
            return Some(Buy::Upgrade(name));
        }
        let money = Self::purse(w, this);
        for kind in [K::KINDOF_FS_WARFACTORY, K::KINDOF_FS_BARRACKS, K::KINDOF_FS_SUPERWEAPON] {
            if money > RICH
                && areAtWork(w, kind)
                && count(w, kind) < 5
                && let Some(buy) = Self::buildingOf(w, this, kind, standing)
            {
                return Some(buy);
            }
        }
        None
    }
    /// A building of this kind, or the power that it needs. None: it cannot be had now, or enough are being built.
    pub(crate) fn buildingOf(w: &Now, this: Idx<AISkirmishPlayer>, kind: KindOfType, standing: &[Obj]) -> Option<Buy> {
        let thing = Self::buildable(w, this, kind)?;
        Self::siteOf(w, this, thing, kind, standing)
    }
    /// The same for this very thing, whatever else is of its kind
    pub(crate) fn siteOf(w: &Now, this: Idx<AISkirmishPlayer>, thing: ThingTemplateRef, kind: KindOfType, standing: &[Obj]) -> Option<Buy> {
        let player = w[this].m_player;
        let isSite = |it: &&Obj| hasStatus(w, **it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
        let sites = SITES + if isManyPlayers(w) { (Self::purse(w, this) as Real / (4.0 * ways::MANY_IDLE())) as usize } else { 0 };
        if standing.iter().filter(isSite).count() >= sites || !Self::hasFreeDozer(w, this) {
            return None;
        }
        let isVain = |kind: KindOfType| w[this].m_brutal.m_vain.iter().any(|it| it.m_kind == kind.0);
        if isVain(kind) {
            return None;
        }
        let (energy, uses) = (&w[player].m_energy, rules(w).thing(thing).m_energyProduction);
        // What is being built will need some too, and a plant that is being built will give some.
        let soon: i32 = standing.iter().filter(isSite).map(|it| rules(w).thing(w[*it].m_template).m_energyProduction).sum();
        let left = energy.getProduction(w.getFrame()) - energy.getConsumption() + soon;
        if left + uses < 0 && uses < 0 || left < 0 {
            let plant = Self::buildable(w, this, KindOfType::KINDOF_FS_POWER);
            if let Some(plant) = plant.filter(|plant| rules(w).thing(*plant).m_energyProduction > 0 && !isVain(KindOfType::KINDOF_FS_POWER)) {
                return Some(Buy::Building(plant, KindOfType::KINDOF_FS_POWER));
            }
        }
        if kind == KindOfType::KINDOF_FS_SUPPLY_CENTER && Self::placeForSupplies(w, this, thing).is_none() {
            return None;
        }
        Some(Buy::Building(thing, kind))
    }
    pub(crate) fn priceOf(w: &mut Now, this: Idx<AISkirmishPlayer>, buy: &Buy) -> u32 {
        let player = w[this].m_player;
        let priceOf = |w: &Now, thing: ThingTemplateRef| ThingTemplate::calcCostToBuild(w, thing, Some(player)) as u32;
        let unit = |w: &mut Now, kind: KindOfType| AIPlayer::findMaker(w, this.up(), kind, true).map_or(0, |(thing, _)| priceOf(w, thing));
        match buy {
            Buy::Building(thing, _) | Buy::Soldier(_, thing) => priceOf(w, *thing),
            Buy::Dozer => unit(w, KindOfType::KINDOF_DOZER),
            Buy::Gatherer => unit(w, KindOfType::KINDOF_HARVESTER),
            Buy::Upgrade(name) => findUpgrade(w, name).map_or(0, |(_, upgrade)| upgrade.calcCostToBuild() as u32),
        }
    }
    /// It is ordered, and paid. False: it could not be had after all.
    fn buy(w: &mut Now, this: Idx<AISkirmishPlayer>, buy: Buy) -> bool {
        let (ai, player) = (this.up::<AIPlayer>(), w[this].m_player);
        let before = w[player].m_money.countMoney();
        match buy {
            Buy::Building(thing, kind) => return Self::build(w, this, thing, kind),
            Buy::Soldier(factory, thing) => {
                if let Some(production) = ProductionUpdate::of(w, factory) {
                    let productionID = ProductionUpdate::requestUniqueUnitID(w, production);
                    ProductionUpdate::queueCreateUnit(w, production, thing, productionID);
                }
            }
            Buy::Dozer => AIPlayer::queueDozer(w, ai),
            Buy::Gatherer => AIPlayer::queueGatherer(w, ai),
            Buy::Upgrade(name) => AIPlayer::buildUpgrade(w, ai, &name),
        }
        w[player].m_money.countMoney() < before
    }
    /// How many are missing at its supply centers where it is quiet, and are not being trained
    fn missingGatherers(w: &W, this: Idx<AISkirmishPlayer>) -> i32 {
        let isQuiet = |it: Obj| Self::isQuiet(w, this, w[it].getPosition());
        let lacks = |info: &&BuildListInfo| info.m_isSupplyBuilding && w.findObjectByID(info.m_objectID).is_some_and(isQuiet);
        let missing: i32 = w[w[this].m_player].m_pBuildList.iter().filter(lacks).map(|info| info.m_desiredGatherers - info.m_currentGatherers).sum();
        let orders = w[this].m_teamBuildQueue.iter().flat_map(|team| &team.m_workOrders);
        missing - orders.filter(|order| order.m_isResourceGatherer && order.m_numCompleted < order.m_numRequired).count() as i32
    }
    /// The cheapest soldier who can capture a building
    pub(crate) fn capturer(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> Option<(Obj, ThingTemplateRef)> {
        // He may stand in line behind somebody: where soldiers are trained all the time no factory is ever without work.
        Self::cheapestBehind(w, this, standing, 1, |thing| canCapture(w, thing))
    }
    /// Somebody who can is in line in this factory.
    pub(crate) fn trainsCapturer(w: &W, factory: Obj) -> bool {
        let isOne = |it: &ProductionEntry| it.m_objectToProduce.is_some() && canCapture(w, it.m_objectToProduce);
        ProductionUpdate::of(w, factory).is_some_and(|it| w[it].m_productionQueue.iter().any(isOne))
    }
    /// The cheapest one like this that a factory without work can train, and the factory
    pub(crate) fn cheapest(
        w: &Now,
        this: Idx<AISkirmishPlayer>,
        standing: &[Obj],
        isLike: impl Fn(ThingTemplateRef) -> bool,
    ) -> Option<(Obj, ThingTemplateRef)> {
        Self::cheapestBehind(w, this, standing, 0, isLike)
    }
    /// The same where no more than so many are in line before him
    fn cheapestBehind(
        w: &Now,
        this: Idx<AISkirmishPlayer>,
        standing: &[Obj],
        line: u32,
        isLike: impl Fn(ThingTemplateRef) -> bool,
    ) -> Option<(Obj, ThingTemplateRef)> {
        let isFree = |it: Obj| {
            ProductionUpdate::of(w, it).is_some_and(|it| w[it].m_productionCount <= line)
                && !hasStatus(w, it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
        };
        let mut best = None::<(Obj, ThingTemplateRef)>;
        for &factory in standing.iter().filter(|it| isFree(**it)) {
            for button in economy::buttonsOf(w, factory).filter(|button| button.m_command == GUICommandType::GUI_COMMAND_UNIT_BUILD) {
                let thing = button.m_thingTemplate;
                if thing.is_some()
                    && isLike(thing)
                    && BuildAssistant::isPossibleToMakeUnit(w, factory, thing)
                    && Player::canBuildMoreOfType(w, w[this].m_player, thing)
                    && best.is_none_or(|(_, other)| rules(w).thing(thing).m_buildCost < rules(w).thing(other).m_buildCost)
                {
                    best = Some((factory, thing))
                }
            }
        }
        best
    }
    /// It is no general's yet, and a building that teaches it has time.
    pub(crate) fn canLearn(w: &Now, this: Idx<AISkirmishPlayer>, name: &text::AsciiString) -> bool {
        let player = w[this].m_player;
        let Some((at, upgrade)) = findUpgrade(w, name) else { return false };
        !w[player].hasUpgradeComplete(upgrade.m_upgradeMask)
            && !w[player].hasUpgradeInProduction(upgrade.m_upgradeMask)
            && Self::buildings(w, player)
                .into_iter()
                .any(|it| !hasStatus(w, it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) && economy::canProduceUpgrade(w, it, at))
    }
    /// The cheapest upgrade of a general that one of its buildings has a button for
    fn anyUpgrade(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj], isForArmy: bool) -> Option<text::AsciiString> {
        let player = w[this].m_player;
        let isReady = |it: &&Obj| {
            !hasStatus(w, **it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
                && ProductionUpdate::of(w, **it).is_some_and(|it| w[it].m_productionCount < if isForArmy { 2 } else { 1 })
        };
        let isLate = w.getFrame() as Real > ways::UPGRADES() * seconds(w, 60) as Real;
        let mut all: Vec<&UpgradeTemplate> = Vec::new();
        for it in standing.iter().filter(isReady) {
            for button in
                economy::buttonsOf(w, *it).filter(|button| button.m_command == GUICommandType::GUI_COMMAND_PLAYER_UPGRADE && button.m_upgradeTemplate.is_some())
            {
                let upgrade = &rules(w).TheUpgradeCenter[button.m_upgradeTemplate];
                let isNew = !w[player].hasUpgradeComplete(upgrade.m_upgradeMask) && !w[player].hasUpgradeInProduction(upgrade.m_upgradeMask);
                let hasScience = button.m_science.iter().all(|science| w[player].hasScience(*science));
                // Several buildings can have a button for the same one.
                if isNew && hasScience && upgrade.m_type == UpgradeType::UPGRADE_TYPE_PLAYER && !all.iter().any(|other| std::ptr::eq(*other, upgrade)) {
                    all.push(upgrade)
                }
            }
        }
        let mut best = None::<(&UpgradeTemplate, Real)>;
        for (upgrade, gain) in all.iter().zip(Self::gainsOf(w, this, standing, &all)) {
            let score = if gain > ways::GAIN() * upgrade.m_cost as Real {
                gain / upgrade.m_cost as Real
            } else if isLate && !isForArmy {
                // Of what it cannot say what it is good for the cheapest first
                -(upgrade.m_cost as Real)
            } else {
                continue;
            };
            if best.is_none_or(|(_, other)| score > other) {
                best = Some((upgrade, score))
            }
        }
        best.map(|(upgrade, _)| upgrade.m_name.clone())
    }
    /// What each of these upgrades is worth in money. That is a long question, so they are asked side by side, and what is the same for all of them once.
    fn gainsOf(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj], all: &[&UpgradeTemplate]) -> Vec<Real> {
        if all.is_empty() {
            return Vec::new();
        }
        let kinds = Self::kindsOf(&Self::trainers(w, standing));
        let others = Self::opponents(w, this, &[]);
        let has = Self::byKinds(w, Self::soldiers(w, w[this].m_player).into_iter());
        let sides = Self::sidesOf(w, this, standing, &kinds);
        let best =
            |w: &Now, also| Self::scoresOf(w, this, standing, &kinds, &sides, also).into_iter().fold(0.01, |best: Real, it| if it > best { it } else { best });
        // The last one is how good its best soldiers are without any of them.
        let parts = askEach(w, all.len() + 1, |w, i| match all.get(i) {
            Some(upgrade) => {
                let (gain, isOfThese) = Self::gainOf(w, this, &kinds, &others, &has, &upgrade.m_name);
                (gain, isOfThese.then(|| best(w, Some(&upgrade.m_name))))
            }
            None => (0.0, Some(best(w, None))),
        });
        let now = parts.last().and_then(|it| it.1).unwrap_or(1.0);
        parts[..all.len()].iter().map(|(gain, then)| then.map_or(*gain, |then| gain + ways::SOON() * (then / now - 1.0))).collect()
    }
    /// What an upgrade is worth in money: so much more its soldiers are worth against those whom it knows, those whom it has and those whom it will train in the next minutes. These only if the second word is true: how much better the best of them
    /// gets comes on top then.
    fn gainOf(
        w: &Now,
        this: Idx<AISkirmishPlayer>,
        kinds: &[ThingTemplateRef],
        others: &[(Fighter, Real)],
        has: &[(ThingTemplateRef, Real)],
        name: &text::AsciiString,
    ) -> (Real, bool) {
        let player = w[this].m_player;
        let changes = |thing: ThingTemplateRef| {
            let now = upgradedBy(w, thing, |name| hasLearned(w, player, name));
            let then = upgradedBy(w, thing, |other| other == name || hasLearned(w, player, other));
            (now != then).then_some((now, then))
        };
        // An armor is worth what it would have kept away of all that has hurt them lately.
        let spares = |it: &Hurt| {
            let Some((now, then)) = changes(it.m_thing) else { return 0.0 };
            let thing = rules(w).thing(it.m_thing);
            let share = |armor: ArmorTemplateRef| if armor.is_some() { rules(w).TheArmorStore[armor].m_damageCoefficient[it.m_sort as usize] } else { 1.0 };
            let (now, then) = (share(now.armorOf(thing)), share(then.armorOf(thing)));
            if now > 0.0 && then < now { it.m_taken * (1.0 - then / now) } else { 0.0 }
        };
        let spared = ways::ARMORS() * w[this].m_brutal.m_hurts.iter().map(spares).sum::<Real>();
        if spared > 0.0 && !kinds.iter().any(|kind| changes(*kind).is_some()) {
            return (spared, false);
        }
        if !kinds.iter().any(|kind| changes(*kind).is_some()) {
            return (0.0, false);
        }
        let sum = within(others.iter().map(|(_, cost)| cost).sum::<Real>(), 1.0, Real::MAX);
        let more = |(thing, cost): (ThingTemplateRef, Real)| {
            let Some((now, then)) = changes(thing) else { return 0.0 };
            let fights = |it: &Fighter| others.iter().map(|(other, cost)| it.exchange(w, other) * cost).sum::<Real>() / sum;
            let (now, then) = (fights(&fighterWith(w, thing, now)), fights(&fighterWith(w, thing, then)));
            cost * within(then / within(now, 0.01, 100.0) - 1.0, 0.0, 2.0)
        };
        let has: Real = has.iter().copied().map(more).sum();
        (spared + has, true)
    }
    /// Everybody whom it knows of an enemy, by kind, with what they cost together. As long as it knows nobody it reckons with somebody like itself.
    pub(crate) fn opponents(w: &Now, this: Idx<AISkirmishPlayer>, whatItTrains: &[ThingTemplateRef]) -> Vec<(Fighter, Real)> {
        let mut all: Vec<(ThingTemplateRef, Real)> = Vec::new();
        let known =
            w[this].m_brutal.m_known.iter().filter(|it| isSoldierKind(rules(w).thing(it.m_thing)) || isKnownAs(w, it, KindOfType::KINDOF_FS_BASE_DEFENSE));
        for it in known {
            let cost = rules(w).thing(it.m_thing).m_buildCost as Real;
            match all.iter_mut().find(|(thing, _)| *thing == it.m_thing) {
                Some((_, sum)) => *sum += cost,
                None => all.push((it.m_thing, cost)),
            }
        }
        // Who has hurt it most counts for more than he costs.
        for it in &w[this].m_brutal.m_griefs {
            match all.iter_mut().find(|(thing, _)| *thing == it.m_thing) {
                Some((_, sum)) => *sum += it.m_taken * ways::GRIEF(),
                None => all.push((it.m_thing, it.m_taken * ways::GRIEF())),
            }
        }
        let sum: Real = all.iter().map(|(_, cost)| cost).sum();
        // What it has not seen may be anything.
        const UNKNOWN: Real = 2000.0;
        let share = UNKNOWN / (1.0 + sum / UNKNOWN) / whatItTrains.len().max(1) as Real;
        all.extend(whatItTrains.iter().map(|thing| (*thing, share)));
        all.into_iter().map(|(thing, cost)| (fighter(w, thing), cost)).collect()
    }
    /// Its factories that stand, and whom each of them can train
    pub(crate) fn trainers(w: &Now, standing: &[Obj]) -> Vec<(Obj, Vec<ThingTemplateRef>)> {
        let trains = |factory: Obj| -> Vec<ThingTemplateRef> {
            let things =
                economy::buttonsOf(w, factory).filter(|button| button.m_command == GUICommandType::GUI_COMMAND_UNIT_BUILD).map(|button| button.m_thingTemplate);
            things.filter(|it| it.is_some() && isSoldierKind(rules(w).thing(*it)) && BuildAssistant::isPossibleToMakeUnit(w, factory, *it)).collect()
        };
        let isReady = |it: &&Obj| ProductionUpdate::of(w, **it).is_some() && !hasStatus(w, **it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
        standing.iter().filter(isReady).map(|it| (*it, trains(*it))).filter(|(_, things)| !things.is_empty()).collect()
    }
    pub(crate) fn kindsOf(trainers: &[(Obj, Vec<ThingTemplateRef>)]) -> Vec<ThingTemplateRef> {
        let mut kinds: Vec<ThingTemplateRef> = Vec::new();
        for &thing in trainers.iter().flat_map(|(_, things)| things) {
            if !kinds.contains(&thing) {
                kinds.push(thing)
            }
        }
        kinds
    }
    /// What it has, by kinds, with what they cost together
    fn byKinds(w: &Now, all: impl Iterator<Item = Obj>) -> Vec<(ThingTemplateRef, Real)> {
        let mut kinds: Vec<(ThingTemplateRef, Real)> = Vec::new();
        for it in all {
            let (thing, cost) = (w[it].m_template, costOf(w, it));
            match kinds.iter_mut().find(|(other, _)| *other == thing) {
                Some((_, sum)) => *sum += cost,
                None => kinds.push((thing, cost)),
            }
        }
        kinds
    }
    /// Who stands against whom, for `scoresOf`
    fn sidesOf(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj], kinds: &[ThingTemplateRef]) -> Sides {
        let guns = standing.iter().copied().filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_FS_BASE_DEFENSE));
        Sides { others: Self::opponents(w, this, kinds), own: Self::byKinds(w, Self::soldiers(w, w[this].m_player).into_iter().chain(guns)) }
    }
    /// How much each of these kinds is worth to it now: against those whom it knows, and most against those whom it has nobody for. With `also`, as if its general had this upgrade too
    fn scoresOf(
        w: &Now,
        this: Idx<AISkirmishPlayer>,
        standing: &[Obj],
        kinds: &[ThingTemplateRef],
        sides: &Sides,
        also: Option<&text::AsciiString>,
    ) -> Vec<Real> {
        let (player, Sides { others, own }) = (w[this].m_player, sides);
        let building = Self::aBuilding(w);
        // A vehicle that is hurt is made whole again at home, so it counts as more than one.
        let hasPad = standing
            .iter()
            .any(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_REPAIR_PAD) && !hasStatus(w, *it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION));
        let fighterNow = |kind: ThingTemplateRef| {
            let it = fighterWith(w, kind, upgradedBy(w, kind, |name| also == Some(name) || hasLearned(w, player, name)));
            if hasPad && rules(w).thing(kind).isKindOf(KindOfType::KINDOF_VEHICLE) && !it.flies() { it.repaired(ways::REPAIR()) } else { it }
        };
        let fighters: Vec<Fighter> = kinds.iter().map(|kind| fighterNow(*kind)).collect();
        let bestSiege = fighters.iter().map(|it| it.siege(w, &building)).fold(1.0e-9, |best: Real, it| if it > best { it } else { best });
        // What it has already against each of them, the guns of its base too
        let own: Vec<(Fighter, Real)> = own.iter().map(|(thing, cost)| (fighterNow(*thing), *cost)).collect();
        let needs: Vec<Real> = others
            .iter()
            .map(|(other, cost)| {
                let has = own.iter().map(|(it, spent)| it.against(w, other) * spent).sum::<Real>();
                // Who has cost nothing, as a pilot without his tank, counts a little.
                let cost = within(*cost, 50.0, Real::MAX);
                cost / (1.0 + has / (ways::ENOUGH() * cost))
            })
            .collect();
        let weight: Real = needs.iter().sum();
        let money = w[player].m_money.countMoney();
        let scoreOf = |it: &Fighter| {
            if !it.isArmed() {
                return 0.0;
            }
            let fight = others.iter().zip(&needs).map(|((other, _), need)| it.against(w, other) * need).sum::<Real>() / weight;
            // Who has much money and few factories wants the large ones.
            let large = 1.0 + it.cost / 2000.0 * within(money as Real / 10000.0, 0.0, 1.0);
            (fight * it.experience() * if it.flies() { ways::AIRCRAFT() } else { 1.0 } + ways::SIEGE() * it.siege(w, &building) / bestSiege) * large
        };
        // Who shoots rockets on foot lives as long as somebody beside him keeps other men away.
        let foot = |isIt: fn(&Fighter) -> bool| own.iter().filter(|(it, _)| it.isOnFoot() && isIt(it)).map(|(_, spent)| spent).sum::<Real>();
        let (rifles, all) = (foot(Fighter::isRifleman), foot(|_| true));
        let escort = |it: &Fighter| {
            if ways::ESCORT() <= 0.0 || !it.isOnFoot() || all <= 0.0 {
                1.0
            } else if it.isRifleman() == (rifles < ways::ESCORT() * all) {
                4.0
            } else {
                0.25
            }
        };
        let scores = fighters.iter().map(|it| scoreOf(it) * escort(it));
        if ways::RIDE() <= 0.0 {
            return scores.collect();
        }
        let crews = Self::seatsAndWalkers(w, this);
        let hasRides = kinds.iter().any(|kind| seatsOfKind(w, *kind) > 0) || Self::hasRides(w, this);
        scores.zip(kinds).map(|(score, kind)| score * Self::wishForCrew(w, *kind, crews, hasRides)).collect()
    }
    /// Of all who are like this and whom its factories could begin to train now the one who is worth most against those whom it knows
    pub(crate) fn bestOf(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj], isLike: impl Fn(ThingTemplateRef) -> bool) -> Option<(Obj, ThingTemplateRef)> {
        let player = w[this].m_player;
        let mut trainers = Self::trainers(w, standing);
        trainers.iter_mut().for_each(|(_, things)| things.retain(|thing| isLike(*thing)));
        let kinds = Self::kindsOf(&trainers);
        if kinds.is_empty() {
            return None;
        }
        let scores = Self::scoresOf(w, this, standing, &kinds, &Self::sidesOf(w, this, standing, &kinds), None);
        let money = w[player].m_money.countMoney();
        let mut best = None::<(Obj, ThingTemplateRef, Real)>;
        for (factory, things) in &trainers {
            let factory = *factory;
            let Some(production) = ProductionUpdate::of(w, factory) else { continue };
            if w[production].m_productionCount >= if money > RICH { 2 } else { 1 } {
                continue;
            }
            for thing in things.iter().copied().filter(|it| Player::canBuildMoreOfType(w, player, *it)) {
                let score = kinds.iter().position(|kind| *kind == thing).map_or(0.0, |i| scores[i]);
                if score > best.map_or(0.0, |best| best.2) && ProductionUpdate::canQueueCreateUnit(w, production, thing) == CanMakeType::CANMAKE_OK {
                    best = Some((factory, thing, score))
                }
            }
        }
        best.map(|(factory, thing, _)| (factory, thing))
    }
    /// A building as all sides have them, to try weapons on
    fn aBuilding(w: &Now) -> Fighter {
        let all = &rules(w).TheThingFactory;
        let center = all.iter().find(|(_, it)| it.isKindOf(KindOfType::KINDOF_FS_WARFACTORY)).map(|(at, _)| at);
        fighter(w, center.unwrap_or_else(|| all.iter().next().map(|(at, _)| at).unwrap_or_default()))
    }
    /// How it stands, for whoever watches
    pub fn says(w: &W, this: Idx<AISkirmishPlayer>) -> String {
        let brutal = &w[this].m_brutal;
        let troops: Vec<String> = brutal
            .m_troops
            .iter()
            .map(|it| {
                format!(
                    "{} to {:.0} {:.0}{}{}{}",
                    it.m_soldiers.len(),
                    it.m_goal.x,
                    it.m_goal.y,
                    if it.m_isComingHome { " home" } else { "" },
                    if it.m_isGathering { " gathers" } else { "" },
                    if it.m_isOnItsWay { " follows" } else { "" }
                )
            })
            .collect();
        let mut has: std::collections::BTreeMap<&[u8], i32> = Default::default();
        for it in Player::objects(w, w[this].m_player).filter(|it| !w[*it].isEffectivelyDead()) {
            *has.entry(&Object::getTemplate(w, it).m_nameString).or_default() += 1
        }
        let has: Vec<String> = has.iter().map(|(name, count)| format!("{count} {}", String::from_utf8_lossy(name))).collect();
        format!(
            "knows {} things, soldiers for {:.0} and guns for {:.0}, {} places unseen; troops: {}; {} are repaired; spent {:?}\n        has {}",
            brutal.m_known.len(),
            brutal.m_known.iter().filter(|it| isSoldierKind(rules(w).thing(it.m_thing))).map(|it| rules(w).thing(it.m_thing).m_buildCost as Real).sum::<Real>(),
            brutal
                .m_known
                .iter()
                .filter(|it| isKnownAs(w, it, KindOfType::KINDOF_FS_BASE_DEFENSE))
                .map(|it| rules(w).thing(it.m_thing).m_buildCost as Real)
                .sum::<Real>(),
            brutal.m_unseenPlaces.len(),
            troops.join(", "),
            brutal.m_patients.len(),
            brutal.m_spent,
            has.join(", ")
        )
    }
}
/// Soldiers of this kind can take a building, once their general has learned it.
fn canCapture(w: &W, thing: ThingTemplateRef) -> bool {
    let datas = rules(w).thing(thing).m_behaviorModuleInfo.iter().filter_map(|module| rules(w).moduleDatas.find::<SpecialPowerModuleData>(module.data));
    datas
        .filter(|data| data.m_specialPowerTemplate.is_some())
        .any(|data| rules(w).specialPower(data.m_specialPowerTemplate).m_type == SpecialPowerType::SPECIAL_INFANTRY_CAPTURE_BUILDING)
}
/// He takes money out of the net.
fn isHacker(w: &W, thing: ThingTemplateRef) -> bool {
    rules(w).thing(thing).m_behaviorModuleInfo.iter().any(|module| rules(w).moduleDatas.find::<HackInternetAIUpdateModuleData>(module.data).is_some())
}
/// He carries supplies, or is told to.
pub(crate) fn isGathering_(w: &W, it: Obj) -> bool {
    Object::getSupplyTruckAI(w, it).is_some_and(|truck| isGathering(w, truck))
}
pub(crate) fn costOf(w: &W, obj: Obj) -> Real {
    Object::getTemplate(w, obj).m_buildCost as Real
}
pub(crate) fn within(x: Real, lo: Real, hi: Real) -> Real {
    if x < lo {
        lo
    } else if x > hi {
        hi
    } else {
        x
    }
}
