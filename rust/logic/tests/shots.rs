//! What a shot does beside the harm: to mobs and their places, to storms that several hits make, and how soon the next one may follow. With things that are made up here, in both orders, and in Optimized without the known faults (docs/repairs.md).

#![allow(clippy::unwrap_used)]

mod field;
#[path = "field/toshoot.rs"]
mod toshoot;

use bitflags::KindOfMaskType;
use enums::*;
use field::{Field, GAMES, field, fieldWith};
use ground::{TerrainLogic, Waypoint};
use math::basetype::Coord3D;
use object::*;
use teams::PlayerTeams;
use weapons::{CountermeasuresBehavior, ObjectWeapons, ProjectileStreamUpdate, WeaponMembers};
use world::Order;

const GAME: &str = "
GameData
  HistoricDamageLimit = 3000
End
Locomotor Legs
  Surfaces = GROUND
  Speed = 40
  TurnRate = 360
  Acceleration = 300
  Braking = 300
  Appearance = TWO_LEGS
  StickToGround = Yes
End
Weapon Gun
  PrimaryDamage = 20
  AttackRange = 300
  DelayBetweenShots = 100
  ClipSize = 4
  ClipReloadTime = 2000
End
Weapon TwoBarrels
  PrimaryDamage = 20
  AttackRange = 300
  DelayBetweenShots = 800
  ClipSize = 2
  ClipReloadTime = 100
End
Weapon GunAgainstAircraft
  PrimaryDamage = 20
  AttackRange = 300
  DelayBetweenShots = 100
  ClipSize = 4
  ClipReloadTime = 2000
  AntiAirborneVehicle = Yes
  AntiGround = No
End
Weapon Spray
  PrimaryDamage = 1
  AttackRange = 300
  DelayBetweenShots = 200
  WeaponBonus = ENTHUSIASTIC RATE_OF_FIRE 160%
End
Weapon Knife
  PrimaryDamage = 20
  AttackRange = 300
  DelayBetweenShots = 100
  PreAttackDelay = 1000
  PreAttackType = PER_ATTACK
End
Weapon Storm
  PrimaryDamage = 100
  PrimaryDamageRadius = 10
  AttackRange = 1000
End
Weapon Napalm
  PrimaryDamage = 1
  PrimaryDamageRadius = 10
  AttackRange = 1000
  HistoricBonusTime = 3000
  HistoricBonusRadius = 20
  HistoricBonusCount = 2
  HistoricBonusWeapon = Storm
End
Weapon Rifle
  PrimaryDamage = 20
  AttackRange = 300
  DamageType = SNIPER
End
Upgrade Flares
End
Object Soldier
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Gun
    Weapon = SECONDARY GunAgainstAircraft
    Weapon = TERTIARY Knife
  End
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Behavior = SlavedUpdate Tag_4
  End
  Locomotor = SET_NORMAL Legs
  Geometry = CYLINDER
  GeometryIsSmall = Yes
  GeometryMajorRadius = 3
  GeometryHeight = 5
End
Object Gunner
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  WeaponSet
    Conditions = None
    Weapon = PRIMARY TwoBarrels
  End
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Locomotor = SET_NORMAL Legs
  Geometry = CYLINDER
  GeometryIsSmall = Yes
  GeometryMajorRadius = 3
  GeometryHeight = 5
End
Object Mob
  KindOf = INFANTRY MOB_NEXUS CAN_ATTACK SELECTABLE
  Body = InactiveBody Tag_1
  End
  Behavior = SpawnBehavior Tag_2
    SpawnNumber = 2
    SpawnReplaceDelay = 60000
    SpawnTemplateName = Soldier
    SpawnedRequireSpawner = Yes
    AggregateHealth = Yes
  End
  Behavior = DefaultProductionExitUpdate Tag_3
    UnitCreatePoint = X:0 Y:0 Z:0
    NaturalRallyPoint = X:30 Y:0 Z:0
  End
End
Object Nest
  KindOf = STRUCTURE IMMOBILE SPAWNS_ARE_THE_WEAPONS
  Body = HiveStructureBody Tag_1
    MaxHealth = 500
    InitialHealth = 500
    PropagateDamageTypesToSlavesWhenExisting = NONE +MICROWAVE +SNIPER
  End
  Behavior = SpawnBehavior Tag_2
    SpawnNumber = 1
    SpawnReplaceDelay = 60000
    SpawnTemplateName = Soldier
    SpawnedRequireSpawner = Yes
  End
  Behavior = DefaultProductionExitUpdate Tag_3
    UnitCreatePoint = X:0 Y:0 Z:0
    NaturalRallyPoint = X:30 Y:0 Z:0
  End
End
Object Spot
  KindOf = IMMOBILE INERT NO_COLLIDE
End
ObjectCreationList Spots
  CreateObject
    ObjectNames = Spot
    Count = 1
  End
End
Object Sprayer
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Spray
  End
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Behavior = FireOCLAfterWeaponCooldownUpdate Tag_4
    WeaponSlot = PRIMARY
    OCL = Spots
    MinShotsToCreateOCL = 4
  End
  Locomotor = SET_NORMAL Legs
