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

//! Translated to Rust and changed: of AIPathfind.h a way as somebody has it, node by node.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord2D, Coord3D};
use xfer::{Saved, Snapshot, Xfer, XferMode, xferVersion};

/// How wide a cell of the path finder is.
pub const PATHFIND_CELL_SIZE: i32 = 10;
pub const PATHFIND_CLOSE_ENOUGH: Real = 1.0;

fields! {
    #[derive(Clone)]
    pub struct PathNode, state {
        /// The place in `m_nodes` of the next one that is needed when nothing stands between, m_nextOpti
        m_nextOpti: Option<u32>, state;
        m_pos: Coord3D, state;
        m_layer: PathfindLayerEnum, state;
        m_canOptimize: bool, state;
        m_nextOptiDist2D: Real, state;
        m_nextOptiDirNorm2D: Coord2D, state;
    }
}
fields! {
    #[derive(Clone)]
    pub struct ClosestPointOnPathInfo, state {
        /// distance to goal, following path
        distAlongPath: Real, state;
        posOnPath: Coord3D, state;
        layer: PathfindLayerEnum, state;
    }
}
fields! {
    /// The way of one unit. It keeps its row as long as it lives, so that nobody has to make one in his turn: whether there is a way says `AIUpdateInterface::m_hasPath`.
    #[derive(Clone)]
    pub struct Path, state {
        /// From the first to the last
        m_nodes: Vec<PathNode>, state;
        m_isOptimized: bool, state;
        /// An ally needs to move off of this path.
        m_blockedByAlly: bool, state;
        /// What computePointOnPath has found for the same question
        m_cpopValid: bool, state;
        m_cpopCountdown: i32, state;
        m_cpopIn: Coord3D, state;
        m_cpopOut: ClosestPointOnPathInfo, state;
        m_cpopRecentStart: Option<u32>, state;
        /// These three are of large battles
        m_renewedIn: u32, state;
        m_hasExactEnd: bool, state;
        m_groundVersion: u32, state;
    }
}
class!(Path = classes::PATH, private);
impl Snapshot for Path {
    /// From the last to the first, each with its number from the front, counted from 1.
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        let mut count = self.m_nodes.len() as i32;
        count.xfer(xfer)?;
        if xfer.getXferMode() == XferMode::XFER_LOAD {
            self.m_nodes.clear();
            self.m_nodes.resize_with(xfer::room(count, 4 + 12 + 4 + 1 + 4, xfer)?, PathNode::default);
            self.m_cpopValid = false
        }
        for (i, node) in self.m_nodes.iter_mut().enumerate().rev() {
            let mut id = i as i32 + 1;
            id.xfer(xfer)?;
            node.m_pos.xfer(xfer)?;
            node.m_layer.xfer(xfer)?;
            node.m_canOptimize.xfer(xfer)?;
            let mut nextOpti = node.m_nextOpti.map_or(-1, |at| at as i32 + 1);
            nextOpti.xfer(xfer)?;
            node.m_nextOpti = (nextOpti > 0).then(|| nextOpti as u32 - 1)
        }
        if xfer.getXferMode() == XferMode::XFER_LOAD {
            self.measure()
        }
        self.m_isOptimized.xfer(xfer)?;
        let (mut obsolete1, mut obsolete2) = (0i32, 0u32);
        obsolete1.xfer(xfer)?;
        obsolete2.xfer(xfer)?;
        self.m_blockedByAlly.xfer(xfer)?;
        if xfer.isLargeBattle() {
            self.m_renewedIn.xfer(xfer)?;
            self.m_hasExactEnd.xfer(xfer)?
        }
        Ok(())
    }
}
impl Path {
    /// Of PathNode::setNextOptimized how far and in which direction the next one lies, for all.
    fn measure(&mut self) {
        for i in 0..self.m_nodes.len() {
            let Some(next) = self.m_nodes[i].m_nextOpti.and_then(|at| self.m_nodes.get(at as usize)).map(|next| next.m_pos) else { continue };
            self.m_nodes[i].setNextOptimized(&next)
        }
    }
}
impl PathNode {
    /// What setNextOptimized works out
    pub fn setNextOptimized(&mut self, next: &Coord3D) {
        let (x, y) = (next.x - self.m_pos.x, next.y - self.m_pos.y);
        let length = Coord2D { x, y }.length();
        self.m_nextOptiDist2D = if length == 0.0 { 0.01 } else { length };
        self.m_nextOptiDirNorm2D = Coord2D { x: x / self.m_nextOptiDist2D, y: y / self.m_nextOptiDist2D }
    }
}
