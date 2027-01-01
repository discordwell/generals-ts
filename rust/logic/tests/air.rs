//! An airfield with things that are made up here, in both orders and at 30 and 60 steps a second: what it makes rolls out of its hangar, takes off when it is sent somewhere, comes home, lands, and is loaded and repaired there. Two
//! share one runway. And what becomes of those who have lost their airfield. A carrier makes its jets by itself, sends them out and takes them in again.

#![allow(clippy::unwrap_used)]

use air::{
    FlightDeckBehavior, FlightDeckBehavior_FlightDeckInfo, FlightDeckBehavior_RunwayInfo, JetAIUpdate, ParkingPlaceBehavior,
    ParkingPlaceBehavior_ParkingPlaceInfo, ParkingPlaceBehavior_RunwayInfo,
};
use bitflags::KindOfMaskType;
use economy::ProductionUpdate;
use enums::*;
use math::basetype::Coord3D;
use object::*;
use std::sync::Arc;
use threads::Threads;
use world::{Class, Order, World};

const FAST: Order = Order::Fast(1);
/// In which order, how many steps a second, on how many threads
const GAMES: [(Order, u32, usize); 3] = [(Order::Exact, 30, 1), (FAST, 30, 3), (FAST, 60, 8)];

/// How high the deck of a carrier is
const DECK: Real = 20.0;

struct Base {
    w: World,
    airfield: Obj,
    jet: ThingTemplateRef,
    carrier: ThingTemplateRef,
    steps: i32,
}

fn at(x: Real, y: Real) -> Coord3D {
    Coord3D { x, y, z: 0.0 }
}

