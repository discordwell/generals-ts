//! Ways around what stands there, in a small world of our own: a flat map of a hundred by a hundred cells with houses on it.

use ai::AIUpdateInterfaceMembers;
use bitflags::KindOfMaskType;
use economy::QueueProductionExitUpdate;
use enums::*;
use math::basetype::{Coord3D, PI, Region3D};
use object::*;
use powers::{SpecialAbility, SpecialAbilityUpdate};
use std::sync::Arc;
use threads::Threads;
use world::{Class, Order, World};

const FAST: Order = Order::Fast(1);
const SIZE: Real = 1000.0;

fn at(x: Real, y: Real) -> Coord3D {
    Coord3D { x, y, z: 0.0 }
}
struct Field {
    w: World,
    tank: ThingTemplateRef,
    man: ThingTemplateRef,
    house: ThingTemplateRef,
    teams: [Idx<Team>; 2],
}
fn field(order: Order, threads: usize) -> Field {
    let mut rules = Rules { TheGlobalData: GlobalData { m_gravity: -1.0, ..Default::default() }, ..Default::default() };
    let mut thing = |name: &str, kind: KindOfType, speed: Real, geometry: GeometryInfo, crusher: u8| {
        let appearance = if kind == KindOfType::KINDOF_VEHICLE { LocomotorAppearance::LOCO_TREADS } else { LocomotorAppearance::LOCO_LEGS_TWO };
        let loco = LocomotorTemplate {
            m_surfaces: LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32,
            m_appearance: appearance,
            m_maxSpeed: speed,
            m_maxSpeedDamaged: speed,
            m_acceleration: 0.5,
            m_accelerationDamaged: 0.5,
            m_braking: 0.5,
            m_maxTurnRate: 0.2,
            m_maxTurnRateDamaged: 0.2,
            m_closeEnoughDist: 1.0,
            ..Default::default()
        };
        let loco = [&format!("{name} goes"), "BasicHumanLocomotor"]
            .map(|name| rules.TheLocomotorStore.put(rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), loco.clone(), false))[0];
        let datas = &mut rules.moduleDatas;
        let ai = AIUpdateModuleData { m_locomotorTemplates: vec![(LocomotorSetType::LOCOMOTORSET_NORMAL, vec![loco])], ..Default::default() };
        let body = ActiveBodyModuleData { m_maxHealth: 100.0, m_initialHealth: 100.0, ..Default::default() };
        let physics = PhysicsBehaviorModuleData { m_mass: 5.0, ..Default::default() };
        let mut m_behaviorModuleInfo = vec![ModuleInfo { class: ActiveBody::NUMBER, data: datas.add(body), ..Default::default() }];
        if kind == KindOfType::KINDOF_INFANTRY {
            // Something that he does to others from afar
            let power = SpecialPowerTemplate {
                m_name: "aims".into(),
                m_id: 1,
                m_type: SpecialPowerType::SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES,
                ..Default::default()
            };
            let m_specialPowerTemplate = rules.TheSpecialPowerStore.put(rules.TheNameKeyGenerator.nameToKey(b"aims"), power, false);
            let base = SpecialPowerModuleData { m_specialPowerTemplate, m_updateModuleStartsAttack: true, ..Default::default() };
            let aims = SpecialAbilityUpdateModuleData {
                m_specialPowerTemplate,
                m_startAbilityRange: 400.0,
                m_abilityAbortRange: 500.0,
                m_preparationFrames: 60,
                ..Default::default()
            };
            m_behaviorModuleInfo.push(ModuleInfo {
                class: SpecialAbility::NUMBER,
                data: datas.add(SpecialAbilityModuleData { base, ..Default::default() }),
                ..Default::default()
            });
            m_behaviorModuleInfo.push(ModuleInfo { class: SpecialAbilityUpdate::NUMBER, data: datas.add(aims), ..Default::default() })
        }
        if speed > 0.0 {
            m_behaviorModuleInfo.push(ModuleInfo { class: PhysicsBehavior::NUMBER, data: datas.add(physics), ..Default::default() });
            m_behaviorModuleInfo.push(ModuleInfo { class: AIUpdateInterface::NUMBER, data: datas.add(ai), ..Default::default() });
            m_behaviorModuleInfo.push(ModuleInfo { class: ai::SlavedUpdate::NUMBER, data: datas.add(SlavedUpdateModuleData::default()), ..Default::default() })
        } else {
            let door = QueueProductionExitUpdateModuleData::default();
            m_behaviorModuleInfo.push(ModuleInfo { class: QueueProductionExitUpdate::NUMBER, data: datas.add(door), ..Default::default() })
        }
        let kinds = if speed > 0.0 {
            KindOfMaskType::of([kind, KindOfType::KINDOF_ATTACK_NEEDS_LINE_OF_SIGHT])
        } else {
            KindOfMaskType::of([kind, KindOfType::KINDOF_IMMOBILE])
        };
        let template = ThingTemplate { m_kindof: kinds, m_behaviorModuleInfo, m_geometryInfo: geometry, m_crusherLevel: crusher, ..Default::default() };
        rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), template, false)
    };
    let shape = |kind, major, minor| GeometryInfo::new(kind, false, 10.0, major, minor);
    let tank = thing("tank", KindOfType::KINDOF_VEHICLE, 2.0, shape(GeometryType::GEOMETRY_BOX, 10.0, 8.0), 1);
    let man = thing("man", KindOfType::KINDOF_INFANTRY, 1.5, shape(GeometryType::GEOMETRY_CYLINDER, 4.0, 4.0), 0);
    let house = thing("house", KindOfType::KINDOF_STRUCTURE, 0.0, shape(GeometryType::GEOMETRY_BOX, 150.0, 20.0), 0);
    let mut w = logic::begin(order, 7, Arc::new(rules), 2, Arc::new(Threads::new(threads)));
    let extent = |_: &W| Region3D { lo: at(0.0, 0.0), hi: at(SIZE, SIZE) };
    slots::TerrainLogic_getExtent.fill(extent);
    slots::TerrainLogic_getMaximumPathfindExtent.fill(extent);
    paths::newMap(&mut w);
    let teams = [0, 1].map(|player| w[w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam.unwrap());
    Field { w, tank, man, house, teams }
}
impl Field {
    fn put(&mut self, template: ThingTemplateRef, team: usize, x: Real, y: Real) -> Obj {
        let team = self.teams[team];
        self.w.now(Obj::default(), |w| {
            let it = TheThingFactory_newObject(w, template, Some(team));
            setPosition(&mut w.be(it), &at(x, y));
            Pathfinder_addObjectToPathfindMap(w, it);
            it
        })
    }
    fn send(&mut self, it: Obj, x: Real, y: Real) {
        self.w.now(it, |w| {
            let ai = w.mine(w[it].m_ai.unwrap());
            AIUpdateInterface::aiMoveToPosition(w, ai, &at(x, y), CommandSourceType::CMD_FROM_PLAYER)
        })
    }
    fn pos(&self, it: Obj) -> Coord3D {
        *self.w[it].getPosition()
    }
    fn away(&self, it: Obj, x: Real, y: Real) -> Real {
        (self.pos(it) - at(x, y)).length()
    }
}

