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

//! Translated to Rust and changed: of PartitionManager.cpp how far two things are from each other, and the closest one that a rule allows. The search itself is the partition manager's, behind the slots `PartitionManager_iterate` and `PartitionManager_closest`.

use crate::*;
use enums::*;
use math::basetype::{Coord3D, sqr};
use math::trig::ACos;
use math::wwmath::WWMath;

/// From where one looks: from a place, or from a thing, which has a size and does not find itself.
#[derive(Clone, Copy, Debug)]
pub enum Around {
    Pos(Coord3D),
    Thing(Obj),
}
impl Around {
    pub fn pos(&self, w: &W) -> Coord3D {
        match self {
            Around::Pos(pos) => *pos,
            Around::Thing(obj) => *w[*obj].getPosition(),
        }
    }
    pub fn thing(&self) -> Option<Obj> {
        match self {
            Around::Pos(_) => None,
            Around::Thing(obj) => Some(*obj),
        }
    }
}

/// theDistCalcProcs: the square of the distance, and the way from a to b. Object positions are the bottom center of the geometry.
pub fn distance(dc: DistanceCalculationType, posA: &Coord3D, a: Option<&GeometryInfo>, posB: &Coord3D, b: Option<&GeometryInfo>) -> (Real, Coord3D) {
    use DistanceCalculationType as D;
    let is3D = dc == D::FROM_CENTER_3D || dc == D::FROM_BOUNDINGSPHERE_3D;
    let mut diff = Coord3D { x: posB.x - posA.x, y: posB.y - posA.y, z: 0.0 };
    let of = |it: Option<&GeometryInfo>, get: fn(&GeometryInfo) -> Real| it.map_or(0.0, get);
    let totalRad = match dc {
        D::FROM_BOUNDINGSPHERE_2D => of(a, GeometryInfo::getBoundingCircleRadius) + of(b, GeometryInfo::getBoundingCircleRadius),
        D::FROM_BOUNDINGSPHERE_3D => {
            let up = GeometryInfo::getZDeltaToCenterPosition;
            diff.z = (posB.z + of(b, up)) - (posA.z + of(a, up));
            of(a, GeometryInfo::getBoundingSphereRadius) + of(b, GeometryInfo::getBoundingSphereRadius)
        }
        D::FROM_CENTER_3D => {
            diff.z = posB.z - posA.z;
            0.0
        }
        _ => 0.0,
    };
    let mut distSqr = sqr(diff.x) + sqr(diff.y);
    if is3D {
        distSqr += sqr(diff.z)
    }
    if totalRad > 0.0 {
        let actualDist = WWMath::Sqrtf(distSqr);
        let shrunkenDist = actualDist - totalRad;
        // sorry, distances can't be negative
        let shrinkFactor = if shrunkenDist <= 0.0 { 0.0 } else { shrunkenDist / actualDist };
        distSqr = if shrunkenDist <= 0.0 { 0.0 } else { sqr(shrunkenDist) };
        diff = Coord3D { x: diff.x * shrinkFactor, y: diff.y * shrinkFactor, z: diff.z * shrinkFactor }
    }
    (distSqr, diff)
}

fn shape<'b>(w: &'b W, it: Obj) -> Option<&'b GeometryInfo> {
    Some(&w[it].m_geometryInfo)
}
/// PartitionManager::getDistanceSquared. The square of the distance, meaning we save a sqrt() call if you don't need it.
pub fn getDistanceSquared(w: &W, obj: Obj, other: Obj, dc: DistanceCalculationType) -> Real {
    getGoalDistanceSquared(w, obj, w[obj].getPosition(), other, dc)
}
pub fn getDistanceSquaredToPos(w: &W, obj: Obj, pos: &Coord3D, dc: DistanceCalculationType) -> Real {
    getGoalDistanceSquaredToPos(w, obj, w[obj].getPosition(), pos, dc)
}
/// PartitionManager::getGoalDistanceSquared: the distance if obj were at goalPos. Used to calculate attack position paths.
pub fn getGoalDistanceSquared(w: &W, obj: Obj, goalPos: &Coord3D, other: Obj, dc: DistanceCalculationType) -> Real {
    distance(dc, goalPos, shape(w, obj), w[other].getPosition(), shape(w, other)).0
}
pub fn getGoalDistanceSquaredToPos(w: &W, obj: Obj, goalPos: &Coord3D, pos: &Coord3D, dc: DistanceCalculationType) -> Real {
    distance(dc, goalPos, shape(w, obj), pos, None).0
}
/// PartitionManager::getVectorTo
pub fn getVectorTo(w: &W, obj: Obj, other: Obj, dc: DistanceCalculationType) -> Coord3D {
    distance(dc, w[obj].getPosition(), shape(w, obj), w[other].getPosition(), shape(w, other)).1
}
pub fn getVectorToPos(w: &W, obj: Obj, pos: &Coord3D, dc: DistanceCalculationType) -> Coord3D {
    distance(dc, w[obj].getPosition(), shape(w, obj), pos, None).1
}

