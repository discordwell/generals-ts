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

//! Translated to Rust and changed: RadiusDecal.h: a circle on the ground that shows how far something reaches. The logic keeps which one there is, and the picture draws it.

use crate::*;
use enums::*;
use fields::fields;
use text::AsciiString;
use xfer::{Saved, Snapshot, Xfer, XferMode, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct RadiusDecalTemplate, state {
        m_name: AsciiString, state;
        m_shadowType: ShadowType = ShadowType::SHADOW_ALPHA_DECAL, state;
        m_minOpacity: Real = 1.0, state;
        m_maxOpacity: Real = 1.0, state;
        m_opacityThrobTime: u32 = 30, state;
        m_color: i32, state;
        m_onlyVisibleToOwningPlayer: bool = true, state;
    }
}
impl Saved for RadiusDecalTemplate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.m_name.xfer(xfer)?;
        self.m_shadowType.xfer(xfer)?;
        self.m_minOpacity.xfer(xfer)?;
        self.m_maxOpacity.xfer(xfer)?;
        self.m_opacityThrobTime.xfer(xfer)?;
        self.m_color.xfer(xfer)?;
        self.m_onlyVisibleToOwningPlayer.xfer(xfer)
    }
}
fields! {
    #[derive(Clone)]
    pub struct RadiusDecal, state {
        m_empty: bool = true, state;
    }
}
impl Snapshot for RadiusDecal {
    /// The original saves nothing of it, and none is there after loading.
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        if xfer.getXferMode() == XferMode::XFER_LOAD {
            *self = Self::default()
        }
        Ok(())
    }
}