/// Between a unit and its goal stands a house three hundred wide. It goes around it, never through it, and no farther than it has to.
#[test]
fn it_goes_around_a_house() {
    for order in [Order::Exact, FAST] {
        for isTank in [true, false] {
            let mut f = field(order, 1);
            let template = if isTank { f.tank } else { f.man };
            let it = f.put(template, 0, 500.0, 300.0);
            f.put(f.house, 0, 500.0, 500.0);
            f.send(it, 500.0, 700.0);
            let mut gone = 0.0;
            for _ in 0..900 {
                let before = f.pos(it);
                logic::update(&mut f.w);
                let pos = f.pos(it);
                gone += (pos - before).length();
                assert!((pos.x - 500.0).abs() > 150.0 || (pos.y - 500.0).abs() > 20.0, "{order:?}: in the house at {pos:?}")
            }
            assert!(f.away(it, 500.0, 700.0) < 15.0, "{order:?}: stands at {:?}", f.pos(it));
            // The straight line has 400, the way over the corners 500.
            assert!(gone > 490.0 && gone < 600.0, "{order:?}: went {gone}")
        }
    }
}

/// When the house goes the straight line is open again.
#[test]
fn a_house_that_goes_is_in_nobodys_way() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        let it = f.put(f.man, 0, 500.0, 300.0);
        let house = f.put(f.house, 0, 500.0, 500.0);
        (0..30).for_each(|_| logic::update(&mut f.w));
        f.w.now(house, |w| Pathfinder_removeObjectFromPathfindMap(w, house));
        f.send(it, 500.0, 700.0);
        for _ in 0..400 {
            logic::update(&mut f.w);
            assert!((f.pos(it).x - 500.0).abs() < 15.0, "{order:?}: at {:?}", f.pos(it))
        }
        assert!(f.away(it, 500.0, 700.0) < 15.0)
    }
}

