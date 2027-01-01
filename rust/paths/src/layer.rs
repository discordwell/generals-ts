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

//! Translated to Rust and changed: of AIPathfind.cpp the class PathfindLayer: the cells on a bridge, or on top of the walls.

use crate::cells::*;
use crate::*;
use fields::fields;
use math::basetype::{Coord3D, ICoord2D, IRegion2D, REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, RTS, Region2D};
use math::trig::{Cos, Sin};

/// What the path finder asks of a bridge: class Bridge of TerrainLogic.
pub trait BridgeShape {
    fn getBounds(&self) -> Region2D;
    /// The middle of its two ends
    fn getEnds(&self) -> (Coord3D, Coord3D);
    fn getObjectID(&self) -> ObjectID;
    fn isPointOnBridge(&self, pos: &Coord3D) -> bool;
    fn getBridgeHeight(&self, pos: &Coord3D) -> Real;
    /// Is pathfind cell on the sides, at the end, or a place to step onto it?
    fn isCellOnSide(&self, cell: &Region2D) -> bool;
    fn isCellOnEnd(&self, cell: &Region2D) -> bool;
    fn isCellEntryPoint(&self, cell: &Region2D) -> bool;
}

/// A piece of a wall on whose top one can walk
pub struct WallPiece {
    pub pos: Coord3D,
    pub angle: Real,
    pub geometry: GeometryInfo,
}
impl WallPiece {
    pub fn of(w: &W, piece: Obj) -> WallPiece {
        WallPiece { pos: *w[piece].getPosition(), angle: w[piece].getOrientation(), geometry: w[piece].m_geometryInfo.clone() }
    }
    fn isPointOn(&self, pt: &Coord3D) -> bool {
        let major = self.geometry.m_majorRadius;
        let minor = if self.geometry.m_type == GeometryType::GEOMETRY_SPHERE { major } else { self.geometry.m_minorRadius };
        let (c, s) = (Cos(-self.angle), Sin(-self.angle));
        // convert to a delta relative to rect ctr
        let (ptx, pty) = (pt.x - self.pos.x, pt.y - self.pos.y);
        // inverse-rotate it to the right coord system
        let ptx_new = (ptx * c - pty * s).abs();
        let pty_new = (ptx * s + pty * c).abs();
        ptx_new <= major && pty_new <= minor
    }
    /// GeometryInfo::get2DBounds
    fn getBounds(&self) -> Region2D {
        get2DBounds(&self.geometry, &self.pos, self.angle)
    }
}
pub fn isPointOnWall(pieces: &[WallPiece], pt: &Coord3D) -> bool {
    pieces.iter().any(|piece| piece.isPointOn(pt))
}

/// The cells beside a bridge
fn OFF_BRIDGE() -> u8 {
    if RTS::GENERALS() { CELL_CLIFF } else { CELL_BRIDGE_IMPASSABLE }
}
/// A cell that a bridge closes for whoever is below it
fn BELOW_BRIDGE() -> u8 {
    if RTS::GENERALS() { CELL_IMPASSABLE } else { CELL_BRIDGE_IMPASSABLE }
}

const NO_CELL: ICoord2D = ICoord2D { x: -1, y: -1 };
fields! {
    #[derive(Clone)]
    pub struct PathfindLayer, state {
        /// Its first cell among all; the others lie behind it, column by column.
        m_first: u32, state;
        m_width: i32, state;
        m_height: i32, state;
        /// Index of the lower left
        m_xOrigin: i32, state;
        m_yOrigin: i32, state;
        /// pathfind cell indexes for center cell on the from side, and on the to side.
        m_startCell: ICoord2D = NO_CELL, state;
        m_endCell: ICoord2D = NO_CELL, state;
        m_layer: PathfindLayerEnum, state;
        /// Whole bridge is in same zone.
        m_zone: u32, state;
        /// m_bridge: there is one. The ground has it.
        m_isBridge: bool, state;
        m_destroyed: bool, state;
    }
}
impl PathfindLayer {
    /// Its cells, column by column
    pub fn cells(&self) -> impl Iterator<Item = Cell> + use<> {
        (self.m_first..self.m_first + (self.m_width * self.m_height) as u32).map(Cell)
    }
    /// The same with their places on the map
    fn cellsWithPlaces(&self) -> impl Iterator<Item = (Cell, i32, i32)> + use<> {
        let (height, x, y) = (self.m_height, self.m_xOrigin, self.m_yOrigin);
        self.cells().enumerate().map(move |(at, cell)| (cell, x + at as i32 / height, y + at as i32 % height))
    }
    /// Sets the bridge & layer number for a layer.
    pub fn init(&mut self, layer: PathfindLayerEnum, isBridge: bool) {
        (self.m_isBridge, self.m_layer, self.m_destroyed) = (isBridge, layer, false)
    }
    pub fn isUnused(&self) -> bool {
        // Special case - wall layer is built from not a bridge.  jba.
        !self.m_isBridge && !(self.m_layer == PathfindLayerEnum::LAYER_WALL && self.m_width > 0)
    }
    /// Return the cell at the index location.
    #[inline]
    pub fn getCell(&self, cells: &Cells, x: i32, y: i32) -> Option<Cell> {
        let (x, y) = (x - self.m_xOrigin, y - self.m_yOrigin);
        if x < 0 || x >= self.m_width || y < 0 || y >= self.m_height {
            return None;
        }
        let cell = Cell(self.m_first + (x * self.m_height + y) as u32);
        (cells.getType(cell) != CELL_IMPASSABLE).then_some(cell) // Impassable cells are ignored.
    }

