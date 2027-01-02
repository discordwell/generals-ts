//! A base from its first money to its end, with things that are made up here, in both orders: what is built costs, takes its time and gives power; what is ordered comes out of the door and goes to its place; what is sold and
//! given up brings money back; and who has nothing left has lost.

#![allow(clippy::unwrap_used)]

use bitflags::KindOfMaskType;
use damage::{DestroyDie, InactiveBody};
use economy::{DozerAIUpdate, ProductionUpdate, QueueProductionExitUpdate, SupplyCenterDockUpdate, SupplyTruckAIUpdate, SupplyWarehouseDockUpdate};
use enums::*;
use math::basetype::Coord3D;
use object::{CONSTRUCTION_COMPLETE, *};
use players::*;
use scripts::{Begin, Condition, Parameter, Script, ScriptAction, ScriptEngine, ScriptList};
use small::{MaxHealthUpgrade, SupplyCenterCreate, SupplyWarehouseCreate};
use std::sync::Arc;
use threads::Threads;
use world::{Class, Order, World};

const FAST: Order = Order::Fast(1);
const SECOND: i32 = 30;

struct Base {
    w: World,
    dozer: ThingTemplateRef,
    plant: ThingTemplateRef,
    barracks: ThingTemplateRef,
    soldier: ThingTemplateRef,
    warehouse: ThingTemplateRef,
    center: ThingTemplateRef,
    truck: ThingTemplateRef,
    mine: ThingTemplateRef,
    beacon: ThingTemplateRef,
    better: UpgradeTemplateRef,
    me: Idx<Player>,
}

