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

//! Translated to Rust and changed: of AIPathfind.cpp the classes ZoneBlock and PathfindZoneManager. A zone is an area of the same terrain: clear, water or cliff. If two places are in the same zone, there is a way from one to the other. For whoever
//! can go on several kinds of terrain, tables say which zones are one for him.

use crate::cells::*;
use crate::layer::PathfindLayer;
use crate::*;
use fields::fields;
use math::basetype::{ICoord2D, IRegion2D, RTS};

pub const ZONE_BLOCK_SIZE: i32 = PathfindZoneManager_ZONE_BLOCK_SIZE;
pub const UNINITIALIZED_ZONE: u32 = PathfindZoneManager_UNINITIALIZED_ZONE as u32;
/// In frames of thirty a second
const ZONE_UPDATE_FREQUENCY: i32 = 300;
/// So many zones the first game can count.
const maxZones: usize = 24000;

const GROUND: u32 = LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32;
const WATER: u32 = LocomotorSurfaceType::LOCOMOTORSURFACE_WATER.0 as u32;
const CLIFF: u32 = LocomotorSurfaceType::LOCOMOTORSURFACE_CLIFF.0 as u32;
const RUBBLE: u32 = LocomotorSurfaceType::LOCOMOTORSURFACE_RUBBLE.0 as u32;
const AIR: u32 = LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 as u32;

fn isBoth(a: u8, b: u8, one: u8, other: u8) -> bool {
    a == one && b == other || a == other && b == one
}
/// Asks for one bit, which rubble and impassable bridges have too, as in the C++.
fn waterGround(target: u8, source: u8) -> bool {
    target == CELL_CLEAR && source & CELL_WATER != 0 || source == CELL_CLEAR && target & CELL_WATER != 0
}
fn groundRubble(target: u8, source: u8) -> bool {
    isBoth(target, source, CELL_CLEAR, CELL_RUBBLE)
}
fn groundCliff(target: u8, source: u8) -> bool {
    isBoth(target, source, CELL_CLEAR, CELL_CLIFF)
}
fn terrain(target: u8, source: u8) -> bool {
    let below = |kind| if kind == CELL_OBSTACLE { CELL_CLEAR } else { kind };
    below(target) == below(source)
}
fn crusherGround(cells: &Cells, target: Cell, source: Cell) -> bool {
    match (cells.getType(target), cells.getType(source)) {
        (CELL_OBSTACLE, CELL_CLEAR) => cells.isObstacleFence(target),
        (CELL_CLEAR, CELL_OBSTACLE) => cells.isObstacleFence(source),
        _ => false,
    }
}