End
Object Truck
  KindOf = VEHICLE SELECTABLE
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Locomotor = SET_NORMAL Legs
End
Object Rider
  KindOf = INFANTRY
  TransportSlotCount = 1
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Locomotor = SET_NORMAL Legs
End
Object Bus
  KindOf = VEHICLE
  Body = UndeadBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
    SecondLifeMaxHealth = 50
  End
  Behavior = DestroyDie Tag_2
  End
End
Object Jet
  KindOf = VEHICLE AIRCRAFT
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = AIUpdateInterface Tag_2
  End
  Behavior = CountermeasuresBehavior Tag_3
    TriggeredBy = Flares
    FlareTemplateName = Rider
    VolleySize = 2
    NumberOfVolleys = 2
    EvasionRate = 100%
    ReactionLaunchLatency = 100
    MissileDecoyDelay = 200
  End
  Locomotor = SET_NORMAL Legs
End
Object Hacker
  KindOf = INFANTRY
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = HackInternetAIUpdate Tag_2
    UnpackTime = 100
    PackTime = 5000
    CashUpdateDelay = 100
    RegularCashAmount = 5
  End
  Locomotor = SET_NORMAL Legs
End
Object Train
  KindOf = HUGE_VEHICLE
  Body = ActiveBody Tag_1
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Behavior = RailroadBehavior Tag_2
    IsLocomotive = Yes
    SpeedMax = 100
  End
  Geometry = BOX
  GeometryMajorRadius = 20
  GeometryMinorRadius = 8
  GeometryHeight = 10
End
Object Ninja
  KindOf = INFANTRY
  SoundStealthOn = Hush
  Behavior = StealthUpdate Tag_1
    StealthDelay = 500
    InnateStealth = Yes
  End
End
Object Dog
  KindOf = INFANTRY
  Behavior = StealthDetectorUpdate Tag_1
    DetectionRate = 200
    DetectionRange = 100
  End
End
Object Center
  KindOf = STRUCTURE IMMOBILE FS_SUPPLY_CENTER
  Body = StructureBody Tag_1
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = DestroyDie Tag_2
  End
  Geometry = BOX
  GeometryMajorRadius = 10
  GeometryMinorRadius = 10
  GeometryHeight = 10
End
Object Missile
  KindOf = PROJECTILE SMALL_MISSILE
  Behavior = DumbProjectileBehavior Tag_1
  End
End
Weapon Beam
  PrimaryDamage = 1
  AttackRange = 200
  DelayBetweenShots = 250
End
Object Lighthouse
  KindOf = STRUCTURE IMMOBILE
  Behavior = PointDefenseLaserUpdate Tag_1
    WeaponTemplate = Beam
    PrimaryTargetTypes = BALLISTIC_MISSILE
    ScanRate = 100
    ScanRange = 200
  End
End
Object Balloon
  KindOf = BALLISTIC_MISSILE
  Body = ActiveBody Tag_1
    MaxHealth = 1000
    InitialHealth = 1000
  End
End
Object Recruit
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  IsTrainable = Yes
  ExperienceValue = 10 10 10 10
  ExperienceRequired = 0 10 1000 2000
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Storm
  End
  WeaponSet
    Conditions = VETERAN
    Weapon = SECONDARY Gun
  End
  Body = ActiveBody Tag_1
    MaxHealth = 50
    InitialHealth = 50
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Locomotor = SET_NORMAL Legs
End
Weapon Steam
  PrimaryDamage = 1
  PrimaryDamageRadius = 30
  AttackRange = 1000
  ClipSize = 1
  ClipReloadTime = 2000
End
Object Boiler
  KindOf = STRUCTURE IMMOBILE
  Body = ActiveBody Tag_1
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = FireWeaponWhenDamagedBehavior Tag_2
    StartsActive = Yes
    ContinuousWeaponPristine = Steam
  End
End
Object Drop
  KindOf = PROJECTILE
  Behavior = DumbProjectileBehavior Tag_1
  End
End
Object Jet_of_water
  KindOf = IMMOBILE
  Behavior = ProjectileStreamUpdate Tag_1
  End
End
Weapon Hose
  PrimaryDamage = 1
  AttackRange = 300
  WeaponSpeed = 60
  ScatterRadius = 20
  DelayBetweenShots = 100
  ProjectileObject = Drop
  ProjectileStreamName = Jet_of_water
End
Object Fireman
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Hose
  End
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Locomotor = SET_NORMAL Legs
End
Weapon Core
  PrimaryDamage = 200
  PrimaryDamageRadius = 10
  AttackRange = 15
  DamageType = HAZARD_CLEANUP
  RadiusDamageAffects = ALLIES ENEMIES NEUTRALS
  ClipSize = 1
  ClipReloadTime = 100000
End
Object Puddle
  KindOf = IMMOBILE CLEANUP_HAZARD INERT NO_COLLIDE
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 1
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = FireWeaponUpdate Tag_2
    Weapon = Core
  End
  Behavior = DestroyDie Tag_3
  End
