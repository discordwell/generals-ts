//! What a player cannot know does not show in the ways of his units (docs/seen-only.md): two games that differ only by something that he has not seen are the same for him to the last bit, until he sees it or walks into it.
//! Since the repairs of number 9.

#![cfg(not(target_family = "wasm"))]

mod field;
use ai::AIUpdateInterfaceMembers as _;
use enums::*;
use field::*;
use math::basetype::Coord3D;
use object::*;
use world::{Now, Order};

const THINGS: &str = "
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
Locomotor Rotor
  Surfaces = AIR
  Speed = 90
  Acceleration = 120
  Braking = 120
  Apply2DFrictionWhenAirborne = Yes
  TurnRate = 180
  Lift = 120
  SpeedLimitZ = 90
  PreferredHeight = 60
  PreferredHeightDamping = 0.6
  Appearance = HOVER
  ZAxisBehavior = SURFACE_RELATIVE_HEIGHT
  AllowAirborneMotiveForce = Yes
End
Locomotor Racer
  Surfaces = GROUND
  Speed = 120
  TurnRate = 360
  Acceleration = 500
  Braking = 500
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
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Locomotor = SET_NORMAL Treads
End
Object Runner
  KindOf = VEHICLE SELECTABLE
  VisionRange = 100
  Geometry = BOX
  GeometryMajorRadius = 10
  GeometryMinorRadius = 6
  GeometryHeight = 8
  Body = ActiveBody ModuleTag_01
    MaxHealth = 10000
    InitialHealth = 10000
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Locomotor = SET_NORMAL Racer
End
Object Collector
  KindOf = VEHICLE HARVESTER SELECTABLE
  VisionRange = 200
  Geometry = BOX
  GeometryMajorRadius = 16
  GeometryMinorRadius = 10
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
  Locomotor = SET_NORMAL Treads
End
Object Copter
  KindOf = VEHICLE AIRCRAFT SELECTABLE
  VisionRange = 200
  Geometry = BOX
  GeometryMajorRadius = 14
  GeometryMinorRadius = 8
  GeometryHeight = 8
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Locomotor = SET_NORMAL Rotor
End
Object Man
  KindOf = INFANTRY SELECTABLE
  VisionRange = 100
  Geometry = CYLINDER
  GeometryMajorRadius = 7
  GeometryMinorRadius = 7
  GeometryHeight = 8
  GeometryIsSmall = Yes
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Locomotor = SET_NORMAL Feet
End
Object Wall
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 100
  Geometry = BOX
  GeometryMajorRadius = 200
  GeometryMinorRadius = 20
  GeometryHeight = 20
  Body = StructureBody ModuleTag_01
    MaxHealth = 5000
    InitialHealth = 5000
  End
End
Object House
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  VisionRange = 100
  Geometry = BOX
  GeometryMajorRadius = 80
  GeometryMinorRadius = 80
  GeometryHeight = 20
  Body = StructureBody ModuleTag_01
    MaxHealth = 5000
    InitialHealth = 5000
  End
End
";
const PLAYER: CommandSourceType = CommandSourceType::CMD_FROM_PLAYER;
const ME: u8 = 1;
const THERE: Real = 1000.0;
const FAST_GAMES: [(Order, u32, usize); 2] = [(FAST, 30, 1), (FAST, 60, 3)];

