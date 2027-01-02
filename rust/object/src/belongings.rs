//! Not in the C++: what a player has, put in order once for all who ask. Scripts, computer players and each factory go over everything that somebody has again and again, and mostly nothing of it has changed since the last time.

use crate::*;
use enums::*;
use world::{Idx, Now, W};

/// The things of one template, and of those with an AI apart from those without
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Owned {
    pub template: ThingTemplateRef,
    pub hasAI: bool,
    /// Alive, also those that are still being built
    pub live: i32,
    /// Alive or dead, without those that are still being built
    pub finished: i32,
    all: i32,
}
/// It can be worked out again at any time, and is forgotten (`forgetCounts`) when something of his comes, changes sides or is finished. Who dies or goes is taken out of it: in a battle that is somebody in each step.
/// What flies to hit is in none of it: that comes and goes all the time, and nobody asks for it. The lists are in the order of `Player::objects`, and have the dead too.
#[derive(Clone, Debug, Default)]
pub struct Belongings {
    pub kinds: Vec<Owned>,
    pub structures: Vec<Obj>,
    /// Whoever builds or fetches supplies
    pub workers: Vec<Obj>,
    /// Whoever has a special power
    pub powers: Vec<Obj>,
}
impl Belongings {
    pub fn of<'a>(rules: &Rules, all: impl Iterator<Item = (Obj, &'a Object)>) -> Belongings {
        let mut his = Belongings::default();
        for (obj, it) in all.filter(|(_, it)| !isShot(rules, it)) {
            let kind = his.kindOf(it);
            kind.all += 1;
            kind.live += !it.isEffectivelyDead() as i32;
            kind.finished += !it.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) as i32;
            let [structure, worker, power] = listed(rules, it);
            [(&mut his.structures, structure), (&mut his.workers, worker), (&mut his.powers, power)]
                .into_iter()
                .filter(|(_, is)| *is)
                .for_each(|(list, _)| list.push(obj))
        }
        his
    }
    fn kindOf(&mut self, it: &Object) -> &mut Owned {
        let (template, hasAI) = (it.m_template, it.m_ai.is_some());
        let at = self.kinds.iter().position(|kind| kind.template == template && kind.hasAI == hasAI).unwrap_or_else(|| {
            self.kinds.push(Owned { template, hasAI, live: 0, finished: 0, all: 0 });
            self.kinds.len() - 1
        });
        &mut self.kinds[at]
    }
    fn remove(&mut self, rules: &Rules, obj: Obj, it: &Object) {
        let kind = self.kindOf(it);
        kind.all -= 1;
        kind.live -= !it.isEffectivelyDead() as i32;
        kind.finished -= !it.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) as i32;
        if kind.all == 0 {
            self.kinds.retain(|kind| kind.all != 0)
        }
        if listed(rules, it).contains(&true) {
            [&mut self.structures, &mut self.workers, &mut self.powers].into_iter().for_each(|list| list.retain(|other| *other != obj))
        }
    }
    /// For a test: whether this is what one finds when one goes over everything
    pub fn isSame(&self, other: &Belongings) -> bool {
        let inOrder = |his: &Belongings| {
            let mut kinds = his.kinds.clone();
            kinds.sort_by_key(|kind| (kind.template.index(), kind.hasAI));
            kinds
        };
        inOrder(self) == inOrder(other) && (&self.structures, &self.workers, &self.powers) == (&other.structures, &other.workers, &other.powers)
    }
}
fn isShot(rules: &Rules, it: &Object) -> bool {
    rules.TheThingFactory[it.m_template].isKindOf(KindOfType::KINDOF_PROJECTILE)
}
/// Whether it stands in each of the three lists
fn listed(rules: &Rules, it: &Object) -> [bool; 3] {
    let is = |kind: KindOfType| rules.TheThingFactory[it.m_template].isKindOf(kind);
    [is(KindOfType::KINDOF_STRUCTURE), is(KindOfType::KINDOF_DOZER) || is(KindOfType::KINDOF_HARVESTER), it.m_specialPowerBits.any()]
}
/// None where nobody has looked since something has changed: then one goes over all that he has.
pub fn belongings<'w>(w: &'w W, player: Idx<Player>) -> Option<&'w Belongings> {
    w.the::<GameLogic>().m_belongings.get(w[player].m_playerIndex as usize)?.as_ref()
}
/// The same for whoever asks who lives. While things have their turns somebody may have died of whom that is not known yet.
pub fn belongingsNow<'w>(w: &'w W, player: Idx<Player>) -> Option<&'w Belongings> {
    belongings(w, player).filter(|_| w.the::<GameLogic>().m_isStill)
}
/// Something of his has come, changed sides or been finished.
pub fn forgetCounts(w: &mut Now, player: Option<u8>) {
    if let Some(his) = player.and_then(|player| w.the_mut::<GameLogic>().m_belongings.get_mut(player as usize)) {
        *his = None
    }
}
/// Somebody new is whole now: he had a team before he had an AI.
pub fn hasCome(w: &mut Now, it: Obj) {
    if !isShot(rules(w), &w[it]) {
        forgetCounts(w, Object::getPlayerIndex(w, it))
    }
}
/// Somebody is about to get this team, or none and to go for good.
pub fn changesHands(w: &mut Now, it: Obj, team: Option<Idx<Team>>) {
    if isShot(rules(w), &w[it]) {
        return;
    }
    let (from, to) = (Object::getPlayerIndex(w, it), team.map(|team| w[team].m_player));
    match (from, to) {
        // A soldier who goes to another team of his player is in no list.
        (Some(from), Some(to)) if from == to && !listed(rules(w), &w[it]).contains(&true) => {}
        (Some(from), None) => {
            let taken = w.the_mut::<GameLogic>().m_belongings.get_mut(from as usize).and_then(Option::take);
            if let Some(mut his) = taken {
                his.remove(rules(w), it, &w[it]);
                w.the_mut::<GameLogic>().m_belongings[from as usize] = Some(his)
            }
        }
        _ => [from, to].into_iter().for_each(|player| forgetCounts(w, player)),
    }
}

