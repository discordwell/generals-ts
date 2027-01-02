//! A helicopter that is made up here: it lands for whoever wants to get in, takes off with them, and brings them to where the player wants them; it fetches supplies; and who is told something at the door does it when he is out.

#![allow(clippy::unwrap_used)]

mod field;

use ai::AIUpdateInterfaceMembers;
use economy::SupplyTruckAIUpdate;
use enums::*;
use field::*;
use math::basetype::Coord3D;
use object::*;

const THINGS: &str = "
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
Object Ship
  KindOf = VEHICLE AIRCRAFT TRANSPORT HARVESTER
  VisionRange = 100
  Geometry = CYLINDER
  GeometryMajorRadius = 15
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = TransportContain ModuleTag_03
    Slots = 4
    AllowInsideKindOf = INFANTRY
    ExitDelay = 100
  End
  Behavior = ChinookAIUpdate ModuleTag_04
    MaxBoxes = 4
    SupplyCenterActionDelay = 500
    SupplyWarehouseActionDelay = 500
    SupplyWarehouseScanDistance = 700
  End
  Locomotor = SET_NORMAL Rotor
  Locomotor = SET_TAXIING Rotor
End
Object Man
  KindOf = INFANTRY SELECTABLE CAN_RAPPEL
  TransportSlotCount = 1
  Geometry = CYLINDER
  GeometryMajorRadius = 3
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
Object Store
  KindOf = STRUCTURE IMMOBILE SUPPLY_SOURCE
  Geometry = BOX
  GeometryMajorRadius = 20
  GeometryMinorRadius = 20
  GeometryHeight = 20
  Body = ActiveBody ModuleTag_01
    MaxHealth = 500
  End
  Behavior = SupplyWarehouseDockUpdate ModuleTag_02
    NumberApproachPositions = -1
    StartingBoxes = 40
  End
  Behavior = SupplyWarehouseCreate ModuleTag_03
  End
End
Object Center
  KindOf = STRUCTURE IMMOBILE CASH_GENERATOR
  Geometry = BOX
  GeometryMajorRadius = 20
  GeometryMinorRadius = 20
  GeometryHeight = 20
  Body = ActiveBody ModuleTag_01
    MaxHealth = 500
  End
  Behavior = SupplyCenterDockUpdate ModuleTag_02
    NumberApproachPositions = -1
  End
  Behavior = SupplyCenterCreate ModuleTag_03
  End
  Behavior = SupplyCenterProductionExitUpdate ModuleTag_04
    UnitCreatePoint = X:0 Y:0 Z:0
    NaturalRallyPoint = X:60 Y:0 Z:0
  End
End
";

fn inside(w: &W, ship: Obj) -> u32 {
    ContainModuleInterface::getContainCount(w, w[ship].m_contain.unwrap())
}
const PLAYER: CommandSourceType = CommandSourceType::CMD_FROM_PLAYER;

/// They want to get in: it comes down to them, and up again when nobody is waited for. Where the player wants them it lets them out.
#[test]
fn it_lands_for_whoever_gets_in() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let ship = f.put(b"Ship", 1, 300.0, 300.0);
        let men = [0.0, 20.0, 40.0].map(|y| f.put(b"Man", 1, 400.0, 300.0 + y));
        f.until(10, "up", |w| w[ship].getPosition().z > 70.0);
        f.w.now(ship, |w| AIGroup_groupEnter(w, &men, ship, PLAYER));
        f.until(15, "down", |w| w[ship].getPosition().z < 3.0);
        f.until(20, "all in", |w| inside(w, ship) == 3);
        f.until(10, "up with them", |w| w[ship].getPosition().z > 70.0);

        f.w.now(ship, |w| AIGroup_groupMoveToPosition(w, &[ship], &Coord3D { x: 900.0, y: 300.0, z: 0.0 }, false, PLAYER));
        f.until(20, "there", |w| w[ship].getPosition().x > 895.0);
        f.w.now(ship, |w| AIGroup_groupEvacuate(w, &[ship], PLAYER));
        f.until(10, "all out", |w| inside(w, ship) == 0);
        f.until(10, "up without them", |w| w[ship].getPosition().z > 70.0);
        for man in men {
            let at = f.w[man].getPosition();
            assert!(at.z < 1.0 && (at.x - 900.0).abs() < 60.0 && f.w[man].m_containedBy.is_none(), "{game:?}: {at:?}")
        }
    }
}

