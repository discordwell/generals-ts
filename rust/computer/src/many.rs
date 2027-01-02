//! Not in the original: what Brutal does otherwise when more than eight play (`isManyPlayers`), each against all.
//!
//! Every neighbour goes for the weakest of his: whoever has neither soldiers nor guns in the second minute has two of them before its base in the fourth, with twice as much as it can have by then. So it has guns from the first minute on. They count as much
//! as soldiers to whoever looks for somebody weak, and take two for one where they stand. What it earns behind them grows by what stands near each base: oil first, and then what earns money without supplies (wealth.rs).

use crate::brutal::{Buy, isGathering_};
use crate::troops::{STILL_THERE, within2D};
use crate::worth::{Fighter, fighter, isSoldierKind};
use crate::*;
use members::members;

#[members(Among)]
impl AISkirmishPlayer {
    /// Among many growth.rs and income.rs build on beside its own plans, after its opening: they know of bases without number, and of what earns money without supplies.
    pub fn buildsOn(w: &W) -> bool {
        isManyPlayers(w) && w.getFrame() as Real > ways::MANY_BUILDS_ON() * seconds(w, 60) as Real
    }
    /// Of those whom its factories can train: who shoots far and can sit in a house
    pub(crate) fn whoSitsInHouses(w: &Now, this: Idx<AISkirmishPlayer>) -> Vec<Fighter> {
        let kinds = Self::kindsOf(&Self::trainers(w, &Self::buildings(w, w[this].m_player)));
        kinds.into_iter().filter(|kind| sitsInHouses(w, *kind)).map(|kind| fighter(w, kind)).collect()
    }
    /// Somebody for a house in which a seat is free, also for one that is being built: out of an empty one nobody shoots. Of those who shoot far and can sit in there the best against those whom it knows
    pub(crate) fn wantOfCrew(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> Option<Buy> {
        if !isManyPlayers(w) || Self::freeSeats(w, this, standing) <= 0 {
            return None;
        }
        let others = Self::opponents(w, this, &[]);
        let worth = |thing: ThingTemplateRef| others.iter().map(|(other, cost)| fighter(w, thing).against(w, other) * cost).sum::<Real>();
        let hasTime = |it: &Obj| economy::ProductionUpdate::of(w, *it).is_some_and(|it| w[it].m_productionCount < 2);
        let trainers = Self::trainers(w, standing).into_iter().filter(|(factory, _)| hasTime(factory));
        let all = trainers.flat_map(|(factory, things)| things.into_iter().map(move |thing| (factory, thing))).filter(|(_, thing)| sitsInHouses(w, *thing));
        let best = all
            .map(|(factory, thing)| (worth(thing), factory, thing))
            .fold(None::<(Real, Obj, ThingTemplateRef)>, |best, it| if best.is_none_or(|best| it.0 > best.0) { Some(it) } else { best });
        best.map(|(_, factory, thing)| Buy::Soldier(factory, thing))
    }
    /// How many more could sit in its houses than it has at home who would, or is training
    fn freeSeats(w: &W, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> i32 {
        let seats = |it: &Obj| {
            let contain = w[*it].m_contain.filter(|_| Object::isKindOf(w, *it, KindOfType::KINDOF_FS_BASE_DEFENSE) && holdsMen(w, w[*it].m_template))?;
            Some(seatsIn(w, contain) - ContainModuleInterface::getContainCount(w, contain) as i32)
        };
        let waiting = Self::soldiers(w, w[this].m_player).into_iter().filter(|it| sitsInHouses(w, w[*it].m_template) && !Self::isOut(w, this, *it)).count();
        let queues = standing.iter().filter_map(|it| economy::ProductionUpdate::of(w, *it)).flat_map(|it| &w[it].m_productionQueue);
        let trained = queues.filter(|entry| entry.m_objectToProduce.is_some() && sitsInHouses(w, entry.m_objectToProduce)).count();
        standing.iter().filter_map(seats).sum::<i32>() - (waiting + trained) as i32
    }
    /// What comes before all that it wants otherwise
    pub(crate) fn wantAmongMany(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj], isSafe: bool) -> Option<Buy> {
        if !isManyPlayers(w) {
            return None;
        }
        let first = Self::wantOfHands(w, this, standing, isSafe).or_else(|| Self::wantOfIdleMoney(w, this, standing));
        first.or_else(|| if isSafe { Self::wantOfOil(w, this, standing) } else { None })
    }
    /// The building that makes those who build: who has lost it, and then the last of them, never builds again, and sits on his money until he falls. And so many of them as it cannot do without
    pub(crate) fn wantOfHands(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj], isSafe: bool) -> Option<Buy> {
        let makes = |it: &Obj| {
            economy::buttonsOf(w, *it)
                .any(|button| button.m_thingTemplate.is_some() && rules(w).thing(button.m_thingTemplate).isKindOf(KindOfType::KINDOF_DOZER))
        };
        if !standing.iter().any(makes) {
            return Self::buildingOf(w, this, KindOfType::KINDOF_COMMANDCENTER, standing);
        }
        let isReady = |it: &&Obj| !hasStatus(w, **it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
        let few = if isSafe { ways::MANY_HANDS() as usize } else { 1 };
        let isFew = Self::hands(w, this) < few && w.getFrame() > seconds(w, 60) as u32 && !AIPlayer::dozerInQueue(w, this.up());
        (isFew && standing.iter().filter(isReady).any(makes)).then_some(Buy::Dozer)
    }
    /// Who builds and does not gather
    pub(crate) fn hands(w: &W, this: Idx<AISkirmishPlayer>) -> usize {
        let isOne = |it: &Obj| Object::isKindOf(w, *it, KindOfType::KINDOF_DOZER) && !w[*it].isEffectivelyDead() && !isGathering_(w, *it);
        Player::objects(w, w[this].m_player).filter(isOne).count()
    }
    /// Oil costs less than another supply center, brings as much, and pays for itself in a minute: what soldiers have to learn for it, and one who can, come before all shares and before the first factories, as soon as some gather.
    pub(crate) fn wantOfOil(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> Option<Buy> {
        let gather = Player::objects(w, w[this].m_player).filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_HARVESTER)).count();
        if (gather as Real) < ways::OIL_FROM() {
            return None;
        }
        let learns = &w[this].m_brutal.m_learns;
        if !learns.is_empty() && Self::canLearn(w, this, learns) {
            return Some(Buy::Upgrade(learns.clone()));
        }
        let (factory, thing) = Self::capturer(w, this, standing).filter(|_| w[this].m_brutal.m_needsCapturer)?;
        Some(Buy::Soldier(factory, thing))
    }
    /// He stands nearer to its base than to where he has begun. That is looked for among the names of the map, so whoever asks for more asks this last.
    pub(crate) fn isNearerToMe(w: &W, this: Idx<AISkirmishPlayer>, it: &Sighting) -> bool {
        let home = startOf(w, w.the::<PlayerList>().getNthPlayer(it.m_player));
        home.is_none_or(|home| distSqr(&it.m_pos, &w[this].m_baseCenter) < distSqr(&it.m_pos, &home))
    }
    /// The soldiers whom it has just seen around its base and who are nearer to it than to where they have begun
    pub(crate) fn mightOfInvaders(w: &W, this: Idx<AISkirmishPlayer>, far: Real) -> Real {
        let (base, since) = (w[this].m_baseCenter, seconds(w, STILL_THERE) as u32);
        let isOne = |it: &&Sighting| {
            within2D(&it.m_pos, &base, far) && it.m_frame + since > w.getFrame() && isSoldierKind(rules(w).thing(it.m_thing)) && Self::isNearerToMe(w, this, it)
        };
        w[this].m_brutal.m_known.iter().filter(isOne).map(|it| rules(w).thing(it.m_thing).m_buildCost as Real * (0.3 + 0.7 * it.m_health)).sum()
    }
}
/// A house out of which soldiers shoot
pub(crate) fn holdsMen(w: &W, thing: ThingTemplateRef) -> bool {
    rules(w).thing(thing).m_behaviorModuleInfo.iter().any(|module| module.first == "GarrisonContain")
}
/// So many of its soldiers go into one
pub(crate) fn seatsIn(w: &W, contain: Idx<OpenContain>) -> i32 {
    let most = ContainModuleInterface::getContainMax(w, contain);
    if most > 0 && most < 5 { most } else { 5 }
}
/// He goes into such a house and shoots far out of it.
fn sitsInHouses(w: &W, thing: ThingTemplateRef) -> bool {
    let it = rules(w).thing(thing);
    it.isKindOf(KindOfType::KINDOF_INFANTRY) && !it.isKindOf(KindOfType::KINDOF_NO_GARRISON) && fighter(w, thing).reach() > 140.0
}
