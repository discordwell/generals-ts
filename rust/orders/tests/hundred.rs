//! Two hundred superweapons of three kinds, made up here, fired in one frame by orders of their players: each has to strike the hut that it was sent to, in both orders, with 30 and 60 steps, on one thread and on several.

#![allow(clippy::unwrap_used)]

#[path = "../../logic/tests/field/mod.rs"]
#[allow(dead_code)]
mod field;

use enums::*;
use field::*;
use math::basetype::Coord3D;
use object::*;
use orders::*;

const COUNT: usize = 201;
const KINDS: [(&[u8], &[u8]); 3] = [(b"Mirror", b"Ray"), (b"Silo", b"Fireball"), (b"Stand", b"Salvo")];

const THINGS: &str = "
SpecialPower Ray
  Enum = SPECIAL_PARTICLE_UPLINK_CANNON
  ReloadTime = 600000
End
SpecialPower Fireball
  Enum = SPECIAL_NEUTRON_MISSILE
  ReloadTime = 600000
End
SpecialPower Salvo
  Enum = SPECIAL_SCUD_STORM
  ReloadTime = 600000
End
Weapon Starts
  PrimaryDamage = 0
  AttackRange = 100000
  ProjectileObject = Ball
End
Weapon Throws
  PrimaryDamage = 40
  PrimaryDamageRadius = 15
  AttackRange = 100000
  WeaponSpeed = 400
  AcceptableAimDelta = 180
  DelayBetweenShots = 300
  ClipSize = 4
  ClipReloadTime = 600000
  ProjectileObject = Stone
End
ObjectCreationList OCL_Fireball
  FireWeapon
    Weapon = Starts
  End
End
ObjectCreationList OCL_Salvo
  Attack
    NumberOfShots = 4
    WeaponSlot = PRIMARY
  End
End
Object Light
  Draw = W3DLaserDraw ModuleTag_01
    OuterBeamWidth = 20
  End
End
Object Ball
  KindOf = PROJECTILE
  Geometry = SPHERE
  GeometryMajorRadius = 15
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_04
    Mass = 1
  End
  Behavior = NeutronMissileUpdate ModuleTag_02
    DistanceToTravelBeforeTurning = 100
    MaxTurnRate = 1440
    ForwardDamping = 0.1
    RelativeSpeed = 1.5
    TargetFromDirectlyAbove = 200
    SpecialSpeedTime = 1000
    SpecialSpeedHeight = 300
  End
  Behavior = NeutronMissileSlowDeathBehavior ModuleTag_03
    DestructionDelay = 1000
    Blast1Enabled = Yes
    Blast1Delay = 100
    Blast1OuterRadius = 15
    Blast1InnerRadius = 10
    Blast1MaxDamage = 1000
    Blast1MinDamage = 1000
  End
End
Object Stone
  KindOf = PROJECTILE
  Geometry = SPHERE
  GeometryMajorRadius = 1
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_04
    Mass = 1
  End
  Behavior = DumbProjectileBehavior ModuleTag_02
    FirstHeight = 100
    SecondHeight = 100
    FirstPercentIndent = 30%
    SecondPercentIndent = 70%
    DetonateCallsKill = Yes
  End
  Behavior = DestroyDie ModuleTag_03
  End
End
Object Mirror
  KindOf = STRUCTURE IMMOBILE
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Behavior = OCLSpecialPower ModuleTag_02
    SpecialPowerTemplate = Ray
    UpdateModuleStartsAttack = Yes
  End
  Behavior = ParticleUplinkCannonUpdate ModuleTag_03
    SpecialPowerTemplate = Ray
    WidthGrowTime = 500
    BeamTravelTime = 1000
    TotalFiringTime = 3000
    TotalDamagePulses = 30
    DamagePerSecond = 100
    TotalScorchMarks = 5
    ParticleBeamLaserName = Light
  End
End
Object Silo
  KindOf = STRUCTURE IMMOBILE
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Behavior = OCLSpecialPower ModuleTag_02
    SpecialPowerTemplate = Fireball
    OCL = OCL_Fireball
    CreateLocation = USE_OWNER_OBJECT
  End
  Behavior = MissileLauncherBuildingUpdate ModuleTag_03
    SpecialPowerTemplate = Fireball
    DoorOpenTime = 300
    DoorWaitOpenTime = 300
    DoorCloseTime = 300
  End
End
Object Stand
  KindOf = STRUCTURE IMMOBILE CAN_ATTACK
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Throws
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Behavior = OCLSpecialPower ModuleTag_02
    SpecialPowerTemplate = Salvo
    OCL = OCL_Salvo
    CreateLocation = USE_OWNER_OBJECT
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
End
Object Hut
  KindOf = STRUCTURE IMMOBILE
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = DestroyDie ModuleTag_02
  End
End
";

fn location(x: Real, y: Real) -> Argument {
    Argument([x.to_bits(), y.to_bits(), 0, 0])
}
fn word(number: u32) -> Argument {
    Argument([number, 0, 0, 0])
}

#[test]
fn two_hundred_superweapons_at_once_all_strike() {
    for game in GAMES {
        let mut field = field(game, THINGS);
        field.w.put(Selections::new(3));
        // Nobody can aim at what he has never seen.
        field.w.now_nobody(|w| [0, 1].map(|player| PartitionManager_revealMapForPlayerPermanently(w, player)));
        let mut sent = Vec::new();
        for i in 0..COUNT {
            let (column, row, kind) = ((i % 30) as Real, (i / 30) as Real, i % 3);
            let weapon = field.put(KINDS[kind].0, (i % 2) as i32, 100.0 + 60.0 * column, 100.0 + 60.0 * row);
            // A missile that starts on the ground goes off there.
            field.w.now(weapon, |w| setPosition(w, &Coord3D { x: 100.0 + 60.0 * column, y: 100.0 + 60.0 * row, z: 20.0 }));
            let at = (100.0 + 60.0 * column, 600.0 + 60.0 * row);
            let hut = field.put(b"Hut", 2, at.0, at.1);
            sent.push((weapon, field.w.number(hut), at, kind))
        }
        // They load, and the silos open their doors.
        for (weapon, _, _, _) in &sent {
            let now = field.w.frame;
            field.w.now(*weapon, |w| {
                let power = w[*weapon].m_behaviors.iter().find_map(|module| w.down::<BehaviorModule, SpecialPowerModule>(*module)).unwrap();
                SpecialPowerModule::setReadyFrame(w, power, now)
            })
        }
        (0..field.steps).for_each(|_| logic::update(&mut field.w));
        for (i, (weapon, _, at, kind)) in sent.iter().enumerate() {
            let rules = field.w.rules::<Rules>();
            let power = rules.TheSpecialPowerStore.iter().find(|(_, it)| it.m_name[..] == *KINDS[*kind].1).unwrap().1.m_id;
            let arguments =
                vec![word(power), location(at.0, at.1), Argument([(-100.0f32).to_bits(), 0, 0, 0]), word(0), word(0), word(field.w.number(*weapon))];
            dispatch(&mut field.w, &Message { kind: GameMessage_Type::MSG_DO_SPECIAL_POWER_AT_LOCATION, player: (i % 2) as u8, arguments })
        }
        (0..20 * field.steps).for_each(|_| logic::update(&mut field.w));
        let missed: Vec<usize> =
            (0..3).map(|kind| sent.iter().filter(|(_, hut, _, its)| *its == kind && field.w.find::<Object>(*hut).is_some()).count()).collect();
        assert_eq!(missed, [0, 0, 0], "of each kind so many of {} did not strike, {game:?}", COUNT / 3)
    }
}
