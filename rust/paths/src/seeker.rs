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

//! Translated to Rust and changed: of AIPathfind.cpp what the path finder asks for a unit: how much room it needs, whether it can be in a cell or go through it, and what a straight line meets.

use crate::cells::*;
use crate::field::{Field, Viewer};
use crate::known::Seen;
use crate::pathfinder::{Pathfinder, validLocomotorSurfacesForCellType};
use crate::*;
use math::basetype::{Coord3D, ICoord2D, REAL_TO_INT_FLOOR, RTS};
use std::sync::atomic::{AtomicU32, Ordering::Relaxed};

/// So many cells to each side, and whether a unit stands in the middle of a cell (or where four of them meet).
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Room {
    pub radius: i32,
    pub center: bool,
}
impl Room {
    /// getRadiusAndCenter
    pub fn of(boundingCircleRadius: Real) -> Room {
        const MAX_RADIUS: i32 = 2;
        let mut diameter = 2.0 * boundingCircleRadius;
        if diameter > PATHFIND_CELL_SIZE_F && diameter < 2.0 * PATHFIND_CELL_SIZE_F {
            diameter = 2.0 * PATHFIND_CELL_SIZE_F
        }
        let cells = REAL_TO_INT_FLOOR(diameter / PATHFIND_CELL_SIZE_F + 0.3);
        let cells = if cells == 0 { 1 } else { cells };
        if cells / 2 > MAX_RADIUS { Room { radius: MAX_RADIUS, center: true } } else { Room { radius: cells / 2, center: cells & 1 != 0 } }
    }
    pub fn cellsAbove(self) -> i32 {
        self.radius + self.center as i32
    }
    /// The cell of a unit at this place
    pub fn cellOf(self, pos: &Coord3D) -> ICoord2D {
        let of = |x: Real| REAL_TO_INT_FLOOR(if self.center { x / PATHFIND_CELL_SIZE_F } else { 0.5 + x / PATHFIND_CELL_SIZE_F });
        ICoord2D { x: of(pos.x), y: of(pos.y) }
    }
    /// All cells of a unit that has this one
    pub fn around(self, cell: ICoord2D) -> impl Iterator<Item = (i32, i32)> {
        let (from, above) = (-self.radius, self.cellsAbove());
        (from..above).flat_map(move |i| (from..above).map(move |j| (cell.x + i, cell.y + j)))
    }
    /// Half a cell on, for one that stands where four of them meet: worldtocell truncates.
    pub fn shifted(self, pos: &Coord3D) -> Coord3D {
        if self.center { *pos } else { Coord3D { x: pos.x + PATHFIND_CELL_SIZE_F / 2.0, y: pos.y + PATHFIND_CELL_SIZE_F / 2.0, z: pos.z } }
    }
}

