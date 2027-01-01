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

//! What INI files say of the modules of a thing: the data of each class, a file for each of the original's, and the list of all classes that ModuleFactory::init has. Translated to Rust and changed.
//!
//! The data of a class stand here with the table of their tokens, and what the class does in the crate of its area. Of the modules that draw only what the logic asks is kept, the names of models and bones.

mod activebody;
mod activeshroudupgrade;
mod aiupdate;
mod animationsteeringupdate;
mod assaulttransportaiupdate;
mod assistedtargetingupdate;
mod autodepositupdate;
mod autofindhealingupdate;
mod autohealbehavior;
mod baikonurlaunchpower;
mod baseregenerateupdate;
mod battlebusslowdeathbehavior;
mod battleplanupdate;
mod beaconclientupdate;
mod behaviormodule;
mod bodymodule;
mod bonefxupdate;
mod bridgebehavior;
mod bunkerbusterbehavior;
mod cashbountypower;
mod cashhackspecialpower;
mod cavecontain;
mod checkpointupdate;
mod chinookaiupdate;
mod cleanupareapower;
mod cleanuphazardupdate;
mod collidemodule;
mod commandbuttonhuntupdate;
mod commandsetupgrade;
mod converttocarbombcratecollide;
mod converttohijackedvehiclecratecollide;
mod costmodifierupgrade;
mod countermeasuresbehavior;
mod cratecollide;
mod createcratedie;
mod createmodule;
mod createobjectdie;
mod crushdie;
mod damagemodule;
mod damdie;
mod defaultproductionexitupdate;
mod defectorspecialpower;
mod deletionupdate;
mod deliverpayloadaiupdate;
mod demotrapupdate;
mod deploystyleaiupdate;
mod diemodule;
mod dockupdate;
mod dozeraiupdate;
mod dumbprojectilebehavior;
mod dynamicgeometryinfoupdate;
mod dynamicshroudclearingrangeupdate;
mod ejectpilotdie;
mod empupdate;
mod enemynearupdate;
mod experiencescalarupgrade;
mod fireoclafterweaponcooldownupdate;
mod firespreadupdate;
mod firestormdynamicgeometryinfoupdate;
mod fireweaponcollide;
mod fireweaponpower;
mod fireweaponupdate;
mod fireweaponwhendamagedbehavior;
mod fireweaponwhendeadbehavior;
mod firingtracker;
mod flammableupdate;
mod flightdeckbehavior;
mod floatupdate;
mod fxlistdie;
mod garrisoncontain;
mod generateminefieldbehavior;
mod grantscienceupgrade;
mod grantstealthbehavior;
mod grantupgradecreate;
mod hackinternetaiupdate;
mod healcontain;
mod heightdieupdate;
mod helicopterslowdeathupdate;
mod helixcontain;
mod hijackerupdate;
mod hivestructurebody;
mod hordeupdate;
mod instantdeathbehavior;
mod internethackcontain;
mod jetaiupdate;
mod jetslowdeathbehavior;
mod laserupdate;
mod lifetimeupdate;
mod lockweaponcreate;
mod maxhealthupgrade;
mod minefieldbehavior;
mod missileaiupdate;
mod missilelauncherbuildingupdate;
mod mobmemberslavedupdate;
mod mobnexuscontain;
mod modelconditionupgrade;
mod moneycratecollide;
mod neutronblastbehavior;
mod neutronmissileslowdeathupdate;
mod neutronmissileupdate;
mod objectcreationupgrade;
mod objectdefectionhelper;
mod objectrepulsorhelper;
mod objectsmchelper;
mod objectweaponstatushelper;
mod oclspecialpower;
mod oclupdate;
mod opencontain;
mod overchargebehavior;
mod overlordcontain;
mod parachutecontain;
mod parkingplacebehavior;
mod particleuplinkcannonupdate;
mod physicsupdate;
mod pilotfindvehicleupdate;
mod pointdefenselaserupdate;
mod poisonedbehavior;
mod powerplantupdate;
mod productionupdate;
mod proneupdate;
mod propagandatowerbehavior;
mod queueproductionexitupdate;
mod radarupdate;
mod radarupgrade;
mod radiusdecal;
mod radiusdecalupdate;
mod railedtransportaiupdate;
mod railedtransportdockupdate;
mod railroadguideaiupdate;
mod rebuildholebehavior;
mod rebuildholeexposedie;
mod repairdockupdate;
mod replaceobjectupgrade;
mod riderchangecontain;
mod sabotagecommandcentercratecollide;
mod sabotagefakebuildingcratecollide;
mod sabotageinternetcentercratecollide;
mod sabotagemilitaryfactorycratecollide;
mod sabotagepowerplantcratecollide;
mod sabotagesuperweaponcratecollide;
mod sabotagesupplycentercratecollide;
mod sabotagesupplydropzonecratecollide;
mod salvagecratecollide;
mod slavedupdate;
mod slowdeathbehavior;
mod smartbombtargethomingupdate;
mod spawnbehavior;
mod spawnpointproductionexitupdate;
mod specialability;
mod specialabilityupdate;
mod specialpowercompletiondie;
mod specialpowermodule;
mod spectregunshipdeploymentupdate;
mod spectregunshipupdate;
mod spyvisionspecialpower;
mod spyvisionupdate;
mod statusbitsupgrade;
mod statusdamagehelper;
mod stealthdetectorupdate;
mod stealthupdate;
mod stickybombupdate;
mod structurebody;
mod structurecollapseupdate;
mod structuretoppleupdate;
mod subdualdamagehelper;
mod subobjectsupgrade;
mod supplycenterdockupdate;
mod supplycenterproductionexitupdate;
mod supplytruckaiupdate;
mod supplywarehousecripplingbehavior;
mod supplywarehousedockupdate;
mod techbuildingbehavior;
mod tempweaponbonushelper;
mod tensileformationupdate;
mod toppleupdate;
mod transitiondamagefx;
mod transportcontain;
mod tunnelcontain;
mod turretai;
mod undeadbody;
mod unitcratecollide;
mod unpausespecialpowerupgrade;
mod updatemodule;
mod upgradedie;
mod upgrademodule;
mod veterancycratecollide;
mod veterancygaincreate;
mod w3dlaserdraw;
mod w3dmodeldraw;
mod waveguideupdate;
mod weaponbonusupdate;
mod workeraiupdate;
pub use activebody::*;
pub use activeshroudupgrade::*;
pub use aiupdate::*;
pub use animationsteeringupdate::*;
pub use assaulttransportaiupdate::*;
pub use assistedtargetingupdate::*;
pub use autodepositupdate::*;
pub use autofindhealingupdate::*;
pub use autohealbehavior::*;
pub use baikonurlaunchpower::*;
pub use baseregenerateupdate::*;
pub use battlebusslowdeathbehavior::*;
pub use battleplanupdate::*;
pub use beaconclientupdate::*;
pub use behaviormodule::*;
pub use bodymodule::*;
pub use bonefxupdate::*;
pub use bridgebehavior::*;
pub use bunkerbusterbehavior::*;
pub use cashbountypower::*;
pub use cashhackspecialpower::*;
pub use cavecontain::*;
pub use checkpointupdate::*;
pub use chinookaiupdate::*;
pub use cleanupareapower::*;
pub use cleanuphazardupdate::*;
pub use collidemodule::*;
pub use commandbuttonhuntupdate::*;
pub use commandsetupgrade::*;
pub use converttocarbombcratecollide::*;
pub use converttohijackedvehiclecratecollide::*;
pub use costmodifierupgrade::*;
pub use countermeasuresbehavior::*;
pub use cratecollide::*;
pub use createcratedie::*;
pub use createmodule::*;
pub use createobjectdie::*;
pub use crushdie::*;
pub use damagemodule::*;
pub use damdie::*;
pub use defaultproductionexitupdate::*;
pub use defectorspecialpower::*;
pub use deletionupdate::*;
pub use deliverpayloadaiupdate::*;
pub use demotrapupdate::*;
pub use deploystyleaiupdate::*;
pub use diemodule::*;
pub use dockupdate::*;
pub use dozeraiupdate::*;
pub use dumbprojectilebehavior::*;
pub use dynamicgeometryinfoupdate::*;
pub use dynamicshroudclearingrangeupdate::*;
pub use ejectpilotdie::*;
pub use empupdate::*;
pub use enemynearupdate::*;
pub use experiencescalarupgrade::*;
pub use fireoclafterweaponcooldownupdate::*;
pub use firespreadupdate::*;
pub use firestormdynamicgeometryinfoupdate::*;
pub use fireweaponcollide::*;
pub use fireweaponpower::*;
pub use fireweaponupdate::*;
pub use fireweaponwhendamagedbehavior::*;
pub use fireweaponwhendeadbehavior::*;
pub use firingtracker::*;
pub use flammableupdate::*;
pub use flightdeckbehavior::*;
pub use floatupdate::*;
pub use fxlistdie::*;
pub use garrisoncontain::*;
pub use generateminefieldbehavior::*;
pub use grantscienceupgrade::*;
pub use grantstealthbehavior::*;
pub use grantupgradecreate::*;
pub use hackinternetaiupdate::*;
pub use healcontain::*;
pub use heightdieupdate::*;
pub use helicopterslowdeathupdate::*;
pub use helixcontain::*;
pub use hijackerupdate::*;
pub use hivestructurebody::*;
pub use hordeupdate::*;
pub use instantdeathbehavior::*;
pub use internethackcontain::*;
pub use jetaiupdate::*;
pub use jetslowdeathbehavior::*;
pub use laserupdate::*;
pub use lifetimeupdate::*;
pub use lockweaponcreate::*;
pub use maxhealthupgrade::*;
pub use minefieldbehavior::*;
pub use missileaiupdate::*;
pub use missilelauncherbuildingupdate::*;
pub use mobmemberslavedupdate::*;
pub use mobnexuscontain::*;
pub use modelconditionupgrade::*;
pub use moneycratecollide::*;
pub use neutronblastbehavior::*;
pub use neutronmissileslowdeathupdate::*;
pub use neutronmissileupdate::*;
pub use objectcreationupgrade::*;
pub use objectdefectionhelper::*;
pub use objectrepulsorhelper::*;
pub use objectsmchelper::*;
pub use objectweaponstatushelper::*;
pub use oclspecialpower::*;
pub use oclupdate::*;
pub use opencontain::*;
pub use overchargebehavior::*;
pub use overlordcontain::*;
pub use parachutecontain::*;
pub use parkingplacebehavior::*;
pub use particleuplinkcannonupdate::*;
pub use physicsupdate::*;
pub use pilotfindvehicleupdate::*;
pub use pointdefenselaserupdate::*;
pub use poisonedbehavior::*;
pub use powerplantupdate::*;
pub use productionupdate::*;
pub use proneupdate::*;
pub use propagandatowerbehavior::*;
pub use queueproductionexitupdate::*;
pub use radarupdate::*;
pub use radarupgrade::*;
pub use radiusdecal::*;
pub use radiusdecalupdate::*;
pub use railedtransportaiupdate::*;
pub use railedtransportdockupdate::*;
pub use railroadguideaiupdate::*;
pub use rebuildholebehavior::*;
pub use rebuildholeexposedie::*;
pub use repairdockupdate::*;
pub use replaceobjectupgrade::*;
pub use riderchangecontain::*;
pub use sabotagecommandcentercratecollide::*;
pub use sabotagefakebuildingcratecollide::*;
pub use sabotageinternetcentercratecollide::*;
pub use sabotagemilitaryfactorycratecollide::*;
pub use sabotagepowerplantcratecollide::*;
pub use sabotagesuperweaponcratecollide::*;
pub use sabotagesupplycentercratecollide::*;
pub use sabotagesupplydropzonecratecollide::*;
pub use salvagecratecollide::*;
pub use slavedupdate::*;
pub use slowdeathbehavior::*;
pub use smartbombtargethomingupdate::*;
pub use spawnbehavior::*;
pub use spawnpointproductionexitupdate::*;
pub use specialability::*;
pub use specialabilityupdate::*;
pub use specialpowercompletiondie::*;
pub use specialpowermodule::*;
pub use spectregunshipdeploymentupdate::*;
pub use spectregunshipupdate::*;
pub use spyvisionspecialpower::*;
pub use spyvisionupdate::*;
pub use statusbitsupgrade::*;
pub use statusdamagehelper::*;
pub use stealthdetectorupdate::*;
pub use stealthupdate::*;
pub use stickybombupdate::*;
pub use structurebody::*;
pub use structurecollapseupdate::*;
pub use structuretoppleupdate::*;
pub use subdualdamagehelper::*;
pub use subobjectsupgrade::*;
pub use supplycenterdockupdate::*;
pub use supplycenterproductionexitupdate::*;
pub use supplytruckaiupdate::*;
pub use supplywarehousecripplingbehavior::*;
pub use supplywarehousedockupdate::*;
pub use techbuildingbehavior::*;
pub use tempweaponbonushelper::*;
pub use tensileformationupdate::*;
pub use toppleupdate::*;
pub use transitiondamagefx::*;
pub use transportcontain::*;
pub use tunnelcontain::*;
pub use turretai::*;
pub use undeadbody::*;
pub use unitcratecollide::*;
pub use unpausespecialpowerupgrade::*;
pub use updatemodule::*;
pub use upgradedie::*;
pub use upgrademodule::*;
pub use veterancycratecollide::*;
pub use veterancygaincreate::*;
pub use w3dlaserdraw::*;
pub use w3dmodeldraw::*;
pub use waveguideupdate::*;
pub use weaponbonusupdate::*;
pub use workeraiupdate::*;

