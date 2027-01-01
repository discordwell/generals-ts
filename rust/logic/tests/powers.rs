//! Special powers and abilities with things that are made up here: a building taken, bombs that stick, mines, battle plans, a power that all command centers share. Each in both orders, and by the rules Optimized with 60 steps a second
//! too: it takes as many seconds.

#![allow(clippy::unwrap_used)]

use bitflags::KindOfMaskType;
use damage::*;
use enums::*;
use math::basetype::Coord3D;
use object::*;
use players::*;
use powers::*;
use std::sync::Arc;
use threads::Threads;
use world::{Class, Order, World};

/// Whom a burst hurts: also the one to whom a bomb sticks, who counts as its maker
const EVERYBODY: u32 = (WeaponAffectsMaskType::WEAPON_AFFECTS_SELF.0
    | WeaponAffectsMaskType::WEAPON_AFFECTS_ALLIES.0
    | WeaponAffectsMaskType::WEAPON_AFFECTS_ENEMIES.0
    | WeaponAffectsMaskType::WEAPON_AFFECTS_NEUTRALS.0) as u32;
const FAST: Order = Order::Fast(1);
/// Order, steps in a second and threads
const WAYS: [(Order, u32, usize); 3] = [(Order::Exact, 30, 1), (FAST, 30, 3), (FAST, 60, 1)];

struct Game {
    w: World,
    rate: u32,
}
struct Maker {
    rules: Rules,
    datas: ModuleDatas,
}
impl Maker {
    fn new() -> Maker {
        let mut rules = Rules::default();
        (rules.TheGlobalData.m_gravity, rules.TheGlobalData.m_groundStiffness) = (-1.0, 0.5);
        let legs = LocomotorTemplate {
            m_surfaces: LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32,
            m_maxSpeed: 1.0,
            m_maxSpeedDamaged: 1.0,
            m_maxTurnRate: 0.5,
            m_maxTurnRateDamaged: 0.5,
            m_acceleration: 0.5,
            m_accelerationDamaged: 0.5,
            m_braking: 1.0,
            m_appearance: LocomotorAppearance::LOCO_LEGS_TWO,
            m_stickToGround: true,
            ..Default::default()
        };
        rules.TheLocomotorStore.put(rules.TheNameKeyGenerator.nameToKey(b"legs"), legs, false);
        Maker { rules, datas: ModuleDatas::default() }
    }
    fn module<T: Class>(&mut self, data: impl ModuleData) -> ModuleInfo {
        ModuleInfo { class: T::NUMBER, data: self.datas.add(data), ..Default::default() }
    }
    fn power(&mut self, name: &str, m_type: SpecialPowerType, m_reloadTime: u32, m_sharedNSync: bool) -> SpecialPowerTemplateRef {
        let m_id = self.rules.TheSpecialPowerStore.iter().count() as u32 + 1;
        let power = SpecialPowerTemplate { m_name: name.into(), m_id, m_type, m_reloadTime, m_sharedNSync, ..Default::default() };
        self.rules.TheSpecialPowerStore.put(self.rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), power, false)
    }
    fn weapon(&mut self, name: &str, damage: Real, radius: Real) -> WeaponTemplateRef {
        let weapon =
            WeaponTemplate { m_primaryDamage: damage, m_primaryDamageRadius: radius, m_attackRange: 1000.0, m_affectsMask: EVERYBODY, ..Default::default() };
        self.rules.TheWeaponStore.put(self.rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), weapon, false)
    }
    /// What a soldier can do to somebody else, at arm's length, when he has prepared it for 2 seconds
    fn ability(&mut self, power: SpecialPowerTemplateRef, ability: SpecialAbilityUpdateModuleData) -> Vec<ModuleInfo> {
        let module = SpecialPowerModuleData { m_specialPowerTemplate: power, m_updateModuleStartsAttack: true, ..Default::default() };
        let update = SpecialAbilityUpdateModuleData {
            m_specialPowerTemplate: power,
            m_startAbilityRange: 5.0,
            m_abilityAbortRange: 60.0,
            m_preparationFrames: 60,
            m_approachRequiresLOS: false,
            ..ability
        };
        vec![self.module::<SpecialAbility>(SpecialAbilityModuleData { base: module, ..Default::default() }), self.module::<SpecialAbilityUpdate>(update)]
    }
    /// With 100 of health, and legs unless it stands for ever
    fn thing(&mut self, name: &str, kinds: &[KindOfType], mut more: Vec<ModuleInfo>) {
        let legs = self.rules.TheLocomotorStore.find(self.rules.TheNameKeyGenerator.nameToKey(b"legs"));
        let mut modules = vec![self.module::<ActiveBody>(ActiveBodyModuleData { m_maxHealth: 100.0, m_initialHealth: 100.0, ..Default::default() })];
        if !kinds.contains(&KindOfType::KINDOF_IMMOBILE) {
            modules.push(self.module::<PhysicsBehavior>(PhysicsBehaviorModuleData { m_mass: 5.0, ..Default::default() }));
            let goes = AIUpdateModuleData { m_locomotorTemplates: vec![(LocomotorSetType::LOCOMOTORSET_NORMAL, vec![legs])], ..Default::default() };
            modules.push(self.module::<AIUpdateInterface>(goes))
        }
        modules.append(&mut more);
        let template = ThingTemplate {
            m_nameString: name.as_bytes().into(),
            m_kindof: KindOfMaskType::of(kinds.iter().copied()),
            m_behaviorModuleInfo: modules,
            m_geometryInfo: GeometryInfo::new(GeometryType::GEOMETRY_CYLINDER, true, 10.0, 5.0, 5.0),
            m_visionRange: 100.0,
            ..Default::default()
        };
        self.rules.TheThingFactory.put(self.rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), template, false);
    }
    fn begin(mut self, (order, rate, threads): (Order, u32, usize)) -> Game {
        self.rules.moduleDatas = self.datas;
        let w = logic::begin(order, 7, Arc::new(self.rules.finish(rate)), 3, Arc::new(Threads::new(threads)));
        Game { w, rate }
    }
}
const SOLDIER: [KindOfType; 1] = [KindOfType::KINDOF_INFANTRY];
const TANK: [KindOfType; 1] = [KindOfType::KINDOF_VEHICLE];
const HOUSE: [KindOfType; 3] = [KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_IMMOBILE, KindOfType::KINDOF_CAPTURABLE];