/// What a search asks of its unit again and again
#[derive(Clone)]
pub struct Who {
    pub obj: Option<Obj>,
    pub id: ObjectID,
    pub room: Room,
    pub isCrusher: bool,
    pub isInfantry: bool,
    pub isDozer: bool,
    pub isVehicle: bool,
    /// computer gets to cheat.
    pub isHuman: bool,
    pub canPathThroughUnits: bool,
    pub isAircraftThatAdjustsDestination: bool,
    /// AIUpdateInterface::getIgnoredObstacleID
    pub ignoredObstacle: ObjectID,
    pub surfaces: u32,
    pub downhillOnly: bool,
    pub viewer: Viewer,
    pub asked: Asked,
}
/// Whom his player knows of, as far as it was asked in this turn: a search comes by the same neighbours again and again. By the last bits of their numbers, number << 1 | known
/// Where a large group looks for its places side by side several threads share one: a word has the number and the answer together, and it is the same whoever asks.
#[derive(Default)]
pub struct Asked([AtomicU32; 16]);
impl Clone for Asked {
    fn clone(&self) -> Asked {
        Asked::default()
    }
}
impl Who {
    /// No unit: any ground unit counts.
    pub fn nobody() -> Who {
        Who {
            obj: None,
            id: ObjectID::INVALID_ID,
            room: Room { radius: 0, center: true },
            isCrusher: false,
            isInfantry: false,
            isDozer: false,
            isVehicle: false,
            isHuman: true,
            canPathThroughUnits: false,
            isAircraftThatAdjustsDestination: false,
            ignoredObstacle: ObjectID::INVALID_ID,
            surfaces: 0,
            downhillOnly: false,
            viewer: Viewer::Nobody,
            asked: Asked::default(),
        }
    }
    pub fn of(w: &W, obj: Obj) -> Who {
        let template = Object::getTemplate(w, obj);
        let is = |kind| template.m_kindof.test(kind);
        let mut who = Who {
            obj: Some(obj),
            id: w.getID(obj),
            room: Room::of(w[obj].m_geometryInfo.m_boundingCircleRadius),
            isCrusher: template.m_crusherLevel > 0,
            isInfantry: is(KindOfType::KINDOF_INFANTRY),
            isDozer: is(KindOfType::KINDOF_DOZER),
            isVehicle: is(KindOfType::KINDOF_VEHICLE),
            isHuman: !isComputers(w, obj),
            viewer: w.the::<Pathfinder>().m_known.viewerOf(Object::getPlayerIndex(w, obj)),
            ..Who::nobody()
        };
        if let Some(ai) = w[obj].m_ai {
            who.canPathThroughUnits = w[ai].m_canPathThroughUnits;
            who.ignoredObstacle = w[ai].m_ignoreObstacleID;
            // Its locomotors are private, and only of a way of its own it is asked.
            who.isAircraftThatAdjustsDestination = w.isMe(obj) && isAircraftThatAdjustsDestination(w, w.mine(ai))
        }
        who
    }
    /// With these locomotors
    pub fn with(mut self, set: &LocomotorSet) -> Who {
        (self.surfaces, self.downhillOnly) = (set.m_validLocomotorSurfaces as u32, set.m_downhillOnly);
        self
    }
    pub fn on(mut self, surfaces: u32) -> Who {
        self.surfaces = surfaces;
        self
    }
    /// Does his player know that somebody is there? Who hides, or stands where nobody of his side looks, is in nobody's way until they touch. Since the repairs of number 9.
    pub fn knows(&self, w: &W, it: Obj) -> bool {
        let Viewer::Player(me) = self.viewer else { return true };
        let id = w.getID(it).0 as u32;
        let asked = &self.asked.0[id as usize % self.asked.0.len()];
        let last = asked.load(Relaxed);
        if last >> 1 == id {
            return last & 1 != 0;
        }
        let isFriend = || Object::getPlayerIndex(w, it).is_none_or(|his| his == me || w.the::<PlayerList>().m_allies[his as usize].has(me));
        let isSeen = || matches!(Object_getShroudedStatus(w, it, me), ObjectShroudStatus::OBJECTSHROUD_CLEAR | ObjectShroudStatus::OBJECTSHROUD_PARTIAL_CLEAR);
        let knows = isFriend() || !isHiding(&w[it]) && isSeen();
        asked.store(id << 1 | knows as u32, Relaxed);
        knows
    }
}
/// Nobody sees him but his own side, wherever he is.
pub fn isHiding(it: &Object) -> bool {
    let is = |status| it.testStatus(status);
    is(ObjectStatusTypes::OBJECT_STATUS_STEALTHED) && !is(ObjectStatusTypes::OBJECT_STATUS_DETECTED) && !is(ObjectStatusTypes::OBJECT_STATUS_DISGUISED)
}

/// What checkForMovement finds
#[derive(Clone, Copy, Default)]
pub struct Movement {
    pub allyFixedCount: u32,
    pub enemyFixed: bool,
    pub allyMoving: bool,
    pub allyGoal: bool,
}

/// The path finder and the world, looked at for one unit
#[derive(Clone, Copy)]
pub struct Seeker<'a, 'w> {
    pub w: &'a W<'w>,
    pub pf: &'a Pathfinder,
    /// The cells as his player takes them to be
    pub seen: Seen<'a>,
    pub who: &'a Who,
    /// m_ignoreObstacleID: an obstacle that is not in the way
    pub ignore: ObjectID,
}

