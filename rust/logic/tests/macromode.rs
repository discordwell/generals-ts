//! Macro mode (docs/macro.md), where a step is a fifth of a second: who shoots does as much in a minute as with 60 steps, whatever he shoots with, and who drives is there as soon. With things that are made up here.

#![allow(clippy::unwrap_used)]

mod field;

use enums::*;
use field::{FAST, Field, field};
use math::basetype::Coord3D;
use object::*;
use world::Order;

const MACRO: (Order, u32, usize) = (FAST, 5, 1);
const FULL: (Order, u32, usize) = (FAST, 60, 1);

const GAME: &str = "
Locomotor Treads
  Surfaces = GROUND
  Speed = 40
  TurnRate = 180
  Acceleration = 300
  Braking = 300
  Appearance = TWO_LEGS
  StickToGround = Yes
End
Locomotor Rocket
  Surfaces = AIR
  Speed = 200
  MinSpeed = 200
  Acceleration = 2000
  TurnRate = 1000
  MaxThrustAngle = 60
  AllowAirborneMotiveForce = Yes
  Appearance = THRUST
End
Weapon Gun
  PrimaryDamage = 2
  AttackRange = 200
  DelayBetweenShots = 60
End
Weapon Clip
  PrimaryDamage = 5
  AttackRange = 200
  DelayBetweenShots = 100
  ClipSize = 3
  ClipReloadTime = 700
End
Weapon Cannon
  PrimaryDamage = 60
  PrimaryDamageRadius = 5
  AttackRange = 200
  WeaponSpeed = 300
  ProjectileObject = Shell
  DelayBetweenShots = 1500
End
Weapon Launcher
  PrimaryDamage = 30
  PrimaryDamageRadius = 5
  AttackRange = 200
  WeaponSpeed = 200
  ProjectileObject = Missile
  DelayBetweenShots = 1000
End
Object Shell
  KindOf = PROJECTILE
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = DumbProjectileBehavior Tag_2
    MaxLifespan = 10000
    FirstHeight = 5
    SecondHeight = 5
    FirstPercentIndent = 30%
    SecondPercentIndent = 70%
  End
  Behavior = PhysicsBehavior Tag_3
    Mass = 1
  End
  Geometry = SPHERE
  GeometryIsSmall = Yes
  GeometryMajorRadius = 2
End
Object Missile
  KindOf = PROJECTILE SMALL_MISSILE
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = MissileAIUpdate Tag_2
    TryToFollowTarget = No
    FuelLifetime = 5000
    InitialVelocity = 200
    DistanceToTargetForLock = 0
    DistanceToTravelBeforeTurning = 1000
  End
  Behavior = PhysicsBehavior Tag_3
    Mass = 1
  End
  Locomotor = SET_NORMAL Rocket
  Geometry = SPHERE
  GeometryIsSmall = Yes
  GeometryMajorRadius = 2
End
Object Tank
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  WeaponSet
    Conditions = None
    Weapon = PRIMARY NAMED
  End
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = AIUpdateInterface Tag_2
    Turret
      ControlledWeaponSlots = PRIMARY
      TurretTurnRate = 180
    End
  End
  Behavior = PhysicsBehavior Tag_3
    Mass = 50
  End
  Locomotor = SET_NORMAL Treads
  Geometry = BOX
  GeometryMajorRadius = 10
  GeometryMinorRadius = 10
  GeometryHeight = 10
End
Object House
  KindOf = STRUCTURE IMMOBILE
  Body = ActiveBody Tag_1
    MaxHealth = 100000
    InitialHealth = 100000
  End
  Geometry = BOX
  GeometryMajorRadius = 30
  GeometryMinorRadius = 30
  GeometryHeight = 20
End
";

fn order(game: &mut Field, who: Obj, parms: AICommandParms) {
    game.w.now_nobody(|w| ai::groupDo(w, &[who], &parms))
}
fn run(game: &mut Field, seconds: i32) {
    (0..seconds * game.steps).for_each(|_| logic::update(&mut game.w))
}

/// What one tank with this weapon has done to a house in 20 seconds
fn harm(way: (Order, u32, usize), weapon: &str) -> Real {
    let mut game = field(way, &GAME.replace("NAMED", weapon));
    let (tank, house) = (game.put(b"Tank", 1, 500.0, 500.0), game.put(b"House", 2, 650.0, 500.0));
    game.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
    run(&mut game, 1);
    let attack = AICommandParms::new(AICommandType::AICMD_ATTACK_OBJECT, CommandSourceType::CMD_FROM_AI);
    order(&mut game, tank, AICommandParms { m_obj: Some(house), m_intValue: i32::MAX, ..attack });
    run(&mut game, 20);
    100000.0 - game.w.ask(|w| Object::getActiveBody(w, house).map_or(0.0, |body| w[body].m_currentHealth))
}
#[test]
fn a_shooter_does_as_much_in_a_minute() {
    for weapon in ["Gun", "Clip", "Cannon"] {
        let (full, quick) = (harm(FULL, weapon), harm(MACRO, weapon));
        assert!(full > 100.0 && (quick / full - 1.0).abs() < 0.12, "{weapon}: {full} with 60 steps, {quick} in macro mode")
    }
    // A missile that is guided to its victim arrives: one a second, and the last one is still in the air.
    let quick = harm(MACRO, "Launcher");
    assert!((540.0..=600.0).contains(&quick), "{quick}")
}

/// It goes as fast as its locomotor says, from the first step to the last.
#[test]
fn who_drives_is_there_in_time() {
    let mut game = field(MACRO, &GAME.replace("NAMED", "Gun"));
    let tank = game.put(b"Tank", 1, 500.0, 500.0);
    run(&mut game, 1);
    let to = Coord3D { x: 900.0, y: 500.0, z: 0.0 };
    order(&mut game, tank, AICommandParms { m_pos: to, ..AICommandParms::new(AICommandType::AICMD_MOVE_TO_POSITION, CommandSourceType::CMD_FROM_AI) });
    let from = game.w.frame;
    game.until(30, "it arrives", |w| (*w[tank].getPosition() - to).length() < 10.0);
    let seconds = (game.w.frame - from) as Real / game.steps as Real;
    assert!((seconds - 10.0).abs() < 1.0, "{seconds} s for 400 at 40 a second")
}
