//! Known faults of the original that the rules Optimized repair (docs/repairs.md), each shown by things that are made up here: what it did, and what happens now.

#![allow(clippy::unwrap_used)]

mod field;

use ai::{AIUpdateInterfaceMembers, TurretAIMembers};
use enums::*;
use field::*;
use math::basetype::Coord3D;
use object::*;
use weapons::{ObjectWeapons, WeaponMembers};
use world::Order;

const THINGS: &str = "
Locomotor Feet
  Surfaces = GROUND
  Speed = 40
  Acceleration = 100
  Braking = 100
  TurnRate = 500
  Appearance = TWO_LEGS
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
  StickToGround = Yes
End
Locomotor Snail
  Surfaces = GROUND
  Speed = 3
  Acceleration = 100
  Braking = 100
  TurnRate = 500
  Appearance = TREADS
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
  StickToGround = Yes
End
Locomotor Rotor
  Surfaces = AIR
  Speed = 150
  Acceleration = 120
  Braking = 120
  Apply2DFrictionWhenAirborne = Yes
  TurnRate = 180
  Lift = 120
  SpeedLimitZ = 90
  PreferredHeight = 80
  PreferredHeightDamping = 0.6
  Appearance = HOVER
  ZAxisBehavior = SURFACE_RELATIVE_HEIGHT
  AllowAirborneMotiveForce = Yes
  AirborneTargetingHeight = 30
End
Locomotor Flame
  Surfaces = AIR
  Speed = 200
  MinSpeed = 200
  Acceleration = 1000
  Braking = 0
  TurnRate = 5
  MaxThrustAngle = 2
  Appearance = THRUST
  AllowAirborneMotiveForce = Yes
End
Weapon AgainstPlanes
  PrimaryDamage = 10
  AttackRange = 400
  AcceptableAimDelta = 10
  DelayBetweenShots = 200
  AntiGround = No
  AntiAirborneVehicle = Yes
End
Weapon Rifle
  PrimaryDamage = 10
  AttackRange = 60
  AcceptableAimDelta = 10
  DelayBetweenShots = 200
End
Weapon Once
  PrimaryDamage = 50
  PrimaryDamageRadius = 15
  AttackRange = 20
  AcceptableAimDelta = 180
  PreAttackDelay = 1000
  PreAttackType = PER_SHOT
  ClipSize = 1
  AutoReloadsClip = No
End
Weapon Broom
  PrimaryDamage = 100
  AttackRange = 20
  AcceptableAimDelta = 180
  DelayBetweenShots = 200
  ContinueAttackRange = 100
  DamageType = DISARM
  AntiMine = Yes
End
Weapon Salvo
  PrimaryDamage = 10
  PrimaryDamageRadius = 12
  AttackRange = 200
  AcceptableAimDelta = 180
  DelayBetweenShots = 200
  ClipSize = 8
  ClipReloadTime = 30000
  ScatterTargetScalar = 40
  ScatterTarget = X:1 Y:0
  ScatterTarget = X:-1 Y:0
  ScatterTarget = X:0 Y:1
  ScatterTarget = X:0 Y:-1
  ScatterTarget = X:0.7 Y:0.7
  ScatterTarget = X:0.7 Y:-0.7
  ScatterTarget = X:-0.7 Y:0.7
  ScatterTarget = X:-0.7 Y:-0.7
  WeaponSpeed = 200
  ProjectileObject = Fire
End
Weapon Burner
  PrimaryDamage = 10
  PrimaryDamageRadius = 12
  AttackRange = 300
  AcceptableAimDelta = 180
  WeaponSpeed = 200
  ProjectileObject = Fire
End
Object Fire
  KindOf = PROJECTILE
  Geometry = SPHERE
  GeometryMajorRadius = 2
  GeometryIsSmall = Yes
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 1
  End
  Behavior = MissileAIUpdate ModuleTag_03
    TryToFollowTarget = No
    FuelLifetime = 5000
    InitialVelocity = 200
    DistanceToTargetForLock = 0
    DistanceToTravelBeforeTurning = 1000
  End
  Behavior = DestroyDie ModuleTag_04
  End
  Locomotor = SET_NORMAL Flame