End
ObjectCreationList Puddles
  CreateObject
    ObjectNames = Puddle
    Count = 2
  End
End
Object Canister
  KindOf = IMMOBILE INERT NO_COLLIDE
  Geometry = CYLINDER
  GeometryMajorRadius = 1
  GeometryHeight = 1
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = LifetimeUpdate Tag_2
    MinLifetime = 1000
    MaxLifetime = 1000
  End
  Behavior = CreateObjectDie Tag_3
    CreationList = Puddles
  End
  Behavior = DestroyDie Tag_4
  End
End
Weapon Pebble
  PrimaryDamage = 40
  PrimaryDamageRadius = 1
  AttackRange = 100
  AcceptableAimDelta = 180
  WeaponSpeed = 130
  DelayBetweenShots = 500
  ProjectileObject = Pebble
  RadiusDamageAffects = ENEMIES NEUTRALS ALLIES
  ProjectileCollidesWith = STRUCTURES
End
Object Pebble
  KindOf = PROJECTILE
  Geometry = SPHERE
  GeometryIsSmall = Yes
  GeometryMajorRadius = 1
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = DestroyDie Tag_2
  End
  Behavior = DumbProjectileBehavior Tag_3
    DetonateCallsKill = Yes
    FirstHeight = 10
    SecondHeight = 10
    FirstPercentIndent = 50%
    SecondPercentIndent = 90%
  End
  Behavior = PhysicsBehavior Tag_4
    Mass = 0.1
  End
End
Object Boy
  KindOf = INFANTRY SELECTABLE
  VisionRange = 150
  Geometry = CYLINDER
  GeometryMajorRadius = 7
  GeometryHeight = 13
  GeometryIsSmall = Yes
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Pebble
  End
  Body = ActiveBody Tag_1
    MaxHealth = 10000
    InitialHealth = 10000
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Locomotor = SET_NORMAL Legs
End
";

fn hit(game: &mut Field, it: Obj, m_damageType: DamageType, m_deathType: DeathType, m_amount: Real, source: Option<Obj>) {
    let m_sourceID = source.map_or(ObjectID::INVALID_ID, |source| game.w.ask(|w| w.getID(source)));
    let in_ = DamageInfoInput { m_damageType, m_deathType, m_amount, m_sourceID, ..Default::default() };
    game.w.now(it, |w| Object_attemptDamage(w, it, &mut DamageInfo { in_, ..Default::default() }))
}
fn health(game: &mut Field, it: Obj) -> Real {
    game.w.ask(|w| Object::getActiveBody(w, it).map_or(0.0, |body| w[body].m_currentHealth))
}
fn run(game: &mut Field, seconds: Real) {
    (0..(seconds * game.steps as Real) as i32).for_each(|_| logic::update(&mut game.w))
}
/// All who were made by somebody and live
fn soldiers(game: &Field) -> Vec<Obj> {
    let w = &game.w;
    w.all::<Object>().filter(|it| w[*it].m_producerID != ObjectID::INVALID_ID && !w[*it].isEffectivelyDead()).collect()
}
fn weaponNamed(game: &Field, name: &[u8]) -> WeaponTemplateRef {
    let rules = game.w.rules::<Rules>();
    rules.TheWeaponStore.find(rules.TheNameKeyGenerator.findKey(name).unwrap())
}

/// The master of a mob is nobody whom one can hit: he goes with the last of his men, or an empty mob stands there for ever.
#[test]
fn a_mob_goes_with_its_last_man() {
    for way in GAMES {
        let mut game = field(way, GAME);
        let mob = game.put(b"Mob", 1, 100.0, 100.0);
        let number = game.w.number(mob);
        run(&mut game, 1.0);
        let men = soldiers(&game);
        assert_eq!(men.len(), 2, "{way:?}");
        game.w.now(men[0], |w| Object_kill(w, men[0]));
        run(&mut game, 0.2);
        assert!(game.w.find::<Object>(number).is_some(), "{way:?}");
        game.w.now(men[1], |w| Object_kill(w, men[1]));
        game.until(1, "the mob is gone", |w| w.find::<Object>(number).is_none())
    }
}

/// Flares are for those who have them: a missile that came before the upgrade was counted, and afterwards none of them ever flew.
#[test]
fn flares_come_with_their_upgrade() {
    for way in GAMES {
        let mut game = field(way, GAME);
        let (jet, missile) = (game.put(b"Jet", 1, 100.0, 100.0), game.put(b"Missile", 0, 300.0, 100.0));
        let this = game.w.ask(|w| Object::findModule::<CountermeasuresBehavior>(w, jet)).unwrap();
        game.w.now(missile, |w| CountermeasuresBehavior::reportMissile(w, jet, missile));
        assert_eq!((game.w[this].m_incomingMissiles, game.w[this].m_reactionFrame), (0, 0), "{way:?}");
        game.w[this].m_upgradeMux.m_upgradeExecuted = true;
        game.w.now(missile, |w| CountermeasuresBehavior::reportMissile(w, jet, missile));
        assert!(game.w[this].m_incomingMissiles == 1 && game.w[this].m_reactionFrame > 0, "{way:?}")
    }
}