/// PartitionManager::getRelativeAngle2D: how far it would have to turn to look there.
pub fn getRelativeAngle2D(w: &W, obj: Obj, pos: &Coord3D) -> Real {
    let me = &w[obj];
    let v = Coord3D { x: pos.x - me.getPosition().x, y: pos.y - me.getPosition().y, z: 0.0 };
    let dist = WWMath::Sqrtf(sqr(v.x) + sqr(v.y));
    if dist == 0.0 {
        return 0.0;
    }
    let (dir, distInv) = (me.getUnitDirectionVector2D(), 1.0 / dist);
    let v = Coord3D { x: v.x * distInv, y: v.y * distInv, z: 0.0 };
    // dot of two unit vectors is cos of angle. Bound it in case of numerical error
    let c = dir.x * v.x + dir.y * v.y;
    let c = if c < -1.0 {
        -1.0
    } else if c > 1.0 {
        1.0
    } else {
        c
    };
    // Determine sign by checking Z component of dir cross v
    let value = ACos(c);
    if dir.x * v.y - dir.y * v.x < 0.0 { -value } else { value }
}

/// PartitionManager::isClearLineOfSightTerrain: only the ground counts. A thing is seen from its top to the top of the other one.
pub fn isClearLineOfSightTerrain(w: &W, obj: Obj, other: Obj) -> bool {
    let top = |it: Obj| {
        let pos = *w[it].getPosition();
        Coord3D { z: pos.z + w[it].m_geometryInfo.getMaxHeightAbovePosition(), ..pos }
    };
    TerrainLogic_isClearLineOfSight(w, &top(obj), &top(other))
}

/// PartitionManager::iterateObjectsInRange: all nearer than maxDist that `allow` lets through, with the squares of their distances, in the order of the search: in the fast order from the nearest to the farthest.
pub fn iterateObjectsInRange(w: &W, around: Around, maxDist: Real, dc: DistanceCalculationType, allow: impl FnMut(Obj) -> bool) -> Vec<(Obj, Real)> {
    iterateObjectsInRangeOf(w, ANYBODY, around, maxDist, dc, allow)
}
/// Everybody's things
pub const ANYBODY: u128 = u128::MAX;
/// The same for what belongs to one of these players, a bit for each. A search for something of theirs is over at once where they have nothing.
pub fn iterateObjectsInRangeOf(
    w: &W,
    players: u128,
    around: Around,
    maxDist: Real,
    dc: DistanceCalculationType,
    mut allow: impl FnMut(Obj) -> bool,
) -> Vec<(Obj, Real)> {
    let mut all = Vec::new();
    PartitionManager_iterate(w, around, maxDist, dc, players, &mut |it, distSqr| {
        if allow(it) {
            all.push((it, distSqr))
        }
    });
    lastFirst(w, all)
}
/// A SimpleObjectIterator of the original puts each one before the others, so whoever was found last comes first.
fn lastFirst(w: &W, mut all: Vec<(Obj, Real)>) -> Vec<(Obj, Real)> {
    if w.isExact() {
        all.reverse()
    }
    all
}
/// The same with ITER_SORTED_NEAR_TO_FAR
pub fn iterateObjectsNearToFar(w: &W, around: Around, maxDist: Real, dc: DistanceCalculationType, allow: impl FnMut(Obj) -> bool) -> Vec<(Obj, Real)> {
    let mut all = iterateObjectsInRange(w, around, maxDist, dc, allow);
    all.sort_by(|a, b| a.1.total_cmp(&b.1));
    all
}
/// PartitionManager::getClosestObject: the closest one that `allow` lets through, with the square of its distance. Whoever is farther than the best so far is not asked.
/// Of two at the same distance the exact order takes the first one of the search, and the fast one the one with the lower lot, `mix(number)`.
pub fn getClosestObject(w: &W, around: Around, maxDist: Real, dc: DistanceCalculationType, allow: impl FnMut(Obj) -> bool) -> Option<(Obj, Real)> {
    getClosestObjectOf(w, ANYBODY, around, maxDist, dc, allow)
}
pub fn getClosestObjectOf(
    w: &W,
    players: u128,
    around: Around,
    maxDist: Real,
    dc: DistanceCalculationType,
    mut allow: impl FnMut(Obj) -> bool,
) -> Option<(Obj, Real)> {
    PartitionManager_closest(w, around, maxDist, dc, players, &mut allow)
}

