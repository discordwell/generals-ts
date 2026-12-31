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

//! Translated to Rust and changed: StateMachine.cpp.
//!
//! A state of the original is an object with a list of conditions, made for each machine of each unit. Here a machine is plain numbers in the row of whoever has it, and what its states do and where they lead is the same for
//! all machines of a class: a table.

use enums::{ObjectID, StateExitType};
use object::*;

/// StateReturnType. More than 0: sleep for so many frames.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum StateReturn {
    Continue,
    Success,
    Failure,
    Sleep(u32),
}
pub use StateReturn::*;

pub const EXIT_MACHINE_WITH_SUCCESS: u32 = 9998;
pub const EXIT_MACHINE_WITH_FAILURE: u32 = 9999;
pub const MACHINE_DONE_STATE_ID: u32 = 999998;

/// A state, for a machine that lies in a row of `T`.
pub struct State<T: 'static> {
    pub id: u32,
    pub onEnter: fn(&mut W, Mine<T>) -> StateReturn,
    pub update: fn(&mut W, Mine<T>) -> StateReturn,
    pub onExit: fn(&mut W, Mine<T>, StateExitType),
    pub success: u32,
    pub failure: u32,
    pub conditions: &'static [(fn(&W, Mine<T>) -> bool, u32)],
}

/// Which machine of a row of `T` it is, and its states. The first one is the default state.
pub struct Machine<T: 'static> {
    pub machine: fn(&T) -> &StateMachine,
    pub machine_mut: fn(&mut T) -> &mut StateMachine,
    pub states: &'static [State<T>],
}

impl<T: world::Class> Machine<T> {
    fn state(&self, id: u32) -> &'static State<T> {
        self.states.iter().find(|state| state.id == id).unwrap_or(&self.states[0])
    }
    fn of<'a>(&self, w: &'a mut W, this: Mine<T>) -> &'a mut StateMachine {
        (self.machine_mut)(&mut w[this])
    }
    pub fn getGoalObject(&self, w: &W, this: Mine<T>) -> Option<Obj> {
        w.findObjectByID((self.machine)(&w[this]).m_goalObjectID)
    }
    pub fn setGoalObject(&self, w: &mut W, this: Mine<T>, obj: Option<Obj>) {
        let goal = obj.map(|obj| (w.getID(obj), *w[obj].getPosition()));
        let machine = self.of(w, this);
        if !machine.m_locked {
            machine.m_goalObjectID = goal.map_or(ObjectID::INVALID_ID, |it| it.0);
            if let Some((_, pos)) = goal {
                machine.m_goalPosition = pos
            }
        }
    }

    pub fn initDefaultState(&self, w: &mut W, this: Mine<T>) -> StateReturn {
        let machine = self.of(w, this);
        if std::mem::replace(&mut machine.m_defaultStateInited, true) {
            return Failure;
        }
        self.internalSetState(w, this, self.states[0].id, 0)
    }

    /// Run one step of the machine.
    pub fn updateStateMachine(&self, w: &mut W, this: Mine<T>) -> StateReturn {
        let now = w.getFrame();
        let machine = self.of(w, this);
        let before = machine.m_currentState;
        if before == INVALID_STATE_ID || before == MACHINE_DONE_STATE_ID {
            return Failure;
        }
        if machine.m_sleepTill != 0 && now < machine.m_sleepTill {
            let left = Sleep(machine.m_sleepTill - now);
            return self.checkForTransitions(w, this, before, left, 0);
        }
        // not sleeping anymore
        machine.m_sleepTill = 0;
        let status = (self.state(before).update)(w, this);
        self.afterwards(w, this, before, status, 0)
    }
    /// What update and onEnter have in common: the state may have cleared or changed the machine, and then its answer no longer counts.
    fn afterwards(&self, w: &mut W, this: Mine<T>, before: u32, status: StateReturn, depth: u32) -> StateReturn {
        let now = w.getFrame();
        let machine = self.of(w, this);
        let current = machine.m_currentState;
        // it is possible that the state's update() method clears the state machine
        if current == INVALID_STATE_ID {
            return Failure;
        }
        // if the state changed, we must ignore any sleep result and pretend we got STATE_CONTINUE, so that the new state will be called immediately.
        let status = if current != before { Continue } else { status };
        if let Sleep(frames) = status {
            machine.m_sleepTill = now + frames
        }
        self.checkForTransitions(w, this, current, status, depth)
    }

    /// Given a return code, handle state transitions. `depth` is the original's counter: a circle of states ends.
    fn checkForTransitions(&self, w: &mut W, this: Mine<T>, current: u32, status: StateReturn, depth: u32) -> StateReturn {
        if depth >= 19 {
            return Failure;
        }
        let state = self.state(current);
        let next = match status {
            Success => state.success,
            Failure => state.failure,
            _ => {
                // check transition condition list
                return match state.conditions.iter().find(|(test, _)| test(w, this)) {
                    // check if machine should exit. The current state stays, unlike below.
                    Some((_, EXIT_MACHINE_WITH_SUCCESS)) => Success,
                    Some((_, EXIT_MACHINE_WITH_FAILURE)) => Failure,
                    Some((_, to)) => self.internalSetState(w, this, *to, depth + 1),
                    None => status,
                };
            }
        };
        // check if machine should exit
        if next == EXIT_MACHINE_WITH_SUCCESS || next == EXIT_MACHINE_WITH_FAILURE {
            self.internalSetState(w, this, MACHINE_DONE_STATE_ID, depth + 1);
            return if next == EXIT_MACHINE_WITH_SUCCESS { Success } else { Failure };
        }
        // move to new state
        self.internalSetState(w, this, next, depth + 1)
    }

    /// Change the current state of the machine (which may cause further state changes, due to onEnter).
    pub fn internalSetState(&self, w: &mut W, this: Mine<T>, newStateID: u32, depth: u32) -> StateReturn {
        let machine = self.of(w, this);
        // anytime the state changes, stop sleeping
        machine.m_sleepTill = 0;
        let old = machine.m_currentState;
        // invoke the old state's onExit()
        if old != INVALID_STATE_ID && old != MACHINE_DONE_STATE_ID {
            (self.state(old).onExit)(w, this, StateExitType::EXIT_NORMAL)
        }
        self.of(w, this).m_currentState = newStateID;
        if newStateID == MACHINE_DONE_STATE_ID {
            return Continue; // irrelevant return code, but we must return something
        }
        // onEnter() could conceivably change the current state
        let status = (self.state(newStateID).onEnter)(w, this);
        self.afterwards(w, this, newStateID, status, depth)
    }
    /// Stops the state machine & disables it in preparation for deleting it.
    pub fn halt(&self, w: &mut W, this: Mine<T>) {
        let machine = self.of(w, this);
        (machine.m_locked, machine.m_currentState) = (true, INVALID_STATE_ID)
    }
}
