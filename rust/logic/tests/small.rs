//! What is small and everywhere: crates, healing, repair of bases, oil, hiding and being found, speakers, hordes, with things that are made up here. Each in both orders, and by the rules Optimized with 60 steps a second too: it takes
//! as many seconds.

#![allow(clippy::unwrap_used)]

use bitflags::{KindOfMaskType, UpgradeMaskType};
use enums::*;
use math::basetype::Coord3D;
use object::{FOREVER, *};
use players::*;
use small::*;
use std::sync::Arc;
use threads::Threads;
use world::{Class, Order, World};

const FAST: Order = Order::Fast(1);
/// Order, steps in a second and threads
const WAYS: [(Order, u32, usize); 3] = [(Order::Exact, 30, 1), (FAST, 30, 3), (FAST, 60, 1)];

struct Game {
    w: World,
    rate: u32,
}
/// Everything by its name, for two players who are enemies and the neutral one
struct Maker {
    rules: Rules,
    datas: ModuleDatas,
}
impl Maker {
    fn new() -> Maker {
        let mut rules = Rules::default();
        let global = &mut rules.TheGlobalData;
        (global.m_gravity, global.m_groundStiffness) = (-1.0, 0.5);
        (global.m_baseRegenHealthPercentPerSecond, global.m_baseRegenDelay) = (0.02, 90);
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
        rules.TheLocomotorStore.put(rules.TheNameKeyGenerator.nameToKey(b"legs"), legs, false);
        Maker { rules, datas: ModuleDatas::default() }
    }
    fn module<T: Class>(&mut self, data: impl ModuleData) -> ModuleInfo {
        ModuleInfo { class: T::NUMBER, data: self.datas.add(data), ..Default::default() }
    }
    /// With 100 of health, and legs unless it is a building or a crate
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
            m_isTrainable: true,
            m_experienceRequired: [0, 10, 20, 30],
            ..Default::default()
        };
        self.rules.TheThingFactory.put(self.rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), template, false);
    }
    fn begin(mut self, (order, rate, threads): (Order, u32, usize)) -> Game {
        self.rules.moduleDatas = self.datas;
        let mut w = logic::begin(order, 7, Arc::new(self.rules.finish(rate)), 3, Arc::new(Threads::new(threads)));
        for player in 0..3 {
            let list = w.the_mut::<PlayerList>();
            list.setPlayerRelationship(0, player, Relationship::NEUTRAL);
            list.setPlayerRelationship(player, 0, Relationship::NEUTRAL)
        }
        Game { w, rate }
    }
}
const MIDDLE: Real = 1000.0;
fn at(x: Real, y: Real) -> Coord3D {
    Coord3D { x: x + MIDDLE, y: y + MIDDLE, z: 0.0 }
}
impl Game {
    fn put(&mut self, name: &str, player: u8, x: Real, y: Real) -> Obj {
        let team = self.w[self.w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam;
        self.w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, findTemplate(w, name.as_bytes()), team);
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
    fn hurt(&mut self, it: Obj, amount: Real) {
        let in_ = DamageInfoInput { m_amount: amount, m_damageType: DamageType::DAMAGE_UNRESISTABLE, ..Default::default() };
        self.w.now(it, |w| Object_attemptDamage(w, it, &mut DamageInfo { in_, ..Default::default() }))
    }
    fn go(&mut self, it: Obj, x: Real, y: Real) {
        self.w.now(it, |w| AIGroup_groupMoveToPosition(w, &[it], &at(x, y), false, CommandSourceType::CMD_FROM_PLAYER))
    }
    fn money(&self, player: u8) -> u32 {
        self.w[self.w.the::<PlayerList>().getNthPlayer(player)].m_money.m_money
    }
}
fn health(w: &World, it: Obj) -> Real {
    w[w.down::<_, ActiveBody>(w[it].m_body.unwrap()).unwrap()].m_currentHealth
}
fn has(w: &World, it: Obj, status: ObjectStatusTypes) -> bool {
    w[it].testStatus(status)
}
fn enjoys(w: &World, it: Obj, bonus: WeaponBonusConditionType) -> bool {
    w[it].testWeaponBonusCondition(bonus)
}
#[track_caller]
fn near(a: Real, b: Real, by: Real, way: (Order, u32, usize)) {
    assert!((a - b).abs() <= by, "{way:?}: {a}, and not {b}")
}
/// A step of the original, a little more
const STEP: Real = 0.034;

const CRATE: [KindOfType; 1] = [KindOfType::KINDOF_IMMOBILE];

/// A mission lets nobody rise above a rank: with the points for the next one he stays where he is, and they are not kept for later.
#[test]
fn a_map_limits_ranks() {
    for way in WAYS {
        let mut m = Maker::new();
        for (level, points) in [(1, 0), (2, 100), (3, 300)] {
            let rank = RankInfo { m_skillPointsNeeded: points, m_sciencePurchasePointsGranted: 1, ..Default::default() };
            m.rules.TheRankInfoStore.put(NameKeyType(level), rank, false);
        }
        let mut g = m.begin(way);
        let me = g.w.the::<PlayerList>().getNthPlayer(1);
        g.w.now_nobody(|w| Player::resetRank(w, me));
        for (limit, won, rank, points) in [(2, 1000, 2, 100), (2, 50, 2, 100), (1000, 250, 3, 300), (1000, 9, 3, 300)] {
            g.w.the_mut::<GameLogic>().m_rankLevelLimit = limit;
            g.w.now_nobody(|w| Player::addSkillPoints(w, me, won));
            let it = &g.w[me];
            assert_eq!((it.m_rankLevel, it.m_skillPoints, it.m_sciencePurchasePoints), (rank, points, rank), "{way:?}")
        }
    }
}

/// Whoever goes over a crate of money has it, and nobody twice: when two come at the same moment one gets it. What is for units is not taken by a building, and nobody takes what only somebody with a science may.
#[test]
fn crates() {
    for way in WAYS {
        let mut m = Maker::new();
        let money = || MoneyCrateCollideModuleData { m_moneyProvided: 500, ..Default::default() };
        let crate_ = vec![m.module::<MoneyCrateCollide>(money())];
        m.thing("crate", &CRATE, crate_);
        let mut secret = money();
        secret.m_pickupScience = ScienceType(4711);
        let crate_ = vec![m.module::<MoneyCrateCollide>(secret)];
        m.thing("secret", &CRATE, crate_);
        let scrap = SalvageCrateCollideModuleData { m_levelChance: 1.0, ..Default::default() };
        let crate_ = vec![m.module::<SalvageCrateCollide>(scrap)];
        m.thing("scrap", &CRATE, crate_);
        m.thing("man", &[KindOfType::KINDOF_INFANTRY], vec![]);
        m.thing("looter", &[KindOfType::KINDOF_SALVAGER, KindOfType::KINDOF_WEAPON_SALVAGER], vec![]);
        m.thing("house", &[KindOfType::KINDOF_IMMOBILE, KindOfType::KINDOF_STRUCTURE], vec![]);
        let mut g = m.begin(way);

        let (one, other) = (g.put("crate", 0, 0.0, 0.0), g.put("crate", 0, 0.0, 100.0));
        let man = g.put("man", 1, -60.0, 0.0);
        g.put("house", 1, 4.0, 100.0);
        g.seconds(1.0);
        g.go(man, 60.0, 0.0);
        g.seconds(5.0);
        assert!(!g.w.isThere(one) && g.w.isThere(other) && g.money(1) == 500, "{way:?}: {}", g.money(1));

        // From both sides at once
        let crate_ = g.put("crate", 0, 300.0, 0.0);
        let (mine, his) = (g.put("man", 1, 240.0, 0.0), g.put("man", 2, 360.0, 0.0));
        g.seconds(1.0);
        g.go(mine, 300.0, 0.0);
        g.go(his, 300.0, 0.0);
        g.seconds(5.0);
        let sum = g.money(1) + g.money(2);
        // In the original both have it.
        assert!(!g.w.isThere(crate_) && (sum == 1000 || way.0 == Order::Exact && sum == 1500), "{way:?}: {sum}");

        let secret = g.put("secret", 0, 0.0, 300.0);
        let man = g.put("man", 1, 0.0, 300.0);
        g.seconds(1.0);
        assert!(g.w.isThere(secret));
        let player = g.w.the::<PlayerList>().getNthPlayer(1);
        g.w.now(player, |w| Player::addScience(w, player, ScienceType(4711)));
        g.go(man, 3.0, 300.0);
        g.seconds(1.0);
        assert!(!g.w.isThere(secret), "{way:?}");

        // Scrap: first two weapons, then a rank, and nothing for who collects none.
        let looter = g.put("looter", 1, 0.0, 600.0);
        for flags in [Some(WeaponSetType::WEAPONSET_CRATEUPGRADE_ONE), Some(WeaponSetType::WEAPONSET_CRATEUPGRADE_TWO), None] {
            let scrap = g.put("scrap", 0, 3.0, 600.0);
            g.until(2.0, |w| !w.isThere(scrap));
            match flags {
                Some(flag) => assert!(g.w[looter].m_curWeaponSetFlags.test(flag), "{way:?}"),
                None => assert_eq!(g.w[looter].m_experienceTracker.m_currentLevel, VeterancyLevel::LEVEL_VETERAN),
            }
        }
        let scrap = g.put("scrap", 0, 3.0, 800.0);
        g.put("man", 1, 0.0, 800.0);
        g.seconds(1.0);
        assert!(g.w.isThere(scrap))
    }
}

/// An ambulance heals its friends around it, so much each second. Two of them heal no faster than one. Who has the upgrade for it heals himself, and begins a while after he was hit last.
#[test]
fn healing() {
    for way in WAYS {
        let mut m = Maker::new();
        let around = AutoHealBehaviorModuleData { m_initiallyActive: true, m_healingAmount: 5, m_healingDelay: 30, m_radius: 60.0, ..Default::default() };
        let heals = vec![m.module::<AutoHealBehavior>(around)];
        m.thing("ambulance", &[KindOfType::KINDOF_VEHICLE], heals);
        let mux = UpgradeMuxData { m_activationUpgradeNames: vec!["tough".into()], ..Default::default() };
        let alone = AutoHealBehaviorModuleData { m_upgradeMuxData: mux, m_healingAmount: 2, m_healingDelay: 15, m_startHealingDelay: 60, ..Default::default() };
        let heals = vec![m.module::<AutoHealBehavior>(alone)];
        m.thing("tough", &[KindOfType::KINDOF_VEHICLE], heals);
        m.thing("man", &[KindOfType::KINDOF_INFANTRY], vec![]);
        let upgrade =
            UpgradeTemplate { m_name: "tough".into(), m_type: UpgradeType::UPGRADE_TYPE_OBJECT, m_upgradeMask: UpgradeMaskType::bit(0), ..Default::default() };
        let tough = m.rules.TheUpgradeCenter.put(m.rules.TheNameKeyGenerator.nameToKey(b"tough"), upgrade, false);
        let mut g = m.begin(way);

        g.put("ambulance", 1, 0.0, 0.0);
        let (friend, enemy, far) = (g.put("man", 1, 30.0, 0.0), g.put("man", 2, -30.0, 0.0), g.put("man", 1, 0.0, 100.0));
        g.seconds(1.0);
        for it in [friend, enemy, far] {
            g.hurt(it, 80.0)
        }
        g.until(1.1, |w| health(w, friend) == 25.0);
        g.seconds(5.0);
        near(health(&g.w, friend), 50.0, 0.0, way);
        assert_eq!((health(&g.w, enemy), health(&g.w, far)), (20.0, 20.0));
        g.put("ambulance", 1, 50.0, 30.0);
        g.seconds(5.0);
        near(health(&g.w, friend), 75.0, 0.0, way);
        g.seconds(10.0);
        assert_eq!(health(&g.w, friend), 100.0);

        let he = g.put("tough", 1, 300.0, 0.0);
        g.hurt(he, 50.0);
        g.seconds(4.0);
        assert_eq!(health(&g.w, he), 50.0);
        g.w.now(he, |w| Object::giveUpgrade(w, he, tough));
        g.seconds(5.0);
        near(health(&g.w, he), 70.0, 2.0, way);
        // 2 seconds of rest after each hit
        let before = health(&g.w, he);
        g.hurt(he, 10.0);
        let time = g.until(3.0, |w| health(w, he) > before - 10.0);
        near(time, 2.0, 0.07, way);
        g.seconds(10.0);
        assert!(health(&g.w, he) == 100.0, "{way:?}")
    }
}

/// A building of a base that was hit begins to repair itself after 3 seconds, by 2 of 100 a second. One without power does too, one that is sold does not.
#[test]
fn bases_repair_themselves() {
    for way in WAYS {
        let mut m = Maker::new();
        let regenerates = vec![m.module::<BaseRegenerateUpdate>(BaseRegenerateUpdateModuleData::default())];
        m.thing("base", &[KindOfType::KINDOF_IMMOBILE, KindOfType::KINDOF_STRUCTURE], regenerates);
        let mut g = m.begin(way);
        let (base, sold) = (g.put("base", 1, 0.0, 0.0), g.put("base", 1, 200.0, 0.0));
        g.seconds(1.0);
        g.w.now(sold, |w| w[sold].setStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD, true));
        g.w.now(base, |w| Object_setDisabledUntil(w, base, DisabledType::DISABLED_UNDERPOWERED, FOREVER));
        for it in [base, sold] {
            g.hurt(it, 50.0)
        }
        near(g.until(4.0, |w| health(w, base) > 50.0), 3.0, 2.0 * STEP, way);
        g.seconds(10.0);
        near(health(&g.w, base), 70.0, 0.5, way);
        g.hurt(base, 1.0);
        let now = health(&g.w, base);
        g.seconds(2.5);
        assert_eq!((health(&g.w, base), health(&g.w, sold)), (now, 50.0))
    }
}

