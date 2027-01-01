//! Until there is a path finder: everybody drives in a straight line to where he wants to be. The crate that has the path finder puts its functions into the same slots after `moving::fill`.

use crate::PathMembers;
use enums::PathfindLayerEnum;
use math::basetype::Coord3D;
use object::*;
use world::{World, notYet};

fn straight(w: &W, to: &Coord3D) -> Option<Path> {
    notYet("ways around something: all drive in a straight line");
    let me = w.me();
    let mut path = Path::newInstance();
    path.prependNode(to, PathfindLayerEnum::LAYER_GROUND);
    path.prependNode(w[me].getPosition(), w[me].m_layer);
    path.setNextOptimized(0, Some(1));
    path.m_isOptimized = true;
    Some(path)
}

/// Nobody waits for others: whoever wants a way gets it at the end of the frame.
fn allAtOnce(w: &mut World) {
    let waiting = w.all::<Object>().filter(|it| w[*it].m_ai.is_some_and(|ai| w[ai].m_waitingForPath && w[ai].m_queueForPathFrame == 0));
    let mut waiting: Vec<Obj> = waiting.collect();
    waiting.sort_unstable_by_key(|it| w.number(*it));
    for it in waiting {
        w.now(it, |w| {
            if let Some(ai) = w[it].m_ai.map(|ai| w.mine(ai)) {
                AIUpdateInterface_doPathfind(w, ai)
            }
        })
    }
}

pub fn fill() {
    slots::Pathfinder_queueForPath.fill(|_| {});
    slots::Pathfinder_processPathfindQueue.fill(allAtOnce);
    slots::Pathfinder_findPath.fill(|w, _, _, to, _| straight(w, to));
    slots::Pathfinder_findClosestPath.fill(|w, _, _, to, _, _, _, _| straight(w, to));
    slots::Pathfinder_patchPath.fill(|_, _, _, _| None);
    slots::Pathfinder_findAttackPath.fill(|w, _, _, _, victimPos, _, _| straight(w, victimPos));
    slots::Pathfinder_findSafePath.fill(|_, _, _, _, _, _| None);
    slots::Pathfinder_getAircraftPath.fill(|w, to| straight(w, to));
    slots::Pathfinder_getMoveAwayFromPath.fill(|_, _, _, _, _| None);
    slots::Pathfinder_moveAllies.fill(|_, _| {});
    slots::Pathfinder_wayChanges.fill(|_, _| {});
    slots::Pathfinder_moveAlliesAwayFromDestination.fill(|_, _| {});
    slots::Pathfinder_adjustDestination.fill(|_, _, _, _| true);
    slots::Pathfinder_adjustToPossibleDestination.fill(|_, _, _| true);
    slots::Pathfinder_snapClosestGoalPosition.fill(|_, _| {});
    slots::Pathfinder_snapPosition.fill(|_, _| {});
    slots::Pathfinder_goalPosition.fill(|_| None);
    slots::Pathfinder_updateGoal.fill(|_, _, _| {});
    slots::Pathfinder_removeGoal.fill(|_| {});
    slots::Pathfinder_updatePos.fill(|_, _| {});
    slots::Pathfinder_updateLayer.fill(|_, _| {});
    slots::Pathfinder_validMovementTerrain.fill(|_, _, _, _| true);
    slots::Pathfinder_validMovementPosition.fill(|_, _, _, _, _, _| true);
    slots::Pathfinder_isLinePassable.fill(|_, _, _, _, _, _, _, _, _| true);
    slots::Pathfinder_chooseBestLocomotorForPosition.fill(|_, _, _, _| Some(0));
    slots::Pathfinder_getCellType.fill(|_, _, _| Some(enums::PathfindCell_CellType::CELL_CLEAR));
    slots::Pathfinder_isPinched.fill(|_, _, _| false);
    slots::Pathfinder_clientSafeQuickDoesPathExist.fill(|_, _, _, _| true)
}
