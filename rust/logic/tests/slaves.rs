//! Who belongs to a building or a vehicle that has made him: he stays near it, is made again when he is lost, and goes with it. With things that are made up here, in both orders.

#![allow(clippy::unwrap_used)]

use enums::*;
use math::basetype::Coord3D;
use object::*;
use std::sync::Arc;
use threads::Threads;
use weapons::ObjectWeapons;
use world::{Order, World};

const FAST: Order = Order::Fast(1);
const SECOND: i32 = 30;
/// The order, and how many steps a second has. Times in here are in the original's 30.
const GAMES: [(Order, u32); 3] = [(Order::Exact, 30), (FAST, 30), (FAST, 60)];
const GAME: &str = "
GameData
  Gravity = -64
  PartitionCellSize = 40
End
Locomotor Legs
  Surfaces = GROUND
  Speed = 40
  TurnRate = 360
  Acceleration = 300
  Braking = 300
  Appearance = TWO_LEGS
  StickToGround = Yes
End
Weapon Gun
  PrimaryDamage = 20
  PrimaryDamageRadius = 0
  AttackRange = 300
  DamageType = SMALL_ARMS
  DeathType = NORMAL
  WeaponSpeed = 999999
  DelayBetweenShots = 500
  ClipSize = 0
End
Object Site
  KindOf = STRUCTURE IMMOBILE SPAWNS_ARE_THE_WEAPONS
  Body = ActiveBody Tag_1
    MaxHealth = 500
    InitialHealth = 500
  End
  Behavior = DefaultProductionExitUpdate Tag_2
    UnitCreatePoint = X:0 Y:0 Z:0
    NaturalRallyPoint = X:30 Y:0 Z:0
  End
  Behavior = SpawnBehavior Tag_3
    SpawnNumber = 2
    SpawnReplaceDelay = 4000
    SpawnTemplateName = Guard
    SpawnedRequireSpawner = Yes
  End
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 10
End
Object Target
  KindOf = VEHICLE SELECTABLE
  Body = ActiveBody Tag_1
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 10
End
Object Guard
  KindOf = INFANTRY SELECTABLE CAN_ATTACK
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Gun
  End
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Behavior = SlavedUpdate Tag_4
    GuardMaxRange = 60
    GuardWanderRange = 20
  End
  Locomotor = SET_NORMAL Legs
  Geometry = CYLINDER
  GeometryIsSmall = Yes
  GeometryMajorRadius = 3
  GeometryHeight = 5
End
Object Master
  KindOf = VEHICLE
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Locomotor = SET_NORMAL Legs
  Geometry = CYLINDER
  GeometryIsSmall = Yes
  GeometryMajorRadius = 5
  GeometryHeight = 5
End
Object Drone
  KindOf = VEHICLE DRONE
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Behavior = SlavedUpdate Tag_4
    GuardMaxRange = 60
    RepairRatePerSecond = 10
    RepairWhenBelowHealth% = 70
    RepairRange = 5
    RepairMinReadyTime = 200
    RepairMaxReadyTime = 400
    RepairMinWeldTime = 1000
    RepairMaxWeldTime = 2000
  End
  Locomotor = SET_NORMAL Legs
  Geometry = CYLINDER
  GeometryIsSmall = Yes
  GeometryMajorRadius = 3
  GeometryHeight = 5
End
Object OneOfMany
  KindOf = INFANTRY
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Behavior = MobMemberSlavedUpdate Tag_4
    MustCatchUpRadius = 2000
  End
  Locomotor = SET_NORMAL Legs
  Geometry = CYLINDER
  GeometryIsSmall = Yes
  GeometryMajorRadius = 3
  GeometryHeight = 5
End
";

fn world((order, steps): (Order, u32)) -> World {
    let mut rules = Rules::default();
    let site = &GAME[GAME.find("Object Site").unwrap()..GAME.find("Object Target").unwrap()];
    let mut text = [GAME, &site.replace("Site", "Tunnel").replace(" SPAWNS_ARE_THE_WEAPONS", "")].concat().into_bytes();
    INI::ready(&mut text);
    INI::new(&text, b"game", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    logic::begin(order, 7, Arc::new(rules.finish(steps)), 3, Arc::new(Threads::new(if order == FAST { 3 } else { 1 })))
}
fn put(w: &mut World, name: &str, x: Real, y: Real) -> Obj {
    let rules = w.rules::<Rules>();
    let template = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name.as_bytes()).unwrap());
    let team = w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
    w.now_nobody(|w| {
        let it = TheThingFactory_newObject(w, template, team);
        setPosition(&mut w.be(it), &Coord3D { x, y, z: 0.0 });
        it
    })
}
fn steps(w: &mut World, count: i32) {
    (0..count * w.steps() as i32 / SECOND).for_each(|_| logic::update(w))
}
fn all(w: &World, name: &str) -> Vec<Obj> {
    let rules = w.rules::<Rules>();
    let isIt = |it: &Obj| rules.TheThingFactory[w[*it].m_template].m_nameString[..] == *name.as_bytes() && !w[*it].isEffectivelyDead();
    w.all::<Object>().filter(isIt).collect()
}
fn away(w: &World, a: Obj, b: Obj) -> Real {
    (*w[a].getPosition() - *w[b].getPosition()).length()
}