pub(crate) use crate::*;
pub(crate) use bitflags::*;
pub(crate) use enums::*;
pub(crate) use fields::fields;
pub(crate) use ini::{LOGICFRAMES_PER_SECOND, Rated, Seps, inFrames, perFrame};
use math::basetype::RTS;
pub(crate) use math::basetype::{Coord3D, RGBColor};
pub(crate) use math::randomvalue::{DistributionType, RandomVariable};

pub(crate) const PI: Real = 3.14159265359;

/// ModuleFactory::ModuleTemplate
pub struct ModuleTemplate {
    pub name: &'static str,
    pub moduleType: ModuleType,
    /// The class of its rows. 0 for what only the picture has.
    pub class: u16,
    /// ModuleInterfaceType
    interfaces: i32,
    /// m_createDataProc: reads the block.
    pub newModuleData: fn(&mut INI, &mut Rules) -> Result<Box<dyn ModuleData>>,
}
impl ModuleTemplate {
    /// getInterfaceMask. The mines of Generals do not get a turn.
    pub fn interfaces(&self) -> i32 {
        let none = if RTS::GENERALS() && self.class == classes::GENERATE_MINEFIELD_BEHAVIOR { ModuleInterfaceType::MODULEINTERFACE_UPDATE.0 } else { 0 };
        self.interfaces & !none
    }
}
const fn module<D: ModuleData>(name: &'static str, moduleType: ModuleType, class: u16, interfaces: i32) -> ModuleTemplate {
    fn read<D: ModuleData>(ini: &mut INI, rules: &mut Rules) -> Result<Box<dyn ModuleData>> {
        let mut data = D::begin(rules);
        ini.initFromINI(&mut data, rules)?;
        Ok(Box::new(data))
    }
    ModuleTemplate { name, moduleType, class, interfaces, newModuleData: read::<D> }
}
const fn draw(name: &'static str) -> ModuleTemplate {
    seen::<BehaviorModuleData>(name)
}
/// W3DModelDraw, or one that is derived from it
const fn model(name: &'static str) -> ModuleTemplate {
    seen::<W3DModelDrawModuleData>(name)
}
const fn seen<D: ModuleData>(name: &'static str) -> ModuleTemplate {
    fn read<D: ModuleData>(ini: &mut INI, rules: &mut Rules) -> Result<Box<dyn ModuleData>> {
        let mut data = D::begin(rules);
        w3dmodeldraw::readOver(ini, &mut data, rules)?;
        Ok(Box::new(data))
    }
    ModuleTemplate {
        name,
        moduleType: ModuleType::MODULETYPE_DRAW,
        class: 0,
        interfaces: ModuleInterfaceType::MODULEINTERFACE_DRAW.0,
        newModuleData: read::<D>,
    }
}
/// ModuleFactory::findModuleTemplate. A name that is there twice, WeaponBonusUpgrade, is the same class twice.
pub fn findModuleTemplate(name: &[u8], moduleType: ModuleType) -> Option<&'static ModuleTemplate> {
    TheModuleFactory.iter().find(|it| it.moduleType == moduleType && it.name.as_bytes() == name)
}

