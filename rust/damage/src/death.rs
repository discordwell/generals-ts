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

//! Translated to Rust and changed: of Object.cpp what has to do with damage, healing, death and merit.

use crate::*;
use bitflags::KindOfMaskType;
use enums::*;
use math::basetype::{Coord3D, RTS};
use members::members;
use object::*;
use world::Rank;

/// KINDOFMASK_FS: buildings of a side
const FACTION_STRUCTURE: [KindOfType; 14] = [
    KindOfType::KINDOF_FS_FACTORY,
    KindOfType::KINDOF_FS_BASE_DEFENSE,
    KindOfType::KINDOF_FS_TECHNOLOGY,
    KindOfType::KINDOF_FS_SUPPLY_DROPZONE,
    KindOfType::KINDOF_FS_SUPERWEAPON,
    KindOfType::KINDOF_FS_BLACK_MARKET,
    KindOfType::KINDOF_FS_SUPPLY_CENTER,
    KindOfType::KINDOF_FS_STRATEGY_CENTER,
    KindOfType::KINDOF_FS_FAKE,
    KindOfType::KINDOF_FS_INTERNET_CENTER,
    KindOfType::KINDOF_FS_ADVANCED_TECH,
    KindOfType::KINDOF_FS_BARRACKS,
    KindOfType::KINDOF_FS_WARFACTORY,
    KindOfType::KINDOF_FS_AIRFIELD,
];
const FACTION_STRUCTURE_OF_GENERALS: [KindOfType; 4] =
    [KindOfType::KINDOF_FS_POWER, KindOfType::KINDOF_FS_FACTORY, KindOfType::KINDOF_FS_BASE_DEFENSE, KindOfType::KINDOF_FS_TECHNOLOGY];

#[members(Damage)]
impl Object {
    /// Everything that all modules of an object are asked, in the order of the INI file. A module may take itself or others out of the list meanwhile.
    pub fn eachModule(w: &mut Now, this: Obj, mut ask: impl FnMut(&mut Now, Idx<BehaviorModule>, &ModuleClass)) {
        let mut i = 0;
        while let Some(&module) = w[this].m_behaviors.get(i) {
            let class = moduleClass(w, module);
            ask(w, module, &class);
            i += 1
        }
    }
    pub fn isFactionStructure(w: &W, this: Obj) -> bool {
        Object::isAnyKindOf(w, this, if RTS::GENERALS() { KindOfMaskType::of(FACTION_STRUCTURE_OF_GENERALS) } else { KindOfMaskType::of(FACTION_STRUCTURE) })
    }

