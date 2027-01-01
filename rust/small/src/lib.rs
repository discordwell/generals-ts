//! Stealth, healing, upgrades, crates, rails, bridges and all that is small.

mod activeshroudupgrade;
mod animationsteeringupdate;
mod armorupgrade;
mod autodepositupdate;
mod autohealbehavior;
mod baseregenerateupdate;
mod bridgebehavior;
mod bridgescaffoldbehavior;
mod bridgetowerbehavior;
mod checkpointupdate;
mod commandsetupgrade;
mod converttocarbombcratecollide;
mod converttohijackedvehiclecratecollide;
mod costmodifierupgrade;
mod cratecollide;
mod enemynearupdate;
mod experiencescalarupgrade;
mod fireoclafterweaponcooldownupdate;
mod fireweaponupdate;
mod grantscienceupgrade;
mod grantstealthbehavior;
mod grantupgradecreate;
mod healcratecollide;
mod hijackerupdate;
mod lockweaponcreate;
mod locomotorsetupgrade;
mod maxhealthupgrade;
mod modelconditionupgrade;
mod moneycratecollide;
mod neutronblastbehavior;
mod newbridge;
mod objectcreationupgrade;
mod passengersfireupgrade;
mod pilotfindvehicleupdate;
mod powerplantupgrade;
mod preordercreate;
mod proneupdate;
mod propagandatowerbehavior;
mod radarupgrade;
mod railroadguideaiupdate;
mod replaceobjectupgrade;
mod sabotagecommandcentercratecollide;
mod sabotagefakebuildingcratecollide;
mod sabotageinternetcentercratecollide;
mod sabotagemilitaryfactorycratecollide;
mod sabotagepowerplantcratecollide;
mod sabotagesuperweaponcratecollide;
mod sabotagesupplycentercratecollide;
mod sabotagesupplydropzonecratecollide;
mod salvagecratecollide;
mod shroudcratecollide;
mod specialpowercreate;
mod statusbitsupgrade;
mod stealthdetectorupdate;
mod stealthupdate;
mod stealthupgrade;
mod subobjectsupgrade;
mod supplycentercreate;
mod supplywarehousecreate;
mod techbuildingbehavior;
mod transportaiupdate;
mod unitcratecollide;
mod unpausespecialpowerupgrade;
mod veterancycratecollide;
mod veterancygaincreate;
mod wanderaiupdate;
mod weaponbonusupdate;
mod weaponbonusupgrade;
mod weaponsetupgrade;
pub use activeshroudupgrade::*;
pub use animationsteeringupdate::*;
pub use armorupgrade::*;
pub use autodepositupdate::*;
pub use autohealbehavior::*;
pub use baseregenerateupdate::*;
pub use bridgebehavior::*;
pub use bridgescaffoldbehavior::*;
pub use bridgetowerbehavior::*;
pub use checkpointupdate::*;
pub use commandsetupgrade::*;
pub use converttocarbombcratecollide::*;
pub use converttohijackedvehiclecratecollide::*;
pub use costmodifierupgrade::*;
pub use cratecollide::*;
pub use enemynearupdate::*;
pub use experiencescalarupgrade::*;
pub use fireoclafterweaponcooldownupdate::*;
pub use fireweaponupdate::*;
pub use grantscienceupgrade::*;
pub use grantstealthbehavior::*;
pub use grantupgradecreate::*;
pub use healcratecollide::*;
pub use hijackerupdate::*;
pub use lockweaponcreate::*;
pub use locomotorsetupgrade::*;
pub use maxhealthupgrade::*;
pub use modelconditionupgrade::*;
pub use moneycratecollide::*;
pub use neutronblastbehavior::*;
pub use newbridge::*;
pub use objectcreationupgrade::*;
pub use passengersfireupgrade::*;
pub use pilotfindvehicleupdate::*;
pub use powerplantupgrade::*;
pub use preordercreate::*;
pub use proneupdate::*;
pub use propagandatowerbehavior::*;
pub use radarupgrade::*;
pub use railroadguideaiupdate::*;
pub use replaceobjectupgrade::*;
pub use sabotagecommandcentercratecollide::*;
pub use sabotagefakebuildingcratecollide::*;
pub use sabotageinternetcentercratecollide::*;
pub use sabotagemilitaryfactorycratecollide::*;
pub use sabotagepowerplantcratecollide::*;
pub use sabotagesuperweaponcratecollide::*;
pub use sabotagesupplycentercratecollide::*;
pub use sabotagesupplydropzonecratecollide::*;
pub use salvagecratecollide::*;
pub use shroudcratecollide::*;
pub use specialpowercreate::*;
pub use statusbitsupgrade::*;
pub use stealthdetectorupdate::*;
pub use stealthupdate::*;
pub use stealthupgrade::*;
pub use subobjectsupgrade::*;
pub use supplycentercreate::*;
pub use supplywarehousecreate::*;
pub use techbuildingbehavior::*;
pub use transportaiupdate::*;
pub use unitcratecollide::*;
pub use unpausespecialpowerupgrade::*;
pub use veterancycratecollide::*;
pub use veterancygaincreate::*;
pub use wanderaiupdate::*;
pub use weaponbonusupdate::*;
pub use weaponbonusupgrade::*;
pub use weaponsetupgrade::*;