/// Oil pays every so often to whoever has it, something at once to who takes it, and nothing to nobody.
#[test]
fn oil() {
    for way in WAYS {
        let mut m = Maker::new();
        let boost = upgradePair { r#type: "lines".into(), amount: 20 };
        let pays = AutoDepositUpdateModuleData {
            m_depositFrame: 60,
            m_depositAmount: 100,
            m_initialCaptureBonus: 1000,
            m_upgradeBoost: vec![boost],
            ..Default::default()
        };
        let pays = vec![m.module::<AutoDepositUpdate>(pays), m.module::<TechBuildingBehavior>(TechBuildingBehaviorModuleData::default())];
        m.thing("oil", &[KindOfType::KINDOF_IMMOBILE, KindOfType::KINDOF_STRUCTURE], pays);
        let upgrade = UpgradeTemplate { m_name: "lines".into(), m_upgradeMask: UpgradeMaskType::bit(3), ..Default::default() };
        let lines = m.rules.TheUpgradeCenter.put(m.rules.TheNameKeyGenerator.nameToKey(b"lines"), upgrade, false);
        let mut g = m.begin(way);
        let oil = g.put("oil", 0, 0.0, 0.0);
        g.seconds(5.0);
        assert_eq!((g.money(0), g.money(1)), (0, 0));
        let player = g.w.the::<PlayerList>().getNthPlayer(1);
        let team = g.w[player].m_defaultTeam;
        g.w.now(oil, |w| Object_setTeam(w, oil, team));
        assert_eq!(g.money(1), 1000, "{way:?}");
        near(g.until(3.0, |w| w[player].m_money.m_money > 1000), 2.0, 2.0 * STEP, way);
        g.seconds(6.0);
        assert!(g.money(1) == 1400 && g.w[oil].m_modelCondition.test(ModelConditionFlagType::MODELCONDITION_CAPTURED), "{way:?}: {}", g.money(1));
        g.w.now(player, |w| Player::addUpgrade(w, player, lines, UpgradeStatusType::UPGRADE_STATUS_COMPLETE));
        g.seconds(2.0);
        assert_eq!(g.money(1), 1520);
        assert_eq!(g.w[player].m_scoreKeeper.m_totalMoneyEarned, 1500)
    }
}

/// He hides 2 seconds after he was made and whenever he stands still, is found by a detector as long as it is near, and not by one of his own.
#[test]
fn hiding_and_finding() {
    for way in WAYS {
        let mut m = Maker::new();
        let rules = StealthUpdateModuleData {
            m_stealthDelay: 60,
            m_stealthLevel: STEALTH_NOT_WHILE_MOVING as u32 | STEALTH_NOT_WHILE_TAKING_DAMAGE as u32,
            ..Default::default()
        };
        let hides = vec![m.module::<StealthUpdate>(rules)];
        m.thing("ninja", &[KindOfType::KINDOF_INFANTRY], hides);
        let finds = vec![m.module::<StealthDetectorUpdate>(StealthDetectorUpdateModuleData { m_updateRate: 15, m_detectionRange: 80.0, ..Default::default() })];
        m.thing("dog", &[KindOfType::KINDOF_INFANTRY], finds);
        let mut g = m.begin(way);
        let (STEALTHED, DETECTED) = (ObjectStatusTypes::OBJECT_STATUS_STEALTHED, ObjectStatusTypes::OBJECT_STATUS_DETECTED);
        let ninja = g.put("ninja", 1, 0.0, 0.0);
        near(g.until(3.0, |w| has(w, ninja, STEALTHED)), 2.0, 2.0 * STEP, way);
        g.put("dog", 1, 20.0, 0.0);
        g.seconds(1.0);
        assert!(!has(&g.w, ninja, DETECTED));

        let dog = g.put("dog", 2, 100.0, 0.0);
        g.seconds(1.0);
        assert!(!has(&g.w, ninja, DETECTED), "too far");
        g.go(dog, 40.0, 0.0);
        g.until(3.0, |w| has(w, ninja, DETECTED));
        // He is found again and again, without a gap.
        for _ in 0..60 {
            g.seconds(STEP);
            assert!(has(&g.w, ninja, DETECTED) && has(&g.w, ninja, STEALTHED), "{way:?}")
        }
        g.go(dog, 300.0, 0.0);
        g.seconds(8.0);
        assert!(!has(&g.w, ninja, DETECTED));

        g.go(ninja, 0.0, 60.0);
        g.seconds(1.0);
        assert!(!has(&g.w, ninja, STEALTHED));
        g.seconds(6.0);
        assert!(has(&g.w, ninja, STEALTHED));
        g.hurt(ninja, 1.0);
        g.seconds(0.1);
        assert!(!has(&g.w, ninja, STEALTHED));
        near(g.until(3.0, |w| has(w, ninja, STEALTHED)), 2.0, 0.1, way);

        // Whoever is disabled while he hides can be found all the same: a known fault, repaired.
        g.w.now(ninja, |w| Object_setDisabledUntil(w, ninja, DisabledType::DISABLED_PARALYZED, FOREVER));
        g.put("dog", 2, 0.0, 90.0);
        g.seconds(1.0);
        assert_eq!(has(&g.w, ninja, DETECTED), way.0 == FAST)
    }
}

/// Near a speaker everybody is enthusiastic and healed, and no more when he leaves or when it falls.
#[test]
fn speakers() {
    for way in WAYS {
        const BONUS: WeaponBonusConditionType = WeaponBonusConditionType::WEAPONBONUSCONDITION_ENTHUSIASTIC;
        let mut m = Maker::new();
        let speaks = PropagandaTowerBehaviorModuleData { m_scanRadius: 80.0, m_scanDelayInFrames: 30, m_autoHealPercentPerSecond: 0.02, ..Default::default() };
        let speaks = vec![m.module::<PropagandaTowerBehavior>(speaks)];
        m.thing("tower", &[KindOfType::KINDOF_IMMOBILE, KindOfType::KINDOF_STRUCTURE], speaks);
        m.thing("man", &[KindOfType::KINDOF_INFANTRY, KindOfType::KINDOF_SCORE], vec![]);
        let gun =
            WeaponTemplate { m_primaryDamage: 1.0, m_attackRange: 1.0, m_antiMask: WeaponAntiMaskType::WEAPON_ANTI_GROUND.0 as u32, ..Default::default() };
        let gun = m.rules.TheWeaponStore.put(m.rules.TheNameKeyGenerator.nameToKey(b"gun"), gun, false);
        let man = m.rules.TheThingFactory.find(m.rules.TheNameKeyGenerator.nameToKey(b"man"));
        let set = WeaponTemplateSet { m_template: [gun, WeaponTemplateRef::NONE, WeaponTemplateRef::NONE], ..Default::default() };
        m.rules.TheThingFactory[man].m_weaponTemplateSets = vec![set];
        let mut g = m.begin(way);
        let (tower, man, enemy) = (g.put("tower", 1, 0.0, 0.0), g.put("man", 1, 30.0, 0.0), g.put("man", 2, -30.0, 0.0));
        g.hurt(man, 50.0);
        g.until(1.5, |w| enjoys(w, man, BONUS));
        let before = health(&g.w, man);
        g.seconds(5.0);
        near(health(&g.w, man) - before, 10.0, 0.1, way);
        assert!(!enjoys(&g.w, enemy, BONUS));
        g.go(man, 200.0, 0.0);
        g.seconds(8.0);
        let left = health(&g.w, man);
        assert!(!enjoys(&g.w, man, BONUS), "{way:?}");
        g.seconds(1.0);
        assert_eq!(health(&g.w, man), left);
        g.go(man, 30.0, 0.0);
        g.until(8.0, |w| enjoys(w, man, BONUS));
        g.w.now(tower, |w| TheGameLogic_destroyObject(w, tower));
        g.seconds(0.1);
        assert!(!enjoys(&g.w, man, BONUS), "{way:?}")
    }
}

/// Five of a kind side by side are a horde, and who stands close to them is in it. Four are none. In Optimized the dead do not count.
#[test]
fn hordes() {
    for way in WAYS {
        const BONUS: WeaponBonusConditionType = WeaponBonusConditionType::WEAPONBONUSCONDITION_HORDE;
        let mut m = Maker::new();
        let horde = HordeUpdateModuleData { m_minCount: 5, m_minDist: 30.0, m_rubOffRadius: 40.0, m_exactMatch: true, ..Default::default() };
        let horde = vec![m.module::<ai::HordeUpdate>(horde)];
        m.thing("guard", &[KindOfType::KINDOF_INFANTRY], horde);
        let mut g = m.begin(way);
        let four: Vec<Obj> = (0..4).map(|i| g.put("guard", 1, 12.0 * i as Real, 0.0)).collect();
        g.seconds(2.0);
        assert!(four.iter().all(|it| !enjoys(&g.w, *it, BONUS)), "{way:?}");
        let fifth = g.put("guard", 1, 48.0, 0.0);
        g.seconds(2.0);
        assert!(four.iter().all(|it| enjoys(&g.w, *it, BONUS)), "{way:?}");
        g.go(fifth, 300.0, 0.0);
        g.seconds(4.0);
        assert!(four.iter().all(|it| !enjoys(&g.w, *it, BONUS)), "{way:?}")
    }
}

/// With one thread or eight, and each batch from its end, all of it comes to the same.
#[test]
fn threads_and_directions() {
    let sums = |threads, backwards| {
        let mut m = Maker::new();
        let horde = HordeUpdateModuleData { m_minCount: 5, m_minDist: 30.0, ..Default::default() };
        let around = AutoHealBehaviorModuleData { m_initiallyActive: true, m_healingAmount: 1, m_healingDelay: 10, m_radius: 60.0, ..Default::default() };
        let hides = StealthUpdateModuleData { m_stealthDelay: 20, m_stealthLevel: STEALTH_NOT_WHILE_TAKING_DAMAGE as u32, ..Default::default() };
        let finds = StealthDetectorUpdateModuleData { m_updateRate: 7, m_detectionRange: 60.0, ..Default::default() };
        let money = MoneyCrateCollideModuleData { m_moneyProvided: 10, ..Default::default() };
        let all = vec![
            m.module::<ai::HordeUpdate>(horde),
            m.module::<AutoHealBehavior>(around),
            m.module::<StealthUpdate>(hides),
            m.module::<StealthDetectorUpdate>(finds),
        ];
        m.thing("all", &[KindOfType::KINDOF_INFANTRY], all);
        let crate_ = vec![m.module::<MoneyCrateCollide>(money)];
        m.thing("crate", &CRATE, crate_);
        let mut g = m.begin((FAST, 60, threads));
        g.w.backwards = backwards;
        let all: Vec<Obj> = (0..300).map(|i| g.put("all", 1 + (i % 2) as u8, (i % 20) as Real * 14.0, (i / 20) as Real * 14.0)).collect();
        for i in 0..40 {
            g.put("crate", 0, (i % 8) as Real * 35.0, (i / 8) as Real * 40.0);
        }
        for (i, it) in all.iter().enumerate() {
            g.hurt(*it, (i % 50) as Real);
            g.go(*it, 280.0 - (i % 20) as Real * 14.0, (i / 20) as Real * 14.0)
        }
        g.seconds(4.0);
        assert!(g.money(1) > 0 && g.money(2) > 0);
        g.w.sums()
    };
    let first = sums(1, false);
    assert_eq!(first, sums(8, false));
    assert_eq!(first, sums(3, true))
}

/// A German and an English copy play in one room: what a text says is nowhere in the state.
#[test]
fn the_language_of_the_files_is_not_in_the_state() {
    let sums = |general: &str| {
        let mut m = Maker::new();
        m.rules.TheGameText = rules::GameText::new(Some(format!("SCIENCE:GeneralName\n\"{general}\"\nEND\n").as_bytes()), None, None);
        let mut g = m.begin((FAST, 60, 1));
        for player in 1..3 {
            let player = g.w.the::<PlayerList>().getNthPlayer(player);
            g.w.now_nobody(|w| Player::resetRank(w, player))
        }
        g.w.sums()
    };
    assert_eq!(sums("one"), sums("eins"))
}

/// Who gets into something to do something to it, by the order of a player to enter it: a pilot brings his rank, a hijacker takes the tank of an enemy and gets out of the wreck, a terrorist makes a bomb of a car, a saboteur steals
/// money and takes power away.
#[test]
fn getting_in_to_do_something() {
    for way in WAYS {
        use KindOfType as K;
        let mut m = Maker::new();
        let pilot = VeterancyCrateCollideModuleData { m_addsOwnerVeterancy: true, m_isPilot: true, ..Default::default() };
        let pilot = vec![m.module::<VeterancyCrateCollide>(pilot)];
        m.thing("pilot", &[K::KINDOF_INFANTRY], pilot);
        let hijacks = vec![
            m.module::<ConvertToHijackedVehicleCrateCollide>(ConvertToHijackedVehicleCrateCollideModuleData::default()),
            m.module::<HijackerUpdate>(HijackerUpdateModuleData::default()),
        ];
        m.thing("hijacker", &[K::KINDOF_INFANTRY], hijacks);
        let blows = vec![m.module::<ConvertToCarBombCrateCollide>(ConvertToCarBombCrateCollideModuleData::default())];
        m.thing("terrorist", &[K::KINDOF_INFANTRY], blows);
        let base = || CrateCollideModuleData { m_isBuildingPickup: true, ..Default::default() };
        let steals = SabotageSupplyCenterCrateCollideModuleData { base: base(), m_stealCashAmount: 1000 };
        let darkens = SabotagePowerPlantCrateCollideModuleData { base: base(), m_powerSabotageFrames: 150 };
        let (steals, darkens) = (m.module::<SabotageSupplyCenterCrateCollide>(steals), m.module::<SabotagePowerPlantCrateCollide>(darkens));
        m.thing("saboteur", &[K::KINDOF_INFANTRY], vec![steals, darkens]);
        let ejects = vec![m.module::<damage::EjectPilotDie>(EjectPilotDieModuleData::default())];
        m.thing("tank", &[K::KINDOF_VEHICLE], ejects);
        m.thing("car", &[K::KINDOF_VEHICLE], vec![]);
        m.thing("bank", &[K::KINDOF_IMMOBILE, K::KINDOF_STRUCTURE, K::KINDOF_FS_SUPPLY_CENTER], vec![]);
        m.thing("plant", &[K::KINDOF_IMMOBILE, K::KINDOF_STRUCTURE, K::KINDOF_FS_POWER], vec![]);
        let car = m.rules.TheThingFactory.find(m.rules.TheNameKeyGenerator.nameToKey(b"car"));
        let bomb = WeaponTemplateSet { m_types: bitflags::WeaponSetFlags::bit(WeaponSetType::WEAPONSET_CARBOMB.0), ..Default::default() };
        m.rules.TheThingFactory[car].m_weaponTemplateSets = vec![WeaponTemplateSet::default(), bomb];
        let mut g = m.begin(way);
        let player = |g: &Game, player| g.w.the::<PlayerList>().getNthPlayer(player);
        let enter = |g: &mut Game, who: Obj, whom: Obj| g.w.now(who, |w| AIGroup_groupEnter(w, &[who], whom, CommandSourceType::CMD_FROM_PLAYER));
        let whose = |g: &Game, it: Obj| g.w[it].m_team.map(|team| g.w[team].m_player);

        let (pilot, tank) = (g.put("pilot", 1, 0.0, 0.0), g.put("tank", 1, 60.0, 0.0));
        g.w.now(pilot, |w| ExperienceTracker_setExperienceAndLevel(w, pilot, 20));
        g.seconds(0.5);
        enter(&mut g, pilot, tank);
        g.until(8.0, |w| !w.isThere(pilot));
        assert_eq!(g.w[tank].m_experienceTracker.m_currentLevel, VeterancyLevel::LEVEL_ELITE, "{way:?}");

        let (jacker, tank) = (g.put("hijacker", 1, 0.0, 200.0), g.put("tank", 2, 60.0, 200.0));
        g.seconds(0.5);
        enter(&mut g, jacker, tank);
        g.until(8.0, |w| has(w, tank, ObjectStatusTypes::OBJECT_STATUS_HIJACKED));
        g.seconds(0.1);
        assert!(whose(&g, tank) == Some(1) && g.w.isThere(jacker) && has(&g.w, jacker, ObjectStatusTypes::OBJECT_STATUS_MASKED), "{way:?}");
        g.go(tank, 200.0, 200.0);
        g.seconds(6.0);
        let (his, its) = (*g.w[jacker].getPosition(), *g.w[tank].getPosition());
        assert!((his - its).length() < 3.0 && (its - at(200.0, 200.0)).length() < 20.0, "{way:?}: {his:?} {its:?}");
        g.w.now(tank, |w| TheGameLogic_destroyObject(w, tank));
        g.seconds(0.5);
        assert!(g.w.isThere(jacker) && !has(&g.w, jacker, ObjectStatusTypes::OBJECT_STATUS_MASKED), "{way:?}");

        let (terrorist, car) = (g.put("terrorist", 1, 0.0, 400.0), g.put("car", 2, 60.0, 400.0));
        g.seconds(0.5);
        enter(&mut g, terrorist, car);
        g.until(8.0, |w| !w.isThere(terrorist));
        assert!(whose(&g, car) == Some(1) && has(&g.w, car, ObjectStatusTypes::OBJECT_STATUS_IS_CARBOMB), "{way:?}");

        let bank = g.put("bank", 2, 60.0, 600.0);
        let (two, before) = (player(&g, 2), g.money(1));
        g.w[two].m_money.m_money = 700;
        let saboteur = g.put("saboteur", 1, 0.0, 600.0);
        g.seconds(0.5);
        enter(&mut g, saboteur, bank);
        g.until(8.0, |w| !w.isThere(saboteur));
        assert_eq!((g.money(1) - before, g.money(2)), (700, 0), "{way:?}");

        let plant = g.put("plant", 2, 60.0, 800.0);
        g.w.now(plant, |w| Energy::adjustPower(w, two, 10, true));
        let saboteur = g.put("saboteur", 1, 0.0, 800.0);
        g.seconds(0.5);
        let powered = |w: &World| w[two].m_energy.hasSufficientPower(w.frame);
        assert!(powered(&g.w));
        enter(&mut g, saboteur, plant);
        g.until(8.0, |w| !powered(w));
        near(g.until(6.0, powered), 5.0, 0.1, way)
    }
}

/// A thing with variations comes as one of them, and each of them comes.
#[test]
fn variations() {
    for way in WAYS {
        let mut m = Maker::new();
        for name in ["cart", "red cart", "blue cart"] {
            m.thing(name, &[KindOfType::KINDOF_VEHICLE], vec![])
        }
        let named = |m: &Maker, name: &[u8]| m.rules.knownTemplate(name);
        let (cart, red, blue) = (named(&m, b"cart"), named(&m, b"red cart"), named(&m, b"blue cart"));
        m.rules.TheThingFactory[cart].m_buildVariations = vec!["red cart".into(), "blue cart".into()];
        let mut g = m.begin(way);
        let they: Vec<_> = (0..20)
            .map(|i| {
                let it = g.put("cart", 1, 40.0 * i as Real, 0.0);
                g.w[it].m_template
            })
            .collect();
        assert!(they.contains(&red) && they.contains(&blue) && !they.contains(&cart), "{way:?}")
    }
}

/// What dies fires another weapon when an upgrade is there: the one that the upgrade turns on, and not the one that it stands against.
#[test]
fn another_end_by_an_upgrade() {
    for way in WAYS {
        let mut m = Maker::new();
        let mut gun = |name: &str, damage| {
            let gun = WeaponTemplate {
                m_primaryDamage: damage,
                m_primaryDamageRadius: 50.0,
                m_attackRange: 50.0,
                m_antiMask: WeaponAntiMaskType::WEAPON_ANTI_GROUND.0 as u32,
                ..Default::default()
            };
            m.rules.TheWeaponStore.put(m.rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), gun, false)
        };
        let (weak, strong) = (gun("weak", 10.0), gun("strong", 30.0));
        let upgrade =
            UpgradeTemplate { m_name: "strong".into(), m_type: UpgradeType::UPGRADE_TYPE_OBJECT, m_upgradeMask: UpgradeMaskType::bit(5), ..Default::default() };
        let upgrade = m.rules.TheUpgradeCenter.put(m.rules.TheNameKeyGenerator.nameToKey(b"strong"), upgrade, false);
        let by = |names: &[&str]| names.iter().map(|name| AsciiString::from(*name)).collect::<Vec<_>>();
        let first = UpgradeMuxData { m_conflictingUpgradeNames: by(&["strong"]), ..Default::default() };
        let then = UpgradeMuxData { m_activationUpgradeNames: by(&["strong"]), ..Default::default() };
        let first = FireWeaponWhenDeadBehaviorModuleData { m_upgradeMuxData: first, m_initiallyActive: true, m_deathWeapon: weak, ..Default::default() };
        let then = FireWeaponWhenDeadBehaviorModuleData { m_upgradeMuxData: then, m_deathWeapon: strong, ..Default::default() };
        let ends = vec![m.module::<damage::FireWeaponWhenDeadBehavior>(first), m.module::<damage::FireWeaponWhenDeadBehavior>(then)];
        m.thing("barrel", &[KindOfType::KINDOF_VEHICLE], ends);
        m.thing("neighbour", &[KindOfType::KINDOF_VEHICLE], vec![]);
        let mut g = m.begin(way);
        // The last one is made when its player has the upgrade already.
        for (x, hasIt, harm) in [(0.0, false, 10.0), (400.0, true, 30.0), (800.0, false, 30.0)] {
            if x == 800.0 {
                let player = g.w.the::<PlayerList>().getNthPlayer(2);
                g.w.now(player, |w| Player::addUpgrade(w, player, upgrade, UpgradeStatusType::UPGRADE_STATUS_COMPLETE))
            }
            let (barrel, neighbour) = (g.put("barrel", 2, x, 0.0), g.put("neighbour", 1, x + 25.0, 0.0));
            if hasIt {
                g.w.now(barrel, |w| Object::giveUpgrade(w, barrel, upgrade))
            }
            g.seconds(0.2);
            let before = health(&g.w, neighbour);
            g.hurt(barrel, 100_000.0);
            g.seconds(0.5);
            assert_eq!(before - health(&g.w, neighbour), harm, "{way:?}")
        }
    }
}

