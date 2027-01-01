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

//! Translated to Rust and changed: of AIStates.cpp AIRappelState: a soldier comes down a rope, to the ground or through the roof of a building.

use crate::*;
use enums::*;
use math::basetype::Coord3D;
use math::trig::{Cos, Sin};
use object::{ContainModuleInterface as Contain, *};

const PI: Real = std::f32::consts::PI;
const RAPPELLING: ModelConditionFlagType = ModelConditionFlagType::MODELCONDITION_RAPPELLING;

/// AIRappelState
pub mod rappel {
    use super::*;

    /// A building that still stands
    fn buildingBelow(w: &W, ai: Ai) -> Option<Obj> {
        AIStateMachine::getGoalObject(w, ai.idx()).filter(|it| !w[*it].isEffectivelyDead() && Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE))
    }
    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let me = w.me();
        if !Object::isKindOf(w, me.idx(), KindOfType::KINDOF_CAN_RAPPEL) {
            return Failure;
        }
        w[me].m_modelCondition.set(RAPPELLING, true);
        // don't hold the object, or we'll be unable to be forced out of this state. instead, just manipulate physics directly.
        if let Some(physics) = w[me].m_physics.map(|it| w.mine(it)) {
            PhysicsBehavior::resetDynamicPhysics(w, physics)
        }
        let (building, pos) = (buildingBelow(w, ai), *w[me].getPosition());
        let layer = TerrainLogic_getHighestLayerForDestination(w, &pos);
        let mut m_destZ = TerrainLogic_getLayerHeight(w, pos.x, pos.y, layer);
        match building {
            Some(it) => m_destZ += w[it].m_geometryInfo.getMaxHeightAbovePosition(),
            None => Object_setLayer(w, layer),
        }
        // As fast as one who has fallen for two and a half seconds
        let fastest = rules(w).TheGlobalData.m_gravity.abs() * stepsPerSecond(w) as Real * 2.5;
        let speed = w[ai].m_desiredSpeed;
        let states = AIStateMachine::states(w, ai);
        w[states].m_rappel = AIRappelState { m_rappelRate: if speed < fastest { -speed } else { -fastest }, m_destZ, m_targetIsBldg: building.is_some() };
        Continue
    }
    pub fn onExit(w: &mut W, ai: Ai, _: StateExitType) {
        let me = w.me();
        w[me].m_modelCondition.set(RAPPELLING, false);
        w[ai].m_desiredSpeed = FAST_AS_POSSIBLE
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let (me, states) = (w.me(), AIStateMachine::states(w, ai));
        let (pos, building) = (*w[me].getPosition(), AIStateMachine::getGoalObject(w, ai.idx()).filter(|it| !w[*it].isEffectivelyDead()));
        if w[states].m_rappel.m_targetIsBldg && building.is_none() {
            // if bldg is destroyed, just head for the ground. BGC - bldg could be destroyed as they are heading down the rope.
            w[states].m_rappel.m_targetIsBldg = false
        }
        let it = w[states].m_rappel.clone();
        if let Some(physics) = w[me].m_physics.map(|it| w.mine(it)) {
            // nuke 2d speed... and clamp z speed to rappel rate (gravity will have accelerated us)
            w[physics].scrubVelocity2D(0.0);
            w[physics].scrubVelocityZ(it.m_rappelRate)
        }
        let isBuilding = it.m_targetIsBldg;
        if !isBuilding {
            // if heading for ground, do this every frame... since jitter at the very start can move us slightly, and on uneven ground it might matter.
            w[states].m_rappel.m_destZ = TerrainLogic_getLayerHeight(w, pos.x, pos.y, w[me].m_layer)
        }
        let z = w[states].m_rappel.m_destZ;
        if pos.z > z {
            return Continue;
        }
        setPosition(w, &Coord3D { z, ..pos });
        if let Some(building) = building.filter(|_| isBuilding) {
            w.then(rank::CONTAIN, me.idx(), move |w| enterFromAbove(w, building))
        }
        Success
    }
}

/// if there are enemies... kill up to two. if we kill two, then we die ourselves, otherwise we enter the bldg.
fn enterFromAbove(w: &mut Now, building: Obj) {
    const MAX_TO_KILL: i32 = 2;
    let me = w.me().idx();
    let mut numKilled = 0;
    let contain = w[building].m_contain;
    while numKilled < MAX_TO_KILL
        && let Some(enemy) = contain.and_then(|contain| {
            let isEnemy = |it: &Obj| !w[*it].isEffectivelyDead() && Object::getRelationship(w, me, *it) == Relationship::ENEMIES;
            Contain::getContainedItemsList(w, contain).into_iter().find(isEnemy)
        })
    {
        if let Some(inside) = w[enemy].m_containedBy.and_then(|it| w[it].m_contain) {
            Contain::removeFromContain(w, inside, enemy, false)
        }
        Object_scoreTheKill(w, me, enemy);
        Object_kill(w, enemy);
        numKilled += 1
    }
    let fx = Object::getTemplate(w, me).getPerUnitFX(b"CombatDropKillFX");
    if numKilled > 0 && fx.is_some() {
        effectOn(w, fx, building)
    }
    if numKilled == MAX_TO_KILL {
        Object_kill(w, me)
    } else if let Some(contain) = contain.filter(|contain| Contain::isValidContainerFor(w, *contain, me, true)) {
        Contain::addToContain(w, contain, me)
    } else {
        // this can legitimately happen if you drop into a full (or nearly full) building. let's just place the guy on the ground nearby, since it sucks to fall from the top of a building.
        // Garrison doesn't have reserveDoor or exitDelay, so if we do nothing, everyone will appear on top of each other and get stuck inside each others' extent (except for the first guy).  So we'll scatter the start point around a
        // little to make it better.
        let (mine, its) = (w[me].m_geometryInfo.m_boundingCircleRadius, w[building].m_geometryInfo.m_boundingCircleRadius);
        let (offset, angle) = (if mine < its { mine } else { its }, w.real(PI, 2.0 * PI)); // Downish.
        let (at, exitAngle) = (*w[building].getPosition(), w[building].getOrientation());
        let (x, y) = (at.x + offset * Cos(angle), at.y + offset * Sin(angle));
        let start = Coord3D { x, y, z: TerrainLogic_getLayerHeight(w, x, y, PathfindLayerEnum::LAYER_GROUND) };
        setPosition(w, &start);
        setOrientation(w, exitAngle);
        let options = FindPositionOptions { startAngle: Some(1.5 * PI), maxRadius: 200.0, ..Default::default() };
        if let Some(end) = PartitionManager_findPositionAround(w, &start, &options)
            && let Some(ai) = w[me].m_ai.map(|ai| w.mine(ai))
        {
            AIUpdateInterface::aiFollowPath(w, ai, vec![end], Some(building), CommandSourceType::CMD_FROM_AI)
        }
    }
}
