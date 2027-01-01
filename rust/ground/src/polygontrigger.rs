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

//! Translated to Rust and changed: PolygonTrigger.cpp: the areas of a map that scripts ask about, and its areas of water. And one map of which of them touch a cell, so that nobody asks all of a hundred.

use fields::fields;
use formats::datachunk::{CorruptFile, DataChunkInfo, DataChunkInput, Result};
use math::basetype::{Coord3D, ICoord3D, IRegion2D, RTS, Region3D};
use object::Real;
use text::AsciiString;

/// As many as the TypeScript engine takes. Maps of the game have 130.
const MOST_AREAS: i32 = 10_000;

fields! {
    #[derive(Clone)]
    pub struct PolygonTrigger, state {
        m_triggerName: AsciiString, state;
        m_triggerID: i32, state;
        m_points: Vec<ICoord3D>, state;
        /// 2D bounding box for quick checks.
        m_bounds: IRegion2D, state;
        m_radius: Real, state;
        /// Identifies the start point of the river.
        m_riverStart: i32, state;
        /// Used to specify water areas in the map.
        m_isWaterArea: bool, state;
        /// Used to specify that a water area is a river.
        m_isRiver: bool, state;
    }
}
impl PolygonTrigger {
    /// ParsePolygonTriggersDataChunk: in the order of the file, which is that of the original's list. `waterExtent` is for maps from before there were areas of water.
    pub fn parse(file: &mut DataChunkInput, info: &DataChunkInfo, waterExtent: (Real, Real), isOptimized: bool) -> Result<Vec<PolygonTrigger>> {
        let mut all = Vec::new();
        let mut maxTriggerId = 0;
        let count = file.readInt();
        if count > MOST_AREAS {
            return Err(CorruptFile);
        }
        for _ in 0..count {
            if file.atEndOfFile() {
                break;
            }
            let m_triggerName = file.readAsciiString();
            if info.version >= 4 {
                file.readAsciiString(); // the layer that the editor keeps it in
            }
            let m_triggerID = file.readInt();
            let m_isWaterArea = info.version >= 2 && file.readByte() != 0;
            let (m_isRiver, m_riverStart) = if info.version >= 3 { (file.readByte() != 0, file.readInt()) } else { (false, 0) };
            let numPoints = file.readInt();
            maxTriggerId = maxTriggerId.max(m_triggerID);
            let mut m_points = Vec::new();
            for _ in 0..numPoints {
                if file.atEndOfFile() {
                    break;
                }
                m_points.push(ICoord3D { x: file.readInt(), y: file.readInt(), z: file.readInt() })
            }
            if RTS::GENERALS() || m_points.len() >= 2 {
                all.push(PolygonTrigger { m_triggerName, m_triggerID, m_points, m_riverStart, m_isWaterArea, m_isRiver, ..Default::default() })
            }
        }
        if info.version == 1 {
            // before water areas existed, so create a default one.
            let (from, x, y) = (-300, (300.0 + waterExtent.0) as i32, (300.0 + waterExtent.1) as i32);
            let m_points = [(from, from), (x, from), (x, y), (from, y)].map(|(x, y)| ICoord3D { x, y, z: 7 }).to_vec();
            all.push(PolygonTrigger { m_triggerID: maxTriggerId, m_points, m_isWaterArea: true, ..Default::default() })
        }
        all.iter_mut().for_each(|it| it.updateBounds(isOptimized));
        Ok(all)
    }
    /// One that no map has: a square around a place, as far as `map` goes.
    pub fn square(m_triggerName: AsciiString, middle: (Real, Real), half: Real, map: &Region3D, isOptimized: bool) -> PolygonTrigger {
        let corner = |right: Real, up: Real| {
            let within = |at: Real, lo: Real, hi: Real| {
                (if at < lo {
                    lo
                } else if at > hi {
                    hi
                } else {
                    at
                }) as i32
            };
            ICoord3D { x: within(middle.0 + right * half, map.lo.x, map.hi.x), y: within(middle.1 + up * half, map.lo.y, map.hi.y), z: 0 }
        };
        let m_points = vec![corner(-1.0, -1.0), corner(1.0, -1.0), corner(1.0, 1.0), corner(-1.0, 1.0)];
        let mut it = PolygonTrigger { m_triggerName, m_points, ..Default::default() };
        it.updateBounds(isOptimized);
        it
    }
    /// updateBounds
    fn updateBounds(&mut self, isOptimized: bool) {
        const BIG_INT: i32 = 0x7ffff0;
        let (lo, hi) = (&mut self.m_bounds.lo, &mut self.m_bounds.hi);
        (lo.x, lo.y, hi.x, hi.y) = (BIG_INT, BIG_INT, -BIG_INT, -BIG_INT);
        for point in &self.m_points {
            (lo.x, lo.y) = (lo.x.min(point.x), lo.y.min(point.y));
            (hi.x, hi.y) = (hi.x.max(point.x), hi.y.max(point.y))
        }
        let halfWidth = hi.x.wrapping_sub(lo.x) as Real / 2.0;
        // + as in the original: so the radius grows with the distance from the southern edge. Computer players in the north of a large map would guard and look for supplies as far as the whole map.
        let halfHeight = if isOptimized { hi.y.wrapping_sub(lo.y) } else { hi.y.wrapping_add(lo.y) } as Real / 2.0;
        self.m_radius = (halfHeight * halfHeight + halfWidth * halfWidth).sqrt()
    }