    /// Allocates the pathfind cells for the wall bridge layer.
    pub fn allocateCellsForWallLayer(&mut self, cells: &mut Cells, extent: &IRegion2D, pieces: &[WallPiece]) {
        let mut bounds = pieces.first().map_or(Region2D::default(), |piece| piece.getBounds()); // stays 0 when no piece is left
        pieces.iter().for_each(|piece| bounds.uniteWith_Region2D(&piece.getBounds()));
        self.allocateCells(cells, extent, &bounds)
    }
    /// Allocates the pathfind cells for the bridge layer.
    pub fn allocateCells(&mut self, cells: &mut Cells, extent: &IRegion2D, bounds: &Region2D) {
        const SIZE: Real = PATHFIND_CELL_SIZE_F;
        // Pad with 1 extra; the C++ also takes PATHFIND_CELL_SIZE / 100, which is 0 for ints.
        let x = extent.lo.x.max(REAL_TO_INT_FLOOR(bounds.lo.x / SIZE) - 1);
        let y = extent.lo.y.max(REAL_TO_INT_FLOOR(bounds.lo.y / SIZE) - 1);
        let maxX = extent.hi.x.min(REAL_TO_INT_CEIL(bounds.hi.x / SIZE) + 1);
        let maxY = extent.hi.y.min(REAL_TO_INT_CEIL(bounds.hi.y / SIZE) + 1);
        (self.m_xOrigin, self.m_yOrigin, self.m_width, self.m_height) = (x, y, 0, 0);
        if maxX > x && maxY > y {
            (self.m_width, self.m_height) = (maxX - x, maxY - y);
            self.m_first = cells.add((self.m_width * self.m_height) as usize, self.m_layer.0 as u8)
        }
    }

