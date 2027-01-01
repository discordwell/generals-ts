//! What a rule gives to eye and ear beside what it does: the page knows nothing of it unless somebody says so, and no number of the game would be another without it.

#![allow(clippy::unwrap_used)]

mod field;
use ai::AIUpdateInterfaceMembers;
use damage::ObjectDamage;
use enums::*;
use field::*;
use object::*;

const THINGS: &str = "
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
