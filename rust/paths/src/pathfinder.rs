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

//! Translated to Rust and changed: of AIPathfind.cpp the class Pathfinder as far as it knows the ground: which cells there are, who may be where, and what a building does to them.

use crate::cells::*;
use crate::footprint::{Footprint, Plane, around};
use crate::known::{Knowledge, Seen};
use crate::layer::*;
use crate::lines::ClipLine2D;
use crate::zones::*;
use crate::*;
use fields::fields;
use math::basetype::{Coord3D, ICoord2D, IRegion2D, REAL_TO_INT, REAL_TO_INT_FLOOR, RTS};
use std::collections::VecDeque;
use threads::Threads;
use world::One;

pub const LAYERS: usize = PathfindLayerEnum::LAYER_LAST.0 as usize + 1;

fields! {
    #[derive(Clone)]
    pub struct Pathfinder, state {
        m_cells: Cells, state;
        /// Logical grid extent limits
        m_logicalExtent: IRegion2D, state;
        /// True if all cells of map have been classified.
        m_isMapReady: bool, state;
        /// Handles the pathfind zones for quick estimates.
        m_zoneManager: PathfindZoneManager, state;
        /// By their numbers. In Optimized a map with many bridges has more of them: see addBridge.
        m_layers: Vec<PathfindLayer> = vec![PathfindLayer::default(); LAYERS], state;
        /// What players take to be otherwise than it is
        m_known: Knowledge, state;
        m_wallPieces: Vec<ObjectID>, state;
        m_wallHeight: Real, state;
        /// Who waits for a way, the longest first. In the fast order several who have asked in the same batch stand there by lot.
        m_queuedPathfindRequests: VecDeque<ObjectID>, state;
        /// In the fast order: so many get their ways in a frame, until nobody waits any more.
        m_pathsPerFrame: u32, state;
        /// How many cells the searches of large battles have looked at in this frame
        m_largeCells: u32, state;
        /// Number of pathfind cells examined. in this frame
        m_cumulativeCellsAllocated: u32, state;
        /// In the exact order: the obstacle that was not in the way of who has asked last. The original does not take it back when his way was a straight line, and then it is in nobody's way until somebody else asks for one.
        m_ignoreObstacleID: ObjectID, state;
        /// In the exact order, while GameLogic::processDestroyList takes away the first one of its list. Never between two steps.
        m_classifyFenceZeroInit: bool, derived;
        /// In the exact order, while somebody walks along his way in `moveAllies`. Never between two steps.
        m_blocks: Option<crate::blocks::Blocks>, derived;
    }
}
impl One for Pathfinder {
    const NUMBER: usize = ones::PATHFINDER;
}

impl Pathfinder {
    // ---- which cell

    /// The cell at a place on the map: on the bridge, or on the ground where the bridge has none. None beside the map.
    #[inline]
    pub fn getCell(&self, layer: PathfindLayerEnum, x: i32, y: i32) -> Option<Cell> {
        if !self.m_cells.m_extent.contains(&ICoord2D { x, y }) {
            return None;
        }
        if layer.0 > PathfindLayerEnum::LAYER_GROUND.0
            && let Some(cell) = self.m_layers.get(layer.0 as usize).and_then(|layer| layer.getCell(&self.m_cells, x, y))
        {
            return Some(cell);
        }
        Some(self.m_cells.ground(x, y))
    }
    /// The indices of the cell that contains this place, inside the map, and whether the place lies beside it.
    pub fn worldToCell(&self, pos: &Coord3D) -> (ICoord2D, bool) {
        let IRegion2D { lo, hi } = self.m_cells.m_extent;
        let (x, y) = (REAL_TO_INT_FLOOR(pos.x / PATHFIND_CELL_SIZE_F), REAL_TO_INT_FLOOR(pos.y / PATHFIND_CELL_SIZE_F));
        let cell = ICoord2D { x: x.max(lo.x).min(hi.x), y: y.max(lo.y).min(hi.y) };
        (cell, cell.x != x || cell.y != y)
    }
    /// None beside the map
    pub fn getCellAt(&self, layer: PathfindLayerEnum, pos: &Coord3D) -> Option<Cell> {
        let (cell, isBeside) = self.worldToCell(pos);
        if isBeside { None } else { self.getCell(layer, cell.x, cell.y) }
    }
    /// The nearest one on the map. None if there is no map.
    pub fn getClippedCell(&self, layer: PathfindLayerEnum, pos: &Coord3D) -> Option<Cell> {
        let cell = self.worldToCell(pos).0;
        self.getCell(layer, cell.x, cell.y)
    }
    pub fn clip(&self, from: &mut Coord3D, to: &mut Coord3D) {
        let cellOf = |pos: &Coord3D| ICoord2D { x: REAL_TO_INT_FLOOR(pos.x / PATHFIND_CELL_SIZE_F), y: REAL_TO_INT_FLOOR(pos.y / PATHFIND_CELL_SIZE_F) };
        let (fromCell, toCell) = (cellOf(from), cellOf(to));
        let Some((clippedFrom, clippedTo)) = ClipLine2D(fromCell, toCell, &self.m_cells.m_extent) else { return };
        for (pos, cell, clipped) in [(from, fromCell, clippedFrom), (to, toCell, clippedTo)] {
            if cell != clipped {
                pos.x = clipped.x as Real * PATHFIND_CELL_SIZE_F + 0.05;
                pos.y = clipped.y as Real * PATHFIND_CELL_SIZE_F + 0.05
            }
        }
    }