/// We have two zones being combined now. Keep the lower zone.
fn resolveZones(srcZone: u32, targetZone: u32, zoneEquivalency: &mut [u32]) {
    let (srcZone, targetZone) = (zoneEquivalency[srcZone as usize], zoneEquivalency[targetZone as usize]);
    if srcZone == targetZone && zoneEquivalency[srcZone as usize] == srcZone {
        return; // the loop would write what is there
    }
    let lowest = if targetZone < srcZone { targetZone } else { srcZone } as usize;
    let finalZone = zoneEquivalency[lowest];
    // The C++ begins at 0. No zone stands for a higher one, so that neither of the two occurs before its own place.
    for ze in &mut zoneEquivalency[lowest..] {
        if *ze == targetZone || *ze == srcZone {
            *ze = finalZone
        }
    }
}
fn flattenZones(zoneArray: &mut [u32], zoneHierarchical: &[u32]) {
    settleZones(zoneArray);
    for i in 0..zoneArray.len() {
        let zone1 = zoneArray[i];
        let zone2 = zoneHierarchical[zone1 as usize];
        let zone1 = zoneArray[zone2 as usize];
        zoneArray[i] = zoneHierarchical[zone1 as usize]
    }
    for i in 0..zoneArray.len() {
        let (zone1, zone2) = (zoneArray[i], zoneHierarchical[i]);
        if zone1 != zone2 {
            resolveZones(zone1, zone2, zoneArray)
        }
    }
}
/// The zone that this one has become part of. While calculateZones goes over the map, two zones that meet are combined by one entry: the higher zone stands for the lower one, which may stand for a still lower one. The C++ writes the lowest one into
/// all entries at once each time, and settleZones does so once, at the end.
fn zoneOf(zoneEquivalency: &mut [u32], mut zone: u32) -> u32 {
    loop {
        let next = zoneEquivalency[zone as usize];
        if next == zone {
            return zone;
        }
        let beyond = zoneEquivalency[next as usize];
        zoneEquivalency[zone as usize] = beyond;
        zone = beyond
    }
}
/// We have two zones being combined now. Keep the lower zone.
fn combineTwoZones(zoneEquivalency: &mut [u32], srcZone: u32, targetZone: u32) {
    let (lower, higher) = if targetZone < srcZone { (targetZone, srcZone) } else { (srcZone, targetZone) };
    zoneEquivalency[higher as usize] = lower
}
fn settleZones(zoneEquivalency: &mut [u32]) {
    for i in 1..zoneEquivalency.len() {
        zoneEquivalency[i] = zoneEquivalency[zoneEquivalency[i] as usize]
    }
}
fn applyZone(cells: &mut Cells, targetCell: Cell, sourceCell: Cell, zoneEquivalency: &mut [u32]) {
    let srcZone = zoneOf(zoneEquivalency, cells.getZone(sourceCell));
    let targetZone = zoneOf(zoneEquivalency, cells.getZone(targetCell));
    if targetZone == 0 {
        return cells.setZone(targetCell, srcZone);
    }
    if targetZone != srcZone {
        combineTwoZones(zoneEquivalency, srcZone, targetZone)
    }
}

/// Which zones are one for whoever can go on several kinds of terrain, in one block or on the whole map. The place in a table is the zone, counted from the first one.
fn surfacesOfZone(surfaces: u32) -> Option<Kind> {
    if surfaces & GROUND == 0 {
        None // Cliff and water without ground is not supported and falls through.
    } else if surfaces & CLIFF != 0 {
        Some(Kind::Cliff)
    } else if surfaces & WATER != 0 {
        Some(Kind::Water)
    } else if surfaces & RUBBLE != 0 {
        Some(Kind::Rubble)
    } else {
        None
    }
}
/// The ground together with
enum Kind {
    Cliff,
    Water,
    Rubble,
}
/// Air is all zone 1, and locomotors that can go on ground, water & cliff have it all as zone 1 too.
fn isAllOne(surfaces: u32) -> bool {
    surfaces & AIR != 0 || surfaces & (GROUND | WATER | CLIFF) == GROUND | WATER | CLIFF
}

