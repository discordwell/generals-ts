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

//! Translated to Rust and changed: RepairDockUpdate.cpp: a place at which a vehicle is repaired, and its drone with it.

use crate::*;
use damage::ObjectDamage;
use enums::*;
use fields::fields;
use math::wwmath::WWMath;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct RepairDockUpdate : DockUpdate, version 1 {
        /// object we were repairing last
        m_lastRepair: ObjectID = ObjectID::INVALID_ID, save;
        /// health to add per frame to current docked object
        m_healthToAddPerFrame: Real, save;
    }
}
class!(RepairDockUpdate = classes::REPAIR_DOCK_UPDATE, shared, is DockUpdate UpdateModule BehaviorModule);

impl RepairDockUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| updateDock(w, this.cast())),
        loadPostProcess: Some(loadPostProcessDock),
        dock: Some(&DockInterface {
            action: |w, this, docker, drone| Self::action(w, this.cast(), docker, drone),
            isRallyPointAfterDockType: |_, _| true,
            ..DOCK
        }),
        ..ModuleClass::of::<Self>()
    };

    /// Do the action while docked. Return true to continue the docking process, false to complete it.
    fn action(w: &mut Now, this: Idx<RepairDockUpdate>, docker: Obj, drone: Option<Obj>) -> bool {
        let Some(body) = Object::getActiveBody(w, docker) else { return false };
        let (health, most) = (w[body].m_currentHealth, w[body].m_maxHealth);
        // no matter if the object is damaged just a little bit, or on the brink of death, we will heal the object over a fixed amount of *TIME* that is specified in the INI file. Whenever we get a new docker, given its current health we
        // figure out how much health we will add to this docked object each frame so that it is fully healed after the correct amount of time has passed.
        // As in the original, whoever comes after a docker that left before he was whole gets the health per frame of that one.
        if w[this].m_lastRepair == ObjectID::INVALID_ID {
            let add = (most - health) / data::<RepairDockUpdateModuleData>(w, this).m_framesForFullHeal;
            let id = w.getID(docker);
            (w[this].m_lastRepair, w[this].m_healthToAddPerFrame) = (id, add)
        }
        // if we're at max health we're done: returning false will complete the docking process
        if health >= most {
            w[this].m_lastRepair = ObjectID::INVALID_ID;
            return false;
        }
        // give us some health buddy
        // The number is for a step, and whoever docks is worked on 30 times a second since goesOnInFrames.
        let often = if w.repairs() < 12 { 1.0 } else { WWMath::Max(stepsPerFrame(w), 1.0) };
        let (us, amount) = (buildingOf(w, this.up()), w[this].m_healthToAddPerFrame * often);
        Object::attemptHealing(w, docker, amount, Some(us));
        if let Some(drone) = drone
            && let Some(body) = Object::getActiveBody(w, drone)
        {
            let most = w[body].m_maxHealth;
            Object::attemptHealing(w, drone, most, Some(us))
        }
        // stay docked
        true
    }
}