fn at(x: Real, y: Real) -> Coord3D {
    Coord3D { x: x + 1000.0, y: y + 1000.0, z: 0.0 }
}
impl Game {
    fn put(&mut self, name: &str, player: u8, x: Real, y: Real) -> Obj {
        let team = self.w[self.w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam;
        self.w.now_nobody(|w| {
            let rules = rules(w);
            let template = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name.as_bytes()).unwrap());
            let it = TheThingFactory_newObject(w, template, team);
            setPosition(&mut w.be(it), &at(x, y));
            it
        })
    }
    fn seconds(&mut self, seconds: Real) {
        (0..(seconds * self.rate as Real).round() as i32).for_each(|_| logic::update(&mut self.w))
    }
    /// After how many seconds it is so for the first time
    #[track_caller]
    fn until(&mut self, most: Real, is: impl Fn(&World) -> bool) -> Real {
        for step in 0..(most * self.rate as Real) as i32 {
            if is(&self.w) {
                return step as Real / self.rate as Real;
            }
            logic::update(&mut self.w)
        }
        panic!("not in {most} seconds")
    }
    /// The player's order by a button, at somebody or not
    fn power(&mut self, who: Obj, power: u32, target: Option<Obj>, option: u32) {
        self.w.now(who, |w| match target {
            Some(target) => AIGroup_groupDoSpecialPowerAtObject(w, &[who], power, target, option),
            None => AIGroup_groupDoSpecialPower(w, &[who], power, option),
        })
    }
    fn go(&mut self, it: Obj, x: Real, y: Real) {
        self.w.now(it, |w| AIGroup_groupMoveToPosition(w, &[it], &at(x, y), false, CommandSourceType::CMD_FROM_PLAYER))
    }
}
fn health(w: &World, it: Obj) -> Real {
    w[w.down::<_, ActiveBody>(w[it].m_body.unwrap()).unwrap()].m_currentHealth
}
fn owner(w: &World, it: Obj) -> Option<u8> {
    w[it].m_team.map(|team| w[team].m_player)
}
fn isReady(w: &mut World, who: Obj) -> bool {
    w.now(who, |w| {
        let module = w[who].m_behaviors.iter().copied().find(|module| moduleClass(w, *module).specialPower.is_some()).unwrap();
        SpecialPowerModule::isReady(w, w.down(module).unwrap())
    })
}
/// The same number of seconds in all three ways, to within so much
#[track_caller]
fn same(seconds: &[Real], within: Real) {
    assert!(seconds.iter().all(|it| (it - seconds[0]).abs() <= within), "{seconds:?}")
}