/// A site has two guards from the start. They stay near it, nobody can select them, whoever is lost is there again after some seconds, and when the site falls they fall. So has a tunnel, though they are not its weapons.
#[test]
fn guards_belong_to_their_site() {
    for (order, name) in GAMES.iter().flat_map(|order| ["Site", "Tunnel"].map(|name| (*order, name))) {
        let mut w = world(order);
        let site = put(&mut w, name, 0.0, 0.0);
        steps(&mut w, 10 * SECOND);
        let guards = all(&w, "Guard");
        assert_eq!(guards.len(), 2, "{order:?}");
        for guard in &guards {
            assert!(
                away(&w, *guard, site) < 130.0 && w[*guard].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE),
                "{order:?}: {:?}",
                w[*guard].getPosition()
            )
        }
        w.now(guards[0], |w| {
            Object_kill(w, guards[0]);
            TheGameLogic_destroyObject(w, guards[0])
        });
        steps(&mut w, 3 * SECOND);
        assert_eq!(all(&w, "Guard").len(), 1, "{order:?}");
        steps(&mut w, 2 * SECOND);
        assert_eq!(all(&w, "Guard").len(), 2, "{order:?}");
        w.now(site, |w| Object_kill(w, site));
        assert_eq!(all(&w, "Guard").len(), 0, "{order:?}")
    }
}

/// A drone goes to its master when he is badly hurt and repairs him, with pauses; and when he has gone it can do nothing any more.
#[test]
fn a_drone_repairs_its_master() {
    for order in GAMES {
        let mut w = world(order);
        let (master, drone) = (put(&mut w, "Master", 0.0, 0.0), put(&mut w, "Drone", 50.0, 0.0));
        w.now(drone, |w| {
            let slaved = Object::getSlavedUpdate(w, drone).unwrap();
            SlavedUpdateInterface::onEnslave(w, slaved, master);
            let body = Object::getActiveBody(w, master).unwrap();
            w[body].m_currentHealth = 50.0
        });
        let health = |w: &World| w[w.down::<_, ActiveBody>(w[master].m_body.unwrap()).unwrap()].m_currentHealth;
        steps(&mut w, 2 * SECOND);
        assert!(health(&w) < 60.0, "{order:?}: {}", health(&w));
        steps(&mut w, 12 * SECOND);
        assert!(health(&w) == 100.0 && away(&w, drone, master) < 130.0, "{order:?}: {} {}", health(&w), away(&w, drone, master));
        w.now(master, |w| TheGameLogic_destroyObject(w, master));
        steps(&mut w, SECOND);
        assert!(w[drone].isDisabledByType(DisabledType::DISABLED_UNMANNED), "{order:?}")
    }
}

/// The original asks at each thought of one of a mob how far he and his master still have to go, also when he is near. A way counts that: whoever stands or creeps gets the same answer so many times (Path::m_cpopCountdown), and then a new one.
#[test]
fn one_of_a_mob_asks_each_time_how_far_it_is() {
    let mut w = world(GAMES[0]);
    // He stands before his master, who has a way and cannot go.
    let (master, one) = (put(&mut w, "Master", 0.0, 0.0), put(&mut w, "OneOfMany", 10.0, 0.0));
    w.now(one, |w| {
        let slaved = Object::getSlavedUpdate(w, one).unwrap();
        SlavedUpdateInterface::onEnslave(w, slaved, master)
    });
    w.now_nobody(|w| AIGroup_groupMoveToPosition(w, &[master], &Coord3D { x: 500.0, y: 0.0, z: 0.0 }, false, CommandSourceType::CMD_FROM_PLAYER));
    let path = w[w[master].m_ai.unwrap()].m_path.unwrap();
    let mut left = |count: i32| {
        steps(&mut w, count);
        w.now_nobody(|w| w[path].m_cpopCountdown)
    };
    let mut before = left(5);
    // He himself twice in each step, and the other one each 16.
    let asked = (0..64).map(|_| {
        let now = left(1);
        (std::mem::replace(&mut before, now) - now).rem_euclid(21)
    });
    assert_eq!(asked.filter(|count| *count == 3).count(), 4)
}

/// The player selects the site and not its guards: what he orders it to attack they shoot at, and when it shall stop they stop.
#[test]
fn guards_hear_what_their_site_is_told() {
    for order in GAMES {
        let mut w = world(order);
        let (site, target) = (put(&mut w, "Site", 0.0, 0.0), put(&mut w, "Target", 150.0, 0.0));
        let health = |w: &World| w[w.down::<_, ActiveBody>(w[target].m_body.unwrap()).unwrap()].m_currentHealth;
        steps(&mut w, 3 * SECOND);
        assert!(w.ask(|w| Object::isAbleToAttack(w, site)) && health(&w) == 1000.0, "{order:?}");
        w.now_nobody(|w| AIGroup_groupForceAttackObject(w, &[site], target, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_PLAYER));
        steps(&mut w, 5 * SECOND);
        let before = health(&w);
        assert!(before < 900.0, "{order:?}: {before}");
        w.now_nobody(|w| AIGroup_groupIdle(w, &[site], CommandSourceType::CMD_FROM_PLAYER));
        steps(&mut w, SECOND);
        let before = health(&w);
        steps(&mut w, 3 * SECOND);
        assert_eq!(health(&w), before, "{order:?}")
    }
}
