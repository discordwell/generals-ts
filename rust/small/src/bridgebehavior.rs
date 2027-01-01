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

//! Translated to Rust and changed: BridgeBehavior.cpp: a bridge that can be shot down. It shares what hurts or mends it with its towers, breaks with effects over all of it, and whoever stands on it falls.
//!
//! Nobody builds a bridge anew: ActionManager::canRepairObject refuses every bridge, in both games. So the scaffolds, which the C++ still has, are left out here as in TypeScript. What mends one is a script or what heals around itself.

use damage::{ObjectDamage, createAtPosition, createForObject};
use enums::*;
use fields::fields;
use ground::{Bridge, TerrainLogic, updateBridgeDamageStates};
use math::basetype::{Coord2D, Coord3D};
use math::line2d::PointInsideArea2D;
use object::*;
use rules::TerrainRoadType;
use text::AsciiString;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

const BRIDGE_MAX_TOWERS: usize = BridgeTowerType::BRIDGE_MAX_TOWERS.0 as usize;

fields! {
    #[derive(Clone)]
    pub struct BridgeBehavior : UpdateModule, state {
        /// TRUE when we have repair scaffolding visible
        m_scaffoldPresent: bool, state;
        /// frame we died on
        m_deathFrame: u32, state;
        /// the towers that are a part of us
        m_towerID: [ObjectID; BRIDGE_MAX_TOWERS], state;
        /// list of scaffold object IDs
        m_scaffoldObjectIDList: Vec<ObjectID>, state;
    }
}
impl Snapshot for BridgeBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        xfer::each(&mut self.m_towerID, xfer)?;
        self.m_scaffoldPresent.xfer(xfer)?;
        xfer::counted::<u16, _>(&mut self.m_scaffoldObjectIDList, xfer)?;
        self.m_deathFrame.xfer(xfer)
    }
}
class!(BridgeBehavior = classes::BRIDGE_BEHAVIOR, private, is UpdateModule BehaviorModule);

/// What is made shall not turn: no angle is given.
const INVALID_ANGLE: Real = -100.0;

/// Of what a bridge's template says for each state of its body: one of the three effects of a kind
type Effects = (FXListRef, ObjectCreationListRef);