impl<'a, 'w> Seeker<'a, 'w> {
    pub fn new(w: &'a W<'w>, who: &'a Who, ignore: ObjectID) -> Seeker<'a, 'w> {
        let pf = w.the::<Pathfinder>();
        Seeker { w, pf, seen: pf.m_known.of(&pf.m_cells, who.viewer), who, ignore }
    }
}
impl Seeker<'_, '_> {
    pub fn validMovement(&self, cell: Option<Cell>) -> bool {
        self.seen.validMovementPosition(self.who.isCrusher, self.who.surfaces, cell, self.ignore)
    }
    pub fn validMovementAt(&self, layer: PathfindLayerEnum, pos: &Coord3D) -> bool {
        self.validMovement(self.pf.cellForMovement(layer, pos))
    }
    /// Is nobody in this square of cells on the ground, and nothing that `types` has a bit for? Nearly always so, and this finds it out without a look at the cells. False also where the square leaves the map.
    pub fn isSquareFree(&self, fromX: i32, fromY: i32, size: i32, types: Option<&[u32]>, cutCorners: bool) -> bool {
        let cells = &self.pf.m_cells;
        let (lo, hi) = (cells.m_extent.lo, cells.m_extent.hi);
        if fromX < lo.x || fromY < lo.y || fromX + size > hi.x + 1 || fromY + size > hi.y + 1 {
            return false;
        }
        let all = (1u32 << size) - 1;
        (0..size).all(|i| {
            let column = cells.ground(fromX + i, fromY).0 as usize;
            let found = bitsFrom(&cells.m_occupied, column) | types.map_or(0, |types| bitsFrom(types, column));
            found & if cutCorners && (i == 0 || i == size - 1) { all >> 1 & !1 } else { all } == 0
        })
    }

    /// Checks to see if the unit can move through the pathfind cell at x,y.
    /// Returns false if that is off the map.
    /// Assumes your locomotor already said you can go there.
    /// `considerTransient`: those who move count too.
    pub fn checkForMovement(&self, at: ICoord2D, layer: PathfindLayerEnum, room: Room, considerTransient: bool) -> (bool, Movement) {
        let mut info = Movement::default();
        let (w, who, cells) = (self.w, self.who, &self.pf.m_cells);
        let Some(obj) = who.obj else { return (true, info) };
        if layer.0 <= PathfindLayerEnum::LAYER_GROUND.0
            && self.isSquareFree(at.x - room.radius, at.y - room.radius, room.radius + room.cellsAbove(), None, false)
        {
            return (true, info);
        }
        const maxAlly: usize = 5;
        let (mut allies, mut numAlly) = ([ObjectID::INVALID_ID; maxAlly], 0);
        for (i, j) in room.around(at) {
            let Some(cell) = self.pf.getCell(layer, i, j) else { return (false, info) }; // off the map, so can't place here.
            let (flags, posUnit) = (cells.getFlags(cell), cells.getPosUnit(cell));
            if !info.allyGoal && (flags == UNIT_GOAL || flags == UNIT_GOAL_OTHER_MOVING) && self.isKnown(cells.getGoalUnit(cell)) {
                info.allyGoal = true
            }
            // Nobody is here, so it's ok; we got it; we are ignoring this one.
            if flags == NO_UNITS || posUnit == who.id || posUnit == who.ignoredObstacle {
                continue;
            }
            let isMoving = flags == UNIT_PRESENT_MOVING || flags == UNIT_GOAL_OTHER_MOVING;
            if !isMoving && flags != UNIT_PRESENT_FIXED {
                continue;
            }
            let Some(unit) = w.findObjectByID(posUnit) else { continue };
            // order matters: we want to know if I consider it to be an ally, not vice versa
            let isAlly = Object::getRelationship(w, obj, unit) == Relationship::ALLIES;
            info.allyMoving |= isMoving && isAlly;
            if isMoving && !considerTransient {
                continue;
            }
            if who.isInfantry && Object::isKindOf(w, unit, KindOfType::KINDOF_INFANTRY) {
                continue; // Infantry can run through infantry.
            }
            if !isAlly {
                info.enemyFixed |= !Object::canCrushOrSquish(w, obj, unit, CrushSquishTestType::TEST_CRUSH_OR_SQUISH) && who.knows(w, unit);
                continue;
            }
            let Some(ai) = w[unit].m_ai else { return (false, info) }; // can't path through not-idle units.
            if RTS::GENERALS() && !AIInterface::isIdle(w, ai) {
                return (false, info);
            }
            if !allies[..numAlly].contains(&posUnit) {
                info.allyFixedCount += 1;
                if numAlly < maxAlly {
                    allies[numAlly] = posUnit;
                    numAlly += 1
                }
            }
        }
        (true, info)
    }

