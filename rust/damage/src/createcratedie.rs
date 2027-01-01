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

//! Translated to Rust and changed: CreateCrateDie.cpp: whoever dies leaves a crate behind, by chance, by his rank, and by who has killed him.

use crate::*;
use bitflags::KindOfMaskType;
use enums::*;
use fields::fields;
use math::basetype::PI;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct CreateCrateDie : DieModule, version 1 {

    }
}
class!(CreateCrateDie = classes::CREATE_CRATE_DIE, private, is DieModule BehaviorModule);

impl CreateCrateDie {
    pub const MODULE: ModuleClass = ModuleClass { onDie: Some(Self::onDie), ..ModuleClass::of::<Self>() };

    fn onDie(w: &mut Now, this: Idx<BehaviorModule>, damageInfo: &DamageInfo) {
        let Some(me) = whoDies(w, this, damageInfo) else { return };
        let killer = w.findObjectByID(damageInfo.in_.m_sourceID);
        if killer.is_some_and(|killer| Object::getRelationship(w, killer, me) == Relationship::ALLIES) {
            return; // Nope, no crate for killing ally at all.
        }
        let store = &rules(w).TheCrateSystem;
        for name in &data::<CreateCrateDieModuleData>(w, this).m_crateNameList {
            let at = rules(w).TheNameKeyGenerator.findKey(name).map_or(CrateTemplateRef::NONE, |key| store.find(key));
            if at.is_none() {
                continue;
            }
            let crateData = &store[store.getFinalOverride(at)];
            // always test this, and each of the others only if it is set up to test
            if w.real(0.0, 1.0) >= crateData.m_creationChance || !Self::isRightKill(w, me, killer, crateData) {
                continue;
            }
            let Some(made) = Self::createCrate(w, me, crateData) else { continue };
            // Design needs to set ownership of crates sometimes
            if crateData.m_isOwnedByMaker
                && let Some(team) = Object::getControllingPlayer(w, me).and_then(|player| w[player].m_defaultTeam)
            {
                Object_setTeam(w, made, Some(team))
            }
            // If the killer is a computer controlled player, notify that the crate exists.
            if let Some(killer) = killer
                && Object::getControllingPlayer(w, killer).is_some_and(|player| w[player].m_playerType == PlayerType::PLAYER_COMPUTER)
                && let Some(ai) = w[killer].m_ai
            {
                w[ai].m_crateCreated = w.getID(made)
            }
        }
    }
    fn isRightKill(w: &W, me: Obj, killer: Option<Obj>, crateData: &CrateTemplate) -> bool {
        if crateData.m_veterancyLevel != VeterancyLevel::LEVEL_INVALID && crateData.m_veterancyLevel != w[me].m_experienceTracker.m_currentLevel {
            return false;
        }
        // Must match the whole group of bits set in the KilledBy description (most likely One).
        let isKind = |it: Obj| Object::getTemplate(w, it).m_kindof.testForAll(crateData.m_killedByTypeKindof);
        if crateData.m_killedByTypeKindof != KindOfMaskType::default() && !killer.is_some_and(isKind) {
            return false;
        }
        // killer's player must have the listed science
        let knows = |it: Obj| Object::getControllingPlayer(w, it).is_some_and(|player| w[player].hasScience(crateData.m_killerScience));
        crateData.m_killerScience == ScienceType::SCIENCE_INVALID || killer.is_some_and(knows)
    }

    fn createCrate(w: &mut Now, me: Obj, crateData: &CrateTemplate) -> Option<Obj> {
        // CreationChance is used for the success of this block, but this block can have any number of potential actual crates. Run through the list of possibles, and if the sum of the chances is greater than my random pick, then
        // this is the correct one.  (This simulates contiguous %, or weighted distribution)
        let (pick, mut total) = (w.real(0.0, 1.0), 0.0);
        let chosen = crateData.m_possibleCrates.iter().find(|it| {
            total += it.crateChance;
            total > pick
        });
        // I could very well have none, if the Designer didn't make the sum of chances 1
        let crateType = thingNamed(w, &chosen?.crateName);
        if crateType.is_none() {
            return None;
        }
        let (center, layer) = (*w[me].getPosition(), w[me].m_layer);
        let place = if layer != PathfindLayerEnum::LAYER_GROUND {
            Some(center)
        } else {
            // So the dead guy won't block, nor will his dead hulk.
            let flags = FindPositionFlags::FPF_IGNORE_ALLY_OR_NEUTRAL_UNITS.0 as u32;
            let close = FindPositionOptions { maxRadius: 5.0, relationshipObject: Some(me), flags, ..Default::default() };
            // If the tight ignore units scan fails, then try a great big scan so we appear on the edge of the large dead thing (building rubble)
            let wide = FindPositionOptions { maxRadius: 125.0, ..Default::default() };
            let mut w = w.be(me);
            PartitionManager_findPositionAround(&mut w, &center, &close).or_else(|| PartitionManager_findPositionAround(&mut w, &center, &wide))
        };
        let place = place?;
        let made = TheThingFactory_newObject(w, crateType, None);
        setPosition(&mut w.be(made), &place);
        let angle = w.real(0.0, 2.0 * PI);
        setOrientation(&mut w.be(made), angle);
        Object_setLayer(&mut w.be(made), layer);
        showDone(w, Done::Dropped, made, None, 0);
        Some(made)
    }
}
