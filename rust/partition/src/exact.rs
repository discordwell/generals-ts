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

//! Translated to Rust and changed: of PartitionManager.cpp what the exact order needs: for each cell who touches it and who came first, who has moved, and which pairs may touch. PartitionData, CellAndObjectIntersection, PartitionContactList.

use crate::cells::{Cells, NONE, Rings};
use crate::{PartitionManager, Shape, collidesWith};
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, REAL_TO_INT_CEIL, sqr};
use math::trig::{Cos, Sin};
use math::wwmath::WWMath;
use object::*;
use std::collections::BTreeSet;
use std::sync::atomic::AtomicU32;
use world::World;

fields! {
    /// PartitionData
    #[derive(Clone)]
    pub struct PartitionData, state {
        /// The cells that it touches
        m_coiArray: Vec<u32>, state;
        m_coiArrayCount: u32, state;
        /// PartitionData_DirtyStatus
        m_dirtyStatus: u8, state;
        m_isInListDirtyModules: bool, state;
        /// The last cell I thought my center was in.
        m_lastCell: u32 = NONE, state;
        /// Where it stood and how when it was looked at last
        m_lastPos: Coord3D, state;
        m_lastAngle: Real, state;
    }
}

#[derive(Default)]
pub struct Lists {
    pub rings: Rings,
    /// For each cell who touches it. Whoever has come last stands last here, and is the first in the original's list.
    pub inCell: Vec<Vec<Obj>>,
    /// By the places of the rows of objects
    of: Vec<PartitionData>,
    pub doneFlag: Vec<AtomicU32>,
    pub iterFlag: AtomicU32,
    /// How many touch a cell at all
    pub touching: u32,
    /// Those who have moved; the original's list begins with the last one. Who is taken out leaves a gap.
    m_dirtyModules: Vec<Option<Obj>>,
    /// m_moduleList: everybody who is here; the original's list begins with the last one.
    pub all: Vec<Obj>,
}
impl Lists {
    pub fn new(cells: &Cells) -> Lists {
        Lists { rings: Rings::new(cells), inCell: vec![Vec::new(); cells.count()], ..Default::default() }
    }
    pub fn room(&mut self, count: usize) {
        self.of.resize_with(count, PartitionData::default);
        self.doneFlag.resize_with(count, AtomicU32::default)
    }
    /// The cells that it touches
    pub fn cellsOf(&self, it: Obj) -> &[u32] {
        &self.of[it.place()].m_coiArray
    }
    fn removeAllTouchedCells(&mut self, it: Obj) {
        let cells = std::mem::take(&mut self.of[it.place()].m_coiArray);
        self.touching -= !cells.is_empty() as u32;
        for cell in &cells {
            self.inCell[*cell as usize].retain(|other| *other != it)
        }
    }
    fn removeFromDirtyModules(&mut self, it: Obj) {
        let data = &mut self.of[it.place()];
        data.m_dirtyStatus = PartitionData_DirtyStatus::NOT_DIRTY.0 as u8;
        if std::mem::take(&mut data.m_isInListDirtyModules)
            && let Some(entry) = self.m_dirtyModules.iter_mut().rev().find(|entry| **entry == Some(it))
        {
            *entry = None
        }
    }
    /// The next one, with its status
    pub fn takeDirty(&mut self) -> Option<(Obj, u8)> {
        let it = loop {
            if let Some(it) = self.m_dirtyModules.pop()? {
                break it;
            }
        };
        let data = &mut self.of[it.place()];
        data.m_isInListDirtyModules = false;
        Some((it, std::mem::take(&mut data.m_dirtyStatus)))
    }
}
/// The lists are chance, so to go on exactly they are handed over as they are.
impl xfer::State for Lists {
    fn put(&self, to: &mut Vec<u8>) {
        self.inCell.put(to);
        self.of.put(to);
        self.m_dirtyModules.put(to);
        self.all.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.inCell.take(from)?;
        self.of.take(from)?;
        self.m_dirtyModules.take(from)?;
        self.all.take(from)?;
        self.doneFlag.clear();
        self.doneFlag.resize_with(self.of.len(), AtomicU32::default);
        self.touching = self.of.iter().filter(|data| !data.m_coiArray.is_empty()).count() as u32;
        Ok(())
    }
}

