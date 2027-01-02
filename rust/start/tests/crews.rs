//! How a computer player of the level Brutal leads a group that reaches farther than those before it and is faster, and who rides in what (crates/computer, crews.rs and rides.rs). Both are switched off in every match, so these tests switch them on.

use enums::*;
use files::FileSystem;
use math::basetype::Coord3D;
use object::*;
use start::{GameInfo, startNewGame};
use std::sync::{Arc, Once};
use threads::Threads;
use world::{Idx, Order, World};

mod written;
use written::*;

/// A car with seats for men who shoot out of it, such a man, and a tank that is slower and does not reach as far as he does
const KINDS: &str = "
Locomotor Drives
  Surfaces = GROUND
  Speed = 60
  TurnRate = 360
  Acceleration = 200
  Braking = 200
  Appearance = TREADS
End
Locomotor Crawls
  Surfaces = GROUND
  Speed = 30
  TurnRate = 360
  Acceleration = 200
  Braking = 200
  Appearance = TREADS
End
Locomotor Walks
  Surfaces = GROUND
  Speed = 30
  TurnRate = 360
  Acceleration = 200
  Braking = 200
  Appearance = TWO_LEGS
End
Weapon Rocket
  PrimaryDamage = 8
  AttackRange = 200
  DamageType = EXPLOSION
  WeaponSpeed = 999999
  DelayBetweenShots = 1000
End
Weapon Cannon
  PrimaryDamage = 25
  AttackRange = 140
  DamageType = EXPLOSION
  WeaponSpeed = 999999
  DelayBetweenShots = 1000
End
Object Rocketman
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  BuildCost = 300
  TransportSlotCount = 1
  VisionRange = 400
  ShroudClearingRange = 400
  Geometry = CYLINDER
  GeometryMajorRadius = 5
  GeometryHeight = 10
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Rocket
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = AIUpdateInterface ModuleTag_02
    AutoAcquireEnemiesWhenIdle = Yes
  End
  Locomotor = SET_NORMAL Walks
  Behavior = PhysicsBehavior ModuleTag_03
    Mass = 5
  End
End
Object Car
  KindOf = VEHICLE SELECTABLE CAN_ATTACK TRANSPORT
  BuildCost = 700
  VisionRange = 150
  ShroudClearingRange = 400
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = TransportAIUpdate ModuleTag_02
    AutoAcquireEnemiesWhenIdle = Yes
  End
  Locomotor = SET_NORMAL Drives
  Behavior = PhysicsBehavior ModuleTag_03
    Mass = 50
  End
  Behavior = TransportContain ModuleTag_04
    Slots = 4
    PassengersAllowedToFire = Yes
    AllowInsideKindOf = INFANTRY
  End
End
Object Tank
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  BuildCost = 600
  VisionRange = 400
  ShroudClearingRange = 400
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 10
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Cannon
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = AIUpdateInterface ModuleTag_02
    AutoAcquireEnemiesWhenIdle = Yes
  End
  Locomotor = SET_NORMAL Crawls
  Behavior = PhysicsBehavior ModuleTag_03
    Mass = 50
  End
