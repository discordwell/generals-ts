//! Which scripts follow the player at one machine: they ask for <Local Player>, for his victory, or whether his music is over. What they set, and whom they switch on, follows him too. Where nobody sits at a screen, in a game
//! against others or in a program without a page, they have no turn and leave nothing behind, so that all machines come to the same. Each page gives them their turns by itself: src/rust/localscripts.ts, which finds the same ones.

use crate::engine::ScriptEngine;
use crate::scripts::*;
use enums::{Condition_ConditionType, Parameter_ParameterType, ScriptAction_ScriptActionType};
use std::collections::BTreeSet;
use text::AsciiString;

fn asksForHim(condition: &Condition, variables: &BTreeSet<AsciiString>) -> bool {
    use Condition_ConditionType as T;
    let isOfHim = [T::MULTIPLAYER_ALLIED_VICTORY, T::MULTIPLAYER_ALLIED_DEFEAT, T::MULTIPLAYER_PLAYER_DEFEAT, T::MUSIC_TRACK_HAS_COMPLETED, T::NAMED_SELECTED];
    isOfHim.contains(&condition.m_conditionType)
        || condition.m_parms.iter().any(|it| *it.m_string == *LOCAL_PLAYER.as_bytes() || isVariable(it) && variables.contains(&it.m_string))
}
fn isVariable(it: &Parameter) -> bool {
    matches!(it.m_paramType, Parameter_ParameterType::COUNTER | Parameter_ParameterType::FLAG)
}
/// The scripts, and the names of the counters and flags that are theirs
fn ofHim(all: &Scripts) -> (Vec<bool>, BTreeSet<AsciiString>) {
    use ScriptAction_ScriptActionType as T;
    let switches = [T::ENABLE_SCRIPT, T::DISABLE_SCRIPT, T::CALL_SUBROUTINE];
    let sets = [
        T::SET_FLAG,
        T::SET_COUNTER,
        T::INCREMENT_COUNTER,
        T::DECREMENT_COUNTER,
        T::SET_TIMER,
        T::SET_MILLISECOND_TIMER,
        T::STOP_TIMER,
        T::RESTART_TIMER,
        T::ADD_TO_MSEC_TIMER,
        T::SUB_FROM_MSEC_TIMER,
        T::SET_RANDOM_TIMER,
        T::SET_RANDOM_MSEC_TIMER,
    ];
    let mut scripts = vec![false; all.scripts.len()];
    let (mut variables, mut switched) = (BTreeSet::new(), BTreeSet::new());
    loop {
        let before = (scripts.iter().filter(|it| **it).count(), variables.len(), switched.len());
        for (script, isHis) in all.scripts.iter().zip(&mut scripts) {
            *isHis = *isHis || switched.contains(&script.m_scriptName) || script.m_condition.iter().flatten().any(|it| asksForHim(it, &variables));
            if !*isHis {
                continue;
            }
            for action in script.m_action.iter().chain(&script.m_actionFalse) {
                if switches.contains(&action.m_actionType) {
                    switched.extend(action.m_parms.first().map(|it| it.m_string.clone()))
                } else if sets.contains(&action.m_actionType) {
                    // With some it is the second parameter.
                    variables.extend(action.m_parms.iter().find(|it| isVariable(it)).map(|it| it.m_string.clone()))
                }
            }
        }
        if before == (scripts.iter().filter(|it| **it).count(), variables.len(), switched.len()) {
            return (scripts, variables);
        }
    }
}

impl ScriptEngine {
    /// Where nobody sits at a screen: what was there of those scripts goes, and they sleep.
    pub fn leaveToPages(&mut self) {
        if self.m_localPlayer.is_some() {
            return;
        }
        let all = self.m_scripts.clone();
        let (scripts, variables) = ofHim(&all);
        for (at, _) in scripts.iter().enumerate().filter(|(_, isHis)| **isHis) {
            (self.m_isActive[at], self.m_frameToEvaluateAt[at], self.m_conditionTeamName[at]) = (false, 0, AsciiString::new());
            all.scripts[at].m_condition.iter().flatten().for_each(|it| self.m_custom[it.number as usize] = (0, 0))
        }
        // The first of each has no name and stays.
        self.m_counters.retain(|it| !variables.contains(&it.name));
        self.m_flags.retain(|it| !variables.contains(&it.name));
        // What plays at one machine
        self.m_currentTrackName = AsciiString::new();
        self.knowCounters()
    }
}