fn base(order: Order) -> Base {
    baseWhere(order, false)
}
/// `known`: each player is told only what he can see, as where a machine plays the match for all.
fn baseWhere(order: Order, known: bool) -> Base {
    use KindOfType as K;
    let mut rules = Rules { known, ..Rules::default() };
    let global = &mut rules.TheGlobalData;
    (global.m_gravity, global.m_groundStiffness, global.m_sellPercentage) = (-1.0, 0.5, 0.5);
    (global.m_MinLowEnergyProductionSpeed, global.m_MaxLowEnergyProductionSpeed, global.m_LowEnergyPenaltyModifier) = (0.5, 0.8, 1.0);
    global.m_allowedHeightVariationForBuilding = 10.0;
    let legs = LocomotorTemplate {
        m_surfaces: LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32,
        m_maxSpeed: 1.0,
        m_maxSpeedDamaged: 1.0,
        m_maxTurnRate: 0.2,
        m_maxTurnRateDamaged: 0.2,
        m_acceleration: 0.5,
        m_accelerationDamaged: 0.5,
        m_braking: 1.0,
        m_appearance: LocomotorAppearance::LOCO_LEGS_TWO,
        m_stickToGround: true,
        ..Default::default()
    };
    let legs = rules.TheLocomotorStore.put(rules.TheNameKeyGenerator.nameToKey(b"legs"), legs, false);
    let goes = || AIUpdateModuleData { m_locomotorTemplates: vec![(LocomotorSetType::LOCOMOTORSET_NORMAL, vec![legs])], ..Default::default() };
    let body = |health| ActiveBodyModuleData { m_maxHealth: health, m_initialHealth: health, ..Default::default() };
    let info = |class, data| ModuleInfo { class, data, ..Default::default() };
    let box_ = GeometryInfo::new(GeometryType::GEOMETRY_BOX, false, 20.0, 20.0, 20.0);

    let mut thing = |name: &str,
                     kinds: &[KindOfType],
                     cost: u16,
                     seconds: Real,
                     modules: Vec<ModuleInfo>,
                     before: ThingTemplateRef,
                     change: &dyn Fn(&mut ThingTemplate)| {
        let needs = ProductionPrerequisite { m_prereqUnits: vec![PrereqUnitRec { unit: before, ..Default::default() }], ..Default::default() };
        let mut template = ThingTemplate {
            m_nameString: name.as_bytes().into(),
            m_kindof: KindOfMaskType::of(kinds.iter().copied()),
            m_buildCost: cost,
            m_buildTime: seconds,
            m_behaviorModuleInfo: modules,
            m_prereqInfo: if before.is_some() { vec![needs] } else { vec![] },
            ..Default::default()
        };
        change(&mut template);
        rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), template, false)
    };
    let nothing = ThingTemplateRef::NONE;
    let mut datas = ModuleDatas::default();
    let physics = || PhysicsBehaviorModuleData { m_mass: 5.0, ..Default::default() };
    let modules = vec![
        info(PhysicsBehavior::NUMBER, datas.add(physics())),
        info(ActiveBody::NUMBER, datas.add(body(100.0))),
        info(
            DozerAIUpdate::NUMBER,
            datas.add(DozerAIUpdateModuleData { base: goes(), m_repairHealthPercentPerSecond: 0.025, m_boredTime: 120.0, m_boredRange: 300.0 }),
        ),
    ];
    let dozer = thing("dozer", &[K::KINDOF_VEHICLE, K::KINDOF_DOZER], 300, 5.0, modules, nothing, &|_| {});
    let structure = [K::KINDOF_STRUCTURE, K::KINDOF_IMMOBILE, K::KINDOF_MP_COUNT_FOR_VICTORY];
    // Vehicles are repaired there too.
    let pad = [K::KINDOF_STRUCTURE, K::KINDOF_IMMOBILE, K::KINDOF_MP_COUNT_FOR_VICTORY, K::KINDOF_REPAIR_PAD];
    let plant = thing("plant", &pad, 1200, 10.0, vec![info(ActiveBody::NUMBER, datas.add(body(500.0)))], nothing, &|it| {
        (it.m_energyProduction, it.m_geometryInfo) = (5, box_.clone())
    });
    let modules = vec![
        info(ActiveBody::NUMBER, datas.add(body(500.0))),
        info(ProductionUpdate::NUMBER, datas.add(ProductionUpdateModuleData::default())),
        info(
            QueueProductionExitUpdate::NUMBER,
            datas.add(QueueProductionExitUpdateModuleData {
                m_naturalRallyPoint: Coord3D { x: 40.0, y: 0.0, z: 0.0 },
                m_exitDelayData: 10,
                ..Default::default()
            }),
        ),
    ];
    let barracks = thing("barracks", &structure, 500, 5.0, modules, plant, &|it| (it.m_energyProduction, it.m_geometryInfo) = (-5, box_.clone()));
    let mux = UpgradeMuxData { m_activationUpgradeNames: vec!["better".into()], ..Default::default() };
    let modules = vec![
        info(PhysicsBehavior::NUMBER, datas.add(physics())),
        info(ActiveBody::NUMBER, datas.add(body(100.0))),
        info(AIUpdateInterface::NUMBER, datas.add(goes())),
        info(
            MaxHealthUpgrade::NUMBER,
            datas.add(MaxHealthUpgradeModuleData {
                base: UpgradeModuleData { m_upgradeMuxData: mux, ..Default::default() },
                m_addMaxHealth: 50.0,
                m_maxHealthChangeType: MaxHealthChangeType::ADD_CURRENT_HEALTH_TOO,
            }),
        ),
    ];
    let soldier = thing("soldier", &[K::KINDOF_INFANTRY], 100, 5.0, modules, barracks, &|_| {});
    let warehouse = thing("warehouse", &[K::KINDOF_STRUCTURE, K::KINDOF_IMMOBILE, K::KINDOF_SUPPLY_SOURCE], 0, 1.0, vec![], nothing, &|it| {
        it.m_geometryInfo = box_.clone()
    });
    let dock = || DockUpdateModuleData { m_numberApproachPositionsData: 3, ..Default::default() };
    let center = thing("center", &[K::KINDOF_STRUCTURE, K::KINDOF_IMMOBILE, K::KINDOF_CASH_GENERATOR], 300, 5.0, vec![], nothing, &|it| {
        it.m_geometryInfo = box_.clone()
    });
    let truck = thing("truck", &[K::KINDOF_VEHICLE, K::KINDOF_HARVESTER], 100, 5.0, vec![], nothing, &|it| {
        it.m_geometryInfo = GeometryInfo::new(GeometryType::GEOMETRY_CYLINDER, true, 10.0, 5.0, 5.0)
    });
    let small = GeometryInfo::new(GeometryType::GEOMETRY_CYLINDER, true, 5.0, 5.0, 5.0);
    let modules = vec![info(ActiveBody::NUMBER, datas.add(body(100.0)))];
    let mine = thing("mine", &[K::KINDOF_MINE, K::KINDOF_IMMOBILE], 0, 1.0, modules, nothing, &|it| it.m_geometryInfo = small.clone());
    let modules = vec![info(InactiveBody::NUMBER, datas.add(BehaviorModuleData::default())), info(DestroyDie::NUMBER, datas.add(DieModuleData::default()))];
    let beacon = thing("beacon", &[K::KINDOF_IMMOBILE], 0, 1.0, modules, nothing, &|_| {});
    let goesFast = SupplyTruckAIUpdateModuleData {
        base: goes(),
        m_maxBoxesData: 4,
        m_centerDelay: 30,
        m_warehouseDelay: 15,
        m_warehouseScanDistance: 500.0,
        ..Default::default()
    };
    let create = || CreateModuleData::default();
    rules.TheThingFactory[warehouse].m_behaviorModuleInfo = vec![
        info(ActiveBody::NUMBER, datas.add(body(500.0))),
        info(SupplyWarehouseDockUpdate::NUMBER, datas.add(SupplyWarehouseDockUpdateModuleData { base: dock(), m_startingBoxesData: 10, ..Default::default() })),
        info(SupplyWarehouseCreate::NUMBER, datas.add(create())),
    ];
    rules.TheThingFactory[center].m_behaviorModuleInfo = vec![
        info(ActiveBody::NUMBER, datas.add(body(500.0))),
        info(SupplyCenterDockUpdate::NUMBER, datas.add(SupplyCenterDockUpdateModuleData { base: dock(), ..Default::default() })),
        info(SupplyCenterCreate::NUMBER, datas.add(create())),
    ];
    rules.TheThingFactory[truck].m_behaviorModuleInfo = vec![
        info(PhysicsBehavior::NUMBER, datas.add(physics())),
        info(ActiveBody::NUMBER, datas.add(body(100.0))),
        info(SupplyTruckAIUpdate::NUMBER, datas.add(goesFast)),
    ];
    rules.TheGlobalData.m_baseValuePerSupplyBox = 100;
    rules.moduleDatas = datas;
    rules.TheThingFactory[barracks].m_commandSetString = "soldiers".into();
    rules.TheThingFactory[dozer].m_commandSetString = "buildings".into();
    let upgrade =
        UpgradeTemplate { m_name: "better".into(), m_cost: 900, m_buildTime: 3.0, m_upgradeMask: bitflags::UpgradeMaskType::bit(0), ..Default::default() };
    let side = PlayerTemplate { m_beaconTemplate: "beacon".into(), ..Default::default() };
    rules.ThePlayerTemplateStore.put(rules.TheNameKeyGenerator.nameToKey(b"side"), side, false);
    for (rank, points) in [(1, 0), (2, 100), (3, 200)] {
        rules.TheRankInfoStore.put(NameKeyType(rank), RankInfo { m_skillPointsNeeded: points, ..Default::default() }, false);
    }
    let better = rules.TheUpgradeCenter.put(rules.TheNameKeyGenerator.nameToKey(b"better"), upgrade, false);
    let build = |command, what| CommandButton { m_command: command, m_thingTemplate: what, ..Default::default() };
    let (constructs, trains) = (GUICommandType::GUI_COMMAND_DOZER_CONSTRUCT, GUICommandType::GUI_COMMAND_UNIT_BUILD);
    let improves = CommandButton { m_command: GUICommandType::GUI_COMMAND_PLAYER_UPGRADE, m_upgradeTemplate: better, ..Default::default() };
    let buttons = [build(trains, soldier), improves, build(constructs, plant), build(constructs, barracks), build(constructs, center)];
    let names = ["train", "improve", "build a plant", "build a barracks", "build a center"];
    let buttons = Vec::from_iter(names.into_iter().zip(buttons).map(|(name, button)| {
        let button = CommandButton { m_name: name.into(), ..button };
        rules.TheControlBar.m_commandButtons.put(rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), button, false)
    }));
    for (name, buttons) in [("soldiers", &buttons[..2]), ("buildings", &buttons[2..])] {
        let mut set = CommandSet::default();
        set.m_command[..buttons.len()].copy_from_slice(buttons);
        rules.TheControlBar.m_commandSets.put(rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), set, false);
    }

    let mut w = logic::begin(order, 7, Arc::new(rules), 3, Arc::new(Threads::new(if order == FAST { 3 } else { 1 })));
    let me = w.the::<PlayerList>().getNthPlayer(1);
    w[me].m_money.m_money = 5000;
    for player in 0..3 {
        let list = w.the_mut::<PlayerList>();
        list.setPlayerRelationship(0, player, Relationship::NEUTRAL);
        list.setPlayerRelationship(player, 0, Relationship::NEUTRAL)
    }
    w.now_nobody(|w| PartitionManager_revealMapForPlayerPermanently(w, 1));
    Base { w, dozer, plant, barracks, soldier, warehouse, center, truck, mine, beacon, better, me }
}
fn at(x: Real, y: Real) -> Coord3D {
    Coord3D { x, y, z: 0.0 }
}

