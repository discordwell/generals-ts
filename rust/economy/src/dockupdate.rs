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

//! Translated to Rust and changed: DockUpdate.cpp: how dockers stand in a queue, one of them comes in, and goes again.
//!
//! In the fast order whoever wants a place asks for it (CLAIM), and hears in his next turn what came of it.

use crate::*;
use bitflags::{KindOfMaskType, ModelConditionFlags};
use enums::ModelConditionFlagType as Condition;
use enums::*;
use math::basetype::Coord3D;
use math::vector3::Vector3;
use object::*;
use world::{Idx, Mine, Now, W};

/// What all docks do. Each has an `action` of its own.
pub const DOCK: DockInterface = DockInterface {
    isClearToApproach: |w, this, docker| {
        let (dock, docker) = (&w[this], w.getID(docker));
        dock.m_numberApproachPositions == DYNAMIC_APPROACH_VECTOR_FLAG
            || dock.m_approachPositionOwners.iter().any(|owner| *owner == ObjectID::INVALID_ID || *owner == docker)
    },
    reserveApproachPosition,
    advanceApproachPosition,
    isClearToEnter: |w, this, docker| w[this].m_activeDocker == w.getID(docker),
    isClearToAdvance: |w, this, docker, dockerIndex| {
        let (dock, i) = (&w[this], dockerIndex as usize);
        dockerIndex > 0
            && dock.m_approachPositionOwners[i] == w.getID(docker)
            && dock.m_approachPositionReached[i]
            && dock.m_approachPositionOwners[i - 1] == ObjectID::INVALID_ID
    },
    getEnterPosition: |w, this, docker| {
        let isFlyer = w[this].m_enterPosition == Coord3D::default() && isUsingAirborneLocomotor(w);
        // unless you fly, in which case I should recenter you
        if isFlyer { *w[buildingOf(w, this.up())].getPosition() } else { placeForDocker(w, this, docker, &w[this].m_enterPosition) }
    },
    getDockPosition: |w, this, docker| placeForDocker(w, this, docker, &w[this].m_dockPosition),
    getExitPosition: |w, this, docker| placeForDocker(w, this, docker, &w[this].m_exitPosition),
    onApproachReached: |w, this, docker| {
        let docker = w.getID(docker);
        let dock = &mut w[this];
        if let Some(i) = dock.m_approachPositionOwners.iter().position(|owner| *owner == docker) {
            dock.m_approachPositionReached[i] = true
        }
    },
    onEnterReached: |w, this, docker| {
        show(w, this, docker, &[Condition::MODELCONDITION_DOCKING_ENDING], &[Condition::MODELCONDITION_DOCKING_BEGINNING, Condition::MODELCONDITION_DOCKING]);
        w[this].m_dockerInside = true;
        let docker = w.getID(docker);
        w[this].leaveQueue(docker)
    },
    onDockReached: |w, this, docker| show(w, this, docker, &[Condition::MODELCONDITION_DOCKING_BEGINNING], &[Condition::MODELCONDITION_DOCKING_ACTIVE]),
    onExitReached: |w, this, docker| {
        show(w, this, docker, &[Condition::MODELCONDITION_DOCKING_ACTIVE, Condition::MODELCONDITION_DOCKING], &[Condition::MODELCONDITION_DOCKING_ENDING]);
        w[this].m_dockerInside = false;
        if w[this].m_activeDocker == w.getID(docker) {
            w[this].m_activeDocker = ObjectID::INVALID_ID
        }
    },
    cancelDock,
    action: |_, _, _, _| false,
    isAllowPassthroughType: |w, this| data::<DockUpdateModuleData>(w, this).m_isAllowPassthrough,
    isRallyPointAfterDockType: |_, _| false,
    // At this level, Crippling means I will accept Approach requests, but I will never grant Enter clearence.
    setDockCrippled: |w, this, setting| w[this].m_dockCrippled = setting,
};