/// Made by a center it is told at the door to fetch supplies. It does so when it has come out, without another word, and for as long as there are some.
#[test]
fn it_fetches_supplies_when_it_has_come_out() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let (center, _) = (f.put(b"Center", 1, 300.0, 300.0), f.put(b"Store", 0, 700.0, 300.0));
        let ship = f.put(b"Ship", 1, 300.0, 300.0);
        let player = f.w.the::<PlayerList>().getNthPlayer(1);
        f.w[player].m_playerType = PlayerType::PLAYER_COMPUTER; // who knows where the store is
        f.w[player].m_money.m_money = 0;
        f.w.now(center, |w| {
            let exit = Object::getObjectExitInterface(w, center).unwrap();
            ExitInterface::exitObjectViaDoor(w, exit, ship, ExitDoorType::DOOR_1)
        });
        let truck: Idx<SupplyTruckAIUpdate> = f.w[ship].m_ai.unwrap().cast();
        f.until(40, "loaded", |w| w[truck].m_numberBoxes == 4);
        f.until(40, "sold", |w| w[player].m_money.m_money > 0);
        let once = f.w[player].m_money.m_money;
        f.until(60, "and again", |w| w[player].m_money.m_money > once);
        assert!(once <= 400 && once.is_multiple_of(100), "{game:?}: {once} for four boxes")
    }
}

/// A person's trucks went by themselves to stores in the dark, where he had never been: the original lets them go into the fog, but no farther than he knows the map. A computer knows all of it.
#[test]
fn a_person_s_trucks_know_only_the_stores_that_he_has_seen() {
    let things = THINGS.replace("Object Man\n", "Object Man\n  VisionRange = 150\n  ShroudClearingRange = 150\n");
    for (game, kind, hasSeen) in GAMES.into_iter().flat_map(|game| {
        [(PlayerType::PLAYER_HUMAN, false), (PlayerType::PLAYER_HUMAN, true), (PlayerType::PLAYER_COMPUTER, false)].map(|(kind, hasSeen)| (game, kind, hasSeen))
    }) {
        let mut f = field(game, &things);
        let player = f.w.the::<PlayerList>().getNthPlayer(1);
        f.w[player].m_playerType = kind;
        f.w[player].m_money.m_money = 0;
        let (center, _) = (f.put(b"Center", 1, 300.0, 300.0), f.put(b"Store", 0, 700.0, 300.0));
        if hasSeen {
            // He is not there any more when it is asked: what one has seen once lies in the fog, and that is enough.
            let man = f.put(b"Man", 1, 700.0, 360.0);
            (0..f.steps).for_each(|_| logic::update(&mut f.w));
            f.w.now(man, |w| TheGameLogic_destroyObject(w, man))
        }
        (0..f.steps).for_each(|_| logic::update(&mut f.w));
        let ship = f.put(b"Ship", 1, 300.0, 300.0);
        f.w.now(center, |w| {
            let exit = Object::getObjectExitInterface(w, center).unwrap();
            ExitInterface::exitObjectViaDoor(w, exit, ship, ExitDoorType::DOOR_1)
        });
        let truck: Idx<SupplyTruckAIUpdate> = f.w[ship].m_ai.unwrap().cast();
        (0..40 * f.steps).for_each(|_| logic::update(&mut f.w));
        let (boxes, goes) = (f.w[truck].m_numberBoxes, f.w[player].m_money.m_money > 0);
        assert_eq!(boxes > 0 || goes, hasSeen || kind == PlayerType::PLAYER_COMPUTER, "{game:?}, {kind:?}, has seen it: {hasSeen}")
    }
}

/// Who has lain on the ground long enough that his physics sleep, and then hangs on a rope in the air, comes down on it, and no faster than it lets him.
#[test]
fn who_hangs_on_a_rope_comes_down() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let man = f.put(b"Man", 1, 400.0, 300.0);
        for _ in 0..3 * f.steps {
            logic::update(&mut f.w)
        }
        let physics = f.w[man].m_physics.unwrap();
        let sleeps = |f: &Field| f.w[physics].friend_getNextCallFrame() > f.w.frame + 1;
        // Whoever disguises himself on the ground, or lays a charge, comes to rest too. Nothing wakes him, or by the rules Original others have their turns before him.
        assert!(sleeps(&f), "{game:?}");
        f.w.now(man, |w| {
            let physics = w.mine(physics);
            PhysicsBehavior::resetDynamicPhysics(w, physics)
        });
        assert!(sleeps(&f), "{game:?}");
        let speed = 30.0 / f.steps as f32;
        f.w.now(man, |w| {
            setPosition(w, &Coord3D { x: 400.0, y: 300.0, z: 90.0 });
            // As the door of a helicopter does it
            w[physics].setFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_TO_FALL, true);
            let ai = w.mine(w[man].m_ai.unwrap());
            w[ai].m_desiredSpeed = speed;
            AIUpdateInterface::aiRappelInto(w, ai, None, &Coord3D { x: 400.0, y: 300.0, z: 0.0 }, CommandSourceType::CMD_FROM_AI)
        });
        for _ in 0..f.steps {
            logic::update(&mut f.w)
        }
        let z = f.w[man].getPosition().z;
        // He begins at rest, and then goes 30 in a second: on his way, and not fallen
        assert!((57.0..70.0).contains(&z), "{game:?}: {z} after a second");
        f.until(4, "he is down", |w| w[man].getPosition().z == 0.0 && w[w[man].m_ai.unwrap()].isInState(AIStateType::AI_IDLE))
    }
}