    // ---- who may be there

    /// Return true if we can move onto this position. `ignore`: an obstacle that does not count.
    pub fn validMovementPosition(&self, isCrusher: bool, acceptableSurfaces: u32, toCell: Option<Cell>, ignore: ObjectID) -> bool {
        Seen::truth(&self.m_cells).validMovementPosition(isCrusher, acceptableSurfaces, toCell, ignore)
    }
    pub fn validMovementPositionAt(&self, isCrusher: bool, layer: PathfindLayerEnum, acceptableSurfaces: u32, pos: &Coord3D, ignore: ObjectID) -> bool {
        self.validMovementPosition(isCrusher, acceptableSurfaces, self.cellForMovement(layer, pos), ignore)
    }
    pub fn cellForMovement(&self, layer: PathfindLayerEnum, pos: &Coord3D) -> Option<Cell> {
        self.getCell(layer, REAL_TO_INT(pos.x / PATHFIND_CELL_SIZE_F), REAL_TO_INT(pos.y / PATHFIND_CELL_SIZE_F))
    }
    /// Not clipped
    pub fn getCellOf(&self, layer: PathfindLayerEnum, pos: &Coord3D) -> Option<Cell> {
        self.getCell(layer, REAL_TO_INT_FLOOR(pos.x / PATHFIND_CELL_SIZE_F), REAL_TO_INT_FLOOR(pos.y / PATHFIND_CELL_SIZE_F))
    }
    /// Return true if we can move onto this position
    pub fn validMovementTerrain(&self, layer: PathfindLayerEnum, legalSurfaces: u32, pos: &Coord3D) -> bool {
        // The C++ also lets everybody be on another layer, but by a fault it compares the layer with a type of cell, and nobody ever is.
        let Some(toCell) = self.getCellOf(layer, pos) else { return false };
        match self.m_cells.getType(toCell) {
            CELL_OBSTACLE | CELL_IMPASSABLE => true,
            kind => validLocomotorSurfacesForCellType(kind) & legalSurfaces != 0,
        }
    }
    /// Checks if a point is on the wall.
    pub fn isPointOnWall(&self, pos: &Coord3D) -> bool {
        if self.m_wallPieces.is_empty() || self.m_layers[LAYER_WALL as usize].isUnused() {
            return false;
        }
        // make sure the layer matches, since getCell can return ground layer cells if the pos is 'off' the bridge/wall
        let cell = self.getCellAt(PathfindLayerEnum::LAYER_WALL, pos);
        cell.is_some_and(|cell| self.m_cells.getLayer(cell) == LAYER_WALL && self.m_cells.getType(cell) == CELL_CLEAR)
    }
    /// Does any path exist from 'from' to 'to' given the locomotor set
    /// This is the quick check, only looks at whether the terrain is possible or
    /// impossible to path over.  Doesn't take other units into account.
    /// False means it is impossible to path.
    /// True means it is possible given the terrain, but there may be units in the way.
    pub fn quickDoesPathExist(&self, w: &W, surfaces: u32, from: &Coord3D, to: &Coord3D, ignore: ObjectID) -> bool {
        // See if terrain or building is blocking the destination.
        let destinationLayer = TerrainLogic_getLayerForDestination(w, to);
        if !self.validMovementPositionAt(false, destinationLayer, surfaces, to, ignore) {
            return false;
        }
        let fromLayer = TerrainLogic_getLayerForDestination(w, from);
        let (Some(parentCell), Some(goalCell)) = (self.getClippedCell(fromLayer, from), self.getClippedCell(destinationLayer, to)) else { return false };
        let (cells, zm) = (&self.m_cells, &self.m_zoneManager);
        if cells.getType(goalCell) == CELL_CLIFF {
            return false; // No goals on cliffs.
        }
        let zone1 = zm.getEffectiveZone(surfaces, false, cells.getZone(parentCell));
        let isInObstacle = cells.getType(parentCell) == CELL_OBSTACLE;
        if isInObstacle && !RTS::GENERALS() && zone1 == UNINITIALIZED_ZONE {
            // We are in a building that just got placed, and zones haven't been updated yet. [8/8/2003]
            // It is better to return a false positive than a false negative. jba.
            return true;
        }
        // If the terrain is connected using this locomotor set, we can path somehow.
        if isInObstacle || cells.getType(goalCell) == CELL_OBSTACLE {
            return self.terrainZone(surfaces, parentCell) == self.terrainZone(surfaces, goalCell);
        }
        zone1 == zm.getEffectiveZone(surfaces, false, cells.getZone(goalCell))
    }
    fn terrainZone(&self, surfaces: u32, cell: Cell) -> u32 {
        let zm = &self.m_zoneManager;
        zm.getEffectiveTerrainZone(zm.getEffectiveZone(surfaces, false, zm.getEffectiveTerrainZone(self.m_cells.getZone(cell))))
    }
    /// The same for the user interface, which does not take structures into account.
    pub fn quickDoesPathExistForUI(&self, w: &W, surfaces: u32, from: &Coord3D, to: &Coord3D) -> bool {
        let (destinationLayer, fromLayer) = (TerrainLogic_getLayerForDestination(w, to), TerrainLogic_getLayerForDestination(w, from));
        let (Some(parentCell), Some(goalCell)) = (self.getClippedCell(fromLayer, from), self.getClippedCell(destinationLayer, to)) else { return false };
        if self.m_cells.getType(goalCell) == CELL_CLIFF {
            return false; // No goals on cliffs.
        }
        let isNew = |cell| self.m_zoneManager.getEffectiveZone(surfaces, false, self.m_cells.getZone(cell)) == UNINITIALIZED_ZONE;
        // We are in a building that just got placed, and zones haven't been updated yet. [8/8/2003]
        // It is better to return a false positive than a false negative. jba.
        if isNew(parentCell) || isNew(goalCell) {
            return true;
        }
        /* Do the effective terrain zone.  This feedback is for the ui, so we won't take structures into account,
        beacuse if they are visible it will be obvious, and if they are stealthed they should be invisible to the
        pathing as well. jba. */
        let zone1 = self.terrainZone(surfaces, parentCell);
        zone1 == UNINITIALIZED_ZONE || zone1 == self.terrainZone(surfaces, goalCell)
    }
    /// Does any broken bridge join from and to? The bridge that has to be repaired so that there is a land path from to to..
    pub fn findBrokenBridge(&self, w: &W, surfaces: u32, from: &Coord3D, to: &Coord3D) -> Option<ObjectID> {
        let (destinationLayer, fromLayer) = (TerrainLogic_getLayerForDestination(w, to), TerrainLogic_getLayerForDestination(w, from));
        let (cells, zm) = (&self.m_cells, &self.m_zoneManager);
        let zoneOf = |cell| {
            let zone = zm.getEffectiveTerrainZone(zm.getEffectiveZone(surfaces, false, cells.getZone(cell)));
            zm.getEffectiveZone(surfaces, false, zone)
        };
        let (zone1, zone2) = (zoneOf(self.getClippedCell(fromLayer, from)?), zoneOf(self.getClippedCell(destinationLayer, to)?));
        // If the terrain is connected using this locomotor set, we can path somehow.
        if zone1 == zone2 {
            return None;
        }
        let broken = self.m_layers.iter().find(|layer| layer.m_destroyed && layer.connectsZones(cells, zm, surfaces, zone1, zone2))?;
        withBridge(w, broken.m_layer, |bridge| bridge.bridgeObjectID)
    }

