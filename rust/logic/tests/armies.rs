//! What a team of a computer player is ordered: to hunt, to guard, to attack another team, to go somewhere and fight on the way, to follow the waypoints of the map.

#![cfg(not(target_family = "wasm"))]

use bitflags::KindOfMaskType;
use enums::*;
use ground::{TerrainLogic, Waypoint, Waypoints};
use ini::INI;
use math::basetype::{Coord3D, Region3D};
use object::*;
use scripts::{Begin, Condition, Parameter, Script, ScriptAction, ScriptEngine, ScriptList};
use std::sync::Arc;
use teams::*;
use threads::Threads;
use world::{Class, Idx, Now, Order, World};

const FAST: Order = Order::Fast(1);
/// The original's order, and ours with 30 and with 60 steps a second
const GAMES: [(Order, i32); 3] = [(Order::Exact, 30), (FAST, 30), (FAST, 60)];
const RULES: &str =
    "Locomotor Treads\n Surfaces = GROUND\n Speed = 60\n TurnRate = 720\n Acceleration = 600\n Braking = 600\n Appearance = TREADS\n StickToGround = Yes\nEnd\n
Locomotor Wheels\n Surfaces = GROUND\n Speed = 60\n TurnRate = 180\n Acceleration = 120\n Braking = 120\n MinTurnSpeed = 15\n Appearance = FOUR_WHEELS\n StickToGround = Yes\nEnd\n
Weapon Gun\n PrimaryDamage = 20\n AttackRange = 100\n AcceptableAimDelta = 5\n DelayBetweenShots = 200\nEnd\n";