fields! {
    #[derive(Clone)]
    pub struct ZoneBlock, state {
        /// First zone in this block.
        m_firstZone: u32, state;
        /// Number of zones in this block.  If == 1, there is only one zone, and no zone equivalency arrays will be allocated.
        m_numZones: u32, state;
        m_groundCliffZones: Vec<u32>, state;
        m_groundWaterZones: Vec<u32>, state;
        m_groundRubbleZones: Vec<u32>, state;
        m_crusherZones: Vec<u32>, state;
        m_interactsWithBridge: bool, state;
        /// Not in the C++: a cell of it may have UNINITIALIZED_ZONE. Behind calculateZones there are none.
        m_isUnzoned: bool = true, state;
    }
}
impl ZoneBlock {
    fn blockCalculateZones(&mut self, cells: &Cells, bounds: &IRegion2D) {
        let mut minZone = cells.getZone(cells.ground(bounds.lo.x, bounds.lo.y));
        let mut maxZone = minZone;
        for i in bounds.lo.x..=bounds.hi.x {
            for j in bounds.lo.y..=bounds.hi.y {
                let zone = cells.getZone(cells.ground(i, j));
                if minZone > zone {
                    minZone = zone
                }
                if maxZone < zone {
                    maxZone = zone
                }
            }
        }
        self.m_firstZone = minZone;
        self.m_numZones = (1 + maxZone - minZone) & 0xffff;
        let count = if self.m_numZones == 1 { 0 } else { self.m_numZones }; // all zones are equivalent.
        for zones in [&mut self.m_groundCliffZones, &mut self.m_groundWaterZones, &mut self.m_groundRubbleZones, &mut self.m_crusherZones] {
            zones.clear();
            zones.extend(minZone..minZone + count)
        }
        if count == 0 {
            return;
        }

        // Determine water/ground equivalent zones, and ground/cliff equivalent zones.
        for j in bounds.lo.y..=bounds.hi.y {
            for i in bounds.lo.x..=bounds.hi.x {
                let cell = cells.ground(i, j);
                if i > bounds.lo.x {
                    self.combine(cells, cell, cells.ground(i - 1, j))
                }
                if j > bounds.lo.y {
                    self.combine(cells, cell, cells.ground(i, j - 1))
                }
            }
        }
    }
    fn combine(&mut self, cells: &Cells, cell: Cell, other: Cell) {
        let (zone, otherZone) = (cells.getZone(cell), cells.getZone(other));
        if zone == otherZone {
            return;
        }
        let first = self.m_firstZone;
        let apply = |zones: &mut Vec<u32>| {
            let (srcZone, targetZone) = (zones[(otherZone - first) as usize], zones[(zone - first) as usize]);
            let (lower, higher) = if targetZone < srcZone { (targetZone, srcZone) } else { (srcZone, targetZone) };
            zones.iter_mut().filter(|it| **it == higher).for_each(|it| *it = lower)
        };
        let (target, source) = (cells.getType(cell), cells.getType(other));
        if waterGround(target, source) {
            apply(&mut self.m_groundWaterZones)
        }
        if groundRubble(target, source) {
            apply(&mut self.m_groundRubbleZones)
        }
        if groundCliff(target, source) {
            apply(&mut self.m_groundCliffZones)
        }
        if crusherGround(cells, cell, other) {
            apply(&mut self.m_crusherZones)
        }
    }
    /// Return the zone at this location.
    fn getEffectiveZone(&self, acceptableSurfaces: u32, crusher: bool, mut zone: u32) -> u32 {
        if zone == UNINITIALIZED_ZONE {
            return zone;
        }
        if isAllOne(acceptableSurfaces) {
            return 1;
        }
        let first = self.m_firstZone;
        // if we only got 1 zone, it's all the same zone.
        if self.m_numZones < 2 || zone < first || zone >= first + self.m_numZones {
            return first;
        }
        if crusher {
            zone = self.m_crusherZones[(zone - first) as usize]
        }
        let zones = match surfacesOfZone(acceptableSurfaces) {
            Some(Kind::Cliff) => &self.m_groundCliffZones,
            Some(Kind::Water) => &self.m_groundWaterZones,
            Some(Kind::Rubble) => &self.m_groundRubbleZones,
            None => return zone,
        };
        zones[(zone - first) as usize]
    }
}

fields! {
    #[derive(Clone)]
    pub struct PathfindZoneManager, state {
        /// Column by column
        m_zoneBlocks: Vec<ZoneBlock>, state;
        m_zoneBlockExtent: ICoord2D, state;
        /// Zones range from 1 to m_maxZone.
        m_maxZone: u32, state;
        /// WHen should I recalculate, next?.
        m_nextFrameToCalculateZones: u32, state;
        m_groundCliffZones: Vec<u32>, state;
        m_groundWaterZones: Vec<u32>, state;
        m_groundRubbleZones: Vec<u32>, state;
        m_terrainZones: Vec<u32>, state;
        m_crusherZones: Vec<u32>, state;
        m_hierarchicalZones: Vec<u32>, state;
    }
}
impl PathfindZoneManager {
    pub fn needToCalculateZones(&self, frame: u32) -> bool {
        self.m_nextFrameToCalculateZones <= frame
    }
    /// Called when the zones need to be recalculated.
    pub fn markZonesDirty(&mut self, w: &W) {
        let (now, second) = (w.getFrame(), frames(w, 2));
        self.m_nextFrameToCalculateZones = if RTS::GENERALS() {
            0
        } else if now < second {
            second
        } else {
            self.m_nextFrameToCalculateZones.min(now + frames(w, ZONE_UPDATE_FREQUENCY))
        }
    }

