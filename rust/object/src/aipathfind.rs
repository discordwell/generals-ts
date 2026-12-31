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