End
Object Man
  KindOf = INFANTRY SELECTABLE ATTACK_NEEDS_LINE_OF_SIGHT
  VisionRange = 100
  TransportSlotCount = 1
  Geometry = CYLINDER
  GeometryMajorRadius = 3
  GeometryHeight = 8
  GeometryIsSmall = Yes
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Behavior = DestroyDie ModuleTag_04
  End
  Locomotor = SET_NORMAL Feet
End
";

const PLAYER: CommandSourceType = CommandSourceType::CMD_FROM_PLAYER;
/// A thing that stands or drives on the ground, with what is its own written as the files have it
fn thing(name: &str, kinds: &str, locomotor: &str, own: &str) -> String {
    format!(
        "Object {name}\n KindOf = {kinds}\n VisionRange = 300\n TransportSlotCount = 1\n Geometry = CYLINDER\n GeometryMajorRadius = 8\n GeometryHeight = 10\n Body = ActiveBody ModuleTag_01\n MaxHealth = 100\n InitialHealth = 100\n End\n \
         Behavior = PhysicsBehavior ModuleTag_02\n Mass = 50\n End\n Behavior = DestroyDie ModuleTag_03\n End\n{own}\n{locomotor}\nEnd\n"
    )
}
const AI: &str = " Behavior = AIUpdateInterface ModuleTag_10\n End\n";
const FEET: &str = " Locomotor = SET_NORMAL Feet";
const ROTOR: &str = " Locomotor = SET_NORMAL Rotor";
fn at(x: Real, y: Real) -> Coord3D {
    Coord3D { x, y, z: 0.0 }
}
fn weapons(list: &[(&str, &str)]) -> String {
    format!(" WeaponSet\n Conditions = None\n{} End\n", list.iter().map(|(slot, weapon)| format!(" Weapon = {slot} {weapon}\n")).collect::<String>())
}
fn health(w: &W, it: Obj) -> Real {
    w[Object::getActiveBody(w, it).unwrap()].m_currentHealth
}
impl Field {
    fn run(&mut self, seconds: i32) {
        (0..seconds * self.steps).for_each(|_| logic::update(&mut self.w))
    }
    fn enemies(&mut self) {
        let list = self.w.the_mut::<PlayerList>();
        list.setPlayerRelationship(1, 2, Relationship::ENEMIES);
        list.setPlayerRelationship(2, 1, Relationship::ENEMIES)
    }
    /// What `it` tells itself, for a player
    fn order(&mut self, it: Obj, does: impl Fn(&mut W, Mine<AIUpdateInterface>)) {
        self.w.now(it, |w| {
            let mut w = w.be(it);
            let ai = w[it].m_ai.unwrap();
            let ai = w.mine(ai);
            does(&mut w, ai)
        })
    }
    fn health(&mut self, it: Obj) -> Real {
        self.w.ask(|w| health(w, it))
    }
}

/// The turret of a unit that has its weapon against aircraft in hand does not shoot with it at somebody on the ground, whom it has found by itself.
#[test]
fn a_turret_against_aircraft_leaves_those_on_the_ground_alone() {
    let gun = " Behavior = AIUpdateInterface ModuleTag_10\n Turret\n TurretTurnRate = 360\n ControlledWeaponSlots = PRIMARY SECONDARY\n End\n End\n";
    let things =
        [THINGS, &thing("Flak", "VEHICLE SELECTABLE CAN_ATTACK", FEET, &(weapons(&[("PRIMARY", "AgainstPlanes"), ("SECONDARY", "Rifle")]) + gun))].concat();
    for game in GAMES {
        let mut f = field(game, &things);
        f.enemies();
        let (flak, man) = (f.put(b"Flak", 1, 300.0, 300.0), f.put(b"Man", 2, 300.0, 350.0));
        f.run(1);
        let turret = f.w[f.w[flak].m_ai.unwrap()].m_turretAI[0].unwrap();
        f.order(flak, |w, _| {
            let it = w.mine(turret);
            TurretAI::setTurretTarget(w, it, Some(Target::Object(man)), false);
            w[it].m_targetWasSetByIdleMood = true
        });
        (0..f.steps / 2).for_each(|_| logic::update(&mut f.w));
        assert_eq!(f.health(man) < 100.0, game.0 == Order::Exact, "{game:?}")
    }
}

