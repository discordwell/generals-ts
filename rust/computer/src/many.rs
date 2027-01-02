//! Not in the original: what Brutal does otherwise when more than eight play (`isManyPlayers`), each against all.
//!
//! Every neighbour goes for the weakest of his: whoever has neither soldiers nor guns in the second minute has two of them before its base in the fourth, with twice as much as it can have by then. So it has guns from the first minute on. They count as much
//! as soldiers to whoever looks for somebody weak, and take two for one where they stand. What it earns behind them grows by what stands near each base: oil first, and then whatever growth.rs and income.rs find.

use crate::brutal::Buy;
use crate::troops::{STILL_THERE, within2D};
use crate::worth::isSoldierKind;
use crate::*;
use members::members;

#[members(Among)]
impl AISkirmishPlayer {
    /// Among many growth.rs and income.rs build on beside its own plans, after its opening: they know of bases without number, and of what earns money without supplies.
    pub fn buildsOn(w: &W) -> bool {
        isManyPlayers(w) && w.getFrame() as Real > ways::MANY_BUILDS_ON() * seconds(w, 60) as Real
    }
    /// Guns for each minute, from which minute on, how many at most, and how many soldiers it has for each before the next
    pub(crate) fn waysOfGuns(w: &W) -> (Real, Real, Real, Real) {
        if isManyPlayers(w) {
            (ways::MANY_GUARDS(), ways::MANY_GUARDS_FROM(), ways::MANY_MOST_GUARDS(), 0.0)
        } else {
            (ways::GUARDS(), ways::GUARDS_FROM(), ways::MOST_GUARDS(), ways::MEN_FOR_A_GUN())
        }
    }
    /// Oil costs less than another supply center, brings as much, and pays for itself in a minute: what soldiers have to learn for it, and one who can, come before all shares and before the first factories, as soon as some gather.
    pub(crate) fn wantOfOil(w: &Now, this: Idx<AISkirmishPlayer>, standing: &[Obj]) -> Option<Buy> {
        let gather = Player::objects(w, w[this].m_player).filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_HARVESTER)).count();
        if (gather as Real) < if isManyPlayers(w) { ways::MANY_OIL_FROM() } else { ways::OIL_FROM() } {
            return None;
        }
        let learns = &w[this].m_brutal.m_learns;
        if !learns.is_empty() && Self::canLearn(w, this, learns) {
            return Some(Buy::Upgrade(learns.clone()));
        }
        let (factory, thing) = Self::capturer(w, this, standing).filter(|_| w[this].m_brutal.m_needsCapturer)?;
        Some(Buy::Soldier(factory, thing))
    }
    /// The soldiers whom it has just seen around its base and who are nearer to it than to where they have begun
    pub(crate) fn mightOfInvaders(w: &W, this: Idx<AISkirmishPlayer>, far: Real) -> Real {
        let (base, since) = (w[this].m_baseCenter, seconds(w, STILL_THERE) as u32);
        let isOne = |it: &&Sighting| {
            // Where somebody has begun is looked for among the names of the map, so that comes last.
            let isNearer =
                || startOf(w, w.the::<PlayerList>().getNthPlayer(it.m_player)).is_none_or(|home| distSqr(&it.m_pos, &base) < distSqr(&it.m_pos, &home));
            within2D(&it.m_pos, &base, far) && it.m_frame + since > w.getFrame() && isSoldierKind(rules(w).thing(it.m_thing)) && isNearer()
        };
        w[this].m_brutal.m_known.iter().filter(isOne).map(|it| rules(w).thing(it.m_thing).m_buildCost as Real * (0.3 + 0.7 * it.m_health)).sum()
    }
}