/// He goes there, prepares it and has the building, and then his power needs its time. When two come from two sides in the same moment one of them has it, and the other one begins anew or stops: never do both.
#[test]
fn a_soldier_takes_a_building() {
    let took = WAYS.map(|way| {
        let mut m = Maker::new();
        let power = m.power("take", SpecialPowerType::SPECIAL_INFANTRY_CAPTURE_BUILDING, 300, false);
        let takes = m.ability(power, SpecialAbilityUpdateModuleData::default());
        m.thing("soldier", &SOLDIER, takes);
        m.thing("house", &HOUSE, vec![]);
        let mut g = m.begin(way);
        let (house, soldier) = (g.put("house", 2, 0.0, 0.0), g.put("soldier", 1, -60.0, 0.0));
        g.seconds(11.0);
        g.power(soldier, 1, Some(house), 0);
        let took = g.until(20.0, |w| owner(w, house) == Some(1));
        let count = |w: &World| w[w.the::<PlayerList>().getNthPlayer(1)].m_academyStats.m_structuresCaptured;
        assert_eq!(count(&g.w), 1, "{way:?}: the advice at the end knows of it");
        assert!(!isReady(&mut g.w, soldier), "{way:?}");
        g.seconds(9.8);
        assert!(!isReady(&mut g.w, soldier), "{way:?}");
        g.seconds(0.3);
        assert!(isReady(&mut g.w, soldier), "{way:?}");

        let house = g.put("house", 0, 0.0, 300.0);
        let all = [g.put("soldier", 1, -60.0, 300.0), g.put("soldier", 2, 60.0, 300.0)];
        g.seconds(11.0);
        for it in all {
            g.power(it, 1, Some(house), 0)
        }
        let once = g.until(20.0, |w| owner(w, house) != Some(0));
        assert!((once - took).abs() < 0.2, "{way:?}: {once}, and alone {took}");
        took
    });
    same(&took, 0.1)
}

/// It sticks to a tank, rides along with it and goes off when its time is over, where the tank is by then.
#[test]
fn a_bomb_rides_along() {
    let burst = WAYS.map(|way| {
        let mut m = Maker::new();
        let weapon = m.weapon("burst", 40.0, 30.0);
        let sticks = m.module::<StickyBombUpdate>(StickyBombUpdateModuleData::default());
        let bursts = m.module::<FireWeaponWhenDeadBehavior>(FireWeaponWhenDeadBehaviorModuleData {
            m_initiallyActive: true,
            m_deathWeapon: weapon,
            ..Default::default()
        });
        let ends = m.module::<LifetimeUpdate>(LifetimeUpdateModuleData { m_minFrames: 150, m_maxFrames: 150, ..Default::default() });
        let goes = m.module::<InstantDeathBehavior>(InstantDeathBehaviorModuleData::default());
        m.thing("bomb", &[KindOfType::KINDOF_IMMOBILE], vec![sticks, bursts, ends, goes]);
        let power = m.power("charge", SpecialPowerType::SPECIAL_TIMED_CHARGES, 30, false);
        let ability = SpecialAbilityUpdateModuleData {
            m_specialObjectName: "bomb".into(),
            m_maxSpecialObjects: 4,
            m_specialObjectsPersistent: true,
            ..Default::default()
        };
        let sets = m.ability(power, SpecialAbilityUpdateModuleData { m_specialObjectsPersistWhenOwnerDies: true, ..ability });
        m.thing("sapper", &SOLDIER, sets);
        m.thing("tank", &TANK, vec![]);
        let mut g = m.begin(way);
        let (sapper, tank) = (g.put("sapper", 1, -40.0, 0.0), g.put("tank", 2, 0.0, 0.0));
        g.seconds(2.0);
        g.power(sapper, 1, Some(tank), 0);
        g.until(10.0, |w| w.all::<StickyBombUpdate>().next().is_some());
        let it = g.w.owner::<_, Object>(g.w.all::<StickyBombUpdate>().next().unwrap()).unwrap();
        g.go(tank, 0.0, 200.0);
        g.seconds(4.0);
        let (there, rides) = (*g.w[tank].getPosition(), *g.w[it].getPosition());
        assert!(there.y > 1060.0 && (there.x - rides.x).abs() < 8.0 && (there.y - rides.y).abs() < 8.0, "{way:?}: {there:?}, and the bomb {rides:?}");
        let burst = 4.0 + g.until(5.0, |w| health(w, tank) < 100.0);
        assert!(health(&g.w, tank) <= 60.0 && health(&g.w, sapper) == 100.0, "{way:?}: {}", health(&g.w, tank));
        burst
    });
    same(&burst, 0.1)
}

/// Whoever is an enemy sets a mine off when he walks over it, as many times as it has mines, and his own people walk over it unhurt.
#[test]
fn mines() {
    for way in WAYS {
        let mut m = Maker::new();
        let m_detonationWeapon = m.weapon("burst", 30.0, 10.0);
        let mine = m.module::<MinefieldBehavior>(MinefieldBehaviorModuleData { m_detonationWeapon, m_numVirtualMines: 2, ..Default::default() });
        let goes = m.module::<InstantDeathBehavior>(InstantDeathBehaviorModuleData::default());
        m.thing("mine", &[KindOfType::KINDOF_IMMOBILE, KindOfType::KINDOF_MINE], vec![mine, goes]);
        m.thing("soldier", &SOLDIER, vec![]);
        let mut g = m.begin(way);
        let mine = g.put("mine", 1, 0.0, 0.0);
        let friend = g.put("soldier", 1, -40.0, 0.0);
        g.seconds(1.0);
        g.go(friend, 40.0, 0.0);
        g.seconds(4.0);
        assert!(health(&g.w, friend) == 100.0 && g.w.isThere(mine), "{way:?}: {}", health(&g.w, friend));

        let first = g.put("soldier", 2, 0.0, 40.0);
        g.seconds(0.5);
        g.go(first, 0.0, -60.0);
        g.seconds(5.0);
        assert!(health(&g.w, first) < 100.0 && !g.w.isThere(mine), "{way:?}: {}", health(&g.w, first));
        // Both of its mines went off under him, and then there was none.
        assert_eq!(health(&g.w, first), 40.0, "{way:?}")
    }
}

