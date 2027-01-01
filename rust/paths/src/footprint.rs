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

//! Translated to Rust and changed: of AIPathfind.cpp what a building or a fence writes into the cells. It is written onto a `Plane`: the cells as they are, or as a player takes them to be (`known.rs`).

use crate::cells::*;
use crate::*;
use fields::fields;
use math::basetype::{Coord3D, ICoord2D, IRegion2D, REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, RTS};
use math::real::toInt;
use math::trig::{Cos, Sin};

/// The cells of the ground, by their places
pub trait Plane {
    fn extent(&self) -> IRegion2D;
    fn kindAt(&self, x: i32, y: i32) -> u8;
    fn setKind(&mut self, x: i32, y: i32, kind: u8);
    /// Returns whether that has changed it
    fn setObstacle(&mut self, x: i32, y: i32, who: &Footprint) -> bool;
    fn removeObstacle(&mut self, x: i32, y: i32, who: ObjectID) -> bool;
    fn isPinched(&self, x: i32, y: i32) -> bool;
    fn setPinched(&mut self, x: i32, y: i32, pinched: bool);
    /// The building's own cells have been written, and those around it come next.
    fn hasWritten(&mut self, _bounds: &IRegion2D) {}
}

fields! {
    /// What writes into the cells, and where
    #[derive(Clone, PartialEq)]
    pub struct Footprint, state {
        id: ObjectID, state;
        isRubble: bool, state;
        isFence: bool, state;
        isTransparent: bool, state;
        /// A rectangle, or a circle
        isBox: bool, state;
        pos: Coord3D, state;
        angle: Real, state;
        /// So far it reaches to both sides, and how far from its left end its position is
        halfX: Real, state;
        halfY: Real, state;
        left: Real, state;
        /// As far as the C++ goes around a fence, which has no upper corner there
        hi: i32, state;
    }
}
impl Footprint {
    pub fn of(w: &W, obj: Obj) -> Footprint {
        let isRubble = Object::getActiveBody(w, obj).is_some_and(|body| w[body].m_curDamageState == BodyDamageType::BODY_RUBBLE);
        let geometry = &w[obj].m_geometryInfo;
        Footprint {
            id: w.getID(obj),
            isRubble,
            isFence: false,
            isTransparent: Object::isKindOf(w, obj, KindOfType::KINDOF_CAN_SEE_THROUGH_STRUCTURE),
            isBox: geometry.m_type == GeometryType::GEOMETRY_BOX,
            pos: *w[obj].getPosition(),
            angle: w[obj].getOrientation(),
            halfX: geometry.m_majorRadius,
            halfY: geometry.m_minorRadius,
            left: geometry.m_majorRadius,
            hi: 0,
        }
    }
    pub fn ofFence(w: &W, obj: Obj, hi: i32) -> Footprint {
        let template = Object::getTemplate(w, obj);
        const halfY: Real = PATHFIND_CELL_SIZE_F / 10.0;
        Footprint { isFence: true, isBox: true, halfX: template.m_fenceWidth / 2.0, halfY, left: template.m_fenceXOffset, hi, ..Footprint::of(w, obj) }
    }
    /// Can a building or a fence be so? For one that comes from somebody else
    pub fn isOne(&self) -> bool {
        const LARGEST: Real = 10000.0;
        let isSize = |it: &Real| it.abs() <= LARGEST;
        [self.pos.x, self.pos.y, self.angle].iter().all(|it| it.is_finite()) && [self.halfX, self.halfY, self.left].iter().all(isSize)
    }
    /// The cells around it that it may write into, and some more
    pub fn reach(&self) -> IRegion2D {
        let far = if self.isBox { self.halfX + (self.left - self.halfX).abs() + self.halfY } else { self.halfX } + 5.0 * PATHFIND_CELL_SIZE_F;
        let of = |x: Real| REAL_TO_INT_FLOOR(x / PATHFIND_CELL_SIZE_F);
        IRegion2D { lo: ICoord2D { x: of(self.pos.x - far), y: of(self.pos.y - far) }, hi: ICoord2D { x: of(self.pos.x + far), y: of(self.pos.y + far) } }
    }

