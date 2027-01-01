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

//! Translated to Rust and changed: CleanupHazardUpdate.cpp and CleanupHazardUpdate.h: looks for poison and radiation near to it, or at a place where it is sent, and cleans it up with its weapon.

use ai::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use math::wwmath::WWMath;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct CleanupHazardUpdate : UpdateModule, version 1 {
        m_bestTargetID: ObjectID = ObjectID::INVALID_ID, save;
        m_inRange: bool, save;
        m_nextScanFrames: i32, save;
        /// Only saved: nothing ever sets it.
        m_nextShotAvailableInFrames: i32, save;
        m_pos: Coord3D, save;
        m_moveRange: Real, save;
        m_weaponTemplate: WeaponTemplateRef, state;
    }
}
class!(CleanupHazardUpdate = classes::CLEANUP_HAZARD_UPDATE, private, is UpdateModule BehaviorModule);

/// So near to the middle of the place it is done, when nothing is left.
const IS_THERE: Real = 25.0;

impl CleanupHazardUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        onObjectCreated: Some(|w, this| {
            let (me, this) = (w.me().idx(), own::<Self>(this));
            // Make sure we have a weapon template
            Object_setWeaponSetFlag(w, me, WeaponSetType::WEAPONSET_VETERAN, true);
            let slot = data::<CleanupHazardUpdateModuleData>(w, this).m_weaponSlot;
            if let Some(weapon) = w[me].m_weaponSet.m_weapons[slot.0 as usize] {
                w[this].m_weaponTemplate = w[weapon].m_template
            }
        }),
        update: Some(|w, this| {
            Self::update(w, this.cast());
            UPDATE_SLEEP_NONE
        }),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) {
        let data = data::<CleanupHazardUpdateModuleData>(w, this.idx());
        let me = w.me();
        let ai = w[me].m_ai.map(|ai| w.mine(ai));
        // Make sure we are "busy" for scripting purposes if the unit is cleaning up an area: an AREA, not just things immediately in range.
        if let Some(ai) = ai.filter(|_| w[this].m_moveRange > 0.0) {
            if AIInterface::isIdle(w, ai.idx()) {
                // Keep him busy even though he's not moving -- he might be cleaning up.
                AIUpdateInterface::aiBusy(w, ai, CommandSourceType::CMD_FROM_AI)
            } else if w[ai].m_lastCommandSource != CommandSourceType::CMD_FROM_AI {
                // Either the player or a script gave a NEW order so abandon the cleanup area cause.
                w[this].m_moveRange = 0.0;
                return;
            }
        }
        // Optimized firing at acquired target
        if w[this].m_nextScanFrames > 0 {
            w[this].m_nextScanFrames -= 1;
            return Self::fireWhenReady(w, this); // Only happens if something is tracked.
        }
        w[this].m_nextScanFrames = data.m_scanFrames as i32;
        // Periodic scanning (expensive)
        if Self::scanClosestTarget(w, this).is_some() {
            return Self::fireWhenReady(w, this); // 1 frame can make a big difference so fire ASAP!
        }
        // There's nothing nearby, so if we are cleaning up an area versus hazards immediately in range, set the AI to idle so it can advance to the next script!
        if let Some(ai) = ai.filter(|ai| w[this].m_moveRange != 0.0 && isFree(w, *ai)) {
            let pos = w[this].m_pos;
            if WWMath::Sqrt(getDistanceSquaredToPos(w, me.idx(), &pos, DistanceCalculationType::FROM_CENTER_2D)) < IS_THERE {
                // Abort clean area because there's nothing left to clean!
                w[this].m_moveRange = 0.0
            } else {
                // Abort clean area AFTER we move back to our initial position!
                AIUpdateInterface::aiMoveToPosition(w, ai, &pos, CommandSourceType::CMD_FROM_AI)
            }
        }
    }

    fn scanClosestTarget(w: &mut W, this: Mine<Self>) -> Option<Obj> {
        let scanRange = data::<CleanupHazardUpdateModuleData>(w, this.idx()).m_scanRange;
        // Look for targets around the target position only (but add scan range and move range): when we are performing a cleanup area command. Otherwise look for targets near me -- passive default.
        let (around, range) = if w[this].m_moveRange > 0.0 { (w[this].m_pos, scanRange + w[this].m_moveRange) } else { (*w[w.me()].getPosition(), scanRange) };
        let isHazard = |w: &W, it: Obj| Object::isKindOf(w, it, KindOfType::KINDOF_CLEANUP_HAZARD) && w[it].isOffMap() == w[w.me()].isOffMap();
        let found = getClosestObject(w, Around::Pos(around), range, DistanceCalculationType::FROM_CENTER_2D, |it| isHazard(w, it)).map(|(it, _)| it);
        w[this].m_bestTargetID = found.map_or(ObjectID::INVALID_ID, |it| w.getID(it));
        found
    }

    fn fireWhenReady(w: &mut W, this: Mine<Self>) {
        let data = data::<CleanupHazardUpdateModuleData>(w, this.idx());
        let me = w.me();
        let Some(target) = w.findObjectByID(w[this].m_bestTargetID) else { return };
        // Track our target (this code prevents the object from moving beyond range). If we are ordered to clean an area, then range doesn't matter because we allow the unit to move to the area.
        if w[this].m_moveRange == 0.0 && w[this].m_weaponTemplate.is_some() {
            let fireRange = rules(w).TheWeaponStore[w[this].m_weaponTemplate].getAttackRange(&WeaponBonus::default());
            let isInRange = WWMath::Sqrt(getDistanceSquared(w, me.idx(), target, DistanceCalculationType::FROM_CENTER_2D)) < fireRange;
            if isInRange {
                w[this].m_inRange = true
            } else if w[this].m_inRange {
                // We were in range last frame, but the target has moved out of firing range, so re-evaluate by forcing a new scan.
                let nextScan = frames(w, 3);
                w[this].m_nextScanFrames = w.int(0, nextScan as i32);
                w[this].m_bestTargetID = ObjectID::INVALID_ID;
                if w[this].m_nextScanFrames == 0 {
                    // It might be out of range: don't shoot at it
                    Self::scanClosestTarget(w, this);
                    w[this].m_nextScanFrames = data.m_scanFrames as i32;
                    return;
                }
            }
        }
        // Fire control!
        if let Some(ai) = w[me].m_ai.map(|ai| w.mine(ai)).filter(|ai| isFree(w, *ai)) {
            // lock it just till the weapon is empty or the attack is "done"
            if w[me].m_weaponSet.m_weapons[data.m_weaponSlot.0 as usize].is_some() {
                w[me].m_weaponSet.setWeaponLock(data.m_weaponSlot, WeaponLockType::LOCKED_TEMPORARILY);
            }
            AIUpdateInterface::aiAttackObject(w, ai, target, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI)
        }
    }

    /// This allows the unit to cleanup an area until clean, then the AI goes idle.
    pub fn setCleanupAreaParameters(w: &mut Now, this: Idx<Self>, pos: &Coord3D, range: Real) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        // Setting the move range triggers that passive conditions for it to be allowed to move from the specified position.
        (w[this].m_moveRange, w[this].m_pos) = (range, *pos);
        if let Some(ai) = w[me].m_ai {
            // CMD_FROM_AI important because it'll abort when other types are used -- like if a player or script orders the unit to do something else, we need a way to cancel this passive situation.
            let mut w = w.be(me);
            let ai = w.mine(ai);
            AIUpdateInterface::aiMoveToPosition(&mut w, ai, pos, CommandSourceType::CMD_FROM_AI)
        }
    }
}
/// He does nothing, or only as if.
fn isFree(w: &W, ai: Mine<AIUpdateInterface>) -> bool {
    AIInterface::isIdle(w, ai.idx()) || w[ai].isInState(AIStateType::AI_BUSY)
}
