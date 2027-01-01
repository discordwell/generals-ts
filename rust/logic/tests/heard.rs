//! What a rule gives to eye and ear beside what it does: the page knows nothing of it unless somebody says so, and no number of the game would be another without it.

#![allow(clippy::unwrap_used)]

mod field;
use ai::AIUpdateInterfaceMembers;
use damage::{ExperienceTrackerMembers, ObjectDamage};
use enums::*;
use field::*;
use object::*;
use powers::{ObjectObjectPowers, Use};

const THINGS: &str = "
SpecialPower Scan
  ReloadTime = 1000
  InitiateAtLocationSound = Ping
End
Object Station
  KindOf = STRUCTURE IMMOBILE
  Body = ActiveBody Tag_1
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Behavior = OCLSpecialPower Tag_2
    SpecialPowerTemplate = Scan
  End
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 10
End
GameData
  UnitDamagedThreshold = 0.5
  UnitReallyDamagedThreshold = 0.1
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
  PrimaryDamage = 1
  PrimaryDamageRadius = 0
  AttackRange = 300
  DamageType = SMALL_ARMS
  DeathType = NORMAL
  WeaponSpeed = 999999
  DelayBetweenShots = 500
  ClipSize = 0
  FireSound = Bang
End
Weapon Minigun
  PrimaryDamage = 1
  PrimaryDamageRadius = 0
  AttackRange = 300
  DamageType = SMALL_ARMS
  DeathType = NORMAL
  WeaponSpeed = 999999
  DelayBetweenShots = 100
  ClipSize = 0
  FireSound = Rattle
  FireSoundLoopTime = 300
End
ObjectCreationList Rubble
  CreateDebris
    ModelNames = Chunk
    Count = 3
    Mass = 5
    Disposition = SEND_IT_FLYING
    DispositionIntensity = 5
    AnimationSet = Turns Turns Lies
  End
End
Object GenericDebris
  KindOf = INERT
  Body = InactiveBody Tag_1
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
  Geometry = CYLINDER
  GeometryMajorRadius = 1
  GeometryHeight = 1
End
Object House
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  SoundOnDamaged = Creaks
  SoundOnReallyDamaged = Groans
  Body = ActiveBody Tag_1
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Behavior = CreateObjectDie Tag_2
    CreationList = Rubble
  End
  Behavior = DestroyDie Tag_3
  End
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 10
End
Object Soldier
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Gun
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
  GeometryMajorRadius = 3
  GeometryHeight = 10
End
Object Guard
  KindOf = INFANTRY SELECTABLE
  IsTrainable = Yes
  ExperienceRequired = 0 10 20 30
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = VeterancyGainCreate Tag_2
    StartingLevel = VETERAN
  End
  Geometry = CYLINDER
  GeometryMajorRadius = 3
  GeometryHeight = 10
End
Object Gunner
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Minigun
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
  GeometryMajorRadius = 3
  GeometryHeight = 10
End
Object Tank
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  UnitSpecificSounds
    TurretMoveLoop = Grinds
  End
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Gun
  End
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 50
  End
  Behavior = AIUpdateInterface Tag_3
    Turret
      TurretTurnRate = 180
      ControlledWeaponSlots = PRIMARY
    End
  End
  Locomotor = SET_NORMAL Legs
  Geometry = CYLINDER
  GeometryMajorRadius = 5
  GeometryHeight = 10
End
";

fn attack(f: &mut Field, who: Obj, victim: Obj) {
    f.w.now(who, |w| {
        let ai = w.mine(w[who].m_ai.unwrap());
        AIUpdateInterface::aiAttackObject(w, ai, victim, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_PLAYER)
    })
}
/// What has been said since the last time, in so many seconds
fn said(f: &mut Field, seconds: i32) -> Vec<Seen> {
    (0..seconds * f.steps).for_each(|_| logic::update(&mut f.w));
    std::mem::take(&mut f.w.the_mut::<Shown>().0).into_iter().map(|(_, it)| it).collect()
}
fn sounds(all: &[Seen], what: &str) -> usize {
    all.iter().filter(|it| matches!(it, Seen::Sound { name, .. } if name[..] == *what.as_bytes())).count()
}
fn hurt(f: &mut Field, who: Obj, m_amount: Real) {
    let mut blow = DamageInfo { in_: DamageInfoInput { m_damageType: DamageType::DAMAGE_UNRESISTABLE, m_amount, ..Default::default() }, ..Default::default() };
    f.w.now(who, |w| Object::attemptDamage(w, who, &mut blow))
}

/// The files say of the sound of a scan that only its own player hears it. At a place no thing says whose it is, and without an owner nobody would.
#[test]
fn a_power_is_heard_where_it_comes_down_and_says_whose_it_is() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let station = f.put(b"Station", 1, 900.0, 1000.0);
        said(&mut f, 2);
        let there = math::basetype::Coord3D { x: 400.0, y: 400.0, z: 0.0 };
        f.w.now(station, |w| {
            let scan = rules(w).TheSpecialPowerStore.iter().find(|(_, it)| it.m_name[..] == *b"Scan").unwrap().0;
            Object::usePower(w, station, scan, Use::Place(there, 0.0), 0, false)
        });
        let all = said(&mut f, 1);
        let pings =
            all.iter().filter_map(|it| if let Seen::Sound { name, pos, owner, .. } = it { (name[..] == *b"Ping").then_some((pos.x, *owner)) } else { None });
        assert_eq!(pings.collect::<Vec<_>>(), [(400.0, 1)], "{game:?}")
    }
}

