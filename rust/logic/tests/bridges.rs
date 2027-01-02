//! A bridge over a gorge, with things that are made up here, in both orders: whoever wants to the other side goes over it, whatever harms it harms its towers, and when it breaks whoever stands on it falls, and nobody comes over any more.

#![allow(clippy::unwrap_used)]

use ai::AIUpdateInterfaceMembers;
use bitflags::KindOfMaskType;
use damage::ObjectDamage;
use enums::*;
use ground::{TerrainLogic, WorldHeightMap};
use math::basetype::{Coord3D, ICoord2D};
use object::*;
use paths::{CELL_CLEAR, CELL_OBSTACLE, Pathfinder};
use small::{BridgeBehavior, BridgeTowerBehavior};
use std::sync::Arc;
use threads::Threads;
use weapons::WeaponMembers;
use world::{Class, Order, World};

const FAST: Order = Order::Fast(1);
/// The height of the ground beside the gorge, and where it begins and ends
const LEVEL: Real = 50.0;
const GORGE: (i32, i32) = (45, 55);
const RANGE: Real = 150.0;

struct Field {
    w: World,
    tank: ThingTemplateRef,
    house: ThingTemplateRef,
    fence: ThingTemplateRef,
    bridge: Obj,
}
fn at(x: Real, y: Real) -> Coord3D {
    Coord3D { x, y, z: 0.0 }
}
fn field(order: Order, threads: usize) -> Field {
    fieldWith(order, threads, 103)
}
/// `long`: so far the gorge reaches, and behind it there is a way around
fn fieldWith(order: Order, threads: usize, long: i32) -> Field {
    let mut rules = Rules { TheGlobalData: GlobalData { m_gravity: -1.0, m_groundStiffness: 0.5, ..Default::default() }, ..Default::default() };
    let loco = LocomotorTemplate {
        m_surfaces: LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32,
        m_appearance: LocomotorAppearance::LOCO_TREADS,
        m_maxSpeed: 2.0,
        m_maxSpeedDamaged: 2.0,
        m_acceleration: 0.5,
        m_accelerationDamaged: 0.5,
        m_braking: 0.5,
        m_maxTurnRate: 0.2,
        m_maxTurnRateDamaged: 0.2,
        m_closeEnoughDist: 1.0,
        ..Default::default()
    };
    let loco = rules.TheLocomotorStore.put(rules.TheNameKeyGenerator.nameToKey(b"treads"), loco, false);
    let datas = &mut rules.moduleDatas;
    let mut body = |health: Real| {
        let data = datas.add(ActiveBodyModuleData { m_maxHealth: health, m_initialHealth: health, ..Default::default() });
        ModuleInfo { class: ActiveBody::NUMBER, data, ..Default::default() }
    };
    let (ofTank, ofBridge, ofTower) = (body(100.0), body(2000.0), body(500.0));
    let info = |class, data| ModuleInfo { class, data, ..Default::default() };
    let goes = AIUpdateModuleData { m_locomotorTemplates: vec![(LocomotorSetType::LOCOMOTORSET_NORMAL, vec![loco])], ..Default::default() };
    let tank = vec![
        ofTank,
        info(PhysicsBehavior::NUMBER, datas.add(PhysicsBehaviorModuleData { m_mass: 5.0, ..Default::default() })),
        info(AIUpdateInterface::NUMBER, datas.add(goes)),
        info(economy::QueueProductionExitUpdate::NUMBER, datas.add(QueueProductionExitUpdateModuleData::default())),
    ];
    let gun = WeaponTemplate { m_primaryDamage: 0.001, m_attackRange: RANGE, m_aimDelta: 0.1, ..Default::default() };
    let gun = rules.TheWeaponStore.put(rules.TheNameKeyGenerator.nameToKey(b"gun"), gun, false);
    let mortar = WeaponTemplate { m_attackRange: 200.0, m_minimumAttackRange: 60.0, ..Default::default() };
    rules.TheWeaponStore.put(rules.TheNameKeyGenerator.nameToKey(b"mortar"), mortar, false);
    let keeps = || DieModuleData::default();
    let bridge =
        vec![ofBridge, info(BridgeBehavior::NUMBER, datas.add(BridgeBehaviorModuleData::default())), info(damage::KeepObjectDie::NUMBER, datas.add(keeps()))];
    let tower =
        vec![ofTower, info(BridgeTowerBehavior::NUMBER, datas.add(BehaviorModuleData::default())), info(damage::KeepObjectDie::NUMBER, datas.add(keeps()))];
    let mut thing = |name: &str, kinds: &[KindOfType], m_geometryInfo: GeometryInfo, m_behaviorModuleInfo, m_isBridge| {
        let m_nameString = name.as_bytes().into();
        let template = ThingTemplate {
            m_nameString,
            m_kindof: KindOfMaskType::of(kinds.iter().copied()),
            m_behaviorModuleInfo,
            m_geometryInfo,
            m_isBridge,
            m_weaponTemplateSets: if name == "tank" {
                vec![WeaponTemplateSet { m_template: [gun, WeaponTemplateRef::NONE, WeaponTemplateRef::NONE], ..Default::default() }]
            } else {
                Vec::new()
            },
            ..Default::default()
        };
        rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), template, false)
    };
    let shape = |major, minor| GeometryInfo::new(GeometryType::GEOMETRY_BOX, false, 10.0, major, minor);
    let tank = thing("tank", &[KindOfType::KINDOF_VEHICLE], shape(8.0, 6.0), tank, false);
    let house = thing("house", &[KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_IMMOBILE], shape(20.0, 20.0), Vec::new(), false);
    let bridge = thing("bridge", &[KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_IMMOBILE, KindOfType::KINDOF_BRIDGE], shape(100.0, 30.0), bridge, true);
    thing("tower", &[KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_IMMOBILE, KindOfType::KINDOF_BRIDGE_TOWER], shape(5.0, 5.0), tower, false);
    let fence = ThingTemplate {
        m_kindof: KindOfMaskType::of([KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_IMMOBILE]),
        m_geometryInfo: shape(20.0, 2.0),
        m_fenceWidth: 40.0,
        m_fenceXOffset: 20.0,
        ..Default::default()
    };
    let fence = rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(b"fence"), fence, false);
    let road = TerrainRoadType { m_name: "bridge".into(), m_towerObjectName: std::array::from_fn(|_| "tower".into()), ..Default::default() };
    rules.TheTerrainRoads.put(rules.TheNameKeyGenerator.nameToKey(b"bridge"), road, false);

    let mut w = logic::begin(order, 7, Arc::new(rules), 3, Arc::new(Threads::new(threads)));
    let mut map = WorldHeightMap::flat(103, 103, 80);
    for x in GORGE.0..=GORGE.1 {
        (0..long).for_each(|y| map.setRawHeight(x, y, 0))
    }
    map.m_boundaries = vec![ICoord2D { x: 100, y: 100 }];
    map.initCliffFlagsFromHeights();
    logic::newMap(&mut w, TerrainLogic::new(map));
    let bridge = w.now_nobody(|w| {
        let it = TheThingFactory_newObject(w, bridge, None);
        setPosition(&mut w.be(it), &Coord3D { z: LEVEL + 0.5, ..at(500.0, 500.0) });
        it
    });
    small::addLandmarkBridgeToLogic(&mut w, bridge);
    Pathfinder_newMap(&mut w);
    logic::settle(&mut w);
    Field { w, tank, house, fence, bridge }
}
impl Field {
    fn put(&mut self, x: Real, y: Real) -> Obj {
        self.putFor(1, x, y)
    }
    fn putFor(&mut self, player: u8, x: Real, y: Real) -> Obj {
        let tank = self.tank;
        self.w.now_nobody(|w| {
            let team = w.the::<PlayerList>().getNthPlayer(player);
            let team = w[team].m_defaultTeam;
            let it = TheThingFactory_newObject(w, tank, team);
            setPosition(&mut w.be(it), &Coord3D { z: LEVEL, ..at(x, y) });
            Pathfinder_addObjectToPathfindMap(w, it);
            it
        })
    }
    fn send(&mut self, it: Obj, x: Real, y: Real) {
        self.w.now(it, |w| {
            let ai = w.mine(w[it].m_ai.unwrap());
            AIUpdateInterface::aiMoveToPosition(w, ai, &Coord3D { z: LEVEL, ..at(x, y) }, CommandSourceType::CMD_FROM_PLAYER)
        })
    }
    fn health(&self, it: Obj) -> Real {
        self.w[self.w[it].m_body.unwrap().cast::<ActiveBody>()].m_currentHealth
    }
    fn towers(&self) -> Vec<Obj> {
        self.w.the::<TerrainLogic>().m_bridges[0].towerObjectID.iter().map(|id| self.w.find::<Object>(id.0 as u32).unwrap()).collect()
    }
    fn harm(&mut self, it: Obj, amount: Real) {
        let mut info = DamageInfo::default();
        (info.in_.m_amount, info.in_.m_damageType) = (amount, DamageType::DAMAGE_UNRESISTABLE);
        self.w.now_nobody(|w| Object::attemptDamage(w, it, &mut info))
    }
}

