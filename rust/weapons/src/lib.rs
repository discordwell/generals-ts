//! Weapons: whether they reach, when they may shoot, and whom a shot hits.

mod assistedtargetingupdate;
mod bunkerbusterbehavior;
mod countermeasuresbehavior;
mod demotrapupdate;
mod dumbprojectilebehavior;
mod empupdate;
mod fireweaponcollide;
mod fireweaponwhendamagedbehavior;
mod firingtracker;
mod missilelauncherbuildingupdate;
mod neutronmissileupdate;
mod pointdefenselaserupdate;
mod projectilestreamupdate;
pub mod seen;
mod smartbombtargethomingupdate;
mod weapon;
mod weaponset;
mod weaponstore;
pub use assistedtargetingupdate::*;
pub use bunkerbusterbehavior::*;
pub use countermeasuresbehavior::*;
pub use demotrapupdate::*;
pub use dumbprojectilebehavior::*;
pub use empupdate::*;
pub use fireweaponcollide::*;
pub use fireweaponwhendamagedbehavior::*;
pub use firingtracker::*;
pub use missilelauncherbuildingupdate::*;
pub use neutronmissileupdate::*;
pub use pointdefenselaserupdate::*;
pub use projectilestreamupdate::*;
pub use smartbombtargethomingupdate::*;
pub use weapon::*;
pub use weaponset::*;
pub use weaponstore::*;

/// Puts the functions that other areas call into their slots.
pub fn fill() {
    use object::{Object, slots};
    slots::Object_updateWeaponSet.fill(Object::updateWeaponSet);
    slots::Object_chooseBestWeaponForTarget.fill(Object::chooseBestWeaponForTarget);
    slots::Object_getAbleToAttackSpecificObject.fill(Object::getAbleToAttackSpecificObject);
    slots::Object_setWeaponSetFlag.fill(Object::setWeaponSetFlag);
    slots::ActionManager_canAttackObject.fill(canAttackObject);
    slots::CountermeasuresBehavior_reloadCountermeasures.fill(|w, this| {
        if let Some(it) = Object::findModule::<CountermeasuresBehavior>(w, this) {
            let d = object::data::<object::CountermeasuresBehaviorModuleData>(w, it);
            w[it].reloadCountermeasures(d)
        }
    });
    slots::Object_setWeaponBonusCondition.fill(Object::setWeaponBonusCondition);
    slots::Object_adjustModelConditionForWeaponStatus.fill(Object::adjustModelConditionForWeaponStatus);
    slots::TheWeaponStore_newLoadedWeapon.fill(newLoadedWeapon);
    slots::TheWeaponStore_createAndFireTempWeapon.fill(createAndFireTempWeapon)
}