impl PartitionManager {
    pub(crate) fn touchesCell(&self, it: Obj) -> bool {
        self.lists.of.get(it.place()).is_some_and(|data| !data.m_coiArray.is_empty())
    }

    fn calcMaxCoiForObject(&self, geom: &GeometryInfo) -> u32 {
        // The C++ lacks a break behind its case for spheres and cylinders, so that they are counted like a box.
        let diagonal = WWMath::Sqrtf(geom.m_majorRadius * geom.m_majorRadius + geom.m_minorRadius * geom.m_minorRadius);
        let cells = self.cells.worldToCellDist(diagonal * 2.0) + 1;
        cells.wrapping_mul(cells).max(4) as u32
    }

    /// The cells that a shape touches, in the order in which it enters them, and not more than there is room for.
    pub fn cellsOf(&self, at: &Shape, isSmall: bool, room: u32) -> Vec<u32> {
        let mut touched = Vec::new();
        let (x, y) = (at.position.x, at.position.y);
        let mut enter = |cell: (i32, i32)| {
            if let Some(cell) = self.cells.at(cell)
                && touched.len() < room as usize
                && !touched.contains(&cell)
            {
                touched.push(cell)
            }
        };
        if isSmall {
            cellsOfSmall(&self.cells, &at.position, at.major, enter)
        } else if at.kind == GeometryType::GEOMETRY_BOX {
            self.doRectFill(at, enter)
        } else {
            // doCircleFill
            let (cellCenterX, cellCenterY) = self.cells.worldToCell(x, y);
            let cellRadius = self.cells.worldToCellDist(at.major).max(1);
            let mut line = |half: i32, y: i32| (cellCenterX - half..=cellCenterX + half).for_each(|x| enter((x, cellCenterY + y)));
            let (mut y, mut dec) = (cellRadius - 1, 3 - 2 * cellRadius);
            for x in 0..cellRadius {
                line(x, y);
                line(x, -y);
                line(y, x);
                line(y, -x);
                if dec >= 0 {
                    dec += (1 - y) << 2;
                    y -= 1
                }
                dec += (x << 2) + 6
            }
        }
        touched
    }
    fn doRectFill(&self, at: &Shape, mut enter: impl FnMut((i32, i32))) {
        let (c, s) = (Cos(at.angle), Sin(at.angle));
        // in theory, should be getCellSize() exactly, but needs to be smaller to avoid aliasing problems
        let stepSize = self.cells.m_cellSize * 0.5;
        let (ydx, ydy, xdx, xdy) = (s * stepSize, -c * stepSize, c * stepSize, s * stepSize);
        let stepSizeInvTimes2 = 2.0 * (1.0 / stepSize);
        let (numStepsX, numStepsY) = (REAL_TO_INT_CEIL(at.major * stepSizeInvTimes2), REAL_TO_INT_CEIL(at.minor * stepSizeInvTimes2));
        let mut tl_x = at.position.x - at.major * c - at.minor * s;
        let mut tl_y = at.position.y + at.minor * c - at.major * s;
        for _ in 0..numStepsY {
            let (mut x, mut y) = (tl_x, tl_y);
            for _ in 0..numStepsX {
                // might be off the edge
                enter(self.cells.worldToCell(x, y));
                (x, y) = (x + xdx, y + xdy)
            }
            (tl_x, tl_y) = (tl_x + ydx, tl_y + ydy)
        }
    }
}

/// doSmallFill
pub fn cellsOfSmall(cells: &Cells, pos: &Coord3D, radius: Real, mut enter: impl FnMut((i32, i32))) {
    let half = cells.m_cellSize * 0.5;
    let radius = if radius > half { half } else { radius };
    let ((x1, y1), (x2, y2)) = (cells.worldToCell(pos.x - radius, pos.y - radius), cells.worldToCell(pos.x + radius, pos.y + radius));
    for x in x1..=x2 {
        for y in y1..=y2 {
            enter((x, y))
        }
    }
}

