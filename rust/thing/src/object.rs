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

//! Translated to Rust and changed: Object.cpp: what every object does, whatever it is. So far what a saved game has of it.

use bitflags::*;
use enums::*;
use math::basetype::RTS;
use members::members;
use object::*;
use text::AsciiString;
use xfer::{Error, Saved, Snapshot, Xfer, XferMode, ofGame, xferVersion};

type Done = xfer::Result<()>;

/// Which module it was goes to the console.
fn inModule(w: &W, module: Idx<BehaviorModule>, error: Error) -> Error {
    eprintln!("module {}: {}", moduleClass(w, module).class.name, error.0);
    error
}

#[members]
impl Object {
    /// Object::xfer. When it is loaded its row is there already, with this ID and all its modules, and so are all others: a pointer finds who it means.
    pub fn xfer(w: &mut Now, this: Obj, xfer: &mut dyn Xfer) -> Done {
        let isLoading = xfer.getXferMode() == XferMode::XFER_LOAD;
        let version = xferVersion(xfer, ofGame(9, 7))?;
        if version < ofGame(8, 7) {
            return Err(Error("a saved game of an old version of the original"));
        }
        let Some(more) = w[this].m_more else { return Err(Error("an object that nobody has made")) };
        let mut id = w.getID(this);
        id.xfer(xfer)?;
        if id != w.getID(this) {
            return Err(Error("the object has another ID"));
        }
        let mut mtx = w[this].m_transform;
        mtx.xfer(xfer)?;
        if isLoading {
            setTransformMatrix(&mut w.be(this), &mtx)
        }
        let mut team = w[this].m_team;
        team.xfer(xfer)?;
        w[this].m_producerID.xfer(xfer)?;
        w[this].m_builderID.xfer(xfer)?;
        w[more].m_drawableID.xfer(xfer)?;
        w[more].m_name.xfer(xfer)?;
        if version >= 8 {
            w[this].m_status.xfer(xfer)?
        } else {
            // A bit for each, beginning with the second one of ours
            let mut oldStatus = (0..28).filter(|i| w[this].m_status.test(i + 1)).fold(0u32, |all, i| all | 1 << i);
            oldStatus.xfer(xfer)?;
            if isLoading {
                w[this].m_status = Default::default();
                (0..32).filter(|i| oldStatus & 1 << i != 0).for_each(|i| w[this].m_status.set(i + 1, true))
            }
        }
        w[this].m_scriptStatus.xfer(xfer)?;
        w[this].m_privateStatus.xfer(xfer)?;
        w[this].m_geometryInfo.xfer(xfer)?;
        // must be saved cause we save PartitionCell::m_shroudLevel
        w[more].m_partitionLastLook.xfer(xfer)?;
        if version >= 9 {
            w[more].m_partitionRevealAllLastLook.xfer(xfer)?
        }
        w[more].m_partitionLastShroud.xfer(xfer)?;
        // In the first game this belongs to the player.
        if !RTS::GENERALS() {
            w[more].m_visionSpiedBy.xfer(xfer)?;
            w[more].m_visionSpiedMask.xfer(xfer)?
        }
        w[this].m_visionRange.xfer(xfer)?;
        w[this].m_shroudClearingRange.xfer(xfer)?;
        w[this].m_shroudRange.xfer(xfer)?;
        w[this].m_disabledMask.xfer(xfer)?;
        if isLoading {
            noteDisabled(w, this)
        }
        w[this].m_singleUseCommandUsed.xfer(xfer)?;
        // The first game knows nobody who is awestruck, brainwashed or subdued.
        for (kind, frame) in w[this].m_disabledTillFrame.iter_mut().enumerate() {
            if !RTS::GENERALS() || !(DisabledType::DISABLED_AWESTRUCK.0..DisabledType::DISABLED_SCRIPT_DISABLED.0).contains(&(kind as i32)) {
                frame.xfer(xfer)?
            }
        }
        // OK, now that we have xferred our status bits and disabled data, it's safe to set the team...
        if isLoading {
            Object_restoreTeam(w, this, team)
        }
        w[this].m_smcUntil.xfer(xfer)?;
        w[this].m_experienceTracker.xfer(xfer)?;
        w[this].m_containedBy.xfer(xfer)?;
        w[this].m_containedByFrame.xfer(xfer)?;
        w[this].m_constructionPercent.xfer(xfer)?;
        xfer.xferUpgradeMask(&mut w[this].m_objectUpgradesCompleted.0)?;
        w[more].m_originalTeamName.xfer(xfer)?;
        w[this].m_indicatorColor.xfer(xfer)?;
        w[more].m_healthBoxOffset.xfer(xfer)?;
        // Entered & exited housekeeping.
        w[more].m_numTriggerAreasActive.xfer(xfer)?;
        w[more].m_enteredOrExitedFrame.xfer(xfer)?;
        w[more].m_iPos.xfer(xfer)?;
        let active = w[more].m_numTriggerAreasActive as usize;
        w[more].m_triggerInfo.get_mut(..active).ok_or(Error("SC_INVALID_DATA"))?.iter_mut().try_for_each(|info| info.xfer(xfer))?;
        w[this].m_layer.xfer(xfer)?;
        w[this].m_destinationLayer.xfer(xfer)?;
        w[this].m_isSelectable.xfer(xfer)?;
        w[this].m_safeOcclusionFrame.xfer(xfer)?;
        // User formations.
        w[this].m_formationID.xfer(xfer)?;
        if w[this].m_formationID != FormationID::NO_FORMATION_ID {
            w[more].m_formationOffset.xfer(xfer)?
        }
        Self::xferModules(w, this, xfer)?;
        w[this].m_soleHealingBenefactorID.xfer(xfer)?;
        w[this].m_soleHealingBenefactorExpirationFrame.xfer(xfer)?;
        w[this].m_curWeaponSetFlags.xfer(xfer)?;
        w[this].m_weaponBonusCondition.xfer(xfer)?;
        for slot in 0..WEAPONSLOT_COUNT {
            let mut condition = w[this].m_lastWeaponCondition[slot].0 as i8;
            condition.xfer(xfer)?;
            w[this].m_lastWeaponCondition[slot] = WeaponSetConditionType(condition as i32)
        }
        Self::xferWeaponSet(w, this, xfer)?;
        w[this].m_specialPowerBits.xfer(xfer)?;
        w[more].m_commandSetStringOverride.xfer(xfer)?;
        w[this].m_modulesReady.xfer(xfer)?;
        w[this].m_isReceivingDifficultyBonus.xfer(xfer)
    }

