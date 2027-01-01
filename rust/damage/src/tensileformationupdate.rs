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

//! Translated to Rust and changed: TensileFormationUpdate.cpp: springy formation movement like that of say, an avalanche: pieces that hang together and slide down a slope when one of them is hurt, and throw trees over.
//! Left out, as in the TypeScript: tensorSum and inertiaNormal, which the C++ computes and never reads.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, PI};
use object::*;

/// Frames that it slides, that it is seen to move, and that it is seen to fall
const LIFE: i32 = 300;
const LIFE_MOVING: i32 = 200;
const LIFE_FREEFALL: i32 = 100;
/// How often the others are torn along
const PROPAGATE: i32 = 30;

fields! {
    #[derive(Clone)]
    pub struct TensileFormationUpdate_TensileLink, state {
        id: ObjectID = ObjectID::INVALID_ID, state;
        tensor: Coord3D, state;
    }
}
fields! {
    #[derive(Clone)]
    pub struct TensileFormationUpdate : UpdateModule, version 1 {
        m_enabled: bool, save;
        /// standard textile algorithm
        m_links: [TensileFormationUpdate_TensileLink; 4], state;
        m_inertia: Coord3D, state;
        m_linksInited: bool, state;
        m_life: u32, state;
        m_lowestSlideElevation: Real = 255.0, state;
    }
}
class!(TensileFormationUpdate = classes::TENSILE_FORMATION_UPDATE, private, is UpdateModule BehaviorModule);

