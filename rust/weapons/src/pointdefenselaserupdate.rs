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

//! Translated to Rust and changed: PointDefenseLaserUpdate.cpp: a laser beside the other weapons that shoots at missiles and people who come near. Instead of frantically scanning for targets, it scans less frequently in a larger radius, stores the best target, and tracks only that target until the next scan or until it is killed.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct PointDefenseLaserUpdate : UpdateModule, version 1 {
        m_bestTargetID: ObjectID = ObjectID::INVALID_ID, save;
        m_inRange: bool, save;
        m_nextScanFrames: i32, save;
        m_nextShotAvailableInFrames: i32, save;
    }
}
class!(PointDefenseLaserUpdate = classes::POINT_DEFENSE_LASER_UPDATE, private, is UpdateModule BehaviorModule);

impl PointDefenseLaserUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_NONE)),
        update: Some(|w, this| Self::update(w, this.cast())),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        if w[w.me()].isEffectivelyDead() {
            return UPDATE_SLEEP_FOREVER; // No more laser fo you.
        }
        // Optimized firing at acquired target
        if w[this].m_nextScanFrames > 0 {
            w[this].m_nextScanFrames -= 1;
            Self::fireWhenReady(w, this) // Only happens if something is tracked.
        } else {
            // Periodic scanning (expensive). 1 frame can make a big difference so fire ASAP!
            w[this].m_nextScanFrames = data::<PointDefenseLaserUpdateModuleData>(w, this.idx()).m_scanFrames as i32;
            if Self::scanClosestTarget(w, this) {
                Self::fireWhenReady(w, this)
            }
        }
        UPDATE_SLEEP_NONE
    }
    /// The target is lost: soon a new one, or at once.
    fn scanSoon(w: &mut W, this: Mine<Self>) -> bool {
        let wait = w.int(0, 3);
        (w[this].m_nextScanFrames, w[this].m_bestTargetID) = (frames(w, wait) as i32, ObjectID::INVALID_ID);
        if wait == 0 {
            Self::scanClosestTarget(w, this);
            w[this].m_nextScanFrames = data::<PointDefenseLaserUpdateModuleData>(w, this.idx()).m_scanFrames as i32
        }
        wait == 0
    }
    fn fireWhenReady(w: &mut W, this: Mine<Self>) {
        let (me, d) = (w.me().idx(), data::<PointDefenseLaserUpdateModuleData>(w, this.idx()));
        if d.m_weaponTemplate.is_none() {
            return;
        }
        let (t, bonus) = (&rules(w).TheWeaponStore[d.m_weaponTemplate], WeaponBonus::default());
        // Track our target
        let mut target = w.findObjectByID(w[this].m_bestTargetID);
        if let Some(it) = target {
            if getDistanceSquared(w, me, it, DistanceCalculationType::FROM_CENTER_2D).sqrt() < t.getAttackRange(&bonus) {
                w[this].m_inRange = true
            } else if w[this].m_inRange && Self::scanSoon(w, this) {
                // We were in range last frame, but the target has moved out of firing range. With any other number the code below still shoots at the target that has left the range.
                target = None
            }
        }
        if w[this].m_nextShotAvailableInFrames > 0 {
            // We can't fire this frame.
            w[this].m_nextShotAvailableInFrames -= 1;
            return;
        }
        let Some(target) = target.filter(|_| w[this].m_inRange) else { return };
        if !w[target].isEffectivelyDead() {
            fireTempWeapon(w, d.m_weaponTemplate, WeaponSlotType::TERTIARY_WEAPON, Target::Object(target), Firing::default());
            // And now that we have shot, set our internal reload timer.
            let delay = getDelayBetweenShots(w, t, &bonus).max(0);
            w[this].m_nextShotAvailableInFrames = andOneFrame(w, delay as u32) as i32
        }
        w.again(move |w| {
            if w[target].isEffectivelyDead() {
                Self::scanSoon(w, this);
            }
        })
    }

    fn scanClosestTarget(w: &mut W, this: Mine<Self>) -> bool {
        let (me, d) = (w.me().idx(), data::<PointDefenseLaserUpdateModuleData>(w, this.idx()));
        if d.m_weaponTemplate.is_none() {
            return false;
        }
        let t = &rules(w).TheWeaponStore[d.m_weaponTemplate];
        let fireRange = t.getAttackRange(&WeaponBonus::default());
        // order matters: we want to know if I consider it to be an enemy, not vice versa. Don't kill our friends!
        let enemies = Object::getPlayerIndex(w, me).map_or(0, |player| w.the::<PlayerList>().enemiesOf(player));
        let around = Around::Pos(*w[me].getPosition());
        let isPrimary = |other: Obj| Object::isAnyKindOf(w, other, d.m_primaryTargetKindOf);
        let isTarget = |other: Obj| {
            let him = &w[other];
            let isHidden = him.testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED)
                && !him.testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED)
                && !him.testStatus(ObjectStatusTypes::OBJECT_STATUS_DISGUISED);
            // Since we don't have an actual weapon or a weapon set, we lose all of the automatic checks. "Borrow" the check for being an AA only laser to stop from shooting planes on airports.
            let isOnGround = !RTS::GENERALS() && !him.isAirborneTarget();
            (isPrimary(other) || Object::isAnyKindOf(w, other, d.m_secondaryTargetKindOf))
                && !(w.isOptimized() && him.isEffectivelyDead()) // A repair: it aims at what falls down already.
                && (!isOnGround || t.m_antiMask & WeaponAntiMaskType::WEAPON_ANTI_GROUND.0 as u32 != 0)
                && Object::getRelationship(w, me, other) == Relationship::ENEMIES
                && !isHidden
        };
        // The best ones: in range or outside of it, and of each the primary targets or the secondary ones (use only if we can't find any primary targets). Of two as far away it is the first one of the list, which is not the one that is found first.
        let mut best: [[Option<(Real, Obj)>; 2]; 2] = Default::default();
        for (other, _) in iterateObjectsInRangeOf(w, enemies, around, d.m_scanRange, DistanceCalculationType::FROM_CENTER_2D, isTarget) {
            let fDist = getDistanceSquared(w, me, other, DistanceCalculationType::FROM_CENTER_2D).sqrt();
            // The original works out where one outside will be by m_velocityFactor, and forgets to use it.
            let best = &mut best[(fDist > fireRange) as usize][!isPrimary(other) as usize];
            if best.is_none_or(|(least, _)| fDist < least) {
                *best = Some((fDist, other))
            }
        }
        let [[a, b], [c, e]] = best;
        let found = a.or(b).or(c).or(e);
        let id = found.map_or(ObjectID::INVALID_ID, |(_, it)| w.getID(it));
        (w[this].m_bestTargetID, w[this].m_inRange) = (id, a.or(b).is_some());
        found.is_some()
    }
}
