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

//! Translated to Rust and changed: HeightDieUpdate.cpp: what flies dies as soon as it comes so near to the ground, or to the roofs under it: bombs, and what falls by parachute.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

const UINT_MAX: u32 = 0xffffffff;

fields! {
    #[derive(Clone)]
    pub struct HeightDieUpdate : UpdateModule, version 2 {
        /// TRUE once we have triggered death
        m_hasDied: bool, save;
        /// TRUE once we destroy attached systems (so we do it only once)
        m_particlesDestroyed: bool, save;
        /// we record our last position for logic that needs to know our direction of travel
        m_lastPosition: Coord3D = Coord3D { x: -1.0, y: -1.0, z: -1.0 }, save;
        /// Earliest we are allowed to think about dying
        m_earliestDeathFrame: u32 = UINT_MAX, save(since 2);
    }
}
class!(HeightDieUpdate = classes::HEIGHT_DIE_UPDATE, private, is UpdateModule BehaviorModule);

impl HeightDieUpdate {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|w, this| Self::update(w, this.cast())), ..ModuleClass::of::<Self>() };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (d, now, me) = (data::<HeightDieUpdateModuleData>(w, this.idx()), w.getFrame(), w.me());
        if w[this].m_earliestDeathFrame == UINT_MAX {
            w[this].m_earliestDeathFrame = now.wrapping_add(d.m_initialDelay)
        }
        // If at least a one frame delay has been set, then stop for a while
        if w[this].m_earliestDeathFrame > now {
            return UPDATE_SLEEP_NONE;
        }
        let pos = *w[me].getPosition();
        // do nothing if we're contained within other objects ... like a transport. keep track of our last position even though we're not doing anything yet
        if w[me].m_containedBy.is_some() {
            w[this].m_lastPosition = pos;
            return UPDATE_SLEEP_NONE;
        }
        let mut directionOK = true;
        if !w[this].m_hasDied {
            directionOK = !d.m_onlyWhenMovingDown || pos.z < w[this].m_lastPosition.z;
            let ground = Self::groundUnder(w, &pos, d);
            // if we are below the target height ... DIE!
            if directionOK && pos.z < Self::targetHeight(w, ground, d) {
                // if we're supposed to snap us to the ground on death do so. AND: even if we're not snapping to ground, be sure we don't go BELOW ground
                if d.m_snapToGroundOnDeath || pos.z < ground {
                    setPosition(w, &Coord3D { z: ground, ..pos })
                }
                let obj = me.idx();
                w.then(rank::DAMAGE, obj, move |w| {
                    // A closed fault: a shell that comes to the ground a little before the end of its way is gone without its damage.
                    let shell = if w.isOptimized() { Object::getProjectileUpdateInterface(w, obj) } else { None };
                    if !shell.is_some_and(|(module, it)| (it.projectileComesDown)(w, module)) {
                        Object::kill(w, obj)
                    }
                });
                // we have died ... don't do this again
                w[this].m_hasDied = true
            }
        }
        // if our height is below the destroy attached particles height above the terrain, clean them up from the particle system
        let pos = *w[me].getPosition();
        if !w[this].m_particlesDestroyed && pos.z < d.m_destroyAttachedParticlesAtHeight && (w[this].m_hasDied || directionOK) {
            seen::endSmoke(w, seen::ALL);
            w[this].m_particlesDestroyed = true
        }
        // save our current position as the last position we monitored
        w[this].m_lastPosition = pos;
        UPDATE_SLEEP_NONE
    }
    /// The ground, and if it is to count what stands there also the bridge over it
    fn groundUnder(w: &W, pos: &Coord3D, d: &HeightDieUpdateModuleData) -> Real {
        let height = TerrainLogic_getLayerHeight(w, pos.x, pos.y, PathfindLayerEnum::LAYER_GROUND);
        if d.m_targetHeightIncludesStructures {
            let layer = TerrainLogic_getHighestLayerForDestination(w, pos);
            if layer != PathfindLayerEnum::LAYER_GROUND {
                let layerHeight = TerrainLogic_getLayerHeight(w, pos.x, pos.y, layer);
                if layerHeight > height {
                    return layerHeight;
                }
            }
        }
        height
    }
    /// our target height to die at is by default the height specified in the INI entry above the terrain, or the building height of the tallest thing under us
    fn targetHeight(w: &W, ground: Real, d: &HeightDieUpdateModuleData) -> Real {
        let mut above = d.m_targetHeightAboveTerrain;
        if d.m_targetHeightIncludesStructures {
            // scan all objects in the radius of our extent and find the tallest height among them
            let me = w.me().idx();
            let range = w[me].m_geometryInfo.getBoundingCircleRadius();
            let isBuilding = |it| Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE);
            let mut tallest = 0.0;
            for (it, _) in iterateObjectsInRange(w, Around::Thing(me), range, DistanceCalculationType::FROM_BOUNDINGSPHERE_3D, isBuilding) {
                let height = w[it].m_geometryInfo.getMaxHeightAbovePosition();
                if height > tallest {
                    tallest = height
                }
            }
            if tallest > above {
                above = tallest
            }
        }
        ground + above
    }
}
