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

//! Translated to Rust and changed: of TerrainLogic.cpp the class Bridge: where one lies, how high it is at a place, and what of it has changed.

use enums::*;
use fields::fields;
use math::basetype::{Coord2D, Coord3D, Region2D};
use math::plane::PlaneClass;
use math::tri::Point_In_Triangle_2D;
use math::trig::{Cos, Sin};
use object::{PATHFIND_CELL_SIZE_F, Real, vector};
use text::AsciiString;

const TOWERS: usize = BridgeTowerType::BRIDGE_MAX_TOWERS.0 as usize;
const PATHFIND_CELL_SIZE: Real = PATHFIND_CELL_SIZE_F;

fields! {
    /// BridgeInfo and Bridge
    #[derive(Clone)]
    pub struct Bridge, state {
        /// bridge template name
        m_templateName: AsciiString, state;
        /// The points that the bridge was drawn using.
        from: Coord3D, state;
        to: Coord3D, state;
        bridgeWidth: Real, state;
        /// The 4 corners of the rectangle that the bridge covers.
        fromLeft: Coord3D, state;
        fromRight: Coord3D, state;
        toLeft: Coord3D, state;
        toRight: Coord3D, state;
        /// Which of those that are drawn
        bridgeIndex: i32, state;
        curDamageState: BodyDamageType, state;
        bridgeObjectID: ObjectID, state;
        towerObjectID: [ObjectID; TOWERS], state;
        damageStateChanged: bool, state;
        /// 2d bounds for quick screening.
        m_bounds: Region2D, state;
        /// Pathfind layer for this bridge.
        m_layer: PathfindLayerEnum, state;
    }
}
impl Bridge {
    /// One that is drawn on the map between two points: `low` and `high` are the sides of its model, before it is made larger by `scale`.
    pub fn between(name: AsciiString, from: Coord3D, to: Coord3D, (low, high): (Real, Real), scale: Real) -> Bridge {
        let (x, y) = (-(to.y - from.y), to.x - from.x);
        let mut side = math::vector3::Vector3 { X: x, Y: y, Z: 0.0 };
        side.Normalize();
        let corner = |at: &Coord3D, y: Real| Coord3D { x: at.x + side.X * y * scale, y: at.y + side.Y * y * scale, z: at.z + side.Z * y * scale };
        let mut it = Bridge {
            m_templateName: name,
            from,
            to,
            bridgeWidth: (high - low) * scale,
            fromLeft: corner(&from, high),
            fromRight: corner(&from, low),
            toLeft: corner(&to, high),
            toRight: corner(&to, low),
            ..Default::default()
        };
        it.calcBounds();
        it
    }
    /// One that is an object of its own: where it lies
    pub fn of(name: AsciiString, id: ObjectID, pos: &Coord3D, angle: Real, geom: &object::GeometryInfo) -> Bridge {
        let (c, s) = (Cos(angle), Sin(angle));
        let (xc, xs, yc, ys) = (geom.m_majorRadius * c, geom.m_majorRadius * s, geom.m_minorRadius * c, geom.m_minorRadius * s);
        let at = |x: Real, y: Real| Coord3D { x, y, z: pos.z };
        let middle = |a: &Coord3D, b: &Coord3D| Coord3D { x: (a.x + b.x) / 2.0, y: (a.y + b.y) / 2.0, z: (a.z + b.z) / 2.0 };
        let fromLeft = at(pos.x - xc - ys, pos.y + yc - xs);
        let toLeft = at(pos.x + xc - ys, pos.y + yc + xs);
        let fromRight = at(pos.x - xc + ys, pos.y - yc - xs);
        let toRight = at(pos.x + xc + ys, pos.y - yc + xs);
        let (from, to) = (middle(&fromLeft, &fromRight), middle(&toLeft, &toRight));
        let mut it = Bridge {
            m_templateName: name,
            bridgeObjectID: id,
            bridgeWidth: 2.0 * geom.m_minorRadius,
            from,
            to,
            fromLeft,
            fromRight,
            toLeft,
            toRight,
            ..Default::default()
        };
        it.calcBounds();
        it
    }
    pub fn calcBounds(&mut self) {
        let corner = |it: &Coord3D| Coord2D { x: it.x, y: it.y };
        self.m_bounds = Region2D { lo: corner(&self.fromLeft), hi: corner(&self.fromLeft) };
        [&self.fromRight, &self.toLeft, &self.toRight].into_iter().for_each(|it| self.m_bounds.uniteWith(&corner(it)))
    }