/// A car bomb has one shot. Whoever drives away from it in the last moment does not take it with him.
#[test]
fn who_has_one_shot_keeps_it_for_somebody_who_is_there() {
    let things = [THINGS, &thing("Car", "VEHICLE SELECTABLE CAN_ATTACK", FEET, &(weapons(&[("PRIMARY", "Once")]) + AI))].concat();
    for game in GAMES {
        // It needs a second to go off, and the victim is gone after so many steps.
        let isWasted = |after: i32| {
            let mut f = field(game, &things);
            f.enemies();
            let (car, man) = (f.put(b"Car", 1, 300.0, 300.0), f.put(b"Man", 2, 315.0, 300.0));
            f.run(1);
            f.w.now(car, |w| AIGroup_groupAttackObject(w, &[car], man, i32::MAX, PLAYER));
            f.until(5, "it sets off", |w| w[car].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_FIRING_WEAPON));
            (0..after).for_each(|_| logic::update(&mut f.w));
            f.w.now(man, |w| setPosition(&mut w.be(man), &at(600.0, 300.0)));
            f.run(1);
            let weapon = f.w[car].getCurrentWeapon().unwrap();
            f.health(man) == 100.0 && f.w.ask(|w| Weapon::getStatus(w, weapon) == WeaponStatus::OUT_OF_AMMO)
        };
        let steps = game.1 as i32;
        assert_eq!((steps - 5..steps + 5).any(isWasted), game.0 == Order::Exact, "{game:?}")
    }
}

/// Who is told to clear a mine goes there and clears it, also when he cannot see it.
#[test]
fn a_hidden_mine_is_cleared_by_order() {
    let things = [
        THINGS,
        &thing("Cleaner", "VEHICLE SELECTABLE CAN_ATTACK", FEET, &(weapons(&[("PRIMARY", "Broom")]) + AI)),
        &thing("Trap", "DEMOTRAP IMMOBILE", "", "").replace("PhysicsBehavior ModuleTag_02\n Mass = 50", "DestroyDie ModuleTag_02"),
    ]
    .concat();
    for game in GAMES {
        let mut f = field(game, &things);
        f.enemies();
        let (cleaner, trap) = (f.put(b"Cleaner", 1, 300.0, 300.0), f.put(b"Trap", 2, 500.0, 300.0));
        f.run(1);
        f.w.now(trap, |w| w[trap].setStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED, true));
        f.order(cleaner, |w, ai| AIUpdateInterface::aiAttackObject(w, ai, trap, i32::MAX, PLAYER));
        f.run(15);
        assert_eq!(f.w.isThere(trap), game.0 == Order::Exact, "{game:?}: {:?}", f.w[cleaner].getPosition())
    }
}

/// A helicopter that is told to shoot at a place within its range does it from where it is, however often it is told so.
#[test]
fn a_plane_shoots_from_where_it_is() {
    let things = [THINGS, &thing("Ship", "VEHICLE AIRCRAFT SELECTABLE CAN_ATTACK", ROTOR, &(weapons(&[("PRIMARY", "Burner")]) + AI))].concat();
    for game in GAMES.into_iter().filter(|(order, ..)| *order != Order::Exact) {
        let mut f = field(game, &things);
        let ship = f.put(b"Ship", 1, 300.0, 300.0);
        f.run(5);
        for _ in 0..5 {
            f.w.now(ship, |w| AIGroup_groupAttackPosition(w, &[ship], Some(at(500.0, 300.0)), i32::MAX, PLAYER));
            f.run(1)
        }
        let way = *f.w[ship].getPosition() - at(300.0, 300.0);
        assert!(way.x.abs() < 10.0 && way.y.abs() < 10.0, "{game:?}: {way:?}")
    }
}