impl TensileFormationUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<TensileFormationUpdateModuleData>(w, this);
            w[own::<Self>(this)].m_enabled = data.m_enabled;
            // Temporarily treat this object as an obstacle.
            let me = w.me().idx();
            Pathfinder_createAWallFromMyFootprint(w, me)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        ..ModuleClass::of::<Self>()
    };

    fn initLinks(w: &mut W, this: Mine<Self>) {
        let me = w.me().idx();
        let myPos = *w[me].getPosition();
        let (mut links, mut closest): (Vec<_>, Real) = (Vec::new(), 99999.9);
        for (other, _) in iterateObjectsInRange(w, Around::Thing(me), 1000.0, DistanceCalculationType::FROM_BOUNDINGSPHERE_3D, |it| isMember(w, it)) {
            let pos = w[other].getPosition();
            let tensor = Coord3D { x: pos.x - myPos.x, y: pos.y - myPos.y, z: pos.z - myPos.z };
            let distance = tensor.length();
            if closest > distance {
                closest = distance;
                links.insert(0, TensileFormationUpdate_TensileLink { id: w.getID(other), tensor })
            }
        }
        for (at, link) in links.into_iter().take(4).enumerate() {
            w[this].m_links[at] = link
        }
        w[this].m_linksInited = true;
        let angle = w.real(-PI, PI);
        setOrientation(w, angle)
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        if !w[this].m_linksInited {
            Self::initLinks(w, this)
        }
        let me = w.me();
        let obj = me.idx();
        let body = Object::getActiveBody(w, obj);
        if !w[this].m_enabled {
            // We are all going to sit here idle and do not much of anything until one of us gets hurt
            if body.is_none_or(|body| w[body].m_curDamageState.0 < BodyDamageType::BODY_DAMAGED.0) {
                return frames(w, 30);
            }
            // THen the hurt one (maybe me) will tell every other member of the formation to enable. So we will start moving
            w[this].m_enabled = true;
            w.then(rank::PLACE, obj, move |w| Pathfinder_removeWallFromMyFootprint(w, obj));
            // ALert players of disaster happening
            sound(w, &data::<TensileFormationUpdateModuleData>(w, this.idx()).m_crackSound)
        }
        use ModelConditionFlagType as Flag;
        w[this].m_life += 1;
        let life = w[this].m_life;
        if life > frames(w, LIFE) {
            for flag in [Flag::MODELCONDITION_MOVING, Flag::MODELCONDITION_FREEFALL, Flag::MODELCONDITION_POST_COLLAPSE] {
                w[me].m_modelCondition.set(flag, false)
            }
            w.then(rank::DAMAGE, obj, move |w| {
                if let Some(body) = body {
                    ActiveBody::setDamageState(w, obj, body, BodyDamageType::BODY_RUBBLE)
                }
                Pathfinder_createAWallFromMyFootprint(w, obj) // Temporarily treat this object as an obstacle.
            });
            return UPDATE_SLEEP_FOREVER;
        }
        let often = frames(w, PROPAGATE);
        if life % often == often - 1 {
            Self::propagateDislodgement(w, this)
        }

        // APPLY PHYSICS
        let pos = *w[me].getPosition();
        let normal = TerrainLogic_getGroundNormal(w, pos.x, pos.y); // which way does the ground slope?
        let steepness = 1.0 - normal.z;
        let slide = perStep(w, perStep(w, 0.3 + steepness));
        let (friction, stay) = (eachStep(w, 0.95), eachStep(w, 0.93));
        let mut inertia = w[this].m_inertia;
        inertia += Coord3D { x: normal.x * slide, y: normal.y * slide, z: 0.0 };
        inertia.scale(friction);
        w[this].m_inertia = inertia;
        let ground = |w: &W, x: Real, y: Real| TerrainLogic_getLayerHeight(w, x, y, PathfindLayerEnum::LAYER_GROUND);
        // flow down the slope, and rest on surface here
        let (x, y) = (pos.x + inertia.x, pos.y + inertia.y);
        let mut newPos = Coord3D { x, y, z: ground(w, x, y) };
        let reach = w[me].m_geometryInfo.getMajorRadius();
        if let Some((tree, _)) = getClosestObject(w, Around::Pos(newPos), reach, DistanceCalculationType::FROM_CENTER_2D, |_| true)
            && Object::isKindOf(w, tree, KindOfType::KINDOF_SHRUBBERY)
        {
            w.then(rank::DAMAGE, tree, move |w| Object::topple(w, tree, &inertia, inertia.length(), TOPPLE_OPTIONS_NO_BOUNCE as u32))
        }
        // APPLY TENSORS
        let pull = if stepsPerSecond(w) == LOGICFRAMES_PER_SECOND as u32 { 0.07 } else { 1.0 - stay };
        for t in 0..4 {
            let Some(other) = w.findObjectByID(w[this].m_links[t].id) else { continue };
            let (his, tensor) = (*w[other].getPosition(), w[this].m_links[t].tensor);
            newPos.x = newPos.x * stay + (his.x - tensor.x) * pull;
            newPos.y = newPos.y * stay + (his.y - tensor.y) * pull;
            let z = ground(w, newPos.x, newPos.y); // rest on surface here
            let lowest = w[this].m_lowestSlideElevation;
            newPos.z = if z < lowest { z } else { lowest }
        }
        let isFalling = (pos.z - newPos.z).abs() > perStep(w, 0.2) && life < frames(w, LIFE_FREEFALL);
        let isMoving = life < frames(w, LIFE_MOVING);
        w[me].m_modelCondition.set(Flag::MODELCONDITION_POST_COLLAPSE, true);
        w[me].m_modelCondition.set(Flag::MODELCONDITION_MOVING, isMoving);
        w[me].m_modelCondition.set(Flag::MODELCONDITION_FREEFALL, isFalling);
        w[this].m_lowestSlideElevation = newPos.z;
        setPosition(w, &newPos);
        UPDATE_SLEEP_NONE
    }

    /// Its neighbours are torn along.
    fn propagateDislodgement(w: &mut W, this: Mine<Self>) {
        let me = w.me().idx();
        let near = iterateObjectsInRange(w, Around::Thing(me), 100.0, DistanceCalculationType::FROM_BOUNDINGSPHERE_3D, |it| isMember(w, it));
        let linked: Vec<Obj> = w[this].m_links.iter().filter_map(|link| w.findObjectByID(link.id)).collect();
        for other in near.into_iter().map(|(it, _)| it).chain(linked) {
            w.then(rank::DAMAGE, other, move |w| {
                if let Some(body) = Object::getActiveBody(w, other) {
                    ActiveBody::setDamageState(w, other, body, BodyDamageType::BODY_DAMAGED)
                }
            })
        }
    }
}
fn isMember(w: &W, it: Obj) -> bool {
    w[it].m_behaviors.iter().any(|module| module.class() == classes::TENSILE_FORMATION_UPDATE)
}