    /// getCenterPoint, without its height: that is the ground's.
    pub fn getCenterPoint(&self) -> Coord3D {
        let (lo, hi) = (&self.m_bounds.lo, &self.m_bounds.hi);
        Coord3D { x: lo.x.wrapping_add(hi.x) as Real / 2.0, y: lo.y.wrapping_add(hi.y) as Real / 2.0, z: 0.0 }
    }
    pub fn getRadius(&self) -> Real {
        self.m_radius
    }
    /// How high the water stands: getWaterHeight of its handle
    pub fn getWaterHeight(&self) -> Real {
        self.m_points.first().map_or(0, |point| point.z) as Real
    }

    /// Only x and y count.
    pub fn pointInTrigger(&self, x: i32, y: i32) -> bool {
        let (lo, hi) = (&self.m_bounds.lo, &self.m_bounds.hi);
        if x < lo.x || y < lo.y || x > hi.x || y > hi.y {
            return false;
        }
        let mut inside = false;
        for (i, pt1) in self.m_points.iter().enumerate() {
            let pt2 = self.m_points.get(i + 1).unwrap_or(&self.m_points[0]);
            // ignore horizontal lines.
            if pt1.y == pt2.y || pt1.y < y && pt2.y < y || pt1.y >= y && pt2.y >= y || pt1.x < x && pt2.x < x {
                continue;
            }
            // Line segment crosses ray from point x->infinity.
            let (dy, dx) = (pt2.y.wrapping_sub(pt1.y), pt2.x.wrapping_sub(pt1.x));
            let intersectionX = pt1.x as Real + dx.wrapping_mul(y.wrapping_sub(pt1.y)) as Real / dy as Real;
            if intersectionX >= x as Real {
                inside = !inside
            }
        }
        inside
    }
}

