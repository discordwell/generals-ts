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

//! Translated to Rust and changed: Locomotor.h and LocomotorSet.h: what of its way to move a unit remembers. The templates are in the crate `rules`, and what a locomotor does is in `moving`.

use crate::*;
use enums::Locomotor_LocoFlag;
use fields::fields;
use math::basetype::Coord3D;
use xfer::{Saved, Snapshot, Xfer, XferMode, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct Locomotor, version 2 {
        m_donutTimer: u32, save(since 2);
        m_maintainPos: Coord3D, save;
        m_brakingFactor: Real, save;
        m_maxLift: Real, save;
        m_maxSpeed: Real, save;
        m_maxAccel: Real, save;
        m_maxBraking: Real, save;
        m_maxTurnRate: Real, save;
        m_closeEnoughDist: Real, save;
        m_flags: u32, save;
        m_preferredHeight: Real, save;
        m_preferredHeightDamping: Real, save;
        m_angleOffset: Real, save;
        m_offsetIncrement: Real, save;
        /// Not in the C++: it flies as high as above ground of this height, wherever the ground is lower. Whoever wants that says it in each step.
        m_leastSurface: Real = Real::NEG_INFINITY, state;
        /// In a file it stands before all this, written by its set.
        m_template: LocomotorTemplateRef, state;
    }
}
impl Locomotor {
    /// The C++ keeps an OVERRIDE<LocomotorTemplate>: whoever reads the template gets its last override.
    pub fn template<'a>(&self, w: &W<'a>) -> &'a LocomotorTemplate {
        let store = &rules(w).TheLocomotorStore;
        &store[store.getFinalOverride(self.m_template)]
    }
    pub fn getFlag(&self, f: Locomotor_LocoFlag) -> bool {
        self.m_flags & (1 << f.0) != 0
    }
    pub fn setFlag(&mut self, f: Locomotor_LocoFlag, b: bool) {
        if b { self.m_flags |= 1 << f.0 } else { self.m_flags &= !(1 << f.0) }
    }
}
fields! {
    /// All locomotors of a unit. Which of them moves it says `AIUpdateInterface::m_curLocomotor`.
    #[derive(Clone)]
    pub struct LocomotorSet, state {
        m_locomotors: Vec<Locomotor>, state;
        m_validLocomotorSurfaces: i32, state;
        m_downhillOnly: bool, state;
    }
}
class!(LocomotorSet = classes::LOCOMOTOR_SET, private);
impl Snapshot for LocomotorSet {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        let mut count = self.m_locomotors.len() as u16;
        count.xfer(xfer)?;
        if xfer.getXferMode() == XferMode::XFER_LOAD {
            self.m_locomotors.clear();
            self.m_locomotors.resize_with(count as usize, Locomotor::default)
        }
        for loco in &mut self.m_locomotors {
            loco.m_template.xfer(xfer)?;
            Snapshot::xfer(loco, xfer)?
        }
        self.m_validLocomotorSurfaces.xfer(xfer)?;
        self.m_downhillOnly.xfer(xfer)
    }
}
