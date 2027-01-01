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

//! Translated to Rust and changed: of PartitionManager.cpp findPositionAround: a free place near another one.

use enums::*;
use math::basetype::{Coord3D, REAL_TO_INT_CEIL, TWO_PI};
use math::trig::{Cos, Sin};
use object::*;
use world::W;

/// How far one ring lies from the next
const RING_SPACING: Real = 5.0;

pub fn findPositionAround(w: &mut W, center: &Coord3D, options: &FindPositionOptions) -> Option<Coord3D> {
    // If the goal is off the map, it is a scripted setup, so just use the center.
    if !TerrainLogic_getMaximumPathfindExtent(w).isInRegionNoZ(center) {
        return Some(*center);
    }
    // pick a random angle from the center location to start at
    let startAngle = options.startAngle.unwrap_or_else(|| w.real(0.0, TWO_PI));
    // start the search at the most inner ring (minRadius) and expand to outer most ring (maxRadius)
    let mut dist = options.minRadius;
    while dist <= options.maxRadius {
        // given the spacing that we've been using for the angles on the 'idea' inner circle, we will need more points on larger circles to cover more ground
        let angleSpacing = if dist == options.minRadius { TWO_PI } else { RING_SPACING / (dist + 1.0) * (TWO_PI / 6.0) };
        // on this "ring", try all the angles available to us in a circle ... we'll start at the 'startAngle', then try 'angleSpacing' to the left, then 'angleSpacing' to the right, and so on
        let samples = REAL_TO_INT_CEIL(TWO_PI / angleSpacing / 2.0);
        for i in 0..samples {
            let turn = angleSpacing * i as Real;
            if let Some(found) = tryPosition(w, center, dist, startAngle + turn, options) {
                return Some(found);
            }
            if i != 0
                && let Some(found) = tryPosition(w, center, dist, startAngle - turn, options)
            {
                return Some(found);
            }
        }
        dist += RING_SPACING
    }
    None
}

pub fn tryPosition(w: &W, center: &Coord3D, dist: Real, angle: Real, options: &FindPositionOptions) -> Option<Coord3D> {
    let has = |flag: FindPositionFlags| options.flags & flag.0 as u32 != 0;
    // compute the spot on the terrain we've picked
    let mut pos = Coord3D { x: dist * Cos(angle) + center.x, y: dist * Sin(angle) + center.y, z: 99999.0 };
    let ground = PathfindLayerEnum::LAYER_GROUND;
    let layer = if has(FindPositionFlags::FPF_USE_HIGHEST_LAYER) { TerrainLogic_getHighestLayerForDestination(w, &pos) } else { ground };
    pos.z = TerrainLogic_getLayerHeight(w, pos.x, pos.y, layer);
    // ensure we are slightly above the bridge, to account for fudge & sloppy art
    if layer != ground {
        pos.z += 1.0
    }
    if (pos.z - center.z).abs() > options.maxZDelta {
        return None;
    }
    // we don't usually find positions on cliffs or impassable areas. Off the map there is no cell at all.
    let cell = Pathfinder_getCellType(w, layer, &pos)?;
    if !TerrainLogic_getMaximumPathfindExtent(w).isInRegionNoZ(&pos)
        || cell == PathfindCell_CellType::CELL_IMPASSABLE
        || layer == ground && TerrainLogic_isCliffCell(w, pos.x, pos.y)
        || has(FindPositionFlags::FPF_CLEAR_CELLS_ONLY) && cell != PathfindCell_CellType::CELL_CLEAR
    {
        return None;
    }
    // we don't usually find positions in the water unless we explicitly say that's OK, or if the option is set we can only pick position underwater
    if !has(FindPositionFlags::FPF_IGNORE_WATER) {
        let isUnderwater = layer == ground && TerrainLogic_isUnderwater(w, pos.x, pos.y).is_some();
        // An oddity of the original: a place under water is no good even where only such places are wanted.
        if isUnderwater || has(FindPositionFlags::FPF_WATER_ONLY) {
            return None;
        }
    }
    // the potential collisions at this location, with a very small sphere geometry around the point
    if !has(FindPositionFlags::FPF_IGNORE_ALL_OBJECTS) {
        let geometry = GeometryInfo::new(GeometryType::GEOMETRY_SPHERE, true, 5.0, 5.0, 5.0);
        let isIgnored = |them: Obj| {
            let Some(me) = options.relationshipObject else { return false };
            let isEnemy = Object::getRelationship(w, me, them) == Relationship::ENEMIES;
            let isUnit = Object::isKindOf(w, them, KindOfType::KINDOF_INFANTRY) || Object::isKindOf(w, them, KindOfType::KINDOF_VEHICLE);
            let isStructure = Object::isKindOf(w, them, KindOfType::KINDOF_STRUCTURE);
            has(FindPositionFlags::FPF_IGNORE_ALLY_OR_NEUTRAL_UNITS) && !isEnemy && isUnit
                || has(FindPositionFlags::FPF_IGNORE_ALLY_OR_NEUTRAL_STRUCTURES) && !isEnemy && isStructure
                || has(FindPositionFlags::FPF_IGNORE_ENEMY_UNITS) && isEnemy && isUnit
                || has(FindPositionFlags::FPF_IGNORE_ENEMY_STRUCTURES) && isEnemy && isStructure
        };
        let isInTheWay = |them: &Obj| {
            !(options.ignoreMines && Object::isKindOf(w, *them, KindOfType::KINDOF_MINE))
                && Some(*them) != options.ignoreObject
                && Some(*them) != options.sourceToPathToDest
                && !isIgnored(*them)
        };
        if PartitionManager_iteratePotentialCollisions(w, &pos, &geometry, angle, true).iter().any(isInTheWay) {
            return None;
        }
    }
    // finally ... if sourceToPathDest is valid ... the source object must be able to find a path the the position we have selected.  We want to do this last because a pathfind can sometimes be an relatively expensive operation
    if options.sourceToPathToDest.is_some_and(|source| !Pathfinder_canReach(w, source, w[source].getPosition(), &pos)) {
        return None;
    }
    Some(pos)
}