fn base((order, steps, threads): (Order, u32, usize)) -> Base {
    use KindOfType as K;
    let mut rules = Rules::default();
    let global = &mut rules.TheGlobalData;
    (global.m_gravity, global.m_groundStiffness) = (-0.9, 0.5);
    (global.m_MinLowEnergyProductionSpeed, global.m_MaxLowEnergyProductionSpeed) = (1.0, 1.0);
    let locomotor = |rules: &mut Rules, name: &[u8], template: LocomotorTemplate| {
        let name = rules.TheNameKeyGenerator.nameToKey(name);
        rules.TheLocomotorStore.put(name, template, false)
    };
    let wings = LocomotorTemplate {
        m_surfaces: LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 as u32,
        m_appearance: LocomotorAppearance::LOCO_WINGS,
        m_behaviorZ: LocomotorBehaviorZ::Z_SURFACE_RELATIVE_HEIGHT,
        m_maxSpeed: 5.0,
        m_maxSpeedDamaged: 5.0,
        m_minSpeed: 2.0,
        m_maxTurnRate: 0.1,
        m_maxTurnRateDamaged: 0.1,
        // In the air it has to do with half of its speed in each frame, as long as it flies precisely.
        m_acceleration: 3.0,
        m_accelerationDamaged: 3.0,
        m_braking: 10.0,
        m_lift: 2.0,
        m_liftDamaged: 2.0,
        m_speedLimitZ: 5.0,
        m_preferredHeight: 80.0,
        m_preferredHeightDamping: 0.7,
        m_allowMotiveForceWhileAirborne: true,
        m_airborneTargetingHeight: 30,
        m_closeEnoughDist: 1.0,
        ..Default::default()
    };
    let wheels = LocomotorTemplate {
        m_surfaces: LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32,
        m_appearance: LocomotorAppearance::LOCO_LEGS_TWO,
        m_maxSpeed: 1.0,
        m_maxSpeedDamaged: 1.0,
        m_maxTurnRate: 0.2,
        m_maxTurnRateDamaged: 0.2,
        m_acceleration: 0.5,
        m_accelerationDamaged: 0.5,
        m_braking: 1.0,
        m_stickToGround: true,
        m_airborneTargetingHeight: 30,
        m_closeEnoughDist: 1.0,
        ..Default::default()
    };
    let (wings, wheels) = (locomotor(&mut rules, b"wings", wings), locomotor(&mut rules, b"wheels", wheels));
    let rockets = WeaponTemplate {
        m_clipSize: 4,
        m_clipReloadTime: 60,
        m_reloadType: WeaponReloadType::RETURN_TO_BASE_TO_RELOAD,
        m_primaryDamage: 10.0,
        m_attackRange: 100.0,
        ..Default::default()
    };
    let name = rules.TheNameKeyGenerator.nameToKey(b"rockets");
    let rockets = rules.TheWeaponStore.put(name, rockets, false);

    let mut datas = ModuleDatas::default();
    let info = |class, data| ModuleInfo { class, data, ..Default::default() };
    let body = |health| ActiveBodyModuleData { m_maxHealth: health, m_initialHealth: health, ..Default::default() };
    let sets = vec![(LocomotorSetType::LOCOMOTORSET_NORMAL, vec![wings]), (LocomotorSetType::LOCOMOTORSET_TAXIING, vec![wheels])];
    let flies = JetAIUpdateModuleData {
        base: AIUpdateModuleData { m_locomotorTemplates: sets, ..Default::default() },
        m_takeoffPause: 10,
        m_returnToBaseIdleTime: 30,
        m_outOfAmmoDamagePerSecond: 0.2,
        ..Default::default()
    };
    let jet = vec![
        info(PhysicsBehavior::NUMBER, datas.add(PhysicsBehaviorModuleData { m_mass: 5.0, ..Default::default() })),
        info(ActiveBody::NUMBER, datas.add(body(100.0))),
        info(JetAIUpdate::NUMBER, datas.add(flies)),
    ];
    let places =
        ParkingPlaceBehaviorModuleData { m_healAmount: 20.0, m_numRows: 2, m_numCols: 1, m_approachHeight: 50.0, m_hasRunways: true, ..Default::default() };
    let airfield = vec![
        info(ActiveBody::NUMBER, datas.add(body(500.0))),
        info(ProductionUpdate::NUMBER, datas.add(ProductionUpdateModuleData { m_maxQueueEntries: 9, ..Default::default() })),
        info(ParkingPlaceBehavior::NUMBER, datas.add(places)),
    ];
    let deck = FlightDeckBehaviorModuleData {
        m_thingTemplateName: "jet".into(),
        m_landingDeckHeightOffset: DECK,
        m_approachHeight: 50.0,
        m_numRows: 2,
        m_numCols: 1,
        m_cleanupFrames: 15,
        m_humanFollowFrames: 10,
        m_replacementFrames: 30,
        m_launchWaveFrames: 60,
        m_launchRampFrames: 20,
        m_lowerRampFrames: 20,
        ..Default::default()
    };
    let carrier = vec![
        info(ActiveBody::NUMBER, datas.add(body(500.0))),
        info(ProductionUpdate::NUMBER, datas.add(ProductionUpdateModuleData { m_maxQueueEntries: 9, ..Default::default() })),
        info(FlightDeckBehavior::NUMBER, datas.add(deck)),
    ];
    let mut thing = |name: &str, kinds: &[KindOfType], seconds: Real, modules: Vec<ModuleInfo>, weapons: Vec<WeaponTemplateSet>| {
        let template = ThingTemplate {
            m_nameString: name.as_bytes().into(),
            m_kindof: KindOfMaskType::of(kinds.iter().copied()),
            m_buildTime: seconds,
            m_behaviorModuleInfo: modules,
            m_weaponTemplateSets: weapons,
            ..Default::default()
        };
        let name = rules.TheNameKeyGenerator.nameToKey(name.as_bytes());
        rules.TheThingFactory.put(name, template, false)
    };
    let mut armed = WeaponTemplateSet::default();
    armed.m_template[0] = rockets;
    let jet = thing("jet", &[K::KINDOF_VEHICLE, K::KINDOF_AIRCRAFT, K::KINDOF_CAN_ATTACK], 1.0, jet, vec![armed]);
    let airfield = thing("airfield", &[K::KINDOF_STRUCTURE, K::KINDOF_IMMOBILE, K::KINDOF_FS_AIRFIELD], 1.0, airfield, vec![]);
    let carrier = thing("carrier", &[K::KINDOF_STRUCTURE, K::KINDOF_IMMOBILE, K::KINDOF_FS_AIRFIELD], 1.0, carrier, vec![]);
    rules.moduleDatas = datas;
    let button = CommandButton { m_command: GUICommandType::GUI_COMMAND_UNIT_BUILD, m_thingTemplate: jet, ..Default::default() };
    let button = rules.TheControlBar.m_commandButtons.put(NameKeyType(1), button, false);
    let mut set = CommandSet::default();
    set.m_command[0] = button;
    rules.TheControlBar.m_commandSets.put(rules.TheNameKeyGenerator.nameToKey(b"jets"), set, false);
    for it in [airfield, carrier] {
        rules.TheThingFactory[it].m_commandSetString = "jets".into()
    }

    let mut w = logic::begin(order, 7, Arc::new(rules.finish(steps)), 3, Arc::new(Threads::new(threads)));
    let team = w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
    w.the_mut::<PlayerList>().setPlayerRelationship(1, 1, Relationship::ALLIES);
    let airfield = w.now_nobody(|w| TheThingFactory_newObject(w, airfield, team));
    let mut base = Base { w, airfield, jet, carrier, steps: steps as i32 };
    base.givePlaces(airfield, 0.0);
    base
}

