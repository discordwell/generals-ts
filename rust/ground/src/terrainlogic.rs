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

//! Translated to Rust and changed: TerrainLogic.cpp and W3DTerrainLogic.cpp.

use crate::{
    Areas, Bridge, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, MapFile, MapObject, PolygonTrigger, SidesInfo, TrainTrack, Waypoint, Waypoints, WorldHeightMap, word,
};
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, ICoord3D, REAL_TO_INT, REAL_TO_INT_FLOOR, Region2D, Region3D, sqr};
use math::matrix3d::{Matrix3D, makeAlignToNormalMatrix};
use math::real::toInt;
use math::tri::Point_In_Triangle_2D;
use math::trig::{Cos, Sin, Sqrt};
use math::vector3::Vector3;
use object::*;
use std::collections::BTreeMap;
use std::sync::{Arc, Mutex};
use text::{AsciiString, NameKeyGenerator};
use world::{One, World};
use xfer::State;

/// So near to a bridge or a wall somebody is on it.
const LAYER_Z_CLOSE_ENOUGH_F: Real = 10.0;
/// The dead of a flood
const HUGE_DAMAGE_AMOUNT: Real = 999999.0;

fields! {
    /// DynamicWaterEntry: water that rises or falls
    #[derive(Clone)]
    pub struct DynamicWaterEntry, state {
        /// Which area of water
        waterTable: u32, state;
        /// how much height to add to the water each frame (negative=lowering)
        changePerFrame: Real, state;
        /// the target height we want to be at
        targetHeight: Real, state;
        /// amount of damage to do to objects that are underwater
        damageAmount: Real, state;
        /// we need to keep track of this ourselves cause the height is represented with ints
        currentHeight: Real, state;
    }
}

/// Logical terrain representation for the game logic side.
#[derive(Default)]
pub struct TerrainLogic {
    pub m_map: WorldHeightMap,
    pub m_activeBoundary: usize,
    m_mapMinZ: Real,
    m_mapMaxZ: Real,
    pub m_waypoints: Waypoints,
    /// The newest first, as in the original's list
    pub m_bridges: Vec<Bridge>,
    pub m_bridgeDamageStatesChanged: bool,
    /// ThePolygonTriggerListPtr. A PolygonTriggerRef is a place in this list.
    pub m_triggers: Vec<PolygonTrigger>,
    /// Which of them lie where, all of them and the water alone
    areas: Areas,
    waters: Areas,
    /// Scripts call them by their names, several times for each computer player in each of their turns.
    byName: BTreeMap<AsciiString, usize>,
    m_waterToUpdate: Vec<DynamicWaterEntry>,
    /// What else the file has: where the things of the map stand, its sides and teams
    pub objects: Vec<MapObject>,
    pub worldDict: formats::datachunk::Dict,
    timeOfDay: Option<i32>,
    pub sides: Vec<SidesInfo>,
    pub teams: Vec<formats::datachunk::Dict>,
    names: NameKeyGenerator,
    /// Those on which a train has run so far, each with the number of its first waypoint
    pub(crate) tracks: Mutex<Vec<(i32, Arc<TrainTrack>)>>,
    /// For a test: a level field, with its middle at 0, 0, which no map has
    field: Option<Region3D>,
}
impl One for TerrainLogic {
    const NUMBER: usize = ones::TERRAIN_LOGIC;
}
/// What a game changes of its map. The rest both have from the file.
impl State for TerrainLogic {
    fn put(&self, to: &mut Vec<u8>) {
        self.m_map.put(to);
        (self.m_activeBoundary as u32).put(to);
        (self.m_mapMinZ, self.m_mapMaxZ).put(to);
        self.m_bridges.put(to);
        self.m_bridgeDamageStatesChanged.put(to);
        self.m_triggers.put(to);
        self.m_waterToUpdate.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.m_map.take(from)?;
        let mut boundary = 0u32;
        boundary.take(from)?;
        self.m_activeBoundary = boundary as usize;
        self.m_mapMinZ.take(from)?;
        self.m_mapMaxZ.take(from)?;
        self.m_bridges.take(from)?;
        self.m_bridgeDamageStatesChanged.take(from)?;
        self.m_triggers.take(from)?;
        self.m_waterToUpdate.take(from)?;
        self.index();
        Ok(())
    }
    fn retime(&mut self, unit: xfer::Unit, to: xfer::Retime) {
        self.m_waterToUpdate.retime(unit, to)
    }
}