/// Tanks with a gun, of two players, on a field without anything else.
struct Field {
    w: World,
    tank: ThingTemplateRef,
    /// One that cannot shoot
    truck: ThingTemplateRef,
    /// On wheels
    lorry: ThingTemplateRef,
    /// One with a gun that nobody has chosen for it: it finds enemies, and its attack fails at once
    mute: ThingTemplateRef,
    /// With money in it
    crate_: ThingTemplateRef,
    /// Long and thin
    wall: ThingTemplateRef,
}
fn field(order: Order, steps: i32) -> Field {
    let mut rules = Rules { repairs: if order == FAST { rules::REPAIRS.max(12) } else { 0 }, ..Default::default() };
    let mut bytes = RULES.as_bytes().to_vec();
    INI::ready(&mut bytes);
    INI::new(&bytes, b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    // The cells of the game: of smaller ones a map has so many that the fog alone takes seconds.
    rules.TheGlobalData.m_partitionCellSize = 40.0;
    let data = &mut rules.TheAIData;
    (data.m_guardInnerModifierAI, data.m_guardOuterModifierAI, data.m_guardInnerModifierHuman, data.m_guardOuterModifierHuman) = (1.0, 2.0, 1.0, 2.0);
    (data.m_guardChaseUnitFrames, data.m_guardEnemyScanRate, data.m_guardEnemyReturnScanRate) = (300, 15, 30);
    data.m_attackPriorityDistanceModifier = 100.0;
    data.m_forceIdleFramesCount = 3;
    let treads = rules.TheLocomotorStore.find(rules.TheNameKeyGenerator.nameToKey(b"Treads"));
    let wheels = rules.TheLocomotorStore.find(rules.TheNameKeyGenerator.nameToKey(b"Wheels"));
    let [goes, rolls] = [treads, wheels]
        .map(|loco| AIUpdateModuleData { m_locomotorTemplates: vec![(LocomotorSetType::LOCOMOTORSET_NORMAL, vec![loco])], ..Default::default() });
    let datas = &mut rules.moduleDatas;
    let (goes, rolls) = (datas.add(goes), datas.add(rolls));
    let modules = [
        (ActiveBody::NUMBER, datas.add(ActiveBodyModuleData { m_maxHealth: 100.0, m_initialHealth: 100.0, ..Default::default() })),
        (AIUpdateInterface::NUMBER, goes),
        (PhysicsBehavior::NUMBER, datas.add(PhysicsBehaviorModuleData::default())),
        (classes::DESTROY_DIE, datas.add(DieModuleData::default())),
    ];
    let guns = [rules.findWeaponTemplate(b"Gun"), WeaponTemplateRef::NONE, WeaponTemplateRef::NONE];
    let box_ = GeometryInfo::new(GeometryType::GEOMETRY_BOX, false, 10.0, 10.0, 6.0);
    let (none, point) = ([WeaponTemplateRef::NONE; 3], GeometryInfo::default());
    let [tank, truck, mute, lorry] =
        [("Tank", guns, goes, point.clone()), ("Truck", none, goes, point.clone()), ("Mute", guns, goes, point), ("Lorry", none, rolls, box_)].map(
            |(name, guns, ai, shape)| {
                let data = |class: u16, data| if class == AIUpdateInterface::NUMBER { ai } else { data };
                let template = ThingTemplate {
                    m_nameString: name.into(),
                    m_weaponTemplateSets: vec![WeaponTemplateSet {
                        m_template: guns,
                        m_autoChooseMask: [if name == "Mute" { 0 } else { u32::MAX }; WEAPONSLOT_COUNT],
                        ..Default::default()
                    }],
                    m_kindof: KindOfMaskType::of([KindOfType::KINDOF_SELECTABLE, KindOfType::KINDOF_VEHICLE]),
                    m_behaviorModuleInfo: modules.iter().map(|it| ModuleInfo { class: it.0, data: data(it.0, it.1), ..Default::default() }).collect(),
                    m_geometryInfo: shape,
                    m_visionRange: 150.0,
                    ..Default::default()
                };
                rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), template, false)
            },
        );
    let money = rules.moduleDatas.add(MoneyCrateCollideModuleData { m_moneyProvided: 500, ..Default::default() });
    let crate_ = ThingTemplate {
        m_kindof: KindOfMaskType::of([KindOfType::KINDOF_CRATE]),
        m_geometryInfo: GeometryInfo::new(GeometryType::GEOMETRY_CYLINDER, true, 5.0, 5.0, 5.0),
        m_behaviorModuleInfo: vec![ModuleInfo { class: classes::MONEY_CRATE_COLLIDE, data: money, ..Default::default() }],
        ..Default::default()
    };
    let crate_ = rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(b"Crate"), crate_, false);
    let wall = ThingTemplate {
        m_kindof: KindOfMaskType::of([KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_IMMOBILE]),
        m_geometryInfo: GeometryInfo::new(GeometryType::GEOMETRY_BOX, false, 10.0, 100.0, 5.0),
        ..Default::default()
    };
    let wall = rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(b"Wall"), wall, false);
    rules.isLoaded = true;
    let mut w = logic::begin(order, 7, Arc::new(rules.finish(steps as u32)), 3, Arc::new(Threads::new(if order == FAST { 3 } else { 1 })));
    // What a person has sent out does not drive after whoever it finds by itself.
    let computer = w.the::<PlayerList>().getNthPlayer(1);
    w[computer].m_playerType = PlayerType::PLAYER_COMPUTER;
    logic::newMap(&mut w, ground::TerrainLogic::field(Region3D { lo: Coord3D::default(), hi: Coord3D { x: 2000.0, y: 2000.0, z: 1.0 } }));
    paths::newMap(&mut w);
    Field { w, tank, truck, mute, lorry, crate_, wall }
}
/// From where they stand first, which is well inside the map
fn at(x: Real, y: Real) -> Coord3D {
    Coord3D { x: x + 500.0, y: y + 500.0, z: 0.0 }
}
impl Field {
    fn put(&mut self, what: ThingTemplateRef, player: u8, x: Real, y: Real) -> Obj {
        let team = self.team(player);
        self.w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, what, Some(team));
            setPosition(&mut w.be(it), &at(x, y));
            it
        })
    }
    fn team(&self, player: u8) -> Idx<Team> {
        self.w[self.w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam.unwrap()
    }
    fn order(&mut self, who: &[Obj], parms: AICommandParms) {
        self.w.now_nobody(|w: &mut Now| ai::groupDo(w, who, &parms))
    }
    fn steps(&mut self, count: i32) {
        (0..count).for_each(|_| logic::update(&mut self.w))
    }
    #[track_caller]
    fn until(&mut self, most: i32, is: impl Fn(&Field) -> bool) {
        for _ in 0..most {
            if is(self) {
                return;
            }
            logic::update(&mut self.w)
        }
        let all: Vec<_> =
            self.w.all::<Object>().filter(|it| self.w[*it].m_ai.is_some()).map(|it| (self.w.number(it), self.state(it), *self.w[it].getPosition())).collect();
        panic!("not in {most} steps: {all:?}")
    }
    fn isGone(&self, it: u32) -> bool {
        self.w.find::<Object>(it).is_none_or(|it| self.w[it].isEffectivelyDead())
    }
    fn away(&self, it: Obj, x: Real, y: Real) -> Real {
        (*self.w[it].getPosition() - at(x, y)).length()
    }
    fn state(&self, it: Obj) -> AIStateType {
        AIStateType(self.w[self.w[it].m_ai.unwrap()].m_stateMachine.m_currentState as i32)
    }
}
fn says(cmd: AICommandType) -> AICommandParms {
    AICommandParms { m_intValue: NO_MAX_SHOTS_LIMIT, ..AICommandParms::new(cmd, CommandSourceType::CMD_FROM_AI) }
}

