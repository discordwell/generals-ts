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

//! Translated to Rust and changed: of PartitionManager.cpp the world cut into squares, and in which order a search meets them.

use math::basetype::{Coord3D, REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, Region3D};
use math::wwmath::WWMath;
use object::Real;

/// No cell, no place
pub const NONE: u32 = u32::MAX;

#[derive(Clone, Default)]
pub struct Cells {
    /// should be same as TheTerrainLogic->getExtents()
    pub m_worldExtents: Region3D,
    /// edge size of each cell, in world coord space
    pub m_cellSize: Real,
    pub m_cellSizeInv: Real,
    pub m_cellCountX: i32,
    pub m_cellCountY: i32,
}
impl Cells {
    pub fn new(mut world: Region3D, cellSize: Real) -> Cells {
        // 1 in the C++, and a map may say it. The game has 40, and each cell has room for what each player sees there.
        const LEAST: Real = 10.0;
        // How high the ground is in a cell is asked step by step.
        const LARGEST: Real = 10_000.0;
        let m_cellSize = if cellSize > LARGEST {
            LARGEST
        } else if cellSize >= LEAST {
            cellSize
        } else {
            LEAST
        };
        let m_cellSizeInv = 1.0 / m_cellSize;
        // you'd think it wouldn't be legal for terrainlogic to have zero area, but apparently that's what it resets itself to.
        if world.width() < 1.0 {
            world.hi.x = world.lo.x + 1.0
        }
        if world.height() < 1.0 {
            world.hi.y = world.lo.y + 1.0
        }
        let count = |length: Real| REAL_TO_INT_CEIL(length * m_cellSizeInv);
        Cells { m_cellSize, m_cellSizeInv, m_cellCountX: count(world.width()), m_cellCountY: count(world.height()), m_worldExtents: world }
    }
    pub fn count(&self) -> usize {
        self.m_cellCountX as usize * self.m_cellCountY as usize
    }
    #[inline(always)]
    pub fn worldToCell(&self, x: Real, y: Real) -> (i32, i32) {
        (REAL_TO_INT_FLOOR((x - self.m_worldExtents.lo.x) * self.m_cellSizeInv), REAL_TO_INT_FLOOR((y - self.m_worldExtents.lo.y) * self.m_cellSizeInv))
    }
    pub fn worldToCellDist(&self, distance: Real) -> i32 {
        REAL_TO_INT_CEIL(distance * self.m_cellSizeInv)
    }
    /// The number of a cell, if there is one.
    #[inline(always)]
    pub fn at(&self, (x, y): (i32, i32)) -> Option<u32> {
        let isThere = x >= 0 && y >= 0 && x < self.m_cellCountX && y < self.m_cellCountY;
        isThere.then(|| (y * self.m_cellCountX + x) as u32)
    }
    /// The columns and the rows of cells that a square around a place touches, or the nearest ones on the map
    #[inline(always)]
    pub fn window(&self, x: Real, y: Real, reach: Real) -> ((i32, i32), (i32, i32)) {
        let ((x1, y1), (x2, y2)) = (self.worldToCell(x - reach, y - reach), self.worldToCell(x + reach, y + reach));
        let (mostX, mostY) = (self.m_cellCountX - 1, self.m_cellCountY - 1);
        ((x1.clamp(0, mostX), y1.clamp(0, mostY)), (x2.clamp(0, mostX), y2.clamp(0, mostY)))
    }
    pub fn xy(&self, cell: u32) -> (i32, i32) {
        (cell as i32 % self.m_cellCountX, cell as i32 / self.m_cellCountX)
    }
    pub fn getCellCenterPos(&self, (x, y): (i32, i32)) -> Coord3D {
        let (lo, half) = (&self.m_worldExtents.lo, self.m_cellSize * 0.5);
        Coord3D { x: lo.x + x as Real * self.m_cellSize + half, y: lo.y + y as Real * self.m_cellSize + half, z: 0.0 }
    }
    /// DiscreteCircle: its rows, each once, with the cells from the first to the second.
    pub fn circle(&self, x: Real, y: Real, radius: Real, mut row: impl FnMut(i32, i32, i32)) {
        let (centerX, centerY) = self.worldToCell(x, y);
        // Not in the C++. In so many cells all of the map lies: a larger circle, as a map can ask for, has no more cells on it.
        let wholeMap = [self.m_cellCountX, self.m_cellCountY, centerX, centerY].iter().fold(0i32, |sum, it| sum.saturating_add(it.saturating_abs()));
        let cells = self.worldToCellDist(radius).max(1).min(wholeMap.max(1));
        // Uses Bresenham to generate points.
        let (mut x, mut y, mut d) = (0, cells, (1 - cells) << 1);
        while y >= 0 {
            let (half, at) = (x, y);
            if d + y > 0 {
                y -= 1;
                d -= (y << 1) - 1
            }
            if x > d {
                x += 1;
                d += (x << 1) + 1
            }
            // Of several edges in one row the last one counts.
            if y != at {
                row(centerX - half, centerX + half, centerY + at);
                if at != 0 {
                    row(centerX - half, centerX + half, centerY - at)
                }
            }
        }
    }
    /// The rows of the circle within the map: their cells, as a span of numbers
    pub fn circleCells(&self, x: Real, y: Real, radius: Real, mut row: impl FnMut(std::ops::Range<usize>)) {
        self.circle(x, y, radius, |from, to, y| {
            if y >= 0 && y < self.m_cellCountY && from < self.m_cellCountX && to >= 0 {
                let start = (y * self.m_cellCountX) as usize;
                row(start + from.max(0) as usize..start + to.min(self.m_cellCountX - 1) as usize + 1)
            }
        })
    }
}

