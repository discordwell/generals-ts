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
use xfer::{Saved, Snapshot, Xfer, saved_fields, xferVersion};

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

saved_fields! {
    DozerAIUpdate_DozerTaskInfo { m_targetObjectID m_taskOrderFrame }
    DozerAIUpdate_DozerDockPointInfo { valid location }
}
/// Available primary Dozer states
pub mod dozerPrimary {
    /// dozer is idle
    pub const IDLE: u32 = 0;
    /// dozer is building a structure for the player
    pub const BUILD: u32 = 1;
    /// dozer is repairing something
    pub const REPAIR: u32 = 2;
    /// dozer is fortifying a civilian building, making it stronger
    pub const FORTIFY: u32 = 3;
    /// dozer has nothing else to do so it will return a command center
    pub const GO_HOME: u32 = 4;
}
fields! {
    /// The states of the C++'s DozerPrimaryStateMachine have what stands here, and DozerActionState has a machine of its own.
    #[derive(Clone)]
    pub struct DozerPrimaryStateMachine : StateMachine, state {
        m_idle: DozerPrimaryIdleState, state;
        /// DozerActionStateMachine. The original saves only its task, so after loading it begins from the start.
        m_actionMachine: StateMachine, state;
        /// DozerActionPickActionPosState's: counter for successive unsuccessful attempts to pick and move to an action position
        m_failedAttempts: i32, state;
        /// DozerActionDoActionState's: frame we entered this state on
        m_enterFrame: u32, state;
    }
}
fields! {
    #[derive(Clone)]
    pub struct DozerPrimaryIdleState, version 1 {
        /// when this is more than our idle too long time we try to do something about it
        m_idleTooLongTimestamp: u32, save;
        /// Remember what list we were added to.
        m_idlePlayerNumber: i32, save;
        m_isMarkedAsIdle: bool, save;
    }
}
impl Snapshot for DozerPrimaryStateMachine {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        let idle = &mut self.m_idle;
        self.base.xferWith(xfer, |state, xfer| match state {
            dozerPrimary::IDLE => Snapshot::xfer(idle, xfer),
            dozerPrimary::BUILD | dozerPrimary::REPAIR | dozerPrimary::FORTIFY => {
                // Each has the task that it was made for, and so has its machine.
                let mut task = state as i32 - 1;
                xferVersion(xfer, 1)?;
                task.xfer(xfer)?;
                xferVersion(xfer, 1)?;
                task.xfer(xfer)
            }
            dozerPrimary::GO_HOME => Ok(()),
            _ => Err(xfer::Error("a state that this machine does not have")),
        })
    }
}
fields! {
    #[derive(Clone)]
    pub struct DozerAIUpdate : AIUpdateInterface, state {
        /// the custom state machine for Dozer behavior
        m_dozerMachine: DozerPrimaryStateMachine, state;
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
impl Snapshot for DozerAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        xfer::fixed::<i32, _, _>(&mut self.m_task, xfer)?;
        Snapshot::xfer(&mut self.m_dozerMachine, xfer)?;
        self.m_currentTask.xfer(xfer)?;
        let mut dockPoints = DozerDockPoint::DOZER_NUM_DOCK_POINTS.0;
        dockPoints.xfer(xfer)?;
        if dockPoints != DozerDockPoint::DOZER_NUM_DOCK_POINTS.0 {
            return Err(xfer::Error("SC_INVALID_DATA"));
        }
        self.m_dockPoint.as_flattened_mut().iter_mut().try_for_each(|point| point.xfer(xfer))?;
        self.m_buildSubTask.xfer(xfer)
    }
}
class!(DozerAIUpdate = classes::DOZER_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

impl DozerAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let this = &mut w[own::<Self>(this)];
            this.m_currentTask = DozerTask::DOZER_TASK_INVALID;
            this.m_buildSubTask = DozerBuildSubTask::DOZER_SELECT_BUILD_DOCK_LOCATION;
            this.m_dozerMachine.m_defaultStateID = dozerPrimary::IDLE;
            notYet("StateMachine.initDefaultState")
        }),
        update: Some(|w, this| laterThan::<AIUpdateInterface>(w, this, "DozerAIUpdate.update")),
        onDelete: Some(|_, _| notYet("DozerAIUpdate.onDelete")),
        ..ModuleClass::of::<Self>()
    };
}