impl Base {
    fn put(&mut self, template: ThingTemplateRef, player: u8, x: Real, y: Real) -> Obj {
        let team = self.w[self.w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam;
        self.w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, template, team);
            setPosition(&mut w.be(it), &at(x, y));
            it
        })
    }
    fn steps(&mut self, count: i32) {
        (0..count).for_each(|_| logic::update(&mut self.w))
    }
    /// So many steps until it is so, or it fails.
    #[track_caller]
    fn until(&mut self, most: i32, is: impl Fn(&Base) -> bool) -> i32 {
        for step in 0..most {
            if is(self) {
                return step;
            }
            logic::update(&mut self.w)
        }
        panic!("not in {most} steps")
    }
    /// What the order of a player to build does
    fn build(&mut self, dozer: Obj, what: ThingTemplateRef, x: Real, y: Real) -> Option<Obj> {
        let before = self.w.nextObjectID();
        self.w.now(dozer, |w| BuildAssistant_buildObjectNow(w, dozer, what, &at(x, y), 0.0));
        self.w.find(before)
    }
    /// One that is there already
    fn have(&mut self, what: ThingTemplateRef, x: Real, y: Real) -> Obj {
        self.put(what, 1, x, y)
    }
    fn train(&mut self, producer: Obj, number: i32) {
        let soldier = self.soldier;
        self.w.now(producer, |w| ProductionUpdate_queueCreateUnit(w, producer, soldier, number))
    }
    fn money(&self) -> u32 {
        self.w[self.me].m_money.m_money
    }
    fn power(&self) -> (i32, i32) {
        (self.w[self.me].m_energy.m_energyProduction, self.w[self.me].m_energy.m_energyConsumption)
    }
    fn count(&self, template: ThingTemplateRef) -> usize {
        self.w.all::<Object>().filter(|it| self.w[*it].m_template == template && !self.w[*it].isEffectivelyDead()).count()
    }
    fn isFinished(&self, it: Obj) -> bool {
        !self.w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
    }
    fn health(&self, it: Obj) -> Real {
        self.w[self.w.down::<_, ActiveBody>(self.w[it].m_body.unwrap()).unwrap()].m_currentHealth
    }
    fn isAtWork(&self, dozer: Obj) -> bool {
        self.w[self.w[dozer].m_ai.unwrap().cast::<DozerAIUpdate>()].m_work.isAnyTaskPending()
    }
    fn away(&self, it: Obj, x: Real, y: Real) -> Real {
        (*self.w[it].getPosition() - at(x, y)).length()
    }
}

/// A dozer gets an order: the money goes at once, he drives there, the building grows for as long as its template says, with it its health, and gives power when it is finished and not before.
#[test]
fn a_dozer_builds() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let dozer = b.put(b.dozer, 1, 0.0, 0.0);
        b.steps(SECOND);
        // What needs something else first cannot be built, and costs nothing.
        assert!(b.build(dozer, b.barracks, 200.0, 0.0).is_none() && b.money() == 5000, "{order:?}");
        let plant = b.build(dozer, b.plant, 200.0, 0.0).unwrap();
        assert_eq!((b.money(), b.power(), b.w[plant].m_constructionPercent, b.health(plant)), (3800, (0, 0), 0.0, 1.0));

        let way = b.until(20 * SECOND, |b| b.w[plant].m_constructionPercent > 0.0);
        assert!(way > 3 * SECOND, "{order:?}: he was there after {way} steps");
        // Without any power nothing goes faster than at half its speed, as in the original.
        let time = b.until(30 * SECOND, |b| b.isFinished(plant));
        assert!((time - 20 * SECOND).abs() <= 1, "{order:?}: {time}");
        assert!((b.health(plant) - 500.0).abs() < 1.5 && b.w[plant].m_constructionPercent == CONSTRUCTION_COMPLETE);
        assert_eq!(b.power(), (5, 0));
        b.until(3, |b| !b.isAtWork(dozer));
        // He drives away from it, and builds the next one: now he can.
        b.steps(5 * SECOND);
        assert!(b.away(dozer, 200.0, 0.0) > 20.0, "{:?}", b.w[dozer].getPosition());
        let barracks = b.build(dozer, b.barracks, 100.0, 0.0).unwrap();
        b.until(5 * SECOND, |b| b.w[barracks].m_constructionPercent > 0.0);
        let time = b.until(10 * SECOND, |b| b.isFinished(barracks));
        assert!((time - 5 * SECOND).abs() <= 1, "{order:?}: {time}");
        assert_eq!((b.money(), b.power()), (3300, (5, 5)));
        assert_eq!(b.w[b.me].m_scoreKeeper.m_totalMoneySpent, 1700);
    }
}

/// Whoever is told to build in frame 0, with which a game begins, goes there and builds.
#[test]
fn a_dozer_builds_who_was_told_in_the_first_frame() {
    let mut b = base(FAST);
    b.w.frame = 0;
    let dozer = b.put(b.dozer, 1, 0.0, 0.0);
    let plant = b.build(dozer, b.plant, 200.0, 0.0).unwrap();
    b.until(60 * SECOND, |b| b.isFinished(plant));
}

/// Mines lie where somebody builds. As long as he builds they stay. When the building is finished those of the enemy go off, and his own are taken away.
#[test]
fn a_finished_building_clears_the_mines_beneath_it() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        b.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        let dozer = b.put(b.dozer, 1, 0.0, 0.0);
        let [own, enemys, beside] = [(1, 190.0), (2, 210.0), (1, 260.0)].map(|(player, x)| b.put(b.mine, player, x, 0.0));
        b.steps(SECOND);
        let plant = b.build(dozer, b.plant, 200.0, 0.0).unwrap();
        b.until(30 * SECOND, |b| b.w[plant].m_constructionPercent > 90.0);
        assert_eq!([own, enemys, beside].map(|it| b.w[it].isDestroyed() || b.w[it].isEffectivelyDead()), [false; 3], "{order:?}");
        b.until(5 * SECOND, |b| b.isFinished(plant));
        b.steps(1);
        assert_eq!(b.count(b.mine), 1, "{order:?}");
        assert!(!b.w[beside].isEffectivelyDead(), "{order:?}")
    }
}

