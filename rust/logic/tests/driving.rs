//! How things drive, with locomotors that are made up here: in both orders.

use ai::{AIStateMachine, AIUpdateInterfaceMembers};
use bitflags::KindOfMaskType;
use enums::*;
use math::basetype::Coord3D;
use moving::LocomotorMembers;
use object::*;
use std::sync::Arc;
use threads::Threads;
use world::{Class, Now, Order, World};

const FAST: Order = Order::Fast(1);
const NEAR: Real = 1.5;

/// Speeds are for one of 30 steps in a second.
fn locomotor(m_appearance: LocomotorAppearance, speed: Real) -> LocomotorTemplate {
    LocomotorTemplate {
        m_surfaces: LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32,
        m_maxSpeed: speed,
        m_maxSpeedDamaged: speed / 2.0,
        m_maxTurnRate: 0.05,
        m_maxTurnRateDamaged: 0.05,
        m_acceleration: 0.05,
        m_accelerationDamaged: 0.05,
        m_braking: 0.05,
        m_minTurnSpeed: 0.3,
        m_appearance,
        m_stickToGround: true,
        ..Default::default()
    }
}

struct Field {
    w: World,
    tank: ThingTemplateRef,
    truck: ThingTemplateRef,
    man: ThingTemplateRef,
    team: Idx<Team>,
    enemies: Idx<Team>,
}
fn field(order: Order) -> Field {
    let mut rules = Rules { TheGlobalData: GlobalData { m_gravity: -1.0, ..Default::default() }, ..Default::default() };
    let mut thing = |name: &str, kind: KindOfType, loco: LocomotorTemplate| {
        let loco = rules.TheLocomotorStore.put(rules.TheNameKeyGenerator.nameToKey(format!("{name} goes").as_bytes()), loco, false);
        let datas = &mut rules.moduleDatas;
        let ai = AIUpdateModuleData { m_locomotorTemplates: vec![(LocomotorSetType::LOCOMOTORSET_NORMAL, vec![loco])], ..Default::default() };
        let body = ActiveBodyModuleData { m_maxHealth: 100.0, m_initialHealth: 100.0, ..Default::default() };
        let physics = PhysicsBehaviorModuleData { m_mass: 5.0, ..Default::default() };
        let m_behaviorModuleInfo = vec![
            ModuleInfo { class: PhysicsBehavior::NUMBER, data: datas.add(physics), ..Default::default() },
            ModuleInfo { class: ActiveBody::NUMBER, data: datas.add(body), ..Default::default() },
            ModuleInfo { class: AIUpdateInterface::NUMBER, data: datas.add(ai), ..Default::default() },
        ];
        let template = ThingTemplate {
            m_kindof: KindOfMaskType::of([kind]),
            m_geometryInfo: GeometryInfo::new(GeometryType::GEOMETRY_CYLINDER, false, 10.0, if name == "man" { 4.0 } else { 9.0 }, 9.0),
            m_crusherLevel: if name == "tank" { 2 } else { 0 },
            m_crushableLevel: if name == "truck" { 1 } else { 3 },
            m_behaviorModuleInfo,
            ..Default::default()
        };
        rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), template, false)
    };
    let tank = thing("tank", KindOfType::KINDOF_VEHICLE, locomotor(LocomotorAppearance::LOCO_TREADS, 1.2));
    let truck = thing("truck", KindOfType::KINDOF_VEHICLE, locomotor(LocomotorAppearance::LOCO_WHEELS_FOUR, 2.0));
    let man = thing("man", KindOfType::KINDOF_INFANTRY, locomotor(LocomotorAppearance::LOCO_LEGS_TWO, 0.7));
    let w = logic::begin(order, 7, Arc::new(rules), 2, Arc::new(Threads::new(if order == FAST { 3 } else { 1 })));
    let [team, enemies] = [0, 1].map(|player| w[w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam.unwrap());
    Field { w, tank, truck, man, team, enemies }
}
fn at(x: Real, y: Real) -> Coord3D {
    Coord3D { x, y, z: 0.0 }
}
impl Field {
    fn put(&mut self, template: ThingTemplateRef, x: Real, y: Real) -> Obj {
        self.putOf(self.team, template, x, y)
    }
    fn putOf(&mut self, team: Idx<Team>, template: ThingTemplateRef, x: Real, y: Real) -> Obj {
        self.w.now(Obj::default(), |w| {
            let it = TheThingFactory_newObject(w, template, Some(team));
            setPosition(&mut w.be(it), &at(x, y));
            it
        })
    }
    fn order(&mut self, it: Obj, does: impl FnOnce(&mut W, Mine<AIUpdateInterface>)) {
        self.w.now(it, |w| {
            let ai = w.mine(w[it].m_ai.unwrap());
            does(w, ai)
        })
    }
    fn send(&mut self, it: Obj, x: Real, y: Real) {
        self.order(it, |w, ai| AIUpdateInterface::aiMoveToPosition(w, ai, &at(x, y), CommandSourceType::CMD_FROM_PLAYER))
    }
    fn pos(&self, it: Obj) -> Coord3D {
        *self.w[it].getPosition()
    }
    fn speed(&self, it: Obj) -> Real {
        self.w[self.w[it].m_physics.unwrap()].m_vel.length()
    }
    fn state(&self, it: Obj) -> u32 {
        self.w[self.w[it].m_ai.unwrap()].getCurrentStateID()
    }
    fn away(&self, it: Obj, x: Real, y: Real) -> Real {
        (self.pos(it) - at(x, y)).length()
    }
}
const IDLE: u32 = AIStateType::AI_IDLE.0 as u32;

