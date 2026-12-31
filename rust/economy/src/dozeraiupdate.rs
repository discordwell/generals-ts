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

//! Translated to Rust and changed: of DozerAIUpdate.cpp and DozerAIUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

const DOZER_NUM_TASKS: usize = DozerTask::DOZER_NUM_TASKS.0 as usize;
const DOZER_NUM_DOCK_POINTS: usize = DozerDockPoint::DOZER_NUM_DOCK_POINTS.0 as usize;

fields! {
    #[derive(Clone)]
    pub struct DozerAIUpdate_DozerDockPointInfo, state {
        /// this point has been set and is valid
        valid: bool, state;
        /// WORLD location
        location: Coord3D, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct DozerAIUpdate_DozerTaskInfo, state {
        /// target object ID of task
        m_targetObjectID: ObjectID = ObjectID::INVALID_ID, state;
        /// logic frame we decided we wanted to do this task
        m_taskOrderFrame: u32, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct DozerAIUpdate : AIUpdateInterface, state {
        /// the custom state machine for Dozer behavior
        m_dozerMachine: StateMachine, state;
        /// current task the dozer is attending to (if any)
        m_currentTask: DozerTask, state;
        /// for building and actually docking for the build
        m_buildSubTask: DozerBuildSubTask, state;
        /// tasks we want to do indexed by DozerTask
        m_task: [DozerAIUpdate_DozerTaskInfo; DOZER_NUM_TASKS], state;
        /// is this a rebuild of a previous building?
        m_isRebuild: bool, state;
        ///  the following info array can be used if we want to have more complicated approaches to our target depending on our task

        m_dockPoint: [[DozerAIUpdate_DozerDockPointInfo; DOZER_NUM_DOCK_POINTS]; DOZER_NUM_TASKS], state;
    }
}
class!(DozerAIUpdate = classes::DOZER_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);
// XFER 1

impl DozerAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("DozerAIUpdate.DozerAIUpdate")),
        update: Some(|_, _| later("DozerAIUpdate.update")),
        onDelete: Some(|_, _| notYet("DozerAIUpdate.onDelete")),
        ..ModuleClass::unsaved::<Self>()
    };
}