    /// Allocate zone blocks for hierarchical pathfinding.
    pub fn allocateBlocks(&mut self, globalBounds: &IRegion2D) {
        let blocks = |cells: i32| (cells + 1 + ZONE_BLOCK_SIZE - 1) / ZONE_BLOCK_SIZE;
        self.m_zoneBlockExtent = ICoord2D { x: blocks(globalBounds.width()), y: blocks(globalBounds.height()) };
        self.m_zoneBlocks = vec![ZoneBlock::default(); (self.m_zoneBlockExtent.x * self.m_zoneBlockExtent.y) as usize]
    }
    /// The block of a cell, or None beside the map: bridges can be off the playable grid. jba.
    #[inline]
    pub fn blockAt(&self, cellX: i32, cellY: i32) -> Option<usize> {
        let (blockX, blockY) = (cellX / ZONE_BLOCK_SIZE, cellY / ZONE_BLOCK_SIZE);
        let extent = &self.m_zoneBlockExtent;
        (blockX >= 0 && blockX < extent.x && blockY >= 0 && blockY < extent.y).then(|| (blockX * extent.y + blockY) as usize)
    }
    pub fn getExtent(&self) -> ICoord2D {
        self.m_zoneBlockExtent
    }
    fn setBridge(&mut self, cell: ICoord2D) {
        if let Some(block) = self.blockAt(cell.x, cell.y) {
            self.m_zoneBlocks[block].m_interactsWithBridge = true
        }
    }
    pub fn interactsWithBridge(&self, cellX: i32, cellY: i32) -> bool {
        self.blockAt(cellX, cellY).is_some_and(|block| self.m_zoneBlocks[block].m_interactsWithBridge)
    }

    /// For a cell that stands for another thing now.
    pub fn forgetZone(&mut self, cells: &mut Cells, x: i32, y: i32) {
        cells.setZone(cells.ground(x, y), UNINITIALIZED_ZONE);
        if let Some(block) = self.blockAt(x, y) {
            self.m_zoneBlocks[block].m_isUnzoned = true
        }
    }
    /// Update zones where a structure has been added or removed.
    /// This can be done by just updating the equivalency arrays, without rezoning the map.
    pub fn updateZonesForModify(&mut self, cells: &mut Cells, structureBounds: &IRegion2D, globalBounds: &IRegion2D) {
        if RTS::GENERALS() {
            return; // It counts all zones anew in the same frame.
        }
        let hi = ICoord2D { x: globalBounds.hi.x.min(structureBounds.hi.x + 1), y: globalBounds.hi.y.min(structureBounds.hi.y + 1) };
        let bounds = IRegion2D { lo: structureBounds.lo, hi };
        // The C++ looks at all blocks and passes over those that do not touch the bounds.
        let blockOf = |cell: i32| (cell / ZONE_BLOCK_SIZE).max(0);
        let lastX = blockOf(bounds.hi.x - globalBounds.lo.x).min(self.m_zoneBlockExtent.x - 1);
        let lastY = blockOf(bounds.hi.y - globalBounds.lo.y).min(self.m_zoneBlockExtent.y - 1);
        for xBlock in blockOf(bounds.lo.x - globalBounds.lo.x)..=lastX {
            for yBlock in blockOf(bounds.lo.y - globalBounds.lo.y)..=lastY {
                let mut block = blockBounds(xBlock, yBlock, &bounds);
                block.lo = ICoord2D { x: block.lo.x.max(bounds.lo.x), y: block.lo.y.max(bounds.lo.y) };
                if block.lo.x > block.hi.x || block.lo.y > block.hi.y {
                    continue;
                }
                let zones = &mut self.m_zoneBlocks[(xBlock * self.m_zoneBlockExtent.y + yBlock) as usize];
                zones.m_interactsWithBridge = false;
                // All below is for cells without a zone. The bounds of a fence reach to the end of the map, and the C++ looks at each cell up to there.
                if !zones.m_isUnzoned {
                    continue;
                }
                // Forward each cell without a zone takes that of the one before it, then backward of the one behind it.
                for isForward in [true, false] {
                    for at in 0..(block.width() + 1) * (block.height() + 1) {
                        let (row, column) = (at / (block.width() + 1), at % (block.width() + 1));
                        let (i, j) = if isForward { (block.lo.x + column, block.lo.y + row) } else { (block.hi.x - column, block.hi.y - row) };
                        takeZone(cells, &block, i, j, if isForward { -1 } else { 1 })
                    }
                }
                let whole = blockBounds(xBlock, yBlock, globalBounds);
                let isUnzoned = (whole.lo.x..=whole.hi.x).any(|i| (whole.lo.y..=whole.hi.y).any(|j| cells.getZone(cells.ground(i, j)) == UNINITIALIZED_ZONE));
                self.m_zoneBlocks[(xBlock * self.m_zoneBlockExtent.y + yBlock) as usize].m_isUnzoned = isUnzoned
            }
        }
    }