    /// The object comes to this cell or leaves it. The answer is whether that has changed it.
    fn putObstacle(&self, plane: &mut impl Plane, insert: bool, bounds: &mut IRegion2D, x: i32, y: i32) -> bool {
        let extent = plane.extent();
        if x < 0 || y < 0 || x >= extent.hi.x || y >= extent.hi.y {
            return false;
        }
        let hasChanged = if insert { plane.setObstacle(x, y, self) } else { plane.removeObstacle(x, y, self.id) };
        *bounds = IRegion2D { lo: ICoord2D { x: bounds.lo.x.min(x), y: bounds.lo.y.min(y) }, hi: ICoord2D { x: bounds.hi.x.max(x), y: bounds.hi.y.max(y) } };
        hasChanged
    }
    /// All cells of a rectangle that has been turned. Returns whether any of them has changed.
    fn putBox(&self, plane: &mut impl Plane, insert: bool, bounds: &mut IRegion2D) -> bool {
        let (c, s) = (Cos(self.angle), Sin(self.angle));
        // in theory, should be PATHFIND_CELL_SIZE_F exactly, but needs to be smaller to avoid aliasing problems
        const STEP_SIZE: Real = PATHFIND_CELL_SIZE_F * 0.5;
        let (ydx, ydy) = (s * STEP_SIZE, -c * STEP_SIZE);
        let (xdx, xdy) = (c * STEP_SIZE, s * STEP_SIZE);
        let numStepsX = REAL_TO_INT_CEIL(2.0 * self.halfX / STEP_SIZE);
        let numStepsY = REAL_TO_INT_CEIL(2.0 * self.halfY / STEP_SIZE);
        let mut tl_x = self.pos.x - self.left * c - self.halfY * s;
        let mut tl_y = self.pos.y + self.halfY * c - self.left * s;
        let mut didAnything = false;
        for _ in 0..numStepsY {
            let (mut x, mut y) = (tl_x, tl_y);
            for _ in 0..numStepsX {
                let cell = cellNear(x, y);
                didAnything |= self.putObstacle(plane, insert, bounds, cell.x, cell.y);
                x += xdx;
                y += xdy
            }
            tl_x += ydx;
            tl_y += ydy
        }
        didAnything
    }
    /// Classify the cells under the given fence. Returns whether any of them has changed.
    fn putFence(&self, plane: &mut impl Plane, insert: bool) -> bool {
        // Electronic Arts sets no hi. `hi` is the reference's value for what lay on the stack.
        let mut bounds = IRegion2D { lo: cellNear(self.pos.x, self.pos.y), hi: ICoord2D { x: self.hi, y: self.hi } };
        let didAnything = self.putBox(plane, insert, &mut bounds);
        if didAnything || RTS::GENERALS() {
            plane.hasWritten(&bounds)
        }
        didAnything
    }
    /// It comes, or it goes. Returns whether any of its own cells has changed.
    pub fn put(&self, plane: &mut impl Plane, insert: bool) -> bool {
        if self.isFence {
            return self.putFence(plane, insert);
        }
        let (pos, extent) = (&self.pos, plane.extent());
        let at = cellNear(pos.x, pos.y);
        let mut bounds = IRegion2D { lo: at, hi: at };
        let mut didAnything = false;
        if self.isBox {
            didAnything = self.putBox(plane, insert, &mut bounds)
        } else {
            // fill in all cells that overlap as obstacle cells. Of a sphere that is not quite right, but close enough
            let radius = self.halfX;
            let topLeftX = REAL_TO_INT_FLOOR(0.5 + (pos.x - radius) / PATHFIND_CELL_SIZE_F) - 1;
            let topLeftY = REAL_TO_INT_FLOOR(0.5 + (pos.y - radius) / PATHFIND_CELL_SIZE_F) - 1;
            let (centerX, centerY) = (pos.x / PATHFIND_CELL_SIZE_F, pos.y / PATHFIND_CELL_SIZE_F);
            let size = radius / PATHFIND_CELL_SIZE_F + 0.4;
            let r2 = size * size;
            let bottomRightX = toInt(topLeftX as Real + 2.0 * size + 2.0);
            let bottomRightY = toInt(topLeftY as Real + 2.0 * size + 2.0);
            for j in topLeftY..bottomRightY {
                for i in topLeftX..bottomRightX {
                    let (deltaX, deltaY) = (i as Real + 0.5 - centerX, j as Real + 0.5 - centerY);
                    if deltaX * deltaX + deltaY * deltaY <= r2 {
                        didAnything |= self.putObstacle(plane, insert, &mut bounds, i, j)
                    }
                }
            }
        }
        plane.hasWritten(&bounds);

        if RTS::GENERALS() {
            let whole = boundsOf(self.isBox, (self.halfX, self.halfY), pos, self.angle);
            bounds.lo.x = REAL_TO_INT_FLOOR(whole.lo.x / PATHFIND_CELL_SIZE_F) - 1;
            bounds.lo.y = REAL_TO_INT_FLOOR(whole.lo.y / PATHFIND_CELL_SIZE_F) - 1;
            bounds.hi.x = REAL_TO_INT_CEIL(whole.hi.x / PATHFIND_CELL_SIZE_F) + 1;
            bounds.hi.y = REAL_TO_INT_CEIL(whole.hi.y / PATHFIND_CELL_SIZE_F) + 1
        } else {
            bounds = IRegion2D { lo: ICoord2D { x: bounds.lo.x - 2, y: bounds.lo.y - 2 }, hi: ICoord2D { x: bounds.hi.x + 2, y: bounds.hi.y + 2 } }
        }
        bounds.intersectWith(&extent);
        let all = move || (bounds.lo.y..=bounds.hi.y).flat_map(move |j| (bounds.lo.x..=bounds.hi.x).map(move |i| (i, j)));
        if !insert {
            for (i, j) in all() {
                if plane.kindAt(i, j) == CELL_IMPASSABLE {
                    plane.setKind(i, j, CELL_CLEAR)
                }
            }
        }
        // Check for pinched cells, and close them off.
        for (i, j) in all() {
            plane.setPinched(i, j, false);
            if plane.kindAt(i, j) == CELL_CLEAR {
                let (mut totalCount, mut orthogonalCount) = (0, 0);
                around(&extent, i, j, |k, l| {
                    if (k, l) != (i, j) && plane.kindAt(k, l) == CELL_CLEAR {
                        totalCount += 1;
                        orthogonalCount += (k == i || l == j) as i32
                    }
                });
                // If the total open cells are < 2 or total cells < 4, we are pinched.
                if orthogonalCount < 2 || totalCount < 4 {
                    plane.setPinched(i, j, true)
                }
            }
        }
        for (i, j) in all() {
            if plane.isPinched(i, j) && plane.kindAt(i, j) == CELL_CLEAR {
                plane.setKind(i, j, CELL_IMPASSABLE);
                plane.setPinched(i, j, false)
            }
        }
        // Expand building bounds 1 cell.
        for (i, j) in all() {
            if plane.kindAt(i, j) == CELL_CLEAR {
                let isObstacle = |k: i32, l: i32| extent.contains(&ICoord2D { x: k, y: l }) && plane.kindAt(k, l) == CELL_OBSTACLE;
                if isObstacle(i - 1, j) || isObstacle(i, j - 1) || isObstacle(i, j + 1) || isObstacle(i + 1, j) {
                    plane.setPinched(i, j, true)
                }
            }
        }
        didAnything
    }
}

fn cellNear(x: Real, y: Real) -> ICoord2D {
    ICoord2D { x: REAL_TO_INT_FLOOR((x + 0.5) / PATHFIND_CELL_SIZE_F), y: REAL_TO_INT_FLOOR((y + 0.5) / PATHFIND_CELL_SIZE_F) }
}
/// This cell and the eight around it, as far as they are on the map
pub fn around(extent: &IRegion2D, i: i32, j: i32, mut each: impl FnMut(i32, i32)) {
    for k in (i - 1).max(extent.lo.x)..=(i + 1).min(extent.hi.x) {
        for l in (j - 1).max(extent.lo.y)..=(j + 1).min(extent.hi.y) {
            each(k, l)
        }
    }
}
