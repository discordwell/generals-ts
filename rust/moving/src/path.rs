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

//! Translated to Rust and changed: of AIPathfind.cpp the class Path: a way as somebody has it, and where on it he goes next. How a way is found is the business of the path finder.

use enums::*;
use math::basetype::{Coord2D, Coord3D, sqr};
use math::trig::Sqrt;
use members::members;
use object::*;

const MAX_CPOP: i32 = Path_MAX_CPOP;

fn isReallyClose(a: &Coord3D, b: &Coord3D) -> bool {
    const CLOSE_ENOUGH: Real = 0.1;
    (a.x - b.x).abs() <= CLOSE_ENOUGH && (a.y - b.y).abs() <= CLOSE_ENOUGH && (a.z - b.z).abs() <= CLOSE_ENOUGH
}
fn dot(a: &Coord2D, b: &Coord2D) -> Real {
    a.x * b.x + a.y * b.y
}

#[members]
impl Path {
    pub fn newInstance() -> Path {
        Path { m_cpopCountdown: MAX_CPOP, ..Default::default() }
    }
    /// The C++ deletes it: here the row is as new.
    pub fn reset(&mut self) {
        let mut nodes = std::mem::take(&mut self.m_nodes);
        nodes.clear();
        *self = Path { m_nodes: nodes, ..Self::newInstance() }
    }
    pub fn getFirstNode(&self) -> Option<&PathNode> {
        self.m_nodes.first()
    }
    pub fn getLastNode(&self) -> Option<&PathNode> {
        self.m_nodes.last()
    }
    /// The first corner that is left when all others are taken away that nothing stands behind.
    pub fn getNextOptimized(&self, node: u32) -> Option<u32> {
        self.m_nodes[node as usize].m_nextOpti
    }
    pub fn setNextOptimized(&mut self, node: u32, next: Option<u32>) {
        let to = next.map(|next| self.m_nodes[next as usize].m_pos);
        let node = &mut self.m_nodes[node as usize];
        node.m_nextOpti = next;
        node.m_nextOptiDist2D = 0.0;
        if let Some(to) = to {
            let mut dir = Coord2D { x: to.x - node.m_pos.x, y: to.y - node.m_pos.y };
            let mut dist = dir.length();
            if dist == 0.0 {
                dist = 0.01
            }
            dir.x /= dist;
            dir.y /= dist;
            (node.m_nextOptiDist2D, node.m_nextOptiDirNorm2D) = (dist, dir)
        }
    }
    /// Create a new node at the head of the path
    pub fn prependNode(&mut self, pos: &Coord3D, m_layer: PathfindLayerEnum) {
        for node in &mut self.m_nodes {
            node.m_nextOpti = node.m_nextOpti.map(|next| next + 1)
        }
        self.m_nodes.insert(0, PathNode { m_pos: *pos, m_layer, ..Default::default() });
        self.m_isOptimized = false
    }
    /// Create a new node at the tail of the path
    pub fn appendNode(&mut self, pos: &Coord3D, m_layer: PathfindLayerEnum) {
        let last = self.m_nodes.len();
        if self.m_isOptimized && self.m_nodes.last().is_some_and(|last| last.m_pos.x == pos.x && last.m_pos.y == pos.y) {
            return;
        }
        self.m_nodes.push(PathNode { m_pos: *pos, m_layer, ..Default::default() });
        if self.m_isOptimized && last > 0 {
            self.setNextOptimized(last as u32 - 1, Some(last as u32))
        }
    }
    pub fn updateLastNode(&mut self, pos: &Coord3D, layer: PathfindLayerEnum) {
        self.m_hasExactEnd = true;
        let Some(last) = self.m_nodes.last_mut() else { return };
        (last.m_pos, last.m_layer) = (*pos, layer);
        let tail = Some(self.m_nodes.len() as u32 - 1);
        if self.m_isOptimized {
            let mut node = Some(0);
            while let Some(at) = node {
                node = self.getNextOptimized(at);
                if node == tail {
                    self.setNextOptimized(at, tail);
                    break;
                }
            }
        }
    }

    /// Given a location, return the closest position on the path.
    /// Because the path "knows" the direction of travel, it will "lead" the given position a bit
    /// to ensure the path is followed in the inteded direction.
    ///
    /// Note: The path cleanup does not take into account rolling terrain, so we can end up with
    /// these situations:
    /// ```text
    ///           B
    ///        ######
    ///      ##########
    ///  A-##----------##---C
    /// #######################
    /// ```
    /// When an agent gets to B, he seems far off of the path, but it really not.
    /// There are similar problems with valleys.
    ///
    /// Since agents track the closest path, if a high hill gets close to the underside of
    /// a bridge, an agent may 'jump' to the higher path.  This must be avoided in maps.
    pub fn computePointOnPath(w: &mut W, this: Mine<Path>, surfaces: u32, pos: &Coord3D) -> ClosestPointOnPathInfo {
        let path = &mut w[this];
        if path.m_nodes.is_empty() {
            path.m_cpopValid = false;
            return ClosestPointOnPathInfo { layer: PathfindLayerEnum::LAYER_GROUND, ..Default::default() };
        }
        if w.isOptimized()
            && let Some(point) = Large_pointOnPath(w, this, pos)
        {
            return point;
        }
        let path = &mut w[this];
        if path.m_cpopValid && path.m_cpopCountdown > 0 && isReallyClose(pos, &path.m_cpopIn) {
            path.m_cpopCountdown -= 1;
            return path.m_cpopOut.clone();
        }
        let out = pointOnPath(w, &w[this], surfaces, pos);
        let path = &mut w[this];
        path.m_cpopCountdown = MAX_CPOP;
        path.m_cpopIn = *pos;
        path.m_cpopOut = out.clone();
        path.m_cpopValid = true;
        out
    }