/// A closed fault: a formation that is sent along waypoints came there as a heap, and was none any more.
#[test]
fn a_formation_keeps_its_shape_along_waypoints() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        let man = f.man;
        let men = [(300.0, 300.0), (380.0, 300.0), (300.0, 360.0)].map(|(x, y)| f.put(man, 0, x, y));
        f.w.now(men[0], |w| AIGroup_groupCreateFormation(w, &men, CommandSourceType::CMD_FROM_PLAYER));
        for (x, y) in [(500.0, 600.0), (700.0, 400.0)] {
            f.w.now(men[0], |w| AIGroup_groupMoveToPosition(w, &men, &at(x, y), true, CommandSourceType::CMD_FROM_PLAYER))
        }
        (0..900).for_each(|_| logic::update(&mut f.w));
        let apart = [1, 2].map(|i| f.pos(men[i]) - f.pos(men[0]));
        let keeps = (apart[0] - at(80.0, 0.0)).length() < 12.0 && (apart[1] - at(0.0, 60.0)).length() < 12.0;
        assert!((f.pos(men[0]) - at(690.0, 390.0)).length() < 40.0 && keeps == (order == FAST), "{order:?}: {:?}, {apart:?}", f.pos(men[0]));
        assert_eq!(f.w[men[0]].m_formationID != FormationID::NO_FORMATION_ID, order == FAST)
    }
}

/// Whoever has his place in a formation runs no faster than the slowest of it when they scatter.
#[test]
fn nobody_of_a_formation_runs_ahead_of_the_slowest() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        let both = [(f.man, 300.0), (f.tank, 380.0)].map(|(kind, x)| f.put(kind, 0, x, 300.0));
        f.w.now(both[0], |w| AIGroup_groupCreateFormation(w, &both, CommandSourceType::CMD_FROM_PLAYER));
        f.w.now(both[0], |w| AIGroup_groupScatter(w, &both, CommandSourceType::CMD_FROM_PLAYER));
        logic::update(&mut f.w);
        let [man, tank] = both.map(|it| f.w[f.w[it].m_ai.unwrap()].m_desiredSpeed);
        assert!(man == tank && man < 1000.0, "{order:?}: {man} and {tank}")
    }
}

