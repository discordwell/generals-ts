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

//! Translated to Rust and changed: of WorldHeightMap.cpp and BaseHeightMap.cpp what the logic asks: how high the ground is, which way it leans, where it is too steep, and what it hides.

use fields::fields;
use formats::datachunk::{CorruptFile, DataChunkInfo, DataChunkInput};
use math::basetype::{Coord3D, ICoord2D, REAL_TO_INT_FLOOR, fast_float_floor};
use math::real::toInt;
use math::vector3::Vector3;
use object::Real;

pub const MAP_XY_FACTOR: Real = 10.0;
pub const MAP_HEIGHT_SCALE: Real = 0.625;
const MAP_XY_FACTOR_INV: Real = 1.0 / MAP_XY_FACTOR;
const PATHFIND_CLIFF_SLOPE_LIMIT_F: Real = 9.8;
// The greatest map that is read
const MAX_MAP_DIMENSION: i32 = 8192;
const MAX_MAP_AREA: i64 = 4096 * 4096;

/// How much of a map is played on. As many cells are made of it, so it is no more than the largest map has. Below 0 it is none at all, and maps of the game have such.
fn isBoundary(it: &ICoord2D) -> bool {
    it.x <= MAX_MAP_DIMENSION && it.y <= MAX_MAP_DIMENSION && it.x.max(0) as i64 * it.y.max(0) as i64 <= MAX_MAP_AREA
}

fields! {
    /// Points in rows from the south to the north, 10 apart, with a border around what is played on. A cell is the square between four of them.
    #[derive(Clone)]
    pub struct WorldHeightMap, state {
        m_width: i32, state;
        m_height: i32, state;
        /// Non-playable border area.
        m_borderSize: i32, state;
        /// The parts of the map that can be played on, one after the other. All begin at 0, 0.
        m_boundaries: Vec<ICoord2D>, state;
        /// The height of each point, 0 to 255
        m_data: Vec<u8>, state;
        /// A bit for each cell: impassable to ground vehicles
        m_cellCliffState: Vec<u8>, state;
        m_flipStateWidth: i32, state;
    }
}

impl WorldHeightMap {
    /// By the height of each point. All within the border is played on, and nothing is too steep.
    pub fn of(m_width: i32, m_height: i32, m_borderSize: i32, m_data: Vec<u8>) -> WorldHeightMap {
        assert!(m_data.len() == (m_width * m_height) as usize);
        let boundary = ICoord2D { x: m_width - 2 * m_borderSize, y: m_height - 2 * m_borderSize };
        let mut map = WorldHeightMap { m_width, m_height, m_borderSize, m_boundaries: vec![boundary], m_data, ..Default::default() };
        map.roomForCliffs();
        map
    }
    /// A level ground of so many cells
    pub fn flat(width: i32, height: i32, level: u8) -> WorldHeightMap {
        let border = 2;
        let (width, height) = (width + 2 * border, height + 2 * border);
        Self::of(width, height, border, vec![level; (width * height) as usize])
    }
    fn roomForCliffs(&mut self) {
        // Note - we have one less cell than the width & height. But for paranoia, allocate extra row. jba.
        self.m_flipStateWidth = (self.m_width + 7) / 8;
        self.m_cellCliffState = vec![0; (self.m_flipStateWidth * self.m_height) as usize]
    }

    // ---- from the map's file