/// DockUpdate::update: in charge of lifting dock restriction for one registered as Approached if all is ready
pub fn updateDock(w: &mut W, this: Mine<DockUpdate>) -> SleepTime {
    let dock = &w[this];
    if dock.m_activeDocker == ObjectID::INVALID_ID && !dock.m_dockCrippled {
        // if setDockCrippled has been called, I will never give enterance permission.
        if let Some(i) = dock.m_approachPositionReached.iter().position(|reached| *reached) {
            let next = dock.m_approachPositionOwners[i];
            w[this].m_activeDocker = next;
            return UPDATE_SLEEP_NONE;
        }
        // Until somebody is there and says so
        return w.dozes(UPDATE_SLEEP_FOREVER);
    }
    if Object::isKindOf(w, w.me().idx(), KindOfType::KINDOF_SUPPLY_SOURCE)
        && let Some(docker) = w.findObjectByID(w[this].m_activeDocker)
        && Object::getTemplate(w, docker).m_kindof.testForAll(KindOfMaskType::of([KindOfType::KINDOF_DOZER, KindOfType::KINDOF_HARVESTER]))
        && w[docker].m_modelCondition.test(Condition::MODELCONDITION_DOCKING_BEGINNING)
    {
        // a worker does not walk on the spot
        w.then(rank::ORDER, docker, move |w| w[docker].m_modelCondition.set(Condition::MODELCONDITION_MOVING, false))
    }
    UPDATE_SLEEP_NONE
}
/// DockUpdate::loadPostProcess. m_numberApproachPositionBones is not saved. In the original it stays -1 after loading, so at a building without bones dockers no longer wait on the side that they come from.
pub fn loadPostProcessDock(w: &mut Now, this: Idx<BehaviorModule>) {
    let this = own::<DockUpdate>(this);
    if w[this].m_positionsLoaded {
        loadDockPositions(w, this)
    }
}

/// If I don't have a bone, you are fine where you are.
fn placeForDocker(w: &W, this: Idx<DockUpdate>, docker: Obj, bone: &Coord3D) -> Coord3D {
    if w[this].m_enterPosition == Coord3D::default() { *w[docker].getPosition() } else { placeOf(w, buildingOf(w, this.up()), bone) }
}
/// Both are seen to dock.
fn show(w: &mut Now, this: Idx<DockUpdate>, docker: Obj, clear: &[Condition], set: &[Condition]) {
    let building = buildingOf(w, this.up());
    let (clear, set) = (ModelConditionFlags::of(clear.iter().copied()), ModelConditionFlags::of(set.iter().copied()));
    for it in [building, docker] {
        w[it].m_modelCondition.clearAndSet(clear, set)
    }
}

/// Give me a Queue point to drive to, and record that that point is taken.
fn reserveApproachPosition(w: &mut Now, this: Idx<DockUpdate>, docker: Obj) -> Option<(Coord3D, i32)> {
    if !w[this].m_positionsLoaded {
        loadDockPositions(w, this)
    }
    let id = w.getID(docker);
    let free = |dock: &DockUpdate| dock.m_approachPositionOwners.iter().position(|owner| *owner == id || *owner == ObjectID::INVALID_ID);
    let i = match free(&w[this]) {
        Some(i) => i,
        // I am full, so dynamic approach buildings should make a new entry instead of saying no
        None if w[this].m_numberApproachPositions == DYNAMIC_APPROACH_VECTOR_FLAG => {
            w[this].addPosition();
            w[this].m_approachPositionOwners.len() - 1
        }
        None => return None,
    };
    w[this].m_approachPositionOwners[i] = id;
    Some((computeApproachPosition(w, this, i, docker), i as i32))
}
/// Give me the next Queue point to drive to, and record that that point is taken.
fn advanceApproachPosition(w: &mut Now, this: Idx<DockUpdate>, docker: Obj, index: i32) -> Option<(Coord3D, i32)> {
    let (id, i) = (w.getID(docker), index as usize);
    if index <= 0 || w[this].m_approachPositionOwners[i - 1] != ObjectID::INVALID_ID {
        return None;
    }
    let dock = &mut w[this];
    (dock.m_approachPositionOwners[i - 1], dock.m_approachPositionReached[i - 1]) = (id, false);
    (dock.m_approachPositionOwners[i], dock.m_approachPositionReached[i]) = (ObjectID::INVALID_ID, false);
    Some((computeApproachPosition(w, this, i - 1, docker), index - 1))
}
/// Clear me from any reserved points, and if I was the reason you were Busy, you aren't anymore.
fn cancelDock(w: &mut Now, this: Idx<DockUpdate>, docker: Obj) {
    let id = w.getID(docker);
    w[this].leaveQueue(id);
    if w[this].m_activeDocker == id {
        (w[this].m_activeDocker, w[this].m_dockerInside) = (ObjectID::INVALID_ID, false);
        // clear any model conditions related to docking that may be set on us and them. (Normal clear is part of each stage, but we won't get there.)
        let all = [
            Condition::MODELCONDITION_DOCKING_BEGINNING,
            Condition::MODELCONDITION_DOCKING_ACTIVE,
            Condition::MODELCONDITION_DOCKING_ENDING,
            Condition::MODELCONDITION_DOCKING,
        ];
        show(w, this, docker, &all, &[])
    }
}