/// Whoever hunts finds his victims however far they are, and is done when nobody is left.
#[test]
fn hunters_find_everybody() {
    for (order, second) in GAMES {
        let mut f = field(order, second);
        let hunters = [0.0, 30.0, 60.0].map(|y| f.put(f.tank, 1, 0.0, y));
        let victims = [(500.0, 0.0), (700.0, 300.0)].map(|(x, y)| {
            let it = f.put(f.truck, 2, x, y);
            f.w.number(it)
        });
        f.steps(5);
        f.order(&hunters, says(AICommandType::AICMD_HUNT));
        f.until(60 * second, |f| victims.iter().all(|it| f.isGone(*it)));
        f.until(3 * second, |f| hunters.iter().all(|it| f.state(*it) == AIStateType::AI_IDLE));
    }
}

/// A guard shoots whoever comes near his place, and only him, and is at his place again afterwards.
#[test]
fn a_guard_stays_at_his_place() {
    for (order, second) in GAMES {
        let mut f = field(order, second);
        let guard = f.put(f.tank, 1, 0.0, 0.0);
        f.steps(5);
        f.order(
            &[guard],
            AICommandParms { m_pos: at(200.0, 0.0), m_intValue: 0, ..AICommandParms::new(AICommandType::AICMD_GUARD_POSITION, CommandSourceType::CMD_FROM_AI) },
        );
        f.until(20 * second, |f| f.away(guard, 200.0, 0.0) < 15.0);
        // One that he sees, but 145 from his place, and one that he does not.
        let [near, far] = [(200.0, 145.0), (200.0, 900.0)].map(|(x, y)| f.put(f.truck, 2, x, y));
        let (near, far) = (f.w.number(near), f.w.number(far));
        f.until(20 * second, |f| f.isGone(near));
        f.until(20 * second, |f| f.away(guard, 200.0, 0.0) < 15.0);
        f.steps(10 * second);
        assert!(!f.isGone(far) && f.state(guard) == AIStateType::AI_GUARD, "{order:?}");
        // Nobody has shot at him, so there is nobody to forget: a saved game says so.
        assert!(!f.w.now(guard, |w| w[Object::getActiveBody(w, guard).unwrap()].m_lastDamageCleared));
        // Another order ends it.
        f.order(&[guard], says(AICommandType::AICMD_IDLE));
        f.steps(2);
        assert!(f.state(guard) == AIStateType::AI_IDLE)
    }
}

