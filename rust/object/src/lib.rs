//! The things of the game: what every area looks into. A struct stands here when others ask for its fields; what the class does stands in the crate of its area, as `#[members] impl` (docs/rust.md).

mod activebody;
mod ai;
mod aipathfind;
mod aistatemachine;
mod aiupdate;
mod bodymodule;
mod calls;
mod collidemodule;
mod createmodule;
mod damage;
mod damagemodule;
mod diemodule;
mod distance;
mod dockupdate;
mod frompage;
mod locomotor;
mod modules;
mod object;
mod objecthelper;
mod opencontain;
mod physics;
mod projectile;
mod radiusdecal;
mod rate;
mod shown;
mod specialpowermodule;
mod specialpowerupdatemodule;
mod statemachine;
mod stealthupdate;
mod turretai;
mod upgrademodule;
mod weapon;
mod weaponset;
pub use activebody::*;
pub use ai::*;
pub use aipathfind::*;
pub use aistatemachine::*;
pub use aiupdate::*;
pub use bodymodule::*;
pub use calls::*;
pub use collidemodule::*;
pub use createmodule::*;
pub use damage::*;
pub use damagemodule::*;
pub use diemodule::*;
pub use distance::*;
pub use dockupdate::*;
pub use frompage::*;
pub use locomotor::*;
pub use modules::*;
pub use object::*;
pub use objecthelper::*;
pub use opencontain::*;
pub use physics::*;
pub use projectile::*;
pub use radiusdecal::*;
pub use rate::*;
pub use shown::*;
pub use specialpowermodule::*;
pub use specialpowerupdatemodule::*;
pub use statemachine::*;
pub use stealthupdate::*;
pub use turretai::*;
pub use upgrademodule::*;
pub use weapon::*;
pub use weaponset::*;

// What every rule needs, so that one line brings it: `use object::*`.
pub use rules::*;
pub use text::{AsciiString, NameKeyType};
pub use world::{self, BehaviorModule, Idx, Mine, Now, SleepTime, UPDATE_SLEEP_FOREVER, UPDATE_SLEEP_NONE, UpdateModule, W, class, notYet};

use enums::ObjectID;
use world::{Is, Rank};