/// The plan of a center reaches all of its player who are of the right kind, whoever comes later too, and is over when the center is gone. Others have nothing of it.
#[test]
fn battle_plans() {
    let works = WAYS.map(|way| {
        let mut m = Maker::new();
        let power = m.power("plan", SpecialPowerType::SPECIAL_CHANGE_BATTLE_PLANS, 30, false);
        let module = SpecialPowerModuleData { m_specialPowerTemplate: power, m_updateModuleStartsAttack: true, ..Default::default() };
        let changes = BattlePlanUpdateModuleData {
            m_specialPowerTemplate: power,
            m_bombardmentPlanAnimationFrames: 90,
            m_validMemberKindOf: KindOfMaskType::of([KindOfType::KINDOF_VEHICLE]),
            ..Default::default()
        };
        let ability = m.module::<SpecialAbility>(SpecialAbilityModuleData { base: module, ..Default::default() });
        let (plans, goes) = (m.module::<BattlePlanUpdate>(changes), m.module::<InstantDeathBehavior>(InstantDeathBehaviorModuleData::default()));
        m.thing("center", &HOUSE, vec![ability, plans, goes]);
        m.thing("tank", &TANK, vec![]);
        m.thing("soldier", &SOLDIER, vec![]);
        let mut g = m.begin(way);
        let center = g.put("center", 1, 0.0, 0.0);
        let (tank, soldier, other) = (g.put("tank", 1, 100.0, 0.0), g.put("soldier", 1, 100.0, 50.0), g.put("tank", 2, 100.0, 100.0));
        g.seconds(2.0);
        g.power(center, 1, None, CommandOption::OPTION_ONE.0 as u32);
        let helps = |w: &World, it: Obj| w[it].testWeaponBonusCondition(WeaponBonusConditionType::WEAPONBONUSCONDITION_BATTLEPLAN_BOMBARDMENT);
        let works = g.until(10.0, |w| helps(w, tank));
        assert_eq!([helps(&g.w, soldier), helps(&g.w, other)], [false; 2], "{way:?}");
        let later = g.put("tank", 1, 100.0, 150.0);
        g.seconds(0.1);
        assert!(helps(&g.w, later), "{way:?}");
        g.w.now(center, |w| Object_kill(w, center));
        g.seconds(0.1);
        assert!(!helps(&g.w, tank) && !helps(&g.w, later), "{way:?}");
        works
    });
    same(&works, 0.1)
}

/// All command centers of a player have one clock for it: whoever uses it in one of them waits for it in all of them. Its very first use counts too.
#[test]
fn one_clock_for_all() {
    for way in WAYS {
        let mut m = Maker::new();
        let power = m.power("strike", SpecialPowerType::SPECIAL_LAUNCH_BAIKONUR_ROCKET, 300, true);
        let base = SpecialPowerModuleData { m_specialPowerTemplate: power, ..Default::default() };
        let strikes = m.module::<OCLSpecialPower>(OCLSpecialPowerModuleData { base, ..Default::default() });
        m.thing("center", &HOUSE, vec![strikes]);
        let mut g = m.begin(way);
        let all = [g.put("center", 1, 0.0, 0.0), g.put("center", 1, 100.0, 0.0)];
        let his = g.put("center", 2, 200.0, 0.0);
        g.seconds(1.0);
        assert!(all.iter().all(|it| isReady(&mut g.w, *it)));
        g.w.now(all[0], |w| AIGroup_groupDoSpecialPowerAtLocation(w, &[all[0]], 1, &at(0.0, 300.0), 0.0, None, 0));
        g.seconds(9.8);
        assert!(!all.iter().any(|it| isReady(&mut g.w, *it)) && isReady(&mut g.w, his), "{way:?}");
        g.seconds(0.3);
        assert!(all.iter().all(|it| isReady(&mut g.w, *it)), "{way:?}")
    }
}