/// Two hits beside each other make a storm. In the original it takes away all others that were on their way to become one.
#[test]
fn a_storm_uses_up_only_the_hits_that_made_it() {
    for way in GAMES {
        let mut game = field(way, GAME);
        let (gunner, here, there) = (game.put(b"Truck", 0, 300.0, 500.0), game.put(b"Truck", 1, 100.0, 100.0), game.put(b"Truck", 1, 500.0, 100.0));
        run(&mut game, 4.0);
        let napalm = weaponNamed(&game, b"Napalm");
        let [hereID, thereID] = game.w.ask(|w| [here, there].map(|it| w.getID(it)));
        let places = [here, there].map(|it| *game.w[it].getPosition());
        for pos in [places[0], places[1], places[0], places[1]] {
            game.w.now(gunner, |w| TheWeaponStore_createAndFireTempWeapon(w, napalm, Some(gunner), &pos));
            run(&mut game, 0.2)
        }
        let left = game.w.ask(|w| [hereID, thereID].map(|id| w.findObjectByID(id).is_some_and(|it| !w[it].isEffectivelyDead())));
        assert_eq!(left, [false, way.0 == Order::Exact], "{way:?}")
    }
}

/// Heat and bullets against a nest: they get at who is inside. With nobody left nothing is to be gained by a bullet, and walls are not cooked in Optimized.
#[test]
fn a_nest_has_walls() {
    for way in GAMES {
        let mut game = field(way, GAME);
        let (nest, sniper) = (game.put(b"Nest", 1, 100.0, 100.0), game.put(b"Truck", 0, 200.0, 100.0));
        run(&mut game, 1.0);
        let (man, isRepaired) = (soldiers(&game)[0], way.0 != Order::Exact);
        hit(&mut game, nest, DamageType::DAMAGE_MICROWAVE, DeathType::DEATH_NORMAL, 10.0, Some(sniper));
        assert_eq!((health(&mut game, man), health(&mut game, nest)), (if isRepaired { 100.0 } else { 90.0 }, 500.0), "{way:?}");
        let rifle = weaponNamed(&game, b"Rifle");
        let worth = |game: &mut Field| {
            game.w.now(sniper, |w| {
                let rifle = weapons::newLoadedWeapon(w, rifle, sniper).unwrap();
                Weapon::estimateWeaponDamage(w, rifle, sniper, nest)
            })
        };
        assert!(worth(&mut game) > 0.0, "{way:?}");
        game.w.now(man, |w| Object_kill(w, man));
        run(&mut game, 0.2);
        assert_eq!(worth(&mut game) > 0.0, !isRepaired, "{way:?}")
    }
}

/// Whoever blows himself up with a bus is dead. In the original that is the beginning of its second life.
#[test]
fn a_suicide_is_no_second_life() {
    for way in GAMES {
        let mut game = field(way, GAME);
        let bus = game.put(b"Bus", 1, 100.0, 100.0);
        hit(&mut game, bus, DamageType::DAMAGE_EXPLOSION, DeathType::DEATH_SUICIDED, 200.0, Some(bus));
        assert_eq!(health(&mut game, bus), if way.0 == Order::Exact { 50.0 } else { 0.0 }, "{way:?}")
    }
}

/// One arm with two weapons, a clip that is half empty, and a knife that has to be drawn.
#[test]
fn a_weapon_takes_its_time() {
    use WeaponSlotType as Slot;
    for way in GAMES {
        let mut game = field(way, GAME);
        let (soldier, target) = (game.put(b"Soldier", 0, 100.0, 100.0), game.put(b"Nest", 1, 200.0, 100.0));
        let isRepaired = way.0 != Order::Exact;
        run(&mut game, 0.5);
        let weapon = |game: &Field, slot: Slot| game.w[soldier].m_weaponSet.getWeaponInWeaponSlot(slot).unwrap();
        let shoot = |game: &mut Field, slot: Slot| {
            let weapon = weapon(game, slot);
            game.w.now(soldier, |w| {
                let (mut w, target) = (w.be(soldier), Target::Object(target));
                let weapon = w.mine(weapon);
                Object::fireOneWeapon(&mut w, weapon, target)
            })
        };
        let status = |game: &mut Field, slot: Slot| {
            let weapon = weapon(game, slot);
            game.w.ask(|w| Weapon::getStatus(w, weapon))
        };
        shoot(&mut game, Slot::PRIMARY_WEAPON);
        assert_eq!(status(&mut game, Slot::PRIMARY_WEAPON), WeaponStatus::BETWEEN_FIRING_SHOTS, "{way:?}");
        assert_eq!(status(&mut game, Slot::SECONDARY_WEAPON) == WeaponStatus::READY_TO_FIRE, !isRepaired, "{way:?}");
        // Half a clip stays half a clip, unless he rests as long as a new one takes.
        run(&mut game, 1.0);
        assert_eq!(game.w[weapon(&game, Slot::PRIMARY_WEAPON)].m_ammoInClip, 3, "{way:?}");
        run(&mut game, 1.5);
        assert_eq!(game.w[weapon(&game, Slot::PRIMARY_WEAPON)].m_ammoInClip, if isRepaired { 4 } else { 3 }, "{way:?}");
        // He has shot at this one already: with the gun, and not with the knife.
        shoot(&mut game, Slot::PRIMARY_WEAPON);
        let knife = weapon(&game, Slot::TERTIARY_WEAPON);
        game.w.now(soldier, |w| {
            let mut w = w.be(soldier);
            let knife = w.mine(knife);
            Weapon::preFireWeapon(&mut w, knife, Some(target))
        });
        assert_eq!(status(&mut game, Slot::TERTIARY_WEAPON) == WeaponStatus::PRE_ATTACK, isRepaired, "{way:?}")
    }
}