    // ---- the map

    /// Set up for a new map.
    pub fn newMap(&mut self, w: &W) {
        self.m_wallHeight = rules(w).TheAIData.m_wallHeight; // may be updated by map.ini.
        let terrainExtent = TerrainLogic_getMaximumPathfindExtent(w);
        let extent = cellsOf(&terrainExtent);
        if self.m_cells.is_empty() || self.m_cells.m_extent.hi != extent.hi {
            // The original's limits belong to its rules.
            self.m_cells = Cells::new(!w.isOptimized(), extent);
            self.m_zoneManager.allocateBlocks(&extent);
            self.m_layers.iter_mut().for_each(|layer| layer.m_width = 0)
        }
        for layer in self.m_layers.iter_mut().filter(|layer| layer.m_isBridge && layer.m_width == 0) {
            if let Some(bounds) = withBridge(w, layer.m_layer, |bridge| bridge.getBounds()) {
                layer.allocateCells(&mut self.m_cells, &extent, &bounds)
            }
        }
        if !self.m_wallPieces.is_empty() && self.m_layers[LAYER_WALL as usize].isUnused() {
            let pieces = self.wallPieces(w);
            let wall = &mut self.m_layers[LAYER_WALL as usize];
            wall.init(PathfindLayerEnum::LAYER_WALL, false);
            wall.allocateCellsForWallLayer(&mut self.m_cells, &extent, &pieces)
        }
        self.classifyMap(w);
        self.readLogicalExtent(w);
        self.m_known.begin(w.repairs() >= 9)
    }
    /// Out of processPathfindQueue: get the current logical extent.
    pub fn readLogicalExtent(&mut self, w: &W) {
        self.m_logicalExtent = cellsOf(&TerrainLogic_getExtent(w))
    }
    fn wallPieces(&self, w: &W) -> Vec<WallPiece> {
        self.m_wallPieces.iter().filter_map(|id| w.findObjectByID(*id)).map(|piece| WallPiece::of(w, piece)).collect()
    }
    /// Adds a bridge & returns the layer. The original has layers for 13 bridges, and for one more in place of the wall; nobody finds a way over the others. In Optimized each bridge has a layer, and those after the 13th have numbers behind the wall's.
    pub fn addBridge(&mut self, isOptimized: bool) -> PathfindLayerEnum {
        let isFree = |layer: &u8| self.m_layers.get(*layer as usize).is_none_or(PathfindLayer::isUnused);
        let free =
            if isOptimized { (LAYER_GROUND + 1..=u8::MAX).find(|it| *it != LAYER_WALL && isFree(it)) } else { (LAYER_GROUND + 1..=LAYER_WALL).find(isFree) };
        let Some(layer) = free.map(|layer| PathfindLayerEnum(layer as i32)) else { return PathfindLayerEnum::LAYER_GROUND };
        if layer.0 as usize == self.m_layers.len() {
            self.m_layers.push(PathfindLayer::default())
        }
        self.m_layers[layer.0 as usize].init(layer, true);
        layer
    }
    pub fn changeBridgeState(&mut self, w: &W, layer: PathfindLayerEnum, repaired: bool) {
        let bridge = &mut self.m_layers[layer.0 as usize];
        if bridge.isUnused() || bridge.m_destroyed == !repaired {
            return;
        }
        bridge.m_destroyed = !repaired;
        withBridge(w, layer, |shape| bridge.classifyCells(w, &mut self.m_cells, shape));
        self.m_zoneManager.markZonesDirty(w)
    }

