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

//! Translated to Rust and changed: of BridgeScaffoldBehavior.cpp what the original saves of it. It stands still: only the repair of a bridge sets it in motion, and nobody can order that.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct BridgeScaffoldBehavior : UpdateModule, version 1 {
        /// which way our motion should be going (build up, still, tear down etc)
        m_targetMotion: ScaffoldTargetMotion = ScaffoldTargetMotion::STM_STILL, save;
        /// initial position of object creation (in ground)
        m_createPos: Coord3D, save;
        /// position we "rise to" out of the ground
        m_riseToPos: Coord3D, save;
        /// position we move to and stop at on the bridge surface
        m_buildPos: Coord3D, save;
        /// speed for lateral motions
        m_lateralSpeed: Real = 1.0, save;
        /// speed for vertical motions
        m_verticalSpeed: Real = 1.0, save;
        /// current target position for our motion type
        m_targetPos: Coord3D, save;
    }
}
class!(BridgeScaffoldBehavior = classes::BRIDGE_SCAFFOLD_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl BridgeScaffoldBehavior {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|_, _| UPDATE_SLEEP_FOREVER), ..ModuleClass::of::<Self>() };
}