/// What a salvo strews beyond the range of its weapon is fired too, when the place itself is within it.
#[test]
fn a_salvo_is_fired_as_a_whole() {
    let things = [THINGS, &thing("Ship", "VEHICLE AIRCRAFT SELECTABLE CAN_ATTACK", ROTOR, &(weapons(&[("PRIMARY", "Salvo")]) + AI))].concat();
    for (game, repairs) in GAMES.into_iter().flat_map(|game| [(game, 10), (game, 11)]) {
        let mut f = fieldWith(2000.0, game, &things, if game.0 == Order::Exact { 0 } else { repairs });
        let ship = f.put(b"Ship", 1, 300.0, 300.0);
        f.run(5);
        f.w.now(ship, |w| AIGroup_groupAttackPosition(w, &[ship], Some(at(900.0, 300.0)), 8, PLAYER));
        f.w.the_mut::<Shown>().0.clear();
        let (me, mut shots) = (f.w.ask(|w| w.getID(ship)), 0);
        for _ in 0..25 * f.steps {
            logic::update(&mut f.w);
            shots += std::mem::take(&mut f.w.the_mut::<Shown>().0).iter().filter(|(_, seen)| matches!(seen, Seen::Shot { who, .. } if *who == me)).count()
        }
        assert_eq!(shots == 8, game.0 != Order::Exact && repairs == 11, "{game:?}, number {repairs}: {shots} of 8")
    }
}

/// A flame that hardly steers reaches whoever is far below, and does not fly over him.
#[test]
fn a_flame_reaches_who_is_below() {
    let things = [THINGS, &thing("Burning", "VEHICLE SELECTABLE CAN_ATTACK IMMOBILE", "", &(weapons(&[("PRIMARY", "Burner")]) + AI))].concat();
    for game in GAMES {
        let mut f = field(game, &things);
        f.enemies();
        let (tank, man) = (f.put(b"Burning", 1, 300.0, 300.0), f.put(b"Man", 2, 400.0, 300.0));
        let weapon = f.w[tank].getCurrentWeapon().unwrap();
        f.w.now(tank, |w| {
            let mut w = w.be(tank);
            setPosition(&mut w, &Coord3D { x: 300.0, y: 300.0, z: 60.0 });
            let weapon = w.mine(weapon);
            Object::fireOneWeapon(&mut w, weapon, Target::Object(man))
        });
        f.run(3);
        assert_eq!(f.health(man) < 100.0, game.0 != Order::Exact, "{game:?}")
    }
}

/// Who was healed goes where the building sends those whom it makes.
#[test]
fn who_was_healed_goes_to_the_rally_point() {
    let things = [
        THINGS,
        &thing(
            "House",
            "STRUCTURE IMMOBILE SELECTABLE HEAL_PAD",
            "",
            " Behavior = HealContain ModuleTag_10\n ContainMax = 5\n TimeForFullHeal = 1000\n AllowInsideKindOf = INFANTRY\n NumberOfExitPaths = 1\n End\n \
             Behavior = DefaultProductionExitUpdate ModuleTag_11\n UnitCreatePoint = X:0 Y:0 Z:0\n NaturalRallyPoint = X:30 Y:0 Z:0\n End",
        )
        .replace("PhysicsBehavior ModuleTag_02\n Mass = 50", "DestroyDie ModuleTag_02"),
    ]
    .concat();
    for game in GAMES {
        let mut f = field(game, &things);
        let (house, man) = (f.put(b"House", 1, 300.0, 300.0), f.put(b"Man", 1, 350.0, 300.0));
        f.run(1);
        f.w.now(house, |w| {
            let exit = Object::getObjectExitInterface(w, house).unwrap();
            ExitInterface::setRallyPoint(w, exit, &at(600.0, 300.0));
            let body = Object::getActiveBody(w, man).unwrap();
            w[body].m_currentHealth = 50.0;
            AIGroup_groupGetHealed(w, &[man], house, PLAYER)
        });
        f.until(15, "healed", |w| health(w, man) == 100.0 && w[man].m_containedBy.is_none());
        f.run(10);
        let away = (f.w[man].getPosition().x - 600.0).abs();
        assert_eq!(away < 30.0, game.0 != Order::Exact, "{game:?}: {away}")
    }
}

/// Who has laid a charge on a car without a driver and touches it on his way off does not drive away in it.
#[test]
fn nobody_gets_into_a_car_because_he_touches_it() {
    let things = [THINGS, &thing("Car", "VEHICLE SELECTABLE", FEET, AI)].concat();
    for game in GAMES {
        let mut f = field(game, &things);
        let (car, man) = (f.put(b"Car", 0, 300.0, 300.0), f.put(b"Man", 1, 250.0, 300.0));
        f.run(1);
        f.w.now(car, |w| Object_setDisabledUntil(w, car, DisabledType::DISABLED_UNMANNED, u32::MAX));
        let id = f.w.ask(|w| w.getID(car));
        f.order(man, |w, ai| {
            AIUpdateInterface::aiMoveToPosition(w, ai, &at(350.0, 300.0), PLAYER);
            w[ai].m_ignoreObstacleID = id
        });
        f.run(5);
        assert_eq!(f.w.isThere(man), game.0 != Order::Exact, "{game:?}");
        assert_eq!(f.w[car].isDisabledByType(DisabledType::DISABLED_UNMANNED), game.0 != Order::Exact, "{game:?}")
    }
}