impl TerrainLogic {
    pub fn new(map: WorldHeightMap) -> TerrainLogic {
        let mut it = TerrainLogic { m_map: map, ..Default::default() };
        it.findExtremes();
        it
    }
    /// m_timeOfDay and m_weather of the global data, which a map changes
    pub fn timeAndWeather(&self, d: &rules::GlobalData) -> (TimeOfDay, Weather) {
        let weather = self.key(b"weather").and_then(|key| self.worldDict.getInt(key));
        (self.timeOfDay.map_or(d.m_timeOfDay, TimeOfDay), weather.map_or(d.m_weather, Weather))
    }
    pub fn field(extent: Region3D) -> TerrainLogic {
        TerrainLogic { field: Some(extent), ..Self::new(WorldHeightMap::flat(1, 1, 0)) }
    }
    /// loadMap: of a map's file, unpacked. Bridges come from whoever knows their models and templates: `addBridge`.
    /// `names` begins with those of the rules, and the ground keeps it: the keys of its dictionaries are those of `key`.
    pub fn loadMap(bytes: &[u8], mut names: NameKeyGenerator, waterExtent: (Real, Real), isOptimized: bool) -> formats::datachunk::Result<TerrainLogic> {
        let map = MapFile::read(bytes, &mut names, waterExtent, isOptimized)?;
        let mut it = TerrainLogic {
            m_map: map.heights,
            m_triggers: map.triggers,
            worldDict: map.worldDict,
            timeOfDay: map.timeOfDay,
            sides: map.sides,
            teams: map.teams,
            ..Default::default()
        };
        it.findExtremes();
        it.index();
        let mut key = |name: &[u8]| names.nameToKey(name);
        let (id, name, biDirectional) = (key(b"waypointID"), key(b"waypointName"), key(b"waypointPathBiDirectional"));
        let labels = [&b"waypointPathLabel1"[..], b"waypointPathLabel2", b"waypointPathLabel3"].map(&mut key);
        for object in map.objects.iter().filter(|object| object.isWaypoint) {
            let (d, at) = (&object.m_properties, &object.m_location);
            let way = Waypoint {
                m_id: d.getInt(id).unwrap_or(0),
                m_name: word(d, name).into(),
                // Snap the waypoint down to the terrain.
                m_location: Coord3D { z: it.m_map.getGroundHeight(at.x, at.y), ..*at },
                m_pathLabels: labels.map(|label| word(d, label).into()),
                m_biDirectional: d.getBool(biDirectional).unwrap_or(false),
                ..Default::default()
            };
            it.m_waypoints.0.push(way)
        }
        // The last one of the file is the first of the list.
        it.m_waypoints.0.reverse();
        it.m_waypoints.addWaypointLinks(&map.waypointLinks);
        it.objects = map.objects;
        it.names = names;
        Ok(it)
    }
    /// The key of a name in the dictionaries of the map. None has it when there is no key.
    pub fn key(&self, name: &[u8]) -> Option<text::NameKeyType> {
        self.names.findKey(name)
    }
    fn findExtremes(&mut self) {
        let (least, most) = self.m_map.m_data.iter().fold((255, 0), |(least, most), z| (least.min(*z), most.max(*z)));
        (self.m_mapMinZ, self.m_mapMaxZ) = (least as Real * MAP_HEIGHT_SCALE, most as Real * MAP_HEIGHT_SCALE)
    }
    pub fn setTriggers(&mut self, triggers: Vec<PolygonTrigger>) {
        self.m_triggers = triggers;
        self.index()
    }
    /// More areas, behind those that there are: a computer that takes somebody's place asks for some that a map may lack.
    pub fn addAreas(&mut self, areas: Vec<PolygonTrigger>) {
        if !areas.is_empty() {
            self.m_triggers.extend(areas);
            self.index()
        }
    }
    fn index(&mut self) {
        self.areas = Areas::new(&self.m_triggers, |_| true);
        self.waters = Areas::new(&self.m_triggers, |it| it.m_isWaterArea);
        // Of several with the same name the first one counts.
        self.byName = self.m_triggers.iter().enumerate().rev().map(|(at, it)| (it.m_triggerName.clone(), at)).collect()
    }

    // ---- how far it goes