/// Those whom a building lets out can be sent only to where somebody gets on foot, and not into another house.
#[test]
fn a_rally_point_is_where_one_can_get() {
    let mut f = field(Order::Exact, 1);
    let (house, _) = (f.put(f.house, 0, 500.0, 300.0), f.put(f.house, 0, 500.0, 500.0));
    (0..30).for_each(|_| logic::update(&mut f.w));
    let door = f.w.ask(|w| Object::findModule::<QueueProductionExitUpdate>(w, house)).unwrap();
    let mut rally = |x: Real, y: Real| {
        f.w.now(house, |w| Object_setRallyPoint(w, house, &at(x, y)));
        f.w[door].m_rallyPointExists.then(|| f.w[door].m_rallyPoint)
    };
    assert_eq!(rally(450.0, 500.0), None);
    assert_eq!(rally(450.0, 600.0), Some(at(450.0, 600.0)));
    assert_eq!(rally(450.0, 500.0), Some(at(450.0, 600.0)))
}

/// A house is put up where somebody has his way already. In Optimized he looks for another one and does not walk into it.
#[test]
fn a_house_that_comes_is_gone_around() {
    let mut f = field(FAST, 1);
    let it = f.put(f.man, 0, 500.0, 300.0);
    f.send(it, 500.0, 700.0);
    (0..30).for_each(|_| logic::update(&mut f.w));
    assert!((f.pos(it).x - 500.0).abs() < 15.0 && f.pos(it).y < 400.0, "at {:?}", f.pos(it));
    f.put(f.house, 0, 500.0, 500.0);
    for _ in 0..900 {
        logic::update(&mut f.w);
        let pos = f.pos(it);
        assert!((pos.x - 500.0).abs() > 150.0 || (pos.y - 500.0).abs() > 20.0, "in the house at {pos:?}")
    }
    assert!(f.away(it, 500.0, 700.0) < 15.0, "stands at {:?}", f.pos(it))
}

/// A tank stands in the only gap between two houses. One of its own side wants through: it makes way, and both are afterwards outside of each other.
#[test]
fn an_ally_makes_way() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        for x in [330.0, 670.0] {
            f.put(f.house, 0, x, 500.0);
        }
        // The walls beside the houses, so that there is no other way
        for x in [50.0, 950.0] {
            f.put(f.house, 0, x, 500.0);
        }
        let stands = f.put(f.tank, 0, 500.0, 500.0);
        let comes = f.put(f.tank, 0, 500.0, 300.0);
        (0..60).for_each(|_| logic::update(&mut f.w));
        f.send(comes, 500.0, 700.0);
        (0..900).for_each(|_| logic::update(&mut f.w));
        assert!(f.away(comes, 500.0, 700.0) < 30.0, "{order:?}: stands at {:?}", f.pos(comes));
        // By the rules of large battles he goes back to his place when the other one is through.
        assert!((f.away(stands, 500.0, 500.0) > 20.0) == (order == Order::Exact), "{order:?}: stands at {:?}", f.pos(stands));
        assert!((f.pos(comes) - f.pos(stands)).length() > 15.0)
    }
}

/// One who makes way already is asked by a second one too. In the original the first word ends what he is doing, and the next ones, for each cell of his on that way, send him off again: so he must hear all of them.
#[test]
fn who_makes_way_does_so_for_the_next_one_too() {
    let mut f = field(Order::Exact, 1);
    for x in [50.0, 330.0, 670.0, 950.0] {
        f.put(f.house, 0, x, 500.0);
    }
    let stands = f.put(f.tank, 0, 500.0, 500.0);
    let [first, second] = [300.0, 700.0].map(|y| f.put(f.tank, 0, 500.0, y));
    (0..60).for_each(|_| logic::update(&mut f.w));
    let makesWay = |f: &Field| f.w[f.w[f.w[stands].m_ai.unwrap()].m_states.unwrap()].m_temporaryState == AIStateType::AI_MOVE_OUT_OF_THE_WAY.0 as u32;
    f.send(first, 500.0, 700.0);
    (0..3).for_each(|_| logic::update(&mut f.w));
    assert!(makesWay(&f));
    f.send(second, 500.0, 300.0);
    (0..2).for_each(|_| logic::update(&mut f.w));
    f.w.now(second, |w| {
        let path = w[w[second].m_ai.unwrap()].m_path.unwrap();
        w[path].m_blockedByAlly = true;
        Pathfinder_moveAllies(w, 1)
    });
    assert!(makesWay(&f))
}