    /// BodyModuleInterface::attemptDamage, of whatever class its body is
    fn attemptDamageOfBody(w: &mut Now, this: Obj, damageInfo: &mut DamageInfo) {
        let Some(body) = w[this].m_body else { return };
        if let Some(body) = body.down::<InactiveBody>() {
            InactiveBody::attemptDamage(w, this, body, damageInfo)
        } else if let Some(body) = body.down::<HighlanderBody>() {
            HighlanderBody::attemptDamage(w, this, body, damageInfo)
        } else if let Some(body) = body.down::<HiveStructureBody>() {
            HiveStructureBody::attemptDamage(w, this, body, damageInfo)
        } else if let Some(body) = body.down::<UndeadBody>() {
            UndeadBody::attemptDamage(w, this, body, damageInfo)
        } else if let Some(body) = w.down(body) {
            ActiveBody::attemptDamage(w, this, body, damageInfo)
        }
    }
    pub fn attemptDamage(w: &mut Now, this: Obj, damageInfo: &mut DamageInfo) {
        if isHarmForbidden(w, this, damageInfo) {
            return;
        }
        deed!(w, Object.attemptDamage, this, damageInfo.in_.m_sourceID, damageInfo.in_.m_damageType.0, damageInfo.in_.m_amount);
        Self::attemptDamageOfBody(w, this, damageInfo);

        // Process any shockwave forces that might affect this object due to the incurred damage
        let hit = damageInfo.in_;
        if hit.m_shockWaveAmount > 0.0
            && hit.m_shockWaveRadius > 0.0
            && let Some(behavior) = w[this].m_physics
            && !w[this].isAirborneTarget()
            && !Object::isKindOf(w, this, KindOfType::KINDOF_PROJECTILE)
        {
            // Calculate the shockwave taperoff amount due to distance from ground zero
            let relativeDistance = hit.m_shockWaveVector.length() / hit.m_shockWaveRadius;
            let distanceFromCenter = if 1.0 < relativeDistance { 1.0 } else { relativeDistance };
            let distanceTaper = distanceFromCenter * (1.0 - hit.m_shockWaveTaperOff);
            let shockTaperMult = 1.0 - distanceTaper;

            // Set up the shockwave force to use apply on object
            let mut shockWaveForce: Coord3D = hit.m_shockWaveVector;
            shockWaveForce.normalize();
            shockWaveForce.scale(hit.m_shockWaveAmount * shockTaperMult);
            shockWaveForce.z = shockWaveForce.length(); // Apply up force equal to the lateral force for dramatic effect

            // Apply the shock to the object, a random rotation for drama, and the stunned state
            let mut him = w.be(this);
            let behavior = him.mine(behavior);
            PhysicsBehavior_applyShock(&mut him, behavior, &shockWaveForce);
            PhysicsBehavior_applyRandomRotation(&mut him, behavior);
            him[behavior].setStunned(true);
            w[this].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_STUNNED_FLAILING, true)
        }
    }

    pub fn attemptHealing(w: &mut Now, this: Obj, amount: Real, source: Option<Obj>) {
        deed!(w, Object.attemptHealing, this, amount, source);
        if let Some(body) = Object::getActiveBody(w, this) {
            let in_ = DamageInfoInput {
                m_damageType: DamageType::DAMAGE_HEALING,
                m_deathType: DeathType::DEATH_NONE,
                m_sourceID: source.map_or(ObjectID::INVALID_ID, |it| w.getID(it)),
                m_amount: amount,
                ..Default::default()
            };
            ActiveBody::attemptHealing(w, this, body, &mut DamageInfo { in_, ..Default::default() })
        }
    }
    /// for the non-stacking healers like ambulance and propaganda. Either it is ok to accept healing from any who offer or this is my guy, calling again
    pub fn attemptHealingFromSoleBenefactor(w: &mut Now, this: Obj, amount: Real, source: Obj, duration: u32) -> bool {
        deed!(w, Object.attemptHealingFromSoleBenefactor, this, amount, source, duration);
        let (now, id) = (w.getFrame(), w.getID(source));
        if now <= w[this].m_soleHealingBenefactorExpirationFrame && w[this].m_soleHealingBenefactorID != id {
            return false;
        }
        (w[this].m_soleHealingBenefactorID, w[this].m_soleHealingBenefactorExpirationFrame) = (id, now + duration);
        Self::attemptHealing(w, this, amount, Some(source));
        true
    }
    pub fn healCompletely(w: &mut Now, this: Obj) {
        Self::attemptHealing(w, this, HUGE_DAMAGE_AMOUNT, None)
    }
    pub fn estimateDamage(w: &W, this: Obj, damageInfo: &DamageInfoInput) -> Real {
        match Object::getActiveBody(w, this) {
            Some(body) => ActiveBody::estimateDamage(w, this, body, damageInfo),
            // Inactive bodies have no health so no damage can really be done. exception!
            None if w[this].m_body.is_some() && damageInfo.m_damageType == DamageType::DAMAGE_UNRESISTABLE => damageInfo.m_amount,
            None => 0.0,
        }
    }

    pub fn kill(w: &mut Now, this: Obj) {
        deed!(w, Object.kill, this);
        Self::killBy(w, this, DamageType::DAMAGE_UNRESISTABLE, DeathType::DEATH_NORMAL)
    }
    /// Do unmodifiable damage equal to their max health to kill.
    pub fn killBy(w: &mut Now, this: Obj, m_damageType: DamageType, m_deathType: DeathType) {
        let m_amount = Object::getActiveBody(w, this).map_or(0.0, |body| w[body].m_maxHealth);
        // m_kill: Triggers object to die no matter what.
        let in_ = DamageInfoInput { m_damageType, m_deathType, m_amount, m_kill: !RTS::GENERALS(), ..Default::default() };
        Self::attemptDamage(w, this, &mut DamageInfo { in_, ..Default::default() })
    }

    pub fn onDie(w: &mut Now, this: Obj, damageInfo: &DamageInfo) {
        Object_checkAndDetonateBoobyTrap(w, this, None); // Already dying, so no need to handle death case of explosion
        seen::died(w, this, damageInfo);
        // FIRST, call our die modules.
        Self::eachModule(w, this, |w, module, class| {
            if let Some(onDie) = class.onDie {
                onDie(w, module, damageInfo)
            }
        });
        if w.isOptimized() && isLeftLying(w, this, damageInfo) {
            TheGameLogic_destroyObject(w, this)
        }
        // objects that were spawned from something, need to tell their spawner that they have died
        if let Some(spawner) = w.findObjectByID(w[this].m_producerID) {
            let id = w.getID(this);
            // When a GLA hole is in the process of rebuilding, and that rebuild is lost, we need to tell anyone attacking it to transfer the attack to the hole that still exists.
            if !RTS::GENERALS() && w[this].testStatus(ObjectStatusTypes::OBJECT_STATUS_RECONSTRUCTING) {
                RebuildHoleBehavior_startRebuildProcess(w, spawner, w[this].m_template, id);
                AIUpdateInterface_transferAttacks(w, id, spawner)
            }
            if Object::isKindOf(w, spawner, KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS) {
                SpawnBehavior_onSpawnDeath(w, spawner, id, damageInfo)
            }
        }
        Object_handlePartitionCellMaintenance(w, this);
        if let Some(team) = w[this].m_team {
            Team_notifyTeamOfObjectDeath(w, team)
        }
        if RTS::GENERALS() {
            playSoundOfDeath(w, this, damageInfo.in_.m_deathType)
        }
        tellOwner(w, this, damageInfo)
    }

    pub fn scoreTheKill(w: &mut Now, this: Obj, victim: Obj) {
        deed!(w, Object.scoreTheKill, this, victim);
        // Do stuff that has nothing to do with experience points here, like tell our Player we killed something: his score, money and the like
        if !Player_scoreTheKill(w, this, victim) {
            return;
        }
        // Don't count kills that I do on my own buildings or units, cause thats just silly.
        if Object::getRelationship(w, this, victim) != Relationship::ENEMIES || Object::getPlayerIndex(w, this) == Object::getPlayerIndex(w, victim) {
            return;
        }
        // Now handle experience, if we can gain any. srj sez: per dustin, no experience (et al) for killing things under construction.
        if ExperienceTracker::isAcceptingExperiencePoints(w, this) && !w[victim].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            let experienceValue = ExperienceTracker::getExperienceValue(w, victim, this);
            ExperienceTracker::addExperiencePoints(w, this, experienceValue, true)
        }
    }

    pub fn onVeterancyLevelChanged(w: &mut Now, this: Obj, oldLevel: VeterancyLevel, newLevel: VeterancyLevel) {
        Object_giveVeterancyUpgrade(w, this, newLevel);
        if let Some(body) = Object::getActiveBody(w, this) {
            ActiveBody::onVeterancyLevelChanged(w, this, body, oldLevel, newLevel)
        }
        for (level, set, bonus) in [
            (VeterancyLevel::LEVEL_VETERAN, WeaponSetType::WEAPONSET_VETERAN, WeaponBonusConditionType::WEAPONBONUSCONDITION_VETERAN),
            (VeterancyLevel::LEVEL_ELITE, WeaponSetType::WEAPONSET_ELITE, WeaponBonusConditionType::WEAPONBONUSCONDITION_ELITE),
            (VeterancyLevel::LEVEL_HEROIC, WeaponSetType::WEAPONSET_HERO, WeaponBonusConditionType::WEAPONBONUSCONDITION_HERO),
        ] {
            Object_setWeaponSetFlag(w, this, set, level == newLevel);
            Object_setWeaponBonusCondition(w, this, bonus, level == newLevel)
        }
    }
}

