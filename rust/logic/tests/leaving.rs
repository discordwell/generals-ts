//! Who comes out of a house together does not stay together on one spot.

#![allow(clippy::unwrap_used)]

mod field;

use enums::*;
use field::*;
use object::*;

/// The soldiers are as large as those of the game: they settle to within 3 of their places.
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
Object Man
  KindOf = INFANTRY SELECTABLE
  VisionRange = 100
  TransportSlotCount = 1
  Geometry = CYLINDER
  GeometryMajorRadius = 7
  GeometryHeight = 8
  GeometryIsSmall = Yes
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Locomotor = SET_NORMAL Feet
End
Object House
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 200
  Geometry = BOX
  GeometryMajorRadius = 30
  GeometryMinorRadius = 20
  GeometryHeight = 20
  Body = StructureBody ModuleTag_01
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = GarrisonContain ModuleTag_02
    ContainMax = 10
    AllowInsideKindOf = INFANTRY
  End
End
";
fn inside(w: &W, house: Obj) -> u32 {
    ContainModuleInterface::getContainCount(w, w[house].m_contain.unwrap())
}

/// All of a house come out in the same frame and at the same place, and arrive together. In the fast order they think at the same time, and went on as one once: now each settles in a place of his own. judge/rustinside.ts --out holds the
/// order of the original.
#[test]
fn who_leaves_a_house_goes_to_a_place_of_his_own() {
    for game in &GAMES[1..] {
        let game = *game;
        let mut f = field(game, THINGS);
        paths::newMap(&mut f.w);
        let house = f.put(b"House", 1, 600.0, 600.0);
        f.w.now(house, |w| Pathfinder_addObjectToPathfindMap(w, house));
        // So long nobody knows what can be reached from a new building.
        (0..11 * f.steps).for_each(|_| logic::update(&mut f.w));
        let men = [0, 1, 2, 3, 4].map(|i| f.put(b"Man", 1, 500.0 + 50.0 * i as Real, 660.0));
        logic::update(&mut f.w);
        f.w.now(house, |w| AIGroup_groupEnter(w, &men, house, CommandSourceType::CMD_FROM_PLAYER));
        f.until(20, "all are in", |w| inside(w, house) == 5);
        f.w.now(house, |w| AIGroup_groupEvacuate(w, &[house], CommandSourceType::CMD_FROM_PLAYER));
        f.until(5, "all are out", |w| inside(w, house) == 0);
        (0..10 * f.steps).for_each(|_| logic::update(&mut f.w));
        let places = men.map(|man| *f.w[man].getPosition());
        for (i, one) in places.iter().enumerate() {
            assert!(places[i + 1..].iter().all(|other| (*other - *one).length() > 7.0), "{game:?}: {places:?}")
        }
    }
}