    /// Force pathfind map recomputation.
    pub fn forceMapRecalculation(&mut self, w: &W) {
        if self.m_isMapReady {
            self.classifyMap(w);
            self.m_known.begin(w.repairs() >= 9)
        }
    }
    /// Classify all cells in grid as obstacles, etc.
    pub fn classifyMap(&mut self, w: &W) {
        let IRegion2D { lo, hi } = self.m_cells.m_extent;
        let cells = &mut self.m_cells;
        // for now, sample cell corners and classify cell accordingly
        for i in lo.x..=hi.x {
            for j in lo.y..=hi.y {
                classifyMapCell(w, cells, i, j)
            }
        }
        // Expand all cliff cells one step (mark pinched), convert pinched to cliff, and add a border of pinched cells to cliffs.
        for isFirst in [true, false] {
            for i in lo.x..=hi.x {
                for j in lo.y..=hi.y {
                    // Rubble and what no unit can go on have the bit of a cliff too.
                    if cells.getType(cells.ground(i, j)) & CELL_CLIFF != 0 {
                        around(&cells.m_extent.clone(), i, j, |k, l| {
                            let cell = cells.ground(k, l);
                            if cells.getType(cell) == CELL_CLEAR {
                                cells.setPinched(cell, true)
                            }
                        })
                    }
                }
            }
            for at in 0..if isFirst { cells.zonesOfGround().len() as u32 } else { 0 } {
                if cells.getPinched(Cell(at)) && cells.getType(Cell(at)) == CELL_CLEAR {
                    cells.setType(Cell(at), CELL_CLIFF)
                }
            }
        }
        for layer in &mut self.m_layers {
            if layer.m_isBridge && layer.m_layer != PathfindLayerEnum::LAYER_WALL {
                withBridge(w, layer.m_layer, |bridge| layer.classifyCells(w, cells, bridge));
            }
        }
        self.classifyWall(w);
        self.calculateZones(&Threads::new(1))
    }
    pub fn calculateZones(&mut self, threads: &Threads) {
        let extent = self.m_cells.m_extent;
        self.m_zoneManager.calculateZones(&mut self.m_cells, &mut self.m_layers, &extent, threads)
    }