/// A gun that waits longer between two shots than it takes to load shoots as often as in the original: it does not rest while it waits.
#[test]
fn who_waits_for_his_next_shot_does_not_rest() {
    for (way, repairs) in GAMES.into_iter().flat_map(|way| [(way, 10), (way, 11)]) {
        let mut game = fieldWith(2000.0, way, GAME, if way.0 == Order::Exact { 0 } else { repairs });
        game.w.the_mut::<PlayerList>().setPlayerRelationship(0, 1, Relationship::ENEMIES);
        let (gunner, target) = (game.put(b"Gunner", 0, 100.0, 100.0), game.put(b"Nest", 1, 200.0, 100.0));
        run(&mut game, 0.5);
        game.w.now(gunner, |w| AIGroup_groupAttackObject(w, &[gunner], target, i32::MAX, CommandSourceType::CMD_FROM_PLAYER));
        let (mut shots, mut before) = (0, 0);
        for _ in 0..9 * way.1 {
            logic::update(&mut game.w);
            let last = game.w[game.w[gunner].getCurrentWeapon().unwrap()].m_lastFireFrame;
            shots += (last != before) as u32;
            before = last
        }
        assert_eq!((18..=21).contains(&shots), way.0 == Order::Exact || repairs == 11, "{way:?}, number {repairs}: {shots}")
    }
}

/// Two plans of two strategy centers hold beside each other. In the original the second one takes the first one's bonus away.
#[test]
fn a_second_plan_leaves_the_first_one() {
    use WeaponBonusConditionType as Bonus;
    for way in GAMES {
        let mut game = field(way, GAME);
        let (truck, player) = (game.put(b"Truck", 1, 100.0, 100.0), game.w.the::<PlayerList>().getNthPlayer(1));
        let bonuses = BattlePlanBonuses {
            m_armorScalar: 1.0,
            m_sightRangeScalar: 1.0,
            m_validKindOf: KindOfMaskType::of([KindOfType::KINDOF_VEHICLE]),
            ..Default::default()
        };
        game.w.now(truck, |w| {
            powers::changeBattlePlan(w, player, BattlePlanStatus::PLANSTATUS_BOMBARDMENT, 1, &mut BattlePlanBonuses { m_bombardment: 1, ..bonuses.clone() });
            powers::changeBattlePlan(w, player, BattlePlanStatus::PLANSTATUS_HOLDTHELINE, 1, &mut BattlePlanBonuses { m_holdTheLine: 1, ..bonuses.clone() })
        });
        let has = |bonus: Bonus| game.w[truck].testWeaponBonusCondition(bonus);
        let both = (has(Bonus::WEAPONBONUSCONDITION_BATTLEPLAN_BOMBARDMENT), has(Bonus::WEAPONBONUSCONDITION_BATTLEPLAN_HOLDTHELINE));
        assert_eq!(both, (way.0 != Order::Exact, true), "{way:?}")
    }
}

/// Somebody new stands at 0,0,0 until he has his place. With a plan for more sight, or while an enemy spies on his player, that corner of the map was seen for five seconds with each of them.
#[test]
fn who_is_made_does_not_look_before_he_has_a_place() {
    for way in GAMES {
        let mut game = field(way, &GAME.replace("Object Truck\n", "Object Truck\n  VisionRange = 200\n  ShroudClearingRange = 200\n"));
        let (first, all) = (game.put(b"Truck", 1, 900.0, 900.0), KindOfMaskType::of([KindOfType::KINDOF_VEHICLE]));
        let [mine, theirs] = [1, 2].map(|at| game.w.the::<PlayerList>().getNthPlayer(at));
        let mut more = BattlePlanBonuses { m_searchAndDestroy: 1, m_armorScalar: 1.0, m_sightRangeScalar: 1.5, m_validKindOf: all, ..Default::default() };
        game.w.now(first, |w| powers::changeBattlePlan(w, mine, BattlePlanStatus::PLANSTATUS_SEARCHANDDESTROY, 1, &mut more));
        game.w[theirs].m_spies.push(Spy { m_whichUnits: all, m_byWhom: 1 });
        let sees = |game: &mut Field, x: Real| {
            game.w.ask(|w| PartitionManager_getShroudStatusForPlayer(w, 1, &Coord3D { x, y: x, z: 0.0 })) == CellShroudStatus::CELLSHROUD_CLEAR
        };
        for (player, x) in [(1, 1500.0), (2, 400.0)] {
            let truck = game.put(b"Truck", player, x, x);
            run(&mut game, 0.2);
            assert!(!sees(&mut game, 20.0), "{player} {way:?}");
            assert!(sees(&mut game, x), "{player} {way:?}");
            assert_eq!(game.w[truck].m_shroudClearingRange, if player == 1 { 300.0 } else { 200.0 })
        }
    }
}