/// The gorge has walls that nobody climbs: the only way leads over the bridge. And it stays above it.
#[test]
fn it_goes_over_the_bridge() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        let it = f.put(200.0, 300.0);
        f.send(it, 800.0, 300.0);
        let mut steps = 0;
        for _ in 0..1200 {
            logic::update(&mut f.w);
            let pos = *f.w[it].getPosition();
            if pos.x > 440.0 && pos.x < 560.0 {
                steps += 1;
                assert!((pos.y - 500.0).abs() < 30.0 && pos.z > LEVEL - 1.0, "{order:?}: beside the bridge at {pos:?}")
            }
        }
        let pos = f.w[it].getPosition();
        assert!(pos.x > 780.0 && steps > 50, "{order:?}: stands at {pos:?}, {steps} steps over the gorge")
    }
}

/// Coming from the other side, whichever that is, they have him in range while they are still on the bridge. The first ones shoot from there, and those for whom no place is left come after them: nobody stays where he was.
#[test]
fn many_shoot_from_a_bridge_at_somebody_behind_it() {
    for (order, way) in [Order::Exact, FAST].into_iter().flat_map(|order| [(order, 1.0), (order, -1.0)]) {
        let mut f = field(order, 1);
        // So far behind the middle of the bridge, seen from where they come
        let far = |x: Real| 500.0 + way * x;
        let victim = f.putFor(2, far(200.0), 500.0);
        let all: Vec<Obj> = (0..8).map(|i| f.put(far(-370.0 + 30.0 * (i / 2) as Real), 480.0 + 40.0 * (i % 2) as Real)).collect();
        for it in &all {
            f.w.now(*it, |w| {
                let ai = w.mine(w[*it].m_ai.unwrap());
                AIUpdateInterface::aiAttackObject(w, ai, victim, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_PLAYER)
            })
        }
        (0..1200).for_each(|_| logic::update(&mut f.w));
        let places: Vec<Real> = all.iter().map(|it| way * (f.w[*it].getPosition().x - 500.0)).collect();
        assert!(places.iter().all(|x| *x > -120.0), "{order:?}, {way}: some do not come: {places:?}");
        assert!(f.health(victim) < 100.0, "{order:?}, {way}: nobody shoots: {places:?}")
    }
}

