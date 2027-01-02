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

//! Translated to Rust and changed: of PartitionManager.cpp what its cells know of the ground and of what stands there: how high it is below a shot, where the enemy has most, and what becomes of them when the map grows.

use crate::areas::OFF_MAP;
use crate::cells::Cells;
use crate::{PartitionManager, registerObject, unRegisterObject};
use ground::TerrainLogic;
use math::basetype::{Coord3D, REAL_TO_UNSIGNEDINT, Region3D};
use math::wwmath::WWMath;
use object::*;
use std::collections::VecDeque;

/// Resolution of height map in world coords
const MAP_XY_FACTOR: Real = 10.0;
const HUGE_DIST: Real = 1_000_000.0;

/// m_hiTerrainZ of each cell, as the ground was when the map was loaded: also of the cells that only a later and larger map has
#[derive(Clone, Default)]
pub struct Highest {
    width: i32,
    of: Vec<Real>,
}
impl Highest {
    /// calcHeights
    pub fn of(ground: &TerrainLogic, cellSize: Real) -> Highest {
        let cells = Cells::new(ground.getMaximumPathfindExtent(), cellSize);
        let steps = WWMath::Ceilf(cells.m_cellSize / MAP_XY_FACTOR) as i32;
        let (step, lo) = (cells.m_cellSize / steps as Real, &cells.m_worldExtents.lo);
        let mut of = vec![-HUGE_DIST; cells.count()];
        // Two cells share what lies between them. Inside of a cell it is the same one twice.
        let cellsAt = |at: i32| [at / steps, (at - 1).div_euclid(steps)];
        for row in 0..cells.m_cellCountY * steps + 1 {
            for column in 0..cells.m_cellCountX * steps + 1 {
                let height = ground.m_map.getGroundHeight(lo.x + column as Real * step, lo.y + row as Real * step);
                for (x, y) in cellsAt(column).into_iter().flat_map(|x| cellsAt(row).map(|y| (x, y))) {
                    if let Some(cell) = cells.at((x, y)) {
                        let highest = &mut of[cell as usize];
                        if height > *highest {
                            *highest = height
                        }
                    }
                }
            }
        }
        Highest { width: cells.m_cellCountX, of }
    }
}

impl PartitionManager {
    /// With the heights of a map below it
    pub fn on(ground: &TerrainLogic, cellSize: Real, exact: bool) -> PartitionManager {
        PartitionManager { highest: Highest::of(ground, cellSize), ..Self::new(ground.getExtent(), cellSize, exact) }
    }
    /// estimateTerrainExtremesAlongLine: the highest ground on the way. None when none of it is on the map.
    pub fn highestTerrainAlongLine(&self, pos: &Coord3D, posOther: &Coord3D) -> Option<Real> {
        let mut most = None::<Real>;
        self.iterateCellsAlongLine(pos, posOther, |(x, y)| {
            let height = self.highest.of.get((y * self.highest.width + x) as usize).copied().unwrap_or(0.0);
            if most.is_none_or(|most| height > most) {
                most = Some(height)
            }
        });
        most
    }
    fn iterateCellsAlongLine(&self, pos: &Coord3D, posOther: &Coord3D, mut each: impl FnMut((i32, i32))) {
        let ((mut x, mut y), (endX, endY)) = (self.cells.worldToCell(pos.x, pos.y), self.cells.worldToCell(posOther.x, posOther.y));
        let (deltaX, deltaY) = ((endX - x).abs(), (endY - y).abs());
        let (stepX, stepY) = (if endX >= x { 1 } else { -1 }, if endY >= y { 1 } else { -1 });
        // There is at least one x-value for every y-value, or the other way round.
        let isWide = deltaX >= deltaY;
        let (den, numadd) = if isWide { (deltaX, deltaY) } else { (deltaY, deltaX) };
        let mut num = den >> 1;
        for _ in 0..=den {
            if self.cells.at((x, y)).is_some() {
                each((x, y))
            }
            num += numadd; // Increase the numerator by the top of the fraction
            let isOver = num >= den;
            if isOver {
                num -= den
            }
            if isWide || isOver {
                x += stepX
            }
            if !isWide || isOver {
                y += stepY
            }
        }
    }
}

// ---- where somebody has most