impl Base {
    fn places(&self, airfield: Obj) -> Idx<ParkingPlaceBehavior> {
        self.w[airfield].m_behaviors.iter().find_map(|module| module.down()).unwrap()
    }
    /// What the bones of its model would say: a runway along x, two places one behind the other beside it, and hangars behind those.
    fn givePlaces(&mut self, airfield: Obj, y: Real) {
        let it = self.places(airfield);
        let it = &mut self.w[it];
        let place = |row: i32| ParkingPlaceBehavior_ParkingPlaceInfo {
            m_hangarStart: at(-40.0 * row as Real, y - 60.0),
            m_hangarStartOrient: std::f32::consts::FRAC_PI_2,
            m_location: at(-40.0 * row as Real, y - 30.0),
            m_orientation: std::f32::consts::FRAC_PI_2,
            m_prep: at(-40.0 * row as Real, y),
            m_door: ExitDoorType(row),
            ..Default::default()
        };
        it.m_spaces = vec![place(0), place(1)];
        it.m_runways = vec![ParkingPlaceBehavior_RunwayInfo { m_start: at(0.0, y), m_end: at(200.0, y), ..Default::default() }];
        it.m_gotInfo = true
    }
    /// A second airfield of the same player
    fn another(&mut self, y: Real) -> Obj {
        let (template, team) = (self.w[self.airfield].m_template, self.w[self.airfield].m_team);
        let it = self.w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, template, team);
            setPosition(&mut w.be(it), &at(0.0, y));
            it
        });
        self.givePlaces(it, y);
        it
    }
    /// So many seconds until it is so, or it fails. Says how many it took.
    #[track_caller]
    fn until(&mut self, seconds: i32, is: impl Fn(&Base) -> bool) -> Real {
        for step in 0..seconds * self.steps {
            if is(self) {
                return step as Real / self.steps as Real;
            }
            logic::update(&mut self.w)
        }
        panic!("not in {seconds} seconds: {:?}", self.jets().iter().map(|it| (self.state(*it), self.w[*it].getPosition())).collect::<Vec<_>>())
    }
    fn jets(&self) -> Vec<Obj> {
        self.w.all::<Object>().filter(|it| self.w[*it].m_template == self.jet && !self.w[*it].isEffectivelyDead()).collect()
    }
    /// So many jets come out of its hangars and stand on their places.
    fn make(&mut self, count: usize) -> Vec<Obj> {
        let (airfield, jet) = (self.airfield, self.jet);
        for number in 0..count as i32 {
            self.w.now(airfield, |w| ProductionUpdate_queueCreateUnit(w, airfield, jet, number))
        }
        self.until(20, |b| b.jets().len() == count && b.jets().iter().all(|it| b.state(*it) == 0));
        self.jets()
    }
    fn state(&self, jet: Obj) -> u32 {
        self.w[self.w[jet].m_ai.unwrap()].getCurrentStateID()
    }
    fn send(&mut self, jet: Obj, x: Real, y: Real) {
        self.w.now(jet, |w| AIGroup_groupMoveToPosition(w, &[jet], &at(x, y), false, CommandSourceType::CMD_FROM_PLAYER))
    }
    fn empty(&mut self, jet: Obj) {
        let weapon = self.w[jet].m_weaponSet.m_weapons[0].unwrap();
        let weapon = &mut self.w[weapon];
        (weapon.m_ammoInClip, weapon.m_status) = (0, WeaponStatus::OUT_OF_AMMO)
    }
    fn ammo(&self, jet: Obj) -> u32 {
        self.w[self.w[jet].m_weaponSet.m_weapons[0].unwrap()].m_ammoInClip
    }
    fn health(&self, it: Obj) -> Real {
        self.w[self.w.down::<_, ActiveBody>(self.w[it].m_body.unwrap()).unwrap()].m_currentHealth
    }
    fn hurt(&mut self, it: Obj, m_amount: Real) {
        let in_ = DamageInfoInput { m_damageType: DamageType::DAMAGE_UNRESISTABLE, m_amount, ..Default::default() };
        self.w.now(it, |w| Object_attemptDamage(w, it, &mut DamageInfo { in_, ..Default::default() }))
    }
    fn away(&self, it: Obj, place: Coord3D) -> Real {
        (*self.w[it].getPosition() - place).length()
    }
    /// It has left the runway behind it: until then it falls with its airfield.
    fn isOnItsWay(&self, jet: Obj) -> bool {
        self.state(jet) == AIStateType::AI_MOVE_TO.0 as u32
    }
    fn isHome(&self, jet: Obj, place: Coord3D) -> bool {
        self.state(jet) == 0 && self.away(jet, place) < 2.0
    }
}