    pub fn getBounds(&self) -> Region2D {
        self.m_bounds
    }
    pub fn isBroken(&self) -> bool {
        self.curDamageState == BodyDamageType::BODY_RUBBLE
    }
    fn plane(&self) -> PlaneClass {
        PlaneClass::of_Vector3_Vector3_Vector3(&vector(&self.fromLeft), &vector(&self.fromRight), &vector(&self.toLeft))
    }
    /// Get the height for an object on bridge.  Note - assumes object is on bridge. Use isPointOnBridge to check.
    pub fn getBridgeHeight(&self, pos: &Coord3D) -> Real {
        let factor = 1000.0;
        let (bottom, top) = (Coord3D { z: 0.0, ..*pos }, Coord3D { z: factor, ..*pos });
        self.plane().Compute_Intersection(&vector(&bottom), &vector(&top)).map_or(0.0, |(t, _)| t) * factor
    }
    pub fn getNormal(&self) -> Coord3D {
        let N = self.plane().N;
        Coord3D { x: N.X, y: N.Y, z: N.Z }
    }
    /// See if the point is on the bridge.
    pub fn isPointOnBridge(&self, pos: &Coord3D) -> bool {
        let (lo, hi) = (&self.m_bounds.lo, &self.m_bounds.hi);
        if pos.x < lo.x || pos.x > hi.x || pos.y < lo.y || pos.y > hi.y {
            return false;
        }
        let [left1, right1, left2, right2, at] = [&self.fromLeft, &self.fromRight, &self.toLeft, &self.toRight, pos].map(vector);
        let mut flags = 0;
        Point_In_Triangle_2D(&left1, &right1, &left2, &at, 0, 1, &mut flags) || Point_In_Triangle_2D(&right1, &left2, &right2, &at, 0, 1, &mut flags)
    }

    /// From its left side to its right one, one long in space
    fn across(&self) -> Coord3D {
        let mut it = Coord3D { x: self.fromRight.x - self.fromLeft.x, y: self.fromRight.y - self.fromLeft.y, z: self.fromRight.z - self.fromLeft.z };
        it.normalize();
        it
    }
    /// Is pathfind cell on the end of the bridge
    pub fn isCellOnEnd(&self, cell: &Region2D) -> bool {
        // Offset by 1 pathfind cell.
        let end = self.across();
        let inwards = (end.x * PATHFIND_CELL_SIZE, end.y * PATHFIND_CELL_SIZE);
        LineInRegion(moved(&self.fromLeft, inwards, 1.0), moved(&self.fromRight, inwards, -1.0), cell)
            || LineInRegion(moved(&self.toLeft, inwards, 1.0), moved(&self.toRight, inwards, -1.0), cell)
    }
    /// Is pathfind cell on the sides of the bridge
    pub fn isCellOnSide(&self, cell: &Region2D) -> bool {
        // Offset by 1/2 pathfind cell.
        let end = self.across();
        let outwards = (end.x * (PATHFIND_CELL_SIZE * 0.51), end.y * (PATHFIND_CELL_SIZE * 0.51));
        let corner = |it: &Coord3D| Coord2D { x: it.x, y: it.y };
        let (mut left, mut right) = ([corner(&self.fromLeft), corner(&self.toLeft)], [corner(&self.fromRight), corner(&self.toRight)]);
        // Twice, the second time a further half cell outside.
        (0..2).any(|_| {
            left.iter_mut().for_each(|it| (it.x, it.y) = (it.x - outwards.0, it.y - outwards.1));
            right.iter_mut().for_each(|it| (it.x, it.y) = (it.x + outwards.0, it.y + outwards.1));
            LineInRegion(left[0], left[1], cell) || LineInRegion(right[0], right[1], cell)
        })
    }
    /// Is pathfind cell an entry point to the bridge
    pub fn isCellEntryPoint(&self, cell: &Region2D) -> bool {
        // Offset by 1 pathfind cell.
        let end = self.across();
        let inwards = (end.x * PATHFIND_CELL_SIZE, end.y * PATHFIND_CELL_SIZE);
        let mut along = Coord3D { x: self.to.x - self.from.x, y: self.to.y - self.from.y, z: self.to.z - self.from.z };
        along.normalize();
        // Offset by 1/2 pathfind cell.
        let half = (PATHFIND_CELL_SIZE as i32 / 2) as Real;
        let onwards = (along.x * half, along.y * half);
        let corner = |it: &Coord3D, way: Real, side: Real| {
            let at = moved(it, onwards, way);
            Coord2D { x: at.x + inwards.0 * side, y: at.y + inwards.1 * side }
        };
        LineInRegion(corner(&self.fromLeft, -1.0, 1.0), corner(&self.fromRight, -1.0, -1.0), cell)
            || LineInRegion(corner(&self.toLeft, 1.0, 1.0), corner(&self.toRight, 1.0, -1.0), cell)
    }
    /// The two points at which it is shot at: getBridgeAttackPoints
    pub fn getAttackPoints(&self) -> [Coord3D; 2] {
        let mut delta = Coord3D { x: self.to.x - self.from.x, y: self.to.y - self.from.y, z: self.to.z - self.from.z };
        delta.normalize();
        let width = Coord3D { x: self.fromRight.x - self.fromLeft.x, y: self.fromRight.y - self.fromLeft.y, z: self.fromRight.z - self.fromLeft.z };
        let len = width.length() / 2.0;
        let (from, to) = (&self.from, &self.to);
        [
            Coord3D { x: from.x + delta.x * len, y: from.y + delta.y * len, z: from.z + delta.z * len },
            Coord3D { x: to.x - delta.x * len, y: to.y - delta.y * len, z: to.z - delta.z * len },
        ]
    }
}
/// `way` is 1 or -1.
fn moved(at: &Coord3D, by: (Real, Real), way: Real) -> Coord2D {
    Coord2D { x: at.x + by.0 * way, y: at.y + by.1 * way }
}

