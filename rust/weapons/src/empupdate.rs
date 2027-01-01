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

//! Translated to Rust and changed: of EMPUpdate.cpp and EMPUpdate.h what a module has and what the original saves of it.

use fields::fields;
use math::basetype::PI;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct EMPUpdate : UpdateModule, version 1 {
        /// frame we die on
        m_dieFrame: u32, state;
        /// param for tint envelope
        m_tintEnvFadeFrames: u32, state;
        /// which frame to trigger the tint envelope
        m_tintEnvPlayFrame: u32, state;
        /// How big will I get
        m_targetScale: Real, state;
        /// how big I am drawing this frame
        m_currentScale: Real, state;
    }
}
class!(EMPUpdate = classes::EMP_UPDATE, private, is UpdateModule BehaviorModule);

impl EMPUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<EMPUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            let now = w.getFrame();
            let (scale, angle) = (w.real(data.m_targetScaleMin, data.m_targetScaleMax), w.real(-PI, PI));
            let it = &mut w[me];
            it.m_currentScale = data.m_startScale;
            it.m_dieFrame = now.wrapping_add(data.m_lifeFrames);
            it.m_tintEnvPlayFrame = now.wrapping_add(data.m_startFadeFrame);
            it.m_tintEnvFadeFrames = it.m_dieFrame - it.m_tintEnvPlayFrame;
            it.m_targetScale = scale;
            let _ = angle;
            notYet("Object.setOrientation")
        }),
        update: Some(|_, _| later("EMPUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}

fields! {
    #[derive(Clone)]
    pub struct LeafletDropBehavior : UpdateModule, state {
        m_startFrame: u32, state;
        /// have we done our fx yet
        m_fxFired: bool, state;
    }
}
impl Snapshot for LeafletDropBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        // Without its base, in the C++ too
        xferVersion(xfer, 1)?;
        self.m_startFrame.xfer(xfer)
    }
}
class!(LeafletDropBehavior = classes::LEAFLET_DROP_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl LeafletDropBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<LeafletDropBehaviorModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_startFrame = w.getFrame().wrapping_add(data.m_delayFrames)
        }),
        update: Some(|_, _| later("LeafletDropBehavior.update")),
        onDie: Some(|_, _, _| notYet("LeafletDropBehavior.onDie")),
        ..ModuleClass::of::<Self>()
    };
}