/// A tenth of what the bridge can take is a tenth for each tower, and the other way round.
#[test]
fn bridge_and_towers_share_what_harms_them() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        let towers = f.towers();
        assert_eq!(towers.len(), 4);
        f.harm(f.bridge, 200.0);
        assert_eq!((f.health(f.bridge), f.health(towers[0]), f.health(towers[3])), (1800.0, 450.0, 450.0));
        f.harm(towers[1], 50.0);
        assert_eq!((f.health(f.bridge), f.health(towers[0]), f.health(towers[1])), (1600.0, 400.0, 400.0));
        let bridge = f.bridge;
        f.w.now_nobody(|w| Object::attemptHealing(w, bridge, 400.0, None));
        assert_eq!((f.health(f.bridge), f.health(towers[2])), (2000.0, 500.0));
        // A map or a script says it of the bridge alone.
        f.w.now_nobody(|w| BridgeBehavior::setIndestructible(w, bridge, true));
        f.harm(towers[0], 100.0);
        assert_eq!((f.health(f.bridge), f.health(towers[0])), (2000.0, 500.0))
    }
}

/// Who stands on it when its last tower is shot down falls and is dead. Who comes later stays on his side.
#[test]
fn it_breaks() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        let (stands, comes) = (f.put(350.0, 500.0), f.put(200.0, 300.0));
        f.send(stands, 500.0, 500.0);
        (0..200).for_each(|_| logic::update(&mut f.w));
        assert!((f.w[stands].getPosition().x - 500.0).abs() < 15.0, "{order:?}: {:?}", f.w[stands].getPosition());
        let tower = f.towers()[2];
        f.harm(tower, 1000.0);
        assert!(f.w.the::<TerrainLogic>().m_bridges[0].isBroken());
        assert!(f.w[f.bridge].isEffectivelyDead() && f.towers().iter().all(|it| f.w[*it].isEffectivelyDead()));
        logic::update(&mut f.w);
        f.send(comes, 800.0, 300.0);
        (0..1200).for_each(|_| logic::update(&mut f.w));
        assert!(f.w.find::<Object>(f.w.number(stands)).is_none_or(|it| f.w[it].isEffectivelyDead()), "{order:?}: whoever stood there lives");
        assert!(f.w[comes].getPosition().x < 460.0, "{order:?}: over a broken bridge to {:?}", f.w[comes].getPosition())
    }
}