impl BridgeBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        onDelete: Some(|w, this| Self::onDelete(w, this.cast())),
        onDie: Some(|w, this, _| Self::onDie(w, this.cast())),
        onDamage: Some(|w, this, info| Self::share(w, this.cast(), info, true)),
        onHealing: Some(|w, this, info| Self::share(w, this.cast(), info, false)),
        onBodyDamageStateChange: Some(|w, this, _, oldState, newState| Self::onBodyDamageStateChange(w, this.cast(), oldState, newState)),
        loadPostProcess: Some(|w, this| Self::loadPostProcess(w, this.cast())),
        ..ModuleClass::of::<Self>()
    };

    /// The bridge of the ground that is this object, and what the files say of its kind
    fn bridge<'a>(w: &W<'a>, us: Obj) -> Option<(Bridge, &'a TerrainRoadType)> {
        let bridge = w.the::<TerrainLogic>().findBridgeAt(w[us].getPosition())?.clone();
        let template = rules(w).findBridge(&bridge.m_templateName)?;
        Some((bridge, template))
    }
    /// connect tower to us
    pub fn setTower(w: &mut Now, this: Idx<Self>, towerType: BridgeTowerType, tower: Option<Obj>) {
        w[this].m_towerID[towerType.0 as usize] = tower.map_or(ObjectID::INVALID_ID, |it| w.getID(it))
    }
    fn towers(w: &Now, this: Idx<Self>) -> Vec<Obj> {
        w[this].m_towerID.iter().filter_map(|id| w.findObjectByID(*id)).collect()
    }
    /// ActiveBody::setIndestructible: for bridges, we mirror this state on its towers
    pub fn setIndestructible(w: &mut Now, obj: Obj, set: bool) {
        let bridge = Object::findModule::<BridgeBehavior>(w, obj).filter(|_| Object::isKindOf(w, obj, KindOfType::KINDOF_BRIDGE));
        for it in bridge.map_or(Vec::new(), |bridge| Self::towers(w, bridge)).into_iter().chain([obj]) {
            if let Some(body) = Object::getActiveBody(w, it) {
                w[body].m_indestructible = set
            }
        }
    }
    /// destroy our four towers if they are still present in the world
    fn onDelete(w: &mut Now, this: Idx<Self>) {
        for tower in Self::towers(w, this) {
            TheGameLogic_destroyObject(w, tower)
        }
    }
    /// The ground keeps the numbers of the bridge and its towers too.
    fn loadPostProcess(w: &mut Now, this: Idx<Self>) {
        let Some(us) = w.owner::<_, Object>(this) else { return };
        let (id, pos, towers) = (w.getID(us), *w[us].getPosition(), w[this].m_towerID);
        if let Some(bridge) = w.the_mut::<TerrainLogic>().findBridgeAt_mut(&pos) {
            (bridge.bridgeObjectID, bridge.towerObjectID) = (id, towers)
        }
    }

    /// onDamage and onHealing: the same percentage of damage goes to the bridge and the towers, if it didn't come from a bridge tower
    fn share(w: &mut Now, this: Idx<Self>, damageInfo: &DamageInfo, isDamage: bool) {
        let Some(us) = w.owner::<_, Object>(this) else { return };
        let source = w.findObjectByID(damageInfo.in_.m_sourceID);
        if source.is_some_and(|it| Object::isKindOf(w, it, KindOfType::KINDOF_BRIDGE_TOWER)) {
            return;
        }
        for tower in Self::towers(w, this) {
            passOn(w, us, tower, damageInfo, isDamage)
        }
    }

    /// Pick a random surface spot on the bridge surface, somewhere up to the height of its effects
    fn getRandomSurfacePosition(w: &mut W, bridge: &Bridge, template: &TerrainRoadType) -> Coord3D {
        let from = bridge.fromLeft;
        let (along, across) = (w.real(0.0, 1.0), w.real(0.0, 1.0));
        let at = |from: Real, toLeft: Real, fromRight: Real| (toLeft - from) * along + (fromRight - from) * across + from;
        let pos = Coord3D {
            x: at(from.x, bridge.toLeft.x, bridge.fromRight.x),
            y: at(from.y, bridge.toLeft.y, bridge.fromRight.y),
            z: at(from.z, bridge.toLeft.z, bridge.fromRight.z),
        };
        Coord3D { z: pos.z + w.real(0.0, template.m_transitionEffectsHeight), ..pos }
    }
    fn doAreaEffects(w: &mut Now, us: Obj, bridge: &Bridge, template: &TerrainRoadType, (fx, ocl): Effects) {
        if fx.is_none() && ocl.is_none() {
            return;
        }
        for _ in 0..template.m_numFXPerType {
            if fx.is_some() {
                let pos = Self::getRandomSurfacePosition(w, bridge, template);
                effectAt(w, fx, &pos)
            }
            if ocl.is_some() {
                let pos = Self::getRandomSurfacePosition(w, bridge, template);
                createAtPosition(w, ocl, Some(us), &pos, None, INVALID_ANGLE, 0);
            }
        }
    }

    fn onBodyDamageStateChange(w: &mut Now, this: Idx<Self>, oldState: BodyDamageType, newState: BodyDamageType) {
        // check for coming back from the dead
        if newState != BodyDamageType::BODY_RUBBLE {
            w[this].m_deathFrame = 0
        }
        let Some(us) = w.owner::<_, Object>(this) else { return };
        let Some((bridge, template)) = Self::bridge(w, us) else { return };
        // did we get worse (damaged) or did we get better (repaired)?
        let gotRepaired = oldState.0 > newState.0;
        let (sounds, fxs, ocls) = if gotRepaired {
            (&template.m_repairedToSoundString, &template.m_repairedToFXString, &template.m_repairedToOCLString)
        } else {
            (&template.m_damageToSoundString, &template.m_damageToFXString, &template.m_damageToOCLString)
        };
        let state = newState.0 as usize;
        sound(&mut w.be(us), &sounds[state]);
        for (fx, ocl) in fxs[state].iter().zip(&ocls[state]) {
            let effects = (rules(w).fxListOf(fx), rules(w).objectCreationListOf(ocl));
            Self::doAreaEffects(w, us, &bridge, template, effects)
        }
        updateBridgeDamageStates(w)
    }

    /// if we're dead, we need to possibly throw off some effects: each one exactly so long after our death as the files say
    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        if w[this].m_deathFrame == 0 {
            return UPDATE_SLEEP_NONE;
        }
        let us = w.me().idx();
        let deathTime = w.getFrame().wrapping_sub(w[this].m_deathFrame);
        let d = data::<BridgeBehaviorModuleData>(w, this.idx());
        let isDue = |at: &rules::TimeAndLocationInfo| at.delay == deathTime;
        if !d.m_fx.iter().any(|it| isDue(&it.timeAndLocationInfo)) && !d.m_ocl.iter().any(|it| isDue(&it.timeAndLocationInfo)) {
            return UPDATE_SLEEP_NONE;
        }
        // if a bone name is present, we'll use the bone position, otherwise we'll pick a spot somewhere on the bridge surface
        let place = |w: &mut W, boneName: &AsciiString| {
            if !boneName.is_empty() {
                return Object::getSingleLogicalBonePosition(w, us, boneName).pos;
            }
            match Self::bridge(w, us) {
                Some((bridge, template)) => Self::getRandomSurfacePosition(w, &bridge, template),
                None => *w[us].getPosition(),
            }
        };
        for it in d.m_fx.iter().filter(|it| isDue(&it.timeAndLocationInfo)) {
            let pos = place(w, &it.timeAndLocationInfo.boneName);
            effectAt(w, it.fx, &pos)
        }
        for it in d.m_ocl.iter().filter(|it| isDue(&it.timeAndLocationInfo)) {
            let ocl = it.ocl;
            // The list takes what is LIKE_EXISTING from the bridge only when it is given no place.
            if &it.timeAndLocationInfo.boneName[..] == b"ParentObject" {
                w.then(rank::MAKE, us, move |w| {
                    createForObject(w, ocl, us, None, 0);
                });
                continue;
            }
            let pos = place(w, &it.timeAndLocationInfo.boneName);
            w.then(rank::MAKE, us, move |w| {
                createAtPosition(w, ocl, Some(us), &pos, None, INVALID_ANGLE, 0);
            })
        }
        UPDATE_SLEEP_NONE
    }

    fn onDie(w: &mut Now, this: Idx<Self>) {
        let Some(us) = w.owner::<_, Object>(this) else { return };
        // kill the towers associated with us
        for tower in Self::towers(w, this) {
            Object::kill(w, tower)
        }
        // we need to handle anything that was on top of us now that we've been destroyed
        Self::handleObjectsOnBridgeOnDie(w, us);
        w[this].m_deathFrame = w.getFrame()
    }
    fn handleObjectsOnBridgeOnDie(w: &mut Now, us: Obj) {
        let pos = *w[us].getPosition();
        let Some(bridge) = w.the::<TerrainLogic>().findBridgeAt(&pos).cloned() else { return };
        // setup a polygon area using the bridge extents
        let polygon = [bridge.fromLeft, bridge.fromRight, bridge.toRight, bridge.toLeft];
        // find the lowest Z point of the bridge area ... we will use this to figure out if objects in the bridge area are "on top" of the bridge
        let lowBridgeZ = polygon.iter().fold(polygon[0].z, |low, it| if it.z < low { it.z } else { low });
        // how big is the radius that we need to scan in the world to cover from the center of the bridge to the edge of the bridge
        let radius = Coord2D { x: bridge.toLeft.x - pos.x, y: bridge.toLeft.y - pos.y }.length();
        for (other, _) in iterateObjectsInRange(w, Around::Pos(pos), radius, DistanceCalculationType::FROM_CENTER_2D, |_| true) {
            let isOfBridge = Object::isKindOf(w, other, KindOfType::KINDOF_BRIDGE) || Object::isKindOf(w, other, KindOfType::KINDOF_BRIDGE_TOWER);
            let at = *w[other].getPosition();
            // ignore airborne objects, those that were not actually on the bridge, and who is not on its layer
            if isOfBridge || Object::isAboveTerrain(w, other) || at.z < lowBridgeZ || !PointInsideArea2D(&at, &polygon) || w[other].m_layer != bridge.m_layer {
                continue;
            }
            Object_setLayer(&mut w.be(other), PathfindLayerEnum::LAYER_GROUND);
            // if they have physics, let 'em fall, otherwise just kill 'em
            match w[other].m_physics {
                Some(physics) => w[physics].setFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_TO_FALL, true),
                None => Object::kill(w, other),
            }
        }
    }
}

/// As large a part of what `to` can take as `damageInfo` was of what `from` can: harm of the same kind, or health. `from` is now the source, so it goes no further.
pub(crate) fn passOn(w: &mut Now, from: Obj, to: Obj, damageInfo: &DamageInfo, isDamage: bool) {
    let maxHealth = |w: &W, it: Obj| Object::getActiveBody(w, it).map(|body| w[body].m_maxHealth);
    let (Some(mine), Some(his)) = (maxHealth(w, from), maxHealth(w, to)) else { return };
    let amount = damageInfo.in_.m_amount / mine * his;
    if !isDamage {
        return Object::attemptHealing(w, to, amount, Some(from));
    }
    let mut damage = DamageInfo::default();
    damage.in_.m_amount = amount;
    damage.in_.m_sourceID = w.getID(from);
    damage.in_.m_damageType = damageInfo.in_.m_damageType;
    damage.in_.m_deathType = damageInfo.in_.m_deathType;
    Object::attemptDamage(w, to, &mut damage)
}