/// A hacker at work who is told to hack goes on. In the original he packs up first, and unpacks again.
#[test]
fn a_hacker_goes_on() {
    for way in GAMES {
        let mut game = field(way, GAME);
        let hacker = game.put(b"Hacker", 1, 100.0, 100.0);
        let hack = |game: &mut Field| {
            game.w.now(hacker, |w| {
                let mut w = w.be(hacker);
                let ai = w[hacker].m_ai.map(|ai| w.mine(ai)).unwrap();
                AIInterface::aiDoCommand(&mut w, ai, &AICommandParms::new(AICommandType::AICMD_HACK_INTERNET, CommandSourceType::CMD_FROM_PLAYER))
            })
        };
        let state = |game: &Field| game.w[game.w[hacker].m_ai.unwrap()].getCurrentStateID();
        hack(&mut game);
        run(&mut game, 1.0);
        let works = state(&game);
        hack(&mut game);
        assert_eq!(state(&game) == works, way.0 != Order::Exact, "{way:?}")
    }
}

/// A train breaks what an enemy has built on its rails. The original knows only some of the buildings of a side.
#[test]
fn a_train_wants_its_rails() {
    for way in GAMES {
        let mut game = field(way, GAME);
        let point = |m_id: i32, x: Real, m_links: Vec<u32>| Waypoint { m_id, m_location: Coord3D { x, y: 500.0, z: 0.0 }, m_links, ..Default::default() };
        game.w.the_mut::<TerrainLogic>().m_waypoints.0 = vec![point(1, 300.0, vec![1]), point(2, 1500.0, vec![])];
        let center = game.put(b"Center", 1, 600.0, 500.0);
        let train = game.put(b"Train", 0, 300.0, 500.0);
        let id = game.w.ask(|w| w.getID(center));
        game.until(60, "it goes by", |w| w[train].getPosition().x > 700.0);
        assert_eq!(game.w.ask(|w| w.findObjectByID(id).is_some()), way.0 == Order::Exact, "{way:?}")
    }
}

/// That he is not seen any more is heard by his own player alone.
#[test]
fn nobody_hears_that_he_is_hidden_again() {
    for way in GAMES {
        let mut game = field(way, GAME);
        let (ninja, dog) = (game.put(b"Ninja", 1, 100.0, 100.0), game.put(b"Dog", 0, 120.0, 100.0));
        let isFound = |w: &W| w[ninja].testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED);
        game.until(3, "he is found", isFound);
        game.w.now(dog, |w| TheGameLogic_destroyObject(w, dog));
        game.w.the_mut::<Shown>().0.clear();
        game.until(3, "he is lost", |w| !isFound(w));
        let heard: Vec<Audience> = game.w.the::<Shown>().0.iter().filter(|(_, seen)| matches!(seen, Seen::Sound { .. })).map(|(who, _)| *who).collect();
        assert_eq!(heard, [Audience::Player(1)], "{way:?}")
    }
}

/// He shoots somebody, is promoted for it, and has other weapons then. The one that has fired is asked once more, for how far he looks around for the next one.
#[test]
fn a_shot_may_be_the_last_one_of_its_weapon() {
    for way in GAMES {
        let mut game = field(way, GAME);
        let (one, other) = (game.put(b"Recruit", 0, 100.0, 100.0), game.put(b"Recruit", 1, 200.0, 100.0));
        for (i, j) in [(0, 1), (1, 0)] {
            game.w.the_mut::<PlayerList>().setPlayerRelationship(i, j, Relationship::ENEMIES)
        }
        game.w.now(one, |w| AIGroup_groupAttackObject(w, &[one], other, i32::MAX, CommandSourceType::CMD_FROM_PLAYER));
        game.until(5, "he has shot, and has the other weapon", |w| {
            let weapons = w[one].m_weaponSet.m_weapons;
            weapons[0].is_none() && weapons[1].is_some()
        })
    }
}

/// Its clock goes down to 0 and it shoots in the frame after that: each ninth frame, and with 60 steps a second as often.
#[test]
fn a_laser_of_a_point_defense_shoots_as_often_with_60_steps() {
    for way in GAMES {
        let mut game = field(way, GAME);
        game.put(b"Lighthouse", 1, 300.0, 300.0);
        let balloon = game.put(b"Balloon", 2, 350.0, 300.0);
        run(&mut game, 30.0);
        let shots = 1000.0 - health(&mut game, balloon);
        assert!((99.0..=101.0).contains(&shots), "{way:?}: {shots} shots in 30 s")
    }
}