/// A saved game does not have what he was just about to do for his work, only which work it is. Loaded he looks for a place to work from, and does not drop it.
#[test]
fn a_dozer_goes_on_after_loading() {
    use xfer::Snapshot;
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let dozer = b.put(b.dozer, 1, 0.0, 0.0);
        b.steps(SECOND);
        let plant = b.build(dozer, b.plant, 200.0, 0.0).unwrap();
        b.until(20 * SECOND, |b| b.w[plant].m_constructionPercent > 10.0);
        let ai = b.w[dozer].m_ai.unwrap().cast::<DozerAIUpdate>();
        b.w.now(dozer, |w| {
            let mut save = xfer::XferSave::default();
            w[ai].m_work.xfer(&mut save).unwrap();
            w[ai].m_work = Default::default();
            w[ai].m_work.xfer(&mut xfer::XferLoad::new(&save.data)).unwrap()
        });
        for _ in 0..SECOND {
            b.steps(1);
            assert_eq!(b.w[ai].m_work.m_currentTask, DozerTask::DOZER_TASK_BUILD, "{order:?}")
        }
        b.until(30 * SECOND, |b| b.isFinished(plant));
    }
}

/// Another order takes him away. What he has begun stays as it is, and grows on when he is sent back. Given up it brings all its money back.
#[test]
fn a_building_is_left_and_resumed_and_given_up() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let dozer = b.put(b.dozer, 1, 0.0, 0.0);
        let plant = b.build(dozer, b.plant, 60.0, 0.0).unwrap();
        b.until(20 * SECOND, |b| b.w[plant].m_constructionPercent > 30.0);
        b.w.now(dozer, |w| AIGroup_groupMoveToPosition(w, &[dozer], &at(-100.0, 0.0), false, CommandSourceType::CMD_FROM_PLAYER));
        b.steps(2);
        let left = b.w[plant].m_constructionPercent;
        b.steps(5 * SECOND);
        assert!(b.w[plant].m_constructionPercent == left && !b.isAtWork(dozer), "{order:?}");
        b.w.now(dozer, |w| AIGroup_groupResumeConstruction(w, &[dozer], plant, CommandSourceType::CMD_FROM_PLAYER));
        b.until(20 * SECOND, |b| b.w[plant].m_constructionPercent > left + 10.0);
        assert_eq!(b.money(), 3800);
        // How it falls is told by modules that it does not have here.
        b.w.now(plant, |w| {
            GameLogic_cancelConstruct(w, plant);
            TheGameLogic_destroyObject(w, plant)
        });
        b.until(10 * SECOND, |b| !b.isAtWork(dozer));
        assert_eq!((b.money(), b.power()), (5000, (0, 0)), "{order:?}")
    }
}

/// The next building is ordered while he is at work on one: he leaves that as it is and builds the next.
#[test]
fn a_dozer_at_work_is_sent_to_the_next_building() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let dozer = b.put(b.dozer, 1, 0.0, 0.0);
        let first = b.build(dozer, b.plant, 60.0, 0.0).unwrap();
        b.until(20 * SECOND, |b| b.w[first].m_constructionPercent > 20.0);
        let second = b.build(dozer, b.plant, 60.0, 150.0).unwrap();
        b.steps(2);
        let left = b.w[first].m_constructionPercent;
        b.until(20 * SECOND, |b| b.w[second].m_constructionPercent > 0.0);
        b.until(30 * SECOND, |b| b.isFinished(second));
        assert_eq!((b.w[first].m_constructionPercent, b.isFinished(first)), (left, false), "{order:?}")
    }
}

/// A soldier costs, takes his time, comes out of the door and goes to the place in front of it, or to where the player wants him. With too little power it takes longer.
#[test]
fn a_barracks_trains() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let plant = b.have(b.plant, -200.0, 0.0);
        let barracks = b.have(b.barracks, 0.0, 0.0);
        assert_eq!(b.power(), (5, 5));
        b.train(barracks, 1);
        assert_eq!(b.money(), 4900);
        let time = b.until(10 * SECOND, |b| b.count(b.soldier) == 1);
        assert_eq!(time, 5 * SECOND, "{order:?}");
        let soldier = b.w.all::<Object>().find(|it| b.w[*it].m_template == b.soldier).unwrap();
        b.steps(4 * SECOND);
        // The place in front of the door, and two cells further
        assert!(b.away(soldier, 60.0, 0.0) < 3.0, "{order:?}: {:?}", b.w[soldier].getPosition());

        // Two in a row: one after the other, and they go to where the player wants them.
        b.w.now(barracks, |w| Object_setRallyPoint(w, barracks, &at(100.0, 80.0)));
        b.train(barracks, 2);
        b.train(barracks, 3);
        b.until(6 * SECOND, |b| b.count(b.soldier) == 2);
        assert_eq!(b.until(6 * SECOND, |b| b.count(b.soldier) == 3), 5 * SECOND);
        b.steps(8 * SECOND);
        // By the rules of large battles nobody stands in somebody else.
        let near = if order == FAST { 15.0 } else { 3.0 };
        assert_eq!(b.w.all::<Object>().filter(|it| b.away(*it, 100.0, 80.0) < near).count(), 2, "{order:?}");

        // Without the power plant it goes at half the speed.
        b.w.now(plant, |w| TheGameLogic_destroyObject(w, plant));
        b.steps(1);
        assert_eq!(b.power(), (0, 5));
        b.train(barracks, 4);
        assert_eq!(b.until(12 * SECOND, |b| b.count(b.soldier) == 4), 10 * SECOND, "{order:?}")
    }
}

/// What is cancelled is paid back, what is sold brings half of its price after three seconds and a half, and what it was making all of its own.
#[test]
fn money_comes_back() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        b.have(b.plant, -200.0, 0.0);
        let barracks = b.have(b.barracks, 0.0, 0.0);
        (1..=9).for_each(|number| b.train(barracks, number));
        b.train(barracks, 10);
        assert_eq!(b.money(), 5000 - 9 * 100, "no more than nine wait");
        b.w.now(barracks, |w| ProductionUpdate_cancelUnitCreate(w, barracks, 9));
        assert_eq!(b.money(), 5000 - 8 * 100);
        b.steps(10);
        b.w.now(barracks, |w| AIGroup_groupSell(w, &[barracks], CommandSourceType::CMD_FROM_PLAYER));
        assert_eq!(b.money(), 5000);
        b.until(10 * SECOND, |b| b.count(b.barracks) == 0);
        assert_eq!((b.money(), b.power()), (5250, (5, 0)), "{order:?}")
    }
}

/// A truck finds a warehouse by itself, loads box after box, brings them to its player's center, and is paid for each. When the warehouse is empty it stays at home.
#[test]
fn a_truck_brings_money() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let center = b.have(b.center, 0.0, 0.0);
        b.w.now(center, |w| economy::onBuildComplete(w, center));
        let warehouse = b.put(b.warehouse, 0, 200.0, 0.0);
        let truck = b.put(b.truck, 1, 30.0, 30.0);
        b.w.now(truck, |w| {
            let ai = Object::getSupplyTruckAI(w, truck).unwrap();
            SupplyTruckInterface::setForceWantingState(w, ai, true)
        });
        let first = b.until(40 * SECOND, |b| b.money() > 5000);
        assert_eq!(b.money(), 5400, "{order:?}: after {first} steps");
        let boxes = |b: &Base| b.w[b.w[warehouse].m_behaviors.iter().find_map(|it| it.down::<SupplyWarehouseDockUpdate>()).unwrap()].m_boxesStored;
        assert_eq!(boxes(&b), 6);
        b.until(120 * SECOND, |b| b.money() == 6000);
        b.steps(20 * SECOND);
        assert!(boxes(&b) == 0 && b.money() == 6000 && b.away(truck, 0.0, 0.0) < 110.0, "{order:?}: {:?}", b.w[truck].getPosition());
        assert_eq!(b.w[b.me].m_scoreKeeper.m_totalMoneyEarned, 1000)
    }
}

