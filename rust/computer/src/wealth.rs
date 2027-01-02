//! Not in the original: what becomes of the money of Brutal when more than eight play. Supplies last for a quarter of an hour, and then whoever has built nothing that earns by itself falls behind and falls.
//!
//! - **What earns:** as long as one more gives back more than it costs it is built, whatever there is of it already: a market, a drop zone, a hacker, and first what has to stand before it. Its share of the money grows with each minute.
//! - **Money that lies there** becomes factories, as long as all are at work, and then superweapons.

use crate::brutal::{Buy, costOf, within};
use crate::*;
use members::members;

#[members(Wealth)]
impl AISkirmishPlayer {
    /// Money lies there for which its factories have no time: another factory of a kind of which all are at work, then what nobody can trade with, a superweapon, and where nobody has time to build, one more who builds
    pub(crate) fn wantOfIdleMoney(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> Option<Buy> {
        let (money, idle) = (Self::purse(w, this) as Real, ways::MANY_IDLE());
        // What it begins with is none.
        if w.getFrame() < seconds(w, 240) as u32 || money < idle {
            return None;
        }
        if !Self::hasFreeDozer(w, this) {
            let mayHave = Self::hands(w, this) < ways::MANY_MOST_HANDS() as usize && !AIPlayer::dozerInQueue(w, this.up());
            return mayHave.then_some(Buy::Dozer);
        }
        let areAtWork = |kind: KindOfType| {
            // Who has very much does not wait for the one that is being built.
            let counts = |it: &&Obj| money < 4.0 * idle || !hasStatus(w, **it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
            let all = standing.iter().filter(|it| Object::isKindOf(w, **it, kind)).filter(counts);
            let isBusy = |it: Obj| economy::ProductionUpdate::of(w, it).is_some_and(|it| w[it].m_productionCount > 0);
            all.clone().count() < ways::MANY_FACTORIES() as usize && all.clone().all(|it| isBusy(*it))
        };
        let kinds = [KindOfType::KINDOF_FS_WARFACTORY, KindOfType::KINDOF_FS_BARRACKS];
        let factory = kinds.into_iter().filter(|kind| areAtWork(*kind)).find_map(|kind| Self::buildingOf(w, this, kind, standing));
        factory.or_else(|| if money > 2.0 * idle { Self::superweapon(w, this, standing) } else { None })
    }
    /// What earns money by standing there, or by sitting: that which gives back most for what it costs, with the power that it needs and with what has to stand before it. Money that comes later is worth less: the war may be over, it may be shot, and
    /// somebody may come, the sooner the stronger he is beside this one. There is no highest number of them: what does not give back more than it costs is not built.
    pub(crate) fn wantOfWealth(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> Option<Buy> {
        let player = w[this].m_player;
        let minutes = w.getFrame() as Real / seconds(w, 60) as Real;
        if minutes < ways::MANY_TECH() {
            return None;
        }
        let dozer = Player::objects(w, player).find(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_DOZER) && !w[*it].isEffectivelyDead())?;
        let things = |it: Obj| economy::buttonsOf(w, it).map(|button| button.m_thingTemplate).filter(|thing| thing.is_some());
        let buildings: Vec<ThingTemplateRef> = things(dozer).filter(|thing| rules(w).thing(*thing).isKindOf(KindOfType::KINDOF_STRUCTURE)).collect();
        let price = |thing: ThingTemplateRef| ThingTemplate::calcCostToBuild(w, thing, Some(player)) as Real;
        let plants = buildings
            .iter()
            .map(|thing| (rules(w).thing(*thing), *thing))
            .filter(|(it, _)| it.m_energyProduction > 0 && it.isKindOf(KindOfType::KINDOF_FS_POWER));
        let power = plants
            .map(|(it, thing)| price(thing) / it.m_energyProduction as Real)
            .fold(0.0, |least: Real, it| if least == 0.0 || it < least { it } else { least });
        let withPower = |thing: ThingTemplateRef| price(thing) + power * rules(w).thing(thing).m_energyProduction.min(0).unsigned_abs() as Real;
        // How strong somebody is who comes: as strong as one usually is by then
        let mine: Real = Self::soldiers(w, player)
            .iter()
            .chain(standing.iter().filter(|it| Object::isKindOf(w, **it, KindOfType::KINDOF_FS_BASE_DEFENSE)))
            .map(|it| costOf(w, *it))
            .sum();
        let usual = within(ways::MANY_USUAL() * minutes, 0.0, 10.0 * ways::MANY_USUAL());
        let strong = within(usual / (mine + 4000.0), 0.0, 3.0);
        let enemies = enemies(w, player).len().max(1) as Real;
        let fades = 1.0 / (6.0 + 8.0 * enemies) + 0.02 + ways::MANY_FEAR() * strong * strong;
        let builds = |thing: ThingTemplateRef| ThingTemplate::calcTimeToBuild(w, thing, player) as Real / seconds(w, 60) as Real;
        let mut best = None::<(Real, ThingTemplateRef, Option<Obj>, Vec<ThingTemplateRef>)>;
        let soldiers = standing.iter().filter(|it| {
            !hasStatus(w, **it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) && !Object::isKindOf(w, **it, KindOfType::KINDOF_COMMANDCENTER)
        });
        let soldiers = soldiers
            .flat_map(|it| things(*it).map(move |thing| (thing, Some(*it))))
            .filter(|(thing, _)| !rules(w).thing(*thing).isKindOf(KindOfType::KINDOF_STRUCTURE));
        for (thing, factory) in buildings.iter().map(|thing| (*thing, None)).chain(soldiers) {
            let brings = earns(w, thing);
            if brings <= 0.0 || !Player::canBuildMoreOfType(w, player, thing) {
                continue;
            }
            let Some(first) = Self::missingFor(w, player, thing, &buildings, 3) else { continue };
            let (before, waits) = first.iter().fold((0.0, 0.0), |(cost, time), it| (cost + withPower(*it), time + builds(*it)));
            let worth = brings / fades / (1.0 + fades * (builds(thing) + 0.3 + waits));
            let costs = withPower(thing);
            // What has to stand first is paid once for as many as can be paid until it has faded.
            let count = within(ways::MANY_FLOW() / (2.0 * fades * costs), 1.0, 20.0);
            let returns = count * worth / (count * costs + before);
            if returns > 1.0 && best.as_ref().is_none_or(|best| returns > best.0) {
                best = Some((returns, thing, factory, first))
            }
        }
        let (_, thing, factory, first) = best?;
        match (first.last(), factory) {
            (Some(first), _) => Self::firstOf(w, this, *first, standing),
            (None, None) => Self::siteOf(w, this, thing, KindOfType::KINDOF_CASH_GENERATOR, standing),
            (None, Some(_)) => Self::cheapest(w, this, standing, |it| it == thing).map(|(factory, thing)| Buy::Soldier(factory, thing)),
        }
    }
    /// A superweapon strikes again and again where it knows the most of an enemy, and nothing that he has can trade with it: one more of them, or what has to stand before it
    fn superweapon(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> Option<Buy> {
        let player = w[this].m_player;
        let is = |thing: ThingTemplateRef| rules(w).thing(thing).isKindOf(KindOfType::KINDOF_FS_SUPERWEAPON);
        let dozer = Player::objects(w, player).find(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_DOZER) && !w[*it].isEffectivelyDead())?;
        let buildings: Vec<ThingTemplateRef> = economy::buttonsOf(w, dozer).map(|button| button.m_thingTemplate).filter(|thing| thing.is_some()).collect();
        let (first, thing) = buildings
            .iter()
            .filter(|thing| is(**thing) && Player::canBuildMoreOfType(w, player, **thing))
            .find_map(|thing| Some((Self::missingFor(w, player, *thing, &buildings, 3)?, *thing)))?;
        match first.last() {
            Some(first) => Self::firstOf(w, this, *first, standing),
            None => Self::siteOf(w, this, thing, KindOfType::KINDOF_FS_SUPERWEAPON, standing),
        }
    }
    /// What has to stand before something else, unless it is being built already
    fn firstOf(w: &Now, this: Idx<AISkirmishPlayer>, first: ThingTemplateRef, standing: &[Obj]) -> Option<Buy> {
        let isBegun = standing.iter().any(|it| rules(w).isEquivalentTo(w[*it].m_template, first));
        if isBegun { None } else { Self::siteOf(w, this, first, KindOfType::KINDOF_FS_TECHNOLOGY, standing) }
    }
    /// What has to be built before this can be, the last one of them first of all. None: it cannot be had at all.
    fn missingFor(w: &W, player: Idx<Player>, thing: ThingTemplateRef, buildings: &[ThingTemplateRef], deep: usize) -> Option<Vec<ThingTemplateRef>> {
        let mut all = Vec::new();
        for info in rules(w).thing(thing).m_prereqInfo.iter().filter(|info| !players::isSatisfied(w, info, player)) {
            if deep == 0 || !info.m_prereqSciences.iter().all(|it| w[player].hasScience(*it)) {
                return None;
            }
            let next = info.m_prereqUnits.iter().map(|it| it.unit).find(|it| buildings.contains(it))?;
            if !all.contains(&next) {
                all.push(next)
            }
            for it in Self::missingFor(w, player, next, buildings, deep - 1)? {
                if !all.contains(&it) {
                    all.push(it)
                }
            }
        }
        Some(all)
    }
}
