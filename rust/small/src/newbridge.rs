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

//! Translated to Rust and changed: of TerrainLogic.cpp, class Bridge, what becomes an object when a game begins: the bridge itself, if it is only drawn on the map, and the four towers of one that is a thing of its own.

use crate::{BridgeBehavior, BridgeTowerBehavior};
use enums::*;
use ground::{Bridge, TerrainLogic, addBridge};
use math::basetype::{Coord2D, Coord3D, PI};
use object::*;
use world::World;

/// Of GameLogic::startNewGame: the bridges that are drawn on the map between two points, before any other thing is made. Each with the place of its first point among the objects of the map's file, whose properties are the bridge's.
pub fn newBridges(w: &mut World) -> Vec<(Obj, usize)> {
    let all = w.the::<TerrainLogic>().bridgesBetweenPoints(w.rules::<Rules>());
    let genericBridge = w.rules::<Rules>().thingNamed(b"GenericBridge");
    let mut made = Vec::new();
    for (mut bridge, object) in all {
        if genericBridge.is_some() {
            let it = w.now_nobody(|w| {
                let it = createGenericBridge(w, &bridge, genericBridge);
                bridge.bridgeObjectID = w.getID(it);
                it
            });
            made.push((it, object))
        }
        addBridge(w, bridge)
    }
    made
}
fn createGenericBridge(w: &mut Now, bridge: &Bridge, template: ThingTemplateRef) -> Obj {
    let it = TheThingFactory_newObject(w, template, None);
    let (from, to) = (&bridge.fromLeft, &bridge.toRight);
    let center = Coord3D { x: (from.x + to.x) / 2.0, y: (from.y + to.y) / 2.0, z: (from.z + to.z) / 2.0 };
    setPosition(&mut w.be(it), &center);
    // we'll say the angle of this object representing the bridge is from the 'from' side to the 'to' side.
    let angle = Coord2D { x: bridge.toLeft.x - from.x, y: bridge.toLeft.y - from.y }.toAngle();
    setOrientation(&mut w.be(it), angle);
    it
}

/// TerrainLogic::addLandmarkBridgeToLogic: this thing, which stands where it will stay, is a bridge from now on, and gets its towers.
pub fn addLandmarkBridgeToLogic(w: &mut World, bridgeObj: Obj) {
    let bridge = w.now(bridgeObj, |w| {
        let (id, name, it) = (w.getID(bridgeObj), Object::getTemplate(w, bridgeObj).m_nameString.clone(), &w[bridgeObj]);
        let mut bridge = Bridge::of(name, id, it.getPosition(), it.getOrientation(), &it.m_geometryInfo);
        createTowers(w, bridgeObj, &mut bridge);
        bridge
    });
    addBridge(w, bridge)
}
fn createTowers(w: &mut Now, bridgeObj: Obj, bridge: &mut Bridge) {
    let Some(template) = rules(w).findBridge(&bridge.m_templateName) else { return };
    let mut v = Coord2D { x: bridge.toLeft.x - bridge.toRight.x, y: bridge.toLeft.y - bridge.toRight.y };
    v.normalize();
    // By BridgeTowerType: on the side it comes from and on the one it goes to, the left one and the right one
    let corners = [bridge.fromLeft, bridge.fromRight, bridge.toLeft, bridge.toRight];
    for (i, corner) in corners.into_iter().enumerate() {
        // create objects targetable objects for the 4 tower pieces
        let tower = rules(w).thingNamed(&template.m_towerObjectName[i]);
        if tower.is_none() {
            continue;
        }
        let offset = rules(w).thing(tower).m_geometryInfo.m_majorRadius;
        let side = if i % 2 == 0 { offset } else { -offset };
        let pos = Coord3D { x: corner.x + v.x * side, y: corner.y + v.y * side, z: corner.z };
        let angle = if i < 2 { w[bridgeObj].getOrientation() + PI } else { w[bridgeObj].getOrientation() };
        let it = createTower(w, bridgeObj, &pos, angle, BridgeTowerType(i as i32), tower);
        bridge.towerObjectID[i] = w.getID(it)
    }
}
/// Create a tower object for the bridge of the specified type (and therefore position)
fn createTower(w: &mut Now, bridge: Obj, pos: &Coord3D, angle: Real, towerType: BridgeTowerType, template: ThingTemplateRef) -> Obj {
    let team = w[bridge].m_team;
    let tower = TheThingFactory_newObject(w, template, team);
    setPosition(&mut w.be(tower), pos);
    setOrientation(&mut w.be(tower), angle);
    // tie it to the bridge, and the bridge to us
    if let Some(behavior) = Object::findModule::<BridgeBehavior>(w, bridge) {
        BridgeBehavior::setTower(w, behavior, towerType, Some(tower))
    }
    if let Some(behavior) = Object::findModule::<BridgeTowerBehavior>(w, tower) {
        BridgeTowerBehavior::setBridge(w, behavior, Some(bridge));
        w[behavior].m_type = towerType
    }
    // if the bridge is indestructible, so is this tower
    let isIndestructible = Object::getActiveBody(w, bridge).is_some_and(|body| w[body].m_indestructible);
    if let Some(body) = Object::getActiveBody(w, tower).filter(|_| isIndestructible) {
        w[body].m_indestructible = true
    }
    tower
}