    /// ParseHeightMapData
    pub fn parseHeights(&mut self, file: &mut DataChunkInput, info: &DataChunkInfo) -> formats::datachunk::Result<bool> {
        (self.m_width, self.m_height) = (file.readInt(), file.readInt());
        self.m_borderSize = if info.version >= 3 { file.readInt() } else { 0 };
        let isSize = |length: i32| (1..=MAX_MAP_DIMENSION).contains(&length);
        let isBorder = |length: i32| (0..=(length - 1) / 2).contains(&self.m_borderSize);
        let (width, height) = (self.m_width, self.m_height);
        if !isSize(width) || !isSize(height) || !isBorder(width) || !isBorder(height) || width as i64 * height as i64 > MAX_MAP_AREA {
            return Err(CorruptFile);
        }
        self.m_boundaries = if info.version >= 4 {
            let numBorders = file.readInt();
            (0..numBorders).map_while(|_| (!file.atEndOfFile()).then(|| ICoord2D { x: file.readInt(), y: file.readInt() })).collect()
        } else {
            vec![ICoord2D { x: width - 2 * self.m_borderSize, y: height - 2 * self.m_borderSize }]
        };
        if !self.m_boundaries.iter().all(isBoundary) {
            return Err(CorruptFile);
        }
        let size = file.readInt();
        if size != width * height {
            return Err(CorruptFile);
        }
        self.m_data = file.readArrayOfBytes(size as usize).to_vec();
        self.m_data.resize(size as usize, 0);
        self.roomForCliffs();
        if info.version == 1 {
            self.halve()
        }
        Ok(true)
    }
    /// A map of the first version has a point each 5: every second one of them is left.
    fn halve(&mut self) {
        let (newWidth, newHeight) = ((self.m_width + 1) / 2, (self.m_height + 1) / 2);
        let point = |i: i32| self.m_data[(2 * (i / newWidth) * self.m_width + 2 * (i % newWidth)) as usize];
        self.m_data = (0..newWidth * newHeight).map(point).collect();
        (self.m_width, self.m_height) = (newWidth, newHeight);
        self.roomForCliffs()
    }
    /// Of ParseBlendTileData what the logic asks: the cliffs. All before them are tiles.
    pub fn parseCliffs(&mut self, file: &mut DataChunkInput, info: &DataChunkInfo) -> formats::datachunk::Result<bool> {
        let size = file.readInt() as usize;
        if size != self.m_data.len() && info.version != 1 || self.m_data.is_empty() {
            return Err(CorruptFile);
        }
        // Tiles and blended tiles, a third layer of them, and how the pictures of steep places lie
        let layers = 2 + (info.version >= 6) as usize + (info.version >= 5) as usize;
        file.readArrayOfBytes(size.saturating_mul(2 * layers));
        if info.version < 7 {
            self.initCliffFlagsFromHeights();
            return Ok(true);
        }
        // In version 7 the rows were written with a length that is wrong. jba. [4/3/2003]
        let inFile = if info.version == 7 { (self.m_width + 1) / 8 } else { self.m_flipStateWidth } as usize;
        let data = file.readArrayOfBytes(inFile * self.m_height as usize);
        for (row, from) in self.m_cellCliffState.chunks_exact_mut(self.m_flipStateWidth as usize).zip(data.chunks(inFile.max(1))) {
            row[..from.len()].copy_from_slice(from)
        }
        Ok(true)
    }
    pub fn initCliffFlagsFromHeights(&mut self) {
        for y in 0..self.m_height - 1 {
            for x in 0..self.m_width - 1 {
                let corners = [(x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)].map(|(x, y)| self.getHeight(x, y) as Real * MAP_HEIGHT_SCALE);
                let least = corners.into_iter().fold(corners[0], |least, z| if least > z { z } else { least });
                let most = corners.into_iter().fold(corners[0], |most, z| if most < z { z } else { most });
                let (at, bit) = ((y * self.m_flipStateWidth + (x >> 3)) as usize, 1 << (x & 7));
                if most - least > PATHFIND_CLIFF_SLOPE_LIMIT_F { self.m_cellCliffState[at] |= bit } else { self.m_cellCliffState[at] &= !bit }
            }
        }
    }

    // ---- by the numbers of points, with the border