    /// Given a position, computes the distance to the goal.  Returns 0 if we are past the goal.
    /// Returns the goal position too.  This is intended for use with flying paths, that go
    /// directly to the goal and don't consider obstacles.  jba.
    pub fn computeFlightDistToGoal(&mut self, pos: &Coord3D) -> (Real, Coord3D) {
        if self.m_nodes.is_empty() {
            return (0.0, Coord3D::default());
        }
        let mut curNode = *self.m_cpopRecentStart.get_or_insert(0);
        let mut nextNode = self.getNextOptimized(curNode);
        let mut goalPos = self.m_nodes[curNode as usize].m_pos;
        let mut distance = 0.0;
        let mut useNext = true;
        while let Some(next) = nextNode {
            let (startPos, endPos) = (self.m_nodes[curNode as usize].m_pos, self.m_nodes[next as usize].m_pos);
            if useNext {
                goalPos = endPos
            }
            let posToGoalVector = Coord2D { x: endPos.x - pos.x, y: endPos.y - pos.y };
            let mut pathVector = Coord2D { x: endPos.x - startPos.x, y: endPos.y - startPos.y };
            pathVector.normalize();
            // Dot product is the posToGoal vector projected onto the path vector.
            let dotProduct = dot(&posToGoalVector, &pathVector);
            if dotProduct >= 0.0 {
                distance += dotProduct;
                useNext = false
            } else if useNext {
                self.m_cpopRecentStart = nextNode
            }
            curNode = next;
            nextNode = self.getNextOptimized(curNode)
        }
        (distance, goalPos)
    }
}

