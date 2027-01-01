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

//! Translated to Rust and changed: AssistedTargetingUpdate.cpp: whoever stands near one of his kind that shoots, and is ready, shoots at the same victim.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct AssistedTargetingUpdate : UpdateModule, version 1 {
        m_laserFromAssisted: ThingTemplateRef, state;
        m_laserToTarget: ThingTemplateRef, state;
    }
}
class!(AssistedTargetingUpdate = classes::ASSISTED_TARGETING_UPDATE, private, is UpdateModule BehaviorModule);

impl AssistedTargetingUpdate {
    /// The original looks for its lasers here: they are known since the rules were read.
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            // Zero Hour forgets it: there it has one turn, in which it does nothing.
            if RTS::GENERALS() {
                constructAsleep(w, this, UPDATE_SLEEP_FOREVER)
            }
        }),
        update: Some(|_, _| UPDATE_SLEEP_FOREVER),
        ..ModuleClass::of::<Self>()
    };

    /// isFreeToAssist, and if so assistAttack
    pub fn assist(w: &mut Now, me: Obj, requestingObject: Obj, victim: Obj) {
        let Some(this) = w[me].m_behaviors.iter().copied().find(|module| module.class() == classes::ASSISTED_TARGETING_UPDATE) else { return };
        // The reload times of my two weapons are tied together, so Ready is indicitive of either. This will cover under construction among other things
        let isReady = w[me].getCurrentWeapon().is_some_and(|weapon| Weapon::getStatus(w, weapon) == WeaponStatus::READY_TO_FIRE);
        if !isReady || !Object::isAbleToAttack(w, me) || w[me].m_ai.is_none() {
            return;
        }
        let md = data::<AssistedTargetingUpdateModuleData>(w, this);
        // lock it just till the weapon is empty or the attack is "done"
        w[me].m_weaponSet.setWeaponLock(md.m_weaponSlot, WeaponLockType::LOCKED_TEMPORARILY);
        let order = AICommandParms::new(AICommandType::AICMD_ATTACK_OBJECT, CommandSourceType::CMD_FROM_AI);
        let order = AICommandParms { m_obj: Some(victim), m_intValue: md.m_clipSize, ..order };
        let mut him = w.be(me);
        if let Some(ai) = him[me].m_ai.map(|ai| him.mine(ai)) {
            AIInterface::aiDoCommand(&mut him, ai, &order)
        }
        // A fault of Zero Hour that stays: both lasers get the template of LaserFromAssisted, and nobody reads LaserToTarget.
        let toTarget = if RTS::GENERALS() { &md.m_laserToTargetName } else { &md.m_laserFromAssistedName };
        Self::makeFeedbackLaser(w, me, &md.m_laserFromAssistedName, requestingObject, me);
        Self::makeFeedbackLaser(w, me, toTarget, me, victim)
    }
    fn makeFeedbackLaser(w: &mut Now, me: Obj, laser: &AsciiString, from: Obj, to: Obj) {
        let template = rules(w).knownTemplate(laser);
        let (Some(player), false) = (Object::getControllingPlayer(w, me), template.is_none()) else { return };
        let laser = TheThingFactory_newObject(w, template, w[player].m_defaultTeam);
        let (start, end) = (*w[from].getPosition(), *w[to].getPosition());
        // Give it a good basis in reality to ensure it can draw when on screen.
        if !RTS::GENERALS() {
            setPosition(&mut w.be(laser), &start)
        }
        let seen = Seen::Laser { laser: w.getID(laser), from: w.getID(me), to: w.getID(to), start, end, bone: Default::default() };
        show(&mut w.be(me), Audience::Thing, seen)
    }
}