    /// Whoever stands there or goes there, does the unit's player know of him? So it is for all whom nobody finds.
    pub fn isKnown(&self, id: ObjectID) -> bool {
        self.who.viewer == Viewer::Nobody || self.w.findObjectByID(id).is_none_or(|it| self.who.knows(self.w, it))
    }

    /// Checks to see if the unit can occupy the pathfind cell at x,y.
    /// Returns false if there is another unit's goal already there.
    /// Assumes your locomotor already said you can go there.
    pub fn checkDestination(&self, cellX: i32, cellY: i32, layer: PathfindLayerEnum) -> bool {
        let (w, who, cells) = (self.w, self.who, &self.pf.m_cells);
        let Room { radius, .. } = who.room;
        let checkForAircraft = who.isAircraftThatAdjustsDestination;
        if !checkForAircraft
            && layer.0 <= PathfindLayerEnum::LAYER_GROUND.0
            && self.isSquareFree(cellX - radius, cellY - radius, radius + who.room.cellsAbove(), Some(&cells.m_impassable), false)
        {
            return true;
        }
        // Of a thing without an AI only that it is there counts.
        let objID = if who.obj.is_some_and(|obj| w[obj].m_ai.is_some()) { who.id } else { ObjectID::INVALID_ID };
        who.room.around(ICoord2D { x: cellX, y: cellY }).all(|(i, j)| {
            let Some(cell) = self.pf.getCell(layer, i, j) else { return false }; // off the map, so can't place here.
            if checkForAircraft {
                let goal = cells.getGoalAircraft(cell);
                return goal == ObjectID::INVALID_ID || goal == objID || !self.isKnown(goal);
            }
            let kind = self.seen.getType(cell);
            if kind == CELL_OBSTACLE {
                return self.seen.isObstaclePresent(cell, who.ignoredObstacle);
            }
            if !RTS::GENERALS() && IS_IMPASSABLE(kind) {
                return false;
            }
            // Nobody is here, so it's ok; we got it; we are ignoring it.
            let goal = cells.getGoalUnit(cell);
            if cells.getFlags(cell) == NO_UNITS || goal == ObjectID::INVALID_ID || goal == objID || goal == who.ignoredObstacle {
                return true;
            }
            let Some(obj) = who.obj else { return !self.isKnown(goal) };
            let Some(unit) = w.findObjectByID(goal) else { return true };
            // order matters: we want to know if I consider it to be an ally, not vice versa
            if Object::getRelationship(w, obj, unit) == Relationship::ALLIES {
                return false; // Don't usurp your allies goals.  jba.
            }
            // Don't move to an occupied cell.
            cells.getFlags(cell) != UNIT_PRESENT_FIXED
                || Object::canCrushOrSquish(w, obj, unit, CrushSquishTestType::TEST_CRUSH_OR_SQUISH)
                || !who.knows(w, unit)
        })
    }

    /// Where the unit stands that has this cell
    pub fn adjustCoordToCell(&self, cellX: i32, cellY: i32, center: bool, layer: PathfindLayerEnum) -> Coord3D {
        coordOfCell(self.w, cellX, cellY, center, layer)
    }

    // ---- straight lines