/// Treads, wheels and legs: they speed up to what they can, brake, stand where they were sent to, and then nobody has a turn any more but who looks around.
#[test]
fn it_drives_there_and_stops() {
    for order in [Order::Exact, FAST] {
        for kind in 0..3 {
            let mut f = field(order);
            let (template, best) = [(f.tank, 1.2), (f.truck, 2.0), (f.man, 0.7)][kind];
            let it = f.put(template, 100.0, 100.0);
            // One second of rest, then away, to the side and behind it.
            (0..30).for_each(|_| logic::update(&mut f.w));
            assert!(f.away(it, 100.0, 100.0) == 0.0 && f.state(it) == IDLE);
            f.send(it, 20.0, 220.0);
            let (mut fastest, mut frames) = (0.0, 0);
            while f.state(it) != IDLE && frames < 2000 {
                logic::update(&mut f.w);
                let speed = f.speed(it);
                fastest = if speed > fastest { speed } else { fastest };
                frames += 1
            }
            // getForwardSpeed2D of the original finds whoever goes askew slower than he is, so he may go up to 1.42 times as fast.
            assert!(fastest > best * 0.95 && fastest < best * 1.42, "{order:?} {kind}: {fastest}");
            assert!(frames as Real > 144.0 / best / 1.42 && (frames as Real) < 144.0 / best + 200.0, "{order:?} {kind}: {frames} frames");
            (0..60).for_each(|_| logic::update(&mut f.w));
            assert!(f.away(it, 20.0, 220.0) < NEAR, "{order:?} {kind}: {:?}", f.pos(it));
            assert_eq!(f.speed(it), 0.0, "{order:?} {kind}");
            let ai = f.w[it].m_ai.unwrap();
            assert!(!f.w[ai].m_hasPath && !f.w[it].m_modelCondition.test(ModelConditionFlagType::MODELCONDITION_MOVING))
        }
    }
}

/// Two orders one behind the other: for the second way he has to wait a second, and until then he drives on and does not stand still.
#[test]
fn he_drives_on_while_he_waits_for_the_next_way() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order);
        let it = f.put(f.truck, 0.0, 0.0);
        f.send(it, 900.0, 0.0);
        (0..60).for_each(|_| logic::update(&mut f.w));
        f.send(it, 800.0, 0.0);
        logic::update(&mut f.w);
        f.send(it, 900.0, 0.0);
        for frame in 0..40 {
            let x = f.pos(it).x;
            logic::update(&mut f.w);
            assert!(f.pos(it).x > x + 1.5, "{order:?}: after {frame} frames {x}, {:?}", f.pos(it))
        }
    }
}

/// Whoever is told to stop does so within what his brakes need. A new order on the way counts at once.
#[test]
fn it_stops_and_turns_back() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order);
        let it = f.put(f.tank, 0.0, 0.0);
        f.send(it, 500.0, 0.0);
        (0..100).for_each(|_| logic::update(&mut f.w));
        let x = f.pos(it).x;
        assert!(x > 60.0 && f.pos(it).y.abs() < 1.0);
        f.order(it, |w, ai| AIUpdateInterface::aiIdle(w, ai, CommandSourceType::CMD_FROM_PLAYER));
        (0..60).for_each(|_| logic::update(&mut f.w));
        assert!(f.speed(it) == 0.0 && f.pos(it).x < x + 20.0, "{order:?}: {x}, {:?}", f.pos(it));
        f.send(it, 500.0, 0.0);
        (0..60).for_each(|_| logic::update(&mut f.w));
        f.send(it, 0.0, 0.0);
        (0..600).for_each(|_| logic::update(&mut f.w));
        assert!(f.away(it, 0.0, 0.0) < NEAR, "{order:?}: {:?}", f.pos(it))
    }
}