/// Clip a floating point line to the region provided.  The source line runs from p1 to p2. True when it intersects the region.
pub fn LineInRegion(p1: Coord2D, p2: Coord2D, clip: &Region2D) -> bool {
    const LEFT: u8 = 1;
    const RIGHT: u8 = 2;
    const BOTTOM: u8 = 4;
    const TOP: u8 = 8;
    let (left, right, top, bottom) = (clip.lo.x, clip.hi.x, clip.lo.y, clip.hi.y);
    let code = |x: Real, y: Real| {
        let across = if x < left {
            LEFT
        } else if x > right {
            RIGHT
        } else {
            0
        };
        across
            | if y < top {
                TOP
            } else if y > bottom {
                BOTTOM
            } else {
                0
            }
    };
    let (mut x1, mut y1, mut x2, mut y2) = (p1.x, p1.y, p2.x, p2.y);
    let (clipCode1, clipCode2) = (code(x1, y1), code(x2, y2));
    if clipCode1 | clipCode2 == 0 {
        return true;
    }
    if clipCode1 & clipCode2 != 0 {
        return false;
    }
    // First and second point outside window?
    for isFirst in [true, false] {
        let clipCode = if isFirst { clipCode1 } else { clipCode2 };
        if clipCode == 0 {
            continue;
        }
        let (mut x, mut y) = if isFirst { (x1, y1) } else { (x2, y2) };
        if clipCode & (TOP | BOTTOM) != 0 {
            let (edge, diff) = (if clipCode & TOP != 0 { top } else { bottom }, y2 - y1);
            if diff == 0.0 {
                return false;
            }
            (x, y) = (x + (x2 - x1) * (edge - y) / diff, edge)
        }
        // What was worked out is used at once, as in the C++.
        if isFirst {
            (x1, y1) = (x, y)
        } else {
            (x2, y2) = (x, y)
        }
        if x > right || x < left {
            let (edge, diff) = (if x > right { right } else { left }, x2 - x1);
            if diff == 0.0 {
                return false;
            }
            (y, x) = (y + (y2 - y1) * (edge - x) / diff, edge)
        }
        if isFirst { (x1, y1) = (x, y) } else { (x2, y2) = (x, y) }
    }
    // Line is visible
    let isInside = |x: Real, y: Real| x >= left && x <= right && y >= top && y <= bottom;
    isInside(x1, y1) && isInside(x2, y2)
}