    /// Get the 3D extent of the terrain in world coordinates: of what is played on now
    pub fn getExtent(&self) -> Region3D {
        let boundary = self.m_map.m_boundaries.get(self.m_activeBoundary).copied().unwrap_or_default();
        self.extent(boundary.x as Real * MAP_XY_FACTOR, boundary.y as Real * MAP_XY_FACTOR)
    }
    /// Get the 3D largest bounds defined in the map.
    pub fn getMaximumPathfindExtent(&self) -> Region3D {
        let most = |get: fn(&math::basetype::ICoord2D) -> i32| self.m_map.m_boundaries.iter().map(get).max().unwrap_or(0).max(0) as Real * MAP_XY_FACTOR;
        self.extent(most(|it| it.x), most(|it| it.y))
    }
    fn extent(&self, x: Real, y: Real) -> Region3D {
        if let Some(field) = self.field {
            return field;
        }
        Region3D { lo: Coord3D { x: 0.0, y: 0.0, z: self.m_mapMinZ }, hi: Coord3D { x, y, z: self.m_mapMaxZ } }
    }
    /// getExtentIncludingBorder
    pub fn getExtentIncludingBorder(&self) -> Region3D {
        let border = self.m_map.m_borderSize as Real * MAP_XY_FACTOR;
        let mut extent = self.extent(self.m_map.m_width as Real * MAP_XY_FACTOR - border, self.m_map.m_height as Real * MAP_XY_FACTOR - border);
        (extent.lo.x, extent.lo.y) = (0.0 - border, 0.0 - border);
        extent
    }

    // ---- heights

    #[inline]
    pub fn getGroundHeight(&self, x: Real, y: Real) -> Real {
        self.m_map.getGroundHeight(x, y)
    }
    /// Get the height considering the layer.
    pub fn getLayerHeight(&self, w: &W, x: Real, y: Real, layer: PathfindLayerEnum) -> Real {
        self.heightOf(w, x, y, layer, true)
    }
    /// The same beside the bridge too, as if it went on for ever
    pub fn getLayerHeightUnclipped(&self, w: &W, x: Real, y: Real, layer: PathfindLayerEnum) -> Real {
        self.heightOf(w, x, y, layer, false)
    }
    fn heightOf(&self, w: &W, x: Real, y: Real, layer: PathfindLayerEnum, clip: bool) -> Real {
        let height = self.m_map.getGroundHeight(x, y);
        if layer == PathfindLayerEnum::LAYER_GROUND {
            return height;
        }
        let at = Coord3D { x, y, z: height };
        if layer == PathfindLayerEnum::LAYER_WALL {
            return if !clip || Pathfinder_isPointOnWall(w, &at) { Pathfinder_getWallHeight(w) } else { height };
        }
        // Don't return bridge height if it's in the ground.
        let bridge = self.bridgeOf(layer).filter(|bridge| !clip || bridge.isPointOnBridge(&at));
        bridge.map(|bridge| bridge.getBridgeHeight(&at)).filter(|it| *it > height).unwrap_or(height)
    }
    /// The same with the normal there
    pub fn getLayerHeightAndNormal(&self, w: &W, x: Real, y: Real, layer: PathfindLayerEnum) -> (Real, Coord3D) {
        let height = self.getLayerHeight(w, x, y, layer);
        let at = Coord3D { x, y, z: height };
        // An oddity of the original: on a bridge that lies in the ground the normal is still the bridge's.
        let bridge = if layer == PathfindLayerEnum::LAYER_WALL { None } else { self.findBridgeLayerAt(&at, layer) };
        (height, bridge.map_or_else(|| self.m_map.getNormal(x, y), Bridge::getNormal))
    }
    /// given angle and position, return the matrix aligning this position with the ground
    pub fn alignOnTerrain(&self, w: &W, angle: Real, pos: &Coord3D, stickToGround: bool) -> (Matrix3D, PathfindLayerEnum) {
        let layer = self.getLayerForDestination(w, pos);
        // get the normal of the terrain at our position
        let (mut terrainAtPos, normal) = self.getLayerHeightAndNormal(w, pos.x, pos.y, layer);
        if layer != PathfindLayerEnum::LAYER_GROUND {
            // @todo - fix brutal hack for bridges that are too high. jba
            terrainAtPos += 2.5
        }
        let mut mtx = makeAlignToNormalMatrix(angle, &vector(pos), &vector(&normal));
        if stickToGround {
            mtx.Set_Z_Translation(terrainAtPos)
        }
        (mtx, layer)
    }

    // ---- bridges, and the walls on whose top one walks: these are the path finder's