    /// Calculate zones.  A zone is an area of the same terrain - clear, water or cliff.
    /// The utility of zones is that if current location and destiontion are in the same zone,
    /// you can successfully pathfind.
    /// If you are a multiple terrain vehicle, like amphibious transport, the lookup is a little more
    /// complicated.
    pub fn calculateZones(&mut self, cells: &mut Cells, layers: &mut [PathfindLayer], globalBounds: &IRegion2D) {
        // we start using zone 0 as a flag.
        let mut zoneEquivalency: Vec<u32> = vec![0];
        let ICoord2D { x: xCount, y: yCount } = self.m_zoneBlockExtent;
        for xBlock in 0..xCount {
            for yBlock in 0..yCount {
                let bounds = blockBounds(xBlock, yBlock, globalBounds);
                let mut interactsWithBridge = false;
                for j in bounds.lo.y..=bounds.hi.y {
                    for i in bounds.lo.x..=bounds.hi.x {
                        let cell = cells.ground(i, j);
                        let kind = cells.getType(cell);
                        // The C++ calls applyZone for the cell to the left and for the one above it. Nearly always both have the same zone, or one of them is of another type.
                        let mut zone = 0;
                        if i > bounds.lo.x && kind == cells.getType(cells.ground(i - 1, j)) {
                            zone = cells.getZone(cells.ground(i - 1, j))
                        }
                        if j > bounds.lo.y && kind == cells.getType(cells.ground(i, j - 1)) {
                            let above = cells.getZone(cells.ground(i, j - 1));
                            if zone == 0 {
                                zone = above
                            } else if zone != above {
                                let (one, other) = (zoneOf(&mut zoneEquivalency, zone), zoneOf(&mut zoneEquivalency, above));
                                if one != other {
                                    combineTwoZones(&mut zoneEquivalency, other, one)
                                }
                            }
                        }
                        if zone == 0 {
                            zone = zoneEquivalency.len() as u32;
                            zoneEquivalency.push(zone);
                            cells.setZone(cell, zone);
                            if RTS::GENERALS() && zoneEquivalency.len() >= maxZones {
                                break;
                            }
                        }
                        cells.setZone(cell, zone);
                        interactsWithBridge |= cells.getConnectLayer(cell) > LAYER_GROUND
                    }
                }
                self.m_zoneBlocks[(xBlock * yCount + yBlock) as usize].m_interactsWithBridge = interactsWithBridge
            }
        }

        // Collapse the zones into a 1,2,3... sequence, removing collapsed zones.
        self.m_maxZone = 1;
        let mut collapsedZones = vec![0; zoneEquivalency.len()];
        for i in 1..zoneEquivalency.len() {
            let zone = zoneEquivalency[i] as usize;
            if zone == i {
                collapsedZones[i] = self.m_maxZone;
                self.m_maxZone += 1
            } else {
                collapsedZones[i] = collapsedZones[zone]
            }
        }
        // Now map the zones in the map back into the collapsed zones.
        for zone in cells.zonesOfGround() {
            *zone = collapsedZones[*zone as usize]
        }
        for layer in layers.iter_mut() {
            layer.m_zone = self.m_maxZone;
            self.m_maxZone += 1;
            layer.cells().for_each(|cell| cells.setZone(cell, layer.m_zone));
            if !layer.isUnused() && !layer.m_destroyed {
                self.setBridge(layer.m_startCell);
                self.setBridge(layer.m_endCell)
            }
        }

        for xBlock in 0..xCount {
            for yBlock in 0..yCount {
                self.m_zoneBlocks[(xBlock * yCount + yBlock) as usize].blockCalculateZones(cells, &blockBounds(xBlock, yBlock, globalBounds))
            }
        }

        // Determine water/ground equivalent zones, and ground/cliff equivalent zones.
        let count = self.m_maxZone;
        for zones in self.tables() {
            zones.clear();
            zones.extend(0..count)
        }
        for i in globalBounds.lo.x..=globalBounds.hi.x {
            for j in globalBounds.lo.y..=globalBounds.hi.y {
                let cell = cells.ground(i, j);
                let connects = cells.getConnectLayer(cell);
                if connects > LAYER_GROUND && cells.getType(cell) == CELL_CLEAR {
                    let zones = &mut self.m_hierarchicalZones;
                    let (mine, layer) = (zoneOf(zones, cells.getZone(cell)), zoneOf(zones, layers[connects as usize].m_zone));
                    combineTwoZones(zones, mine, layer)
                }
                if i > globalBounds.lo.x {
                    self.combine(cells, cell, cells.ground(i - 1, j), true)
                }
                if j > globalBounds.lo.y {
                    self.combine(cells, cell, cells.ground(i, j - 1), false)
                }
            }
        }

        //FLATTEN HIERARCHICAL ZONES
        settleZones(&mut self.m_hierarchicalZones);
        let hierarchical = std::mem::take(&mut self.m_hierarchicalZones);
        for zones in self.tables() {
            if !zones.is_empty() {
                flattenZones(zones, &hierarchical)
            }
        }
        self.m_hierarchicalZones = hierarchical;
        self.m_zoneBlocks.iter_mut().for_each(|block| block.m_isUnzoned = false);
        self.m_nextFrameToCalculateZones = u32::MAX
    }
    fn tables(&mut self) -> [&mut Vec<u32>; 6] {
        [
            &mut self.m_groundCliffZones,
            &mut self.m_groundWaterZones,
            &mut self.m_groundRubbleZones,
            &mut self.m_terrainZones,
            &mut self.m_crusherZones,
            &mut self.m_hierarchicalZones,
        ]
    }
    /// Two neighbours. Zero Hour stops at the first kind that fits, the first game asks for all six.
    fn combine(&mut self, cells: &mut Cells, cell: Cell, other: Cell, isLeft: bool) {
        if cells.getZone(cell) == cells.getZone(other) {
            return;
        }
        let (target, source) = (cells.getType(cell), cells.getType(other));
        let all = RTS::GENERALS();
        if target == source {
            applyZone(cells, cell, other, &mut self.m_hierarchicalZones);
            if !all {
                return;
            }
        }
        let (isTerrain, isCrusher) = (terrain(target, source), crusherGround(cells, cell, other));
        if isTerrain {
            applyZone(cells, cell, other, &mut self.m_terrainZones)
        }
        if isCrusher {
            applyZone(cells, cell, other, &mut self.m_crusherZones)
        }
        // Of the cell above the C++ does not skip the rest. None of the three holds then: one cell is an obstacle and the other clear.
        if !all && isLeft && (isTerrain || isCrusher) {
            return;
        }
        let isWater = waterGround(target, source);
        if isWater {
            applyZone(cells, cell, other, &mut self.m_groundWaterZones)
        }
        let isRubble = groundRubble(target, source);
        if isRubble && (all || !isWater) {
            applyZone(cells, cell, other, &mut self.m_groundRubbleZones)
        }
        if groundCliff(target, source) && (all || !isWater && !isRubble) {
            applyZone(cells, cell, other, &mut self.m_groundCliffZones)
        }
    }