/// A command center has a module for each of its powers. Where a computer's sneak attack comes up is asked with the tunnel that it makes, also when it is not the first of them.
#[test]
fn each_power_knows_what_it_makes() {
    let mut m = Maker::new();
    m.thing("tunnel", &HOUSE, vec![]);
    let kinds = [("ambush", SpecialPowerType::SPECIAL_LAUNCH_BAIKONUR_ROCKET, ""), ("sneak", SpecialPowerType::SPECIAL_SNEAK_ATTACK, "tunnel")];
    let powers = kinds.map(|(name, kind, _)| m.power(name, kind, 300, true));
    let modules = [0, 1].map(|at| {
        let base = SpecialPowerModuleData { m_specialPowerTemplate: powers[at], ..Default::default() };
        m.module::<OCLSpecialPower>(OCLSpecialPowerModuleData { base, m_referenceThingName: kinds[at].2.into(), ..Default::default() })
    });
    m.thing("center", &HOUSE, modules.into());
    let mut g = m.begin(WAYS[0]);
    let (center, tunnel) = (g.put("center", 1, 0.0, 0.0), g.put("tunnel", 1, 100.0, 0.0));
    let makes = g.w.ask(|w| powers.map(|power| scripts::referenceThing(w, center, power)));
    assert_eq!(makes, [None, Some(g.w[tunnel].m_template)])
}

/// With any number of threads all of it comes to the same state in each frame: twenty who take the same four buildings from two sides, mines under those who cross them, a plan that changes meanwhile.
#[test]
fn the_same_with_any_number_of_threads() {
    let played = [1, 3, 8].map(|threads| {
        let mut m = Maker::new();
        let take = m.power("take", SpecialPowerType::SPECIAL_INFANTRY_CAPTURE_BUILDING, 300, false);
        let takes =
            m.ability(take, SpecialAbilityUpdateModuleData { m_packUnpackVariationFactor: 0.3, m_unpackTime: 30, m_packTime: 30, ..Default::default() });
        m.thing("soldier", &SOLDIER, takes);
        let m_detonationWeapon = m.weapon("burst", 30.0, 10.0);
        let mine = m.module::<MinefieldBehavior>(MinefieldBehaviorModuleData { m_detonationWeapon, m_numVirtualMines: 2, ..Default::default() });
        let goes = m.module::<InstantDeathBehavior>(InstantDeathBehaviorModuleData::default());
        m.thing("mine", &[KindOfType::KINDOF_IMMOBILE, KindOfType::KINDOF_MINE], vec![mine, goes]);
        m.thing("house", &HOUSE, vec![]);
        let plan = m.power("plan", SpecialPowerType::SPECIAL_CHANGE_BATTLE_PLANS, 30, false);
        let base = SpecialPowerModuleData { m_specialPowerTemplate: plan, m_updateModuleStartsAttack: true, ..Default::default() };
        let m_validMemberKindOf = KindOfMaskType::of([KindOfType::KINDOF_INFANTRY]);
        let changes =
            BattlePlanUpdateModuleData { m_specialPowerTemplate: plan, m_bombardmentPlanAnimationFrames: 30, m_validMemberKindOf, ..Default::default() };
        let modules = vec![m.module::<SpecialAbility>(SpecialAbilityModuleData { base }), m.module::<BattlePlanUpdate>(changes)];
        m.thing("center", &HOUSE, modules);
        let mut g = m.begin((FAST, 30, threads));
        let center = g.put("center", 1, 0.0, -200.0);
        let houses = [0.0, 60.0, 120.0, 180.0].map(|y| g.put("house", 0, 0.0, y));
        for (i, y) in [0.0, 60.0, 120.0].into_iter().enumerate() {
            g.put("mine", 1 + i as u8 % 2, 35.0, y);
        }
        let all: Vec<Obj> = (0..20).map(|i| g.put("soldier", 1 + i % 2, if i % 2 == 0 { -60.0 } else { 60.0 }, 10.0 * i as Real)).collect();
        g.seconds(11.0);
        for (i, it) in all.iter().enumerate() {
            g.power(*it, 1, Some(houses[i % 4]), 0)
        }
        g.power(center, 2, None, CommandOption::OPTION_ONE.0 as u32);
        let sums: Vec<_> = (0..300)
            .map(|_| {
                logic::update(&mut g.w);
                g.w.sums()
            })
            .collect();
        assert!(houses.iter().any(|it| owner(&g.w, *it) != Some(0)), "somebody takes one");
        sums
    });
    for other in &played[1..] {
        let parted = played[0].iter().zip(other).position(|(one, other)| one != other);
        assert_eq!(parted, None, "the first frame in which they part")
    }
}

/// A power that has to be bought can be used as soon as it is, and not only when it would have loaded.
#[test]
fn a_bought_power_is_ready() {
    for way in WAYS {
        let mut m = Maker::new();
        let power = m.power("bought", SpecialPowerType::SPECIAL_INFANTRY_CAPTURE_BUILDING, 3000, false);
        m.rules.TheSpecialPowerStore[power].m_requiredScience = ScienceType(7);
        let takes = m.ability(power, SpecialAbilityUpdateModuleData::default());
        m.thing("soldier", &SOLDIER, takes);
        let mut g = m.begin(way);
        let soldier = g.put("soldier", 1, 0.0, 0.0);
        g.seconds(1.0);
        assert!(!isReady(&mut g.w, soldier), "{way:?}");
        let player = g.w.the::<PlayerList>().getNthPlayer(1);
        g.w.now_nobody(|w| Player::addScience(w, player, ScienceType(7)));
        g.seconds(0.1);
        assert!(isReady(&mut g.w, soldier), "{way:?}")
    }
}