/// A truck that is gone at once, without dying, leaves its place before the warehouse to others.
#[test]
fn who_is_gone_keeps_no_place_at_a_dock() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let warehouse = b.put(b.warehouse, 0, 200.0, 0.0);
        let truck = b.put(b.truck, 1, 30.0, 30.0);
        let id = b.w.now(truck, |w| {
            let ai = w.mine(w[truck].m_ai.unwrap());
            let order = AICommandParms::new(AICommandType::AICMD_DOCK, CommandSourceType::CMD_FROM_PLAYER);
            AIInterface::aiDoCommand(w, ai, &AICommandParms { m_obj: Some(warehouse), ..order });
            w.getID(truck)
        });
        let dock = b.w[warehouse].m_behaviors.iter().find_map(|it| it.down::<SupplyWarehouseDockUpdate>()).unwrap();
        let hasPlace = move |b: &Base| b.w[dock].m_approachPositionOwners.contains(&id);
        b.until(10 * SECOND, hasPlace);
        b.w.now(truck, |w| TheGameLogic_destroyObject(w, truck));
        b.steps(2);
        assert!(!hasPlace(&b), "{order:?}")
    }
}

/// An upgrade costs, takes its time, and everybody who knows it is better at once, and so is whoever comes later.
#[test]
fn an_upgrade_is_for_all() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        b.have(b.plant, -200.0, 0.0);
        let (barracks, soldier) = (b.have(b.barracks, 0.0, 0.0), b.put(b.soldier, 1, 50.0, 50.0));
        let (better, name) = (b.better, b.w.rules::<Rules>().TheNameKeyGenerator.findKey(b"better").unwrap());
        for _ in 0..2 {
            b.w.now(barracks, |w| AIGroup_queueUpgrade(w, &[barracks], name));
            assert_eq!(b.money(), 4100, "only once")
        }
        // It has no number, and whoever takes back the unit without one takes back nothing.
        b.w.now(barracks, |w| ProductionUpdate_cancelUnitCreate(w, barracks, 0));
        assert_eq!(b.money(), 4100);
        let mask = b.w.rules::<Rules>().TheUpgradeCenter[better].m_upgradeMask;
        assert!(b.w[b.me].hasUpgradeInProduction(mask) && b.health(soldier) == 100.0);
        let me = b.me;
        assert_eq!(b.until(5 * SECOND, |b| b.w[me].hasUpgradeComplete(mask)), 3 * SECOND, "{order:?}");
        assert!(!b.w[b.me].hasUpgradeInProduction(mask) && b.health(soldier) == 150.0, "{}", b.health(soldier));
        let later = b.put(b.soldier, 1, 60.0, 60.0);
        assert_eq!(b.health(later), 150.0)
    }
}

/// A script can give a kind of thing another button or take one away, and then it can make what its buttons say now. That counted for the page alone: in a mission whose command center researches something by a button that the map gives it nothing came of it.
#[test]
fn a_button_from_a_script_counts() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let (plant, barracks) = (b.have(b.plant, -200.0, 0.0), b.have(b.barracks, 0.0, 0.0));
        let name = b.w.rules::<Rules>().TheNameKeyGenerator.findKey(b"better").unwrap();
        let puts = |b: &mut Base, place: &str, button: &str| b.w.the_mut::<GameLogic>().m_controlBarOverrides.insert(place.into(), button.into());
        puts(&mut b, "1soldiers", "");
        b.w.now(barracks, |w| AIGroup_queueUpgrade(w, &[barracks, plant], name));
        assert_eq!(b.money(), 5000, "{order:?}: nobody has the button");
        puts(&mut b, "7soldiers", "improve");
        b.w.now(barracks, |w| AIGroup_queueUpgrade(w, &[barracks], name));
        assert_eq!(b.money(), 4100, "{order:?}: in another place");
        b.train(barracks, 1);
        puts(&mut b, "0soldiers", "improve");
        b.train(barracks, 2);
        assert_eq!(b.money(), 4000, "{order:?}: soldiers only as long as it had the button for them")
    }
}

/// Whoever waits at a warehouse and is gone before he has another turn, as a worker who dies of poison, does not keep his place there. It was taken for ever, and with each of them fewer could load.
#[test]
fn who_is_gone_keeps_no_place_at_a_warehouse() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let center = b.have(b.center, 0.0, 0.0);
        b.w.now(center, |w| economy::onBuildComplete(w, center));
        let warehouse = b.put(b.warehouse, 0, 200.0, 0.0);
        let dock = b.w[warehouse].m_behaviors.iter().find_map(|it| it.down::<SupplyWarehouseDockUpdate>()).unwrap();
        let hasPlace = |b: &Base, number: u32| b.w[dock].m_approachPositionOwners.iter().any(|owner| owner.0 as u32 == number);
        let begin = |b: &mut Base| {
            let truck = b.put(b.truck, 1, 30.0, 30.0);
            b.w.now(truck, |w| {
                let ai = Object::getSupplyTruckAI(w, truck).unwrap();
                SupplyTruckInterface::setForceWantingState(w, ai, true)
            });
            truck
        };
        let truck = begin(&mut b);
        let number = b.w.number(truck);
        b.until(20 * SECOND, |b| hasPlace(b, number));
        b.w.now(truck, |w| TheGameLogic_destroyObject(w, truck));
        b.until(3, |b| !b.w.isThere(truck));
        assert!(!hasPlace(&b, number), "{order:?}");
        // And so the next one gets it.
        let next = begin(&mut b);
        b.until(40 * SECOND, |b| b.w[dock].m_boxesStored < 10);
        assert!(b.w.isThere(next))
    }
}

