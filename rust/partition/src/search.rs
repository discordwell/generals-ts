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

//! Translated to Rust and changed: of PartitionManager.cpp getClosestObjects, in both orders: who is within a distance, and who is the closest.

use crate::PartitionManager;
use crate::cells::{Cells, NONE};
use crate::columns::{Columns, SLACK, STRAY, each_bit, fours, placeOf, setOf};
use crate::few::Few;
use enums::DistanceCalculationType as Dc;
use math::basetype::Coord3D;
use math::four::F32x4;
use math::unitrandom::mix;
use object::*;
use std::sync::atomic::Ordering::Relaxed;

/// As far as any map goes
const HUGE_DIST: Real = 1000000.0;

/// Whether it is one of these players'
fn belongsTo(w: &W, it: Obj, of: u128) -> bool {
    of == ANYBODY || Object::getPlayerIndex(w, it).is_some_and(|player| of >> player & 1 != 0)
}

/// From where somebody looks
struct Look {
    around: Around,
    at: Coord3D,
    me: Option<Obj>,
    dc: Dc,
    /// So far his own size reaches.
    mine: Real,
    /// Whether the size of the others counts
    withSize: bool,
    /// Whose things he looks for
    of: u128,
}
impl Look {
    fn new(w: &W, around: Around, dc: Dc, of: u128) -> Look {
        let me = around.thing();
        let withSize = dc == Dc::FROM_BOUNDINGSPHERE_2D || dc == Dc::FROM_BOUNDINGSPHERE_3D;
        let mine = me.map_or(0.0, |me| if withSize { w[me].m_geometryInfo.m_boundingSphereRadius } else { 0.0 });
        Look { around, at: around.pos(w), me, dc, mine, withSize, of }
    }
    fn distSqr(&self, w: &W, it: Obj) -> Real {
        let (mine, his) = (self.me.map(|me| &w[me].m_geometryInfo), &w[it]);
        distance(self.dc, &self.at, mine, his.getPosition(), Some(&his.m_geometryInfo)).0
    }
}

/// What a row of cells can still hold that is not farther than `most`: a bound, a little too wide
#[inline(always)]
fn halfWidth(reach: Real, away: Real) -> Real {
    let left = reach * reach - away * away;
    if left > 0.0 { left.sqrt() } else { 0.0 }
}