/// A script gives a building away, and nobody has his turn then: its radar goes from one player to the other all the same.
#[test]
fn a_radar_goes_with_its_building() {
    for way in WAYS {
        let mut m = Maker::new();
        let upgrade =
            UpgradeTemplate { m_name: "radar".into(), m_type: UpgradeType::UPGRADE_TYPE_OBJECT, m_upgradeMask: UpgradeMaskType::bit(5), ..Default::default() };
        let upgrade = m.rules.TheUpgradeCenter.put(m.rules.TheNameKeyGenerator.nameToKey(b"radar"), upgrade, false);
        let by = UpgradeMuxData { m_activationUpgradeNames: vec!["radar".into()], ..Default::default() };
        let radar =
            vec![m.module::<RadarUpgrade>(RadarUpgradeModuleData {
                base: UpgradeModuleData { m_upgradeMuxData: by, ..Default::default() },
                ..Default::default()
            })];
        m.thing("station", &[KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_IMMOBILE], radar);
        let mut g = m.begin(way);
        let it = g.put("station", 1, 0.0, 0.0);
        g.w.now(it, |w| Object::giveUpgrade(w, it, upgrade));
        let radars = |w: &World| [1, 2].map(|player| w[w.the::<PlayerList>().getNthPlayer(player)].m_radarCount);
        assert_eq!(radars(&g.w), [1, 0], "{way:?}");
        let other = g.w[g.w.the::<PlayerList>().getNthPlayer(2)].m_defaultTeam;
        g.w.now_nobody(|w| Object_setTeam(w, it, other));
        assert_eq!(radars(&g.w), [0, 1], "{way:?}")
    }
}