/// A dozer that has nothing to do for a while repairs what is broken near by.
#[test]
fn a_dozer_repairs() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let plant = b.have(b.plant, 60.0, 0.0);
        let dozer = b.put(b.dozer, 1, 0.0, 0.0);
        let body = b.w.down::<_, ActiveBody>(b.w[plant].m_body.unwrap()).unwrap();
        b.w[body].m_currentHealth = 400.0;
        b.w.now(dozer, |w| AIGroup_groupRepair(w, &[dozer], plant, CommandSourceType::CMD_FROM_PLAYER));
        // 2.5 of 100 in a second
        let time = b.until(30 * SECOND, |b| b.health(plant) == 500.0);
        assert!((8 * SECOND..14 * SECOND).contains(&time), "{order:?}: {time}");
        b.until(3, |b| !b.isAtWork(dozer));
        b.w[body].m_currentHealth = 490.0;
        b.until(20 * SECOND, |b| b.health(plant) == 500.0);
    }
}

/// He builds, and something waits for his repair. Told to be repaired himself he breaks both off, as in the original: that is two orders, and between them he has taken up the other one.
#[test]
fn a_dozer_that_is_sent_to_be_repaired_drops_all_his_work() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let (broken, pad) = (b.have(b.plant, 200.0, 0.0), b.have(b.plant, 0.0, 200.0));
        let dozer = b.put(b.dozer, 1, 0.0, 0.0);
        for it in [broken, dozer] {
            let body = b.w.down::<_, ActiveBody>(b.w[it].m_body.unwrap()).unwrap();
            b.w[body].m_currentHealth = 50.0
        }
        b.steps(1);
        b.w.now(dozer, |w| AIGroup_groupRepair(w, &[dozer], broken, CommandSourceType::CMD_FROM_PLAYER));
        b.steps(1);
        let site = b.build(dozer, b.barracks, -100.0, 0.0).unwrap();
        b.until(20 * SECOND, |b| b.w[site].m_constructionPercent > 5.0);
        b.w.now(dozer, |w| AIGroup_groupGetRepaired(w, &[dozer], pad, CommandSourceType::CMD_FROM_PLAYER));
        b.steps(3);
        assert!(!b.isAtWork(dozer), "{order:?}")
    }
}

/// His site is shot while he builds there, and something waits for his repair: in the original he sees it in one turn, drops the work in the next and sets out in the third. He lost one more, since the end of the old work was
/// taken for the end of the new one.
#[test]
fn a_dozer_whose_site_is_gone_goes_on_at_once() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let plant = b.have(b.plant, 200.0, 0.0);
        let dozer = b.put(b.dozer, 1, 0.0, 0.0);
        let body = b.w.down::<_, ActiveBody>(b.w[plant].m_body.unwrap()).unwrap();
        b.w[body].m_currentHealth = 400.0;
        b.steps(1);
        b.w.now(dozer, |w| AIGroup_groupRepair(w, &[dozer], plant, CommandSourceType::CMD_FROM_PLAYER));
        b.steps(1);
        let site = b.build(dozer, b.barracks, -100.0, 0.0).unwrap();
        b.until(20 * SECOND, |b| b.w[site].m_constructionPercent > 5.0);
        b.w.now(site, |w| TheGameLogic_destroyObject(w, site));
        b.until(3, |b| !b.w.isThere(site));
        let ai = b.w[dozer].m_ai.unwrap();
        let time = b.until(SECOND, |b| b.w[ai].m_ignoreObstacleID.0 as u32 == b.w.number(plant));
        assert!(time <= 3, "{order:?}: after {time} turns");
    }
}

/// Optimized repairs what goes wrong around a building site: whoever stands on it builds from outside, whoever was disabled goes on, and two cannot begin in one place.
#[test]
fn a_site_is_repaired() {
    let mut b = base(FAST);
    b.have(b.plant, -200.0, 0.0);
    let (one, other) = (b.put(b.dozer, 1, 3.0, 2.0), b.put(b.dozer, 1, 80.0, 0.0));
    let site = b.build(one, b.barracks, 0.0, 0.0).unwrap();
    assert!(b.build(other, b.barracks, 10.0, 0.0).is_none() && b.money() == 4500, "the place is taken at once");
    b.until(10 * SECOND, |b| b.w[site].m_constructionPercent > 10.0);
    assert!(b.away(one, 0.0, 0.0) > 20.0, "{:?}", b.w[one].getPosition());

    b.w.now(one, |w| Object_setDisabledUntil(w, one, DisabledType::DISABLED_EMP, 1 << 20));
    b.steps(5);
    let percent = b.w[site].m_constructionPercent;
    b.steps(SECOND);
    assert!(b.w[site].m_constructionPercent == percent && !b.isAtWork(one));
    b.w.now(one, |w| Object_clearDisabled(w, one, DisabledType::DISABLED_EMP));
    b.until(20 * SECOND, |b| b.isFinished(site));
}

/// Who gives up leaves what he has to an ally that still lives, and has lost.
#[test]
fn who_gives_up_leaves_it_to_his_ally() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let ally = b.w.the::<PlayerList>().getNthPlayer(2);
        for (one, other) in [(1, 2), (2, 1)] {
            b.w.the_mut::<PlayerList>().setPlayerRelationship(one, other, Relationship::ALLIES)
        }
        let (plant, his) = (b.have(b.plant, 0.0, 0.0), b.put(b.plant, 2, 200.0, 0.0));
        b.w.now_nobody(|w| Player_selfDestruct(w, 1, true));
        b.steps(2);
        assert_eq!([plant, his].map(|it| b.w.now(it, |w| Object::getControllingPlayer(w, it))), [Some(ally); 2]);
        assert!(b.w[ally].m_money.countMoney() == 5000 && b.money() == 0 && b.w[ally].m_energy.m_energyProduction == 10, "{order:?}");
        assert!(b.w[b.me].m_isPlayerDead && !b.w[ally].m_isPlayerDead)
    }
}

/// Nobody builds where he sees nothing, and nobody goes on with what he does not see.
#[test]
fn nobody_builds_in_the_dark() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let dozer = b.put(b.dozer, 2, 0.0, 0.0);
        let his = b.w.the::<PlayerList>().getNthPlayer(2);
        b.w[his].m_money.m_money = 5000;
        let site = at(200.0, 0.0);
        let isLegal = |b: &mut Base| {
            let (plant, options) = (b.plant, enums::BuildAssistant_LocalLegalToBuildOptions::SHROUD_REVEALED.0);
            b.w.now(dozer, |w| economy::BuildAssistant::isLocationLegalToBuild(w, &site, plant, 0.0, options, Some(dozer), None))
        };
        assert!(isLegal(&mut b) == enums::LegalBuildCode::LBC_SHROUD && b.build(dozer, b.plant, 200.0, 0.0).is_none(), "{order:?}");
        b.w.now_nobody(|w| PartitionManager_doShroudReveal(w, &site, 300.0, 1 << 2));
        assert!(isLegal(&mut b) == enums::LegalBuildCode::LBC_OK && b.build(dozer, b.plant, 200.0, 0.0).is_some(), "{order:?}")
    }
}