/// A script gives him the order of a button against some kind of thing, and does not ask whether the power has loaded: in the original too. Another skin of that kind counts as it, and one of his own as well as an enemy's: a computer's Frenzy is for its own tanks.
#[test]
fn a_script_does_not_wait_for_a_power() {
    use Parameter_ParameterType as P;
    use scripts::{Begin, Condition, Parameter, Script, ScriptAction, ScriptEngine, ScriptList};
    for (way, whose) in WAYS.into_iter().flat_map(|way| [(way, 2), (way, 1)]) {
        let mut m = Maker::new();
        let power = m.power("blast", SpecialPowerType::SPECIAL_TANKHUNTER_TNT_ATTACK, 3000, false);
        let blasts = m.ability(power, SpecialAbilityUpdateModuleData::default());
        m.thing("soldier", &SOLDIER, blasts);
        m.thing("house", &HOUSE, vec![]);
        m.thing("cottage", &HOUSE, vec![]);
        let [house, cottage] = [&b"house"[..], b"cottage"].map(|name| m.rules.TheThingFactory.find(m.rules.TheNameKeyGenerator.findKey(name).unwrap()));
        m.rules.TheThingFactory[cottage].m_reskinnedFrom = house;
        let m_options = CommandOption::NEED_TARGET_ENEMY_OBJECT.0 as u32 | CommandOption::NEED_TARGET_NEUTRAL_OBJECT.0 as u32;
        let button = CommandButton { m_command: GUICommandType::GUI_COMMAND_SPECIAL_POWER, m_specialPower: power, m_options, ..Default::default() };
        m.rules.TheControlBar.m_commandButtons.put(m.rules.TheNameKeyGenerator.nameToKey(b"Blast"), button, false);
        let mut g = m.begin(way);
        g.w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        let player = g.w.the::<PlayerList>().getNthPlayer(1);
        g.w[player].m_defaultTeam = Some(g.w.now_nobody(|w| players::addTeam(w, None, "his".into(), 1)));
        let (house, soldier) = (g.put("cottage", whose, 0.0, 0.0), g.put("soldier", 1, -60.0, 0.0));
        let words = [(P::TEAM, "his".into()), (P::COMMANDBUTTON_ALL_ABILITIES, "Blast".into()), (P::OBJECT_TYPE, "house".into())];
        let m_parms = words.into_iter().map(|(kind, word)| Parameter { m_string: word, ..Parameter::new(kind, 0) }).collect();
        let order = ScriptAction { m_actionType: ScriptAction_ScriptActionType::TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_OBJECTTYPE, m_parms };
        let always = Condition { m_conditionType: Condition_ConditionType::CONDITION_TRUE, ..Default::default() };
        let script = Script { m_scriptName: "blast it".into(), m_condition: vec![vec![always]], m_action: vec![order], ..Default::default() };
        let list = ScriptList { m_firstScript: vec![script], m_firstGroup: vec![] };
        g.seconds(0.1);
        g.w.put(ScriptEngine::new(Begin { lists: vec![None, Some(list)], playerNames: vec!["".into(), "one".into()], ..Default::default() }));
        assert!(!isReady(&mut g.w, soldier), "{way:?}");
        // He goes there to do it.
        g.until(10.0, |w| w[soldier].getPosition().x - w[house].getPosition().x > -25.0);
    }
}

/// He spies on all that his enemy has. In Optimized he also sees through the eyes of whoever comes to the enemy later, and when it is over through nobody's.
#[test]
fn spies_see_who_comes_later() {
    for way in WAYS {
        let mut m = Maker::new();
        let spies = m.module::<SpyVisionUpdate>(SpyVisionUpdateModuleData::default());
        m.thing("eye", &HOUSE, vec![spies]);
        m.thing("soldier", &SOLDIER, vec![]);
        let mut g = m.begin(way);
        for (one, other) in [(1, 2), (2, 1)] {
            g.w.the_mut::<PlayerList>().setPlayerRelationship(one, other, Relationship::ENEMIES)
        }
        let eye = g.put("eye", 1, 500.0, 0.0);
        let first = g.put("soldier", 2, 0.0, 0.0);
        let seenBy = |w: &World, it: Obj| w[w[it].m_more.unwrap()].m_visionSpiedMask.has(1);
        let spies = g.w.all::<SpyVisionUpdate>().next().unwrap();
        g.w.now(eye, |w| {
            let duration = frames(w, 90);
            SpyVisionUpdate::activateSpyVision(w, spies, duration)
        });
        assert!(seenBy(&g.w, first), "{way:?}");
        let later = g.put("soldier", 2, 50.0, 0.0);
        g.seconds(0.2);
        assert_eq!(seenBy(&g.w, later), way.0 == FAST, "{way:?}");
        g.seconds(4.0);
        assert_eq!([first, later].map(|it| seenBy(&g.w, it)), [false; 2], "{way:?}")
    }
}