fn at(x: Real, y: Real) -> Coord3D {
    Coord3D { x, y, z: 0.0 }
}
/// The player 1 and his enemy, 2
fn battlefield(game: (Order, u32, usize), repairs: i32) -> Field {
    let mut f = fieldWith(2000.0, game, THINGS, repairs);
    let list = f.w.the_mut::<PlayerList>();
    list.setPlayerRelationship(1, 2, Relationship::ENEMIES);
    list.setPlayerRelationship(2, 1, Relationship::ENEMIES);
    list.setPlayerRelationship(2, 2, Relationship::ALLIES);
    let me = f.w.the::<PlayerList>().getNthPlayer(ME);
    f.w[me].m_playerType = PlayerType::PLAYER_HUMAN;
    paths::newMap(&mut f.w);
    f
}
fn build(f: &mut Field, name: &[u8], player: i32, x: Real, y: Real) -> Obj {
    let it = f.put(name, player, x, y);
    f.w.now(it, |w| Pathfinder_addObjectToPathfindMap(w, it));
    it
}
fn hide(f: &mut Field, it: Obj) {
    f.w[it].setStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED, true)
}
fn send(w: &mut Now, units: &[Obj], x: Real, y: Real) {
    AIGroup_groupMoveToPosition(w, units, &at(x, y), false, PLAYER)
}
/// Where they are, and the cells to which they go
fn places(f: &Field, units: &[Obj]) -> Vec<([u32; 3], Option<[i32; 2]>)> {
    let goal = |it: Obj| f.w[it].m_ai.map(|ai| f.w[ai].m_pathfindGoalCell).map(|cell| [cell.x, cell.y]);
    units.iter().map(|it| (f.w[*it].getPosition(), goal(*it))).map(|(at, goal)| ([at.x, at.y, at.z].map(f32::to_bits), goal)).collect()
}
fn isSeen(f: &mut Field, it: Obj) -> bool {
    let seen = [ObjectShroudStatus::OBJECTSHROUD_CLEAR, ObjectShroudStatus::OBJECTSHROUD_PARTIAL_CLEAR];
    f.w.isThere(it) && f.w.ask(|w| seen.contains(&Object_getShroudedStatus(w, it, ME)))
}

/// One tank, twelve, or a crowd of whom an order counts who goes where, across the field to the other side
fn march(game: (Order, u32, usize), repairs: i32, count: usize) -> (Field, Vec<Obj>) {
    let mut f = battlefield(game, repairs);
    let wide = if count > 12 { 9 } else { 4 };
    let tanks = (0..count).map(|i| f.put(b"Tank", 1, THERE + 30.0 * (i % wide) as Real, 300.0 + 30.0 * (i / wide) as Real)).collect();
    (f, tanks)
}

