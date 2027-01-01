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

//! Translated to Rust and changed: of AIPathfind.cpp the queue of those who wait for a way.

use crate::goals::{self, Place};
use crate::*;
use std::collections::{BTreeMap, BTreeSet};
use world::{Sees, World};

/// Number of cells we will search pathfinding per frame, of thirty a second.
const PATHFIND_CELLS_PER_FRAME: u32 = 5000;
/// WAYS in docs/fast-order.md
const WAYS: u32 = 5;

// In the fast order, which has no limits:
/// So many search at the same time, and then it is asked whether there is time for more. The first ones of a step are few, and then it is twice as many each time: whoever stands in closed ground looks at up to 30,000 cells, and sixty-four of those
/// at once took most of a second. What is asked is how many cells they have looked at and not the clock, so that all machines do the same.
const FIRST_ROUND: usize = 4;
const ROUND: usize = 64;
/// Whoever waits now has his way within half a second: so many parts of thirty frames of a second. And so many at least get theirs in each.
const WITHIN: u32 = 15;
const AT_LEAST: u32 = 80;
/// But no more when those who go around others that stand there have looked at so many cells.
const LARGE_CELLS_PER_FRAME: u32 = 40000;
/// Of several who have chosen the same place to shoot from one gets it, and the others choose again: so often in one frame.
const ROUNDS: usize = 8;

/// Queues an object to do a pathfind.
/// It will call the object's ai update.doPathfind() during processPathfindQueue().
pub fn queueForPath(w: &mut W) {
    let me = w.me().idx();
    w.then(rank::COUNT, me, move |w| {
        let id = w.getID(me);
        let Some(ai) = w[me].m_ai else { return };
        let waiting = w.the::<Pathfinder>().m_queuedPathfindRequests.len();
        if !w[ai].m_isQueuedForPath && (w.isOptimized() || waiting + 1 < PATHFIND_QUEUE_LEN as usize) {
            w[ai].m_isQueuedForPath = true;
            w.the_mut::<Pathfinder>().m_queuedPathfindRequests.push_back(id)
        }
    })
}

/// Of those who have just got one order together: who stands in front gets his way first, as the order has them. What they have asked for comes by lot.
pub fn sortQueue(w: &mut Now, units: Vec<Obj>) {
    let Some(&first) = units.first() else { return };
    w.then(rank::SHOWN, first, move |w| {
        let places: BTreeMap<ObjectID, usize> = units.iter().enumerate().map(|(place, it)| (w.getID(*it), place)).collect();
        let queue = &mut w.the_mut::<Pathfinder>().m_queuedPathfindRequests;
        let mut mine: Vec<(usize, ObjectID)> = queue.iter().filter_map(|id| Some((*places.get(id)?, *id))).collect();
        mine.sort_unstable();
        let mut next = mine.into_iter();
        for id in queue.iter_mut().filter(|id| places.contains_key(id)) {
            if let Some((_, it)) = next.next() {
                *id = it
            }
        }
    })
}