    // ---- what stands on it

    /// Classify the cells under the given object: it comes, or it goes. Whether it is one that is gone around.
    pub fn classifyObjectFootprint(&mut self, w: &W, obj: Obj, insert: bool) -> bool {
        if !leavesFootprint(w, obj) {
            return false;
        }
        if isFence(w, obj) {
            self.classifyFence(w, obj, insert);
            return false;
        }
        // Only path around structures, mobile aren't obstacles, and for now, all small objects will not be obstacles
        let isCrater = Object::isKindOf(w, obj, KindOfType::KINDOF_BLAST_CRATER);
        if !Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE) || Object::isMobile(w, obj) || w[obj].m_geometryInfo.m_isSmall {
            return false;
        }
        // Don't add bounds that are up in the air.... unless a blast crater wants to do just that
        let isThere = isCrater || self.getHeightAboveTerrain(w, obj) <= PATHFIND_CELL_SIZE_F;
        if isThere {
            self.internal_classifyObjectFootprint(w, obj, insert, false)
        }
        isThere
    }
    /// The same as Object's. The height of a wall is the Pathfinder's own, and nobody finds him in the world while he is at work.
    fn getHeightAboveTerrain(&self, w: &W, obj: Obj) -> Real {
        if w[obj].m_layer != PathfindLayerEnum::LAYER_WALL {
            return Object::getHeightAboveTerrain(w, obj);
        }
        let pos = w[obj].getPosition();
        let height = TerrainLogic_getLayerHeight(w, pos.x, pos.y, PathfindLayerEnum::LAYER_GROUND);
        pos.z - if self.isPointOnWall(&Coord3D { z: height, ..*pos }) { self.m_wallHeight } else { height }
    }
    /// recalc the wall.
    pub fn classifyWall(&mut self, w: &W) {
        let wall = &self.m_layers[LAYER_WALL as usize];
        if !wall.isUnused() {
            let pieces = self.wallPieces(w);
            self.m_layers[LAYER_WALL as usize].classifyWallCells(&mut self.m_cells, &pieces)
        }
    }

    /// What it writes into the cells comes or goes. `isForAll`: everybody knows of it at once.
    pub fn internal_classifyObjectFootprint(&mut self, w: &W, obj: Obj, insert: bool, isForAll: bool) {
        self.m_zoneManager.markZonesDirty(w);
        self.putFootprint(&Footprint::of(w, obj), insert, isForAll);
    }
    pub fn putFootprint(&mut self, it: &Footprint, insert: bool, isForAll: bool) -> bool {
        self.m_known.note(&self.m_cells, it, insert, isForAll);
        it.put(self, insert)
    }
    /// Classify the cells under the given fence.
    fn classifyFence(&mut self, w: &W, obj: Obj, insert: bool) {
        // The reference's values for what lay on the stack
        let hi = if self.m_classifyFenceZeroInit { 0 } else { 1000000 };
        if self.putFootprint(&Footprint::ofFence(w, obj, hi), insert, true) || RTS::GENERALS() {
            self.m_zoneManager.markZonesDirty(w)
        }
    }
}
/// The cells as they are, and the zones with them
impl Plane for Pathfinder {
    fn extent(&self) -> IRegion2D {
        self.m_cells.m_extent
    }
    fn kindAt(&self, x: i32, y: i32) -> u8 {
        self.m_cells.getType(self.m_cells.ground(x, y))
    }
    fn setKind(&mut self, x: i32, y: i32, kind: u8) {
        self.m_cells.setType(self.m_cells.ground(x, y), kind)
    }
    fn setObstacle(&mut self, x: i32, y: i32, who: &Footprint) -> bool {
        let hasChanged = self.m_cells.setTypeAsObstacle(self.m_cells.ground(x, y), who.id, who.isRubble, who.isFence, who.isTransparent);
        self.forgetZone(hasChanged, x, y)
    }
    fn removeObstacle(&mut self, x: i32, y: i32, who: ObjectID) -> bool {
        let hasChanged = self.m_cells.removeObstacle(self.m_cells.ground(x, y), who);
        self.forgetZone(hasChanged, x, y)
    }
    fn isPinched(&self, x: i32, y: i32) -> bool {
        self.m_cells.getPinched(self.m_cells.ground(x, y))
    }
    fn setPinched(&mut self, x: i32, y: i32, pinched: bool) {
        self.m_cells.setPinched(self.m_cells.ground(x, y), pinched)
    }
    fn hasWritten(&mut self, bounds: &IRegion2D) {
        let extent = self.m_cells.m_extent;
        self.m_zoneManager.updateZonesForModify(&mut self.m_cells, bounds, &extent)
    }
}
impl Pathfinder {
    fn forgetZone(&mut self, hasChanged: bool, x: i32, y: i32) -> bool {
        if hasChanged && !RTS::GENERALS() {
            self.m_zoneManager.forgetZone(&mut self.m_cells, x, y)
        }
        hasChanged
    }
}