/// Who has two rules for hiding, one of which forbids it while he uses an ability, is seen then. In the original the two take turns at having the last word, and he is hidden for a frame now and then; in the fast order the one that
/// allows it always had it, and he took a building without being seen.
#[test]
fn of_two_rules_for_hiding_the_one_that_forbids_it_counts() {
    for way in WAYS {
        let mut m = Maker::new();
        let hides = |m_stealthLevel: i32| StealthUpdateModuleData {
            m_stealthLevel: m_stealthLevel as u32,
            m_innateStealth: true,
            m_stealthDelay: 15,
            ..Default::default()
        };
        let both = [STEALTH_NOT_WHILE_USING_ABILITY, STEALTH_NOT_WHILE_FIRING_PRIMARY].map(|level| m.module::<StealthUpdate>(hides(level)));
        m.thing("rebel", &[KindOfType::KINDOF_INFANTRY], both.to_vec());
        let mut g = m.begin(way);
        let it = g.put("rebel", 1, 0.0, 0.0);
        g.seconds(2.0);
        let isHidden = |g: &Game| g.w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED);
        assert!(isHidden(&g), "{way:?}");
        g.w.now(it, |w| {
            let me = w.me();
            w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_IS_USING_ABILITY, true)
        });
        g.seconds(0.1);
        let steps = (0..2 * g.rate).filter(|_| {
            logic::update(&mut g.w);
            isHidden(&g)
        });
        let share = steps.count() as Real / (2 * g.rate) as Real;
        assert!(if way.0 == FAST { share == 0.0 } else { share < 0.9 }, "{way:?}: hidden for {share} of the time");
        g.w.now(it, |w| {
            let me = w.me();
            w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_IS_USING_ABILITY, false)
        });
        g.seconds(1.0);
        assert!(isHidden(&g), "{way:?}: hides again")
    }
}

