//! What somebody's states say to the crowd of a large battle (crate `large`).

use crate::*;
use enums::*;
use math::basetype::Coord3D;
use object::*;

/// Is this unit still on its way out of a factory? Who stands before the door makes room, as in the original, and it goes through those who have not: if it waited there, all who come later would be kept in.
pub fn isComingOut(w: &W, this: Ai) -> bool {
    if !w[this].isInState(AIStateType::AI_FOLLOW_EXITPRODUCTION_PATH) {
        return false;
    }
    let isSame = |ends: &[Coord3D]| ends[0].x == ends[1].x && ends[0].y == ends[1].y;
    w[this].m_nextGoalPathIndex <= 0 || w[AIStateMachine::states(w, this)].m_goalPath.get(..2).is_some_and(isSame)
}
/// That one, and whoever makes room for it on his way to a place that is free
pub fn goesThroughOthers(w: &W, this: Ai) -> bool {
    w[AIStateMachine::states(w, this)].m_temporaryState == AIStateType::AI_MOVE_OUT_OF_THE_WAY.0 as u32 || isComingOut(w, this)
}
