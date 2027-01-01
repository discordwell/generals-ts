/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: of Object.cpp reactToTransformChange and setTriggerAreaFlagsForChangeInPosition: what hangs on a new place of a thing.

use crate::{PartitionManager, moved};
use enums::*;
use ground::TerrainLogic;
use math::basetype::{Coord3D, ICoord3D, REAL_TO_INT};
use object::*;
use world::W;

pub(crate) const OFF_MAP: u8 = Object_ObjectPrivateStatusBits::OFF_MAP.0 as u8;

/// this is necessary because PhysicsBehavior may generate tiny changes even when "standing still", due to roundoff errors. In radians it is about half a degree.
const THRESH: Real = 0.01;

/// Of the one whose turn it is: he stands elsewhere, or has turned. By the rules Original less than `THRESH` in one go is nothing. With more and shorter steps a slow unit would never get anywhere by that, so Optimized takes each.
pub fn reactToTransformChange(w: &mut W, me: Mine<Object>, oldPos: &Coord3D, oldAngle: Real) {
    let isDifferent = |a: Real, b: Real| !w.isExact() || (a - b).abs() > THRESH;
    let (pos, angle) = (w[me].getPosition(), w[me].getOrientation());
    let posDiff = isDifferent(oldPos.x, pos.x) || isDifferent(oldPos.y, pos.y) || isDifferent(oldPos.z, pos.z);
    if posDiff || isDifferent(oldAngle, angle) {
        moved(w);
        if w[me].m_contain.is_some() {
            Object_containReactToTransformChange(w, me)
        }
    }
    let pos = *w[me].getPosition();
    if pos.x.is_nan() || pos.y.is_nan() || pos.z.is_nan() {
        // Object pos is nan.
        let me = me.idx();
        return w.then(rank::MAKE, me, move |w| TheGameLogic_destroyObject(w, me));
    }
    if !posDiff {
        return;
    }
    let Some(more) = w[me].m_more.map(|more| w.mine(more)) else { return };
    // didn't move enough to change integer position.
    let (x, y) = (REAL_TO_INT(pos.x), REAL_TO_INT(pos.y));
    if (w[more].m_iPos.x, w[more].m_iPos.y) != (x, y) {
        setTriggerAreaFlagsForChangeInPosition(w, me, more, x, y)
    }
    let extent = w.the::<PartitionManager>().cells.m_worldExtents;
    let isOffMap = !extent.isInRegionNoZ(&pos);
    if isOffMap != (w[me].m_privateStatus & OFF_MAP != 0) {
        w[me].m_privateStatus ^= OFF_MAP
    }
}

fn setTriggerAreaFlagsForChangeInPosition(w: &mut W, me: Mine<Object>, more: Mine<ObjectMore>, x: i32, y: i32) {
    // projectiles cannot trigger areas. neither can inert objects, like the radar ping, etc. (jkmcd)
    let isKindOf = |kind| Object::isKindOf(w, me.idx(), kind);
    if isKindOf(KindOfType::KINDOF_PROJECTILE) || isKindOf(KindOfType::KINDOF_INERT) {
        return;
    }
    if w[me].m_ai.is_some() {
        let pos = *w[me].getPosition();
        Pathfinder_updatePos(w, &pos)
    }
    let now = w.getFrame();
    let last = w[more].m_enteredOrExitedFrame;
    // By the rules Optimized it stays noted until the scripts have had their turn. At 60 steps they look in every second one or more seldom, and whoever came or went in the others was seen by nobody.
    let isOver = if w.isOptimized() { now - last > ScriptTurns::of(w).longest() } else { last != now };
    if last != 0 && isOver {
        updateTriggerAreaFlags(&mut w[more])
    }
    let mut hasChanged = false;
    // Check for exited. m_iPos is still the old position, so leaving is noticed one step late.
    let was = w[more].m_iPos;
    for i in 0..w[more].m_numTriggerAreasActive as usize {
        let isInside = w.the::<TerrainLogic>().trigger(w[more].m_triggerInfo[i].pTrigger).is_some_and(|area| area.pointInTrigger(was.x, was.y));
        let isNoted = w.isOptimized() && w[more].m_triggerInfo[i].isInside == 0;
        if !isInside && !isNoted {
            let info = &mut w[more].m_triggerInfo[i];
            (info.isInside, info.exited) = (0, 1);
            hasChanged = true
        }
    }
    w[more].m_iPos = ICoord3D { x, y, z: 0 };

    // At most some few at one place
    let mut entered = [PolygonTriggerRef::NONE; MAX_TRIGGER_AREA_INFOS];
    let mut count = 0;
    let active = w[more].m_numTriggerAreasActive as usize;
    for area in w.the::<TerrainLogic>().areasAt(x, y) {
        // Those of before were asked above.
        if w[more].m_triggerInfo[..active].iter().all(|info| info.pTrigger != area) && active + count < MAX_TRIGGER_AREA_INFOS {
            entered[count] = area;
            count += 1
        }
    }
    for area in &entered[..count] {
        let row = &mut w[more];
        row.m_triggerInfo[row.m_numTriggerAreasActive as usize] = TTriggerInfo { pTrigger: *area, entered: 1, exited: 0, isInside: 1 };
        row.m_numTriggerAreasActive += 1;
        hasChanged = true
    }
    if hasChanged {
        w[more].m_enteredOrExitedFrame = now;
        let team = w[me].m_team;
        w.then(rank::COUNT, me.idx(), move |w| ScriptEngine_objectChangedTriggerAreas(w, team))
    }
}
/// Update the flags, and remove any trigger areas that this object isn't inside.
fn updateTriggerAreaFlags(more: &mut ObjectMore) {
    let mut j = 0;
    for i in 0..more.m_numTriggerAreasActive as usize {
        // j where i is meant, a fault of the C++: behind the first area that was left all others are forgotten too.
        if more.m_triggerInfo[j].isInside == 0 {
            continue;
        }
        more.m_triggerInfo[j] = TTriggerInfo { entered: 0, exited: 0, ..more.m_triggerInfo[i] };
        j += 1
    }
    more.m_numTriggerAreasActive = j as i8
}