/// One shoots at a bridge at one of its two ends, and the second one counts only where the first one is too far. Whoever stands too close to the second one unfolds there and shoots, and goes no nearer to it.
#[test]
fn of_the_ends_of_a_bridge_the_second_one_counts_where_the_first_is_too_far() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        let bridge = f.bridge;
        let ends = f.w.ask(|w| TerrainLogic_getBridgeAttackPoints(w, bridge)).unwrap().map(|it| it.x);
        // Beside the first end, beside the second one, and so far behind it that the first one is out of range
        let side = (ends[1] - ends[0]).signum();
        let isInRange = [ends[0], ends[1], ends[1] + side * 90.0].map(|x| {
            let tank = f.put(x, 500.0);
            f.w.now_nobody(|w| {
                let mortar = rules(w).TheWeaponStore.find(rules(w).TheNameKeyGenerator.findKey(b"mortar").unwrap());
                let mortar = Weapon::new(w, mortar, WeaponSlotType::PRIMARY_WEAPON);
                let mortar = w.add(mortar, tank);
                Weapon::isWithinAttackRange(w, mortar, tank, bridge)
            })
        });
        assert_eq!(isInRange, [false, true, true], "{order:?}: {ends:?}")
    }
}

/// What a wave carries away is no bridge any more, and its way is closed also for who is already on it.
#[test]
fn a_bridge_that_is_gone_is_closed() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        let layer = f.w.the::<TerrainLogic>().m_bridges[0].m_layer;
        let isOpen = |f: &Field| {
            let pf = f.w.the::<Pathfinder>();
            pf.getCellAt(layer, &at(500.0, 500.0)).map(|cell| pf.m_cells.getType(cell)) == Some(CELL_CLEAR)
        };
        assert!(isOpen(&f));
        f.w.now_nobody(|w| ground::deleteBridge(w, &at(500.0, 500.0)));
        assert!(f.w.the::<TerrainLogic>().m_bridges.is_empty());
        assert!(!isOpen(&f), "{order:?}: one goes on over the gorge as if the bridge stood")
    }
}

/// A map can have a house on top of a wall. When its cells are laid out the height of the wall is asked for, while the Pathfinder is at work.
#[test]
fn a_house_on_a_wall_does_not_stop_a_map() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        let house = f.house;
        let isClosed = |f: &Field, x: Real| {
            let pf = f.w.the::<Pathfinder>();
            pf.getCellAt(PathfindLayerEnum::LAYER_GROUND, &at(x, 200.0)).map(|cell| pf.m_cells.getType(cell)) == Some(CELL_OBSTACLE)
        };
        let places = [(200.0, LEVEL), (300.0, LEVEL + 40.0)];
        f.w.now_nobody(|w| {
            for (x, z) in places {
                let it = TheThingFactory_newObject(w, house, None);
                setPosition(&mut w.be(it), &Coord3D { z, ..at(x, 200.0) });
                w[it].m_layer = PathfindLayerEnum::LAYER_WALL
            }
        });
        Pathfinder_newMap(&mut f.w);
        assert_eq!(
            places.map(|(x, _)| isClosed(&f, x)),
            [true, false],
            "{order:?}: who stands on the ground is gone around, and nobody below who is high above it"
        )
    }
}

