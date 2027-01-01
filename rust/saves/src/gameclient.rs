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

//! Translated to Rust and changed: of GameClient.cpp and Drawable.cpp what the logic needs of the block of the client: as what each thing is seen, its model conditions. By them it finds the bones of its models.

use bitflags::ModelConditionFlags;
use object::*;
use text::AsciiString;
use world::World;
use xfer::{Error, Result, Saved, Xfer, XferLoad, ofGame, xferVersion};

/// The conditions of all things that are there
pub(crate) fn loadConditions(w: &mut World, bytes: &[u8]) -> Result<()> {
    let mut xfer = XferLoad::new(bytes);
    xferVersion(&mut xfer, 3)?;
    let mut frame = 0u32;
    frame.xfer(&mut xfer)?;
    // xferDrawableTOC
    xferVersion(&mut xfer, 1)?;
    let mut tocCount = 0u32;
    tocCount.xfer(&mut xfer)?;
    for _ in 0..tocCount {
        AsciiString::default().xfer(&mut xfer)?;
        0u16.xfer(&mut xfer)?
    }
    let mut drawableCount = 0u16;
    drawableCount.xfer(&mut xfer)?;
    for _ in 0..drawableCount {
        0u16.xfer(&mut xfer)?;
        let size = xfer.beginBlock()?;
        let end = xfer.position() + size as usize;
        let (mut objectID, mut drawableID) = (0u32, 0u32);
        objectID.xfer(&mut xfer)?;
        // The first two of Drawable::xfer
        let version = xferVersion(&mut xfer, ofGame(7, 5))?;
        drawableID.xfer(&mut xfer)?;
        if version >= 2 {
            let mut condition = ModelConditionFlags::default();
            condition.xfer(&mut xfer)?;
            if let Some(object) = w.find::<Object>(objectID) {
                w.now(object, |w| w[object].m_modelCondition = condition)
            }
        }
        let left = end.checked_sub(xfer.position()).ok_or(Error("XFER_READ_ERROR"))?;
        xfer.skip(left as i32)?
    }
    Ok(())
}