/// For a turn that hits somebody: in the exact order at once, in the fast one with all other hits of the batch.
pub fn hit(w: &mut W, victim: Obj, damage: DamageInfoInput) {
    const RANK: Rank = rank::DAMAGE;
    w.then(RANK, victim, move |w| Object::attemptDamage(w, victim, &mut DamageInfo { in_: damage, ..Default::default() }))
}

/// A closed fault: some units have no end for some kinds of death, as by being crushed, and lie there for ever, as an obstacle that nobody can destroy.
fn isLeftLying(w: &W, this: Obj, damageInfo: &DamageInfo) -> bool {
    const ENDS: [u16; 4] = [classes::DESTROY_DIE, classes::INSTANT_DEATH_BEHAVIOR, classes::KEEP_OBJECT_DIE, classes::CRUSH_DIE];
    let endsIt = |module: Idx<BehaviorModule>| {
        if moduleClass(w, module).beginSlowDeath.is_some() {
            isDieApplicable(w, &data::<SlowDeathBehaviorModuleData>(w, module).m_dieMuxData, this, damageInfo)
        } else {
            ENDS.contains(&module.class()) && whoDies(w, module, damageInfo).is_some()
        }
    };
    w[this].m_ai.is_some() && !w[this].m_behaviors.iter().any(|module| endsIt(*module))
}