/// m_radiusVec: the cells around a cell, ring by ring. Only the exact order goes through them.
#[derive(Default)]
pub struct Rings {
    pub cells: Vec<(i16, i16)>,
    /// For each ring where it ends
    pub end: Vec<u32>,
}
impl Rings {
    pub fn new(cells: &Cells) -> Rings {
        let (countX, countY, size) = (cells.m_cellCountX, cells.m_cellCountY, cells.m_cellSize);
        let (dx, dy) = (countX as f64 * size as f64, countY as f64 * size as f64);
        let most = REAL_TO_INT_CEIL(((dx * dx + dy * dy).sqrt() / size as f64) as Real);
        let mut rings: Vec<Vec<(i16, i16)>> = vec![Vec::new(); most as usize + 1];
        for y in 1 - countY..countY {
            for x in 1 - countX..countX {
                let radius = calcMinRadius(x, y, size);
                if radius <= most {
                    rings[radius as usize].push((x as i16, y as i16))
                }
            }
        }
        let mut end = 0;
        Rings {
            end: rings
                .iter()
                .map(|ring| {
                    end += ring.len() as u32;
                    end
                })
                .collect(),
            cells: rings.concat(),
        }
    }
}
/// The smallest distance that two can have of which one is in a cell and the other so many cells away, in whole cells. Each can be anywhere within his cell, so objects in adjacent cells can be nearly-zero distance apart!
fn calcMinRadius(x: i32, y: i32, cellSize: Real) -> i32 {
    let halfCell = cellSize * 0.5;
    let (x, y) = (x as Real * cellSize, y as Real * cellSize);
    let mut least = 1e12;
    for (cx, cy) in [(-halfCell, -halfCell), (halfCell, -halfCell), (-halfCell, halfCell), (halfCell, halfCell)] {
        for (ox, oy) in [(x - halfCell, y - halfCell), (x + halfCell, y - halfCell), (x - halfCell, y + halfCell), (x + halfCell, y + halfCell)] {
            let (dx, dy) = ((cx - ox) as f64, (cy - oy) as f64);
            let distSqr = dx * dx + dy * dy;
            if least > distSqr {
                least = distSqr
            }
        }
    }
    REAL_TO_INT_CEIL(WWMath::Sqrtf(least as Real) / cellSize)
}