    /// Each module behind its tag, in a block of its own.
    fn xferModules(w: &mut Now, this: Obj, xfer: &mut dyn Xfer) -> Done {
        let modules = w[this].m_behaviors.clone();
        let mut moduleCount = modules.len() as u16;
        moduleCount.xfer(xfer)?;
        let isLoading = xfer.getXferMode() == XferMode::XFER_LOAD;
        let mut unread: Vec<_> = modules.iter().copied().collect();
        for i in 0..moduleCount as usize {
            let mut module = modules.get(i).copied();
            let mut moduleIdentifier = module.map_or_else(AsciiString::default, |module| Self::moduleTag(w, module));
            moduleIdentifier.xfer(xfer)?;
            if isLoading {
                // Games saved before 2027-01-01 have men with two modules of one tag, by a fault of filerepairs.rs, and a mod may give somebody such. The original reads both blocks into the first of them, and then nothing behind it is read right.
                module = unread.iter().position(|module| Self::moduleTag(w, *module) == moduleIdentifier).map(|place| unread.remove(place))
            }
            let dataSize = xfer.beginBlock()?;
            match module {
                Some(module) => (moduleClass(w, module).xfer)(&mut w.be(this), module, xfer).map_err(|error| inModule(w, module, error))?,
                // it's quite possible that we have removed it from the object definition in a future patch, if that is so, we need to skip the module data in the file
                None => xfer.skip(dataSize)?,
            }
            xfer.endBlock().map_err(|error| module.map_or(error, |module| inModule(w, module, error)))?
        }
        Ok(())
    }
    /// getModuleTagNameKey, as a name: what the INI file calls it, and of a helper its own name.
    pub fn moduleTag(w: &W, module: Idx<BehaviorModule>) -> AsciiString {
        let helper: &[u8] = match module.class() {
            classes::OBJECT_SMC_HELPER => b"ModuleTag_SMCHelper",
            classes::STATUS_DAMAGE_HELPER => b"ModuleTag_StatusDamageHelper",
            classes::SUBDUAL_DAMAGE_HELPER => b"ModuleTag_SubdualDamageHelper",
            classes::OBJECT_REPULSOR_HELPER => b"ModuleTag_RepulsorHelper",
            classes::OBJECT_DEFECTION_HELPER => b"ModuleTag_DefectionHelper",
            classes::OBJECT_WEAPON_STATUS_HELPER => b"ModuleTag_WeaponStatusHelper",
            classes::FIRING_TRACKER => b"ModuleTag_FiringTrackerHelper",
            classes::TEMP_WEAPON_BONUS_HELPER => b"ModuleTag_TempWeaponBonusHelper",
            _ => return rules(w).TheNameKeyGenerator.keyToName(data::<BehaviorModuleData>(w, module).m_moduleTagNameKey).clone(),
        };
        helper.into()
    }

