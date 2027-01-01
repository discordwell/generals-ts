//! Who speeds up slowly, at 30 and at 60 steps a second.

#![allow(clippy::unwrap_used)]

mod field;

use enums::*;
use field::*;
use math::basetype::Coord3D;
use object::*;

const THINGS: &str = "
Locomotor SlowTreads
  Surfaces = GROUND
  Speed = 30
  Acceleration = 8
  Braking = 100
  TurnRate = 60
  Appearance = TREADS
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
  StickToGround = Yes
End
Object Crane
  KindOf = VEHICLE SELECTABLE
  VisionRange = 100
  Geometry = BOX
  GeometryMajorRadius = 12
  GeometryMinorRadius = 8
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Locomotor = SET_NORMAL SlowTreads
End
";

/// A damaged dozer gains 8 a second in each second. It goes the way that it looks, however near to north that is: with 60 steps it gained so little eastward in each of them that it counted as nothing, and it slid straight north.
#[test]
fn who_speeds_up_slowly_goes_where_he_looks() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let crane = f.put(b"Crane", 1, 500.0, 500.0);
        // 15 degrees beside north
        let angle = 75.0 * math::basetype::PI / 180.0;
        let to = Coord3D { x: 500.0 + 300.0 * math::trig::Cos(angle), y: 500.0 + 300.0 * math::trig::Sin(angle), z: 0.0 };
        f.w.now(crane, |w| {
            setOrientation(w, angle);
            AIGroup_groupMoveToPosition(w, &[crane], &to, false, CommandSourceType::CMD_FROM_PLAYER)
        });
        f.until(8, "on its way", |w| w[crane].getPosition().y > 530.0);
        let way = *f.w[crane].getPosition() - Coord3D { x: 500.0, y: 500.0, z: 0.0 };
        let share = way.x / way.y;
        assert!((0.2..0.35).contains(&share), "{game:?}: {way:?}")
    }
}