/// Process some path requests in the pathfind queue.
pub fn processPathfindQueue(w: &mut World) {
    w.mark("between batches");
    let pf = w.the::<Pathfinder>();
    // Without a map, as in some tests, they get straight ways.
    if pf.m_isMapReady && pf.m_zoneManager.needToCalculateZones(w.frame) {
        let threads = w.threads.clone();
        w.the_mut::<Pathfinder>().calculateZones(&threads);
        w.mark("zones");
        if w.isExact() {
            return;
        }
    }
    w.now_nobody(|w| {
        w.with(|pf: &mut Pathfinder, w| {
            pf.readLogicalExtent(w);
            (pf.m_cumulativeCellsAllocated, pf.m_largeCells) = (0, 0)
        })
    });
    if w.isExact() {
        // One after the other, and he who has his way at this moment still has his place in the queue.
        while w.the::<Pathfinder>().m_cumulativeCellsAllocated < PATHFIND_CELLS_PER_FRAME
            && let Some(&id) = w.the::<Pathfinder>().m_queuedPathfindRequests.front()
        {
            let it = w.find::<Object>(id.0 as u32);
            leaveQueue(w, 1);
            if let Some(it) = it {
                w.now(it, |w| doPathfind(w))
            }
        }
        return;
    }
    Large_beforeWays(w);
    w.mark("the ground");
    let steps = w.steps();
    if w.frame % (10 * steps) == 0 {
        crate::field::forgetFields()
    }
    let pf = w.the_mut::<Pathfinder>();
    pf.m_pathsPerFrame = pf.waysInStep(steps);
    let most = |cells: u32| cells * LOGICFRAMES_PER_SECOND as u32 / steps;
    let (mut left, mut atOnce) = (pf.m_pathsPerFrame as usize, FIRST_ROUND);
    while left > 0
        && w.the::<Pathfinder>().m_largeCells < most(LARGE_CELLS_PER_FRAME)
        && w.the::<Pathfinder>().m_cumulativeCellsAllocated < most(PATHFIND_CELLS_PER_FRAME)
    {
        let mut next = leaveQueue(w, left.min(atOnce));
        atOnce = (2 * atOnce).min(ROUND);
        if next.is_empty() {
            return;
        }
        left -= next.len();
        for round in 1.. {
            w.batch_of_long(WAYS, next.len(), Sees::All, |w, i| {
                w.begin(next[i], classes::PATH);
                doPathfind(w)
            });
            next = if round < ROUNDS { whoComesTooLate(w, &next) } else { Vec::new() };
            if next.is_empty() {
                break;
            }
        }
    }
}
impl Pathfinder {
    /// So many at most get their ways in this step.
    pub fn waysInStep(&self, steps: u32) -> u32 {
        let waiting = self.m_queuedPathfindRequests.len() as u32;
        let inStep = |n: u32| (n * LOGICFRAMES_PER_SECOND as u32).div_ceil(steps);
        if waiting == 0 { 0 } else { self.m_pathsPerFrame.max(inStep(AT_LEAST)).max(inStep(waiting.div_ceil(WITHIN))) }
    }
}
/// The first ones of the queue, without those who have gone meanwhile
fn leaveQueue(w: &mut World, count: usize) -> Vec<Obj> {
    let queue = &mut w.the_mut::<Pathfinder>().m_queuedPathfindRequests;
    let next: Vec<ObjectID> = queue.drain(..count.min(queue.len())).collect();
    let next: Vec<Obj> = next.iter().filter_map(|id| w.find(id.0 as u32)).collect();
    for it in &next {
        if let Some(ai) = w[*it].m_ai {
            w[ai].m_isQueuedForPath = false
        }
    }
    next
}
/// Side by side several may have chosen the same place to shoot from. Who has waited longest gets it, and these have to choose again: they see then who goes where.
fn whoComesTooLate(w: &mut World, all: &[Obj]) -> Vec<Obj> {
    let attacks = |w: &World, it: Obj| w[it].m_ai.is_some_and(|ai| w[ai].m_isAttackPath && w[ai].m_hasPath);
    if !all.iter().any(|it| attacks(w, *it)) {
        return Vec::new();
    }
    w.now_nobody(|w| {
        let mut taken = BTreeSet::new();
        // Whoever goes somewhere else has no choice.
        let (attackers, others): (Vec<Obj>, Vec<Obj>) = all.iter().partition(|it| w[**it].m_ai.is_some_and(|ai| w[ai].m_isAttackPath && w[ai].m_hasPath));
        let mut late = Vec::new();
        for it in others.into_iter().chain(attackers) {
            let Some((ai, place)) = Place::goalOf(w, it) else { continue };
            let mut cells = Vec::new();
            place.each(w, |_, cell| cells.push(cell.0));
            let isLate = w[ai].m_isAttackPath && w[ai].m_hasPath && cells.iter().any(|cell| taken.contains(cell));
            if isLate {
                goals::removeGoal(&mut w.be(it));
                w[ai].m_waitingForPath = true;
                late.push(it)
            } else {
                taken.extend(cells)
            }
        }
        // The last ones who have claimed a cell have it now, and those who stay get theirs again.
        for it in all.iter().filter(|it| !late.contains(it)) {
            if let Some((_, place)) = Place::goalOf(w, *it) {
                let id = w.getID(*it);
                place.each(w, |cells, cell| cells.setGoalUnit(cell, id))
            }
        }
        late
    })
}
fn doPathfind(w: &mut W) {
    let me = w.me();
    let Some(ai) = w[me].m_ai.map(|ai| w.mine(ai)) else { return };
    takeCellsExamined();
    Large_takeCellsExamined();
    AIUpdateInterface_doPathfind(w, ai);
    let (cells, large) = (takeCellsExamined(), Large_takeCellsExamined());
    w.then(rank::COUNT, me.idx(), move |w| {
        let pf = w.the_mut::<Pathfinder>();
        pf.m_cumulativeCellsAllocated += cells;
        pf.m_largeCells += large
    })
}