use object::*;

/// Puts the functions that other areas call into their slots.
pub fn fill() {
    use object::slots;
    slots::AutoHealBehavior_undoUpgrade.fill(AutoHealBehavior::undoUpgrade);
    slots::AutoHealBehavior_stopHealing.fill(|w, this| {
        if let Some(heal) = Object::findModule::<AutoHealBehavior>(w, this) {
            AutoHealBehavior::stopHealing(w, heal)
        }
    });
    slots::StealthDetectorUpdate_setSDEnabled.fill(StealthDetectorUpdate::setSDEnabled);
    slots::StealthUpdate_markAsDetected.fill(StealthUpdate::beDetected);
    slots::StealthUpdate_receiveGrant.fill(StealthUpdate::beGranted);
    slots::StealthUpdate_disguiseAsObject.fill(|w, this, target| {
        if let Some(stealth) = w[this].m_stealth {
            let mut w = w.be(this);
            let stealth = w.mine(stealth);
            StealthUpdate::disguiseAsObject(&mut w, stealth, Some(target))
        }
    });
    slots::StealthUpdate_isGrantedBySpecialPower
        .fill(|w, obj| Object::findModule::<StealthUpdate>(w, obj).is_some_and(|stealth| data::<StealthUpdateModuleData>(w, stealth).m_grantedBySpecialPower));
    slots::StealthUpdate_allowedToStealth.fill(StealthUpdate::mayStealth);
    slots::StealthUpdate_getDisguisedPlayerIndex.fill(StealthUpdate::getDisguisedPlayerIndex);
    slots::AutoDepositUpdate_awardInitialCaptureBonus.fill(|w, this, player| {
        if let Some(deposit) = Object::findModule::<AutoDepositUpdate>(w, this) {
            AutoDepositUpdate::awardInitialCaptureBonus(w, deposit, player)
        }
    });
    slots::ProneUpdate_goProne.fill(ProneUpdate::goProne)
}

/// UpdateModule::setWakeFrame in a deed, whoever does it
pub(crate) fn wake<T: world::Class + world::Is<UpdateModule>>(w: &mut Now, this: Idx<T>, wakeDelay: SleepTime) {
    if let Some(me) = w.owner::<_, Object>(this) {
        let mut w = w.be(me);
        let this: Mine<T> = w.mine(this);
        setWakeFrame(&mut w, this, wakeDelay)
    }
}
/// ThingFactory::findTemplate: NONE when there is none of this name
pub fn findTemplate(w: &W, name: &[u8]) -> ThingTemplateRef {
    let all = rules(w);
    all.TheNameKeyGenerator.findKey(name).map_or(ThingTemplateRef::NONE, |key| all.TheThingFactory.find(key))
}
/// Player::getDefaultTeam: what belongs to a player and to no team of its own is in it.
pub(crate) fn defaultTeam(w: &W, player: u8) -> Option<Idx<Team>> {
    w[w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam
}