/// From point to point, without a stop at the corners.
#[test]
fn it_follows_a_path() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order);
        let it = f.put(f.truck, 0.0, 0.0);
        let path = vec![at(150.0, 0.0), at(150.0, 150.0), at(300.0, 150.0)];
        f.order(it, |w, ai| AIUpdateInterface::aiFollowPath(w, ai, path, None, CommandSourceType::CMD_FROM_PLAYER));
        let (mut nearest, mut slowest) = ([Real::MAX; 2], Real::MAX);
        for frame in 0..600 {
            logic::update(&mut f.w);
            let corners = [f.away(it, 150.0, 0.0), f.away(it, 150.0, 150.0)];
            (0..2).for_each(|i| nearest[i] = if corners[i] < nearest[i] { corners[i] } else { nearest[i] });
            if frame > 60 && f.away(it, 300.0, 150.0) > 60.0 && f.speed(it) < slowest {
                slowest = f.speed(it)
            }
        }
        assert!(nearest.iter().all(|away| *away < 12.0) && slowest > 0.2, "{order:?}: {nearest:?}, {slowest}");
        assert!(f.away(it, 300.0, 150.0) < NEAR && f.state(it) == IDLE, "{order:?}: {:?}", f.pos(it))
    }
}

/// Who makes room comes back to what he was doing: the temporary state lies above the other one.
#[test]
fn a_temporary_state_ends() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order);
        let it = f.put(f.tank, 0.0, 0.0);
        f.send(it, 300.0, 0.0);
        (0..30).for_each(|_| logic::update(&mut f.w));
        f.order(it, |w, ai| {
            AIStateMachine::setTemporaryState(w, ai, AIStateType::AI_BUSY, 20);
        });
        (0..25).for_each(|_| logic::update(&mut f.w));
        assert_eq!(f.state(it), AIStateType::AI_MOVE_TO.0 as u32);
        (0..500).for_each(|_| logic::update(&mut f.w));
        assert!(f.away(it, 300.0, 0.0) < NEAR, "{order:?}: {:?}", f.pos(it))
    }
}

/// Both orders, and every number of threads: where nobody meets anybody all come to the same place in the same frame.
#[test]
fn the_orders_agree() {
    let drive = |order| {
        let mut f = field(order);
        let all: Vec<Obj> = (0..30).map(|i| f.put([f.tank, f.truck, f.man][i % 3], i as Real * 60.0, 0.0)).collect();
        all.iter().enumerate().for_each(|(i, it)| f.send(*it, i as Real * 60.0 + 25.0, 100.0 + (i * 7 % 11) as Real * 20.0));
        (0..150).for_each(|_| logic::update(&mut f.w));
        all.iter().map(|it| f.pos(*it)).collect::<Vec<_>>()
    };
    assert_eq!(drive(Order::Exact), drive(FAST))
}

/// A tank goes over a truck of the enemy, and round nobody: when its middle has passed the truck's the truck is flat. A truck of its own side it does not harm.
#[test]
fn a_tank_goes_over_a_truck() {
    for order in [Order::Exact, FAST] {
        for isEnemy in [true, false] {
            let mut f = field(order);
            let tank = f.put(f.tank, 0.0, 0.0);
            let truck = f.putOf(if isEnemy { f.enemies } else { f.team }, f.truck, 60.0, 1.0);
            let body = f.w.now(truck, |w| Object::getActiveBody(w, truck));
            f.send(tank, 200.0, 0.0);
            let mut flat = None;
            for _ in 0..240 {
                logic::update(&mut f.w);
                let health = body.filter(|_| f.w.isThere(truck)).map_or(0.0, |body| f.w[body].m_currentHealth);
                if health <= 0.0 && flat.is_none() {
                    flat = Some(f.pos(tank).x)
                }
            }
            if isEnemy {
                assert!(flat.is_some_and(|x| x > 50.0 && x < 75.0), "{order:?}: {flat:?}");
                assert!(f.away(tank, 200.0, 0.0) < NEAR, "{order:?}: {:?}", f.pos(tank))
            } else {
                assert!(flat.is_none(), "{order:?}: {flat:?}")
            }
        }
    }
}

/// Whoever comes up behind a slower one goes as fast as that one, and not through him.
#[test]
fn nobody_drives_through_who_is_before_him() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order);
        let (slow, fast) = (f.put(f.tank, 40.0, 0.0), f.put(f.truck, 0.0, 0.0));
        f.send(slow, 400.0, 0.0);
        f.send(fast, 400.0, 0.0);
        let mut nearest = Real::MAX;
        for _ in 0..220 {
            logic::update(&mut f.w);
            let (a, b) = (f.pos(slow), f.pos(fast));
            let apart = (a - b).length();
            nearest = if apart < nearest { apart } else { nearest }
        }
        assert!(nearest > 12.0 && f.pos(fast).x > 150.0, "{order:?}: {nearest}, {:?} behind {:?}", f.pos(fast), f.pos(slow))
    }
}