    pub fn getHeight(&self, x: i32, y: i32) -> u8 {
        usize::try_from(y * self.m_width + x).ok().and_then(|at| self.m_data.get(at)).copied().unwrap_or(0)
    }
    pub fn setRawHeight(&mut self, x: i32, y: i32, height: u8) {
        if let Some(at) = usize::try_from(y * self.m_width + x).ok().and_then(|at| self.m_data.get_mut(at)) {
            *at = height
        }
    }
    pub fn getCliffState(&self, x: i32, y: i32) -> bool {
        let isThere = x >= 0 && y >= 0 && x < self.m_width && y < self.m_height;
        isThere && self.m_cellCliffState[(y * self.m_flipStateWidth + (x >> 3)) as usize] & 1 << (x & 7) != 0
    }
    fn getClipHeight(&self, x: i32, y: i32) -> Real {
        self.m_data[(x.clamp(0, self.m_width - 1) + y.clamp(0, self.m_height - 1) * self.m_width) as usize] as Real
    }

    // ---- by places in the world

    /// The cell of a place, one on the map in any case
    fn clampCell(&self, at: Real, extent: i32) -> i32 {
        (toInt(at / MAP_XY_FACTOR) + self.m_borderSize).max(0).min(extent - 2)
    }
    /// Returns true if the cell containing the point is a cliff cell
    pub fn isCliffCell(&self, x: Real, y: Real) -> bool {
        self.getCliffState(self.clampCell(x, self.m_width), self.clampCell(y, self.m_height))
    }

    /// The triangle on which a place lies: the point to the south-west of it, and how far it is from there. None where the map ends.
    #[inline(always)]
    fn triangle(&self, x: Real, y: Real) -> Result<(usize, Real, Real), Real> {
        let (xdiv, ydiv) = (x * MAP_XY_FACTOR_INV, y * MAP_XY_FACTOR_INV);
        let (ixf, iyf) = (fast_float_floor(xdiv), fast_float_floor(ydiv));
        let (ix, iy) = (toInt(ixf).wrapping_add(self.m_borderSize), toInt(iyf).wrapping_add(self.m_borderSize));
        // Check for extent-3, not extent-1: we go into the next row/column of data for smoothed triangle points, so extent-1 goes off the end...
        if ix > self.m_width - 3 || iy > self.m_height - 3 || iy < 1 || ix < 1 {
            return Err(self.getClipHeight(ix, iy) * MAP_HEIGHT_SCALE);
        }
        Ok(((ix + iy * self.m_width) as usize, xdiv - ixf, ydiv - iyf))
    }
    /// getHeightMapHeight
    #[inline]
    pub fn getGroundHeight(&self, x: Real, y: Real) -> Real {
        let (at, fx, fy) = match self.triangle(x, y) {
            Ok(triangle) => triangle,
            Err(height) => return height,
        };
        //	3-----2
        //  |    /|
        //  |  /  |
        //	|/    |
        //  0-----1
        let width = self.m_width as usize;
        let p = |at: usize| self.m_data[at] as Real;
        let (p0, p2) = (p(at), p(at + width + 1));
        if fy > fx {
            let p3 = p(at + width);
            (p3 + (1.0 - fy) * (p0 - p3) + fx * (p2 - p3)) * MAP_HEIGHT_SCALE
        } else {
            let p1 = p(at + 1);
            (p1 + fy * (p2 - p1) + (1.0 - fx) * (p0 - p1)) * MAP_HEIGHT_SCALE
        }
    }
    /// The normal there, smoothed by the points around. Off the map it points up.
    pub fn getNormal(&self, x: Real, y: Real) -> Coord3D {
        let Ok((at, fx, fy)) = self.triangle(x, y) else { return Coord3D { x: 0.0, y: 0.0, z: 1.0 } };
        //		9		  8
        //
        //10	3-----2		7
        //	  |    /|
        //	  |  /  |
        //		|/    |
        //11	0-----1		6
        //
        //		4			5
        let width = self.m_width as usize;
        let p = |at: usize| self.m_data[at] as Real;
        let (d0, d1, d2, d3) = (p(at), p(at + 1), p(at + width + 1), p(at + width));
        let (d4, d5, d6, d7) = (p(at - width), p(at - width + 1), p(at + 2), p(at + width + 2));
        let (d8, d9, d11) = (p(at + 2 * width + 1), p(at + 2 * width), p(at - 1));
        // 10, left of 3, is not used: the C++ takes d6-d0 twice.
        let (x0, x1, x2, x3) = (d1 - d11, d6 - d0, d7 - d3, d6 - d0);
        let (y0, y1, y2, y3) = (d3 - d4, d2 - d5, d8 - d1, d9 - d0);
        // Interpolate to get the smoothed valued. The C++ counts 1 - fy as a double.
        let between = |a: Real, b: Real, c: Real, d: Real| {
            let (left, right) = (a * (1.0 - fx) + fx * d, b * (1.0 - fx) + fx * c);
            (left as f64 * (1.0 - fy as f64) + (fy * right) as f64) as Real
        };
        let step = (2.0 * MAP_XY_FACTOR as f64 / MAP_HEIGHT_SCALE as f64) as Real;
        let l2r = Vector3 { X: step, Y: 0.0, Z: between(x0, x1, x2, x3) };
        let n2f = Vector3 { X: 0.0, Y: step, Z: between(y0, y1, y2, y3) };
        let normal = Vector3::Normalized_Cross_Product(&l2r, &n2f);
        Coord3D { x: normal.X, y: normal.Y, z: normal.Z }
    }