    /// Find the bridge at a location.
    pub fn findBridgeAt(&self, pos: &Coord3D) -> Option<&Bridge> {
        self.m_bridges.iter().find(|bridge| bridge.isPointOnBridge(pos))
    }
    pub fn findBridgeAt_mut(&mut self, pos: &Coord3D) -> Option<&mut Bridge> {
        self.m_bridges.iter_mut().find(|bridge| bridge.isPointOnBridge(pos))
    }
    /// Note that the layer value will be used to resolve crossing bridges.
    pub fn findBridgeLayerAt(&self, pos: &Coord3D, layer: PathfindLayerEnum) -> Option<&Bridge> {
        self.bridgeOf(layer).filter(|bridge| bridge.isPointOnBridge(pos))
    }
    /// The one with this layer
    pub fn bridgeOf(&self, layer: PathfindLayerEnum) -> Option<&Bridge> {
        self.m_bridges.iter().find(|bridge| bridge.m_layer == layer && layer != PathfindLayerEnum::LAYER_GROUND)
    }
    /// The one that is this object
    pub fn bridgeWithID(&self, id: ObjectID) -> Option<&Bridge> {
        self.m_bridges.iter().find(|bridge| bridge.bridgeObjectID == id)
    }
    /// Returns the layer id for the bridge, if any, at this destination.  Otherwise return LAYER_GROUND.
    pub fn getLayerForDestination(&self, w: &W, pos: &Coord3D) -> PathfindLayerEnum {
        self.layerFor(w, pos, false, Real::abs, |best, delta| delta < best)
    }
    /// this is just like getLayerForDestination, but always return the highest layer that will be <= z at that point (unlike getLayerForDestination, which will return the closest layer)
    pub fn getHighestLayerForDestination(&self, w: &W, pos: &Coord3D, onlyHealthyBridges: bool) -> PathfindLayerEnum {
        // must be ABOVE (or on) the bridge for this call. (srj)
        self.layerFor(w, pos, onlyHealthyBridges, |above| above, |best, delta| delta >= 0.0 && delta.abs() < best.abs())
    }
    /// `distance`: of how far it is above something, or with less than 0 below it
    fn layerFor(&self, w: &W, pos: &Coord3D, onlyHealthyBridges: bool, distance: fn(Real) -> Real, isBetter: fn(Real, Real) -> bool) -> PathfindLayerEnum {
        let wallHeight = Pathfinder_getWallHeight(w);
        let mut best = (distance(pos.z - self.getGroundHeight(pos.x, pos.y)), PathfindLayerEnum::LAYER_GROUND);
        let toWall = distance(pos.z - wallHeight);
        if best.0 > wallHeight / 2.0 && Pathfinder_isPointOnWall(w, pos) && isBetter(best.0, toWall) {
            best = (toWall, PathfindLayerEnum::LAYER_WALL)
        }
        for bridge in &self.m_bridges {
            if onlyHealthyBridges && bridge.isBroken() || !bridge.isPointOnBridge(pos) {
                continue;
            }
            let delta = distance(pos.z - bridge.getBridgeHeight(pos));
            if isBetter(best.0, delta) {
                best = (delta, bridge.m_layer)
            }
        }
        best.1
    }

    /// Returns true if the object is close enough to interact with the bridge for pathfinding.
    pub fn objectInteractsWithBridgeLayer(&self, w: &W, obj: Obj, layer: PathfindLayerEnum, considerBridgeHealth: bool) -> bool {
        if layer == PathfindLayerEnum::LAYER_GROUND {
            return false;
        }
        let pos = w[obj].getPosition();
        if layer == PathfindLayerEnum::LAYER_WALL {
            // objects on the wall can't fall off :)
            return w[obj].m_layer == PathfindLayerEnum::LAYER_WALL || Pathfinder_isPointOnWall(w, pos);
        }
        let Some(bridge) = self.bridgeOf(layer) else { return false };
        // make sure it's not destroyed. can't interact with dead bridges.
        (bridge.isPointOnBridge(pos) || isObjectOnBridgeEnd(&w[obj], bridge))
            && (pos.z - bridge.getBridgeHeight(pos)).abs() <= LAYER_Z_CLOSE_ENOUGH_F
            && !(considerBridgeHealth && bridge.isBroken())
    }
    /// Returns true if the object is close to one or the other end of the bridge.
    pub fn objectInteractsWithBridgeEnd(&self, w: &W, obj: Obj, layer: PathfindLayerEnum) -> bool {
        let pos = w[obj].getPosition();
        self.bridgeOf(layer).is_some_and(|bridge| isObjectOnBridgeEnd(&w[obj], bridge) && (pos.z - bridge.getBridgeHeight(pos)).abs() <= LAYER_Z_CLOSE_ENOUGH_F)
    }
    /// Damage state just changed: it is whole again, or broken.
    pub fn isBridgeRepaired(&self, id: ObjectID) -> bool {
        self.bridgeWithID(id).is_some_and(|bridge| bridge.damageStateChanged && !bridge.isBroken())
    }
    pub fn isBridgeBroken(&self, id: ObjectID) -> bool {
        self.bridgeWithID(id).is_some_and(|bridge| bridge.damageStateChanged && bridge.isBroken())
    }