/// Forty of two sides cross each other among houses. The state is the same with one thread and with eight, forwards and backwards.
#[test]
fn many_search_at_once() {
    let sums = [(1, false), (8, false), (3, true)].map(|(threads, backwards)| {
        let mut f = field(FAST, threads);
        f.w.backwards = backwards;
        for (x, y) in [(200.0, 400.0), (600.0, 500.0), (400.0, 650.0)] {
            f.put(f.house, 0, x, y);
        }
        let all: Vec<Obj> = (0..40)
            .map(|i| {
                let (template, x) = (if i % 3 == 0 { f.tank } else { f.man }, 100.0 + 20.0 * i as Real);
                f.put(template, i % 2, x, if i % 2 == 0 { 100.0 } else { 900.0 })
            })
            .collect();
        for (i, it) in all.iter().enumerate() {
            f.send(*it, 900.0 - 20.0 * i as Real, if i % 2 == 0 { 900.0 } else { 100.0 })
        }
        let sums: Vec<_> = (0..300)
            .map(|_| {
                logic::update(&mut f.w);
                f.w.sums()
            })
            .collect();
        let gone = all
            .iter()
            .filter(|it| {
                let y = f.pos(**it).y;
                y > 300.0 && y < 700.0
            })
            .count();
        assert!(gone > 30, "only {gone} have come anywhere");
        sums
    });
    for other in &sums[1..] {
        let first = sums[0].iter().zip(other).position(|(a, b)| a != b);
        assert!(first.is_none(), "another state in frame {first:?}")
    }
}

/// Each bridge of a map has a layer in Optimized, the original has them for fourteen.
#[test]
fn every_bridge_has_a_layer() {
    for (order, count) in [(Order::Exact, 14), (FAST, 40)] {
        let mut f = field(order, 1);
        let layers: std::collections::BTreeSet<i32> =
            (0..40).map(|_| Pathfinder_addBridge(&mut f.w)).filter(|layer| *layer != PathfindLayerEnum::LAYER_GROUND).map(|layer| layer.0).collect();
        assert_eq!(layers.len(), count, "{order:?}");
        assert_eq!(layers.contains(&PathfindLayerEnum::LAYER_WALL.0), order == Order::Exact)
    }
}

/// A house hides what is behind it, but not from a soldier who belongs to it, as one does who stands on his site and shoots from there.
#[test]
fn who_belongs_to_a_house_sees_past_it() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        let man = f.put(f.man, 0, 500.0, 300.0);
        let house = f.put(f.house, 0, 500.0, 500.0);
        let isBlocked = |f: &mut Field| f.w.now(man, |w| Pathfinder_isAttackViewBlockedByObstacle(w, man, &at(500.0, 300.0), None, &at(500.0, 700.0)));
        assert!(isBlocked(&mut f), "{order:?}: a stranger sees through the house");
        f.w.now(man, |w| {
            let slaved = Object::findModule::<ai::SlavedUpdate>(w, man).unwrap();
            w[slaved].m_slaver = w.getID(house)
        });
        assert!(!isBlocked(&mut f), "{order:?}: his own house is in his way")
    }
}

/// Who aims at somebody from afar, as a soldier with a laser does, goes around the house between them first.
#[test]
fn nobody_aims_through_a_house() {
    for order in [Order::Exact, FAST] {
        for hasHouse in [false, true] {
            let mut f = field(order, 1);
            let (man, tank) = (f.put(f.man, 0, 500.0, 400.0), f.put(f.tank, 1, 500.0, 600.0));
            f.w.the_mut::<PlayerList>().setPlayerRelationship(0, 1, Relationship::ENEMIES);
            // A person aims at nobody whom he does not see, and here nobody sees anything.
            let player = f.w.the::<PlayerList>().getNthPlayer(0);
            f.w[player].m_playerType = PlayerType::PLAYER_COMPUTER;
            if hasHouse {
                f.put(f.house, 0, 500.0, 500.0);
            }
            f.w.now(man, |w| AIGroup_groupDoSpecialPowerAtObject(w, &[man], 1, tank, 0));
            (0..30).for_each(|_| logic::update(&mut f.w));
            let gone = f.away(man, 500.0, 400.0);
            assert_eq!(gone > 20.0, hasHouse, "{order:?}: he has gone {gone}")
        }
    }
}