/// Two jets out of two hangars, one runway. They take off one after the other, and the one behind waits for it. At home again they stand where they stood, look out of their places, and are loaded.
#[test]
fn two_jets_share_a_runway() {
    for game in GAMES {
        let mut b = base(game);
        let jets = b.make(2);
        let (airfield, jet) = (b.airfield, b.jet);
        let places = b.places(airfield);
        assert!(b.isHome(jets[0], at(0.0, -30.0)) && b.isHome(jets[1], at(-40.0, -30.0)), "{game:?}");
        // All places are taken: nobody can be made, and it costs nothing to ask.
        b.w.now(airfield, |w| ProductionUpdate_queueCreateUnit(w, airfield, jet, 9));
        b.until(3, |b| b.jets().len() == 2);

        jets.iter().for_each(|jet| b.send(*jet, 900.0, 0.0));
        let both = |b: &Base| {
            let it = &b.w[places].m_runways[0];
            jets.iter().filter(|jet| b.w.number(**jet) == it.m_inUseBy.0 as u32).count() == 1
        };
        b.until(3, both);
        let first = b.until(30, |b| jets.iter().any(|jet| b.w[*jet].isAirborneTarget()));
        assert!(!jets.iter().all(|jet| b.w[*jet].isAirborneTarget()), "{game:?}: both at once after {first}");
        b.until(30, |b| jets.iter().all(|jet| b.isOnItsWay(*jet)));
        jets.iter().for_each(|jet| b.empty(*jet));
        // They fly to where they were sent, find that they have nothing to shoot, and land again. Nobody tells them to.
        b.until(90, |b| b.isHome(jets[0], at(0.0, -30.0)) && b.isHome(jets[1], at(-40.0, -30.0)));
        for jet in &jets {
            assert!((b.w[*jet].getOrientation() - std::f32::consts::FRAC_PI_2).abs() < 0.01 && b.ammo(*jet) == 4, "{game:?}");
            assert!(!b.w[*jet].isAirborneTarget())
        }
        assert!(b.w[places].m_runways[0].m_inUseBy == ObjectID::INVALID_ID, "{game:?}: nobody has the runway any more");
    }
}

/// How long a sortie takes and how fast one is loaded and repaired is the same in seconds, whatever the order and the number of steps.
#[test]
fn as_long_in_seconds() {
    let times = GAMES.map(|game| {
        let mut b = base(game);
        let jet = b.make(1)[0];
        b.hurt(jet, 60.0);
        b.send(jet, 900.0, 0.0);
        let up = b.until(30, |b| b.isOnItsWay(jet));
        b.empty(jet);
        let down = b.until(60, |b| b.state(jet) == 1010);
        let loaded = b.until(10, |b| b.ammo(jet) == 4);
        let whole = b.until(30, |b| b.health(jet) == 100.0);
        [up, down, loaded, whole]
    });
    for other in &times[1..] {
        for (is, was) in other.iter().zip(times[0]) {
            assert!((is - was).abs() < 0.4 + 0.07 * was, "{times:?}")
        }
    }
    // A clip takes two seconds, and 20 of health each second
    assert!((times[0][2] - 2.0).abs() < 0.1 && (times[0][3] + times[0][2] - 3.0).abs() < 0.5, "{times:?}")
}

/// In macro mode, where a step is a fifth of a second, it goes up, comes home, lands and is loaded too, and takes about as long.
#[test]
fn a_sortie_with_few_steps() {
    let [full, few] = [60, 5].map(|steps| {
        let mut b = base((FAST, steps, 1));
        let jet = b.make(1)[0];
        b.send(jet, 900.0, 0.0);
        let up = b.until(30, |b| b.isOnItsWay(jet));
        b.empty(jet);
        up + b.until(60, |b| b.isHome(jet, at(0.0, -30.0)) && b.ammo(jet) == 4)
    });
    assert!((few - full).abs() < 0.25 * full, "{full} and {few} seconds")
}

