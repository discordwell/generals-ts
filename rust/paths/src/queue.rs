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

use crate::*;
use world::{Sees, World};

/// Number of cells we will search pathfinding per frame, of thirty a second.
const PATHFIND_CELLS_PER_FRAME: u32 = 5000;
/// WAYS in docs/fast-order.md
const WAYS: u32 = 5;
/// In the fast order so many search at the same time, and then it is asked whether there is time for more.
const ROUND: usize = 8;

/// Queues an object to do a pathfind.
/// It will call the object's ai update.doPathfind() during processPathfindQueue().
pub fn queueForPath(w: &mut W) {
    let id = w.getID(w.me().idx());
    w.then(rank::COUNT, w.me().idx(), move |w| {
        let hasRoom = |waiting: usize| w.isOptimized() || waiting + 1 < PATHFIND_QUEUE_LEN as usize;
        let queue = &w.the::<Pathfinder>().m_queuedPathfindRequests;
        if !queue.contains(&id) && hasRoom(queue.len()) {
            w.the_mut::<Pathfinder>().m_queuedPathfindRequests.push_back(id)
        }
    })
}

/// Process some path requests in the pathfind queue.
pub fn processPathfindQueue(w: &mut World) {
    let pf = w.the::<Pathfinder>();
    // Without a map, as in some tests, they get straight ways.
    if pf.m_isMapReady && pf.m_zoneManager.needToCalculateZones(w.frame) {
        w.the_mut::<Pathfinder>().calculateZones();
        if w.isExact() {
            return;
        }
    }
    w.now_nobody(|w| {
        w.with(|pf: &mut Pathfinder, w| {
            pf.readLogicalExtent(w);
            pf.m_cumulativeCellsAllocated = 0
        })
    });
    let most = PATHFIND_CELLS_PER_FRAME * LOGICFRAMES_PER_SECOND as u32 / w.steps();
    while w.the::<Pathfinder>().m_cumulativeCellsAllocated < most {
        // In the original's order one after the other, and he who has his way at this moment still has his place in the queue.
        let count = if w.isExact() { 1 } else { ROUND };
        let queue = &mut w.the_mut::<Pathfinder>().m_queuedPathfindRequests;
        let next: Vec<ObjectID> = queue.drain(..count.min(queue.len())).collect();
        if next.is_empty() {
            return;
        }
        let next: Vec<Obj> = next.iter().filter_map(|id| w.find(id.0 as u32)).collect();
        if w.isExact() {
            next.into_iter().for_each(|it| w.now(it, |w| doPathfind(w)))
        } else {
            w.batch_of_long(WAYS, next.len(), Sees::All, |w, i| {
                w.begin(next[i], classes::PATH);
                doPathfind(w)
            })
        }
    }
}
fn doPathfind(w: &mut W) {
    let me = w.me();
    let Some(ai) = w[me].m_ai.map(|ai| w.mine(ai)) else { return };
    takeCellsExamined();
    AIUpdateInterface_doPathfind(w, ai);
    let cells = takeCellsExamined();
    w.then(rank::COUNT, me.idx(), move |w| w.the_mut::<Pathfinder>().m_cumulativeCellsAllocated += cells)
}