/// PartitionData::attachToObject
pub fn attach(w: &mut Now, it: Obj) {
    let p = w.the::<PartitionManager>();
    let m_coiArrayCount = p.calcMaxCoiForObject(&w[it].m_geometryInfo);
    let data = PartitionData { m_coiArrayCount, m_lastPos: *w[it].getPosition(), m_lastAngle: w[it].getOrientation(), ..Default::default() };
    let lists = &mut w.the_mut::<PartitionManager>().lists;
    lists.of[it.place()] = data;
    lists.all.push(it);
    makeDirty(w, it, true)
}
/// PartitionData::detachFromObject
pub fn detach(w: &mut Now, it: Obj) {
    let lists = &mut w.the_mut::<PartitionManager>().lists;
    lists.removeAllTouchedCells(it);
    lists.removeFromDirtyModules(it);
    lists.all.retain(|other| *other != it);
    w.the_mut::<PartitionManager>().contacts.leave(it)
}
/// PartitionData::makeDirty: marks it as needing recalcing during next update phase: the cells that it touches and collisions, or only collisions.
pub fn makeDirty(w: &mut Now, it: Obj, needToUpdateCells: bool) {
    let p = w.the_mut::<PartitionManager>();
    if !p.isRegistered(it) {
        return;
    }
    let data = &mut p.lists.of[it.place()];
    let isIn = std::mem::replace(&mut data.m_isInListDirtyModules, true);
    if needToUpdateCells {
        // If I am in the list already, I may be in there for a half update, so if my needs have increased I'll upgrade what I want.
        data.m_dirtyStatus = PartitionData_DirtyStatus::NEED_CELL_UPDATE_AND_COLLISION_CHECK.0 as u8
    } else if !isIn && data.m_dirtyStatus == 0 {
        data.m_dirtyStatus = PartitionData_DirtyStatus::NEED_COLLISION_CHECK.0 as u8
    }
    if !isIn {
        p.lists.m_dirtyModules.push(Some(it))
    }
}
/// isPosDifferent and isAngleDifferent: this is necessary because PhysicsBehavior may generate tiny changes even when "standing still", due to roundoff errors. Of who is not on the map nobody has noted where he was.
pub fn hasMoved(w: &W, it: Obj) -> (bool, bool) {
    const THRESH: Real = 0.01; // in radians, this is approx 1/2 degree.
    let p = w.the::<PartitionManager>();
    if !p.isRegistered(it) {
        return (true, true);
    }
    let (pos, data) = (w[it].getPosition(), &p.lists.of[it.place()]);
    let was = data.m_lastPos;
    let isDifferent = |(a, b): (Real, Real)| (a - b).abs() > THRESH;
    ([(pos.x, was.x), (pos.y, was.y), (pos.z, was.z)].into_iter().any(isDifferent), isDifferent((w[it].getOrientation(), data.m_lastAngle)))
}
/// Of Object::reactToTransformChange: whoever stands and looks as before is not looked at again.
pub fn moved(w: &mut Now, it: Obj) {
    let (posDiff, angDiff) = hasMoved(w, it);
    let (pos, angle) = (*w[it].getPosition(), w[it].getOrientation());
    let p = w.the_mut::<PartitionManager>();
    if p.isRegistered(it) {
        (p.lists.of[it.place()].m_lastPos, p.lists.of[it.place()].m_lastAngle) = (pos, angle);
        if posDiff || angDiff {
            makeDirty(w, it, true)
        }
    }
}

/// PartitionData::updateCellsTouched
fn updateCellsTouched(w: &mut World, it: Obj) {
    let shape = Shape::of(&w[it]);
    let isSmall = w[it].m_geometryInfo.m_isSmall;
    let p = w.the_mut::<PartitionManager>();
    p.lists.removeAllTouchedCells(it);
    let cells = p.cellsOf(&shape, isSmall, p.lists.of[it.place()].m_coiArrayCount);
    cells.iter().for_each(|cell| p.lists.inCell[*cell as usize].push(it));
    p.lists.touching += !cells.is_empty() as u32;
    p.sight.touch(it, &cells);
    p.lists.of[it.place()].m_coiArray = cells;

    let currentCell = p.cells.at(p.cells.worldToCell(shape.position.x, shape.position.y)).unwrap_or(NONE);
    if std::mem::replace(&mut p.lists.of[it.place()].m_lastCell, currentCell) != currentCell {
        // To not expose PartitionCells, he will think in terms of points.
        w.now(it, |w| Object_onPartitionCellChange(w, it))
    }
}