/// To go to a row of cells takes as long as to ask so many who they are.
const A_ROW: usize = 16;
impl Columns {
    /// Calls `each` with the place in these columns of everybody of whom it cannot be said at once that he is farther than `most`; what `each` answers is the new `most`. The rows of cells next to him come first.
    #[inline(always)]
    fn look(&self, cells: &Cells, look: &Look, mut most: Real, mut each: impl FnMut(usize) -> Real) {
        if self.count == 0 {
            return;
        }
        let (x, y) = (look.at.x, look.at.y);
        let factor = if look.withSize { 1.0 } else { 0.0 };
        // A thousandth and a bit more than there is, for what is lost in rounding
        let reachOf = |most: Real| (most + look.mine) * 1.001 + 0.01;
        let widest = self.largestRadius * factor + SLACK;
        let ((x1, y1), (x2, y2)) = cells.window(x, y, reachOf(most) + widest);
        if !self.hasSomeOf(look.of, (x1, x2), (y1, y2)) {
            return;
        }
        let (fx, fy, ffactor) = (F32x4::splat(x), F32x4::splat(y), F32x4::splat(factor));
        // Where there are few, it is quicker to ask all of them than to go through the cells.
        if self.count < (y2 - y1 + 1) as usize * A_ROW {
            for (at, there, [xs, ys, radii]) in fours([&self.x, &self.y, &self.radius], 0..self.count) {
                let (dx, dy, far) = (xs - fx, ys - fy, F32x4::splat(reachOf(most)) + radii * ffactor);
                each_bit((dx * dx + dy * dy).le(far * far).bits() & there, |i| {
                    let at = at + i;
                    if look.of >> (self.player.get(at) & 127) & 1 != 0 && self.since.get(at) & STRAY == 0 {
                        most = each(at)
                    }
                })
            }
            return;
        }
        let middle = cells.window(x, y, 0.0).0.1;
        let (lo, size, last) = (cells.m_worldExtents.lo.y, cells.m_cellSize, cells.m_cellCountY - 1);
        let mut row = |cy: i32, most: &mut Real| {
            // How far the row is from him. The first and the last one have who is off the map too, as far outside as he is himself.
            let (bottom, top) = (lo + cy as Real * size, lo + (cy + 1) as Real * size);
            let away = if y < bottom && cy > 0 {
                bottom - y
            } else if y > top && cy < last {
                y - top
            } else {
                0.0
            };
            let reach = reachOf(*most);
            if away > reach + widest {
                return false;
            }
            let half = halfWidth(reach + widest, away);
            let ((from, _), (to, _)) = cells.window(x, y, half);
            let mut freach = F32x4::splat(reach);
            for (at, there, [xs, ys, radii]) in fours([&self.x, &self.y, &self.radius], self.span(cells, (from, to), cy)) {
                let (dx, dy, far) = (xs - fx, ys - fy, freach + radii * ffactor);
                let near = (dx * dx + dy * dy).le(far * far).bits() & there;
                if near == 0 {
                    continue;
                }
                let before = *most;
                each_bit(near, |i| {
                    let at = at + i;
                    if look.of >> (self.player.get(at) & 127) & 1 != 0 && self.since.get(at) & STRAY == 0 {
                        *most = each(at)
                    }
                });
                if *most != before {
                    freach = F32x4::splat(reachOf(*most))
                }
            }
            true
        };
        row(middle, &mut most);
        // Up and down from him, until both sides are too far
        let (mut up, mut down) = (middle + 1, middle - 1);
        while up <= y2 || down >= y1 {
            if up <= y2 {
                up = if row(up, &mut most) { up + 1 } else { y2 + 1 }
            }
            if down >= y1 {
                down = if row(down, &mut most) { down - 1 } else { y1 - 1 }
            }
        }
    }
}

impl PartitionManager {
    /// Everybody who may be near, once, in no order that means anything. `each` answers how far one still has to look.
    fn look(&self, w: &W, look: &Look, mut most: Real, mut each: impl FnMut(Obj) -> Real) {
        let me = look.me.map_or(NONE, |me| me.place() as u32);
        for columns in &self.sets {
            columns.look(&self.cells, look, most, |at| {
                let place = columns.place.get(at);
                if place != me {
                    most = each(w.at_place(place as usize))
                }
                most
            })
        }
        for i in 0..self.strayCount.load(Relaxed) as usize {
            let place = self.strays[i].load(Relaxed);
            let entry = self.entries[place as usize].load(Relaxed);
            if place != me && entry != NONE && look.of >> (self.sets[setOf(entry)].player.get(placeOf(entry)) & 127) & 1 != 0 {
                each(w.at_place(place as usize));
            }
        }
    }

