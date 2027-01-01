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

//! Translated to Rust and changed: BridgeTowerBehavior.cpp: the towers of a bridge are what one can aim at. Whatever hurts or mends one of them does it to the bridge and the other three.

use crate::BridgeBehavior;
use crate::bridgebehavior::passOn;
use damage::ObjectDamage;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct BridgeTowerBehavior : BehaviorModule, version 1 {
        /// the bridge we're a part of
        m_bridgeID: ObjectID = ObjectID::INVALID_ID, save;
        /// type of tower (positioning) we are. The C++ does not set it in the constructor.
        m_type: BridgeTowerType = BridgeTowerType::BRIDGE_TOWER_FROM_LEFT, save;
    }
}
class!(BridgeTowerBehavior = classes::BRIDGE_TOWER_BEHAVIOR, private, is BehaviorModule);

impl BridgeTowerBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        onDie: Some(|w, this, _| {
            // kill the bridge object, this will kill all the towers
            if let Some(bridge) = Self::bridge(w, this.cast()) {
                Object::kill(w, bridge)
            }
        }),
        onDamage: Some(|w, this, info| Self::share(w, this.cast(), info, true)),
        onHealing: Some(|w, this, info| Self::share(w, this.cast(), info, false)),
        ..ModuleClass::of::<Self>()
    };

    fn bridge(w: &Now, this: Idx<Self>) -> Option<Obj> {
        w.findObjectByID(w[this].m_bridgeID)
    }
    pub fn setBridge(w: &mut Now, this: Idx<Self>, bridge: Option<Obj>) {
        w[this].m_bridgeID = bridge.map_or(ObjectID::INVALID_ID, |it| w.getID(it))
    }
    /// onDamage and onHealing: the same percentage goes to the other towers and the bridge, if its source isn't the bridge or one of its towers
    fn share(w: &mut Now, this: Idx<Self>, damageInfo: &DamageInfo, isDamage: bool) {
        let (Some(us), Some(bridge)) = (w.owner::<_, Object>(this), Self::bridge(w, this)) else { return };
        let Some(behavior) = Object::findModule::<BridgeBehavior>(w, bridge) else { return };
        let isOfBridge = |it| Object::isKindOf(w, it, KindOfType::KINDOF_BRIDGE) || Object::isKindOf(w, it, KindOfType::KINDOF_BRIDGE_TOWER);
        if w.findObjectByID(damageInfo.in_.m_sourceID).is_some_and(isOfBridge) {
            return;
        }
        for id in w[behavior].m_towerID {
            if let Some(tower) = w.findObjectByID(id).filter(|it| *it != us) {
                passOn(w, us, tower, damageInfo, isDamage)
            }
        }
        // since we are the source, it doesn't propagate that damage to the towers
        passOn(w, us, bridge, damageInfo, isDamage)
    }
}