    // ---- areas and water

    /// The areas in which a place lies, in the order of the list. Trigger areas compare on xy only.
    pub fn areasAt(&self, x: i32, y: i32) -> impl Iterator<Item = PolygonTriggerRef> + '_ {
        self.areas.at(&self.m_triggers, x, y).map(PolygonTriggerRef::new)
    }
    pub fn trigger(&self, it: PolygonTriggerRef) -> Option<&PolygonTrigger> {
        self.m_triggers.get(it.index())
    }
    pub fn pointInTrigger(&self, it: PolygonTriggerRef, pos: &Coord3D) -> bool {
        self.trigger(it).is_some_and(|area| area.pointInTrigger(REAL_TO_INT(pos.x), REAL_TO_INT(pos.y)))
    }
    /// Given a name, return the associated trigger area
    pub fn getTriggerAreaByName(&self, name: &[u8]) -> Option<PolygonTriggerRef> {
        self.byName.get(name).copied().map(PolygonTriggerRef::new)
    }
    /// getWaterHandle: the area of water with the highest water at the location
    pub fn getWaterHandle(&self, x: Real, y: Real) -> Option<usize> {
        let (mut water, mut waterZ) = (None, 0.0);
        for it in self.waters.at(&self.m_triggers, REAL_TO_INT_FLOOR(x + 0.5), REAL_TO_INT_FLOOR(y + 0.5)) {
            let z = self.m_triggers[it].getWaterHeight();
            if z >= waterZ {
                (water, waterZ) = (Some(it), z)
            }
        }
        water
    }
    /// See if a location is underwater, and what the water height is.
    #[inline]
    pub fn isUnderwater(&self, x: Real, y: Real) -> Option<Real> {
        let waterZ = self.m_triggers[self.getWaterHandle(x, y)?].getWaterHeight();
        (self.getGroundHeight(x, y) < waterZ).then_some(waterZ)
    }
    pub fn getWaterHandleByName(&self, name: &[u8]) -> Option<usize> {
        self.m_triggers.iter().position(|it| it.m_isWaterArea && *it.m_triggerName == *name)
    }

    // ---- edges of the map

    /// Returns the ground aligned point on the bounding box closest to the given point
    pub fn findClosestEdgePoint(&self, to: &Coord3D) -> Coord3D {
        let Region3D { lo, hi } = self.getExtent();
        let edges = [(to.y - lo.y, to.x, lo.y), (to.x - hi.x, hi.x, to.y), (to.y - hi.y, to.x, hi.y), (to.x - lo.x, lo.x, to.y)];
        let closest = edges.into_iter().reduce(|best, it| if it.0.abs() < best.0.abs() { it } else { best }).unwrap_or_default();
        Coord3D { x: closest.1, y: closest.2, z: self.getGroundHeight(closest.1, closest.2) }
    }
    /// Returns the ground aligned point on the bounding box farthest from the given point
    // Lorenzen was here
    pub fn findFarthestEdgePoint(&self, from: &Coord3D) -> Coord3D {
        let extent = self.getExtent();
        let x = if from.x < extent.width() / 2.0 { extent.hi.x } else { extent.lo.x };
        let y = if from.y < extent.height() / 2.0 { extent.hi.y } else { extent.lo.y };
        Coord3D { x, y, z: self.getGroundHeight(x, y) }
    }

    // ---- what a game does to the ground

    /// setRawMapHeight: it only goes down.
    fn lower(&mut self, x: i32, y: i32, height: i32) {
        let (x, y) = (x + self.m_map.m_borderSize, y + self.m_map.m_borderSize);
        if self.m_map.getHeight(x, y) as i32 > height {
            self.m_map.setRawHeight(x, y, height as u8)
        }
    }
    /// The points of the map in a shape: column by column, each from the south. The C++ begins at 0 and not at the building.
    fn pointsIn(&self, (fromX, toX): (Real, Real), toY: Real, isIn: impl Fn(Real, Real) -> bool) -> Vec<(i32, i32)> {
        // No map has more cells in a row, and what lies farther is not ground.
        const FARTHEST_CELL: i32 = 10_000;
        let cell = |at: Real| REAL_TO_INT_FLOOR(at / MAP_XY_FACTOR).clamp(-FARTHEST_CELL, FARTHEST_CELL);
        let all = (cell(fromX)..=cell(toX)).flat_map(|x| (0..=cell(toY)).map(move |y| (x, y)));
        all.filter(|(x, y)| isIn(*x as Real * MAP_XY_FACTOR, *y as Real * MAP_XY_FACTOR)).collect()
    }
    /// Flatten the terrain under a building.
    pub fn flattenTerrain(&mut self, pos: &Coord3D, angle: Real, geom: &GeometryInfo) {
        if geom.m_isSmall {
            return;
        }
        let isBox = geom.m_type == GeometryType::GEOMETRY_BOX;
        let points = if isBox {
            let (c, s) = (Cos(angle), Sin(angle));
            let (xc, xs, yc, ys) = (geom.m_majorRadius * c, geom.m_majorRadius * s, geom.m_minorRadius * c, geom.m_minorRadius * s);
            let at = |X: Real, Y: Real| Vector3 { X, Y, Z: 0.0 };
            let topLeft = at(pos.x - xc - ys, pos.y + yc - xs);
            let topRight = at(pos.x + xc - ys, pos.y + yc + xs);
            let bottomRight = at(pos.x + xc + ys, pos.y - yc + xs);
            let bottomLeft = at(pos.x - xc + ys, pos.y - yc - xs);
            let corners = [&topLeft, &topRight, &bottomRight, &bottomLeft];
            let least = corners.iter().fold(topLeft.X, |least, it| if least > it.X { it.X } else { least });
            let most = corners.iter().fold(topLeft.X, |most, it| if most < it.X { it.X } else { most });
            let highest = corners.iter().fold(topLeft.Y, |most, it| if most < it.Y { it.Y } else { most });
            self.pointsIn((least, most), highest, |X, Y| {
                let mut flags = 0;
                let it = at(X, Y);
                Point_In_Triangle_2D(&topLeft, &topRight, &bottomLeft, &it, 0, 1, &mut flags)
                    || Point_In_Triangle_2D(&topRight, &bottomRight, &bottomLeft, &it, 0, 1, &mut flags)
            })
        } else {
            let radius = geom.m_majorRadius;
            self.pointsIn((pos.x - radius, pos.x + radius), pos.y + radius, |x, y| sqr(x - pos.x) + sqr(y - pos.y) < sqr(radius))
        };
        if points.is_empty() {
            return;
        }
        let height = |it: &TerrainLogic, x: i32, y: i32| it.getGroundHeight(x as Real * MAP_XY_FACTOR, y as Real * MAP_XY_FACTOR);
        let totalHeight = points.iter().fold(0.0, |total, (x, y)| total + height(self, *x, *y));
        let avgHeight = totalHeight / points.len() as Real;
        let mut rawDataHeight = REAL_TO_INT_FLOOR(0.5 + avgHeight / MAP_HEIGHT_SCALE);
        if isBox {
            // Compare to the height at the building's origin, because setRawMapHeight will only lower, not raise.  jba
            rawDataHeight = rawDataHeight.min(REAL_TO_INT_FLOOR(self.getGroundHeight(pos.x, pos.y) / MAP_HEIGHT_SCALE))
        }
        // Each with the eight around it
        for (x, y) in points {
            for (dx, dy) in [(0, 0), (-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (1, -1), (-1, 1)] {
                self.lower(x + dx, y + dy, rawDataHeight)
            }
        }
    }
    /// Dig a deep circular gorge into the terrain beneath an object.
    pub fn createCraterInTerrain(&mut self, pos: &Coord3D, geom: &GeometryInfo) {
        let radius = geom.m_majorRadius;
        if geom.m_isSmall || radius <= 0.0 {
            return;
        }
        for (x, y) in self.pointsIn((pos.x - radius, pos.x + radius), pos.y + radius, |_, _| true) {
            let distance = Sqrt(sqr(x as Real * MAP_XY_FACTOR - pos.x) + sqr(y as Real * MAP_XY_FACTOR - pos.y));
            if distance < radius {
                let displacementAmount = radius * (1.0 - distance / radius);
                let height = self.m_map.getHeight(x + self.m_map.m_borderSize, y + self.m_map.m_borderSize) as Real - displacementAmount;
                self.lower(x, y, toInt(if height > 1.0 { height } else { 1.0 }))
            }
        }
    }
    /// The height of an area of water, in whole numbers. It answers the old one.
    fn putWaterHeight(&mut self, water: usize, height: Real) -> Real {
        let area = &mut self.m_triggers[water];
        let before = area.getWaterHeight();
        area.m_points.iter_mut().for_each(|point| *point = ICoord3D { z: toInt(height), ..*point });
        before
    }
}

