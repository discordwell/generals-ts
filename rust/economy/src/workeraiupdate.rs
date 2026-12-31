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

//! Translated to Rust and changed: of WorkerAIUpdate.cpp and WorkerAIUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

const DOZER_NUM_TASKS: usize = DozerTask::DOZER_NUM_TASKS.0 as usize;
const DOZER_NUM_DOCK_POINTS: usize = DozerDockPoint::DOZER_NUM_DOCK_POINTS.0 as usize;

fields! {
    #[derive(Clone)]
    pub struct WorkerAIUpdate_DozerDockPointInfo, state {
        /// this point has been set and is valid
        valid: bool, state;
        /// WORLD location
        location: Coord3D, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct WorkerAIUpdate_DozerTaskInfo, state {
        /// target object ID of task
        m_targetObjectID: ObjectID = ObjectID::INVALID_ID, state;
        /// logic frame we decided we wanted to do this task
        m_taskOrderFrame: u32, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct WorkerAIUpdate : AIUpdateInterface, state {
        /// the custom state machine for Dozer behavior
        m_dozerMachine: StateMachine, state;
        /// current task the dozer is attending to (if any)
        m_currentTask: DozerTask, state;
        /// for building and actually docking for the build
        m_buildSubTask: DozerBuildSubTask, state;
        m_supplyTruckStateMachine: StateMachine, state;
        /// Instead of searching, try this one first. The C++'s constructor does not set it.
        m_preferredDock: ObjectID = ObjectID::INVALID_ID, state;
        m_numberBoxes: i32, state;
        /// To prevent a function from doing a setState, forceWanting will latch into here until serviced.
        m_forcePending: bool, state;
        m_workerMachine: StateMachine, state;
        /// tasks we want to do indexed by DozerTask
        m_task: [WorkerAIUpdate_DozerTaskInfo; DOZER_NUM_TASKS], state;
        ///  the following info array can be used if we want to have more complicated approaches to our target depending on our task

        m_dockPoint: [[WorkerAIUpdate_DozerDockPointInfo; DOZER_NUM_DOCK_POINTS]; DOZER_NUM_TASKS], state;
        /// is our current construction task a rebuild?
        m_isRebuild: bool, state;
        /// A supply truck can't tell the difference between Idle since I'm between docking states, or a Stop command without help.
        m_forcedBusyPending: bool, state;
    }
}
class!(WorkerAIUpdate = classes::WORKER_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);
// XFER 1

impl WorkerAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("WorkerAIUpdate.WorkerAIUpdate")),
        update: Some(|_, _| later("WorkerAIUpdate.update")),
        onDelete: Some(|_, _| notYet("WorkerAIUpdate.onDelete")),
        ..ModuleClass::unsaved::<Self>()
    };
}