/// In the order of the original a thing keeps its height above the ground until it moves, also when the ground below it goes.
#[test]
fn who_stands_keeps_his_height_when_the_ground_goes() {
    thread_local!(static GROUND: std::cell::Cell<Real> = const { std::cell::Cell::new(0.0) });
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        // After the first game, which fills them all.
        slots::TerrainLogic_getLayerHeight.fill(|_, _, _, _| GROUND.get());
        let man = f.put(f.man, 0, 500.0, 500.0);
        (0..3).for_each(|_| logic::update(&mut f.w));
        let isAbove = |f: &mut Field| f.w.now(man, |w| Object::isAboveTerrain(w, man));
        assert!(!isAbove(&mut f), "{order:?}");
        GROUND.set(-5.0);
        assert_eq!(isAbove(&mut f), order != Order::Exact, "{order:?}: while he stands");
        f.w.now(man, |w| setPosition(&mut w.be(man), &at(501.0, 500.0)));
        assert!(isAbove(&mut f), "{order:?}: when he has moved");
        GROUND.set(0.0)
    }
}

/// A worker between houses cannot get out, and all the same he may begin a building outside: only the ground counts for that.
#[test]
fn who_is_shut_in_can_build_outside() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        let man = f.put(f.man, 0, 500.0, 500.0);
        for (x, y, angle) in [(500.0, 400.0, 0.0), (500.0, 600.0, 0.0), (400.0, 500.0, PI / 2.0), (600.0, 500.0, PI / 2.0)] {
            let house = f.put(f.house, 0, 100.0, 100.0);
            f.w.now(house, |w| {
                Pathfinder_removeObjectFromPathfindMap(w, house);
                setOrientation(w, angle);
                setPosition(w, &at(x, y));
                Pathfinder_addObjectToPathfindMap(w, house)
            })
        }
        (0..3).for_each(|_| logic::update(&mut f.w));
        let (goes, sees) =
            f.w.now(man, |w| (Pathfinder_canReach(w, man, &at(500.0, 500.0), &at(500.0, 800.0)), Pathfinder_isQuickPathAvailable(w, man, &at(500.0, 800.0))));
        assert_eq!((goes, sees), (false, true), "{order:?}")
    }
}

/// Walls of a map stand there before the ways are laid out. Where two of them overlap the cells belong to the one that the original's list has first, and that is the newest: a soldier inside the other one sees nobody past it.
#[test]
fn of_two_walls_that_overlap_the_newer_one_has_the_cells_as_in_the_original() {
    let mut f = field(Order::Exact, 1);
    let put = |f: &mut Field, x: Real| {
        let (house, team) = (f.house, f.teams[0]);
        f.w.now(Obj::default(), |w| {
            let it = TheThingFactory_newObject(w, house, Some(team));
            setPosition(&mut w.be(it), &at(x, 500.0));
            it
        })
    };
    let (older, newer) = (put(&mut f, 400.0), put(&mut f, 600.0));
    paths::newMap(&mut f.w);
    let owner = |f: &Field, x: Real| {
        let pf = f.w.the::<paths::Pathfinder>();
        pf.m_cells.getObstacleID(pf.getCellAt(PathfindLayerEnum::LAYER_GROUND, &at(x, 500.0)).unwrap())
    };
    let [old, new] = [older, newer].map(|it| f.w.now_nobody(|w| w.getID(it)));
    assert_eq!([300.0, 500.0, 700.0].map(|x| owner(&f, x)), [old, new, new])
}