/// m_cashValue of each cell, summed over the enemies of a player. The original keeps these sums up with every step of everybody; here they are added up when somebody asks, which is seldom.
fn valuesOfEnemies(w: &Now, player: u8) -> Vec<u32> {
    let (cells, enemies) = (&w.the::<PartitionManager>().cells, w.the::<PlayerList>().m_enemies[player as usize]);
    let mut values = vec![0u32; cells.count()];
    for more in w.all::<ObjectMore>() {
        let SightingInfo { m_where, m_howFar, m_forWhom, m_data } = w[more].m_partitionLastValue;
        if (m_forWhom & enemies).isEmpty() {
            continue;
        }
        let (centerX, centerY) = cells.worldToCell(m_where.x, m_where.y);
        let radius = (cells.worldToCellDist(m_howFar).max(1) + 1) as Real;
        cells.circleCells(m_where.x, m_where.y, m_howFar, |row| {
            for cell in row {
                let (x, y) = cells.xy(cell as u32);
                let (dx, dy) = ((x - centerX) as f64, (y - centerY) as f64);
                let distance = WWMath::Sqrt_double(dx * dx + dy * dy) as Real;
                // It grows weaker towards the edge, where it is not nothing yet.
                let mulVal = 1.0 - distance / radius;
                values[cell] = values[cell].wrapping_add(REAL_TO_UNSIGNEDINT(m_data as Real * mulVal))
            }
        })
    }
    values
}
/// The corner of a cell, as the original gives it
fn cornerOf(cells: &Cells, cell: usize) -> Coord3D {
    let (x, y) = cells.xy(cell as u32);
    Coord3D { x: x as Real * cells.m_cellSize, y: y as Real * cells.m_cellSize, z: 0.0 }
}
/// getMostValuableLocation: where the enemies of a player have most. None when he has no enemies
pub fn getMostValuableLocation(w: &mut Now, player: u8) -> Option<Coord3D> {
    if w.the::<PlayerList>().m_enemies[player as usize].isEmpty() {
        return None;
    }
    let values = valuesOfEnemies(w, player);
    let most = (0..values.len()).rev().max_by_key(|cell| values[*cell] as i32)?;
    Some(cornerOf(&w.the::<PartitionManager>().cells, most))
}
/// getNearestGroupWithValue: the nearest cell in which his enemies have more than this
pub fn getNearestGroupWithValue(w: &mut Now, player: u8, from: &Coord3D, valueRequired: i32) -> Option<Coord3D> {
    if w.the::<PlayerList>().m_enemies[player as usize].isEmpty() {
        return None;
    }
    let (values, cells) = (valuesOfEnemies(w, player), &w.the::<PartitionManager>().cells);
    // a fault of the original, which means its parameter greaterThan
    let isGreater = valueRequired != 0;
    let isIt = |val: u32| if isGreater { val > valueRequired as u32 } else { val < valueRequired as u32 };
    let found = iterateCellsBreadthFirst(cells, from, |cell| isIt(values[cell]))?;
    Some(cornerOf(cells, found))
}
/// Left, up, right, down, using Breadth-first search
fn iterateCellsBreadthFirst(cells: &Cells, pos: &Coord3D, isIt: impl Fn(usize) -> bool) -> Option<usize> {
    let (countX, countY) = (cells.m_cellCountX, cells.m_cellCountY);
    let (mut isDone, mut cellQ) = (vec![false; cells.count()], VecDeque::new());
    let mut add = |cellQ: &mut VecDeque<usize>, cell: i32| {
        if let Some(done) = usize::try_from(cell).ok().and_then(|cell| isDone.get_mut(cell))
            && !std::mem::replace(done, true)
        {
            cellQ.push_back(cell as usize)
        }
    };
    let (mut x, mut y) = cells.worldToCell(pos.x, pos.y);
    add(&mut cellQ, y * countX + x);
    while let Some(&cell) = cellQ.front() {
        // first, add the neighbors
        if x > 0 {
            add(&mut cellQ, y * countX + x - 1)
        }
        if y > 0 {
            add(&mut cellQ, (y - 1) * countX + x)
        }
        if x + 1 < countX {
            add(&mut cellQ, y * countX + x + 1)
        }
        if y + 1 < countY {
            add(&mut cellQ, (y + 1) * countX + x)
        }
        // now process the current top.
        cellQ.pop_front();
        (x, y) = cells.xy(cell as u32);
        if isIt(cell) {
            return Some(cell);
        }
    }
    None
}

// ---- the map grows

