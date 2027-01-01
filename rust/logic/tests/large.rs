//! Large battles: many get one order, pass each other, make room, attack one victim, go into one house. With any number of threads, and with 30 steps in a second as with 60, they do the same.

#![cfg(not(target_family = "wasm"))]

mod field;
use enums::*;
use field::*;
use math::basetype::Coord3D;
use object::*;
use world::{Now, World};

const THINGS: &str = "
GameData
  MaxTunnelCapacity = 10
End
Locomotor Treads
  Surfaces = GROUND
  Speed = 60
  TurnRate = 180
  Acceleration = 120
  Braking = 120
  Appearance = TREADS
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
  StickToGround = Yes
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
  PrimaryDamage = 1
  AttackRange = 150
  AcceptableAimDelta = 5
  DelayBetweenShots = 500
End
Object Tank
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  VisionRange = 200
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
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Locomotor = SET_NORMAL Treads
End
Object Man
  KindOf = INFANTRY SELECTABLE
  VisionRange = 100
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
Object Truck
  KindOf = VEHICLE TRANSPORT SELECTABLE
  VisionRange = 100
  Geometry = BOX
  GeometryMajorRadius = 12
  GeometryMinorRadius = 8
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = TransportContain ModuleTag_03
    Slots = 10
    AllowInsideKindOf = INFANTRY
  End
  Behavior = AIUpdateInterface ModuleTag_04
  End
  Locomotor = SET_NORMAL Treads
End
Object Tunnel
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 100
  Geometry = CYLINDER
  GeometryMajorRadius = 15
  GeometryHeight = 10
  Body = StructureBody ModuleTag_01
    MaxHealth = 500
  End
  Behavior = TunnelContain ModuleTag_02
    TimeForFullHeal = 2000
  End
End
Object Wall
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 100
  Geometry = BOX
  GeometryMajorRadius = 300
  GeometryMinorRadius = 20
  GeometryHeight = 20
  Body = StructureBody ModuleTag_01
    MaxHealth = 5000
  End
End
";
const PLAYER: CommandSourceType = CommandSourceType::CMD_FROM_PLAYER;
const IDLE: u32 = AIStateType::AI_IDLE.0 as u32;

fn at(x: Real, y: Real) -> Coord3D {
    Coord3D { x, y, z: 0.0 }
}
fn away(w: &World, a: Obj, b: Obj) -> Real {
    (*w[a].getPosition() - *w[b].getPosition()).length()
}
fn isIdle(w: &W, it: Obj) -> bool {
    w[w[it].m_ai.unwrap()].getCurrentStateID() == IDLE
}
/// In rows, `step` apart
fn block(f: &mut Field, name: &[u8], count: usize, (x, y): (Real, Real), step: Real) -> Vec<Obj> {
    (0..count).map(|i| f.put(name, 1, x + (i % 10) as Real * step, y + (i / 10) as Real * step)).collect()
}
fn order(f: &mut Field, units: &[Obj], does: impl FnOnce(&mut Now, &[Obj])) {
    f.w.now(units[0], |w| does(w, units))
}

/// Sixty tanks go around a wall. All arrive, each stands on a place of its own, and they arrive as soon with 60 steps in a second.
#[test]
fn a_crowd_arrives_and_nobody_stands_in_somebody_else() {
    let mut seconds = Vec::new();
    for game in [(FAST, 30, 1), (FAST, 60, 3)] {
        let mut f = field(game, THINGS);
        f.put(b"Wall", 0, 900.0, 900.0);
        let tanks = block(&mut f, b"Tank", 60, (800.0, 600.0), 30.0);
        (0..30).for_each(|_| logic::update(&mut f.w));
        order(&mut f, &tanks, |w, tanks| AIGroup_groupMoveToPosition(w, tanks, &at(950.0, 1400.0), false, PLAYER));
        let before = f.w.frame;
        f.until(90, "all there", |w| tanks.iter().all(|it| isIdle(w, *it) && w[*it].getPosition().y > 1000.0));
        seconds.push((f.w.frame - before) as Real / f.steps as Real);
        for (i, a) in tanks.iter().enumerate() {
            for b in &tanks[..i] {
                // As wide as they are
                assert!(away(&f.w, *a, *b) > 14.0, "{game:?}: {:?} and {:?}", f.w[*a].getPosition(), f.w[*b].getPosition())
            }
        }
    }
    assert!((seconds[0] - seconds[1]).abs() < 0.15 * seconds[0], "with 30 and with 60 steps: {seconds:?}")
}