#[test]
fn a_gun_is_heard_with_each_shot_and_a_fast_one_until_it_stops() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let (house, soldier) = (f.put(b"House", 2, 1000.0, 1000.0), f.put(b"Soldier", 1, 900.0, 1000.0));
        attack(&mut f, soldier, house);
        f.until(5, "he shoots", |w| Object::getActiveBody(w, house).is_some_and(|body| w[body].m_currentHealth < 1000.0));
        let all = said(&mut f, 4);
        let shots = all.iter().filter(|it| matches!(it, Seen::Shot { .. })).count();
        assert!(shots > 4 && sounds(&all, "Bang") == shots, "{shots} shots");

        let gunner = f.put(b"Gunner", 1, 900.0, 1100.0);
        attack(&mut f, gunner, house);
        let rattles = |all: &[Seen], ends: bool| {
            all.iter()
                .filter(|it| {
                    matches!(it, Seen::Once { name, .. } if !ends && name[..] == *b"Rattle")
                        || matches!(it, Seen::Loop { name, isOn: false, .. } if ends && name[..] == *b"Rattle")
                })
                .count()
        };
        let all = said(&mut f, 3);
        assert!(rattles(&all, false) > 10 && rattles(&all, true) == 0);
        f.w.now(gunner, |w| {
            let ai = w.mine(w[gunner].m_ai.unwrap());
            AIUpdateInterface::aiIdle(w, ai, CommandSourceType::CMD_FROM_PLAYER)
        });
        let all = said(&mut f, 2);
        assert_eq!(rattles(&all, true), 1)
    }
}

/// With 60 steps a second the gun waits in each second one, and there it was forgotten that it had been heard: a tank that had shot once ground on for ever, also when it stood.
#[test]
fn a_turret_is_heard_while_it_turns_and_no_longer() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let (house, tank) = (f.put(b"House", 2, 1000.0, 1150.0), f.put(b"Tank", 1, 1000.0, 1000.0));
        said(&mut f, 1);
        attack(&mut f, tank, house);
        let grinds = |all: &[Seen]| -> Vec<bool> {
            all.iter().filter_map(|it| if let Seen::Loop { name, isOn, .. } = it { (name[..] == *b"Grinds").then_some(*isOn) } else { None }).collect()
        };
        let all = said(&mut f, 4);
        assert!(all.iter().any(|it| matches!(it, Seen::Shot { .. })));
        assert_eq!(grinds(&all), [true, false], "{game:?}: it has turned to the house and shoots at it");
        f.w.now(tank, |w| {
            let ai = w.mine(w[tank].m_ai.unwrap());
            AIUpdateInterface::aiIdle(w, ai, CommandSourceType::CMD_FROM_PLAYER)
        });
        let all = said(&mut f, 6);
        assert_eq!(grinds(&all), [true, false], "{game:?}: and back again")
    }
}

#[test]
fn a_house_creaks_when_it_is_hurt_and_leaves_pieces_that_look_like_something() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let house = f.put(b"House", 2, 1000.0, 1000.0);
        let heard = |f: &mut Field, amount: Real| {
            hurt(f, house, amount);
            let all = said(f, 1);
            (sounds(&all, "Creaks"), sounds(&all, "Groans"), all)
        };
        assert_eq!((heard(&mut f, 400.0).0, heard(&mut f, 200.0).0, heard(&mut f, 100.0).0), (0, 1, 0));
        assert_eq!(heard(&mut f, 250.0).1, 1);
        let (.., all) = heard(&mut f, 1000.0);
        let looks: Vec<_> = all.iter().filter_map(|it| if let Seen::Debris { look, .. } = it { Some(look) } else { None }).collect();
        assert_eq!(looks.len(), 3);
        assert!(looks.iter().all(|it| it.model[..] == *b"Chunk" && it.animations[2][..] == *b"Lies"))
    }
}

#[test]
fn whoever_is_born_with_a_rank_is_not_promoted() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let guard = f.put(b"Guard", 1, 1000.0, 1000.0);
        let stars = |all: &[Seen]| all.iter().filter(|it| matches!(it, Seen::Done { what: Done::Veteran, .. })).count();
        assert_eq!((f.w[guard].m_experienceTracker.m_currentLevel, stars(&said(&mut f, 1))), (VeterancyLevel::LEVEL_VETERAN, 0));
        f.w.now(guard, |w| ExperienceTracker::setVeterancyLevel(w, guard, VeterancyLevel::LEVEL_ELITE));
        assert_eq!(stars(&said(&mut f, 1)), 1)
    }
}