/// Who strikes back at somebody and is told to guard a place goes to that place, and not to the corner of the map.
#[test]
fn who_strikes_back_can_be_told_to_guard() {
    for (order, second) in GAMES {
        let mut f = field(order, second);
        let guard = f.put(f.tank, 1, 0.0, 0.0);
        let enemy = f.put(f.truck, 2, 400.0, 400.0);
        f.steps(5);
        let back = AICommandType::AICMD_GUARD_RETALIATE;
        f.order(&[guard], AICommandParms { m_obj: Some(enemy), m_pos: at(0.0, 0.0), m_intValue: NO_MAX_SHOTS_LIMIT, ..says(back) });
        f.steps(5);
        assert!(f.state(guard) == AIStateType::AI_GUARD_RETALIATE, "{order:?}");
        f.order(&[guard], AICommandParms { m_pos: at(200.0, 0.0), m_intValue: 0, ..says(AICommandType::AICMD_GUARD_POSITION) });
        f.until(20 * second, |f| f.away(guard, 200.0, 0.0) < 15.0);
        assert!(f.state(guard) == AIStateType::AI_GUARD, "{order:?}")
    }
}

/// Who attacks on his way stops for whoever he sees and then goes on to where he was sent.
#[test]
fn an_attack_move_arrives() {
    for (order, second) in GAMES {
        let mut f = field(order, second);
        let tanks = [0.0, 40.0].map(|y| f.put(f.tank, 1, 0.0, y));
        let victim = f.put(f.truck, 2, 300.0, 100.0);
        let victim = f.w.number(victim);
        f.steps(5);
        f.order(&tanks, AICommandParms { m_pos: at(700.0, 0.0), ..says(AICommandType::AICMD_ATTACKMOVE_TO_POSITION) });
        f.until(30 * second, |f| f.isGone(victim));
        assert!(tanks.iter().all(|it| f.away(*it, 700.0, 0.0) > 200.0), "{order:?}");
        f.until(30 * second, |f| tanks.iter().all(|it| f.away(*it, 700.0, 0.0) < 60.0))
    }
}

/// He sees farther than he shoots. With 60 steps he crept to his victim: between two decisions of the attack he had no goal.
#[test]
fn an_attack_on_the_way_goes_near_at_full_speed() {
    for (order, second) in GAMES {
        let mut f = field(order, second);
        let (tank, victim) = (f.put(f.tank, 1, 0.0, 0.0), f.put(f.truck, 2, 400.0, 0.0));
        f.order(&[tank], AICommandParms { m_pos: at(700.0, 0.0), ..says(AICommandType::AICMD_ATTACKMOVE_TO_POSITION) });
        // 250 on until he sees him and 50 more until he can shoot: five seconds at 60 a second
        let victim = f.w.number(victim);
        f.until(8 * second, |f| f.isGone(victim))
    }
}

/// Who meets an enemy and has no weapon to choose loses his way each time he looks around, and asks for it again: he creeps. With 60 steps he had it sooner and drove for twice as long in between.
#[test]
fn who_cannot_shoot_creeps_past_as_slowly() {
    let [exact, half, whole] = GAMES.map(|(order, second)| {
        let mut f = field(order, second);
        let (mute, _) = (f.put(f.mute, 1, 0.0, 0.0), f.put(f.truck, 2, 300.0, 60.0));
        f.order(&[mute], AICommandParms { m_pos: at(1200.0, 0.0), ..says(AICommandType::AICMD_ATTACKMOVE_TO_POSITION) });
        f.steps(6 * second);
        let before = f.away(mute, 1200.0, 0.0);
        f.steps(4 * second);
        before - f.away(mute, 1200.0, 0.0)
    });
    // Speed comes before place in each step, so the first stretch after standing is three quarters as long with 60.
    assert!(
        exact > 0.0 && half == exact && (0.6..1.1).contains(&(whole / exact)),
        "in four seconds {exact} by the original's order, {half} by the fast one, {whole} with 60 steps"
    )
}