/// The cells that lie in a region of the world. The last ones are left out.
fn cellsOf(region: &math::basetype::Region3D) -> IRegion2D {
    let of = |x: Real| REAL_TO_INT_FLOOR(x / PATHFIND_CELL_SIZE_F);
    IRegion2D { lo: ICoord2D { x: of(region.lo.x), y: of(region.lo.y) }, hi: ICoord2D { x: of(region.hi.x) - 1, y: of(region.hi.y) - 1 } }
}
/// Classify the given map cell as WATER, CLIFF, etc.
/// Note that this does NOT classify cells as OBSTACLES.
/// OBSTACLE cells are classified only via objects.
fn classifyMapCell(w: &W, cells: &mut Cells, i: i32, j: i32) {
    let (left, top) = (i as Real * PATHFIND_CELL_SIZE_F, j as Real * PATHFIND_CELL_SIZE_F);
    let (right, bottom) = (left + PATHFIND_CELL_SIZE_F, top + PATHFIND_CELL_SIZE_F);
    let cell = cells.ground(i, j);
    cells.setPinched(cell, false);
    // If any corners are underwater, this is a water cell
    let isUnderwater = |(x, y)| TerrainLogic_isUnderwater(w, x, y).is_some();
    let kind = if [(left, top), (left, bottom), (right, bottom), (right, top)].into_iter().any(isUnderwater) {
        CELL_WATER
    } else if TerrainLogic_isCliffCell(w, left, top) {
        CELL_CLIFF
    } else {
        CELL_CLEAR
    };
    cells.setType(cell, kind)
}

pub fn validLocomotorSurfacesForCellType(kind: u8) -> u32 {
    let on = |surface: LocomotorSurfaceType| (surface.0 | LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0) as u32;
    match kind {
        CELL_CLEAR => on(LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND),
        CELL_WATER => on(LocomotorSurfaceType::LOCOMOTORSURFACE_WATER),
        CELL_RUBBLE => on(LocomotorSurfaceType::LOCOMOTORSURFACE_RUBBLE),
        CELL_CLIFF => on(LocomotorSurfaceType::LOCOMOTORSURFACE_CLIFF),
        _ => LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 as u32,
    }
}