/// The numbers of all classes that have rows. BehaviorModule and UpdateModule are 1 and 2. All modules of the original are here; whoever needs another class takes the next free number behind them. A number is given once and stays, since it stands in the state as bytes.
pub mod classes {
    pub const OBJECT: u16 = 3;
    pub const TEAM: u16 = 4;
    pub const WEAPON: u16 = 5;
    pub const AI_ATTACK_STATE: u16 = 6;
    pub const PATH: u16 = 7;
    pub const LOCOMOTOR_SET: u16 = 8;
    pub const TURRET_AI: u16 = 9;
    pub const AI_STATES: u16 = 10;
    pub const OBJECT_MORE: u16 = 11;
    pub const PHYSICS_BEHAVIOR: u16 = 20;
    pub const ACTIVE_BODY: u16 = 21;
    pub const OPEN_CONTAIN: u16 = 22;
    pub const GARRISON_CONTAIN: u16 = 23;
    pub const AI_UPDATE_INTERFACE: u16 = 24;
    pub const AUTO_HEAL_BEHAVIOR: u16 = 30;
    pub const GRANT_STEALTH_BEHAVIOR: u16 = 31;
    pub const NEUTRON_BLAST_BEHAVIOR: u16 = 32;
    pub const BRIDGE_BEHAVIOR: u16 = 33;
    pub const BRIDGE_SCAFFOLD_BEHAVIOR: u16 = 34;
    pub const BRIDGE_TOWER_BEHAVIOR: u16 = 35;
    pub const COUNTERMEASURES_BEHAVIOR: u16 = 36;
    pub const DUMB_PROJECTILE_BEHAVIOR: u16 = 37;
    pub const DIE_MODULE: u16 = 38;
    pub const INSTANT_DEATH_BEHAVIOR: u16 = 39;
    pub const SLOW_DEATH_BEHAVIOR: u16 = 40;
    pub const HELICOPTER_SLOW_DEATH_BEHAVIOR: u16 = 41;
    pub const NEUTRON_MISSILE_SLOW_DEATH_BEHAVIOR: u16 = 42;
    pub const CAVE_CONTAIN: u16 = 44;
    pub const OVERCHARGE_BEHAVIOR: u16 = 45;
    pub const HEAL_CONTAIN: u16 = 46;
    pub const TRANSPORT_CONTAIN: u16 = 48;
    pub const INTERNET_HACK_CONTAIN: u16 = 49;
    pub const RIDER_CHANGE_CONTAIN: u16 = 50;
    pub const RAILED_TRANSPORT_CONTAIN: u16 = 51;
    pub const MOB_NEXUS_CONTAIN: u16 = 52;
    pub const TUNNEL_CONTAIN: u16 = 53;
    pub const OVERLORD_CONTAIN: u16 = 54;
    pub const HELIX_CONTAIN: u16 = 55;
    pub const PARACHUTE_CONTAIN: u16 = 56;
    pub const PROPAGANDA_TOWER_BEHAVIOR: u16 = 57;
    pub const BUNKER_BUSTER_BEHAVIOR: u16 = 58;
    pub const FIRE_WEAPON_WHEN_DAMAGED_BEHAVIOR: u16 = 59;
    pub const FIRE_WEAPON_WHEN_DEAD_BEHAVIOR: u16 = 60;
    pub const GENERATE_MINEFIELD_BEHAVIOR: u16 = 61;
    pub const PARKING_PLACE_BEHAVIOR: u16 = 62;
    pub const FLIGHT_DECK_BEHAVIOR: u16 = 64;
    pub const POISONED_BEHAVIOR: u16 = 65;
    pub const REBUILD_HOLE_BEHAVIOR: u16 = 66;
    pub const SUPPLY_WAREHOUSE_CRIPPLING_BEHAVIOR: u16 = 67;
    pub const TECH_BUILDING_BEHAVIOR: u16 = 68;
    pub const MINEFIELD_BEHAVIOR: u16 = 69;
    pub const BATTLE_BUS_SLOW_DEATH_BEHAVIOR: u16 = 70;
    pub const JET_SLOW_DEATH_BEHAVIOR: u16 = 71;
    pub const RAILROAD_BEHAVIOR: u16 = 72;
    pub const SPAWN_BEHAVIOR: u16 = 73;
    pub const DESTROY_DIE: u16 = 74;
    pub const FX_LIST_DIE: u16 = 75;
    pub const CRUSH_DIE: u16 = 76;
    pub const DAM_DIE: u16 = 77;
    pub const CREATE_CRATE_DIE: u16 = 78;
    pub const CREATE_OBJECT_DIE: u16 = 79;
    pub const EJECT_PILOT_DIE: u16 = 80;
    pub const SPECIAL_POWER_COMPLETION_DIE: u16 = 81;
    pub const REBUILD_HOLE_EXPOSE_DIE: u16 = 82;
    pub const UPGRADE_DIE: u16 = 83;
    pub const KEEP_OBJECT_DIE: u16 = 84;
    pub const ASSISTED_TARGETING_UPDATE: u16 = 85;
    pub const AUTO_FIND_HEALING_UPDATE: u16 = 86;
    pub const BASE_REGENERATE_UPDATE: u16 = 87;
    pub const STEALTH_DETECTOR_UPDATE: u16 = 88;
    pub const STEALTH_UPDATE: u16 = 89;
    pub const DELETION_UPDATE: u16 = 90;
    pub const SMART_BOMB_TARGET_HOMING_UPDATE: u16 = 91;
    pub const DYNAMIC_SHROUD_CLEARING_RANGE_UPDATE: u16 = 92;
    pub const DEPLOY_STYLE_AI_UPDATE: u16 = 93;
    pub const ASSAULT_TRANSPORT_AI_UPDATE: u16 = 94;
    pub const HORDE_UPDATE: u16 = 95;
    pub const TOPPLE_UPDATE: u16 = 96;
    pub const ENEMY_NEAR_UPDATE: u16 = 97;
    pub const LIFETIME_UPDATE: u16 = 98;
    pub const RADIUS_DECAL_UPDATE: u16 = 99;
    pub const EMP_UPDATE: u16 = 100;
    pub const LEAFLET_DROP_BEHAVIOR: u16 = 101;
    pub const AUTO_DEPOSIT_UPDATE: u16 = 102;
    pub const WEAPON_BONUS_UPDATE: u16 = 103;
    pub const MISSILE_AI_UPDATE: u16 = 104;
    pub const NEUTRON_MISSILE_UPDATE: u16 = 105;
    pub const FIRE_SPREAD_UPDATE: u16 = 106;
    pub const FIRE_WEAPON_UPDATE: u16 = 107;
    pub const FLAMMABLE_UPDATE: u16 = 108;
    pub const FLOAT_UPDATE: u16 = 109;
    pub const TENSILE_FORMATION_UPDATE: u16 = 110;
    pub const HEIGHT_DIE_UPDATE: u16 = 111;
    pub const SUPPLY_TRUCK_AI_UPDATE: u16 = 112;
    pub const CHINOOK_AI_UPDATE: u16 = 113;
    pub const JET_AI_UPDATE: u16 = 114;
    pub const DELIVER_PAYLOAD_AI_UPDATE: u16 = 115;
    pub const HACK_INTERNET_AI_UPDATE: u16 = 116;
    pub const DYNAMIC_GEOMETRY_INFO_UPDATE: u16 = 117;
    pub const FIRESTORM_DYNAMIC_GEOMETRY_INFO_UPDATE: u16 = 118;
    pub const POINT_DEFENSE_LASER_UPDATE: u16 = 119;
    pub const CLEANUP_HAZARD_UPDATE: u16 = 120;
    pub const COMMAND_BUTTON_HUNT_UPDATE: u16 = 121;
    pub const PILOT_FIND_VEHICLE_UPDATE: u16 = 122;
    pub const DEMO_TRAP_UPDATE: u16 = 123;
    pub const SPECIAL_POWER_UPDATE_MODULE: u16 = 124;
    pub const PARTICLE_UPLINK_CANNON_UPDATE: u16 = 125;
    pub const SPECTRE_GUNSHIP_UPDATE: u16 = 126;
    pub const SPECTRE_GUNSHIP_DEPLOYMENT_UPDATE: u16 = 127;
    pub const SPECIAL_POWER_MODULE: u16 = 128;
    pub const BAIKONUR_LAUNCH_POWER: u16 = 129;
    pub const BATTLE_PLAN_UPDATE: u16 = 130;
    pub const PROJECTILE_STREAM_UPDATE: u16 = 131;
    pub const QUEUE_PRODUCTION_EXIT_UPDATE: u16 = 132;
    pub const DOCK_UPDATE: u16 = 133;
    pub const REPAIR_DOCK_UPDATE: u16 = 134;
    pub const RAILED_TRANSPORT_DOCK_UPDATE: u16 = 135;
    pub const DEFAULT_PRODUCTION_EXIT_UPDATE: u16 = 136;
    pub const SPAWN_POINT_PRODUCTION_EXIT_UPDATE: u16 = 137;
    pub const SPY_VISION_UPDATE: u16 = 138;
    pub const SLAVED_UPDATE: u16 = 139;
    pub const MOB_MEMBER_SLAVED_UPDATE: u16 = 140;
    pub const OCL_UPDATE: u16 = 141;
    pub const SPECIAL_ABILITY_UPDATE: u16 = 142;
    pub const MISSILE_LAUNCHER_BUILDING_UPDATE: u16 = 143;
    pub const SUPPLY_CENTER_PRODUCTION_EXIT_UPDATE: u16 = 144;
    pub const SUPPLY_CENTER_DOCK_UPDATE: u16 = 145;
    pub const SUPPLY_WAREHOUSE_DOCK_UPDATE: u16 = 146;
    pub const DOZER_AI_UPDATE: u16 = 147;
    pub const RAILED_TRANSPORT_AI_UPDATE: u16 = 148;
    pub const PRODUCTION_UPDATE: u16 = 149;
    pub const PRONE_UPDATE: u16 = 150;
    pub const STICKY_BOMB_UPDATE: u16 = 151;
    pub const FIRE_OCL_AFTER_WEAPON_COOLDOWN_UPDATE: u16 = 152;
    pub const HIJACKER_UPDATE: u16 = 153;
    pub const STRUCTURE_TOPPLE_UPDATE: u16 = 154;
    pub const STRUCTURE_COLLAPSE_UPDATE: u16 = 155;
    pub const BONE_FX_UPDATE: u16 = 156;
    pub const RADAR_UPDATE: u16 = 157;
    pub const ANIMATION_STEERING_UPDATE: u16 = 158;
    pub const TRANSPORT_AI_UPDATE: u16 = 159;
    pub const WANDER_AI_UPDATE: u16 = 160;
    pub const WAVE_GUIDE_UPDATE: u16 = 161;
    pub const WORKER_AI_UPDATE: u16 = 162;
    pub const POWER_PLANT_UPDATE: u16 = 163;
    pub const CHECKPOINT_UPDATE: u16 = 164;
    pub const UPGRADE_MODULE: u16 = 165;
    pub const COST_MODIFIER_UPGRADE: u16 = 166;
    pub const ACTIVE_SHROUD_UPGRADE: u16 = 167;
    pub const ARMOR_UPGRADE: u16 = 168;
    pub const COMMAND_SET_UPGRADE: u16 = 169;
    pub const GRANT_SCIENCE_UPGRADE: u16 = 170;
    pub const PASSENGERS_FIRE_UPGRADE: u16 = 171;
    pub const STATUS_BITS_UPGRADE: u16 = 172;
    pub const SUB_OBJECTS_UPGRADE: u16 = 173;
    pub const STEALTH_UPGRADE: u16 = 174;
    pub const RADAR_UPGRADE: u16 = 175;
    pub const POWER_PLANT_UPGRADE: u16 = 176;
    pub const LOCOMOTOR_SET_UPGRADE: u16 = 177;
    pub const OBJECT_CREATION_UPGRADE: u16 = 178;
    pub const REPLACE_OBJECT_UPGRADE: u16 = 179;
    pub const MODEL_CONDITION_UPGRADE: u16 = 180;
    pub const UNPAUSE_SPECIAL_POWER_UPGRADE: u16 = 181;
    pub const WEAPON_BONUS_UPGRADE: u16 = 182;
    pub const WEAPON_SET_UPGRADE: u16 = 183;
    pub const EXPERIENCE_SCALAR_UPGRADE: u16 = 184;
    pub const MAX_HEALTH_UPGRADE: u16 = 185;
    pub const CREATE_MODULE: u16 = 186;
    pub const LOCK_WEAPON_CREATE: u16 = 187;
    pub const PREORDER_CREATE: u16 = 188;
    pub const SUPPLY_CENTER_CREATE: u16 = 189;
    pub const SUPPLY_WAREHOUSE_CREATE: u16 = 190;
    pub const SPECIAL_POWER_CREATE: u16 = 191;
    pub const GRANT_UPGRADE_CREATE: u16 = 192;
    pub const VETERANCY_GAIN_CREATE: u16 = 193;
    pub const DAMAGE_MODULE: u16 = 194;
    pub const BONE_FX_DAMAGE: u16 = 195;
    pub const TRANSITION_DAMAGE_FX: u16 = 196;
    pub const COLLIDE_MODULE: u16 = 197;
    pub const FIRE_WEAPON_COLLIDE: u16 = 198;
    pub const SQUISH_COLLIDE: u16 = 199;
    pub const CRATE_COLLIDE: u16 = 200;
    pub const HEAL_CRATE_COLLIDE: u16 = 201;
    pub const MONEY_CRATE_COLLIDE: u16 = 202;
    pub const SHROUD_CRATE_COLLIDE: u16 = 203;
    pub const UNIT_CRATE_COLLIDE: u16 = 204;
    pub const VETERANCY_CRATE_COLLIDE: u16 = 205;
    pub const CONVERT_TO_CAR_BOMB_CRATE_COLLIDE: u16 = 206;
    pub const CONVERT_TO_HIJACKED_VEHICLE_CRATE_COLLIDE: u16 = 207;
    pub const SABOTAGE_COMMAND_CENTER_CRATE_COLLIDE: u16 = 208;
    pub const SABOTAGE_FAKE_BUILDING_CRATE_COLLIDE: u16 = 209;
    pub const SABOTAGE_INTERNET_CENTER_CRATE_COLLIDE: u16 = 210;
    pub const SABOTAGE_MILITARY_FACTORY_CRATE_COLLIDE: u16 = 211;
    pub const SABOTAGE_POWER_PLANT_CRATE_COLLIDE: u16 = 212;
    pub const SABOTAGE_SUPERWEAPON_CRATE_COLLIDE: u16 = 213;
    pub const SABOTAGE_SUPPLY_CENTER_CRATE_COLLIDE: u16 = 214;
    pub const SABOTAGE_SUPPLY_DROPZONE_CRATE_COLLIDE: u16 = 215;
    pub const SALVAGE_CRATE_COLLIDE: u16 = 216;
    pub const BODY_MODULE: u16 = 217;
    pub const INACTIVE_BODY: u16 = 218;
    pub const HIGHLANDER_BODY: u16 = 220;
    pub const IMMORTAL_BODY: u16 = 221;
    pub const STRUCTURE_BODY: u16 = 222;
    pub const HIVE_STRUCTURE_BODY: u16 = 223;
    pub const UNDEAD_BODY: u16 = 224;
    pub const CASH_HACK_SPECIAL_POWER: u16 = 225;
    pub const DEFECTOR_SPECIAL_POWER: u16 = 226;
    pub const OCL_SPECIAL_POWER: u16 = 227;
    pub const FIRE_WEAPON_POWER: u16 = 228;
    pub const SPECIAL_ABILITY: u16 = 229;
    pub const SPY_VISION_SPECIAL_POWER: u16 = 230;
    pub const CASH_BOUNTY_POWER: u16 = 231;
    pub const CLEANUP_AREA_POWER: u16 = 232;
    pub const OBJECT_HELPER: u16 = 233;
    pub const OBJECT_SMC_HELPER: u16 = 234;
    pub const OBJECT_REPULSOR_HELPER: u16 = 235;
    pub const STATUS_DAMAGE_HELPER: u16 = 236;
    pub const SUBDUAL_DAMAGE_HELPER: u16 = 237;
    pub const TEMP_WEAPON_BONUS_HELPER: u16 = 238;
    pub const OBJECT_DEFECTION_HELPER: u16 = 239;
    pub const OBJECT_WEAPON_STATUS_HELPER: u16 = 240;
    pub const FIRING_TRACKER: u16 = 241;
}
/// What there is once.
pub mod ones {
    pub const MODULE_CLASSES: usize = 0;
    pub const PLAYERS: usize = 1;
    pub const WEAPON_STORE: usize = 2;
    pub const TERRAIN_LOGIC: usize = 3;
    pub const PARTITION_MANAGER: usize = 4;
    pub const GAME_LOGIC: usize = 5;
    pub const SHOWN: usize = 6;
    pub const FROM_PAGE: usize = 7;
    pub const SELECTIONS: usize = 8;
    /// What a loaded game has that no crate knows yet: it goes into the next saved one as it was.
    pub const KEPT: usize = 9;
    pub const HOLES: usize = 10;
}
/// In which order the fast order does what a batch has left: docs/fast-order.md.
pub mod rank {
    use super::Rank;
    /// Who gets something that only one can have: a door, a place, a dock
    pub const CLAIM: Rank = Rank::of(10);
    /// Shots: whom they hit is seen when the batch is over, and what it does to him
    pub const DAMAGE: Rank = Rank::of(20);
    /// In and out
    pub const CONTAIN: Rank = Rank::of(30);
    /// Orders and words to an AI, new owners
    pub const ORDER: Rank = Rank::of(40);
    /// Whatever is made
    pub const MAKE: Rank = Rank::ofMakers(50);
    pub const MONEY: Rank = Rank::of(60);
    /// Counts, cells and sight: what is a sum
    pub const COUNT: Rank = Rank::of(70);
    /// What is only seen or heard
    pub const SHOWN: Rank = Rank::of(80);
}