    /// Can it go there in a straight line? With a field the cells of the ground remember their answers for all lines of one search.
    pub fn isLinePassable(
        &self,
        mut f: Option<&mut Field>,
        layer: PathfindLayerEnum,
        startWorld: &Coord3D,
        endWorld: &Coord3D,
        blocked: bool,
        allowPinched: bool,
    ) -> bool {
        let cells = &self.pf.m_cells;
        !self.pf.iterateCellsAlongLine(startWorld, endWorld, layer, |from, to, x, y| {
            let known = f.as_mut().filter(|_| cells.getLayer(to) == LAYER_GROUND).map(|f| (f.m_search << 16, &mut f.m_known[to.0 as usize]));
            if let Some((search, known)) = &known
                && **known & !1 == *search
            {
                return **known & 1 != 0;
            }
            let stops = !self.isCellPassable(from, to, x, y, blocked, allowPinched);
            if let Some((search, known)) = known {
                *known = search | stops as u32
            }
            stops
        })
    }
    /// linePassableCallback
    fn isCellPassable(&self, from: Option<Cell>, to: Cell, x: i32, y: i32, blocked: bool, allowPinched: bool) -> bool {
        let cells = &self.pf.m_cells;
        let layer = cells.getLayer(to);
        let (isOnMap, info) = self.checkForMovement(ICoord2D { x, y }, PathfindLayerEnum(layer as i32), self.who.room, blocked);
        if !isOnMap || info.allyFixedCount != 0 || info.enemyFixed || !allowPinched && self.seen.getPinched(to) {
            return false;
        }
        layer != LAYER_GROUND && from.is_some_and(|from| cells.getLayer(from) == layer) && cells.getType(to) == CELL_CLEAR || self.validMovement(Some(to))
    }

    /// Whether something stands between the two that a shot does not go over.
    pub fn isAttackViewBlockedByObstacle(&self, attackerPos: &Coord3D, victim: Option<Obj>, victimPos: &Coord3D) -> bool {
        let w = self.w;
        let Some(attacker) = self.who.obj else { return false };
        // Global switch to turn this off in case it doesn't work, and if the attacker doesn't need line of sight, isn't blocked.
        if !rules(w).TheAIData.m_attackUsesLineOfSight || !Object::isKindOf(w, attacker, KindOfType::KINDOF_ATTACK_NEEDS_LINE_OF_SIGHT) {
            return false;
        }
        // Don't take terrain blockage into account for the immobile, since we can't move around it. jba.
        let weapon = w[attacker].getCurrentWeapon().filter(|_| !Object::isKindOf(w, attacker, KindOfType::KINDOF_IMMOBILE));
        // A fault that is repaired: whoever has to touch his victim sees it well enough.
        if w.isOptimized() && weapon.is_some_and(|weapon| Weapon::isContactWeapon(w, weapon)) {
            return false;
        }
        if weapon.is_some() && !Weapon::isClearGoalFiringLineOfSightTerrain(w, attacker, attackerPos, victim.map_or(Target::Pos(*victimPos), Target::Object)) {
            return true;
        }
        let cells = &self.seen;
        let mut layer = victim.map_or(PathfindLayerEnum::LAYER_GROUND, |victim| w[victim].m_layer);
        let obstacleAtVictim = self.pf.getCellAt(layer, victimPos).map_or(ObjectID::INVALID_ID, |cell| cells.getObstacleID(cell));
        let mut skipCount = 0;
        if w[attacker].m_layer != PathfindLayerEnum::LAYER_GROUND {
            // srj -- someone wanna tell me what this magic number means?
            // jba - Yes, it means that if someone is on a bridge, or rooftop, they can see 3 pathfind cells out of whatever they are standing on.
            // srj -- awesome! thank you very much :-)
            skipCount = 3;
            if layer == PathfindLayerEnum::LAYER_GROUND {
                layer = w[attacker].m_layer
            }
        }
        let slaver = |of| SlavedUpdate_getSlaverID(w, of);
        let idOf = |of: Option<Obj>| of.map_or(ObjectID::INVALID_ID, |of| w.getID(of));
        // We never block our own view, nor does the object we're trying to attack, nor the item to which he or we are slaved, nor our container.
        // Victim is inside the bounds of another object.  We don't let this block us, as usually it is on the edge and it looks like we should be able to shoot it. jba.
        let see_through =
            [self.who.id, idOf(victim), victim.map_or(ObjectID::INVALID_ID, slaver), idOf(w[attacker].m_containedBy), slaver(attacker), obstacleAtVictim];
        self.pf.iterateCellsAlongLine(attackerPos, victimPos, layer, |_, to, _, _| {
            if skipCount > 0 {
                skipCount -= 1;
                return false;
            }
            if cells.getType(to) != CELL_OBSTACLE || cells.isObstacleTransparent(to) {
                return false;
            }
            let obstacle = cells.getObstacleID(to);
            // as in WeaponTemplate::shouldProjectileCollideWith: of what is not yet built nothing stands there.
            let isUnfinished =
                || w.isOptimized() && w.findObjectByID(obstacle).is_some_and(|it| w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION));
            !see_through.contains(&obstacle) && !isUnfinished()
        })
    }
}

