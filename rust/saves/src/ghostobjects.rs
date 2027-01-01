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

//! Translated to Rust and changed: of GhostObject.cpp and W3DGhostObject.cpp what a saved game has of them, the block CHUNK_GhostObject. How a building looked when somebody saw it last is for the picture; that he has seen it belongs to the rules, and no other block says so.

use enums::{ObjectID, ObjectShroudStatus};
use object::{Object, Players};
use partition::PartitionManager;
use text::AsciiString;
use world::World;
use xfer::{Error, Result, Saved, Xfer, XferLoad, xferVersion};

/// Of a Matrix3D
const TRANSFORM: i32 = 48;

/// W3DGhostObjectManager::xfer: who remembers what
pub(crate) fn loadGhostObjects(w: &mut World, bytes: &[u8], players: usize) -> Result<()> {
    let xfer = &mut XferLoad::new(bytes).forPlayers(players);
    xferVersion(xfer, 1)?;
    xferVersion(xfer, 1)?;
    0i32.xfer(xfer)?; // the local player
    let mut count = 0u16;
    count.xfer(xfer)?;
    for _ in 0..count {
        let mut parent = ObjectID::default();
        parent.xfer(xfer)?;
        let seen = ghostObject(xfer)?;
        // Without a parent it is a building that is gone, which its player does not know yet.
        if let Some(object) = w.find::<Object>(parent.0 as u32).filter(|it| w.the::<PartitionManager>().isRegistered(*it)) {
            *w.the_mut::<PartitionManager>().sight.everSeen(object) = seen
        }
    }
    if xfer.position() == bytes.len() { Ok(()) } else { Err(Error("a block of ghost objects of which not all was read")) }
}
/// W3DGhostObject::xfer: who has seen it
fn ghostObject(xfer: &mut XferLoad) -> Result<Players> {
    xferVersion(xfer, 1)?;
    // GhostObject: its parent, and his type, whether he is small, his two radii, his angle and where he stands
    xferVersion(xfer, 1)?;
    xfer.skip(4 + 4 + 1 + 4 + 4 + 4 + 12)?;
    // the drawable: m_shroudStatusObjectID, m_flags, its number
    xfer.skip(4 + 4 + 4)?;
    for _ in 0..xfer.getPlayerCount() {
        let mut snapshotCount = 0u8;
        snapshotCount.xfer(xfer)?;
        for _ in 0..snapshotCount {
            AsciiString::default().xfer(xfer)?;
            xfer.skip(4 + 4)?; // scale and color
            // W3DRenderObjectSnapshot
            xferVersion(xfer, 1)?;
            xfer.skip(TRANSFORM)?;
            let mut subObjectCount = 0i32;
            subObjectCount.xfer(xfer)?;
            for _ in 0..subObjectCount {
                AsciiString::default().xfer(xfer)?;
                xfer.skip(1 + TRANSFORM)? // whether it is visible, and where
            }
        }
    }
    let (mut shroudednessCount, mut seen) = (0u8, Players::NONE);
    shroudednessCount.xfer(xfer)?;
    for _ in 0..shroudednessCount {
        let (mut player, mut status) = (0u8, ObjectShroudStatus::OBJECTSHROUD_INVALID);
        player.xfer(xfer)?;
        status.xfer(xfer)?;
        // if our status is anything but shrouded, we have seen it.
        seen.set(player % xfer.getPlayerCount() as u8, status != ObjectShroudStatus::OBJECTSHROUD_SHROUDED)
    }
    Ok(seen)
}
