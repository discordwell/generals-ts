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

//! Translated to Rust and changed: of DozerAIUpdate.cpp and DozerAIUpdate.h the module. What a dozer does stands in dozer.rs.

use crate::*;
use ai::AIUpdateInterfaceMembers;
use fields::fields;
use object::*;
use world::{Idx, W};
use xfer::{Snapshot, Xfer, xferVersionOf};

fields! {
    #[derive(Clone)]
    pub struct DozerAIUpdate : AIUpdateInterface, state {
        m_work: DozerWork, state;
    }
}
impl Snapshot for DozerAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersionOf(xfer, self.m_work.version(), 2)?;
        self.base.xfer(xfer)?;
        self.m_work.xfer(xfer)?;
        self.m_work.xferBrokenOff(version, xfer)
    }
}
class!(DozerAIUpdate = classes::DOZER_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

impl Dozer for DozerAIUpdate {
    const PRIMARY: Machine<Self> = Machine {
        machine: |this| &this.m_work.m_dozerMachine.base,
        machine_mut: |this| &mut this.m_work.m_dozerMachine.base,
        states: &primaryStates::<Self>(),
    };
    const ACTION: Machine<Self> = Machine {
        machine: |this| &this.m_work.m_dozerMachine.m_actionMachine,
        machine_mut: |this| &mut this.m_work.m_dozerMachine.m_actionMachine,
        states: &actionStates::<Self>(),
    };
    type Numbers = DozerAIUpdateModuleData;
    fn work(&self) -> &DozerWork {
        &self.m_work
    }
    fn work_mut(&mut self) -> &mut DozerWork {
        &mut self.m_work
    }
    fn numbers(data: &DozerAIUpdateModuleData) -> DozerNumbers {
        DozerNumbers { repairPerSecond: data.m_repairHealthPercentPerSecond, boredTime: data.m_boredTime, boredRange: data.m_boredRange }
    }
}
impl DozerAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let mut w = w.be(buildingOf(w, this));
            let this = w.mine(own::<Self>(this));
            Self::PRIMARY.initDefaultState(&mut w, this);
        }),
        update: Some(|w, this| {
            AIUpdateInterface::update(w, this.cast());
            if !w[w.me()].isEffectivelyDead() {
                updateWork(w, this.cast::<Self>())
            }
            UPDATE_SLEEP_NONE
        }),
        ai: Some(&AIInterface { aiDoCommand: |w, this, parms| dozerDoCommand(w, w.mine(this.idx().cast::<Self>()), parms), ..AIUpdateInterface::AI }),
        onDisabledEdge: Some(|w, this, becomingDisabled| dropWork(w, own::<Self>(this), becomingDisabled)),
        onDelete: Some(|w, this| forgetWork(w, own::<Self>(this))),
        ..ModuleClass::of::<Self>()
    };
    pub fn of(w: &W, object: Obj) -> Option<Idx<DozerAIUpdate>> {
        w[object].m_behaviors.iter().find_map(|module| module.down())
    }
}