    /// Classifies the pathfind cells for the bridge layer.
    pub fn classifyCells(&mut self, w: &W, cells: &mut Cells, bridge: &dyn BridgeShape) {
        for (cell, i, j) in self.cellsWithPlaces() {
            self.classifyLayerMapCell(w, cells, i, j, cell, bridge)
        }
        if self.m_width > 0 {
            let (from, to) = bridge.getEnds();
            let mut dir = to - from;
            dir.normalize();
            const STEP: Real = PATHFIND_CELL_SIZE_F * 0.7;
            let (dx, dy) = (dir.x * STEP, dir.y * STEP);
            let cellOf = |x: Real, y: Real| ICoord2D { x: REAL_TO_INT_FLOOR(x / PATHFIND_CELL_SIZE_F), y: REAL_TO_INT_FLOOR(y / PATHFIND_CELL_SIZE_F) };
            self.m_startCell = cellOf(from.x - dx, from.y - dy);
            self.m_endCell = cellOf(to.x + dx, to.y + dy)
        } else {
            (self.m_startCell, self.m_endCell) = (NO_CELL, NO_CELL)
        }
        if self.m_destroyed {
            for (cell, i, j) in self.cellsWithPlaces() {
                if cells.getConnectLayer(cell) == LAYER_GROUND {
                    cells.setConnectLayer(cells.ground(i, j), LAYER_INVALID) // disconnect it.
                }
                cells.setType(cell, BELOW_BRIDGE())
            }
        }
    }
    /// Classify the given map cell as clear, or not, etc.
    fn classifyLayerMapCell(&self, w: &W, cells: &mut Cells, i: i32, j: i32, cell: Cell, bridge: &dyn BridgeShape) {
        let (bounds, corners) = corners(i, j);
        let bridgeCount = corners.iter().filter(|pt| bridge.isPointOnBridge(pt)).count();
        cells.reset(cell);
        let mut isEntry = false;
        let kind = if bridgeCount == 4 {
            CELL_CLEAR
        } else if bridge.isCellOnSide(&bounds) {
            OFF_BRIDGE()
        } else {
            // check against the end lines.
            isEntry = bridge.isCellEntryPoint(&bounds);
            if isEntry || bridge.isCellOnEnd(&bounds) {
                CELL_CLEAR
            } else if bridgeCount != 0 {
                OFF_BRIDGE() // it's off the bridge.
            } else {
                CELL_IMPASSABLE
            }
        };
        cells.setType(cell, kind);
        let groundCell = cells.ground(i, j);
        if isEntry {
            cells.setConnectLayer(cell, LAYER_GROUND);
            cells.setConnectLayer(groundCell, cells.getLayer(cell))
        }
        if kind != CELL_IMPASSABLE && !isEntry {
            // Check for bridge clearance.  If the ground isn't 1 pathfind cells below, mark impassable.
            let half = PATHFIND_CELL_SIZE_F / 2.0;
            let center = Coord3D { x: bounds.lo.x + half, y: bounds.lo.y + half, z: 0.0 };
            let groundHeight = TerrainLogic_getLayerHeight(w, center.x, center.y, PathfindLayerEnum::LAYER_GROUND);
            if groundHeight + LAYER_Z_CLOSE_ENOUGH_F > bridge.getBridgeHeight(&center) && cells.getType(groundCell) != CELL_OBSTACLE {
                cells.setType(groundCell, BELOW_BRIDGE())
            }
        }
    }

    /// Classifies the pathfind cells for the wall bridge layer.
    pub fn classifyWallCells(&mut self, cells: &mut Cells, pieces: &[WallPiece]) {
        for (cell, i, j) in self.cellsWithPlaces() {
            let bridgeCount = corners(i, j).1.iter().filter(|pt| isPointOnWall(pieces, pt)).count();
            cells.reset(cell);
            let kind = match bridgeCount {
                4 => CELL_CLEAR,
                0 => CELL_IMPASSABLE,
                _ => OFF_BRIDGE(), // it's off the bridge.
            };
            cells.setType(cell, kind)
        }
        // Tighten up 1 cell.
        let at = |i: i32, j: i32| Cell(self.m_first + (i * self.m_height + j) as u32);
        for i in 1..self.m_width - 1 {
            for j in 1..self.m_height - 1 {
                let isAtEdge = (i - 1..i + 2).any(|k| (j - 1..j + 2).any(|l| cells.getType(at(k, l)) != CELL_CLEAR));
                cells.setPinched(at(i, j), isAtEdge)
            }
        }
        for cell in self.cells() {
            if cells.getPinched(cell) && cells.getType(cell) == CELL_CLEAR {
                cells.setType(cell, CELL_CLIFF)
            }
            cells.setPinched(cell, false)
        }
    }

    /// Checks to see if a broken bridge connects 2 zones.
    pub fn connectsZones(&self, cells: &Cells, zm: &PathfindZoneManager, surfaces: u32, zone1: u32, zone2: u32) -> bool {
        let (mut found1, mut found2) = (false, false);
        for (cell, i, j) in self.cellsWithPlaces() {
            if self.m_destroyed && cells.getConnectLayer(cell) == LAYER_GROUND {
                let zone = zm.getEffectiveTerrainZone(zm.getEffectiveZone(surfaces, true, cells.getZone(cells.ground(i, j))));
                found1 |= zone == zone1;
                found2 |= zone == zone2
            }
        }
        found1 && found2
    }
}

/// Where a cell lies, and its four corners
fn corners(i: i32, j: i32) -> (Region2D, [Coord3D; 4]) {
    let (x, y) = (i as Real * PATHFIND_CELL_SIZE_F, j as Real * PATHFIND_CELL_SIZE_F);
    let (right, bottom) = (x + PATHFIND_CELL_SIZE_F, y + PATHFIND_CELL_SIZE_F);
    let at = |x, y| Coord3D { x, y, z: 0.0 };
    let bounds = Region2D { lo: math::basetype::Coord2D { x, y }, hi: math::basetype::Coord2D { x: right, y: bottom } };
    (bounds, [at(x, y), at(x, bottom), at(right, bottom), at(right, y)])
}