/// Of two missiles as far away the laser takes the first one of the list. In the original's order that is the one that the search has found last, so who decides while it searches takes the other one.
#[test]
fn of_two_missiles_as_far_away_a_laser_takes_the_first_of_the_list() {
    for way in GAMES {
        let mut game = field(way, GAME);
        for (i, j) in [(1, 2), (2, 1)] {
            game.w.the_mut::<PlayerList>().setPlayerRelationship(i, j, Relationship::ENEMIES)
        }
        let lighthouse = game.put(b"Lighthouse", 1, 300.0, 300.0);
        let all = [(); 2].map(|()| game.put(b"Balloon", 2, 400.0, 300.0));
        for balloon in all {
            game.w.now(balloon, |w| setPosition(&mut w.be(balloon), &Coord3D { x: 400.0, y: 300.0, z: 50.0 }))
        }
        run(&mut game, 1.0);
        let list = game.w.ask(|w| {
            iterateObjectsInRange(w, Around::Pos(*w[lighthouse].getPosition()), 200.0, DistanceCalculationType::FROM_CENTER_2D, |it| all.contains(&it))
        });
        let isHit = [0, 1].map(|i| health(&mut game, list[i].0) < 1000.0);
        assert_eq!((list[0].1, isHit), (list[1].1, [true, false]), "{way:?}")
    }
}

/// Whoever is hit by an enemy is helped by those around him: his own, his player's allies, and a team that a script has made one of them.
#[test]
fn a_team_that_a_script_calls_an_ally_helps() {
    for (way, isSaid) in GAMES.into_iter().flat_map(|way| [(way, false), (way, true)]) {
        let mut game = field(way, GAME);
        let [hit_, helper, enemy] = [(1, 300.0), (0, 320.0), (2, 400.0)].map(|(player, x)| game.put(b"Recruit", player, x, 300.0));
        let (me, team) = (game.w.the::<PlayerList>().getNthPlayer(1), game.w[helper].m_team.unwrap());
        (game.w[me].m_logicalRetaliationModeEnabled, game.w[me].m_playerType) = (true, PlayerType::PLAYER_HUMAN);
        for (i, j) in [(0, 2), (1, 2), (2, 1)] {
            game.w.the_mut::<PlayerList>().setPlayerRelationship(i, j, Relationship::ENEMIES)
        }
        if isSaid {
            game.w.now_nobody(|w| Player::setTeamRelationship(w, me, team, Relationship::ALLIES))
        }
        run(&mut game, 0.1);
        hit(&mut game, hit_, DamageType::DAMAGE_EXPLOSION, DeathType::DEATH_NORMAL, 1.0, Some(enemy));
        let ai = game.w[helper].m_ai.unwrap();
        assert_eq!(game.w[ai].getCurrentStateID() == AIStateType::AI_GUARD_RETALIATE.0 as u32, isSaid, "{way:?}")
    }
}

/// What fires where it stands has to load first: it is made with empty weapons, as a soldier is with full ones.
#[test]
fn a_boiler_has_to_get_hot_first() {
    for way in GAMES {
        let mut game = field(way, GAME);
        game.put(b"Boiler", 1, 300.0, 300.0);
        let balloon = game.put(b"Balloon", 1, 310.0, 300.0);
        for (seconds, blows) in [(1.9, 0.0), (0.3, 1.0), (1.7, 1.0), (0.3, 2.0)] {
            run(&mut game, seconds);
            assert_eq!(1000.0 - health(&mut game, balloon), blows, "{way:?}")
        }
    }
}

/// A stream breaks where its aim changes, and not with each drop that goes astray.
#[test]
fn a_stream_that_scatters_hangs_together() {
    for way in GAMES {
        let mut game = field(way, GAME);
        let man = game.put(b"Fireman", 1, 300.0, 300.0);
        let aims = |game: &mut Field, y: Real| {
            let at = Some(Coord3D { x: 400.0, y, z: 0.0 });
            game.w.now(man, |w| AIGroup_groupAttackPosition(w, &[man], at, i32::MAX, CommandSourceType::CMD_FROM_PLAYER));
            run(game, 1.0);
            let stream = game.w.all::<ProjectileStreamUpdate>().next().unwrap();
            let it = &game.w[stream];
            let drops = &it.m_projectileIDs[..it.m_nextFreeIndex as usize];
            [true, false].map(|isHole| drops.iter().filter(|id| (**id == ObjectID::INVALID_ID) == isHole).count())
        };
        let [holes, drops] = aims(&mut game, 300.0);
        assert!(holes == 1 && drops > 4, "{way:?}: {holes} holes, {drops} drops");
        assert_eq!(aims(&mut game, 320.0)[0], 2, "{way:?}")
    }
}

