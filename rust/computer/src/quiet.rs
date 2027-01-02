//! Not in the C++: in most of its turns a computer player finds nothing to do and only lets its clocks go on. Of sixty-four, each with a turn in each of sixty steps a second, that was a good part of what they cost.
//! So first it is asked whether this is such a turn, and then there is none. Nobody can tell: a machine on which each turn is had (`World::isThorough`) comes to the same state. Whoever adds something to `AIPlayer::update` that comes at its own time
//! says here when that is.

use crate::*;
use world::World;

/// His turn in this step would do nothing but let his clocks go on.
pub fn isQuiet(w: &W, player: Idx<Player>) -> bool {
    // Of his teams each has scripts of its own, and has them asked as often as scripts have their turn.
    if w.isMacro() || ScriptTurns::of(w).has(w, player, w.getFrame()) {
        return false;
    }
    let Some(this) = w[player].m_ai else { return true };
    let (him, ai) = (&w[player], &w[this]);
    if StandInPlayer::of(w, player).is_some() {
        return false;
    }
    let skirmish = w.down::<AIPlayer, AISkirmishPlayer>(this);
    let isLeading = skirmish.is_some_and(|this| isManyPlayers(w) && AISkirmishPlayer::isTimeForWar(w, this));
    let builds = him.m_canBuildBase && (ai.m_buildDelay < 2 || !ai.m_readyToBuildStructure && ai.m_structureTimer < 2);
    if isLeading || AIPlayer::isTimeToGrow(w, this) || !AIPlayer::areAllWaiting(w, this) {
        return false;
    }
    if let Some(brutal) = skirmish.filter(|_| AISkirmishPlayer::isBrutal(w, this)) {
        return ai.m_teamDelay > 1 && !(builds && AISkirmishPlayer::buildsOn(w)) && !AISkirmishPlayer::isTimeForBrutal(w, brutal);
    }
    let trains = him.m_canBuildUnits && (ai.m_teamDelay < 2 || !ai.m_readyToBuildTeam && ai.m_teamTimer < 2);
    let learns = him.m_sciencePurchasePoints > 0
        && (ai.m_skillsetSelector == INVALID_SKILLSET_SELECTION
            || skillsOf(w, this).iter().any(|science| Player::isCapableOfPurchasingScience(w, player, *science)));
    !builds && !trains && !learns && ai.m_structuresInQueue == 0
}
/// What such a turn does
pub fn letTimePass(w: &mut World, player: Idx<Player>) {
    let Some(this) = w[player].m_ai else { return };
    let (canBuildBase, canBuildUnits) = (w[player].m_canBuildBase, w[player].m_canBuildUnits);
    let (isBrutal, buildsOn, most) = w.ask(|w| {
        let isSkirmish = AIPlayer::isSkirmishAI(w, this);
        (isSkirmish && AISkirmishPlayer::isBrutal(w, this), AISkirmishPlayer::buildsOn(w), if isSkirmish { seconds(w, 3) } else { i32::MAX })
    });
    let ai = &mut w[this];
    if canBuildBase && (!isBrutal || buildsOn) {
        if !ai.m_readyToBuildStructure {
            ai.m_structureTimer = (ai.m_structureTimer - 1).min(most)
        }
        ai.m_buildDelay -= 1
    }
    if isBrutal {
        ai.m_teamDelay -= 1
    } else if canBuildUnits {
        if !ai.m_readyToBuildTeam {
            ai.m_teamTimer = (ai.m_teamTimer - 1).min(most)
        }
        ai.m_teamDelay -= 1
    }
}