/// A station with a radar that an upgrade brings, and that gives 10 of power: how many radars and how much power its player has once it is well again, and when it is gone
fn station(repairs: i32, harm: impl Fn(&mut Now, Obj, UpgradeTemplateRef)) -> [(i32, i32); 2] {
    let mut m = Maker::new();
    m.rules.repairs = repairs;
    let upgrade =
        UpgradeTemplate { m_name: "radar".into(), m_type: UpgradeType::UPGRADE_TYPE_OBJECT, m_upgradeMask: UpgradeMaskType::bit(5), ..Default::default() };
    let upgrade = m.rules.TheUpgradeCenter.put(m.rules.TheNameKeyGenerator.nameToKey(b"radar"), upgrade, false);
    let by = UpgradeMuxData { m_activationUpgradeNames: vec!["radar".into()], ..Default::default() };
    let radar =
        m.module::<RadarUpgrade>(RadarUpgradeModuleData { base: UpgradeModuleData { m_upgradeMuxData: by, ..Default::default() }, ..Default::default() });
    m.thing("station", &[KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_IMMOBILE], vec![radar]);
    let key = m.rules.TheNameKeyGenerator.nameToKey(b"station");
    let template = m.rules.TheThingFactory.find(key);
    m.rules.TheThingFactory[template].m_energyProduction = 10;
    let mut g = m.begin(WAYS[1]);
    let it = g.put("station", 1, 0.0, 0.0);
    let has = |g: &Game| {
        let player = &g.w[g.w.the::<PlayerList>().getNthPlayer(1)];
        (player.m_radarCount, player.m_energy.m_energyProduction)
    };
    let before = has(&g).1;
    g.w.now(it, |w| harm(w, it, upgrade));
    g.seconds(1.0);
    let well = has(&g);
    g.w.now_nobody(|w| TheGameLogic_destroyObject(w, it));
    g.seconds(0.1);
    let gone = has(&g);
    [well, gone].map(|(radars, power)| (radars, power - before))
}
/// Repair 7: two kinds of disabling that end in the same step have ended once.
#[test]
fn what_is_disabled_in_two_ways_comes_back_once() {
    let harm = |w: &mut Now, it: Obj, upgrade| {
        Object::giveUpgrade(w, it, upgrade);
        let end = w.getFrame() + 10;
        for kind in [DisabledType::DISABLED_EMP, DisabledType::DISABLED_HACKED] {
            Object_setDisabledUntil(w, it, kind, end)
        }
    };
    assert_eq!([6, 7].map(|repairs| station(repairs, harm)), [[(2, 10), (1, 0)], [(1, 0), (0, -10)]])
}
/// Repair 7: the radar of a building that is disabled comes when the building is well again, and not before that too.
#[test]
fn a_radar_that_comes_while_its_building_is_disabled_counts_once() {
    let harm = |w: &mut Now, it: Obj, upgrade| {
        let end = w.getFrame() + 10;
        Object_setDisabledUntil(w, it, DisabledType::DISABLED_EMP, end);
        Object::giveUpgrade(w, it, upgrade)
    };
    assert_eq!([6, 7].map(|repairs| station(repairs, harm).map(|(radars, _)| radars)), [[2, 1], [1, 0]])
}