/// computePointOnPath, when it has to look.
fn pointOnPath(w: &W, path: &Path, surfaces: u32, pos: &Coord3D) -> ClosestPointOnPathInfo {
    let nodes = &path.m_nodes;
    let node = |at: u32| &nodes[at as usize];
    // default pathPos to end of the path
    let mut out = ClosestPointOnPathInfo { layer: nodes[0].m_layer, posOnPath: nodes[nodes.len() - 1].m_pos, distAlongPath: 0.0 };

    let mut closeNode = None;
    let mut closeDistSqr: Real = 99999999.9;
    let (mut totalPathLength, mut lengthAlongPathToPos) = (0.0, 0.0);

    // Find the closest segment of the path
    let mut at = 0;
    while let Some(next) = node(at).m_nextOpti {
        // the seg dir and len are the dist & vec from 'prevNode' to 'node'
        let (prevNode, segmentDirNorm, segmentLength) = (at, node(at).m_nextOptiDirNorm2D, node(at).m_nextOptiDist2D);
        let (prevNodePos, nodePos) = (node(at).m_pos, node(next).m_pos);
        at = next;
        // compute distance projection of 'toPos' onto segment
        let toPos = Coord2D { x: pos.x - prevNodePos.x, y: pos.y - prevNodePos.y };
        let mut alongPathDist = dot(&segmentDirNorm, &toPos);
        let pointOnPath = if alongPathDist < 0.0 {
            // projected point is before start of segment, use starting point
            alongPathDist = 0.0;
            prevNodePos
        } else if alongPathDist > segmentLength {
            // projected point is beyond end of segment, use end point
            if node(next).m_nextOpti.is_some() {
                // beyond the end of this segment, skip this segment
                // if bend is sharp, start of next segment will grab this point
                // if bend is gradual, the point will project into the next segment
                totalPathLength += segmentLength;
                continue;
            }
            alongPathDist = segmentLength;
            nodePos
        } else {
            // projected point is on this segment, compute it
            Coord3D { x: prevNodePos.x + alongPathDist * segmentDirNorm.x, y: prevNodePos.y + alongPathDist * segmentDirNorm.y, z: 0.0 }
        };

        // compute distance to point on path, and track the closest we've found so far
        let offset = Coord2D { x: pos.x - pointOnPath.x, y: pos.y - pointOnPath.y };
        let offsetDistSqr = dot(&offset, &offset);
        if offsetDistSqr < closeDistSqr {
            closeDistSqr = offsetDistSqr;
            closeNode = Some(prevNode);
            out.posOnPath = pointOnPath;
            lengthAlongPathToPos = totalPathLength + alongPathDist
        }
        // add this segment's length to find total path length
        totalPathLength += segmentLength
    }

    // Compute the goal movement position for this agent
    if let Some(close) = closeNode
        && let Some(next) = node(close).m_nextOpti
    {
        let (closeNode, closeNext) = (node(close), node(next));
        let (segmentDirNorm, segmentLength) = (closeNode.m_nextOptiDirNorm2D, closeNode.m_nextOptiDist2D);
        let (nextNodePos, closeNodePos) = (closeNext.m_pos, closeNode.m_pos);
        let isAbove = |node: &PathNode| node.m_layer.0 > PathfindLayerEnum::LAYER_GROUND.0;
        if close > 0 && isAbove(node(close - 1)) || isAbove(closeNode) {
            out.layer = closeNode.m_layer
        }
        if isAbove(closeNext) {
            out.layer = closeNext.m_layer
        }

        // compute distance projection of 'toPos' onto segment
        let toPos = Coord2D { x: pos.x - closeNodePos.x, y: pos.y - closeNodePos.y };
        let mut alongPathDist = dot(&segmentDirNorm, &toPos);
        // we know this is the closest segment, so don't allow farther back than the start node
        if alongPathDist < 0.0 {
            alongPathDist = 0.0
        }
        // compute distance of point from this path segment
        let offsetDistSq = sqr(toPos.x) + sqr(toPos.y) - sqr(alongPathDist);
        let offsetDist = if offsetDistSq <= 0.0 { 0.0 } else { Sqrt(offsetDistSq) };

        // If we are basically on the path, return the next path node as the movement goal.
        // However, the farther off the path we get, the movement goal becomes closer to our
        // projected position on the path.  If we are very far off the path, we will move
        // directly towards the nearest point on the path, and not the next path node.
        const MAX_PATH_ERROR: Real = 3.0 * PATHFIND_CELL_SIZE_F;
        const MAX_PATH_ERROR_INV: Real = 1.0 / MAX_PATH_ERROR;
        let mut k = offsetDist * MAX_PATH_ERROR_INV;
        if k > 1.0 {
            k = 1.0
        }

        let isLinePassable =
            |layer, to: &Coord3D| Pathfinder_isLinePassable(w, w.me().idx(), surfaces, layer, pos, to, false, true, Pathfinder_ignoredObstacleID(w));
        let mut gotPos = false;
        if isLinePassable(out.layer, &nextNodePos) {
            out.posOnPath = nextNodePos;
            gotPos = true;

            // don't go past no-opt nodes, and don't go past layers.
            let mut tryAhead = alongPathDist > segmentLength * 0.5
                && closeNext.m_canOptimize
                && closeNode.m_layer == closeNext.m_layer
                && w[w.me()].m_layer == PathfindLayerEnum::LAYER_GROUND;
            let veryClose = segmentLength - alongPathDist < 1.0;
            if veryClose {
                tryAhead = true
            }
            if tryAhead && let Some(next) = closeNext.m_nextOpti {
                // try next segment middle.
                let nextPos = node(next).m_pos;
                let tryPos = Coord3D { x: (nextNodePos.x + nextPos.x) * 0.5, y: (nextNodePos.y + nextPos.y) * 0.5, z: nextNodePos.z };
                if veryClose || isLinePassable(closeNext.m_layer, &tryPos) {
                    out.posOnPath = tryPos
                }
            }
        } else if k > 0.5 {
            let tryDist = alongPathDist + 0.5 * (segmentLength - alongPathDist);
            // projected point is on this segment, compute it
            out.posOnPath = Coord3D { x: closeNodePos.x + tryDist * segmentDirNorm.x, y: closeNodePos.y + tryDist * segmentDirNorm.y, z: closeNodePos.z };
            if isLinePassable(out.layer, &out.posOnPath) {
                k = 0.5;
                gotPos = true
            }
        }

        // if we are on the path (k == 0), then alongPathDist == segmentLength
        // if we are way off the path (k == 1), then alongPathDist is unchanged, and it projection of actual pos
        alongPathDist += (1.0 - k) * (segmentLength - alongPathDist);
        if !gotPos {
            if alongPathDist > segmentLength {
                out.posOnPath = nextNodePos
            } else {
                // projected point is on this segment, compute it
                out.posOnPath =
                    Coord3D { x: closeNodePos.x + alongPathDist * segmentDirNorm.x, y: closeNodePos.y + alongPathDist * segmentDirNorm.y, z: closeNodePos.z };
                let (dx, dy) = ((pos.x - out.posOnPath.x).abs(), (pos.y - out.posOnPath.y).abs());
                if dx < 1.0
                    && dy < 1.0
                    && let Some(next) = closeNext.m_nextOpti
                {
                    out.posOnPath = node(next).m_pos
                }
            }
        }
    }

    out.distAlongPath = totalPathLength - lengthAlongPathToPos;
    let delta = Coord3D { x: out.posOnPath.x - pos.x, y: out.posOnPath.y - pos.y, z: 0.0 };
    let lenDelta = delta.length();
    if lenDelta > out.distAlongPath && out.distAlongPath > PATHFIND_CLOSE_ENOUGH {
        out.distAlongPath = lenDelta
    }
    out
}