/// What he makes by killing somebody he fetches before he goes on. In the original he forgets it: that is a fault, and Optimized repairs it.
#[test]
fn who_has_earned_a_crate_fetches_it() {
    for (order, second) in GAMES {
        let mut f = field(order, second);
        let tank = f.put(f.tank, 1, 0.0, 0.0);
        let crate_ = f.put(f.crate_, 0, 50.0, 200.0);
        f.steps(5);
        let (ai, number) = (f.w[tank].m_ai.unwrap(), f.w.number(crate_));
        f.w.now(tank, |w| w[ai].m_crateCreated = ObjectID(number as i32));
        f.order(&[tank], AICommandParms { m_pos: at(500.0, 0.0), ..says(AICommandType::AICMD_ATTACKMOVE_TO_POSITION) });
        f.until(30 * second, |f| f.away(tank, 500.0, 0.0) < 60.0);
        assert_eq!(f.w.find::<Object>(number).is_none(), order == FAST, "{order:?}")
    }
}

/// A team attacks another one until nobody of it is left.
#[test]
fn a_team_attacks_a_team() {
    for (order, second) in GAMES {
        let mut f = field(order, second);
        let tanks = [0.0, 40.0].map(|y| f.put(f.tank, 1, 0.0, y));
        let victims = [300.0, 400.0].map(|x| {
            let it = f.put(f.truck, 2, x, 0.0);
            f.w.number(it)
        });
        f.steps(5);
        let m_team = Some(f.team(2));
        f.order(&tanks, AICommandParms { m_team, ..says(AICommandType::AICMD_ATTACK_TEAM) });
        f.until(60 * second, |f| victims.iter().all(|it| f.isGone(*it)));
        f.until(3 * second, |f| tanks.iter().all(|it| f.state(*it) == AIStateType::AI_IDLE))
    }
}

