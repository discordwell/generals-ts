//! The measure of rust/losses in the real game: the same twelve soldiers against the same others, one by one and all together.

#![cfg(not(target_family = "wasm"))]

mod field;
use enums::*;
use field::*;
use losses::{Count, Losses, Tally};
use math::basetype::Coord3D;
use object::*;

const THINGS: &str = "
AIData
  GuardInnerModifierAI = 1
  GuardOuterModifierAI = 1
  AttackPriorityDistanceModifier = 100
End
Locomotor Feet
  Surfaces = GROUND
  Speed = 30
  TurnRate = 500
  Acceleration = 100
  Braking = 100
  Appearance = TWO_LEGS
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
  StickToGround = Yes
End
Weapon Gun
  PrimaryDamage = 5
  AttackRange = 150
  AcceptableAimDelta = 5
  DelayBetweenShots = 500
End
Object Man
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  BuildCost = 200
  VisionRange = 200
  Geometry = CYLINDER
  GeometryMajorRadius = 7
  GeometryHeight = 12
  GeometryIsSmall = Yes
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Gun
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
    AutoAcquireEnemiesWhenIdle = Yes
  End
  Behavior = DestroyDie ModuleTag_04
  End
  Locomotor = SET_NORMAL Feet
End
";

/// Twelve of player 1 set out from 300, each so many seconds after the one before, for where twelve of player 2 stand. What player 1 and player 2 have lost
fn war(apart: i32) -> [Tally; 2] {
    let mut f = fieldOf(4000.0, GAMES[1], THINGS);
    let list = f.w.the_mut::<PlayerList>();
    list.setPlayerRelationship(1, 2, Relationship::ENEMIES);
    list.setPlayerRelationship(2, 1, Relationship::ENEMIES);
    for player in [1, 2] {
        let player = f.w.the::<PlayerList>().getNthPlayer(player);
        f.w[player].m_playerType = PlayerType::PLAYER_COMPUTER
    }
    let mine: Vec<Obj> = (0..12).map(|i| f.put(b"Man", 1, 300.0, 1000.0 + 20.0 * i as Real)).collect();
    (0..12).for_each(|i| {
        f.put(b"Man", 2, 2000.0, 1000.0 + 20.0 * i as Real);
    });
    let mut losses = Losses::new(Players::of(1) | Players::of(2), Count::default());
    for frame in 0..400 * f.steps {
        for (i, man) in mine.iter().enumerate() {
            if frame == i as i32 * apart * f.steps {
                let goal = Coord3D { x: 2000.0, y: 1000.0 + 20.0 * i as Real, z: 0.0 };
                f.w.now(*man, |w| AIGroup_groupAttackMoveToPosition(w, &[*man], &goal, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI))
            }
        }
        logic::update(&mut f.w);
        losses.frame(&mut f.w)
    }
    [1, 2].map(|player| losses.count.tallies.get(&player).cloned().unwrap_or_default())
}
#[test]
fn one_by_one_they_fall_alone_and_take_nobody_with_them() {
    let [mine, his] = war(20);
    assert_eq!(mine.lost[0], 2400.0, "{mine:?}");
    assert_eq!(mine.lost[0], his.taken[0]);
    assert!(mine.strays() > 0.8, "{mine:?}");
    assert!(mine.exchange() < 0.3, "{mine:?}")
}
#[test]
fn together_they_do_not() {
    let [mine, his] = war(0);
    assert!(mine.lost[0] + his.lost[0] > 2400.0, "one side has nobody left: {mine:?}");
    assert_eq!(mine.taken[0], his.lost[0]);
    assert!(mine.strays() < 0.2, "{mine:?}");
    assert!(mine.exchange() > 0.5, "{mine:?}")
}