/// PartitionData::addPossibleCollisions: with all who are in one of its cells, the newest first. Each pair is noted once, whoever has brought it.
fn addPossibleCollisions(p: &PartitionManager, it: Obj, pairs: &mut Vec<Option<(Obj, Obj)>>, known: &mut BTreeSet<(u32, u32)>) {
    if p.standing[it.place()].isGhost {
        return;
    }
    for cell in &p.lists.of[it.place()].m_coiArray {
        for &that in p.lists.inCell[*cell as usize].iter().rev() {
            if that != it && !p.standing[that.place()].isGhost && known.insert((it.bits().min(that.bits()), it.bits().max(that.bits()))) {
                pairs.push(Some((it, that)))
            }
        }
    }
}

/// PartitionManager::update. `hear` is what whoever touches somebody else does: with the one whose turn it is as the first of the two.
pub fn update(w: &mut World, mut hear: impl FnMut(&mut Now, Obj, &crate::Contact)) {
    let mut known = BTreeSet::new();
    while let Some((dirty, status)) = w.the_mut::<PartitionManager>().lists.takeDirty() {
        if status == PartitionData_DirtyStatus::NEED_CELL_UPDATE_AND_COLLISION_CHECK.0 as u8 {
            updateCellsTouched(w, dirty)
        }
        let isFixed = w.the::<PartitionManager>().home[dirty.place()] as usize >= crate::SETS / 2;
        if !isFixed {
            let mut pairs = std::mem::take(&mut w.the_mut::<PartitionManager>().contacts.exact);
            addPossibleCollisions(w.the(), dirty, &mut pairs, &mut known);
            w.the_mut::<PartitionManager>().contacts.exact = pairs
        }
    }
    // processContactList: the C++ puts each new pair before the others. A collision can take somebody off the map, and then his pairs are gone.
    while let Some(pair) = w.the_mut::<PartitionManager>().contacts.exact.pop() {
        let Some((obj, other)) = pair else { continue };
        // we know that their partitions overlap; determine if they REALLY collide before proceeding...
        let Some(contact) = touch(w, obj, other) else { continue };
        let isSolid = |w: &World, it: Obj| !w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_NO_COLLISIONS);
        if !isSolid(w, obj) || !isSolid(w, other) {
            continue;
        }
        w.now(obj, |w| {
            w.note(|w| format!("c {} {}", w.number(obj), w.number(other)));
            hear(w, other, &contact)
        });
        // Before checking the "other" case, make sure that the previous collision didn't absorb him.
        if !w[obj].isDestroyed() && !w[other].isDestroyed() {
            w.now(other, |w| hear(w, obj, &contact.flipped()))
        }
        // NOTE: it is VERY IMPORTANT (for performance reasons) to not re-dirty immobile things.
        for it in [obj, other] {
            let p = w.the::<PartitionManager>();
            if !w[it].isDestroyed() && p.isRegistered(it) && (p.home[it.place()] as usize) < crate::SETS / 2 {
                w.now(it, |w| makeDirty(w, it, false))
            }
        }
    }
}
/// PartitionData::collidesWith. Most of those that share a cell are too far from each other for any of its tests.
fn touch(w: &World, a: Obj, b: Obj) -> Option<crate::Contact> {
    let (one, two) = (&w[a], &w[b]);
    let reach = Shape::reach(&one.m_geometryInfo) + Shape::reach(&two.m_geometryInfo) + 1.0;
    let (from, to) = (one.getPosition(), two.getPosition());
    if sqr(from.x - to.x) + sqr(from.y - to.y) > reach * reach { None } else { collidesWith(&Shape::of(one), &Shape::of(two)) }
}

/// The cells of all, without a collision
pub fn settle(w: &mut World) {
    let dirty = w.the::<PartitionManager>().lists.m_dirtyModules.clone();
    dirty.into_iter().rev().flatten().for_each(|it| updateCellsTouched(w, it))
}