/// Three waypoints in a row, the first one with the number 1
fn way() -> Waypoints {
    let places = [at(200.0, 0.0), at(400.0, 200.0), at(800.0, 200.0)];
    let way = |(i, m_location): (usize, &Coord3D)| Waypoint {
        m_id: i as i32 + 1,
        m_location: *m_location,
        m_links: if i < 2 { vec![i as u32 + 1] } else { vec![] },
        m_pathLabels: ["way".into(), "".into(), "".into()],
        ..Default::default()
    };
    Waypoints(places.iter().enumerate().map(way).collect())
}
/// A closed fault: scripts hear once that somebody is at the end of his way, whichever step it was. With 60 steps a second they look in every second one, and heard of it every second time. A truck full of explosives came to its
/// building and stood there.
#[test]
fn scripts_hear_of_the_end_of_a_way() {
    use AICommandType as C;
    use Parameter_ParameterType as P;
    let parameter = |kind, int, string: &str| Parameter { m_int: int, m_string: string.into(), ..Parameter::new(kind, int) };
    for (order, second) in GAMES {
        for cmd in [C::AICMD_FOLLOW_WAYPOINT_PATH, C::AICMD_FOLLOW_WAYPOINT_PATH_AS_TEAM, C::AICMD_FOLLOW_WAYPOINT_PATH_EXACT, C::AICMD_WANDER] {
            for late in 0..4 {
                let mut f = field(order, second);
                let isThere = Condition {
                    m_conditionType: Condition_ConditionType::NAMED_REACHED_WAYPOINTS_END,
                    m_parms: vec![parameter(P::UNIT, 0, "truck"), parameter(P::WAYPOINT_PATH, 0, "way")],
                    ..Default::default()
                };
                let count = ScriptAction {
                    m_actionType: ScriptAction_ScriptActionType::INCREMENT_COUNTER,
                    m_parms: vec![parameter(P::INT, 1, ""), parameter(P::COUNTER, 0, "count")],
                };
                let script =
                    Script { m_scriptName: "hears".into(), m_isOneShot: false, m_condition: vec![vec![isThere]], m_action: vec![count], ..Default::default() };
                let list = ScriptList { m_firstScript: vec![script], ..Default::default() };
                f.w.put(ScriptEngine::new(Begin { lists: vec![None, Some(list)], playerNames: vec!["".into(), "one".into()], ..Default::default() }));
                f.w.the_mut::<TerrainLogic>().m_waypoints = way();
                let truck = f.put(f.truck, 1, 0.0, 0.0);
                let more = f.w[truck].m_more.unwrap();
                f.w[more].m_name = "truck".into();
                f.steps(5 + late);
                f.order(&[truck], AICommandParms { m_waypoint: WaypointID(1), ..says(cmd) });
                f.until(60 * second, |f| f.away(truck, 800.0, 200.0) < 100.0);
                f.steps(5 * second);
                let heard = f.w.the::<ScriptEngine>().getCounter(b"count").map_or(0, |it| it.value);
                assert_eq!(heard, 1, "{order:?} at {second}, {cmd:?}, {late} steps later")
            }
        }
    }
}
/// A closed fault: whom a script leads from point to point goes on so when a building comes beside his way. He was sent to look for another way, and got one to the corner of the map.
#[test]
fn who_is_led_goes_on_when_something_is_built() {
    use AICommandType as C;
    for (order, second) in GAMES {
        for cmd in [C::AICMD_FOLLOW_WAYPOINT_PATH_EXACT, C::AICMD_FOLLOW_WAYPOINT_PATH_AS_TEAM_EXACT] {
            let mut f = field(order, second);
            f.w.the_mut::<TerrainLogic>().m_waypoints = way();
            let truck = f.put(f.truck, 1, 0.0, 0.0);
            f.steps(5);
            f.order(&[truck], AICommandParms { m_waypoint: WaypointID(1), ..says(cmd) });
            f.steps(second);
            let wall = f.put(f.wall, 1, 600.0, 250.0);
            f.w.now(wall, |w| Pathfinder_addObjectToPathfindMap(w, wall));
            f.until(30 * second, |f| f.away(truck, 800.0, 200.0) < 20.0)
        }
    }
}
/// Together along the waypoints of the map: nobody leaves the others, all are there at the end, and with an order to attack whoever stands near the way is shot.
#[test]
fn a_team_follows_its_way() {
    for (order, second) in GAMES {
        for (cmd, fights) in [
            (AICommandType::AICMD_FOLLOW_WAYPOINT_PATH_AS_TEAM, false),
            (AICommandType::AICMD_ATTACKFOLLOW_WAYPOINT_PATH_AS_TEAM, true),
            (AICommandType::AICMD_FOLLOW_WAYPOINT_PATH, false),
            (AICommandType::AICMD_FOLLOW_WAYPOINT_PATH_AS_TEAM_EXACT, false),
            // For civilians, each for himself
            (AICommandType::AICMD_WANDER, false),
            (AICommandType::AICMD_PANIC, false),
        ] {
            let mut f = field(order, second);
            f.w.the_mut::<TerrainLogic>().m_waypoints = way();
            let tanks = [-30.0, 0.0, 30.0].map(|y| f.put(f.tank, 1, 0.0, y));
            let victim = f.put(f.truck, 2, 600.0, 300.0);
            let victim = f.w.number(victim);
            // who sees the way
            f.w.now_nobody(|w| w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, if fights { Relationship::ENEMIES } else { Relationship::NEUTRAL }));
            f.steps(5);
            f.order(&tanks, AICommandParms { m_waypoint: WaypointID(1), ..says(cmd) });
            f.until(60 * second, |f| tanks.iter().all(|it| f.away(*it, 800.0, 200.0) < 100.0));
            f.until(20 * second, |f| tanks.iter().all(|it| f.state(*it) == AIStateType::AI_IDLE));
            assert_eq!(f.isGone(victim), fights, "{order:?} {cmd:?}");
        }
    }
}