/// A search marks whom it has met, for all searches together. A computer's questions whether one may build at hundreds of places were asked on all threads at once, and so each machine of a room found another place.
#[test]
fn in_the_originals_order_questions_are_asked_one_after_the_other() {
    let mut f = field((Order::Exact, 30, 4), GAME);
    f.w.backwards = true;
    for i in 0..60 {
        f.put(b"Recruit", 1, 800.0 + 5.0 * i as Real, 1000.0);
    }
    (0..3).for_each(|_| logic::update(&mut f.w));
    let asked = std::sync::Mutex::new(Vec::new());
    let near = |w: &W, i: usize| {
        asked.lock().unwrap().push(i);
        let place = Coord3D { x: 700.0 + 5.0 * i as Real, y: 1000.0, z: 0.0 };
        iterateObjectsInRange(w, Around::Pos(place), 100.0, DistanceCalculationType::FROM_CENTER_2D, |_| true).len()
    };
    let (each, all) = f.w.now_nobody(|w| ((0..100).map(|i| near(w, i)).collect::<Vec<_>>(), w.ask_each(100, |w, i| near(w, i))));
    assert_eq!(all, each);
    assert!(each.iter().any(|count| *count > 20), "{each:?}");
    assert!(asked.into_inner().unwrap().into_iter().eq((0..100).chain(0..100)))
}

/// A field clears away the older one at its place and leaves the one that came with it, out of the same bomb. In the fast order both were gone in their first frame: a carpet of nuclear bombs left nothing.
#[test]
fn a_field_clears_away_older_ones_and_not_its_twin() {
    for way in GAMES {
        let mut game = field(way, GAME);
        let old = game.put(b"Puddle", 1, 300.0, 300.0);
        let old = game.w.number(old);
        game.put(b"Canister", 1, 300.0, 300.0);
        run(&mut game, 0.5);
        assert!(game.w.find::<Object>(old).is_some(), "{way:?}");
        run(&mut game, 1.5);
        assert_eq!((game.w.find::<Object>(old).is_some(), soldiers(&game).len()), (false, 2), "{way:?}")
    }
}

/// Six throw stones at one enemy each for ten seconds, and how much harm that does. At several distances, since it goes by where the steps of the flight fall
fn harmOfStones(way: (Order, u32, usize)) -> Real {
    let mut game = field(way, GAME);
    let players = game.w.the_mut::<PlayerList>();
    players.setPlayerRelationship(0, 1, Relationship::ENEMIES);
    players.setPlayerRelationship(1, 0, Relationship::ENEMIES);
    let pairs = [60.0, 63.0, 66.0, 69.0, 72.0, 75.0].map(|far| {
        let y = 100.0 + 10.0 * (far - 60.0) * 2.0;
        (game.put(b"Boy", 1, 100.0, y), game.put(b"Boy", 0, 100.0 + far, y))
    });
    run(&mut game, 0.2);
    for (boy, other) in pairs {
        game.w.now(boy, |w| AIGroup_groupAttackObject(w, &[boy], other, i32::MAX, CommandSourceType::CMD_FROM_PLAYER))
    }
    run(&mut game, 10.0);
    pairs.map(|(_, other)| 10000.0 - health(&mut game, other)).iter().sum::<Real>()
}

/// What is thrown bursts when it touches somebody, and its small blast has to reach his middle. With 60 steps it was found at his edge, and nearly all stones of a mob did nothing to soldiers.
#[test]
fn stones_hurt_whom_they_touch() {
    let harm = GAMES.map(harmOfStones);
    // Some distances are such that it just misses, with 30 steps others than with 60.
    assert!(harm[0] > 2000.0 && harm.iter().all(|it| *it > 0.5 * harm[0]), "{harm:?}")
}

/// A match of computers alone, to try plans, has fewer steps than the original's 30: a stone that touched somebody ended the program there.
#[test]
fn a_stone_may_touch_somebody_with_few_steps() {
    for steps in [15, 10, 6, 5] {
        harmOfStones((GAMES[1].0, steps, 1));
    }
}

/// What stays behind when somebody has sprayed comes when he stops. With 60 steps it came all the time while he sprayed, since he may shoot in one step and does so in the next.
#[test]
fn a_puddle_comes_when_the_spraying_is_over() {
    for way in GAMES {
        let mut game = field(way, GAME);
        let truck = game.put(b"Sprayer", 1, 300.0, 300.0);
        run(&mut game, 0.2);
        // So that he may shoot after an odd number of steps
        game.w.now(truck, |w| Object_setWeaponBonusCondition(w, truck, WeaponBonusConditionType::WEAPONBONUSCONDITION_ENTHUSIASTIC, true));
        let there = game.w.all::<Object>().count();
        let more = |game: &Field| game.w.all::<Object>().count() - there;
        let at = Some(Coord3D { x: 400.0, y: 300.0, z: 0.0 });
        game.w.now(truck, |w| AIGroup_groupAttackPosition(w, &[truck], at, i32::MAX, CommandSourceType::CMD_FROM_PLAYER));
        run(&mut game, 3.0);
        let sprayed = more(&game);
        game.w.now(truck, |w| AIGroup_groupIdle(w, &[truck], CommandSourceType::CMD_FROM_PLAYER));
        run(&mut game, 0.5);
        assert!(sprayed == 0 && more(&game) > 0, "{way:?}: {sprayed} while he sprays, {} then", more(&game))
    }
}

/// The first game does not count the last one: tests/firstgame.rs.
#[test]
fn a_way_to_shoot_from_counts_all_of_its_cells() {
    assert_eq!(toshoot::cellsOfAWayToShoot(), 61)
}