/// Start with the pristine bone, then convert it to the world, then find a clean spot around it.
fn computeApproachPosition(w: &mut Now, this: Idx<DockUpdate>, i: usize, forWhom: Obj) -> Coord3D {
    let us = buildingOf(w, this.up());
    let mut at = placeOf(w, us, &w[this].m_approachPositions[i]);
    if w[this].m_numberApproachPositionBones == 0 {
        // A Boneless building wants to bias towards the caller for the arbitrary position
        let (ours, theirs) = (*w[us].getPosition(), *w[forWhom].getPosition());
        let mut offset = Vector3 { X: theirs.x - ours.x, Y: theirs.y - ours.y, Z: theirs.z - ours.z };
        offset.Normalize();
        let half = w[us].m_geometryInfo.m_majorRadius / 2.0;
        at = Coord3D { x: at.x + offset.X * half, y: at.y + offset.Y * half, z: at.z + offset.Z * half }
    }
    // In macro mode nobody is in another one's way.
    if w.isMacro() {
        return at;
    }
    let options = FindPositionOptions {
        maxRadius: 100.0,
        sourceToPathToDest: Some(forWhom),
        ignoreMines: w.isOptimized(), // A closed fault: the mines around a supply centre send its own trucks far around it.
        // Flyers can ignore us, so they can approach right over us if they want.
        ignoreObject: isUsingAirborneLocomotor(&w.be(forWhom)).then_some(us),
        ..Default::default()
    };
    PartitionManager_findPositionAround(w, &at, &options).unwrap_or(at)
}
pub fn loadDockPositions(w: &mut Now, this: Idx<DockUpdate>) {
    let us = buildingOf(w, this.up());
    // Some of the assets still have docking bones in them that must not count: KINDOF_IGNORE_DOCKING_BONES.
    let isIgnored = Object::isKindOf(w, us, KindOfType::KINDOF_IGNORE_DOCKING_BONES);
    let bone = |w: &W, name: &[u8]| Object::getPristineBonePosition(w, us, name).unwrap_or_default();
    let positions = w[this].m_numberApproachPositions;
    let mut approach = Vec::new();
    if !isIgnored {
        let (enter, dock, exit) = (bone(w, b"DockStart"), bone(w, b"DockAction"), bone(w, b"DockEnd"));
        (w[this].m_enterPosition, w[this].m_dockPosition, w[this].m_exitPosition) = (enter, dock, exit);
        // Dynamic means no bones
        if positions != DYNAMIC_APPROACH_VECTOR_FLAG {
            let place = |mtx: &math::matrix3d::Matrix3D| {
                let at = mtx.Get_Translation();
                Coord3D { x: at.X, y: at.Y, z: at.Z }
            };
            approach = Object::getPristineBonePositions(w, us, b"DockWaiting", 1, positions as usize).iter().map(place).collect()
        }
    }
    let it = &mut w[this];
    it.m_numberApproachPositionBones = approach.len() as i32;
    it.m_approachPositions.iter_mut().zip(approach).for_each(|(to, from)| *to = from);
    it.m_positionsLoaded = true
}