/// Somebody hides where another one wants to build. To be refused would tell him so, and whoever asks for one place after the other would find them all. So the site stands there as anywhere else, and only the builder who comes there finds out: then it goes, and the money comes back.
#[test]
fn whoever_hides_is_not_found_by_asking_for_his_place() {
    for order in [Order::Exact, FAST] {
        let hides = |b: &mut Base, x: Real, isFound: bool| {
            b.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
            let spy = b.put(b.soldier, 2, x, 0.0);
            b.w[spy].setStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED, true);
            b.w[spy].setStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED, isFound);
            spy
        };
        let mut b = baseWhere(order, true);
        let (dozer, spy) = (b.put(b.dozer, 1, 0.0, 0.0), hides(&mut b, 200.0, false));
        b.steps(SECOND);
        let site = b.build(dozer, b.plant, 200.0, 0.0).unwrap();
        assert_eq!((b.money(), b.w[site].m_constructionPercent), (3800, 0.0), "{order:?}");
        let way = b.until(20 * SECOND, |b| b.w[site].isEffectivelyDead());
        b.steps(SECOND);
        assert!(way > 3 * SECOND && !b.w[spy].isEffectivelyDead(), "{order:?}: after {way} steps");
        assert_eq!((b.money(), b.w[site].m_constructionPercent), (5000, 0.0), "{order:?}");
        // How it falls is told by modules that it does not have here.
        b.w.now(site, |w| TheGameLogic_destroyObject(w, site));
        b.until(10 * SECOND, |b| !b.isAtWork(dozer));
        // Where nobody hides he builds.
        let site = b.build(dozer, b.plant, 400.0, 0.0).unwrap();
        b.until(20 * SECOND, |b| b.w[site].m_constructionPercent > 0.0);
        // Who has been found is in the way at once, and where everybody is told everything whoever hides is too.
        for (known, isFound) in [(true, true), (false, false)] {
            let mut b = baseWhere(order, known);
            let dozer = b.put(b.dozer, 1, 0.0, 0.0);
            hides(&mut b, 200.0, isFound);
            b.steps(SECOND);
            assert!(b.build(dozer, b.plant, 200.0, 0.0).is_none() && b.money() == 5000, "{order:?}, {known}")
        }
    }
}

/// Whoever has nothing left has lost, and what he still has goes with him. Then the other one has won.
#[test]
fn who_has_nothing_left_has_lost() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        b.w.the_mut::<VictoryConditions>().m_players = Players(0b110);
        b.have(b.plant, 0.0, 0.0);
        let (one, other) = (b.put(b.plant, 2, 300.0, 0.0), b.put(b.soldier, 2, 350.0, 0.0));
        let won = |b: &mut Base| b.w.now_nobody(|w| (VictoryConditions::hasAchievedVictory(w, 1), VictoryConditions::hasBeenDefeated(w, 2)));
        b.steps(5);
        assert_eq!(won(&mut b), (false, false));
        b.w.now(one, |w| Object_kill(w, one));
        b.steps(5);
        assert_eq!(won(&mut b), (false, false), "{order:?}");
        b.w.now(other, |w| Object_kill(w, other));
        b.steps(2);
        assert_eq!(won(&mut b), (true, true), "{order:?}");
        assert!(b.w[b.w.the::<PlayerList>().getNthPlayer(2)].m_isPlayerDead)
    }
}

/// The whole state goes into another world as bytes in the middle of it all, and both go on the same.
#[test]
fn another_world_builds_on() {
    for order in [Order::Exact, FAST] {
        let make = || {
            let mut b = base(order);
            let dozer = b.put(b.dozer, 1, 0.0, 0.0);
            b.have(b.plant, -200.0, 0.0);
            let barracks = b.have(b.barracks, 0.0, 100.0);
            b.build(dozer, b.plant, 100.0, 0.0);
            b.train(barracks, 1);
            b.train(barracks, 2);
            b
        };
        let (mut one, mut other) = (make(), make());
        one.steps(4 * SECOND);
        let mut bytes = Vec::new();
        one.w.put_state(&mut bytes);
        other.w.take_state(&mut &bytes[..]).unwrap();
        for _ in 0..12 * SECOND {
            logic::update(&mut one.w);
            logic::update(&mut other.w);
            assert_eq!(one.w.sums(), other.w.sums())
        }
        assert_eq!((one.count(one.soldier), one.count(one.plant), one.money()), (2, 2, 5000 - 1200 - 200))
    }
}

/// He goes, and does not come back to work, when his player has sent him elsewhere while he could do nothing. In Original he has forgotten his work in any case.
#[test]
fn who_was_disabled_does_as_he_was_told_last() {
    for (order, isToldElse) in [(Order::Exact, false), (FAST, false), (FAST, true)] {
        let mut b = base(order);
        let dozer = b.put(b.dozer, 1, 0.0, 0.0);
        let plant = b.build(dozer, b.plant, 60.0, 0.0).unwrap();
        b.until(20 * SECOND, |b| b.w[plant].m_constructionPercent > 10.0);
        b.w.now(dozer, |w| Object_setDisabledUntil(w, dozer, DisabledType::DISABLED_EMP, 1 << 20));
        b.steps(SECOND);
        assert!(!b.isAtWork(dozer), "{order:?}");
        b.w.now(dozer, |w| Object_clearDisabled(w, dozer, DisabledType::DISABLED_EMP));
        if isToldElse {
            b.w.now(dozer, |w| AIGroup_groupMoveToPosition(w, &[dozer], &at(-100.0, 0.0), false, CommandSourceType::CMD_FROM_PLAYER))
        }
        b.steps(30 * SECOND);
        assert_eq!(b.isFinished(plant), order == FAST && !isToldElse, "{order:?}, told something else: {isToldElse}")
    }
}

/// Somebody has shot at it while it was being built: finished it looks as it is.
#[test]
fn a_finished_building_shows_its_damage() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let dozer = b.put(b.dozer, 1, 0.0, 0.0);
        let plant = b.build(dozer, b.plant, 60.0, 0.0).unwrap();
        b.until(30 * SECOND, |b| b.w[plant].m_constructionPercent > 90.0);
        let body = b.w.down::<_, ActiveBody>(b.w[plant].m_body.unwrap()).unwrap();
        b.w[body].m_currentHealth -= 300.0;
        b.until(5 * SECOND, |b| b.isFinished(plant));
        assert!(b.w[plant].m_modelCondition.test(ModelConditionFlagType::MODELCONDITION_DAMAGED), "{order:?}: {}", b.health(plant))
    }
}