/// A wall of the enemy stands across the way, or where it ends, and nobody has been there. The tanks go on as if it did not, until they see it, and then around it.
#[test]
fn a_way_does_not_tell_of_a_building_that_nobody_has_seen() {
    for (game, count, at) in
        FAST_GAMES.into_iter().flat_map(|game| [(game, 1, 1000.0), (game, 12, 1000.0), (game, 45, 1000.0), (game, 1, 1600.0), (game, 12, 1600.0)])
    {
        let sameFor = |repairs: i32| {
            let (mut f, tanks) = march(game, repairs, count);
            let (mut without, others) = march(game, repairs, count);
            let wall = build(&mut f, b"Wall", 2, THERE, at);
            for (f, tanks) in [(&mut f, &tanks), (&mut without, &others)] {
                (0..10).for_each(|_| logic::update(&mut f.w));
                f.w.now(tanks[0], |w| send(w, tanks, THERE, 1600.0))
            }
            let mut same = 0;
            while !isSeen(&mut f, wall) && places(&f, &tanks) == places(&without, &others) {
                logic::update(&mut f.w);
                logic::update(&mut without.w);
                same += 1
            }
            let hasSeen = isSeen(&mut f, wall);
            f.until(60, "they are there", |w| tanks.iter().all(|it| w[*it].getPosition().y > 1300.0));
            (hasSeen, same)
        };
        let (hasSeen, same) = sameFor(9);
        assert!(hasSeen, "{game:?}, {count}, {at}: they knew of it after {same} steps, and had not seen it");
        assert!(same > 5 * game.1, "{game:?}, {count}, {at}: seen after {same} steps");
        assert!(!sameFor(8).0, "{game:?}, {count}, {at}: a recording from before goes on as it was")
    }
}
/// It hides, as some buildings do: the tank finds it when it is there, and goes around it and not through it.
#[test]
fn a_building_that_hides_is_found_by_whoever_walks_into_it() {
    for game in FAST_GAMES {
        let (mut f, tanks) = march(game, 9, 1);
        let wall = build(&mut f, b"Wall", 2, THERE, 1000.0);
        hide(&mut f, wall);
        (0..10).for_each(|_| logic::update(&mut f.w));
        f.w.now(tanks[0], |w| send(w, &tanks, THERE, 1600.0));
        let mut nearest = 1000.0;
        while f.w[tanks[0]].getPosition().y < 1500.0 {
            logic::update(&mut f.w);
            let at = f.w[tanks[0]].getPosition();
            if (at.x - THERE).abs() < 200.0 && at.y < 1000.0 && 1000.0 - at.y < nearest {
                nearest = 1000.0 - at.y
            }
            assert!((at.x - THERE).abs() > 200.0 || (at.y - 1000.0).abs() > 20.0, "{game:?}: it drives through it, at {at:?}");
            assert!(f.w.frame < 90 * game.1, "{game:?}: it stands at {at:?}")
        }
        assert!(nearest < 60.0, "{game:?}: it has turned aside {nearest} before it")
    }
}
/// A building has fallen behind his back, at once or by way of its rubble: as long as he does not see that, his tank goes around it.
#[test]
fn a_way_does_not_tell_that_a_building_has_fallen() {
    for (game, isRubble) in FAST_GAMES.into_iter().flat_map(|game| [(game, false), (game, true)]) {
        let begin = || {
            let (mut f, tanks) = march(game, 9, 1);
            let wall = build(&mut f, b"Wall", 2, THERE, 1000.0);
            // Somebody has seen it, and is gone.
            let scout = f.put(b"Man", 1, THERE, 950.0);
            (0..30).for_each(|_| logic::update(&mut f.w));
            f.w.now(scout, |w| TheGameLogic_destroyObject(w, scout));
            (0..3 * f.steps).for_each(|_| logic::update(&mut f.w));
            assert!(!isSeen(&mut f, wall));
            (f, tanks, wall)
        };
        let ((mut f, tanks, wall), (mut stands, others, other)) = (begin(), begin());
        if isRubble {
            f.w.now(wall, |w| Object_kill(w, wall));
            logic::update(&mut f.w);
            logic::update(&mut stands.w);
            assert!(!f.w.isThere(wall) || f.w[wall].isEffectivelyDead())
        }
        if f.w.isThere(wall) {
            f.w.now(wall, |w| TheGameLogic_destroyObject(w, wall))
        }
        for (f, tanks) in [(&mut f, &tanks), (&mut stands, &others)] {
            (0..10).for_each(|_| logic::update(&mut f.w));
            f.w.now(tanks[0], |w| send(w, tanks, THERE, 1600.0))
        }
        let mut same = 0;
        while !isSeen(&mut stands, other) {
            assert_eq!(places(&f, &tanks), places(&stands, &others), "{game:?}, step {same}");
            logic::update(&mut f.w);
            logic::update(&mut stands.w);
            same += 1
        }
        assert!(same > 5 * game.1, "{game:?}: seen after {same} steps");
        f.until(60, "it is there", |w| w[tanks[0]].getPosition().y > 1500.0)
    }
}
/// An enemy who hides beside the way, or on the place where it ends, is in nobody's way until they touch.
#[test]
fn nobody_swerves_around_who_hides() {
    for (game, place, goal) in FAST_GAMES.into_iter().flat_map(|game| [(game, (THERE + 19.0, 500.0), 1600.0), (game, (THERE + 15.0, 700.0), 700.0)]) {
        let sameFor = |repairs: i32| {
            let (mut f, tanks) = march(game, repairs, 1);
            let (mut without, others) = march(game, repairs, 1);
            let man = f.put(b"Man", 2, place.0, place.1);
            hide(&mut f, man);
            for (f, tanks) in [(&mut f, &tanks), (&mut without, &others)] {
                (0..10).for_each(|_| logic::update(&mut f.w));
                f.w.now(tanks[0], |w| send(w, tanks, THERE, goal))
            }
            (0..15 * f.steps).all(|_| {
                logic::update(&mut f.w);
                logic::update(&mut without.w);
                let apart = (*f.w[tanks[0]].getPosition() - *f.w[man].getPosition()).length();
                apart < 16.0 || places(&f, &tanks) == places(&without, &others)
            })
        };
        assert!(sameFor(9), "{game:?}, {place:?}");
        assert!(!sameFor(8), "{game:?}, {place:?}: a recording from before goes on as it was")
    }
}
/// Forty of the enemy's stand where the way ends, in the dark, and some of his helicopters hang there: whoever is sent there goes where he would go without them, until somebody sees one of them.
#[test]
fn the_end_of_a_way_does_not_tell_who_stands_there() {
    for (game, name, count) in
        FAST_GAMES.into_iter().flat_map(|game| [(game, "Tank", 1), (game, "Tank", 24), (game, "Man", 1), (game, "Collector", 1), (game, "Copter", 1)])
    {
        let sameFor = |repairs: i32| {
            let mut all = [true, false].map(|areThere| {
                let mut f = battlefield(game, repairs);
                let units: Vec<Obj> = (0..count).map(|i| f.put(name.as_bytes(), 1, THERE + 30.0 * (i % 6) as Real, 300.0 + 30.0 * (i / 6) as Real)).collect();
                let mut others: Vec<Obj> = Vec::new();
                if areThere {
                    others.extend((0..40).map(|i| f.put(b"Man", 2, THERE - 60.0 + 15.0 * (i % 8) as Real, 1570.0 + 15.0 * (i / 8) as Real)));
                    others.extend((0..6).map(|i| f.put(b"Copter", 2, THERE - 45.0 + 30.0 * (i % 3) as Real, 1585.0 + 30.0 * (i / 3) as Real)))
                }
                (0..10).for_each(|_| logic::update(&mut f.w));
                f.w.now(units[0], |w| send(w, &units, THERE, 1600.0));
                (f, units, others)
            });
            for step in 0..60 * all[0].0.steps {
                let (there, others) = (&mut all[0].0, all[0].2.clone());
                if others.iter().any(|it| isSeen(there, *it)) {
                    return (true, step);
                }
                if places(&all[0].0, &all[0].1) != places(&all[1].0, &all[1].1) {
                    return (false, step);
                }
                all.iter_mut().for_each(|(f, ..)| logic::update(&mut f.w))
            }
            panic!("{game:?}, {count} {name}: nobody comes there: {:?}", all[0].0.w[all[0].1[0]].getPosition())
        };
        let (isSame, step) = sameFor(9);
        assert!(isSame, "{game:?}, {count} {name}: they knew of them after {step} steps");
        assert!(name == "Man" || name == "Copter" || !sameFor(8).0, "{game:?}, {count} {name}: a recording from before goes on as it was")
    }
}
/// Who hides around somebody whom they attack takes no place from them: they choose theirs as if he were not there.
#[test]
fn nobody_gives_way_to_who_hides_around_a_target() {
    for game in FAST_GAMES {
        let sameFor = |repairs: i32| {
            let mut all = [true, false].map(|areThere| {
                let (mut f, tanks) = march(game, repairs, 12);
                // One of his own sees it for them.
                f.put(b"Man", 1, THERE, 1180.0);
                let target = build(&mut f, b"Wall", 2, THERE, 1100.0);
                let hidden: Vec<Obj> = if areThere {
                    (0..112).map(|i| f.put(b"Man", 2, THERE - 120.0 + 16.0 * (i % 16) as Real, 730.0 + 16.0 * (i / 16) as Real)).collect()
                } else {
                    Vec::new()
                };
                hidden.iter().for_each(|it| hide(&mut f, *it));
                (0..10).for_each(|_| logic::update(&mut f.w));
                f.w.now(tanks[0], |w| AIGroup_groupAttackObject(w, &tanks, target, NO_MAX_SHOTS_LIMIT, PLAYER));
                (f, tanks, hidden)
            });
            for step in 0..30 * all[0].0.steps {
                let (f, tanks, hidden) = &all[0];
                let areNear = |a: Obj, b: Obj| (*f.w[a].getPosition() - *f.w[b].getPosition()).length() < 20.0;
                if tanks.iter().any(|a| hidden.iter().any(|b| areNear(*a, *b))) {
                    return (true, step);
                }
                if places(f, tanks) != places(&all[1].0, &all[1].1) {
                    return (false, step);
                }
                all.iter_mut().for_each(|(f, ..)| logic::update(&mut f.w))
            }
            (true, -1)
        };
        let (isSame, step) = sameFor(9);
        assert!(isSame, "{game:?}: they knew of them after {step} steps");
        assert!(!sameFor(8).0, "{game:?}: a recording from before goes on as it was")
    }
}
/// Who comes out of the middle of a house to where others stand already gets a place beside them, as before: that it is closed around him does not mean that no way leads there.
#[test]
fn who_leaves_a_house_gets_a_place_of_his_own() {
    for game in FAST_GAMES {
        let placeFor = |repairs: i32| {
            let mut f = battlefield(game, repairs);
            build(&mut f, b"House", 1, THERE, 600.0);
            let others: Vec<Obj> = (0..25).map(|i| f.put(b"Tank", 1, THERE - 50.0 + 25.0 * (i % 5) as Real, 850.0 + 25.0 * (i / 5) as Real)).collect();
            // The ground is there once somebody has asked for a way.
            let first = f.put(b"Tank", 1, THERE, 300.0);
            f.w.now(first, |w| send(w, &[first], THERE, 400.0));
            (0..10).for_each(|_| logic::update(&mut f.w));
            let tank = f.put(b"Tank", 1, THERE, 600.0);
            let mut place = at(THERE, 900.0);
            let isFound = f.w.now(tank, |w| {
                let set = AIUpdateInterface::getLocomotorSet(w, w.mine(w[tank].m_ai.unwrap()));
                Pathfinder_adjustToPossibleDestination(w, set, &mut place)
            });
            let isNear = |it: &Obj| (*f.w[*it].getPosition() - place).length() < 20.0;
            assert!(isFound && !others.iter().any(isNear), "{game:?}, {repairs}: {place:?}, where somebody stands");
            place
        };
        assert_eq!(placeFor(9), placeFor(8), "{game:?}")
    }
}
/// The one whom he is after runs off into the dark, and turns to the left there or to the right: his tank does not know it.
#[test]
fn who_has_lost_somebody_from_sight_does_not_know_where_he_turns() {
    for game in FAST_GAMES {
        let sameFor = |repairs: i32| {
            let begin = |side: Real| {
                let (mut f, tanks) = march(game, repairs, 1);
                let runner = f.put(b"Runner", 2, THERE, 430.0);
                (0..5).for_each(|_| logic::update(&mut f.w));
                f.w.now(tanks[0], |w| AIGroup_groupAttackObject(w, &tanks, runner, NO_MAX_SHOTS_LIMIT, PLAYER));
                f.w.now(runner, |w| send(w, &[runner], THERE, 1100.0));
                (f, tanks, runner, THERE + side)
            };
            let (mut all, mut hasTurned, mut same) = ([begin(-800.0), begin(800.0)], false, 0);
            for _ in 0..30 * all[0].0.steps {
                all.iter_mut().for_each(|(f, ..)| logic::update(&mut f.w));
                let areSeen = all.each_mut().map(|(f, _, runner, _)| isSeen(f, *runner));
                if !hasTurned && all.iter().all(|(f, _, runner, _)| f.w[*runner].getPosition().y > 1000.0) {
                    assert_eq!(areSeen, [false; 2], "{game:?}");
                    all.iter_mut().for_each(|(f, _, runner, side)| f.w.now(*runner, |w| send(w, &[*runner], *side, 1100.0)));
                    hasTurned = true
                }
                if hasTurned && areSeen.contains(&true) || places(&all[0].0, &all[0].1) != places(&all[1].0, &all[1].1) {
                    break;
                }
                same += hasTurned as i32
            }
            same
        };
        let (now, before) = (sameFor(9), sameFor(8));
        assert!(now > 10 * game.1 as i32, "{game:?}: the same for {now} steps after he has turned");
        assert!(before < 10 * game.1 as i32, "{game:?}: a recording from before goes on as it was, {before}")
    }
}
/// Whoever takes over the state while his people do not know of something goes on as all others.
#[test]
fn who_comes_late_knows_as_little() {
    let begin = |threads| {
        let (mut f, tanks) = march((FAST, 30, threads), 9, 12);
        let walls = [900.0, 1200.0].map(|y| build(&mut f, b"Wall", 2, THERE, y));
        (0..10).for_each(|_| logic::update(&mut f.w));
        f.w.now(tanks[0], |w| send(w, &tanks, THERE, 1600.0));
        (f, walls)
    };
    let (mut first, walls) = begin(3);
    (0..60).for_each(|_| logic::update(&mut first.w));
    // One of them falls in this frame, and who knows of it is not settled yet.
    first.w.now(walls[1], |w| TheGameLogic_destroyObject(w, walls[1]));
    let mut bytes = Vec::new();
    first.w.put_state(&mut bytes);
    let (mut late, _) = begin(1);
    late.w.take_state(&mut &bytes[..]).unwrap();
    for frame in 0..600 {
        logic::update(&mut first.w);
        logic::update(&mut late.w);
        let (a, b) = (first.w.sums(), late.w.sums());
        let other: Vec<_> = a.iter().zip(&b).filter(|(a, b)| a != b).map(|(a, _)| a.0).collect();
        assert!(other.is_empty(), "frame {frame} after the state was handed over: {other:?}")
    }
}
