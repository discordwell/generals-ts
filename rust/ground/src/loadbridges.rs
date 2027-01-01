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

//! Translated to Rust and changed: of W3DBridgeBuffer.cpp, GameLogic.cpp and TerrainLogic.cpp which bridges a map has: those that are drawn between two points, and then those that are things of their own.

use crate::{Bridge, TerrainLogic, addBridge, updateBridgeDamageStates};
use enums::*;
use math::basetype::Coord3D;
use object::*;
use rules::Rules;
use world::World;

/// So much higher than the ground a bridge lies.
const BRIDGE_FLOAT_AMT: Real = 0.25;

impl TerrainLogic {
    /// W3DBridgeBuffer::loadBridges: each with the place of its first point among the objects of the map's file
    pub fn bridgesBetweenPoints(&self, rules: &Rules) -> Vec<(Bridge, usize)> {
        let mut all: Vec<(Bridge, usize)> = Vec::new();
        let mut i = 0;
        while let [from, to, ..] = &self.objects[i..] {
            i += 1;
            if !from.getFlag(FLAG_BRIDGE_POINT1) || !to.getFlag(FLAG_BRIDGE_POINT2) {
                continue;
            }
            i += 1;
            let Some(template) = rules.findBridge(&from.m_objectName) else { continue };
            let Some(sides) = rules.bridgeSides(template) else { continue };
            let end = |it: &Coord3D| Coord3D { z: self.getGroundHeight(it.x, it.y) + BRIDGE_FLOAT_AMT, ..*it };
            let mut bridge = Bridge::between(template.m_name.clone(), end(&from.m_location), end(&to.m_location), sides, template.m_bridgeScale);
            bridge.bridgeIndex = all.len() as i32;
            all.push((bridge, i - 2))
        }
        all
    }
    /// Of GameLogic::startNewGame: addLandmarkBridgeToLogic
    fn landmarkBridges(&self, rules: &Rules) -> Vec<Bridge> {
        let landmark = |it: &crate::MapObject| {
            // these roads & bridges are special cased in the terrain side.
            if it.getFlag(FLAG_BRIDGE_FLAGS) || it.getFlag(FLAG_ROAD_FLAGS) {
                return None;
            }
            let at = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(&it.m_objectName)?);
            let template = at.is_some().then(|| rules.thing(at)).filter(|it| it.m_isBridge)?;
            let pos = &it.m_location;
            let pos = Coord3D { z: pos.z + self.getGroundHeight(pos.x, pos.y), ..*pos };
            Some(Bridge::of(template.m_nameString.clone(), ObjectID::INVALID_ID, &pos, it.m_angle, &template.m_geometryInfo))
        };
        self.objects.iter().filter_map(landmark).collect()
    }
}
/// The bridges of a map whose things come from a saved game: each of them says then which one it is (BridgeBehavior).
pub fn loadBridges(w: &mut World) {
    let rules = w.rules::<Rules>();
    let ground = w.the::<TerrainLogic>();
    let all: Vec<Bridge> = ground.bridgesBetweenPoints(rules).into_iter().map(|it| it.0).chain(ground.landmarkBridges(rules)).collect();
    all.into_iter().for_each(|bridge| addBridge(w, bridge))
}
/// When all things are there, and the path finder knows the map: which bridges are broken. In the original a loaded game learns it when the next one breaks, and until then one drives over them.
pub fn settleBridges(w: &mut World) {
    w.now_nobody(updateBridgeDamageStates);
    let ground = w.the_mut::<TerrainLogic>();
    ground.m_bridgeDamageStatesChanged = false;
    ground.m_bridges.iter_mut().for_each(|bridge| bridge.damageStateChanged = false)
}