class!(Team = classes::TEAM, shared);

/// Whose turn it is, and the original's names for what the world knows.
pub trait Turn {
    fn me(&self) -> Mine<Object>;
    fn findObjectByID(&self, id: ObjectID) -> Option<Obj>;
    fn getID(&self, object: Obj) -> ObjectID;
    /// Optimized, with the known faults repaired (docs/repairs.md), or as the original. The two go together: who plays Optimized plays in the fast order.
    fn isOptimized(&self) -> bool;
}
impl Turn for W<'_> {
    #[inline(always)]
    fn me(&self) -> Mine<Object> {
        self.whose()
    }
    #[inline(always)]
    fn findObjectByID(&self, id: ObjectID) -> Option<Obj> {
        self.find(id.0 as u32)
    }
    #[inline(always)]
    fn getID(&self, object: Obj) -> ObjectID {
        ObjectID(self.number(object) as i32)
    }
    #[inline(always)]
    fn isOptimized(&self) -> bool {
        !self.isExact()
    }
}

/// UpdateModule::setWakeFrame: my module sleeps for so many frames from now on. Not for its own `update`, whose answer says it.
pub fn setWakeFrame<T: world::Class + Is<UpdateModule>>(w: &mut W, this: Mine<T>, wakeDelay: SleepTime) {
    let when = w.getFrame().wrapping_add(wakeDelay);
    w.awaken(this, when)
}

/// The same in a constructor.
pub fn constructAsleep(w: &mut Now, this: Idx<BehaviorModule>, wakeDelay: SleepTime) {
    let this = w.mine(this).cast::<UpdateModule>();
    setWakeFrame(w, this, wakeDelay)
}

/// All templates: `rules(w).TheWeaponStore[weapon]`. They can be held while the world changes.
#[inline(always)]
pub fn rules<'a>(w: &W<'a>) -> &'a Rules {
    w.rules()
}
/// getModuleData: `data::<PhysicsBehaviorModuleData>(w, this)`, of the module's own class or of one above it.
pub fn data<'a, D: ModuleData>(w: &W<'a>, this: Idx<impl Is<BehaviorModule>>) -> &'a D {
    rules(w).moduleDatas.get(w.moduleData(this.up()))
}