    pub fn getEffectiveZone(&self, acceptableSurfaces: u32, crusher: bool, mut zone: u32) -> u32 {
        if zone > self.m_maxZone {
            return 0;
        }
        if isAllOne(acceptableSurfaces) {
            return 1;
        }
        // The highest one is nobody's: it stands for itself.
        let of = |zones: &Vec<u32>, zone: u32| zones.get(zone as usize).copied().unwrap_or(zone);
        if crusher {
            zone = of(&self.m_crusherZones, zone)
        }
        let zones = match surfacesOfZone(acceptableSurfaces) {
            Some(Kind::Cliff) => &self.m_groundCliffZones,
            Some(Kind::Water) => &self.m_groundWaterZones,
            Some(Kind::Rubble) => &self.m_groundRubbleZones,
            None => &self.m_hierarchicalZones,
        };
        of(zones, zone)
    }
    pub fn getEffectiveTerrainZone(&self, zone: u32) -> u32 {
        let of = |zones: &Vec<u32>, zone: u32| zones.get(zone as usize).copied().unwrap_or(zone);
        of(&self.m_hierarchicalZones, of(&self.m_terrainZones, zone))
    }
    pub fn getBlockZone(&self, acceptableSurfaces: u32, crusher: bool, cellX: i32, cellY: i32, cells: &Cells) -> u32 {
        let Some(block) = self.blockAt(cellX, cellY) else { return 0 };
        let zone = self.m_zoneBlocks[block].getEffectiveZone(acceptableSurfaces, crusher, cells.getZone(cells.ground(cellX, cellY)));
        let isTooHigh = if RTS::GENERALS() { zone > self.m_maxZone } else { zone >= self.m_maxZone };
        if isTooHigh { UNINITIALIZED_ZONE } else { zone }
    }
}

