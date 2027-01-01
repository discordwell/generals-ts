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

//! Translated to Rust and changed: GrantStealthBehavior.cpp and GrantStealthBehavior.h: grants permanent stealth to those whose stealth is permanently grantable, in a circle that grows.

use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct GrantStealthBehavior : UpdateModule, version 1 {
        m_radiusParticleSystemID: ParticleSystemID = ParticleSystemID::INVALID_PARTICLE_SYSTEM_ID, save;
        m_currentScanRadius: Real, save;
    }
}
class!(GrantStealthBehavior = classes::GRANT_STEALTH_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl GrantStealthBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<GrantStealthBehaviorModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_currentScanRadius = data.m_startRadius;
            constructAsleep(w, this, UPDATE_SLEEP_NONE)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (me, d) = (w.me().idx(), data::<GrantStealthBehaviorModuleData>(w, this.idx()));
        if w[me].isEffectivelyDead() {
            return UPDATE_SLEEP_FOREVER;
        }
        let radius = w[this].m_currentScanRadius + d.m_radiusGrowRate;
        let thisIsFinalScan = radius >= d.m_finalRadius;
        let radius = if thisIsFinalScan { d.m_finalRadius } else { radius };
        w[this].m_currentScanRadius = radius;
        // GRANT STEALTH TO FRIENDLIES IN RADIUS
        let isOne = |it: Obj| {
            it != me
                && w[it].m_stealth.is_some()
                && Object::getRelationship(w, me, it) == Relationship::ALLIES
                && !w[it].isEffectivelyDead()
                && w[it].isOffMap() == w[me].isOffMap()
                && Object::isAnyKindOf(w, it, d.m_kindOf)
        };
        let center = Around::Pos(*w[me].getPosition());
        for (it, _) in iterateObjectsInRange(w, center, radius, DistanceCalculationType::FROM_CENTER_2D, isOne) {
            w.then(rank::ORDER, it, move |w| StealthUpdate_receiveGrant(w, it, true, 0));
            let who = w.getID(it);
            show(w, Audience::Thing, Seen::Flash { who, by: who })
        }
        if thisIsFinalScan {
            w.then(rank::ORDER, me, move |w| TheGameLogic_destroyObject(w, me));
            return UPDATE_SLEEP_FOREVER;
        }
        UPDATE_SLEEP_NONE
    }
}