/// Two who come from opposite sides do not stand before each other for ever, though there is no path finder here that leads them around.
#[test]
fn two_who_meet_get_where_they_want() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order);
        let (a, b) = (f.put(f.tank, 0.0, 0.0), f.put(f.tank, 200.0, 2.0));
        f.send(a, 200.0, 0.0);
        f.send(b, 0.0, 2.0);
        (0..700).for_each(|_| logic::update(&mut f.w));
        assert!(f.away(a, 200.0, 0.0) < 12.0 && f.away(b, 0.0, 2.0) < 12.0, "{order:?}: {:?} {:?}", f.pos(a), f.pos(b))
    }
}

/// A vehicle whose driver was shot belongs to whoever gets to it first, and he is in it then.
#[test]
fn a_soldier_takes_a_vehicle_without_a_driver() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order);
        let (truck, enemies) = (f.truck, f.enemies);
        let truck = f.putOf(enemies, truck, 60.0, 0.0);
        let men = [0.0, 1.0].map(|y| f.put(f.man, 0.0, y * 20.0));
        logic::update(&mut f.w);
        f.w.now(truck, |w| Object_setDisabledUntil(w, truck, DisabledType::DISABLED_UNMANNED, u32::MAX));
        men.iter().for_each(|man| f.order(*man, |w, ai| AIUpdateInterface::aiEnter(w, ai, truck, CommandSourceType::CMD_FROM_SCRIPT)));
        (0..200).for_each(|_| logic::update(&mut f.w));
        assert!(!f.w[truck].isDisabledByType(DisabledType::DISABLED_UNMANNED), "{order:?}");
        let player = |w: &World, it: Obj| w[w[it].m_team.unwrap()].m_player;
        assert_eq!(player(&f.w, truck), f.w[f.team].m_player, "{order:?}");
        assert_eq!(men.iter().filter(|man| f.w.isThere(**man)).count(), 1, "{order:?}")
    }
}

/// In the fast order whoever looks at somebody to whom he has just done something sees what was before. Nothing here does.
#[test]
fn nobody_looks_again_at_whom_he_has_changed() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order);
        let (tank, truck, man) = (f.tank, f.truck, f.man);
        let all: Vec<Obj> = (0..24).map(|i| f.put([tank, truck, man][i % 3], (i % 6) as Real * 25.0, (i / 6) as Real * 25.0)).collect();
        let enemies = f.enemies;
        for i in 0..6 {
            f.putOf(enemies, truck, 200.0, i as Real * 20.0);
        }
        let to = |x: Real, y: Real| move |w: &mut Now, all: &[Obj]| AIGroup_groupMoveToPosition(w, all, &at(x, y), false, CommandSourceType::CMD_FROM_PLAYER);
        f.w.now(all[0], |w| to(400.0, 50.0)(w, &all));
        (0..200).for_each(|_| logic::update(&mut f.w));
        f.w.now(all[0], |w| AIGroup_groupCreateFormation(w, &all, CommandSourceType::CMD_FROM_PLAYER));
        f.w.now(all[0], |w| to(0.0, 50.0)(w, &all));
        (0..200).for_each(|_| logic::update(&mut f.w));
        f.w.now(all[0], |w| AIGroup_groupScatter(w, &all, CommandSourceType::CMD_FROM_PLAYER));
        (0..100).for_each(|_| logic::update(&mut f.w))
    }
    assert_eq!(world::readAgain(), Vec::<String>::new())
}

/// Found by a recording of the program that was sold: a tank that brakes and stands exactly on its goal has a brake of 0 / 0, and with that it still slows down on the next ten steps of its way.
#[test]
fn who_stood_exactly_on_his_goal_slows_down() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order);
        let tank = f.put(f.tank, 0.0, 0.0);
        f.w.now(tank, |w| {
            let set = w[w[tank].m_ai.unwrap()].m_locomotorSet.unwrap();
            let physics = w[tank].m_physics.unwrap();
            let mut tread = w[set].m_locomotors[0].clone();
            let mut go = |w: &mut Now, brakes: bool, speed: Real, x: Real, wanted: Real| {
                tread.setFlag(Locomotor_LocoFlag::IS_BRAKING, brakes);
                w[physics].m_vel = at(speed, 0.0);
                w[physics].m_accel = at(0.0, 0.0);
                tread.locoUpdate_moveTowardsPosition(w, &at(x, 0.0), x, wanted, &mut false);
                w[physics].m_accel.x
            };
            go(w, true, 0.0, 0.0, 1.0);
            let slower = go(w, false, 0.5, 9.0, 0.25);
            assert!((slower + 0.25).abs() < 0.001, "{order:?}: {slower}")
        })
    }
}