/// Somebody bars a lorry and never goes away, as in a convoy that has wedged at a gate. In a mission, who follows the way of a script goes through him after a minute, and nobody else does.
#[test]
fn who_follows_a_script_does_not_stay_wedged_for_ever() {
    let [FOLLOW, MOVE] = [AICommandType::AICMD_FOLLOW_WAYPOINT_PATH, AICommandType::AICMD_MOVE_TO_POSITION];
    for (cmd, isMission, goesOn) in [(FOLLOW, true, true), (FOLLOW, false, false), (MOVE, true, false)] {
        let mut f = field(Order::Exact, 30);
        f.w.put(ScriptEngine::new(Begin { isSinglePlayerGame: isMission, ..Default::default() }));
        f.w.the_mut::<TerrainLogic>().m_waypoints = way();
        let lorry = f.put(f.lorry, 1, 0.0, 0.0);
        let parms = AICommandParms { m_waypoint: WaypointID(1), m_pos: at(800.0, 200.0), ..AICommandParms::new(cmd, CommandSourceType::CMD_FROM_SCRIPT) };
        f.order(&[lorry], parms);
        let mut isBarredFor = |seconds: i32| {
            for _ in 0..seconds * 30 {
                let (ai, now) = (f.w[lorry].m_ai.unwrap(), f.w.frame);
                f.w.now(lorry, |w| {
                    // as processCollision() does it
                    let ai = w.mine(ai);
                    if w[ai].m_ignoreCollisionsUntil <= now {
                        (w[ai].m_isBlocked, w[ai].m_curMaxBlockedSpeed) = (true, 0.0)
                    }
                });
                f.steps(1)
            }
            f.away(lorry, 0.0, 0.0)
        };
        let (before, after) = (isBarredFor(55), isBarredFor(15));
        assert!(before < 20.0 && (after > 100.0) == goesOn, "{cmd:?}, {isMission}: {before} and {after}")
    }
}

/// The way is the team's. Who is taken into another team, which goes nowhere, stops, and the others go on.
#[test]
fn who_leaves_his_team_leaves_its_way() {
    for (order, second) in GAMES {
        let mut f = field(order, second);
        f.w.the_mut::<TerrainLogic>().m_waypoints = way();
        let tanks = [-30.0, 0.0, 30.0].map(|y| f.put(f.tank, 1, 0.0, y));
        f.steps(5);
        f.order(&tanks, AICommandParms { m_waypoint: WaypointID(1), ..says(AICommandType::AICMD_FOLLOW_WAYPOINT_PATH_AS_TEAM) });
        f.steps(2 * second);
        f.w.now_nobody(|w| {
            let m_id = w.the::<TeamFactory>().m_uniqueTeamPrototypeID + 1;
            TeamFactory::addPrototype(w, TeamPrototype { m_id, m_name: "other".into(), m_owningPlayer: 1, ..Default::default() });
            let other = TeamFactory::createTeam(w, &"other".into());
            Object_setTeam(w, tanks[0], other)
        });
        f.until(second, |f| f.state(tanks[0]) == AIStateType::AI_IDLE);
        f.until(60 * second, |f| tanks[1..].iter().all(|it| f.away(*it, 800.0, 200.0) < 100.0));
        assert!(f.away(tanks[0], 0.0, 0.0) < 300.0, "{order:?}")
    }
}

/// Whom a team attacks together it forgets by the rules Original as soon as somebody asks while he is hidden, and it does not come back to him when he can be seen again. Soldiers on patrol left their way for somebody far off whom nobody was after any more.
#[test]
fn a_team_forgets_whom_it_cannot_attack() {
    for (order, second) in GAMES {
        let mut f = field(order, second);
        let one = f.put(f.tank, 1, 0.0, 0.0);
        // Far out of his sight: he can only know of him from his team.
        let target = f.put(f.truck, 2, 900.0, 0.0);
        f.steps(5);
        let team = f.team(1);
        let prototype = f.w[team].m_proto;
        f.w[prototype].m_teamTemplate.m_attackCommonTarget = true;
        f.w[team].m_commonAttackTarget = f.w.now_nobody(|w| w.getID(target));
        let mut asks = |isHidden: bool| {
            f.w[target].setStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED, isHidden);
            f.w.now(one, |w| {
                let ai = w.mine(w[one].m_ai.unwrap());
                AIUpdateInterface_getNextMoodTarget(w, ai, true, false)
            })
        };
        assert!(asks(false) == Some(target), "{order:?}: the whole team is after him");
        assert!(asks(true).is_none(), "{order:?}: nobody sees him");
        assert!(asks(false).is_none() == (order == Order::Exact), "{order:?}: he can be seen again")
    }
}