    /// WeaponSet::xfer. Which set of its template it has now stands there by the conditions of the set.
    fn xferWeaponSet(w: &mut Now, this: Obj, xfer: &mut dyn Xfer) -> Done {
        xferVersion(xfer, 1)?;
        let isLoading = xfer.getXferMode() == XferMode::XFER_LOAD;
        let mut set = w[this].m_weaponSet.m_curWeaponTemplateSet;
        let known = set.map(|set| &Self::getTemplate(w, this).m_weaponTemplateSets[set as usize]);
        let mut template = known.map_or(ThingTemplateRef::NONE, |set| set.m_thingTemplate);
        let mut flags = known.map_or(WeaponSetFlags::NONE, |set| set.m_types);
        template.xfer(xfer)?;
        flags.xfer(xfer)?;
        if isLoading {
            set = template.is_some().then(|| Self::getTemplate(w, this).findWeaponTemplateSet(flags).ok_or(Error("INI_INVALID_DATA"))).transpose()?;
            w[this].m_weaponSet.m_curWeaponTemplateSet = set
        }
        for slot in 0..WEAPONSLOT_COUNT {
            let mut weapon = w[this].m_weaponSet.m_weapons[slot];
            let mut hasWeaponInSlot = weapon.is_some();
            hasWeaponInSlot.xfer(xfer)?;
            if isLoading && hasWeaponInSlot && weapon.is_none() {
                weapon = Some(w.add(Weapon::default(), this));
                w[this].m_weaponSet.m_weapons[slot] = weapon
            }
            match weapon {
                Some(weapon) if hasWeaponInSlot => Snapshot::xfer(&mut w[weapon], xfer)?,
                // A fault of the original: a dozer begins with what clears mines, and has it still after loading when he was at work and had put it away.
                Some(_) if w.isExact() => {}
                Some(weapon) => {
                    w[this].m_weaponSet.m_weapons[slot] = None;
                    w.give_back(weapon)
                }
                None => {}
            }
        }
        let set = &mut w[this].m_weaponSet;
        set.m_curWeapon.xfer(xfer)?;
        set.m_curWeaponLockedStatus.xfer(xfer)?;
        set.m_filledWeaponSlotMask.xfer(xfer)?;
        set.m_totalAntiMask.xfer(xfer)?;
        if RTS::GENERALS() {
            let mut mask = (0..32).filter(|i| set.m_totalDamageTypeMask.test(*i)).fold(0u32, |all, i| all | 1 << i);
            mask.xfer(xfer)?;
            set.m_totalDamageTypeMask = Default::default();
            (0..32).filter(|i| mask & 1 << i != 0).for_each(|i| set.m_totalDamageTypeMask.set(i, true))
        }
        // Twice in the C++ too, so m_hasPitchLimit is not saved: it has that from the weapons with which it makes the thing before it reads it.
        set.m_hasDamageWeapon.xfer(xfer)?;
        set.m_hasDamageWeapon.xfer(xfer)?;
        if isLoading {
            let weapons = set.m_weapons;
            w[this].m_weaponSet.m_hasPitchLimit = weapons.iter().flatten().any(|weapon| w[*weapon].m_pitchLimited)
        }
        if RTS::GENERALS() { Ok(()) } else { w[this].m_weaponSet.m_totalDamageTypeMask.xfer(xfer) }
    }
}