End
";
fn begin() -> (World, [Idx<Player>; 2]) {
    static WAYS: Once = Once::new();
    WAYS.call_once(|| computer::tryWays("HAND:1,LEAVES:1,RIDE:1").unwrap());
    let mut files = FileSystem::default();
    files.mount(b"Maps\\field", Arc::new(OneFile("field.map", map(true))));
    let mut rules = Rules::default();
    rules.TheGlobalData.m_partitionCellSize = 40.0;
    INI::new(THINGS.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    INI::new(KINDS.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    let mut game = GameInfo::parse("US=1;O=N;M=07maps/field;MC=0;MS=0;SD=5;C=100;SR=0;SC=5000;S=CB,-1,-1,0,-1:CE,-1,-1,1,-1:X:X:X:X:X:X:;", &rules)
        .expect("a line of settings");
    let (w, _) = startNewGame(rules, &files, &mut game, Order::Fast(1), 30, Arc::new(Threads::new(1))).unwrap();
    let at = |place: i32| {
        let is = |player: &&Idx<Player>| w[**player].m_isPlayableSide && w[**player].m_mpStartIndex == place;
        *w.the::<PlayerList>().m_players.iter().find(is).expect("somebody at this place")
    };
    let all = [at(game.m_slot[0].m_startPos), at(game.m_slot[1].m_startPos)];
    (w, all)
}
fn put(w: &mut World, whose: Idx<Player>, name: &[u8], at: Coord3D) -> Obj {
    w.now(whose, |w| {
        let kind = w.rules::<Rules>().TheThingFactory.iter().find(|(_, it)| *it.m_nameString == *name).map(|it| it.0).expect("a kind");
        let team = w[whose].m_defaultTeam;
        let it = TheThingFactory_newObject(w, kind, team);
        setPosition(&mut w.be(it), &at);
        it
    })
}

/// It drives back as the tank comes, so the men in it shoot and are not shot at.
#[test]
fn a_car_full_of_men_who_reach_farther_keeps_away_from_a_tank_and_shoots() {
    let (mut w, [brutal, other]) = begin();
    for _ in 0..30 {
        logic::update(&mut w)
    }
    let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
    let place = Coord3D { x: home.x + 1800.0, y: home.y + 1000.0, ..home };
    let car = put(&mut w, brutal, b"Car", place);
    for _ in 0..3 {
        let man = put(&mut w, brutal, b"Rocketman", place);
        w.now(brutal, |w| ContainModuleInterface::addToContain(w, w[car].m_contain.expect("seats"), man))
    }
    // Another one goes to look around.
    put(&mut w, brutal, b"Rocketman", home);
    let tank = put(&mut w, other, b"Tank", Coord3D { x: place.x + 320.0, ..place });
    let (ids, mut nearest) = (w.now(brutal, |w| [car, tank].map(|it| w.getID(it))), 1000.0);
    for second in 0..60 {
        for _ in 0..30 {
            logic::update(&mut w)
        }
        let [car, tank] = w.now(brutal, |w| ids.map(|id| w.findObjectByID(id).filter(|it| !w[*it].isEffectivelyDead())));
        let car = car.unwrap_or_else(|| panic!("the car is gone after {second} seconds"));
        let Some(tank) = tank else {
            // The cannon reaches 140 from rim to rim, and each of them is 10 wide to every side.
            assert!(nearest > 160.0, "it went as near as {nearest}, where the tank reaches it");
            let body = w.now(brutal, |w| Object::getActiveBody(w, car)).expect("a body");
            return assert_eq!(w[body].m_currentHealth, 100.0, "the car was hit");
        };
        let (a, b) = (*w[car].getPosition(), *w[tank].getPosition());
        let far = ((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)).sqrt();
        if far < nearest {
            nearest = far
        }
        // He comes for the car.
        if second % 3 == 0 {
            w.now(other, |w| AIGroup_groupAttackMoveToPosition(w, &[tank], &a, i32::MAX, CommandSourceType::CMD_FROM_AI))
        }
    }
    panic!("the tank lives, and the nearest that they came was {nearest}")
}

/// Men at home get into a car and stay in it. Out of one that is nearly gone they get, and as long as nobody can repair it they stay out.
#[test]
fn men_ride_in_a_car_but_not_in_one_that_is_nearly_gone() {
    let (mut w, [brutal, _]) = begin();
    for _ in 0..30 {
        logic::update(&mut w)
    }
    let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
    let near = |x: f32| Coord3D { x: home.x + 100.0 + x, y: home.y + 100.0, ..home };
    let car = put(&mut w, brutal, b"Car", near(0.0));
    // One of them goes to look around.
    for i in 1..6 {
        put(&mut w, brutal, b"Rocketman", near(20.0 * i as f32));
    }
    let inside = |w: &mut World| w.now(brutal, |w| ContainModuleInterface::getContainedItemsList(w, w[car].m_contain.expect("seats")).len());
    let mut most = 0;
    for second in 0..40 {
        for _ in 0..30 {
            logic::update(&mut w)
        }
        let now = inside(&mut w);
        assert!(now >= most, "somebody got out after {second} seconds");
        most = now
    }
    assert_eq!(most, 4, "all seats are taken");
    let body = w.now(brutal, |w| Object::getActiveBody(w, car)).expect("a body");
    w.now(brutal, |w| w[body].m_currentHealth = 20.0);
    let mut empty = 0;
    for second in 0..40 {
        for _ in 0..30 {
            logic::update(&mut w)
        }
        empty = if inside(&mut w) == 0 { empty + 1 } else { 0 };
        assert!(second < 10 || empty > 0, "somebody sits in it again after {second} seconds")
    }
}