/// Nobody leaves a car that is in something that is shut, and out of a bunker that stands on a tank everybody may get.
#[test]
fn men_get_out_of_a_bunker_on_a_tank() {
    let bunker = " Behavior = TransportContain ModuleTag_10\n Slots = 3\n AllowInsideKindOf = INFANTRY\n ExitDelay = 100\n NumberOfExitPaths = 1\n End\n Behavior = AIUpdateInterface ModuleTag_11\n End\n";
    let tank = " Behavior = OverlordContain ModuleTag_10\n Slots = 1\n AllowInsideKindOf = PORTABLE_STRUCTURE\n ExitDelay = 100\n NumberOfExitPaths = 1\n End\n Behavior = AIUpdateInterface ModuleTag_11\n End\n";
    let things = [THINGS, &thing("Bunker", "STRUCTURE PORTABLE_STRUCTURE", "", bunker), &thing("Tank", "VEHICLE SELECTABLE TRANSPORT", FEET, tank)].concat();
    for game in GAMES {
        let mut f = field(game, &things);
        let (tank, bunker) = (f.put(b"Tank", 1, 300.0, 300.0), f.put(b"Bunker", 1, 300.0, 300.0));
        let men = [0.0, 20.0].map(|y| f.put(b"Man", 1, 340.0, 290.0 + y));
        f.w.now(tank, |w| ContainModuleInterface::addToContain(w, w[tank].m_contain.unwrap(), bunker));
        f.run(1);
        f.w.now(tank, |w| AIGroup_groupEnter(w, &men, tank, PLAYER));
        f.until(10, "in the bunker", |w| men.iter().all(|man| w[*man].m_containedBy == Some(bunker)));
        f.w.now(tank, |w| AIGroup_groupEvacuate(w, &[tank], PLAYER));
        f.until(10, "out again", |w| men.iter().all(|man| w[*man].m_containedBy.is_none()))
    }
}

/// A helicopter on guard comes down for whoever wants to get in, and then guards the same place again.
#[test]
fn a_helicopter_on_guard_takes_somebody_in() {
    let ship = " Behavior = TransportContain ModuleTag_10\n Slots = 4\n AllowInsideKindOf = INFANTRY\n ExitDelay = 100\n End\n Behavior = ChinookAIUpdate ModuleTag_11\n End\n Locomotor = SET_TAXIING Rotor\n";
    let things = [
        "AIData\n GuardInnerModifierHuman = 1.0\n GuardOuterModifierHuman = 2.0\n GuardEnemyScanRate = 500\n GuardEnemyReturnScanRate = 1000\nEnd\n",
        THINGS,
        &thing("Ship", "VEHICLE AIRCRAFT TRANSPORT SELECTABLE", ROTOR, ship),
    ]
    .concat();
    for game in GAMES {
        let mut f = field(game, &things);
        let (ship, man) = (f.put(b"Ship", 1, 300.0, 300.0), f.put(b"Man", 1, 380.0, 300.0));
        f.run(8);
        f.w.now(ship, |w| AIGroup_groupGuardPosition(w, &[ship], &at(300.0, 300.0), GuardMode::GUARDMODE_NORMAL, PLAYER));
        f.run(5);
        let isOnGuard = |f: &Field| f.w[f.w[ship].m_ai.unwrap()].isInState(AIStateType::AI_GUARD);
        assert!(isOnGuard(&f), "{game:?}");
        f.w.now(ship, |w| AIGroup_groupEnter(w, &[man], ship, PLAYER));
        f.run(25);
        assert_eq!(f.w[man].m_containedBy == Some(ship), game.0 != Order::Exact, "{game:?}");
        assert!(isOnGuard(&f) && f.w[ship].getPosition().z > 60.0, "{game:?}: {:?}", f.w[ship].getPosition())
    }
}