    /// Whether the ground lets one look from one place to the other. This is WAY faster, though not quite as accurate... (srj)
    pub fn isClearLineOfSight(&self, pos: &Coord3D, posOther: &Coord3D) -> bool {
        let cell = |at: Real| REAL_TO_INT_FLOOR(at * MAP_XY_FACTOR_INV).wrapping_add(self.m_borderSize);
        let (start, end) = ((cell(pos.x), cell(pos.y)), (cell(posOther.x), cell(posOther.y)));
        let (delta_x, delta_y) = ((end.0 - start.0).abs(), (end.1 - start.1).abs());
        let (sign_x, sign_y) = (if end.0 >= start.0 { 1 } else { -1 }, if end.1 >= start.1 { 1 } else { -1 });
        // The longer side goes on with each cell, and the other one when its part has come together.
        let isWide = delta_x >= delta_y;
        let (den, numadd) = if isWide { (delta_x, delta_y) } else { (delta_y, delta_x) };
        let (always, sometimes) = if isWide { ((sign_x, 0), (0, sign_y)) } else { ((0, sign_y), (sign_x, 0)) };
        let (mut x, mut y, mut num) = (start.0, start.1, den / 2);
        let mut z = pos.z;
        let zinc = (posOther.z - z) * (1.0 / den as Real);
        let width = self.m_width as usize;
        for _ in 0..den {
            if x < 0 || y < 0 || x >= self.m_width - 1 || y >= self.m_height - 1 {
                // once we go off the map, we're done
                return true;
            }
            let at = x as usize + y as usize * width;
            let highest = self.m_data[at].max(self.m_data[at + 1]).max(self.m_data[at + width]).max(self.m_data[at + width + 1]);
            // if terrainHeight > z, we can't see, so punt. add a little fudge to account for slop.
            const LOS_FUDGE: Real = 0.5;
            if highest as Real * MAP_HEIGHT_SCALE > z + LOS_FUDGE {
                return false;
            }
            // we're above the max height of the terrain and still looking up, so we're done.
            if z >= 255.0 * MAP_HEIGHT_SCALE && zinc > 0.0 {
                return true;
            }
            z += zinc;
            num += numadd;
            if num >= den {
                num -= den;
                (x, y) = (x + sometimes.0, y + sometimes.1)
            }
            (x, y) = (x + always.0, y + always.1)
        }
        true
    }
}