/// Whoever loads his page again in a match gets the state of another machine, and his page has never heard which parts the upgrades have given to whom: without them each vehicle looked as it came out of the factory.
#[test]
fn who_comes_in_the_middle_sees_the_parts_that_upgrades_have_brought() {
    for way in WAYS {
        let mut m = Maker::new();
        let upgrade = UpgradeTemplate {
            m_name: "rockets".into(),
            m_type: UpgradeType::UPGRADE_TYPE_OBJECT,
            m_upgradeMask: UpgradeMaskType::bit(5),
            ..Default::default()
        };
        let upgrade = m.rules.TheUpgradeCenter.put(m.rules.TheNameKeyGenerator.nameToKey(b"rockets"), upgrade, false);
        let by = UpgradeMuxData { m_activationUpgradeNames: vec!["rockets".into()], ..Default::default() };
        let parts = m.module::<SubObjectsUpgrade>(SubObjectsUpgradeModuleData {
            base: UpgradeModuleData { m_upgradeMuxData: by, ..Default::default() },
            m_showSubObjectNames: vec!["launcher".into()],
            ..Default::default()
        });
        m.thing("car", &[KindOfType::KINDOF_VEHICLE], vec![parts]);
        let mut g = m.begin(way);
        let (with, _without) = (g.put("car", 1, 0.0, 0.0), g.put("car", 1, 100.0, 0.0));
        g.w.now(with, |w| Object::giveUpgrade(w, with, upgrade));
        g.seconds(0.2);
        let heard = |w: &mut World| std::mem::take(&mut w.the_mut::<Shown>().0);
        let id = ObjectID(g.w.number(with) as i32);
        let launcher = [(Audience::Thing, Seen::SubObjects { who: id, show: vec!["launcher".into()], hide: vec![] })];
        let all: Vec<_> = heard(&mut g.w).into_iter().filter(|(_, seen)| matches!(seen, Seen::SubObjects { .. })).collect();
        assert_eq!(all, launcher, "{way:?}");
        logic::showAgain(&mut g.w);
        assert_eq!(heard(&mut g.w), launcher, "{way:?}")
    }
}

/// A pack may say money: 0 (packs/hill), and then nobody has the sum that a game gives to those of whom nothing is said.
#[test]
fn a_game_can_begin_with_no_money() {
    let mut maker = Maker::new();
    maker.rules.TheGlobalData.m_defaultStartingCash = 10000;
    let Game { mut w, .. } = maker.begin((FAST, 30, 1));
    players::newGame(&mut w, &[None, Some(0), None, Some(700)].map(|money| Side { money, ..Side::default() }));
    let has: Vec<u32> = w.the::<PlayerList>().m_players.iter().map(|player| w[*player].m_money.m_money).collect();
    assert_eq!(has, [0, 0, 10000, 700])
}
