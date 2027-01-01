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

//! Translated to Rust and changed: CheckpointUpdate.cpp and CheckpointUpdate.h: opens the gate when an ally is near and no enemy is.

use ai::findClosestEnemy;
use enums::{DistanceCalculationType, KindOfType, ModelConditionFlagType, Relationship};
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct CheckpointUpdate : UpdateModule, version 1 {
        m_enemyNear: bool, save;
        m_allyNear: bool, save;
        m_maxMinorRadius: Real, save;
        m_enemyScanDelay: u32, save;
    }
}
class!(CheckpointUpdate = classes::CHECKPOINT_UPDATE, private, is UpdateModule BehaviorModule);

/// How much of itself the gate draws in or puts out in a frame of the original
const STEP: Real = 0.333;

impl CheckpointUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<CheckpointUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_maxMinorRadius = w[w.me()].m_geometryInfo.m_minorRadius;
            // bias a random amount so everyone doesn't spike at once
            w[me].m_enemyScanDelay = w.int(0, data.m_enemyScanDelayTime as i32) as u32
        }),
        update: Some(|w, this| {
            Self::update(w, this.cast());
            UPDATE_SLEEP_NONE
        }),
        ..ModuleClass::of::<Self>()
    };

    /// The original asks `if (m_enemyScanDelay == 0 || TRUE)`: it looks each frame and never counts the delay down.
    fn update(w: &mut W, this: Mine<Self>) {
        let me = w.me();
        let (before, whole) = ((w[this].m_allyNear, w[this].m_enemyNear), w[this].m_maxMinorRadius);
        w[this].m_enemyScanDelay = data::<CheckpointUpdateModuleData>(w, this.idx()).m_enemyScanDelayTime;
        // Kind of weird, but we have to set the geometry extents to the max extent before checking for nearest enemies and allies, or else the stretch reaction to finding one will oscillate states open->closed->open...
        // Then we restore the radius so that other units can path past the open gate
        let (radius, visionRange) = (w[me].m_geometryInfo.m_minorRadius, w[me].m_visionRange);
        w[me].m_geometryInfo.setMinorRadius(whole);
        let now = (findClosestAlly(w, me.idx(), visionRange).is_some(), findClosestEnemy(w, me.idx(), visionRange, 0, Default::default(), |_| true).is_some());
        w[me].m_geometryInfo.setMinorRadius(radius);
        (w[this].m_allyNear, w[this].m_enemyNear) = now;

        let open = now.0 && !now.1;
        if before != now {
            // change the state of the art to open or close the door!
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_DOOR_1_OPENING, open);
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_DOOR_1_CLOSING, !open)
        }
        let step = STEP * (30.0 / stepsPerSecond(w) as Real);
        let next = match open {
            true if radius > 0.0 => radius - step,
            false if radius < whole => radius + step,
            // In the order of the original it is put into its cells anew in each step, before whoever else is in them.
            _ if w.isExact() => radius,
            _ => return,
        };
        let me = me.idx();
        w.then(rank::PLACE, me, move |w| {
            PartitionManager_unRegisterObject(w, me);
            w[me].m_geometryInfo.setMinorRadius(next);
            PartitionManager_registerObject(w, me)
        })
    }
}
/// AI::findClosestAlly, without its choices: on the map, alive, and no building
fn findClosestAlly(w: &W, me: Obj, range: Real) -> Option<Obj> {
    let isOne = |it: Obj| {
        Object::getRelationship(w, me, it) == Relationship::ALLIES
            && !w[it].isEffectivelyDead()
            && !w[it].isOffMap()
            && !Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE)
    };
    getClosestObject(w, Around::Thing(me), range, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D, isOne).map(|(it, _)| it)
}
