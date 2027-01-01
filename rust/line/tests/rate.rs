//! A game that goes on with 30 steps a second in place of 60, and back, as often as somebody's machine wants it: whoever is on his way is there at the same time, guns shoot as often, shells fly as far, and what heals or is built is as quick.

#![cfg(not(target_family = "wasm"))]

#[allow(dead_code)]
#[path = "../../logic/tests/field/mod.rs"]
mod field;
use enums::*;
use field::*;
use line::rate::goOnWith;
use math::basetype::Coord3D;
use object::*;
use world::World;

const THINGS: &str = "
Locomotor Treads
  Surfaces = GROUND
  Speed = 60
  TurnRate = 90
  Acceleration = 30
  Braking = 60
  Appearance = TREADS
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
  StickToGround = Yes
End
Weapon Gun
  PrimaryDamage = 1
  AttackRange = 300
  AcceptableAimDelta = 5
  DelayBetweenShots = 700
  ClipSize = 3
  ClipReloadTime = 2500
  AutoReloadsClip = Yes
End
Weapon Hose
  PrimaryDamage = 1
  AttackRange = 300
  AcceptableAimDelta = 5
  DelayBetweenShots = 40
End
Weapon Mortar
  PrimaryDamage = 1
  PrimaryDamageRadius = 5
  AttackRange = 500
  AcceptableAimDelta = 180
  WeaponSpeed = 90
  ProjectileObject = Shell
  DelayBetweenShots = 4000
End
Object Tank
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  VisionRange = 400
  Geometry = BOX
  GeometryMajorRadius = 12
  GeometryMinorRadius = 8
  GeometryHeight = 10
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Gun
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = AIUpdateInterface ModuleTag_03
    Turret
      TurretTurnRate = 60
      ControlledWeaponSlots = PRIMARY
    End
  End
  Locomotor = SET_NORMAL Treads
End
Object Sprayer
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  VisionRange = 400
  Geometry = BOX
  GeometryMajorRadius = 12
  GeometryMinorRadius = 8
  GeometryHeight = 10
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Hose
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = AIUpdateInterface ModuleTag_03
    Turret
      TurretTurnRate = 90
      TurretFireAngleSweep = PRIMARY 8
      ControlledWeaponSlots = PRIMARY
    End
  End
  Locomotor = SET_NORMAL Treads
End
Object Howitzer
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  VisionRange = 600
  Geometry = BOX
  GeometryMajorRadius = 12
  GeometryMinorRadius = 8
  GeometryHeight = 10
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Mortar
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Locomotor = SET_NORMAL Treads
End
Object Shell
  KindOf = PROJECTILE
  Geometry = SPHERE
  GeometryMajorRadius = 1
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1
    InitialHealth = 1
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 1
  End
  Behavior = DumbProjectileBehavior ModuleTag_03
    FirstHeight = 60
    SecondHeight = 60
    FirstPercentIndent = 30%
    SecondPercentIndent = 70%
    FlightPathAdjustDistPerSecond = 0
  End
End
Object House
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 100
  Geometry = BOX
  GeometryMajorRadius = 20
  GeometryMinorRadius = 20
  GeometryHeight = 20
  Body = StructureBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
End
Object Nurse
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 100
  Geometry = BOX
  GeometryMajorRadius = 20
  GeometryMinorRadius = 20
  GeometryHeight = 20
  Body = StructureBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 100
  End
  Behavior = AutoHealBehavior ModuleTag_02
    StartsActive = Yes
    HealingAmount = 3
    HealingDelay = 400
  End
End
";
const PLAYER: CommandSourceType = CommandSourceType::CMD_FROM_PLAYER;

/// At these 30ths of a second the game goes on with the other number of steps.
type Changes = &'static [u32];
const GAMES: [(u32, Changes); 6] = [(60, &[]), (30, &[]), (60, &[97]), (30, &[97]), (60, &[40, 77, 100, 101, 102, 155]), (60, &[1, 2, 3, 200, 300, 301])];

struct Run {
    f: Field,
    changes: Changes,
    frame: u32,
}
impl Run {
    fn new((steps, changes): (u32, Changes)) -> Run {
        Run { f: field((FAST, steps, 3), THINGS), changes, frame: 0 }
    }
    fn w(&self) -> &World {
        &self.f.w
    }
    fn frame(&mut self) {
        if self.changes.contains(&self.frame) {
            let steps = 90 - self.w().steps();
            goOnWith(&mut self.f.w, rulesOf(THINGS, steps))
        }
        (0..self.w().steps() / 30).for_each(|_| logic::update(&mut self.f.w));
        self.frame += 1
    }
    /// The 30th of a second in which that is so for the first time
    #[track_caller]
    fn until(&mut self, what: &str, is: impl Fn(&World) -> bool) -> u32 {
        while !is(self.w()) {
            assert!(self.frame < 30 * 60, "{what}: not in a minute");
            self.frame()
        }
        self.frame
    }
    fn order(&mut self, who: Obj, order: AICommandParms) {
        self.f.w.now(who, |w| {
            let ai = w.mine(w[who].m_ai.unwrap());
            AIInterface::aiDoCommand(w, ai, &order)
        })
    }
    fn attack(&mut self, who: Obj, victim: Obj) {
        self.order(
            who,
            AICommandParms { m_obj: Some(victim), m_intValue: NO_MAX_SHOTS_LIMIT, ..AICommandParms::new(AICommandType::AICMD_ATTACK_OBJECT, PLAYER) },
        )
    }
}
fn health(w: &World, it: Obj) -> Real {
    w[w.down::<BodyModule, ActiveBody>(w[it].m_body.unwrap()).unwrap()].m_currentHealth
}
/// What each of the games gives, which is more than `least`. The first is the one without a change.
fn same(what: &str, within: f32, least: f32, run: impl Fn((u32, Changes)) -> f32) {
    let all = GAMES.map(run);
    assert!(all[0] > least, "{what}: only {}", all[0]);
    for (it, game) in all.iter().zip(GAMES) {
        assert!((it - all[0]).abs() <= within, "{what}: {it} with {game:?}, and {} without a change: {all:?}", all[0])
    }
}