/// Who flies over a bridge beside its master, and comes off its edge, stays as high as if it went on there: else a drone fell into the gorge and climbed out again.
#[test]
fn for_who_belongs_to_its_layer_a_bridge_has_no_edge() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        let heights = f.w.ask(|w| {
            let layer = TerrainLogic_getHighestLayerForDestination(w, &Coord3D { z: LEVEL + 5.0, ..at(500.0, 500.0) });
            [500.0, 560.0].map(|y| (TerrainLogic_getLayerHeight(w, 500.0, y, layer), TerrainLogic_getLayerHeightUnclipped(w, 500.0, y, layer)))
        });
        assert!(heights[0].0 > LEVEL - 2.0 && heights[1].0 < 10.0, "{heights:?}");
        assert_eq!(heights.map(|it| it.1), [heights[0].0; 2])
    }
}

/// A fault of the original, and only by its rules: who comes off a bridge stands above the ground as high as he stood above the bridge, until he has moved.
#[test]
fn the_height_above_a_bridge_is_kept_for_a_step() {
    for (order, isKept) in [(Order::Exact, true), (FAST, false)] {
        let mut f = field(order, 1);
        let it = f.put(500.0, 500.0);
        let heights = f.w.now(it, |w| {
            let above = TerrainLogic_getHighestLayerForDestination(w, &Coord3D { z: LEVEL + 5.0, ..at(500.0, 500.0) });
            Pathfinder_updateLayer(w, above);
            setPosition(w, &Coord3D { z: LEVEL + 1.0, ..at(500.0, 500.0) });
            Object::keepAltitude(w); // as at the end of a step
            let onBridge = Object::getHeightAboveTerrain(w, it);
            Pathfinder_updateLayer(w, PathfindLayerEnum::LAYER_GROUND);
            let off = Object::getHeightAboveTerrain(w, it);
            setPosition(w, &Coord3D { z: LEVEL + 1.0, ..at(500.5, 500.0) });
            let moved = Object::getHeightAboveTerrain(w, it);
            // Nobody has asked for it where it is now, so it counts from the new layer.
            Pathfinder_updateLayer(w, above);
            let back = Object::getHeightAboveTerrain(w, it);
            // Two feet farther it looks for its cells, and for that it asks: so a soldier who is put onto a wall, and hears then that it is one, counts as high in the air.
            Pathfinder_updateLayer(w, PathfindLayerEnum::LAYER_GROUND);
            setPosition(w, &Coord3D { z: LEVEL + 1.0, ..at(502.5, 500.0) });
            Pathfinder_updateLayer(w, above);
            [onBridge, off, moved, back, Object::getHeightAboveTerrain(w, it)]
        });
        assert!(heights[0].abs() < 2.0 && heights[2] > 10.0 && heights[3].abs() < 2.0, "{order:?}: {heights:?}");
        assert_eq!((heights[1] == heights[0], heights[4] > 10.0), (isKept, isKept), "{order:?}: {heights:?}")
    }
}

/// By the original's rules, when the ground is made flat for a building, whatever stands there and does not move is still on the ground.
#[test]
fn who_stands_where_the_ground_sinks_is_not_in_the_air() {
    for (order, isKept) in [(Order::Exact, true), (FAST, false)] {
        let mut f = field(order, 1);
        for (x, y) in (34..38).flat_map(|x| (20..25).map(move |y| (x, y))) {
            f.w.the_mut::<TerrainLogic>().m_map.setRawHeight(x, y, 40)
        }
        let house = f.house;
        let [first, next] = [300.0, 325.0].map(|x| {
            f.w.now_nobody(|w| {
                let it = TheThingFactory_newObject(w, house, None);
                setPosition(&mut w.be(it), &Coord3D { z: LEVEL, ..at(x, 200.0) });
                it
            })
        });
        let (before, after) = f.w.now_nobody(|w| {
            let before = w.the::<TerrainLogic>().getGroundHeight(300.0, 200.0);
            TerrainLogic_flattenTerrain(w, next);
            (before, w.the::<TerrainLogic>().getGroundHeight(300.0, 200.0))
        });
        assert!(before == LEVEL && after < LEVEL - 5.0, "{order:?}: {before} {after}");
        assert_eq!(f.w.ask(|w| !Object::isSignificantlyAboveTerrain(w, first)), isKept, "{order:?}")
    }
}

