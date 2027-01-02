//! Somebody far from his victim, who has to go to where he can shoot

use crate::field::field;
use enums::*;
use object::*;
use world::Order;

/// How many cells count for the frame in which somebody gets a way to a place from which he can shoot
pub fn cellsOfAWayToShoot() -> u32 {
    const THINGS: &str = "
Locomotor Tracks
  Surfaces = GROUND
  Speed = 30
  TurnRate = 180
  Acceleration = 300
  Braking = 300
  Appearance = TREADS
  StickToGround = Yes
End
Weapon Cannon
  PrimaryDamage = 1
  AttackRange = 100
  AcceptableAimDelta = 5
  DelayBetweenShots = 500
End
Object Tank
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  Geometry = BOX
  GeometryMajorRadius = 10
  GeometryMinorRadius = 8
  GeometryHeight = 10
  WeaponSet
    Weapon = PRIMARY Cannon
  End
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 50
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Locomotor = SET_NORMAL Tracks
End
";
    let mut f = field((Order::Exact, 30, 1), THINGS);
    Pathfinder_newMap(&mut f.w);
    f.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
    let (tank, other) = (f.put(b"Tank", 1, 600.0, 600.0), f.put(b"Tank", 2, 900.0, 600.0));
    f.w.now(tank, |w| AIGroup_groupAttackObject(w, &[tank], other, i32::MAX, CommandSourceType::CMD_FROM_PLAYER));
    for _ in 0..30 {
        logic::update(&mut f.w);
        let cells = f.w.the::<paths::Pathfinder>().m_cumulativeCellsAllocated;
        if cells > 0 {
            return cells;
        }
    }
    panic!("he gets no way")
}