/// Mines go when somebody shoots them, and when their player is beaten: they alone, and neither whoever shoots nor anybody else. Once the thing went that lay where that player lies among the players, and later its modules had two owners.
#[test]
fn mines_take_nobody_with_them() {
    for way in WAYS {
        let mut m = Maker::new();
        m.thing("soldier", &SOLDIER, vec![]);
        let m_detonationWeapon = m.weapon("burst", 0.0, 10.0);
        let mine = m.module::<MinefieldBehavior>(MinefieldBehaviorModuleData { m_detonationWeapon, m_numVirtualMines: 2, ..Default::default() });
        m.thing("mine", &[KindOfType::KINDOF_IMMOBILE, KindOfType::KINDOF_MINE], vec![mine]);
        let mut g = m.begin(way);
        let others = [0.0, 20.0, 40.0, 60.0, 80.0].map(|y| g.put("soldier", 1, -300.0, y));
        let mines = [0.0, 60.0].map(|y| g.put("mine", 2, 300.0, y));
        let numbers = mines.map(|it| g.w.number(it));
        g.w.now(others[0], |w| Object_kill(w, mines[0]));
        let beaten = g.w.the::<PlayerList>().getNthPlayer(2);
        g.w.now(beaten, |w| Player::killPlayer(w, beaten));
        g.seconds(0.2);
        assert!(g.w.isThere(beaten) && others.iter().all(|it| g.w.isThere(*it) && !g.w[*it].isDestroyed()), "{way:?}");
        assert!(numbers.iter().all(|it| g.w.find::<Object>(*it).is_none()), "{way:?}")
    }
}

/// A map can say so, and in the original they never end.
#[test]
fn mines_of_no_size_are_laid_in_a_moment() {
    for (m_smartBorder, m_borderOnly) in [(true, true), (false, true), (false, false)] {
        let mut m = Maker::new();
        m.thing("mine", &[KindOfType::KINDOF_IMMOBILE, KindOfType::KINDOF_MINE], vec![]);
        let mine = m.rules.TheNameKeyGenerator.nameToKey(b"mine");
        let it = m.rules.TheThingFactory[m.rules.TheThingFactory.find(mine)].clone();
        let m_geometryInfo = GeometryInfo::new(GeometryType::GEOMETRY_CYLINDER, true, 0.0, 0.0, 0.0);
        m.rules.TheThingFactory.put(mine, ThingTemplate { m_geometryInfo, ..it }, false);
        let field = GenerateMinefieldBehaviorModuleData {
            m_mineName: b"mine"[..].into(),
            m_distanceAroundObject: 50.0,
            m_minesPerSquareFoot: 1e9,
            m_onDeath: true,
            m_smartBorder,
            m_borderOnly,
            ..Default::default()
        };
        let (lays, goes) = (m.module::<GenerateMinefieldBehavior>(field), m.module::<InstantDeathBehavior>(InstantDeathBehaviorModuleData::default()));
        m.thing("house", &HOUSE, vec![lays, goes]);
        let mut g = m.begin((FAST, 30, 1));
        let house = g.put("house", 1, 0.0, 0.0);
        g.w.now(house, |w| Object_kill(w, house));
        g.seconds(0.2);
        let count = g.w.all::<Object>().count();
        assert!(count > 0 && count <= 2000, "{count}")
    }
}

/// What goes on with somebody after all that has been said: his number, and his smoke, his color or a sound
fn goesOn(w: &mut World) -> Vec<String> {
    let mut all = Vec::new();
    for (_, seen) in std::mem::take(&mut w.the_mut::<Shown>().0) {
        let (one, isOn) = match seen {
            Seen::Loop { name, who, isOn, .. } => (format!("{} hears {}", who.0, String::from_utf8_lossy(&name)), isOn),
            Seen::Tint { who, tint, isOn } => (format!("{} tint {}", who.0, tint.0), isOn),
            Seen::Smoke { system, who, pos, slot, .. } => (format!("{} smoke {slot} {} at {}", who.0, system.0, pos.z), true),
            Seen::Uplink { who, status, .. } => {
                all.retain(|one: &String| !one.starts_with(&format!("{} uplink", who.0)));
                (format!("{} uplink {}", who.0, status.0), true)
            }
            Seen::SmokeEnds { who, slots } => {
                all.retain(|one| !slots.clone().any(|slot| one.starts_with(&format!("{} smoke {slot} ", who.0))));
                continue;
            }
            _ => continue,
        };
        all.retain(|it| *it != one);
        if isOn {
            all.push(one)
        }
    }
    all.sort();
    all
}