/// Thirty tanks attack one. They come into range on places of their own, and all of them shoot.
#[test]
fn many_attack_one_and_all_come_into_range() {
    for game in [(FAST, 30, 3), (FAST, 60, 1)] {
        let mut f = field(game, THINGS);
        let list = f.w.the_mut::<PlayerList>();
        list.setPlayerRelationship(1, 0, Relationship::ENEMIES);
        let tanks = block(&mut f, b"Tank", 30, (400.0, 400.0), 30.0);
        let wall = f.put(b"Wall", 0, 900.0, 1100.0);
        order(&mut f, &tanks, |w, tanks| AIGroup_groupAttackObject(w, tanks, wall, NO_MAX_SHOTS_LIMIT, PLAYER));
        f.until(60, "all attack", |w| {
            tanks.iter().all(|it| w[*it].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING) && !w[w[*it].m_ai.unwrap()].m_hasPath)
        });
        for (i, a) in tanks.iter().enumerate() {
            for b in &tanks[..i] {
                assert!(away(&f.w, *a, *b) > 14.0, "{game:?}: {:?} and {:?}", f.w[*a].getPosition(), f.w[*b].getPosition())
            }
        }
    }
}

/// Ten men go into a transport with ten places: nobody is kept out by the others at its door.
#[test]
fn ten_men_get_into_one_transport() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let truck = f.put(b"Truck", 1, 600.0, 600.0);
        let men = block(&mut f, b"Man", 10, (560.0, 480.0), 8.0);
        logic::update(&mut f.w);
        order(&mut f, &men, |w, men| AIGroup_groupEnter(w, men, truck, PLAYER));
        f.until(30, "all are in", |w| ContainModuleInterface::getContainCount(w, w[truck].m_contain.unwrap()) == 10)
    }
}

/// Whoever is sent into something that lies behind a long wall goes around it and in.
#[test]
fn a_man_gets_into_what_lies_far_behind_a_wall() {
    for game in [(FAST, 30, 1), (FAST, 60, 3)] {
        let mut f = fieldOf(4000.0, game, THINGS);
        for x in 0..6 {
            f.put(b"Wall", 0, 300.0 + 600.0 * x as Real, 2000.0);
        }
        let tunnel = f.put(b"Tunnel", 1, 100.0, 2200.0);
        let man = f.put(b"Man", 1, 100.0, 1800.0);
        // Who sees it for him
        f.put(b"Man", 1, 150.0, 2200.0);
        logic::update(&mut f.w);
        order(&mut f, &[man], |w, men| AIGroup_groupEnter(w, men, tunnel, PLAYER));
        f.until(400, "he is in", |w| w[man].m_containedBy == Some(tunnel))
    }
}

/// What has just been put there has no zones yet: whoever is sent into it gets in all the same, from every side, and does not stop a step before it.
#[test]
fn a_man_gets_into_what_has_just_been_put_there() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        logic::update(&mut f.w);
        let tunnel = f.put(b"Tunnel", 1, 600.0, 600.0);
        let sides = [(1.0, 0.0), (0.8, 0.6), (0.0, 1.0), (-0.8, 0.6), (-1.0, 0.0), (-0.6, -0.8), (0.0, -1.0), (0.6, -0.8)];
        let men = sides.map(|(x, y)| f.put(b"Man", 1, 600.0 + 120.0 * x, 600.0 + 120.0 * y));
        logic::update(&mut f.w);
        order(&mut f, &men, |w, men| AIGroup_groupEnter(w, men, tunnel, PLAYER));
        f.until(9, "all are in", |w| men.iter().all(|man| w[*man].m_containedBy == Some(tunnel)))
    }
}

/// Whoever comes late gets the state as it is, in the middle of a march through others, and goes on as all the others do, with another number of threads, and from the end of each batch.
#[test]
fn who_comes_late_goes_on_as_the_others() {
    let begin = |threads| {
        let mut f = field((FAST, 30, threads), THINGS);
        f.put(b"Wall", 0, 900.0, 900.0);
        let (there, back) = (block(&mut f, b"Tank", 50, (700.0, 500.0), 30.0), block(&mut f, b"Man", 50, (900.0, 1200.0), 10.0));
        let walls = [1500.0, 1600.0].map(|y| f.put(b"Wall", 0, 300.0, y));
        paths::newMap(&mut f.w);
        logic::update(&mut f.w);
        order(&mut f, &there, |w, all| AIGroup_groupMoveToPosition(w, all, &at(900.0, 1300.0), false, PLAYER));
        order(&mut f, &back, |w, all| AIGroup_groupMoveToPosition(w, all, &at(800.0, 500.0), false, PLAYER));
        (f, walls)
    };
    let (mut first, walls) = begin(3);
    for (frames, wall) in [3, 200].into_iter().zip(walls) {
        (0..frames).for_each(|_| logic::update(&mut first.w));
        // In the frame before a wall has gone, and the ground is another one.
        first.w.now(wall, |w| TheGameLogic_destroyObject(w, wall));
        logic::update(&mut first.w);
        let mut bytes = Vec::new();
        first.w.put_state(&mut bytes);
        let (mut late, _) = begin(1);
        late.w.take_state(&mut &bytes[..]).unwrap();
        late.w.backwards = true;
        for frame in 0..200 {
            logic::update(&mut first.w);
            logic::update(&mut late.w);
            let (a, b) = (first.w.sums(), late.w.sums());
            let other: Vec<_> = a.iter().zip(&b).filter(|(a, b)| a != b).map(|(a, _)| a.0).collect();
            assert!(other.is_empty(), "frame {frame} after the state was handed over at {frames}: {other:?}")
        }
    }
}