/// So large are the cells of the map of areas.
const CELL: i32 = 50;
/// Which areas touch a cell, in the order of the list: and whether all of the cell lies in one. So whoever asks for a place asks only those whose edge goes through its cell.
#[derive(Clone, Default)]
pub struct Areas {
    from: (i32, i32),
    countX: i32,
    countY: i32,
    /// Where those of a cell begin in `touching`
    start: Vec<u32>,
    touching: Vec<(u16, bool)>,
    /// Where a map would need too large a table there is none, and each of these is asked for each place, as in the original.
    asked: Vec<u16>,
}
impl Areas {
    pub fn new(all: &[PolygonTrigger], isWanted: impl Fn(&PolygonTrigger) -> bool) -> Areas {
        let wanted: Vec<(u16, &PolygonTrigger)> = all.iter().enumerate().filter(|(_, it)| isWanted(it)).map(|(i, it)| (i as u16, it)).collect();
        let Some(bounds) = wanted.iter().map(|(_, it)| it.m_bounds).reduce(|a, b| {
            let mut all = a;
            all.uniteWith(&b.lo);
            all.uniteWith(&b.hi);
            all
        }) else {
            return Areas::default();
        };
        // No map goes farther. An area may.
        const MOST: i32 = 100_000;
        let (lo, hi) = ((bounds.lo.x.max(-MOST), bounds.lo.y.max(-MOST)), (bounds.hi.x.min(MOST), bounds.hi.y.min(MOST)));
        let mut areas =
            Areas { from: lo, countX: (hi.0 - lo.0).max(0) / CELL + 1, countY: (hi.1 - lo.1).max(0) / CELL + 1, start: vec![0], ..Default::default() };
        // Our largest map needs a tenth of the steps and a hundredth of the places.
        const MOST_STEPS: usize = 1 << 30;
        const MOST_TOUCHING: usize = 1 << 24;
        let everybody = || Areas { asked: wanted.iter().map(|(i, _)| *i).collect(), ..Default::default() };
        let points: usize = wanted.iter().map(|(_, it)| it.m_points.len() + 1).sum();
        if points > MOST_STEPS / (areas.countX as usize * areas.countY as usize) {
            return everybody();
        }
        for y in 0..areas.countY {
            for x in 0..areas.countX {
                let (x1, y1) = (lo.0 + x * CELL, lo.1 + y * CELL);
                for (i, it) in &wanted {
                    match it.covers(x1, y1) {
                        Some(false) => {}
                        whole => areas.touching.push((*i, whole.is_some())),
                    }
                }
                areas.start.push(areas.touching.len() as u32)
            }
            if areas.touching.len() > MOST_TOUCHING {
                return everybody();
            }
        }
        areas
    }
    /// The areas in which a place lies, in the order of the list
    #[inline]
    pub fn at<'a>(&'a self, all: &'a [PolygonTrigger], x: i32, y: i32) -> impl Iterator<Item = usize> + 'a {
        let (cx, cy) = (x.wrapping_sub(self.from.0).div_euclid(CELL), y.wrapping_sub(self.from.1).div_euclid(CELL));
        let isThere = cx >= 0 && cy >= 0 && cx < self.countX && cy < self.countY;
        let cell = if isThere { (cy * self.countX + cx) as usize } else { 0 };
        let span = if isThere { self.start[cell] as usize..self.start[cell + 1] as usize } else { 0..0 };
        let sure = self.touching[span].iter().filter(move |(i, isWhole)| *isWhole || all[*i as usize].pointInTrigger(x, y)).map(|(i, _)| *i as usize);
        sure.chain(self.asked.iter().map(|i| *i as usize).filter(move |i| all[*i].pointInTrigger(x, y)))
    }
}
impl PolygonTrigger {
    /// Whether a whole cell lies inside or outside. None when an edge goes through it, or so near to it that one has to ask for each place.
    fn covers(&self, x1: i32, y1: i32) -> Option<bool> {
        let (x1, y1, x2, y2) = (x1 - 2, y1 - 2, x1 + CELL + 2, y1 + CELL + 2);
        let (lo, hi) = (&self.m_bounds.lo, &self.m_bounds.hi);
        if x2 < lo.x || y2 < lo.y || x1 > hi.x || y1 > hi.y {
            return Some(false);
        }
        let crosses = |a: &ICoord3D, b: &ICoord3D| {
            if a.x.max(b.x) < x1 || a.x.min(b.x) > x2 || a.y.max(b.y) < y1 || a.y.min(b.y) > y2 {
                return false;
            }
            // Are all corners on one side of the line?
            let side = |x: i32, y: i32| (b.x as i64 - a.x as i64) * (y as i64 - a.y as i64) - (b.y as i64 - a.y as i64) * (x as i64 - a.x as i64);
            let sides = [side(x1, y1), side(x2, y1), side(x1, y2), side(x2, y2)];
            !(sides.iter().all(|it| *it > 0) || sides.iter().all(|it| *it < 0))
        };
        let isCrossed = self.m_points.iter().enumerate().any(|(i, a)| crosses(a, self.m_points.get(i + 1).unwrap_or(&self.m_points[0])));
        if isCrossed { None } else { Some(self.pointInTrigger(x1 + 2, y1 + 2)) }
    }
}