/// Whoever wanders about looks for places where one can stand, also when he has just done something that did not ask for one, like running away. He drove to a point between the cells, never got there and turned on the spot for ever.
#[test]
fn who_wanders_about_goes_to_the_middle_of_a_cell() {
    for (order, second) in GAMES {
        let mut f = field(order, second);
        let one = f.put(f.tank, 1, 3.0, 4.0);
        f.steps(5);
        // As the state before has left it
        f.w.now(one, |w| {
            let ai = w.mine(w[one].m_ai.unwrap());
            ai::memory(w, ai).m_adjustDestinations = false
        });
        f.order(&[one], says(AICommandType::AICMD_WANDER_IN_PLACE));
        f.steps(2);
        let goal = f.w.now(one, |w| {
            let ai = w.mine(w[one].m_ai.unwrap());
            ai::memory(w, ai).m_goalPosition
        });
        let fromMiddle = |x: Real| (x.rem_euclid(10.0) - 5.0).abs();
        assert!(f.state(one) == AIStateType::AI_WANDER_IN_PLACE, "{order:?}");
        assert!(fromMiddle(goal.x) < 0.01 && fromMiddle(goal.y) < 0.01, "{order:?}: {goal:?}")
    }
}

/// Who is told to strike back at somebody he cannot attack turns for home, asks there who has hit him, and is done with that one in the same moment. He asked only in his next turn, a frame later than in the original.
#[test]
fn who_strikes_back_asks_at_once_who_has_hit_him() {
    for (order, second) in GAMES {
        let mut f = field(order, second);
        // It has no weapon, so it can attack nobody.
        let one = f.put(f.truck, 1, 0.0, 0.0);
        let enemy = f.put(f.tank, 2, 900.0, 900.0);
        f.steps(5);
        let source = f.w.now_nobody(|w| w.getID(enemy));
        let hasForgotten = |f: &mut Field| f.w.now(one, |w| w[Object::getActiveBody(w, one).unwrap()].m_lastDamageCleared);
        f.w.now(one, |w| {
            let body = Object::getActiveBody(w, one).unwrap();
            w[body].m_lastDamageInfo.in_.m_sourceID = source;
            w[body].m_lastDamageCleared = false
        });
        assert!(!hasForgotten(&mut f));
        f.order(
            &[one],
            AICommandParms { m_obj: Some(enemy), m_pos: at(0.0, 0.0), m_intValue: NO_MAX_SHOTS_LIMIT, ..says(AICommandType::AICMD_GUARD_RETALIATE) },
        );
        assert!(hasForgotten(&mut f), "{order:?}: before his next turn")
    }
}

/// The first list of priorities of a map is the usual one. Whoever has that one has none of his own: he takes the closest enemy, whatever it says. A car that hunted chose by it, and drove at somebody else than in the original.
#[test]
fn who_has_the_usual_list_takes_the_closest_enemy() {
    for (order, second) in GAMES {
        let mut f = field(order, second);
        let hunter = f.put(f.tank, 1, 0.0, 0.0);
        let near = f.put(f.truck, 2, 300.0, 0.0);
        let far = f.put(f.tank, 2, 600.0, 0.0);
        f.steps(5);
        let (tank, truck) = (f.tank, f.truck);
        let takes = |f: &mut Field, name: &str| {
            let engine = f.w.the_mut::<scripts::ScriptEngine>();
            let list = if name.is_empty() { &mut engine.m_attackPriorityInfo[0] } else { engine.findAttackInfo(&name.into()) };
            list.m_priorityMap = [(tank.index() as u32, 100), (truck.index() as u32, 1)].into();
            let info = engine.getAttackInfo(name.as_bytes());
            f.w.ask(|w| ai::findClosestEnemy(w, hunter, 9999.9, AI_CAN_ATTACK, info, |_| true))
        };
        assert!(takes(&mut f, "own") == Some(far), "{order:?}: by a list of his own the one that counts more");
        assert!(takes(&mut f, "") == Some(near), "{order:?}: by the usual one the closest")
    }
}