#[test]
fn who_is_on_his_way_is_there_at_the_same_time() {
    same("30ths of a second", 5.0, 200.0, |game| {
        let mut run = Run::new(game);
        let tank = run.f.put(b"Tank", 1, 300.0, 300.0);
        run.frame();
        run.order(tank, AICommandParms { m_pos: Coord3D { x: 800.0, y: 600.0, z: 0.0 }, ..AICommandParms::new(AICommandType::AICMD_MOVE_TO_POSITION, PLAYER) });
        run.until("is there", |w| w[tank].getPosition().x > 780.0) as f32
    })
}
#[test]
fn a_gun_with_a_turret_shoots_as_often() {
    for seconds in [10, 21] {
        same("shots", 1.0, 6.0, |game| {
            let mut run = Run::new(game);
            let (tank, house) = (run.f.put(b"Tank", 1, 300.0, 300.0), run.f.put(b"House", 2, 300.0, 500.0));
            run.attack(tank, house);
            while run.frame < seconds * 30 {
                run.frame()
            }
            1000.0 - health(run.w(), house)
        })
    }
}
/// Who sprays turns his gun to and fro meanwhile. With 60 steps it turned around a little sooner at both ends, and missed a shot there.
#[test]
fn a_gun_that_sweeps_while_it_fires_does_so_as_quickly() {
    let [with30, with60] = [30, 60].map(|steps| {
        let mut run = Run::new((steps, &[]));
        let (sprayer, house) = (run.f.put(b"Sprayer", 1, 300.0, 300.0), run.f.put(b"House", 2, 300.0, 500.0));
        run.attack(sprayer, house);
        let (mut turns, mut was, mut goesUp) = (0i32, 0.0, false);
        while run.frame < 20 * 30 {
            run.frame();
            let angle = run.w()[run.w()[run.w()[sprayer].m_ai.unwrap()].m_turretAI[0].unwrap()].m_angle;
            if angle != was && (angle > was) != goesUp {
                (turns, goesUp) = (turns + 1, !goesUp)
            }
            was = angle
        }
        (turns, 1000.0 - health(run.w(), house))
    });
    assert!(with30.0 > 20 && with30.1 > 100.0, "{with30:?}");
    assert!((with30.0 - with60.0).abs() <= 1 && (with30.1 - with60.1).abs() <= 2.0, "with 30 steps {with30:?}, with 60 {with60:?}")
}
#[test]
fn a_shell_in_the_air_arrives_at_the_same_time() {
    same("30ths of a second", 2.0, 60.0, |game| {
        let mut run = Run::new(game);
        let (gun, house) = (run.f.put(b"Howitzer", 1, 300.0, 300.0), run.f.put(b"House", 2, 740.0, 300.0));
        run.attack(gun, house);
        run.until("it has hit", |w| health(w, house) < 1000.0) as f32
    })
}
#[test]
fn what_heals_is_as_quick() {
    same("health", 3.0, 200.0, |game| {
        let mut run = Run::new(game);
        let nurse = run.f.put(b"Nurse", 1, 300.0, 300.0);
        while run.frame < 20 * 30 {
            run.frame()
        }
        health(run.w(), nurse)
    })
}
/// Whoever changes in the same steps has the same, on one thread and many, and another number of steps is another game for the sums.
#[test]
fn all_machines_do_it_alike() {
    let sum = |threads: usize| {
        let mut run = Run { f: field((FAST, 60, threads), THINGS), changes: &[50, 90], frame: 0 };
        for i in 0..40 {
            let (us, them) = (
                run.f.put(b"Tank", 1, 300.0 + 30.0 * (i % 8) as Real, 300.0 + 30.0 * (i / 8) as Real),
                run.f.put(b"House", 2, 300.0 + 50.0 * i as Real, 700.0),
            );
            run.attack(us, them)
        }
        (0..240)
            .map(|_| {
                run.frame();
                run.w().sums()
            })
            .collect::<Vec<_>>()
    };
    assert!(sum(1) == sum(8))
}