impl Object {
    /// It is dead for whoever counts, or lives again.
    pub fn setEffectivelyDead(w: &mut Now, this: Obj, dead: bool) {
        if w[this].isEffectivelyDead() == dead {
            return;
        }
        w[this].noteEffectivelyDead(dead);
        let (player, template, hasAI, isShot) = (Object::getPlayerIndex(w, this), w[this].m_template, w[this].m_ai.is_some(), isShot(rules(w), &w[this]));
        let his = player.filter(|_| !isShot).and_then(|player| w.the_mut::<GameLogic>().m_belongings.get_mut(player as usize)?.as_mut());
        if let Some(kind) = his.and_then(|his| his.kinds.iter_mut().find(|kind| kind.template == template && kind.hasAI == hasAI)) {
            kind.live += if dead { -1 } else { 1 }
        }
    }
    /// The same in his own turn
    pub fn markEffectivelyDead(w: &mut W, dead: bool) {
        let me = w.me();
        if w[me].isEffectivelyDead() == dead {
            return;
        }
        match w.asDeed() {
            Some(w) => Object::setEffectivelyDead(w, me.idx(), dead),
            None => {
                w[me].noteEffectivelyDead(dead);
                let player = Object::getPlayerIndex(w, me.idx());
                w.then(rank::COUNT, me.idx(), move |w| forgetCounts(w, player))
            }
        }
    }
}
impl Player {
    /// What of his is a building, in the order of `objects`
    pub fn structures<'w>(w: &'w W, this: Idx<Player>) -> impl Iterator<Item = Obj> + 'w {
        Self::listed(w, this, |his| &his.structures, 0)
    }
    /// His dozers, and whoever fetches supplies
    pub fn workers<'w>(w: &'w W, this: Idx<Player>) -> impl Iterator<Item = Obj> + 'w {
        Self::listed(w, this, |his| &his.workers, 1)
    }
    /// Who of his has a special power
    pub fn withPower<'w>(w: &'w W, this: Idx<Player>) -> impl Iterator<Item = Obj> + 'w {
        Self::listed(w, this, |his| &his.powers, 2)
    }
    fn listed<'w>(w: &'w W, this: Idx<Player>, list: fn(&Belongings) -> &Vec<Obj>, number: usize) -> impl Iterator<Item = Obj> + 'w {
        let his = belongings(w, this);
        let isOne = move |it: &Obj| !isShot(rules(w), &w[*it]) && listed(rules(w), &w[*it])[number];
        let others = his.is_none().then(|| Player::objects(w, this).filter(isOne));
        his.into_iter().flat_map(move |his| list(his).iter().copied()).chain(others.into_iter().flatten())
    }
}