/// Bounds are inclusive.
fn blockBounds(xBlock: i32, yBlock: i32, globalBounds: &IRegion2D) -> IRegion2D {
    // The map begins at 0.
    let lo = ICoord2D { x: xBlock * ZONE_BLOCK_SIZE, y: yBlock * ZONE_BLOCK_SIZE };
    IRegion2D { lo, hi: ICoord2D { x: globalBounds.hi.x.min(lo.x + ZONE_BLOCK_SIZE - 1), y: globalBounds.hi.y.min(lo.y + ZONE_BLOCK_SIZE - 1) } }
}

/// Of updateZonesForModify: a cell without a zone takes that of a neighbour of the same type which had its turn before it.
fn takeZone(cells: &mut Cells, bounds: &IRegion2D, i: i32, j: i32, step: i32) {
    let cell = cells.ground(i, j);
    if cells.getZone(cell) != UNINITIALIZED_ZONE {
        return;
    }
    let kind = cells.getType(cell);
    let isIn = |i: i32, j: i32| i >= bounds.lo.x && i <= bounds.hi.x && j >= bounds.lo.y && j <= bounds.hi.y;
    let alike = |cells: &Cells, i: i32, j: i32| cells.getType(cells.ground(i, j)) == kind;
    // The one beside it, the one above (or below), and of those the one to the right, if the one between them is alike too.
    if isIn(i + step, j) && alike(cells, i + step, j) {
        cells.setZone(cell, cells.getZone(cells.ground(i + step, j)))
    }
    if cells.getZone(cell) == UNINITIALIZED_ZONE && isIn(i, j + step) {
        if alike(cells, i, j + step) {
            cells.setZone(cell, cells.getZone(cells.ground(i, j + step)))
        }
        if cells.getZone(cell) == UNINITIALIZED_ZONE && i < bounds.hi.x && alike(cells, i + 1, j + step) && alike(cells, i + 1, j) {
            cells.setZone(cell, cells.getZone(cells.ground(i + 1, j + step)))
        }
    }
}
