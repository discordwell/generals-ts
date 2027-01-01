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

//! Translated to Rust and changed: BunkerBusterBehavior.cpp: a bomb that goes through the roof and gets at all who are inside.

use enums::*;
use fields::fields;
use object::*;
use rules::BunkerBusterBehaviorModuleData;

fields! {
    #[derive(Clone)]
    pub struct BunkerBusterBehavior : UpdateModule, version 1 {
        /// Upgrade required to use the upgraded pulse FX
        m_upgradeRequired: UpgradeTemplateRef, state;
        m_victimID: ObjectID = ObjectID::INVALID_ID, state;
    }
}
class!(BunkerBusterBehavior = classes::BUNKER_BUSTER_BEHAVIOR, private, is UpdateModule BehaviorModule);

/// So much harm does each of them take with the weapon of the INI file.
const OCCUPANT_DAMAGE: Real = 100.0;

impl BunkerBusterBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_NONE)),
        update: Some(|w, this| Self::update(w, this.cast())),
        // convert module upgrade name to a pointer
        onObjectCreated: Some(|w, this| {
            let name = &data::<BunkerBusterBehaviorModuleData>(w, this).m_upgradeRequired;
            let upgrade = rules(w).TheUpgradeCenter.iter().find(|(_, it)| it.m_name == *name);
            w[own::<Self>(this)].m_upgradeRequired = upgrade.map_or(UpgradeTemplateRef::NONE, |it| it.0)
        }),
        // do what we came here to do!
        onDie: Some(|w, this, _| Self::bustTheBunker(w, own(this))),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<BunkerBusterBehavior>) -> u32 {
        let me = w.me().idx();
        // is this a SMART bomb?
        let Some(ai) = w[me].m_ai else { return UPDATE_SLEEP_NONE };
        if w[this].m_victimID == ObjectID::INVALID_ID && w.findObjectByID(w[ai].m_currentVictimID).is_some() {
            w[this].m_victimID = w[ai].m_currentVictimID
        }
        // not too much
        let d = data::<BunkerBusterBehaviorModuleData>(w, this.idx());
        if w.getFrame() % d.m_crashThroughBunkerFXFrequency.max(1) == 1 && w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_MISSILE_KILLING_SELF) {
            effectOn(w, d.m_crashThroughBunkerFX, me)
        }
        UPDATE_SLEEP_NONE
    }
    fn bustTheBunker(w: &mut Now, this: Idx<BunkerBusterBehavior>) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        // A closed fault: a bomb that is shot down on its way clears the bunker all the same.
        if w.isOptimized() && !w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_MISSILE_KILLING_SELF) {
            return;
        }
        let (d, upgrade) = (data::<BunkerBusterBehaviorModuleData>(w, this), w[this].m_upgradeRequired);
        if upgrade.is_some() {
            let mask = rules(w).TheUpgradeCenter[upgrade].m_upgradeMask;
            if !Object::getControllingPlayer(w, me).is_some_and(|player| w[player].hasUpgradeComplete(mask)) {
                return;
            }
        }
        // here is where we kill everyone inside any targeted garrisoned buildings. Was the pilot aiming at an object?
        let target = w.findObjectByID(w[this].m_victimID);
        // Was that object something that bunkerbusters bust?
        if let Some(contain) = target.and_then(|target| w[target].m_contain).filter(|contain| ContainModuleInterface::isBustable(w, *contain)) {
            if d.m_occupantDamageWeaponTemplate.is_some() {
                let weapon = &rules(w).TheWeaponStore[d.m_occupantDamageWeaponTemplate];
                let in_ = DamageInfoInput {
                    m_damageType: weapon.m_damageType,
                    m_deathType: weapon.m_deathType,
                    m_sourceID: w.getID(me),
                    m_sourcePlayerMask: Object::getPlayerIndex(w, me).map_or(Players::NONE, Players::of),
                    m_amount: OCCUPANT_DAMAGE,
                    ..Default::default()
                };
                ContainModuleInterface::harmAndForceExitAllContained(w, contain, &DamageInfo { in_, ..Default::default() }) // Ouch!
            } else {
                ContainModuleInterface::killAllContained(w, contain)
            }
        }
        // DetonationFX done on the building
        let objectForFX = target.unwrap_or(me);
        effectOn(w, d.m_detonationFX, objectForFX);
        if d.m_shockwaveWeaponTemplate.is_some() {
            let pos = *w[objectForFX].getPosition();
            TheWeaponStore_createAndFireTempWeapon(w, d.m_shockwaveWeaponTemplate, Some(objectForFX), &pos)
        }
    }
}