/// Whoever loads his page again in a room, or comes to watch in the middle of a match, gets the state of another machine: there a house that had been shot at did not smoke, a burning one was not heard, and the poisoned had their usual color.
#[test]
fn who_comes_in_the_middle_sees_and_hears_what_goes_on() {
    for way in WAYS {
        let make = || {
            let mut m = Maker::new();
            let system = m.rules.TheNameKeyGenerator.nameToKey(b"Smoke");
            let particleSysTemplate = m.rules.TheParticleSystemManager.put(system, ParticleSystemTemplate::default(), false);
            let mut smokes = TransitionDamageFXModuleData::default();
            for state in [BodyDamageType::BODY_DAMAGED, BodyDamageType::BODY_REALLYDAMAGED] {
                let locInfo = FXLocInfo { loc: Coord3D { z: state.0 as Real, ..Default::default() }, ..Default::default() };
                smokes.m_particleSystem[state.0 as usize][0] = FXDamageParticleSystemInfo { particleSysTemplate, locInfo }
            }
            let fire =
                FlammableUpdateModuleData { m_burningSoundName: "Fire".into(), m_aflameDuration: 9000, m_flameDamageLimitData: 20.0, ..Default::default() };
            let (smokes, fire) = (m.module::<TransitionDamageFX>(smokes), m.module::<FlammableUpdate>(fire));
            m.thing("house", &HOUSE, vec![smokes, fire]);
            let poison = PoisonedBehaviorModuleData { m_poisonDamageIntervalData: 900, m_poisonDurationData: 9000, ..Default::default() };
            let poison = m.module::<PoisonedBehavior>(poison);
            let take = m.power("take", SpecialPowerType::SPECIAL_INFANTRY_CAPTURE_BUILDING, 300, false);
            let mut takes = m.ability(take, SpecialAbilityUpdateModuleData { m_prepSoundLoop: "Taking".into(), ..Default::default() });
            takes.push(poison);
            m.thing("soldier", &SOLDIER, takes);
            let plan = m.power("plan", SpecialPowerType::SPECIAL_CHANGE_BATTLE_PLANS, 30, false);
            let base = SpecialPowerModuleData { m_specialPowerTemplate: plan, m_updateModuleStartsAttack: true, ..Default::default() };
            let changes = BattlePlanUpdateModuleData {
                m_specialPowerTemplate: plan,
                m_searchAndDestroyPlanAnimationFrames: 30,
                m_searchAndDestroyUnpackName: "Unpacks".into(),
                m_searchAndDestroyIdleName: "Radar".into(),
                ..Default::default()
            };
            let modules = vec![m.module::<SpecialAbility>(SpecialAbilityModuleData { base }), m.module::<BattlePlanUpdate>(changes)];
            m.thing("center", &HOUSE, modules);
            m.begin(way)
        };
        let mut there = make();
        let houses = [0.0, 200.0, 400.0, 600.0].map(|y| there.put("house", 2, 0.0, y));
        let center = there.put("center", 1, 300.0, 0.0);
        let soldiers = [0.0, 200.0].map(|y| there.put("soldier", 1, -20.0, y));
        there.seconds(11.0);
        let mut hurt = |it: Obj, m_damageType, m_amount| {
            let in_ = DamageInfoInput { m_damageType, m_amount, ..Default::default() };
            there.w.now(it, |w| Object::attemptDamage(w, it, &mut DamageInfo { in_, ..Default::default() }))
        };
        // One damaged, one nearly done for, one that burns, and one as it was
        hurt(houses[1], DamageType::DAMAGE_EXPLOSION, 55.0);
        hurt(houses[2], DamageType::DAMAGE_EXPLOSION, 55.0);
        hurt(houses[2], DamageType::DAMAGE_EXPLOSION, 40.0);
        hurt(houses[3], DamageType::DAMAGE_FLAME, 21.0);
        hurt(soldiers[1], DamageType::DAMAGE_POISON, 5.0);
        there.power(center, 2, None, CommandOption::OPTION_THREE.0 as u32);
        there.seconds(7.0);
        there.power(soldiers[0], 1, Some(houses[0]), 0);
        there.seconds(1.5);
        let before = goesOn(&mut there.w);
        let id = |it: Obj| there.w.number(it);
        let all = [
            format!("{} smoke 32", id(houses[1])),
            format!("{} smoke 32", id(houses[2])),
            format!("{} hears Fire", id(houses[3])),
            format!("{} hears Radar", id(center)),
            format!("{} hears Taking", id(soldiers[0])),
            format!("{} tint", id(soldiers[1])),
        ];
        assert!(all.iter().all(|one| before.iter().any(|it| it.starts_with(one))) && before.len() == all.len(), "{way:?}: {before:?}, and not {all:?}");

        let (mut here, mut state) = (make(), Vec::new());
        there.w.put_state(&mut state);
        here.w.take_state(&mut &state[..]).unwrap();
        logic::showAgain(&mut here.w);
        assert_eq!(goesOn(&mut here.w), before, "{way:?}");
        there.seconds(2.0);
        here.seconds(2.0);
        assert_eq!(here.w.sums(), there.w.sums(), "{way:?}: and the match goes on as it does where nobody has come")
    }
}