/// The part that objectInteractsWithBridgeLayer and objectInteractsWithBridgeEnd have in common
fn isObjectOnBridgeEnd(obj: &Object, bridge: &Bridge) -> bool {
    let (pos, radius) = (obj.getPosition(), obj.m_geometryInfo.m_minorRadius + PATHFIND_CELL_SIZE_F / 2.0);
    let corner = |by: Real| math::basetype::Coord2D { x: pos.x + by, y: pos.y + by };
    bridge.isCellOnEnd(&Region2D { lo: corner(-radius), hi: corner(radius) })
}

// ---- what it does in a game

/// TerrainLogic::update
pub fn update(w: &mut World) {
    // bridge damage states have not changed this frame now
    if w.ask(haveScriptsLooked) {
        w.the_mut::<TerrainLogic>().m_bridgeDamageStatesChanged = false
    }
    let count = w.the::<TerrainLogic>().m_waterToUpdate.len();
    if count == 0 {
        return;
    }
    w.now_nobody(|w| {
        // we're not doing damage every frame from the water because it's an expensive process
        let doDamageThisFrame = w.getFrame().is_multiple_of(stepsPerSecond(w));
        for i in (0..count).rev() {
            let entry = w.the::<TerrainLogic>().m_waterToUpdate[i].clone();
            let (water, change) = (entry.waterTable as usize, entry.changePerFrame);
            let next = entry.currentHeight + change;
            // check to see if this change per frame will get us to our target height
            if if change > 0.0 { next >= entry.targetHeight } else { next <= entry.targetHeight } {
                // make the final water height change, note we do damage on the final transition in all situations
                setWaterHeight(w, water, entry.targetHeight, entry.damageAmount, true);
                w.the_mut::<TerrainLogic>().m_waterToUpdate.swap_remove(i);
            } else {
                w.the_mut::<TerrainLogic>().m_waterToUpdate[i].currentHeight = next;
                setWaterHeight(w, water, next, if doDamageThisFrame { entry.damageAmount } else { 0.0 }, false)
            }
        }
    })
}
/// Set the water height.  If the water rises, then any objects that now find themselves underwater will be damaged by the amount provided in the parameter 'damageAmount'
pub fn setWaterHeight(w: &mut Now, water: usize, height: Real, damageAmount: Real, forcePathfindUpdate: bool) {
    let it = w.the_mut::<TerrainLogic>();
    let previousHeight = it.putWaterHeight(water, height);
    let (height, bounds) = (it.m_triggers[water].getWaterHeight(), it.m_triggers[water].m_bounds);
    // changes in the water level force us to recalculate the pathfinding map
    if forcePathfindUpdate || previousHeight != height {
        Pathfinder_forceMapRecalculation(w)
    }
    // if the water height has risen, we need apply water damage to things that are now under the water
    if damageAmount > 0.0 && height > previousHeight {
        let (width, high) = (bounds.hi.x as Real - bounds.lo.x as Real, bounds.hi.y as Real - bounds.lo.y as Real);
        let center = Coord3D { x: bounds.lo.x as Real + width / 2.0, y: bounds.lo.y as Real + high / 2.0, z: 0.0 };
        // the max radius to scan around us is the diagonal of the bounding region
        let maxDist = Sqrt(width * width + high * high);
        let all = iterateObjectsInRange(w, Around::Pos(center), maxDist, DistanceCalculationType::FROM_CENTER_2D, |_| true);
        for (obj, _) in all {
            let pos = *w[obj].getPosition();
            if w.the::<TerrainLogic>().isUnderwater(pos.x, pos.y).is_some() {
                let mut info = DamageInfo::default();
                info.in_.m_damageType = DamageType::DAMAGE_WATER;
                info.in_.m_deathType = DeathType::DEATH_NORMAL;
                info.in_.m_sourceID = ObjectID::INVALID_ID;
                info.in_.m_amount = damageAmount;
                Object_attemptDamage(w, obj, &mut info)
            }
        }
    }
}
/// Change the height of a water table over time
pub fn changeWaterHeightOverTime(w: &mut Now, water: usize, finalHeight: Real, transitionTimeInSeconds: Real, damageAmount: Real) {
    let frames = stepsPerSecond(w) as Real * transitionTimeInSeconds;
    let it = w.the_mut::<TerrainLogic>();
    // if we don't have room, oops!
    if it.m_waterToUpdate.len() >= TerrainLogic_MAX_DYNAMIC_WATER as usize {
        return;
    }
    // if this water table already has an entry in the array to update, remove it
    while let Some(i) = it.m_waterToUpdate.iter().position(|entry| entry.waterTable as usize == water) {
        it.m_waterToUpdate.swap_remove(i);
    }
    let currentHeight = it.m_triggers[water].getWaterHeight();
    it.m_waterToUpdate.push(DynamicWaterEntry {
        waterTable: water as u32,
        changePerFrame: (finalHeight - currentHeight) / frames,
        targetHeight: finalHeight,
        damageAmount,
        currentHeight,
    })
}