/// TerrainLogic::setActiveBoundary: another part of the map is the whole of it from now on. Everybody knows of it what he knew before.
pub fn setActiveBoundary(w: &mut Now, newActiveBoundary: i32) {
    let ground = w.the::<TerrainLogic>();
    let Some(boundary) = usize::try_from(newActiveBoundary).ok().and_then(|at| ground.m_map.m_boundaries.get(at)) else { return };
    if newActiveBoundary as usize == ground.m_activeBoundary || boundary.x == 0 || boundary.y == 0 {
        return;
    }
    w.the_mut::<TerrainLogic>().m_activeBoundary = newActiveBoundary as usize;
    let extent: Region3D = w.the::<TerrainLogic>().getExtent();

    // The original takes all things there are, the newest first, and so those who sit inside of something can be found from then on.
    let all: Option<Vec<Obj>> = w.isExact().then(|| object::allObjects(w).collect());
    let p = w.the_mut::<PartitionManager>();
    // Can't have any lingering looks persist over the resize, so flush the queue now
    p.processPendingUndoShroudRevealQueue(u32::MAX, None);
    let fogged = p.sight.fogged();
    let here = all.unwrap_or_else(|| p.registered());
    let here: Vec<(Obj, Players)> = here.into_iter().map(|it| (it, if p.isRegistered(it) { *p.sight.everSeen(it) } else { Players::NONE })).collect();
    // Remove objects from partition manager so that any remaining cleared cells must be permanently revealed. A fault of the original that whole battles count on: what each of them thinks it has done is forgotten and not undone, so
    // what a player sees at this moment he sees for good.
    for (it, _) in &here {
        if let Some(more) = w[*it].m_more {
            let more = &mut w[more];
            (more.m_partitionLastLook, more.m_partitionRevealAllLastLook, more.m_partitionLastShroud) = Default::default();
            (more.m_partitionLastThreat, more.m_partitionLastValue) = Default::default()
        }
        unRegisterObject(w, *it)
    }
    let p = w.the_mut::<PartitionManager>();
    let (before, clear) = (p.cells.clone(), p.sight.clear.clone());
    let mut new = PartitionManager::new(extent, before.m_cellSize, p.exact);
    let seen = clear.iter().zip(&p.sight.explored).enumerate().map(|(cell, (clear, explored))| (before.xy(cell as u32), *clear, *explored));
    new.sight.beyond = seen.filter(|(at, ..)| new.cells.at(*at).is_none()).map(|((x, y), clear, explored)| (x as u32, y as u32, clear, explored)).collect();
    new.highest = std::mem::take(&mut p.highest);
    new.sight.goesOnAskingAs(&p.sight);
    new.isAnew = p.exact;
    let same = |cell: usize| before.xy(cell as u32);
    // A fault of the original that missions count on: where the new map has fewer rows only its first player keeps what he saw for good, and gets the fog back. All others find the map dark again behind a cut scene that showed it.
    let whoKeeps = if before.m_cellCountY > new.cells.m_cellCountY { Players::of(0) } else { Players(u128::MAX) };
    for (cell, players) in clear.iter().enumerate().filter(|(_, players)| !players.isEmpty()) {
        if let Some(cell) = new.cells.at(same(cell)) {
            (*players & whoKeeps).iter().for_each(|player| new.sight.seeForGood(cell as usize, player, 1))
        }
    }
    *p = new;
    let all: Vec<Obj> = here.iter().map(|it| it.0).collect();
    for (it, everSeen) in here {
        registerObject(w, it);
        *w.the_mut::<PartitionManager>().sight.everSeen(it) = everSeen;
        crate::handlePartitionCellMaintenance(w, it);
        let isIn = extent.isInRegionNoZ(w[it].getPosition());
        let status = &mut w[it].m_privateStatus;
        *status = if isIn { *status & !OFF_MAP } else { *status | OFF_MAP };
        Pathfinder_addObjectToPathfindMap(w, it)
    }
    // By the original's order nobody finds anybody until the frame is over. In the fast one a mission's first script comes in the frame in which its train looks for the cars behind it.
    if !w.isExact() {
        let mut at = vec![(0.0, 0.0); all.iter().map(|it| it.place() + 1).max().unwrap_or(0)];
        for it in &all {
            let pos = w[*it].getPosition();
            at[it.place()] = (pos.x, pos.y)
        }
        let threads = w.threads();
        w.the_mut::<PartitionManager>().fill(&threads, &at)
    }
    let p = w.the_mut::<PartitionManager>();
    for (cell, players) in fogged.into_iter().enumerate().filter(|(_, players)| !players.isEmpty()) {
        let (x, y) = same(cell);
        if let Some(cell) = p.cells.at((x, y)) {
            p.sight.know(cell as usize, players & whoKeeps)
        }
    }
}