pub static TheModuleFactory: &[ModuleTemplate] = &[
    module::<AutoHealBehaviorModuleData>("AutoHealBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::AUTO_HEAL_BEHAVIOR, 133),
    module::<GrantStealthBehaviorModuleData>("GrantStealthBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::GRANT_STEALTH_BEHAVIOR, 1),
    module::<NeutronBlastBehaviorModuleData>("NeutronBlastBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::NEUTRON_BLAST_BEHAVIOR, 3),
    module::<BridgeBehaviorModuleData>("BridgeBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::BRIDGE_BEHAVIOR, 7),
    module::<UpdateModuleData>("BridgeScaffoldBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::BRIDGE_SCAFFOLD_BEHAVIOR, 1),
    module::<BehaviorModuleData>("BridgeTowerBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::BRIDGE_TOWER_BEHAVIOR, 6),
    module::<CountermeasuresBehaviorModuleData>("CountermeasuresBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::COUNTERMEASURES_BEHAVIOR, 129),
    module::<DumbProjectileBehaviorModuleData>("DumbProjectileBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::DUMB_PROJECTILE_BEHAVIOR, 1),
    module::<PhysicsBehaviorModuleData>("PhysicsBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::PHYSICS_BEHAVIOR, 17),
    module::<InstantDeathBehaviorModuleData>("InstantDeathBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::INSTANT_DEATH_BEHAVIOR, 2),
    module::<SlowDeathBehaviorModuleData>("SlowDeathBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::SLOW_DEATH_BEHAVIOR, 3),
    module::<HelicopterSlowDeathBehaviorModuleData>("HelicopterSlowDeathBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::HELICOPTER_SLOW_DEATH_BEHAVIOR, 3),
    module::<NeutronMissileSlowDeathBehaviorModuleData>(
        "NeutronMissileSlowDeathBehavior",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::NEUTRON_MISSILE_SLOW_DEATH_BEHAVIOR,
        3,
    ),
    module::<CaveContainModuleData>("CaveContain", ModuleType::MODULETYPE_BEHAVIOR, classes::CAVE_CONTAIN, 95),
    module::<OpenContainModuleData>("OpenContain", ModuleType::MODULETYPE_BEHAVIOR, classes::OPEN_CONTAIN, 87),
    module::<OverchargeBehaviorModuleData>("OverchargeBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::OVERCHARGE_BEHAVIOR, 5),
    module::<HealContainModuleData>("HealContain", ModuleType::MODULETYPE_BEHAVIOR, classes::HEAL_CONTAIN, 87),
    module::<GarrisonContainModuleData>("GarrisonContain", ModuleType::MODULETYPE_BEHAVIOR, classes::GARRISON_CONTAIN, 87),
    module::<InternetHackContainModuleData>("InternetHackContain", ModuleType::MODULETYPE_BEHAVIOR, classes::INTERNET_HACK_CONTAIN, 87),
    module::<TransportContainModuleData>("TransportContain", ModuleType::MODULETYPE_BEHAVIOR, classes::TRANSPORT_CONTAIN, 87),
    module::<RiderChangeContainModuleData>("RiderChangeContain", ModuleType::MODULETYPE_BEHAVIOR, classes::RIDER_CHANGE_CONTAIN, 87),
    module::<TransportContainModuleData>("RailedTransportContain", ModuleType::MODULETYPE_BEHAVIOR, classes::RAILED_TRANSPORT_CONTAIN, 87),
    module::<MobNexusContainModuleData>("MobNexusContain", ModuleType::MODULETYPE_BEHAVIOR, classes::MOB_NEXUS_CONTAIN, 87),
    module::<TunnelContainModuleData>("TunnelContain", ModuleType::MODULETYPE_BEHAVIOR, classes::TUNNEL_CONTAIN, 95),
    module::<OverlordContainModuleData>("OverlordContain", ModuleType::MODULETYPE_BEHAVIOR, classes::OVERLORD_CONTAIN, 87),
    module::<HelixContainModuleData>("HelixContain", ModuleType::MODULETYPE_BEHAVIOR, classes::HELIX_CONTAIN, 87),
    module::<ParachuteContainModuleData>("ParachuteContain", ModuleType::MODULETYPE_BEHAVIOR, classes::PARACHUTE_CONTAIN, 87),
    module::<PropagandaTowerBehaviorModuleData>("PropagandaTowerBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::PROPAGANDA_TOWER_BEHAVIOR, 3),
    module::<BunkerBusterBehaviorModuleData>("BunkerBusterBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::BUNKER_BUSTER_BEHAVIOR, 3),
    module::<FireWeaponWhenDamagedBehaviorModuleData>(
        "FireWeaponWhenDamagedBehavior",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::FIRE_WEAPON_WHEN_DAMAGED_BEHAVIOR,
        133,
    ),
    module::<FireWeaponWhenDeadBehaviorModuleData>("FireWeaponWhenDeadBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::FIRE_WEAPON_WHEN_DEAD_BEHAVIOR, 130),
    module::<GenerateMinefieldBehaviorModuleData>("GenerateMinefieldBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::GENERATE_MINEFIELD_BEHAVIOR, 131),
    module::<ParkingPlaceBehaviorModuleData>("ParkingPlaceBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::PARKING_PLACE_BEHAVIOR, 3),
    module::<FlightDeckBehaviorModuleData>("FlightDeckBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::FLIGHT_DECK_BEHAVIOR, 3),
    module::<PoisonedBehaviorModuleData>("PoisonedBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::POISONED_BEHAVIOR, 5),
    module::<RebuildHoleBehaviorModuleData>("RebuildHoleBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::REBUILD_HOLE_BEHAVIOR, 3),
    module::<SupplyWarehouseCripplingBehaviorModuleData>(
        "SupplyWarehouseCripplingBehavior",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::SUPPLY_WAREHOUSE_CRIPPLING_BEHAVIOR,
        5,
    ),
    module::<TechBuildingBehaviorModuleData>("TechBuildingBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::TECH_BUILDING_BEHAVIOR, 3),
    module::<MinefieldBehaviorModuleData>("MinefieldBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::MINEFIELD_BEHAVIOR, 23),
    module::<BattleBusSlowDeathBehaviorModuleData>("BattleBusSlowDeathBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::BATTLE_BUS_SLOW_DEATH_BEHAVIOR, 3),
    module::<JetSlowDeathBehaviorModuleData>("JetSlowDeathBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::JET_SLOW_DEATH_BEHAVIOR, 3),
    module::<RailroadBehaviorModuleData>("RailroadBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::RAILROAD_BEHAVIOR, 17),
    module::<SpawnBehaviorModuleData>("SpawnBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::SPAWN_BEHAVIOR, 7),
    module::<DieModuleData>("DestroyDie", ModuleType::MODULETYPE_BEHAVIOR, classes::DESTROY_DIE, 2),
    module::<FXListDieModuleData>("FXListDie", ModuleType::MODULETYPE_BEHAVIOR, classes::FX_LIST_DIE, 130),
    module::<CrushDieModuleData>("CrushDie", ModuleType::MODULETYPE_BEHAVIOR, classes::CRUSH_DIE, 2),
    module::<DamDieModuleData>("DamDie", ModuleType::MODULETYPE_BEHAVIOR, classes::DAM_DIE, 2),
    module::<CreateCrateDieModuleData>("CreateCrateDie", ModuleType::MODULETYPE_BEHAVIOR, classes::CREATE_CRATE_DIE, 2),
    module::<CreateObjectDieModuleData>("CreateObjectDie", ModuleType::MODULETYPE_BEHAVIOR, classes::CREATE_OBJECT_DIE, 2),
    module::<EjectPilotDieModuleData>("EjectPilotDie", ModuleType::MODULETYPE_BEHAVIOR, classes::EJECT_PILOT_DIE, 2),
    module::<SpecialPowerCompletionDieModuleData>("SpecialPowerCompletionDie", ModuleType::MODULETYPE_BEHAVIOR, classes::SPECIAL_POWER_COMPLETION_DIE, 2),
    module::<RebuildHoleExposeDieModuleData>("RebuildHoleExposeDie", ModuleType::MODULETYPE_BEHAVIOR, classes::REBUILD_HOLE_EXPOSE_DIE, 2),
    module::<UpgradeDieModuleData>("UpgradeDie", ModuleType::MODULETYPE_BEHAVIOR, classes::UPGRADE_DIE, 2),
    module::<DieModuleData>("KeepObjectDie", ModuleType::MODULETYPE_BEHAVIOR, classes::KEEP_OBJECT_DIE, 2),
    module::<AssistedTargetingUpdateModuleData>("AssistedTargetingUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::ASSISTED_TARGETING_UPDATE, 1),
    module::<AutoFindHealingUpdateModuleData>("AutoFindHealingUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::AUTO_FIND_HEALING_UPDATE, 1),
    module::<BaseRegenerateUpdateModuleData>("BaseRegenerateUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::BASE_REGENERATE_UPDATE, 5),
    module::<StealthDetectorUpdateModuleData>("StealthDetectorUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::STEALTH_DETECTOR_UPDATE, 1),
    module::<StealthUpdateModuleData>("StealthUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::STEALTH_UPDATE, 1),
    module::<DeletionUpdateModuleData>("DeletionUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::DELETION_UPDATE, 1),
    module::<SmartBombTargetHomingUpdateModuleData>(
        "SmartBombTargetHomingUpdate",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::SMART_BOMB_TARGET_HOMING_UPDATE,
        1,
    ),
    module::<DynamicShroudClearingRangeUpdateModuleData>(
        "DynamicShroudClearingRangeUpdate",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::DYNAMIC_SHROUD_CLEARING_RANGE_UPDATE,
        1,
    ),
    module::<DeployStyleAIUpdateModuleData>("DeployStyleAIUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::DEPLOY_STYLE_AI_UPDATE, 1),
    module::<AssaultTransportAIUpdateModuleData>("AssaultTransportAIUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::ASSAULT_TRANSPORT_AI_UPDATE, 1),
    module::<HordeUpdateModuleData>("HordeUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::HORDE_UPDATE, 1),
    module::<ToppleUpdateModuleData>("ToppleUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::TOPPLE_UPDATE, 17),
    module::<EnemyNearUpdateModuleData>("EnemyNearUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::ENEMY_NEAR_UPDATE, 1),
    module::<LifetimeUpdateModuleData>("LifetimeUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::LIFETIME_UPDATE, 1),
    module::<RadiusDecalUpdateModuleData>("RadiusDecalUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::RADIUS_DECAL_UPDATE, 1),
    module::<EMPUpdateModuleData>("EMPUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::EMP_UPDATE, 1),
    module::<LeafletDropBehaviorModuleData>("LeafletDropBehavior", ModuleType::MODULETYPE_BEHAVIOR, classes::LEAFLET_DROP_BEHAVIOR, 1),
    module::<AutoDepositUpdateModuleData>("AutoDepositUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::AUTO_DEPOSIT_UPDATE, 1),
    module::<WeaponBonusUpdateModuleData>("WeaponBonusUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::WEAPON_BONUS_UPDATE, 1),
    module::<MissileAIUpdateModuleData>("MissileAIUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::MISSILE_AI_UPDATE, 1),
    module::<NeutronMissileUpdateModuleData>("NeutronMissileUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::NEUTRON_MISSILE_UPDATE, 3),
    module::<FireSpreadUpdateModuleData>("FireSpreadUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::FIRE_SPREAD_UPDATE, 1),
    module::<FireWeaponUpdateModuleData>("FireWeaponUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::FIRE_WEAPON_UPDATE, 1),
    module::<FlammableUpdateModuleData>("FlammableUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::FLAMMABLE_UPDATE, 5),
    module::<FloatUpdateModuleData>("FloatUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::FLOAT_UPDATE, 1),
    module::<TensileFormationUpdateModuleData>("TensileFormationUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::TENSILE_FORMATION_UPDATE, 1),
    module::<HeightDieUpdateModuleData>("HeightDieUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::HEIGHT_DIE_UPDATE, 1),
    module::<ChinookAIUpdateModuleData>("ChinookAIUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::CHINOOK_AI_UPDATE, 1),
    module::<JetAIUpdateModuleData>("JetAIUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::JET_AI_UPDATE, 1),
    module::<AIUpdateModuleData>("AIUpdateInterface", ModuleType::MODULETYPE_BEHAVIOR, classes::AI_UPDATE_INTERFACE, 1),
    module::<SupplyTruckAIUpdateModuleData>("SupplyTruckAIUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::SUPPLY_TRUCK_AI_UPDATE, 1),
    module::<DeliverPayloadAIUpdateModuleData>("DeliverPayloadAIUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::DELIVER_PAYLOAD_AI_UPDATE, 1),
    module::<HackInternetAIUpdateModuleData>("HackInternetAIUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::HACK_INTERNET_AI_UPDATE, 1),
    module::<DynamicGeometryInfoUpdateModuleData>("DynamicGeometryInfoUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::DYNAMIC_GEOMETRY_INFO_UPDATE, 1),
    module::<FirestormDynamicGeometryInfoUpdateModuleData>(
        "FirestormDynamicGeometryInfoUpdate",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::FIRESTORM_DYNAMIC_GEOMETRY_INFO_UPDATE,
        1,
    ),
    module::<LaserUpdateModuleData>("LaserUpdate", ModuleType::MODULETYPE_CLIENT_UPDATE, 0, 2048),
    module::<PointDefenseLaserUpdateModuleData>("PointDefenseLaserUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::POINT_DEFENSE_LASER_UPDATE, 1),
    module::<CleanupHazardUpdateModuleData>("CleanupHazardUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::CLEANUP_HAZARD_UPDATE, 1),
    module::<CommandButtonHuntUpdateModuleData>("CommandButtonHuntUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::COMMAND_BUTTON_HUNT_UPDATE, 1),
    module::<PilotFindVehicleUpdateModuleData>("PilotFindVehicleUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::PILOT_FIND_VEHICLE_UPDATE, 1),
    module::<DemoTrapUpdateModuleData>("DemoTrapUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::DEMO_TRAP_UPDATE, 1),
    module::<ParticleUplinkCannonUpdateModuleData>("ParticleUplinkCannonUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::PARTICLE_UPLINK_CANNON_UPDATE, 1),
    module::<SpectreGunshipUpdateModuleData>("SpectreGunshipUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::SPECTRE_GUNSHIP_UPDATE, 1),
    module::<SpectreGunshipDeploymentUpdateModuleData>(
        "SpectreGunshipDeploymentUpdate",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::SPECTRE_GUNSHIP_DEPLOYMENT_UPDATE,
        1,
    ),
    module::<BaikonurLaunchPowerModuleData>("BaikonurLaunchPower", ModuleType::MODULETYPE_BEHAVIOR, classes::BAIKONUR_LAUNCH_POWER, 256),
    module::<BattlePlanUpdateModuleData>("BattlePlanUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::BATTLE_PLAN_UPDATE, 1),
    module::<UpdateModuleData>("ProjectileStreamUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::PROJECTILE_STREAM_UPDATE, 1),
    module::<QueueProductionExitUpdateModuleData>("QueueProductionExitUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::QUEUE_PRODUCTION_EXIT_UPDATE, 1),
    module::<RepairDockUpdateModuleData>("RepairDockUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::REPAIR_DOCK_UPDATE, 1),
    module::<RailedTransportDockUpdateModuleData>("RailedTransportDockUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::RAILED_TRANSPORT_DOCK_UPDATE, 1),
    module::<DefaultProductionExitUpdateModuleData>("DefaultProductionExitUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::DEFAULT_PRODUCTION_EXIT_UPDATE, 1),
    module::<SpawnPointProductionExitUpdateModuleData>(
        "SpawnPointProductionExitUpdate",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::SPAWN_POINT_PRODUCTION_EXIT_UPDATE,
        1,
    ),
    module::<SpyVisionUpdateModuleData>("SpyVisionUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::SPY_VISION_UPDATE, 129),
    module::<SlavedUpdateModuleData>("SlavedUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::SLAVED_UPDATE, 1),
    module::<MobMemberSlavedUpdateModuleData>("MobMemberSlavedUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::MOB_MEMBER_SLAVED_UPDATE, 1),
    module::<OCLUpdateModuleData>("OCLUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::OCL_UPDATE, 1),
    module::<SpecialAbilityUpdateModuleData>("SpecialAbilityUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::SPECIAL_ABILITY_UPDATE, 1),
    module::<MissileLauncherBuildingUpdateModuleData>(
        "MissileLauncherBuildingUpdate",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::MISSILE_LAUNCHER_BUILDING_UPDATE,
        1,
    ),
    module::<SupplyCenterProductionExitUpdateModuleData>(
        "SupplyCenterProductionExitUpdate",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::SUPPLY_CENTER_PRODUCTION_EXIT_UPDATE,
        1,
    ),
    module::<SupplyCenterDockUpdateModuleData>("SupplyCenterDockUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::SUPPLY_CENTER_DOCK_UPDATE, 1),
    module::<SupplyWarehouseDockUpdateModuleData>("SupplyWarehouseDockUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::SUPPLY_WAREHOUSE_DOCK_UPDATE, 1),
    module::<DozerAIUpdateModuleData>("DozerAIUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::DOZER_AI_UPDATE, 1),
    module::<RailedTransportAIUpdateModuleData>("RailedTransportAIUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::RAILED_TRANSPORT_AI_UPDATE, 1),
    module::<ProductionUpdateModuleData>("ProductionUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::PRODUCTION_UPDATE, 3),
    module::<ProneUpdateModuleData>("ProneUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::PRONE_UPDATE, 1),
    module::<StickyBombUpdateModuleData>("StickyBombUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::STICKY_BOMB_UPDATE, 1),
    module::<FireOCLAfterWeaponCooldownUpdateModuleData>(
        "FireOCLAfterWeaponCooldownUpdate",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::FIRE_OCL_AFTER_WEAPON_COOLDOWN_UPDATE,
        1,
    ),
    module::<HijackerUpdateModuleData>("HijackerUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::HIJACKER_UPDATE, 1),
    module::<StructureToppleUpdateModuleData>("StructureToppleUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::STRUCTURE_TOPPLE_UPDATE, 3),
    module::<StructureCollapseUpdateModuleData>("StructureCollapseUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::STRUCTURE_COLLAPSE_UPDATE, 3),
    module::<BoneFXUpdateModuleData>("BoneFXUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::BONE_FX_UPDATE, 1),
    module::<RadarUpdateModuleData>("RadarUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::RADAR_UPDATE, 1),
    module::<AnimationSteeringUpdateModuleData>("AnimationSteeringUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::ANIMATION_STEERING_UPDATE, 1),
    module::<AIUpdateModuleData>("TransportAIUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::TRANSPORT_AI_UPDATE, 1),
    module::<AIUpdateModuleData>("WanderAIUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::WANDER_AI_UPDATE, 1),
    module::<WaveGuideUpdateModuleData>("WaveGuideUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::WAVE_GUIDE_UPDATE, 1),
    module::<WorkerAIUpdateModuleData>("WorkerAIUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::WORKER_AI_UPDATE, 1),
    module::<PowerPlantUpdateModuleData>("PowerPlantUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::POWER_PLANT_UPDATE, 1),
    module::<CheckpointUpdateModuleData>("CheckpointUpdate", ModuleType::MODULETYPE_BEHAVIOR, classes::CHECKPOINT_UPDATE, 1),
    module::<CostModifierUpgradeModuleData>("CostModifierUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::COST_MODIFIER_UPGRADE, 128),
    module::<ActiveShroudUpgradeModuleData>("ActiveShroudUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::ACTIVE_SHROUD_UPGRADE, 128),
    module::<UpgradeModuleData>("ArmorUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::ARMOR_UPGRADE, 128),
    module::<CommandSetUpgradeModuleData>("CommandSetUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::COMMAND_SET_UPGRADE, 128),
    module::<GrantScienceUpgradeModuleData>("GrantScienceUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::GRANT_SCIENCE_UPGRADE, 128),
    module::<UpgradeModuleData>("PassengersFireUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::PASSENGERS_FIRE_UPGRADE, 128),
    module::<StatusBitsUpgradeModuleData>("StatusBitsUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::STATUS_BITS_UPGRADE, 128),
    module::<SubObjectsUpgradeModuleData>("SubObjectsUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::SUB_OBJECTS_UPGRADE, 128),
    module::<UpgradeModuleData>("StealthUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::STEALTH_UPGRADE, 128),
    module::<RadarUpgradeModuleData>("RadarUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::RADAR_UPGRADE, 128),
    module::<UpgradeModuleData>("PowerPlantUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::POWER_PLANT_UPGRADE, 128),
    module::<UpgradeModuleData>("LocomotorSetUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::LOCOMOTOR_SET_UPGRADE, 128),
    module::<ObjectCreationUpgradeModuleData>("ObjectCreationUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::OBJECT_CREATION_UPGRADE, 128),
    module::<ReplaceObjectUpgradeModuleData>("ReplaceObjectUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::REPLACE_OBJECT_UPGRADE, 128),
    module::<ModelConditionUpgradeModuleData>("ModelConditionUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::MODEL_CONDITION_UPGRADE, 128),
    module::<UnpauseSpecialPowerUpgradeModuleData>("UnpauseSpecialPowerUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::UNPAUSE_SPECIAL_POWER_UPGRADE, 128),
    module::<UpgradeModuleData>("WeaponBonusUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::WEAPON_BONUS_UPGRADE, 128),
    module::<UpgradeModuleData>("WeaponSetUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::WEAPON_SET_UPGRADE, 128),
    module::<ExperienceScalarUpgradeModuleData>("ExperienceScalarUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::EXPERIENCE_SCALAR_UPGRADE, 128),
    module::<MaxHealthUpgradeModuleData>("MaxHealthUpgrade", ModuleType::MODULETYPE_BEHAVIOR, classes::MAX_HEALTH_UPGRADE, 128),
    module::<LockWeaponCreateModuleData>("LockWeaponCreate", ModuleType::MODULETYPE_BEHAVIOR, classes::LOCK_WEAPON_CREATE, 8),
    module::<BehaviorModuleData>("PreorderCreate", ModuleType::MODULETYPE_BEHAVIOR, classes::PREORDER_CREATE, 8),
    module::<BehaviorModuleData>("SupplyCenterCreate", ModuleType::MODULETYPE_BEHAVIOR, classes::SUPPLY_CENTER_CREATE, 8),
    module::<BehaviorModuleData>("SupplyWarehouseCreate", ModuleType::MODULETYPE_BEHAVIOR, classes::SUPPLY_WAREHOUSE_CREATE, 8),
    module::<BehaviorModuleData>("SpecialPowerCreate", ModuleType::MODULETYPE_BEHAVIOR, classes::SPECIAL_POWER_CREATE, 8),
    module::<GrantUpgradeCreateModuleData>("GrantUpgradeCreate", ModuleType::MODULETYPE_BEHAVIOR, classes::GRANT_UPGRADE_CREATE, 8),
    module::<VeterancyGainCreateModuleData>("VeterancyGainCreate", ModuleType::MODULETYPE_BEHAVIOR, classes::VETERANCY_GAIN_CREATE, 8),
    module::<DamageModuleData>("BoneFXDamage", ModuleType::MODULETYPE_BEHAVIOR, classes::BONE_FX_DAMAGE, 4),
    module::<TransitionDamageFXModuleData>("TransitionDamageFX", ModuleType::MODULETYPE_BEHAVIOR, classes::TRANSITION_DAMAGE_FX, 4),
    module::<FireWeaponCollideModuleData>("FireWeaponCollide", ModuleType::MODULETYPE_BEHAVIOR, classes::FIRE_WEAPON_COLLIDE, 16),
    module::<CollideModuleData>("SquishCollide", ModuleType::MODULETYPE_BEHAVIOR, classes::SQUISH_COLLIDE, 16),
    module::<CrateCollideModuleData>("HealCrateCollide", ModuleType::MODULETYPE_BEHAVIOR, classes::HEAL_CRATE_COLLIDE, 16),
    module::<MoneyCrateCollideModuleData>("MoneyCrateCollide", ModuleType::MODULETYPE_BEHAVIOR, classes::MONEY_CRATE_COLLIDE, 16),
    module::<CrateCollideModuleData>("ShroudCrateCollide", ModuleType::MODULETYPE_BEHAVIOR, classes::SHROUD_CRATE_COLLIDE, 16),
    module::<UnitCrateCollideModuleData>("UnitCrateCollide", ModuleType::MODULETYPE_BEHAVIOR, classes::UNIT_CRATE_COLLIDE, 16),
    module::<VeterancyCrateCollideModuleData>("VeterancyCrateCollide", ModuleType::MODULETYPE_BEHAVIOR, classes::VETERANCY_CRATE_COLLIDE, 16),
    module::<ConvertToCarBombCrateCollideModuleData>(
        "ConvertToCarBombCrateCollide",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::CONVERT_TO_CAR_BOMB_CRATE_COLLIDE,
        16,
    ),
    module::<ConvertToHijackedVehicleCrateCollideModuleData>(
        "ConvertToHijackedVehicleCrateCollide",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::CONVERT_TO_HIJACKED_VEHICLE_CRATE_COLLIDE,
        16,
    ),
    module::<SabotageCommandCenterCrateCollideModuleData>(
        "SabotageCommandCenterCrateCollide",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::SABOTAGE_COMMAND_CENTER_CRATE_COLLIDE,
        16,
    ),
    module::<SabotageFakeBuildingCrateCollideModuleData>(
        "SabotageFakeBuildingCrateCollide",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::SABOTAGE_FAKE_BUILDING_CRATE_COLLIDE,
        16,
    ),
    module::<SabotageInternetCenterCrateCollideModuleData>(
        "SabotageInternetCenterCrateCollide",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::SABOTAGE_INTERNET_CENTER_CRATE_COLLIDE,
        16,
    ),
    module::<SabotageMilitaryFactoryCrateCollideModuleData>(
        "SabotageMilitaryFactoryCrateCollide",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::SABOTAGE_MILITARY_FACTORY_CRATE_COLLIDE,
        16,
    ),
    module::<SabotagePowerPlantCrateCollideModuleData>(
        "SabotagePowerPlantCrateCollide",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::SABOTAGE_POWER_PLANT_CRATE_COLLIDE,
        16,
    ),
    module::<SabotageSuperweaponCrateCollideModuleData>(
        "SabotageSuperweaponCrateCollide",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::SABOTAGE_SUPERWEAPON_CRATE_COLLIDE,
        16,
    ),
    module::<SabotageSupplyCenterCrateCollideModuleData>(
        "SabotageSupplyCenterCrateCollide",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::SABOTAGE_SUPPLY_CENTER_CRATE_COLLIDE,
        16,
    ),
    module::<SabotageSupplyDropzoneCrateCollideModuleData>(
        "SabotageSupplyDropzoneCrateCollide",
        ModuleType::MODULETYPE_BEHAVIOR,
        classes::SABOTAGE_SUPPLY_DROPZONE_CRATE_COLLIDE,
        16,
    ),
    module::<SalvageCrateCollideModuleData>("SalvageCrateCollide", ModuleType::MODULETYPE_BEHAVIOR, classes::SALVAGE_CRATE_COLLIDE, 16),
    module::<BehaviorModuleData>("InactiveBody", ModuleType::MODULETYPE_BEHAVIOR, classes::INACTIVE_BODY, 32),
    module::<ActiveBodyModuleData>("ActiveBody", ModuleType::MODULETYPE_BEHAVIOR, classes::ACTIVE_BODY, 32),
    module::<ActiveBodyModuleData>("HighlanderBody", ModuleType::MODULETYPE_BEHAVIOR, classes::HIGHLANDER_BODY, 32),
    module::<ActiveBodyModuleData>("ImmortalBody", ModuleType::MODULETYPE_BEHAVIOR, classes::IMMORTAL_BODY, 32),
    module::<StructureBodyModuleData>("StructureBody", ModuleType::MODULETYPE_BEHAVIOR, classes::STRUCTURE_BODY, 32),
    module::<HiveStructureBodyModuleData>("HiveStructureBody", ModuleType::MODULETYPE_BEHAVIOR, classes::HIVE_STRUCTURE_BODY, 32),
    module::<UndeadBodyModuleData>("UndeadBody", ModuleType::MODULETYPE_BEHAVIOR, classes::UNDEAD_BODY, 32),
    module::<CashHackSpecialPowerModuleData>("CashHackSpecialPower", ModuleType::MODULETYPE_BEHAVIOR, classes::CASH_HACK_SPECIAL_POWER, 256),
    module::<DefectorSpecialPowerModuleData>("DefectorSpecialPower", ModuleType::MODULETYPE_BEHAVIOR, classes::DEFECTOR_SPECIAL_POWER, 256),
    module::<OCLSpecialPowerModuleData>("OCLSpecialPower", ModuleType::MODULETYPE_BEHAVIOR, classes::OCL_SPECIAL_POWER, 256),
    module::<FireWeaponPowerModuleData>("FireWeaponPower", ModuleType::MODULETYPE_BEHAVIOR, classes::FIRE_WEAPON_POWER, 256),
    module::<SpecialAbilityModuleData>("SpecialAbility", ModuleType::MODULETYPE_BEHAVIOR, classes::SPECIAL_ABILITY, 256),
    module::<SpyVisionSpecialPowerModuleData>("SpyVisionSpecialPower", ModuleType::MODULETYPE_BEHAVIOR, classes::SPY_VISION_SPECIAL_POWER, 256),
    module::<CashBountyPowerModuleData>("CashBountyPower", ModuleType::MODULETYPE_BEHAVIOR, classes::CASH_BOUNTY_POWER, 256),
    module::<CleanupAreaPowerModuleData>("CleanupAreaPower", ModuleType::MODULETYPE_BEHAVIOR, classes::CLEANUP_AREA_POWER, 256),
    module::<BehaviorModuleData>("AnimatedParticleSysBoneClientUpdate", ModuleType::MODULETYPE_CLIENT_UPDATE, 0, 2048),
    module::<BehaviorModuleData>("SwayClientUpdate", ModuleType::MODULETYPE_CLIENT_UPDATE, 0, 2048),
    module::<BeaconClientUpdateModuleData>("BeaconClientUpdate", ModuleType::MODULETYPE_CLIENT_UPDATE, 0, 2048),
    draw("W3DDefaultDraw"),
    draw("W3DDebrisDraw"),
    model("W3DModelDraw"),
    seen::<W3DLaserDrawModuleData>("W3DLaserDraw"),
    model("W3DOverlordTankDraw"),
    model("W3DOverlordTruckDraw"),
    model("W3DOverlordAircraftDraw"),
    draw("W3DProjectileStreamDraw"),
    model("W3DPoliceCarDraw"),
    draw("W3DRopeDraw"),
    model("W3DScienceModelDraw"),
    model("W3DSupplyDraw"),
    model("W3DDependencyModelDraw"),
    model("W3DTankDraw"),
    model("W3DTruckDraw"),
    draw("W3DTracerDraw"),
    model("W3DTankTruckDraw"),
    draw("W3DTreeDraw"),
    draw("W3DPropDraw"),
];