/// Who stands on an airfield falls with it. Who flies loses his home: he finds another airfield if there is one, and without one he circles where his was, and lasts only so long.
#[test]
fn an_airfield_falls() {
    for game in GAMES {
        let mut b = base(game);
        let jets = b.make(2);
        b.send(jets[1], 900.0, 0.0);
        b.until(30, |b| b.isOnItsWay(jets[1]));
        let (airfield, other) = (b.airfield, b.another(600.0));
        b.hurt(airfield, 1000.0);
        b.until(1, |b| b.jets() == [jets[1]]);
        b.empty(jets[1]);
        b.until(60, |b| b.isHome(jets[1], at(0.0, 570.0)) && b.ammo(jets[1]) == 4);
        assert!(b.w[jets[1]].m_producerID == ObjectID(b.w.number(other) as i32), "{game:?}");

        b.send(jets[1], 900.0, 0.0);
        b.until(30, |b| b.isOnItsWay(jets[1]));
        b.hurt(other, 1000.0);
        b.empty(jets[1]);
        // A fifth of its health each second
        b.until(60, |b| b.state(jets[1]) == 1013);
        let time = b.until(10, |b| b.jets().is_empty());
        assert!((time - 5.0).abs() < 0.2, "{game:?}: {time}")
    }
}

/// A carrier far from the corner of the map. It makes its two jets itself, and each of them goes up its ramp when it is at the front. Home again they roll over the deck to their places, and nowhere else:
/// whoever has the best place already has no better one to go to, and once rolled to the corner at 0, 0 instead.
#[test]
fn a_carrier_keeps_its_jets_on_deck() {
    let on = |x: Real| Coord3D { x: 700.0 + x, y: 600.0, z: DECK };
    for game in GAMES {
        let mut b = base(game);
        let (template, jet, team) = (b.carrier, b.jet, b.w[b.airfield].m_team);
        let carrier = b.w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, template, team);
            setPosition(&mut w.be(it), &at(700.0, 600.0));
            it
        });
        let deck: Idx<FlightDeckBehavior> = b.w[carrier].m_behaviors.iter().find_map(|module| module.down()).unwrap();
        let it = &mut b.w[deck];
        it.m_spaces = [0.0, -40.0].map(|x| FlightDeckBehavior_FlightDeckInfo { m_prep: on(x), ..Default::default() }).into();
        it.m_runways = vec![FlightDeckBehavior_RunwayInfo {
            m_start: on(0.0),
            m_end: on(150.0),
            m_landingStart: on(-150.0),
            m_landingEnd: on(-20.0),
            m_taxi: vec![on(-30.0)],
            m_creation: vec![on(-100.0), on(-80.0)],
            ..Default::default()
        }];
        (it.m_thingTemplate, it.m_gotInfo) = (jet, true);
        let order = |b: &mut Base, command: AICommandType| {
            b.w.now(carrier, |w| {
                let ai = w.mine(w[carrier].m_ai.unwrap());
                let parms = AICommandParms::new(command, CommandSourceType::CMD_FROM_PLAYER);
                AIInterface::aiDoCommand(w, ai, &AICommandParms { m_pos: at(1500.0, 600.0), m_intValue: NO_MAX_SHOTS_LIMIT, ..parms })
            })
        };
        let isParked = |b: &Base| {
            let jets = b.jets();
            jets.len() == 2 && [0.0, -40.0].iter().all(|x| jets.iter().any(|jet| b.isHome(*jet, on(*x))))
        };
        b.until(40, isParked);
        let jets = b.jets();
        order(&mut b, AICommandType::AICMD_ATTACK_POSITION);
        b.until(60, |b| jets.iter().all(|jet| b.w[*jet].getPosition().x > 1000.0));
        order(&mut b, AICommandType::AICMD_IDLE);
        for _ in 0..120 * b.steps {
            logic::update(&mut b.w);
            for jet in &jets {
                let (pos, away) = (*b.w[*jet].getPosition(), b.away(*jet, on(0.0)));
                assert!(pos.z > DECK + 5.0 || away < 250.0, "{game:?}: it has left the deck: {pos:?}")
            }
        }
        assert!(isParked(&b) && jets.iter().all(|jet| b.ammo(*jet) == 4), "{game:?}: {:?}", jets.iter().map(|jet| *b.w[*jet].getPosition()).collect::<Vec<_>>())
    }
}
