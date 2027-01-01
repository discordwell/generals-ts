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

//! Translated to Rust and changed: of PartitionManager.cpp iterateCellsAlongLine and estimateTerrainExtremesAlongLine: how high the ground is between two places, for what flies in an arc.

use crate::*;
use math::basetype::Coord3D;
use math::wwmath::WWMath;

const MAP_XY_FACTOR: Real = 10.0;

/// All cells on the way from one place to the other, as one draws a line of pixels. Some may be off the edge.
fn alongLine(cells: &Cells, pos: &Coord3D, posOther: &Coord3D) -> impl Iterator<Item = (i32, i32)> + use<> {
    let ((mut x, mut y), (endX, endY)) = (cells.worldToCell(pos.x, pos.y), cells.worldToCell(posOther.x, posOther.y));
    let (deltaX, deltaY) = ((endX - x).abs(), (endY - y).abs());
    let (dirX, dirY) = (if endX >= x { 1 } else { -1 }, if endY >= y { 1 } else { -1 });
    // The longer way goes on with each cell, the other one when its numerator is full.
    let isWide = deltaX >= deltaY;
    let (den, numadd) = if isWide { (deltaX, deltaY) } else { (deltaY, deltaX) };
    let mut num = den >> 1;
    (0..=den).map(move |_| {
        let here = (x, y);
        num += numadd;
        let isFull = num >= den;
        if isFull {
            num -= den
        }
        if isWide || isFull {
            x += dirX
        }
        if !isWide || isFull {
            y += dirY
        }
        here
    })
}

/// The highest point of the ground in the cells under a straight line. None: it lies off the map. The original has worked it out for each cell when the map begins; here it is the ground as it is now.
pub(crate) fn highestTerrainAlongLine(w: &W, pos: &Coord3D, posOther: &Coord3D) -> Option<Real> {
    let cells = &w.the::<PartitionManager>().cells;
    let mut highest: Option<Real> = None;
    for (x, y) in alongLine(cells, pos, posOther).filter(|cell| cells.at(*cell).is_some()) {
        // calcHeights: no point in stepping smaller than grid scale
        let (size, lo) = (cells.m_cellSize, &cells.m_worldExtents.lo);
        let (xbase, ybase) = (lo.x + x as Real * size, lo.y + y as Real * size);
        let step = size / WWMath::Ceilf(size / MAP_XY_FACTOR);
        let mut yy = 0.0;
        while yy <= size {
            let mut xx = 0.0;
            while xx <= size {
                let h = TerrainLogic_getLayerHeight(w, xbase + xx, ybase + yy, PathfindLayerEnum::LAYER_GROUND);
                if highest.is_none_or(|most| h > most) {
                    highest = Some(h)
                }
                xx += step
            }
            yy += step
        }
    }
    highest
}

#[cfg(test)]
mod tests {
    use super::*;
    use math::basetype::Region3D;

    #[test]
    fn a_line_goes_through_neighbours_from_one_end_to_the_other() {
        let cells = Cells::new(Region3D { lo: Coord3D::default(), hi: Coord3D { x: 400.0, y: 400.0, z: 0.0 } }, 40.0);
        let at = |x: Real, y: Real| Coord3D { x, y, z: 0.0 };
        for (from, to, count) in [(at(10.0, 10.0), at(390.0, 130.0), 10), (at(390.0, 390.0), at(350.0, 10.0), 10), (at(50.0, 50.0), at(60.0, 60.0), 1)] {
            let all: Vec<_> = alongLine(&cells, &from, &to).collect();
            assert_eq!((all.len(), all[0], all[count - 1]), (count, cells.worldToCell(from.x, from.y), cells.worldToCell(to.x, to.y)));
            assert!(all.windows(2).all(|two| (two[0].0 - two[1].0).abs() <= 1 && (two[0].1 - two[1].1).abs() <= 1))
        }
    }
}
