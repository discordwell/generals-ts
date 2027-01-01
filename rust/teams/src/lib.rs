//! Teams: what belongs together for scripts and for computer players, and the kinds of teams that a side can have. The rows stand in `object` (team.rs). Here is how a team is made, filled, sent off, merged and ended, what it is
//! asked, and the scripts that hang on it: when it is made, is idle, sees an enemy, loses somebody, is lost.
//!
//! All of it is done by others, one after the other: a team has no turn. Scripts and computer players call these functions; who lies below this crate calls its slots.

mod player;
mod prototype;
mod team;
pub use player::*;
pub use prototype::*;
pub use team::*;

use object::{GameLogic, Team, slots};

/// Puts the functions of this crate into the slots of those who lie below it.
pub fn fill() {
    slots::Team_setActive.fill(Team::setActive);
    slots::Team_getTeamTargetObject.fill(Team::getTeamTargetObject);
    slots::Team_setTeamTargetObject.fill(Team::setTeamTargetObject);
    slots::Team_notifyTeamOfObjectDeath.fill(Team::notifyTeamOfObjectDeath);
    slots::ScriptEngine_objectChangedTriggerAreas.fill(|w, team| {
        // Team::setEnteredExited, GameLogic::updateObjectsChangedTriggerAreas
        if let Some(team) = team {
            w[team].m_enteredOrExited = true
        }
        let now = w.getFrame();
        w.the_mut::<GameLogic>().m_frameObjectsChangedTriggerAreas = now
    });
}
