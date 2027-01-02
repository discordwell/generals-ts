//! Not in the original: how a computer player of the level Brutal beats somebody whose houses hide. A house that it has seen and that hides again still stands there, until it has seen it fall. Its soldiers shoot at the place, and whom they hit comes to
//! light. It trains somebody who finds what hides and takes him along in the middle of the others, and when it knows no house at all and has looked through the whole map once, its army goes through it once more, all together and with him. Without all this
//! hundreds of its soldiers stood among houses that they did not see, and a battle that was won long ago did not end.

use crate::known::isKnownAs;
use crate::troops::{attackMove, goTo, within2D};
use crate::*;
use economy::ProductionUpdate;
use members::members;

/// Farther than this from those whom he goes with he follows them.
const BESIDE: Real = 120.0;
/// As long as it has fewer soldiers each is worth more than somebody who finds.
const AN_ARMY: usize = 15;
/// So many seconds somebody looks at a place at which a hidden house may have fallen while he was away.
const DOUBTS: u32 = 20;

/// He goes where he is told and finds whoever hides near him. Who finds only mines does not.
pub(crate) fn findsHidden(w: &W, thing: ThingTemplateRef) -> bool {
    let template = rules(w).thing(thing);
    let datas = template.m_behaviorModuleInfo.iter().filter_map(|module| rules(w).moduleDatas.find::<StealthDetectorUpdateModuleData>(module.data));
    !template.isKindOf(KindOfType::KINDOF_STRUCTURE)
        && !template.isKindOf(KindOfType::KINDOF_IMMOBILE)
        && datas.into_iter().any(|data| !data.m_initiallyDisabled && data.m_extraDetectKindof == Default::default())
}
/// It can hide, by itself or by an upgrade.
fn canHide(w: &W, it: &Sighting) -> bool {
    rules(w).thing(it.m_thing).m_behaviorModuleInfo.iter().any(|module| rules(w).moduleDatas.find::<StealthUpdateModuleData>(module.data).is_some())
}

#[members(Finds)]
impl AISkirmishPlayer {
    /// A place is in sight and the house that stood there is not seen: whether it may still be there. Whoever looks on sees a house fall, and who comes later does not know and looks for a while.
    pub(crate) fn mayHide(w: &W, it: &mut Sighting) -> bool {
        if ways::FINDERS() <= 0.0 || !isKnownAs(w, it, KindOfType::KINDOF_STRUCTURE) || !canHide(w, it) {
            return false;
        }
        let stands = w.findObjectByID(it.m_id).is_some_and(|it| !w[it].isEffectivelyDead());
        if !stands && it.m_watched > 0 && !it.m_isDoubtful {
            return false;
        }
        it.m_isDoubtful |= !stands;
        it.m_watched += 1;
        stands || it.m_watched < DOUBTS
    }
    /// Those of its own who find what hides
    pub fn finders(w: &W, this: Idx<AISkirmishPlayer>) -> Vec<Obj> {
        if ways::FINDERS() <= 0.0 {
            return Vec::new();
        }
        let isOne = |it: &Obj| w[*it].m_ai.is_some() && findsHidden(w, w[*it].m_template) && !w[*it].isEffectivelyDead() && w[*it].m_containedBy.is_none();
        Player::objects(w, w[this].m_player).filter(isOne).collect()
    }
    /// The next one to train: one when a house has hidden from it and it has an army that he can go with, and several when it looks for the last ones of somebody whom it cannot find
    pub(crate) fn finderToTrain(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> Option<(Obj, ThingTemplateRef)> {
        let brutal = &w[this].m_brutal;
        let wanted = if brutal.m_isSearched && Self::isLost(w, this) {
            ways::FINDERS() as usize
        } else {
            usize::from(ways::FINDERS() > 0.0 && brutal.m_known.iter().any(|it| it.m_watched > 0) && Self::soldiers(w, w[this].m_player).len() >= AN_ARMY)
        };
        if wanted == 0 {
            return None;
        }
        let entries = standing.iter().filter_map(|it| ProductionUpdate::of(w, *it)).flat_map(|it| &w[it].m_productionQueue);
        let comes = entries.filter(|it| it.m_objectToProduce.is_some() && findsHidden(w, it.m_objectToProduce)).count();
        if Self::finders(w, this).len() + comes >= wanted {
            return None;
        }
        Self::cheapest(w, this, standing, |thing| findsHidden(w, thing))
    }
    /// Each goes with one of the armies that are out, the largest first, and waits with the others when none is.
    pub(crate) fn leadFinders(w: &mut Now, this: Idx<AISkirmishPlayer>, finders: &[Obj], front: &Coord3D) {
        if finders.is_empty() {
            return;
        }
        let out = w[this].m_brutal.m_troops.iter().filter(|troop| troop.m_duty == Duty::Strike && !troop.m_isComingHome);
        let mut armies: Vec<(usize, Coord3D)> = out
            .map(|troop| {
                let soldiers: Vec<Obj> = troop.m_soldiers.iter().filter_map(|id| w.findObjectByID(*id)).collect();
                (soldiers.len(), middleOf(w, &soldiers))
            })
            .filter(|(many, _)| *many > 0)
            .collect();
        armies.sort_by_key(|(many, _)| std::cmp::Reverse(*many));
        for (i, it) in finders.iter().enumerate() {
            let there = if armies.is_empty() { *front } else { armies[i % armies.len()].1 };
            if !within2D(w[*it].getPosition(), &there, BESIDE) {
                goTo(w, &[*it], &there)
            }
        }
    }
    /// The army goes through the map piece by piece, all together, the nearest piece first. False: nobody is with it who would find anything.
    pub(crate) fn lookTogether(w: &mut Now, this: Idx<AISkirmishPlayer>, troop: &mut Troop, soldiers: &[Obj]) -> bool {
        if !Self::isSweeping(w, this) {
            return false;
        }
        let at = middleOf(w, soldiers);
        let waiting = soldiers.iter().filter(|it| isIdle(w, **it)).count();
        let isThere = within2D(&at, &troop.m_goal, BESIDE);
        if !isThere && waiting * 2 < soldiers.len() {
            return true;
        }
        let pieces = &mut w[this].m_brutal.m_unsearched;
        let nearest = (0..pieces.len()).min_by(|a, b| distSqr(&pieces[*a], &at).total_cmp(&distSqr(&pieces[*b], &at)));
        if let Some(nearest) = nearest {
            troop.m_goal = pieces.remove(nearest);
            attackMove(w, soldiers, &troop.m_goal)
        }
        true
    }
    /// Everything was in sight once and nobody was seen, so whoever is left hides: a piece of the map is done when the army has been there with somebody who finds him.
    pub(crate) fn isSweeping(w: &W, this: Idx<AISkirmishPlayer>) -> bool {
        w[this].m_brutal.m_isSearched && !Self::finders(w, this).is_empty()
    }
}