    /// All who are nearer than maxDist and belong to one of these players. In the fast order from the nearest to the farthest, and of equals the one with the lower lot first; in the exact one as the original's list of them goes.
    pub fn iterate(&self, w: &W, around: Around, maxDist: Real, dc: Dc, of: u128, each: &mut dyn FnMut(Obj, Real)) {
        let look = Look::new(w, around, dc, of);
        let most = maxDist * maxDist;
        if self.exact {
            // `each` asks the filters, and the original asks them while it searches: one of them can begin a search of its own, and whoever that one has met is passed by. Who keeps a list turns it round: `lastFirst`.
            return self.searchExact(w, &look.around, maxDist, dc, &mut |it, distSqr, _| {
                if belongsTo(w, it, of) {
                    each(it, distSqr)
                }
            });
        }
        let mut found = Few::<(Real, u32, Obj), 32>::new();
        self.look(w, &look, maxDist, |it| {
            let distSqr = look.distSqr(w, it);
            if distSqr < most {
                found.push((distSqr, mix(w.number(it)), it))
            }
            maxDist
        });
        found.all_mut().sort_unstable_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));
        for (distSqr, _, it) in found.all() {
            each(*it, *distSqr)
        }
    }
    /// The closest one that `allow` lets through, with the square of its distance. Whoever is farther than the best so far is not asked. Of two at the same distance the fast order takes the one with the lower lot.
    pub fn closest(&self, w: &W, around: Around, maxDist: Real, dc: Dc, of: u128, allow: &mut dyn FnMut(Obj) -> bool) -> Option<(Obj, Real)> {
        let mut closest: Option<(Obj, Real)> = None;
        if self.exact {
            self.searchExact(w, &around, maxDist, dc, &mut |it, distSqr, most| {
                if belongsTo(w, it, of) && allow(it) {
                    *most = distSqr;
                    closest = Some((it, distSqr))
                }
            });
            return closest;
        }
        let look = Look::new(w, around, dc, of);
        let (mut most, mut lot, mut range) = (maxDist * maxDist, 0, maxDist);
        self.look(w, &look, maxDist, |it| {
            let distSqr = look.distSqr(w, it);
            let isCloser = distSqr < most || distSqr == most && closest.is_some() && mix(w.number(it)) < lot;
            if isCloser && allow(it) {
                (most, lot, range) = (distSqr, mix(w.number(it)), distSqr.sqrt());
                closest = Some((it, distSqr))
            }
            range
        });
        closest
    }

    /// The original's: ring by ring around the cell of the middle, in each cell whoever has come last first. When one has been taken (then `each` makes the last number smaller) it goes on to the end of that ring and no farther.
    fn searchExact(&self, w: &W, around: &Around, maxDist: Real, dc: Dc, each: &mut dyn FnMut(Obj, Real, &mut Real)) {
        let (from, me) = (around.pos(w), around.thing());
        let (cells, lists) = (&self.cells, &self.lists);
        let (centerX, centerY) = cells.worldToCell(from.x, from.y);
        let mut most = maxDist * maxDist;
        let mut radius = lists.rings.end.len() as i32 - 1;
        if maxDist < HUGE_DIST && cells.worldToCellDist(maxDist) < radius {
            radius = cells.worldToCellDist(maxDist)
        }
        let mut end = lists.rings.end.get(radius as usize).copied().unwrap_or(0) as usize;
        // A filter can start another search. That one leaves its own number behind, with which this one goes on, as in the C++: what the other has met is passed by, and what this one has met is met again.
        let flag = lists.iterFlag.fetch_add(1, Relaxed) + 1;
        let mut notYetMet = lists.touching as i64 - me.is_some_and(|me| self.touchesCell(me)) as i64;
        let mut hasFound = false;
        let mut next = 0;
        while next < end && notYetMet > 0 {
            let (dx, dy) = lists.rings.cells[next];
            next += 1;
            let Some(cell) = cells.at((centerX + dx as i32, centerY + dy as i32)) else { continue };
            for &it in lists.inCell[cell as usize].iter().rev() {
                // never compare against ourself, and process nobody more than once
                let done = &lists.doneFlag[it.place()];
                if Some(it) == me || done.load(Relaxed) == lists.iterFlag.load(Relaxed) {
                    continue;
                }
                done.store(lists.iterFlag.load(Relaxed), Relaxed);
                notYetMet -= 1;
                let distSqr = distance(dc, &from, me.map(|me| &w[me].m_geometryInfo), w[it].getPosition(), Some(&w[it].m_geometryInfo)).0;
                if distSqr >= most {
                    continue;
                }
                let before = most;
                each(it, distSqr, &mut most);
                if lists.iterFlag.load(Relaxed) != flag {
                    notYetMet = i64::MAX // there was another search: nobody knows
                }
                if most != before && !hasFound {
                    hasFound = true;
                    end = lists.rings.end.iter().copied().find(|end| *end as usize >= next).unwrap_or(0) as usize
                }
            }
        }
    }
}