/// Mines around a captured building are still those of whoever laid them, and go with it.
#[test]
fn a_sold_building_takes_its_mines_along() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let plant = b.have(b.plant, 0.0, 0.0);
        let mines = [1, 2].map(|player| b.put(b.mine, player, 50.0, 0.0));
        let id = b.w.ask(|w| w.getID(plant));
        mines.iter().for_each(|mine| b.w[*mine].m_producerID = id);
        b.w.now(plant, |w| AIGroup_groupSell(w, &[plant], CommandSourceType::CMD_FROM_PLAYER));
        b.steps(1);
        assert_eq!(b.count(b.mine), 0, "{order:?}")
    }
}

/// A mission lets nobody rise above a rank. However many points he gets there, the game goes on.
#[test]
fn a_rank_is_the_last_one() {
    for order in [Order::Exact, FAST] {
        let (mut b, points) = (base(order), 1000);
        let me = b.me;
        b.w.the_mut::<GameLogic>().m_rankLevelLimit = 2;
        b.w.now_nobody(|w| Player::resetRank(w, me));
        assert_eq!([(); 2].map(|_| b.w.now_nobody(|w| Player::addSkillPoints(w, me, points))), [true, false], "{order:?}");
        assert_eq!((b.w[me].m_rankLevel, b.w[me].m_skillPoints), (2, 100), "{order:?}")
    }
}

/// A script of a mission destroys all that a player has, with his beacon. A computer stays in the game with its money, for the mission goes on with it; a person is out.
#[test]
fn a_computer_comes_back_in_a_mission() {
    for (order, isMission) in [(Order::Exact, true), (FAST, true), (FAST, false)] {
        let mut b = base(order);
        b.w.the_mut::<ScriptEngine>().m_isSinglePlayerGame = isMission;
        let computer = b.w.the::<PlayerList>().getNthPlayer(2);
        let side = b.w.rules::<Rules>().ThePlayerTemplateStore.iter().next().unwrap().0;
        (b.w[computer].m_playerType, b.w[computer].m_money.m_money) = (PlayerType::PLAYER_COMPUTER, 700);
        for player in [1, 2] {
            b.put(b.plant, player, 100.0 * player as Real, 0.0);
            b.put(b.beacon, player, 100.0 * player as Real, 100.0);
            let player = b.w.the::<PlayerList>().getNthPlayer(player);
            b.w[player].m_playerTemplate = side;
            b.w.now_nobody(|w| Player::killPlayer(w, player))
        }
        b.steps(1);
        assert_eq!((b.count(b.plant), b.w.all::<Object>().filter(|it| b.w[*it].m_template == b.beacon).count()), (0, 0), "{order:?}");
        assert!(b.w[b.me].m_isPlayerDead && b.money() == 0);
        assert_eq!((b.w[computer].m_isPlayerDead, b.w[computer].m_money.m_money), if isMission { (false, 700) } else { (true, 0) }, "{order:?}")
    }
}

/// A script sends all of a player's hunting. Who builds and who brings money stays at it.
#[test]
fn who_works_does_not_hunt() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let all = [b.soldier, b.dozer, b.truck].map(|it| b.put(it, 1, 0.0, 0.0));
        let parameter = Parameter { m_paramType: Parameter_ParameterType::SIDE, m_string: "one".into(), ..Default::default() };
        let hunt = ScriptAction { m_actionType: ScriptAction_ScriptActionType::PLAYER_HUNT, m_parms: vec![parameter] };
        let always = Condition { m_conditionType: Condition_ConditionType::CONDITION_TRUE, ..Default::default() };
        let script = Script { m_condition: vec![vec![always]], m_action: vec![hunt], ..Default::default() };
        let list = ScriptList { m_firstScript: vec![script], ..Default::default() };
        b.w.put(ScriptEngine::new(Begin { lists: vec![None, Some(list)], playerNames: vec!["".into(), "one".into()], ..Default::default() }));
        b.steps(3);
        let hunts = all.map(|it| b.w[b.w[it].m_ai.unwrap()].getCurrentStateID() == AIStateType::AI_HUNT.0 as u32);
        assert_eq!(hunts, [true, false, false], "{order:?}")
    }
}

/// What an ally leaves goes on with what it was at by the rules of large battles; in Original it stands still.
#[test]
fn what_an_ally_gives_goes_on() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        for (one, other) in [(1, 2), (2, 1)] {
            b.w.the_mut::<PlayerList>().setPlayerRelationship(one, other, Relationship::ALLIES)
        }
        b.put(b.plant, 2, 200.0, 0.0);
        let soldier = b.put(b.soldier, 1, 0.0, 0.0);
        b.w.now(soldier, |w| AIGroup_groupMoveToPosition(w, &[soldier], &at(0.0, 150.0), false, CommandSourceType::CMD_FROM_PLAYER));
        b.steps(SECOND);
        b.w.now_nobody(|w| Player_selfDestruct(w, 1, true));
        b.steps(8 * SECOND);
        assert_eq!(b.away(soldier, 0.0, 150.0) < 20.0, order == FAST, "{order:?}: {:?}", b.w[soldier].getPosition())
    }
}

/// Who is dead waits for no work. In the page the button of the idle workers went to him for as long as he lay there, and nobody was chosen by it.
#[test]
fn a_dead_dozer_does_not_wait_for_work() {
    for order in [Order::Exact, FAST] {
        let mut b = base(order);
        let dozer = b.put(b.dozer, 1, 0.0, 0.0);
        b.steps(5);
        assert!(b.w.ask(|w| economy::waitsForWork(w, dozer)), "{order:?}");
        b.w.now(dozer, |w| Object_kill(w, dozer));
        assert!(!b.w.ask(|w| economy::waitsForWork(w, dozer)), "{order:?}")
    }
}

/// Who captures the factory of a sister general can build there what he has at home: in Optimized he knows the science that hers asks for.
#[test]
fn a_sisters_soldiers_need_no_promotion() {
    let (hers, others) = (ScienceType(7), ScienceType(8));
    for order in [Order::Exact, FAST] {
        let mut rules = Rules::default();
        for (name, side, image, science) in
            [("own", "Blue", "soldier", None), ("hers", "Green", "soldier", Some(hers)), ("other", "Green", "tank", Some(others))]
        {
            let needs = ProductionPrerequisite { m_prereqSciences: science.into_iter().collect(), ..Default::default() };
            let template = ThingTemplate {
                m_nameString: name.into(),
                m_defaultOwningSide: side.into(),
                m_buttonImageName: image.into(),
                m_buildCost: 100,
                m_prereqInfo: vec![needs],
                ..Default::default()
            };
            rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), template, false);
        }
        let mut w = logic::begin(order, 7, Arc::new(rules), 2, Arc::new(Threads::new(1)));
        let me = w.the::<PlayerList>().getNthPlayer(1);
        w[me].m_side = "Blue".into();
        w.now_nobody(|w| Player::resetRank(w, me));
        assert_eq!([hers, others].map(|it| w[me].hasScience(it)), [order == FAST, false], "{order:?}")
    }
}