/// adjustCoordToCell
pub fn coordOfCell(w: &W, cellX: i32, cellY: i32, center: bool, layer: PathfindLayerEnum) -> Coord3D {
    let of = |cell: i32| {
        if center { (cell as Real + 0.5) * PATHFIND_CELL_SIZE_F } else { ((cell as f64 + 0.05) * PATHFIND_CELL_SIZE_F as f64) as Real }
    };
    let (x, y) = (of(cellX), of(cellY));
    Coord3D { x, y, z: TerrainLogic_getLayerHeight(w, x, y, layer) }
}

impl Pathfinder {
    /// Uses Bresenham line algorithm from www.gamedev.net. `stops` gets the cell from which the line comes, the cell itself and its place, and says whether the line ends there. That is the answer too.
    pub fn iterateCellsAlongLine(
        &self,
        startWorld: &Coord3D,
        endWorld: &Coord3D,
        layer: PathfindLayerEnum,
        stops: impl FnMut(Option<Cell>, Cell, i32, i32) -> bool,
    ) -> bool {
        self.iterateCells(self.worldToCell(startWorld).0, self.worldToCell(endWorld).0, layer, stops)
    }
    pub fn iterateCells(&self, start: ICoord2D, end: ICoord2D, layer: PathfindLayerEnum, mut stops: impl FnMut(Option<Cell>, Cell, i32, i32) -> bool) -> bool {
        let (delta_x, delta_y) = ((end.x - start.x).abs(), (end.y - start.y).abs());
        let (xinc, yinc) = (if end.x >= start.x { 1 } else { -1 }, if end.y >= start.y { 1 } else { -1 });
        // The longer side goes on with each step, the shorter one when the numerator is full, and each of the two comes to a cell of its own.
        let isWide = delta_x >= delta_y;
        let (den, numadd) = if isWide { (delta_x, delta_y) } else { (delta_y, delta_x) };
        let (long, short) = if isWide { ((xinc, 0), (0, yinc)) } else { ((0, yinc), (xinc, 0)) };
        let (mut x, mut y, mut num) = (start.x, start.y, den / 2);
        let mut from = None;
        for _ in 0..=den {
            let Some(to) = self.getCell(layer, x, y) else { return false };
            if stops(from, to, x, y) {
                return true;
            }
            from = Some(to);
            num += numadd; // Increase the numerator by the top of the fraction
            if num >= den {
                num -= den; // Calculate the new numerator value
                x += short.0;
                y += short.1;
                let Some(to) = self.getCell(layer, x, y) else { return false };
                if stops(from, to, x, y) {
                    return true;
                }
                from = Some(to)
            }
            x += long.0;
            y += long.1
        }
        false
    }
    pub fn surfacesAt(&self, layer: PathfindLayerEnum, pos: &Coord3D) -> u32 {
        // off the map? call it CELL_CLEAR...
        validLocomotorSurfacesForCellType(self.getCellOf(layer, pos).map_or(CELL_CLEAR, |cell| self.m_cells.getType(cell)))
    }
}