/// Where a fence goes the original works the zones out anew up to a corner that it never sets, and forgets on the way which blocks have a bridge. For the first thing that goes in a step it finds 0 there, and for all others a place behind the end of the map: then nobody
/// finds over a bridge behind the fence until all zones are counted anew, a second later.
#[test]
fn where_a_fence_goes_the_bridges_behind_it_are_forgotten_or_not() {
    let isKnown = |order: Order, isFirst: bool| {
        let mut f = field(order, 1);
        let (fence, tank) = (f.fence, f.put(200.0, 200.0));
        let fence = f.w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, fence, None);
            setPosition(&mut w.be(it), &Coord3D { z: LEVEL, ..at(100.0, 100.0) });
            Pathfinder_addObjectToPathfindMap(w, it);
            it
        });
        (0..40).for_each(|_| logic::update(&mut f.w));
        let ends = |f: &Field| {
            let pathfinder = f.w.the::<Pathfinder>();
            let bridge = pathfinder.m_layers.iter().find(|layer| !layer.isUnused() && layer.m_startCell.x > 0).unwrap();
            pathfinder.m_zoneManager.interactsWithBridge(bridge.m_startCell.x, bridge.m_startCell.y)
        };
        assert!(ends(&f), "{order:?}: all zones have been counted");
        for it in if isFirst { [fence, tank] } else { [tank, fence] } {
            f.w.now_nobody(|w| TheGameLogic_destroyObject(w, it))
        }
        logic::update(&mut f.w);
        ends(&f)
    };
    assert_eq!([true, false].map(|isFirst| isKnown(Order::Exact, isFirst)), [true, false]);
    assert_eq!([true, false].map(|isFirst| isKnown(FAST, isFirst)), [false, false])
}

/// By Optimized that is forgotten too, and no unit goes another way for it: its way comes from the search of large battles, which asks nobody about blocks. Who is sent to the other side of a gorge that ends somewhere goes over the
/// bridge, and not around.
#[test]
fn who_is_sent_over_a_bridge_when_a_fence_goes_takes_it() {
    let goes = |hasFence: bool| {
        let mut f = fieldWith(FAST, 1, 90);
        let (fence, tank) = (f.fence, f.put(200.0, 300.0));
        let fence = f.w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, fence, None);
            setPosition(&mut w.be(it), &Coord3D { z: LEVEL, ..at(100.0, 100.0) });
            Pathfinder_addObjectToPathfindMap(w, it);
            it
        });
        (0..40).for_each(|_| logic::update(&mut f.w));
        if hasFence {
            f.w.now_nobody(|w| TheGameLogic_destroyObject(w, fence))
        }
        logic::update(&mut f.w);
        f.send(tank, 800.0, 300.0);
        let mut farthest = 0.0;
        let steps = (0..2000).position(|_| {
            logic::update(&mut f.w);
            let pos = f.w[tank].getPosition();
            if pos.y > farthest {
                farthest = pos.y
            }
            pos.x > 780.0
        });
        (steps, farthest as i32)
    };
    let all = [false, true].map(goes);
    assert!(all[0] == all[1] && all[0].0.is_some() && all[0].1 < 600, "steps and how far down: {all:?}")
}

/// A mob on a bridge gets a new member: he stands on the bridge, for the path finder too, and not below it.
#[test]
fn who_comes_to_a_mob_on_a_bridge_is_on_it() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order, 1);
        let (host, new) = (f.put(500.0, 500.0), f.put(300.0, 200.0));
        let layer = f.w.now(host, |w| {
            let above = TerrainLogic_getHighestLayerForDestination(w, &Coord3D { z: LEVEL + 5.0, ..at(500.0, 500.0) });
            Pathfinder_updateLayer(w, above);
            setPosition(w, &Coord3D { z: LEVEL + 1.0, ..at(500.0, 500.0) });
            above
        });
        f.w.now(host, |w| {
            let exit = Object::getObjectExitInterface(w, host).unwrap();
            ExitInterface::exitObjectByBudding(w, exit, new, Some(host))
        });
        let pf = f.w.the::<Pathfinder>();
        let standsIn = |layer| pf.getCellAt(layer, &at(500.0, 500.0)).map(|cell| pf.m_cells.getPosUnit(cell).0 as u32) == Some(f.w.number(new));
        assert_eq!((f.w[new].m_layer, standsIn(layer), standsIn(PathfindLayerEnum::LAYER_GROUND)), (layer, true, false), "{order:?}")
    }
}