/// A search from the nearest to the farthest that may end at any time: ring by ring, so that on a large map with thousands of things only those are looked at that stand as near as the one that is taken. In the exact order it is one ring.
#[derive(Clone, Copy)]
pub struct Ring {
    /// Who is nearer stood in the one before: the square of the distance
    from: Real,
    to: Real,
}
impl Ring {
    pub fn all(w: &W, maxDist: Real) -> impl Iterator<Item = Ring> + use<> {
        const RANGES: [Real; 4] = [400.0, 1200.0, 3600.0, 10800.0];
        let isOne = w.isExact();
        let mut from = -1.0;
        RANGES
            .into_iter()
            .filter(move |range| *range < maxDist && !isOne)
            .chain([maxDist])
            .map(move |to| Ring { from: std::mem::replace(&mut from, to * to), to })
    }
    /// Nobody in the rings behind this one is nearer: the square of the distance.
    pub fn end(&self) -> Real {
        self.to * self.to
    }
    pub fn nearToFar(&self, w: &W, players: u128, around: Around, dc: DistanceCalculationType, allow: impl Fn(Obj) -> bool) -> Vec<(Obj, Real)> {
        let mut all = Vec::new();
        PartitionManager_iterate(w, around, self.to, dc, players, &mut |it, distSqr| {
            if distSqr >= self.from && allow(it) {
                all.push((it, distSqr))
            }
        });
        let mut all = lastFirst(w, all);
        all.sort_by(|a, b| a.1.total_cmp(&b.1));
        all
    }
}

/// Of all in range, from the nearest to the farthest, the one that is worth the most, and of equals the first one. `worth` says it, or None for whom nobody wants, and only who would be taken is asked `allow`: it may take as long as it likes, but has to depend
/// on nothing that `worth` does. `most`: nobody who is so far away or farther is worth more (the square of the distance), so the search ends when that is not enough any more. On a large map with thousands of things that is nearly at once.
pub fn getWorthiestObject(
    w: &W,
    players: u128,
    around: Around,
    maxDist: Real,
    dc: DistanceCalculationType,
    worth: impl Fn(Obj, Real) -> Option<(i32, i32)>,
    most: impl Fn(Real) -> (i32, i32),
    allow: impl Fn(Obj) -> bool,
) -> Option<Obj> {
    let (mut best, mut bestWorth) = (None, (0, 0));
    for ring in Ring::all(w, maxDist) {
        for (it, distSqr) in ring.nearToFar(w, players, around, dc, |_| true) {
            if best.is_some() && most(distSqr) <= bestWorth {
                return best;
            }
            if let Some(worth) = worth(it, distSqr).filter(|worth| *worth > bestWorth)
                && allow(it)
            {
                (best, bestWorth) = (Some(it), worth)
            }
        }
        if best.is_some() && most(ring.end()) <= bestWorth {
            break;
        }
    }
    best
}
