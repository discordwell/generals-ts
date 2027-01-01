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

//! Translated to Rust and changed: StickyBombUpdate.cpp and StickyBombUpdate.h: a bomb that sticks to somebody and rides with him, until its time is over or its owner says so.

use crate::*;
use damage::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct StickyBombUpdate : UpdateModule, version 1 {
        m_targetID: ObjectID = ObjectID::INVALID_ID, save;
        m_dieFrame: u32, save;
        m_nextPingFrame: u32, save;
    }
}
class!(StickyBombUpdate = classes::STICKY_BOMB_UPDATE, private, is UpdateModule BehaviorModule);

impl StickyBombUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|w, this| Self::update(w, this.cast())),
        // A closed fault: where a trap was cleared nobody can put another one.
        onDelete: Some(|w, this| {
            let on = w.findObjectByID(w[own::<Self>(this)].m_targetID);
            if let Some(on) = on.filter(|_| w.isOptimized() && Object::isKindOf(w, w.me().idx(), KindOfType::KINDOF_BOOBY_TRAP)) {
                w[on].setStatus(ObjectStatusTypes::OBJECT_STATUS_BOOBY_TRAPPED, false)
            }
        }),
        ..ModuleClass::of::<Self>()
    };

    /// RebuildHoleBehavior::transferBombs: those that stick to this one stick to that one.
    pub fn transferBombs(w: &mut Now, from: ObjectID, to: Obj) {
        let id = w.getID(to);
        let bombs: Vec<Idx<StickyBombUpdate>> = w.all::<StickyBombUpdate>().filter(|bomb| w[*bomb].m_targetID == from).collect();
        bombs.into_iter().for_each(|bomb| w[bomb].m_targetID = id)
    }
    pub fn isTimedBomb(&self) -> bool {
        self.m_dieFrame > 0
    }

    /// It is put on `target` by `bomber`, or at a place of its own.
    pub fn initStickyBomb(w: &mut Now, this: Idx<Self>, target: Option<Obj>, bomber: Option<Obj>, specificPos: Option<&Coord3D>) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let targetID = target.map_or(ObjectID::INVALID_ID, |target| w.getID(target));
        w[this].m_targetID = targetID;
        // Set the target as the producer ID -- so we can access it from other areas.
        w[me].m_producerID = targetID;
        let (now, second) = (w.getFrame(), stepsPerSecond(w));
        let dieFrame = Object::findModule::<LifetimeUpdate>(w, me).map(|update| w[update].m_dieFrame);
        (w[this].m_dieFrame, w[this].m_nextPingFrame) = match dieFrame {
            // we are a timer bomb: it pings with each whole second that is left.
            Some(die) => (die, die - die.wrapping_sub(now) / second * second),
            // we are a remotely triggered bomb.
            None => (0, now + second),
        };
        wake(w, me, this, UPDATE_SLEEP_NONE);

        let Some(target) = target else { return };
        let mut pos = *w[target].getPosition();
        // On a structure the bomb stays where it was put, at ground height, so that a mine clearing unit can get to it later.
        let put = specificPos.copied().or(bomber.filter(|_| Object::isKindOf(w, target, KindOfType::KINDOF_IMMOBILE)).map(|bomber| *w[bomber].getPosition()));
        match put {
            Some(put) => pos = Coord3D { z: groundHeight(w, put.x, put.y), ..put },
            None => pos.z += data::<StickyBombUpdateModuleData>(w, this).m_offsetZ, // ride on the roof of the truck/tank
        }
        setPosition(&mut w.be(me), &pos);
        // so the poor victim can trigger us from assorted places
        if Object::isKindOf(w, me, KindOfType::KINDOF_BOOBY_TRAP) {
            w[target].setStatus(ObjectStatusTypes::OBJECT_STATUS_BOOBY_TRAPPED, true)
        }
        unitSound(&mut w.be(me), "StickyBombCreated")
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let me = w.me();
        if let Some(target) = w.findObjectByID(w[this].m_targetID) {
            if w[target].isEffectivelyDead() {
                destroyMe(w);
                return UPDATE_SLEEP_NONE;
            }
            let pos = if Object::isKindOf(w, target, KindOfType::KINDOF_IMMOBILE) {
                // keep it at ground height for mine clearing units to reach
                let pos = *w[me].getPosition();
                Coord3D { z: groundHeight(w, pos.x, pos.y), ..pos }
            } else {
                // make the bomb follow the target around
                let pos = *w[target].getPosition();
                Coord3D { z: pos.z + data::<StickyBombUpdateModuleData>(w, this.idx()).m_offsetZ, ..pos }
            };
            setPosition(w, &pos)
        }
        if w.getFrame() >= w[this].m_nextPingFrame {
            w[this].m_nextPingFrame += stepsPerSecond(w);
            unitSound(w, "UnitBombPing")
        }
        UPDATE_SLEEP_NONE
    }

    pub fn detonate(w: &mut Now, this: Idx<Self>) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        deed!(w, StickyBombUpdate.detonate, me);
        let data = data::<StickyBombUpdateModuleData>(w, this);
        let on = w.findObjectByID(w[this].m_targetID);
        if let Some(on) = on.filter(|_| data.m_geometryBasedDamageWeaponTemplate.is_some()) {
            // We need to hurt people based on the size of the thing we are on.  The radius in our weapon is the radius beyond our borders
            let weapon = &rules(w).TheWeaponStore[data.m_geometryBasedDamageWeaponTemplate];
            let boundingCircle = w[on].m_geometryInfo.getBoundingCircleRadius();
            let (primary, secondary) = (weapon.m_primaryDamageRadius + boundingCircle, weapon.m_secondaryDamageRadius + boundingCircle);
            let radius = if primary > secondary { primary } else { secondary };
            let pos = *w[on].getPosition();
            let harm = DamageInfoInput {
                m_damageType: weapon.m_damageType,
                m_deathType: weapon.m_deathType,
                m_sourceID: w.getID(me),
                m_sourcePlayerMask: Object::getPlayerIndex(w, me).map_or(Players::NONE, Players::of),
                m_damageStatusType: weapon.m_damageStatusType,
                ..Default::default()
            };
            let mut damageInfo = DamageInfo { in_: harm, ..Default::default() }; // One for all, as in the original
            for (victim, distance) in iterateObjectsInRange(w, Around::Pos(pos), radius, DistanceCalculationType::FROM_BOUNDINGSPHERE_3D, |_| true) {
                damageInfo.in_.m_amount = if distance <= primary * primary { weapon.m_primaryDamage } else { weapon.m_secondaryDamage };
                Object_attemptDamage(w, victim, &mut damageInfo)
            }
            // And we make FX based on that size too.
            effectAt(&mut w.be(me), data.m_geometryBasedDamageFX, &pos)
        }
        if let Some(on) = on.filter(|_| Object::isKindOf(w, me, KindOfType::KINDOF_BOOBY_TRAP)) {
            w[on].setStatus(ObjectStatusTypes::OBJECT_STATUS_BOOBY_TRAPPED, false)
        }
        Object_kill(w, me) // Most things just fire weapons in their death modules
    }
}