/// TerrainLogic::deleteBridge: the bridge at this place, its object and the way over it
pub fn deleteBridge(w: &mut Now, pos: &Coord3D) {
    let Some((layer, id)) = w.the::<TerrainLogic>().findBridgeAt(pos).map(|it| (it.m_layer, it.bridgeObjectID)) else { return };
    // The path finder still has to find it: it closes the cells where the bridge was.
    Pathfinder_changeBridgeState(w, layer, false);
    w.the_mut::<TerrainLogic>().m_bridges.retain(|it| it.bridgeObjectID != id);
    if let Some(it) = w.findObjectByID(id) {
        TheGameLogic_destroyObject(w, it)
    }
}

/// Adds a bridge's logical info. It gets its layer from the path finder.
pub fn addBridge(w: &mut World, mut bridge: Bridge) {
    w.the_mut::<TerrainLogic>().m_bridges.insert(0, bridge.clone());
    // Until it has a layer nobody finds it.
    bridge.m_layer = Pathfinder_addBridge(w);
    w.the_mut::<TerrainLogic>().m_bridges[0] = bridge
}
/// Updates bridge's damage info.
pub fn updateBridgeDamageStates(w: &mut Now) {
    for i in 0..w.the::<TerrainLogic>().m_bridges.len() {
        let bridge = &mut w.the_mut::<TerrainLogic>().m_bridges[i];
        bridge.damageStateChanged = false;
        let (id, curState, layer) = (bridge.bridgeObjectID, bridge.curDamageState, bridge.m_layer);
        if id == ObjectID::INVALID_ID {
            continue;
        }
        let Some(object) = w.findObjectByID(id) else {
            w.the_mut::<TerrainLogic>().m_bridges[i].bridgeObjectID = ObjectID::INVALID_ID;
            continue;
        };
        let Some(damageState) = Object::getActiveBody(w, object).map(|body| w[body].m_curDamageState) else { continue };
        if damageState == curState {
            continue;
        }
        w.the_mut::<TerrainLogic>().m_bridges[i].curDamageState = damageState;
        let isBroken = damageState == BodyDamageType::BODY_RUBBLE;
        if !isBroken && curState != BodyDamageType::BODY_RUBBLE {
            continue;
        }
        Pathfinder_changeBridgeState(w, layer, !isBroken);
        w.the_mut::<TerrainLogic>().m_bridges[i].damageStateChanged = true;
        if isBroken {
            // The object fell off the bridge. Destroy it. Don't consider the bridge health, 'cuz it's already dead. (srj)
            let onIt: Vec<Obj> = w.all::<Object>().filter(|it| w[*it].m_layer == layer).collect();
            let mut onIt: Vec<(u32, Obj)> = onIt.into_iter().map(|it| (w.number(it), it)).collect();
            onIt.sort_unstable_by_key(|it| std::cmp::Reverse(it.0));
            for (_, it) in onIt {
                if w.the::<TerrainLogic>().objectInteractsWithBridgeLayer(w, it, layer, false) {
                    let mut info = DamageInfo::default();
                    info.in_.m_damageType = DamageType::DAMAGE_FALLING;
                    info.in_.m_deathType = DeathType::DEATH_SPLATTED;
                    info.in_.m_sourceID = w.getID(it);
                    info.in_.m_amount = HUGE_DAMAGE_AMOUNT;
                    Object_attemptDamage(w, it, &mut info)
                }
            }
        }
    }
    w.the_mut::<TerrainLogic>().m_bridgeDamageStatesChanged = true
}
