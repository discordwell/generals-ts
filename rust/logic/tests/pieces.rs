//! What the first modules do, played with things that are made up here, in both orders where both can be seen.

use ai::AIUpdateInterfaceMembers;
use bitflags::KindOfMaskType;
use contain::{MAX_GARRISON_POINTS, OpenContainMembers};
use damage::ObjectDamage;
use enums::*;
use math::basetype::Coord3D;
use object::*;
use std::sync::Arc;
use teams::*;
use threads::Threads;
use world::{Class, Order, Sees, World};

const FAST: Order = Order::Fast(1);

struct Scene {
    w: World,
    soldier: ThingTemplateRef,
    house: ThingTemplateRef,
    teams: Vec<Idx<Team>>,
}
fn scene(order: Order, change: impl FnOnce(&mut Rules)) -> Scene {
    sceneWith(order, 7, change, |_| {})
}
/// `finish`: what else changes when all things and weapons are there
fn sceneWith(order: Order, seed: u32, change: impl FnOnce(&mut Rules), finish: impl FnOnce(&mut Rules)) -> Scene {
    let mut rules = Rules {
        TheGlobalData: GlobalData {
            m_gravity: -1.0,
            m_groundStiffness: 0.5,
            m_unitDamagedThresh: 0.7,
            m_unitReallyDamagedThresh: 0.35,
            m_movementPenaltyDamageState: BodyDamageType::BODY_REALLYDAMAGED,
            m_historicDamageLimit: 60,
            m_healthBonus: [1.0, 1.25, 1.5, 2.0],
            ..Default::default()
        },
        ..Default::default()
    };
    change(&mut rules);
    let mut thing = |name: &str, kinds: &[KindOfType], worth: i32, modules: Vec<ModuleInfo>| {
        let template = ThingTemplate {
            m_kindof: KindOfMaskType::of(kinds.iter().copied()),
            m_isTrainable: true,
            m_experienceValues: [worth; 4],
            m_experienceRequired: [0, 10, 30, 90],
            m_occlusionDelay: 5,
            m_behaviorModuleInfo: modules,
            ..Default::default()
        };
        let key = rules.TheNameKeyGenerator.nameToKey(name.as_bytes());
        rules.TheThingFactory.put(key, template, false)
    };
    let soldier = thing("soldier", &[KindOfType::KINDOF_INFANTRY], 10, vec![]);
    let house = thing("house", &[KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_IMMOBILE], 20, vec![]);
    let legs = LocomotorTemplate {
        m_surfaces: LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32,
        m_maxSpeed: 1.0,
        m_maxTurnRate: 0.3,
        m_acceleration: 1.0,
        m_braking: 1.0,
        m_appearance: LocomotorAppearance::LOCO_LEGS_TWO,
        ..Default::default()
    };
    let legs = rules.TheLocomotorStore.put(rules.TheNameKeyGenerator.nameToKey(b"legs"), legs, false);
    let datas = &mut rules.moduleDatas;
    let body = |health| ActiveBodyModuleData { m_maxHealth: health, m_initialHealth: health, ..Default::default() };
    let inside = GarrisonContainModuleData { base: OpenContainModuleData { m_containMax: 2, ..Default::default() }, ..Default::default() };
    let physics = PhysicsBehaviorModuleData { m_minFallSpeedForDamage: 0.0, ..Default::default() };
    rules.TheThingFactory[soldier].m_behaviorModuleInfo = vec![
        ModuleInfo { class: PhysicsBehavior::NUMBER, data: datas.add(physics), ..Default::default() },
        ModuleInfo { class: ActiveBody::NUMBER, data: datas.add(body(100.0)), ..Default::default() },
        // He stays where he dies.
        ModuleInfo { class: damage::KeepObjectDie::NUMBER, data: datas.add(DieModuleData::default()), ..Default::default() },
        ModuleInfo {
            class: AIUpdateInterface::NUMBER,
            data: datas.add(AIUpdateModuleData { m_locomotorTemplates: vec![(LocomotorSetType::LOCOMOTORSET_NORMAL, vec![legs])], ..Default::default() }),
            ..Default::default()
        },
    ];
    rules.TheThingFactory[house].m_behaviorModuleInfo = vec![
        ModuleInfo { class: ActiveBody::NUMBER, data: datas.add(body(1000.0)), ..Default::default() },
        ModuleInfo { class: contain::GarrisonContain::NUMBER, data: datas.add(inside), ..Default::default() },
    ];
    let gun = WeaponTemplate {
        m_primaryDamage: 60.0,
        m_attackRange: 100.0,
        m_minDelayBetweenShots: 3,
        m_maxDelayBetweenShots: 3,
        m_continueAttackRange: 50.0,
        ..Default::default()
    };
    let gun = rules.TheWeaponStore.put(rules.TheNameKeyGenerator.nameToKey(b"gun"), gun, false);
    let guns = [gun, WeaponTemplateRef::NONE, WeaponTemplateRef::NONE];
    rules.TheThingFactory[soldier].m_weaponTemplateSets = vec![WeaponTemplateSet { m_template: guns, ..Default::default() }];
    finish(&mut rules);
    let w = logic::begin(order, seed, Arc::new(rules), 3, Arc::new(Threads::new(if order == FAST { 3 } else { 1 })));
    let teams = w.the::<PlayerList>().m_players.iter().filter_map(|player| w[*player].m_defaultTeam).collect();
    Scene { w, soldier, house, teams }
}
impl Scene {
    fn thing(&mut self, template: ThingTemplateRef, side: usize, x: Real, y: Real, z: Real) -> Obj {
        let team = self.teams[side];
        self.w.now(Obj::default(), |w| {
            let it = TheThingFactory_newObject(w, template, Some(team));
            setTransformMatrix(&mut w.be(it), &logic::at(x, y, z));
            it
        })
    }
    fn soldier(&mut self, side: usize, x: Real, y: Real) -> Obj {
        self.thing(self.soldier, side, x, y, 0.0)
    }
    fn house(&mut self) -> (Obj, Idx<contain::GarrisonContain>) {
        let house = self.thing(self.house, 2, 0.0, 0.0, 0.0);
        let garrison: Idx<contain::GarrisonContain> = self.w[house].m_contain.and_then(|it| it.down()).unwrap();
        for i in 0..MAX_GARRISON_POINTS {
            let a = i as Real;
            self.w[garrison].m_garrisonPoint[0][i] = Coord3D { x: 20.0 * math::trig::Cos(a), y: 20.0 * math::trig::Sin(a), z: 5.0 }
        }
        (house, garrison)
    }
    /// He turns to him and begins.
    fn attack(&mut self, who: Obj, victim: Obj) {
        self.w.now(who, |w| {
            let (from, to) = (*w[who].getPosition(), *w[victim].getPosition());
            let mut mtx = logic::at(from.x, from.y, from.z);
            mtx.Rotate_Z(math::wwmath::WWMath::Atan2(to.y - from.y, to.x - from.x));
            setTransformMatrix(w, &mtx);
            let ai = w.mine(w[who].m_ai.unwrap());
            AIUpdateInterface::aiAttackObject(w, ai, victim, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_PLAYER)
        })
    }
    fn health(&self, it: Obj) -> Real {
        self.w[self.w.down::<_, ActiveBody>(self.w[it].m_body.unwrap()).unwrap()].m_currentHealth
    }
    fn isDead(&self, it: Obj) -> bool {
        self.w[it].isEffectivelyDead()
    }
}

/// Two who aim at each other: in the fast order both shots count. In the exact one whoever has the first turn kills first; whether a dead one still has his shot in that frame is the business of the modules of dying.
#[test]
fn both_shots_of_a_frame_count_in_the_fast_order() {
    for order in [Order::Exact, FAST] {
        let mut s = scene(order, |_| {});
        let (a, b) = (s.soldier(1, 0.0, 0.0), s.soldier(2, 50.0, 0.0));
        s.attack(a, b);
        s.attack(b, a);
        (0..14).for_each(|_| logic::update(&mut s.w));
        let dead = s.isDead(a) as u32 + s.isDead(b) as u32;
        assert!(if order == FAST { dead == 2 } else { dead > 0 }, "{order:?}: {dead}");
        // who has killed has learnt from it, dead or not
        for (one, other) in [(a, b), (b, a)] {
            assert_eq!(s.w[one].m_experienceTracker.m_currentExperience, if s.isDead(other) { 10 } else { 0 })
        }
    }
}

/// Fire, then ask whether he is dead, then look for the next one: the rest waits for the shot, so it is the same in both orders.
#[test]
fn the_next_victim_is_chosen_when_the_shot_has_hit() {
    for order in [Order::Exact, FAST] {
        let mut s = scene(order, |_| {});
        let (a, b, c) = (s.soldier(0, 0.0, 0.0), s.soldier(1, 50.0, 0.0), s.soldier(1, 60.0, 5.0));
        s.attack(a, b);
        (0..40).for_each(|_| logic::update(&mut s.w));
        assert!(s.isDead(b) && s.isDead(c), "{order:?}: {} {}", s.health(b), s.health(c));
        assert_eq!(s.w[a].m_experienceTracker.m_currentLevel, VeterancyLevel::LEVEL_VETERAN);
        assert!((s.health(a) - 125.0).abs() < 0.001)
    }
}

/// Three want into a house with two places. In the exact order the first two get in; in the fast one the lot decides, and nobody has an advantage by his number.
#[test]
fn the_last_place_goes_by_lot() {
    let mut inside = [0; 3];
    for frame in 0..300 {
        let mut s = scene(FAST, |_| {});
        s.w.frame = 1 + frame;
        let (house, garrison) = s.house();
        let men = [s.soldier(0, 5.0, 0.0), s.soldier(0, 6.0, 0.0), s.soldier(0, 7.0, 0.0)];
        s.w.batch(0, 3, Sees::All, |w, i| {
            w.begin(men[i], 1);
            OpenContain::enter(w, garrison.up())
        });
        assert_eq!(s.w[garrison].getContainCount(), 2);
        (0..3).for_each(|i| inside[i] += (s.w[men[i]].m_containedBy == Some(house)) as u32)
    }
    assert!(inside.iter().all(|n| (170..230).contains(n)), "{inside:?}")
}

/// One dies inside, one is taken out: the house belongs to those who are in it, and then to its first owner again.
#[test]
fn one_dies_inside_and_one_is_taken_out() {
    for order in [Order::Exact, FAST] {
        let mut s = scene(order, |_| {});
        let (house, garrison) = s.house();
        let (a, b, enemy) = (s.soldier(0, 5.0, 0.0), s.soldier(0, 6.0, 0.0), s.soldier(1, 80.0, 0.0));
        for it in [a, b] {
            s.w.now(it, |w| OpenContain::enter(w, garrison.up()))
        }
        assert_eq!(s.w[house].m_team, Some(s.teams[0]));
        assert!(s.w[a].isDisabledByType(DisabledType::DISABLED_HELD) && s.w[house].testStatus(ObjectStatusTypes::OBJECT_STATUS_CAN_ATTACK));

        // Both shoot out of the windows, each from his own place.
        [a, b].iter().for_each(|it| s.attack(*it, enemy));
        logic::update(&mut s.w);
        let places = [a, b].map(|it| s.w[garrison].getObjectGarrisonPointIndex(it));
        assert!(places[0].is_some() && places[1].is_some() && places[0] != places[1], "{order:?}: {places:?}");
        (0..6).for_each(|_| logic::update(&mut s.w));
        assert!(s.isDead(enemy));

        // One dies inside, and in the next frame he is no longer in the list.
        let mut blow = DamageInfo {
            in_: DamageInfoInput {
                m_damageType: DamageType::DAMAGE_KILL_GARRISONED,
                m_amount: 1.0,
                m_sourceID: ObjectID(s.w.number(enemy) as i32),
                ..Default::default()
            },
            ..Default::default()
        };
        s.w.now(house, |w| Object::attemptDamage(w, house, &mut blow));
        assert!(s.isDead(a) && !s.isDead(b));
        logic::update(&mut s.w);
        assert_eq!((s.w[garrison].getContainCount(), s.w[a].m_containedBy, s.w[house].m_team), (1, None, Some(s.teams[0])));

        // The house falls: the last one stands outside, and it is nobody's again.
        s.w.now(house, |w| Object::kill(w, house));
        assert_eq!((s.w[garrison].getContainCount(), s.w[house].m_team), (0, Some(s.teams[2])));
        assert!(!s.w[b].isDisabledByType(DisabledType::DISABLED_HELD) && s.w[garrison].m_garrisonPointsInUse == 0)
    }
}

/// Whoever falls gets hurt when he lands. The saved module is the original's 97 bytes.
#[test]
fn who_falls_is_hurt() {
    for order in [Order::Exact, FAST] {
        let mut s = scene(order, |_| {});
        let it = s.thing(s.soldier, 0, 0.0, 0.0, 60.0);
        (0..14).for_each(|_| logic::update(&mut s.w));
        assert!(s.w[it].getPosition().z == 0.0 && s.health(it) < 100.0, "{order:?}: {}", s.health(it));
        let physics = s.w[it].m_physics.unwrap();
        let mut save = xfer::XferSave::default();
        s.w.now(it, |w| (moduleClass(w, physics.up()).xfer)(w, physics.up(), &mut save)).unwrap();
        assert_eq!(save.data.len(), 97)
    }
}

/// Damage in a radius goes to enemies and not to friends, and whoever is hit is thrown.
#[test]
fn damage_in_a_radius() {
    for order in [Order::Exact, FAST] {
        let mut bomb = WeaponTemplateRef::NONE;
        let mut s = scene(order, |rules| {
            let template = WeaponTemplate {
                m_primaryDamage: 40.0,
                m_primaryDamageRadius: 10.0,
                m_secondaryDamage: 15.0,
                m_secondaryDamageRadius: 30.0,
                m_shockWaveAmount: 5.0,
                m_shockWaveRadius: 100.0,
                m_affectsMask: WeaponAffectsMaskType::WEAPON_AFFECTS_ENEMIES.0 as u32,
                ..Default::default()
            };
            bomb = rules.TheWeaponStore.put(rules.TheNameKeyGenerator.nameToKey(b"bomb"), template, false)
        });
        let (a, friend, near, far) = (s.soldier(0, 0.0, 0.0), s.soldier(0, 50.0, 5.0), s.soldier(1, 50.0, 0.0), s.soldier(1, 70.0, 0.0));
        logic::settle(&mut s.w);
        s.w.now(a, |w| {
            let id = w.getID(a);
            weapons::dealDamageInternal(w, bomb, id, ObjectID::INVALID_ID, &Coord3D { x: 50.0, y: 0.0, z: 0.0 }, &WeaponBonus::default(), false)
        });
        assert_eq!([friend, near, far].map(|it| s.health(it)), [100.0, 60.0, 85.0]);
        assert!(s.w[s.w[far].m_physics.unwrap()].m_accel.z > 0.0)
    }
}

/// The whole state goes into another world as bytes, and both go on the same: in both orders, on one thread and on three.
#[test]
fn another_world_goes_on_from_the_state() {
    for order in [Order::Exact, FAST] {
        let make = || {
            let mut s = scene(order, |_| {});
            let men: Vec<Obj> = (0..40).map(|i| s.soldier(i % 2, (i / 2) as Real * 4.0, (i % 2) as Real * 40.0)).collect();
            (0..40).for_each(|i| s.attack(men[i], men[(i * 7 + 1) % 40 / 2 * 2 + (i + 1) % 2]));
            s
        };
        let (mut one, mut other) = (make(), make());
        (0..9).for_each(|_| logic::update(&mut one.w));
        let mut bytes = Vec::new();
        one.w.put_state(&mut bytes);
        other.w.take_state(&mut &bytes[..]).unwrap();
        for _ in 0..30 {
            logic::update(&mut one.w);
            logic::update(&mut other.w);
            assert_eq!(one.w.sums(), other.w.sums())
        }
        assert!(one.w.all::<Object>().filter(|it| one.w[*it].isEffectivelyDead()).count() > 5)
    }
}

/// A frame with holes: only the modules that are named have turns, and a deed that is a hole is written down and not done.
#[test]
fn a_frame_with_holes_leaves_out_what_it_is_told_to() {
    let mut s = scene(Order::Exact, |_| {});
    let (a, b) = (s.soldier(0, 0.0, 0.0), s.soldier(1, 50.0, 0.0));
    let holes = |turns: &str, holes: &str, w: &World| Holes::new(w.the::<ModuleClasses>(), turns, "", holes).unwrap();
    s.attack(a, b);
    let ai = holes("PhysicsBehavior", "", &s.w);
    s.w.put(ai);
    (0..30).for_each(|_| logic::update(&mut s.w));
    assert_eq!(s.health(b), 100.0, "nobody thinks");
    let ai = holes("AIUpdateInterface", "Object.attemptDamage", &s.w);
    s.w.put(ai);
    swallowed();
    (0..30).for_each(|_| logic::update(&mut s.w));
    assert_eq!(s.health(b), 100.0, "the shots are only written down");
    let (first, victim) = (swallowed(), s.w.number(b));
    let words: Vec<&str> = first.lines().next().unwrap().split(' ').skip(1).collect();
    assert_eq!(words[..3], [&*format!("AIUpdateInterface#{}", s.w.number(a)), "Object.attemptDamage", &*format!("#{victim}")]);
    assert!(Holes::new(s.w.the::<ModuleClasses>(), "Nobody", "", "").is_err())
}

/// How a hit is seen goes by how much it hurt, and the same kind of damage is not seen again before its time.
#[test]
fn a_hit_is_seen_once_in_a_while() {
    let (mut fx, mut keys) = (DamageFXRef::NONE, [NameKeyType::NAMEKEY_INVALID; 2]);
    let mut s = scene(Order::Exact, |rules| {
        keys = [&b"major"[..], b"minor"].map(|name| rules.TheNameKeyGenerator.nameToKey(name));
        let [m_majorDamageFXList, m_minorDamageFXList] = keys.map(|key| rules.TheFXListStore.put(key, FXList::default(), false));
        let mut template = DamageFX::default();
        template.m_dfx.as_flattened_mut().fill(DamageFX_DFX { m_amountForMajorFX: 20.0, m_majorDamageFXList, m_minorDamageFXList, m_damageFXThrottleTime: 5 });
        fx = rules.TheDamageFXStore.put(rules.TheNameKeyGenerator.nameToKey(b"steel"), template, false)
    });
    let [major, minor] = keys;
    let it = s.soldier(0, 0.0, 0.0);
    let body = s.w.down::<_, ActiveBody>(s.w[it].m_body.unwrap()).unwrap();
    s.w[body].m_curDamageFX = fx;
    let mut hit = |m_damageType, m_amount| {
        let mut blow = DamageInfo { in_: DamageInfoInput { m_damageType, m_amount, ..Default::default() }, ..Default::default() };
        s.w.now(it, |w| Object::attemptDamage(w, it, &mut blow));
        logic::update(&mut s.w);
        let all = std::mem::take(&mut s.w.the_mut::<Shown>().0);
        all.iter().filter_map(|(_, it)| if let Seen::Effect { fx, .. } = it { Some(*fx) } else { None }).collect::<Vec<_>>()
    };
    let (fire, bullet) = (DamageType::DAMAGE_FLAME, DamageType::DAMAGE_SMALL_ARMS);
    assert_eq!(hit(bullet, 1.0), [minor]);
    assert!(hit(bullet, 30.0).is_empty());
    assert_eq!(hit(fire, 30.0), [major]);
    assert_eq!(hit(bullet, 1.0), [minor]);
    (0..4).for_each(|_| assert!(hit(bullet, 1.0).is_empty()));
    assert_eq!(hit(bullet, 1.0), [minor])
}

/// A house that is taken away takes those with it who are inside, in the same frame: nobody has a turn in a house that is no longer there.
#[test]
fn who_is_inside_goes_with_the_house() {
    for order in [Order::Exact, FAST] {
        let mut s = scene(order, |_| {});
        let (house, garrison) = s.house();
        let (man, enemy) = (s.soldier(0, 5.0, 0.0), s.soldier(1, 80.0, 0.0));
        s.w.now(man, |w| OpenContain::enter(w, garrison.up()));
        s.attack(man, enemy);
        logic::update(&mut s.w);
        s.w.now(house, |w| TheGameLogic_destroyObject(w, house));
        logic::update(&mut s.w);
        assert!(!s.w.isThere(house) && !s.w.isThere(man), "{order:?}");
        (0..3).for_each(|_| logic::update(&mut s.w))
    }
}

/// Of a thing that comes in several shapes it is one of these, and never the thing that only names them.
#[test]
fn a_thing_with_variations_is_one_of_them() {
    let mut s = sceneWith(
        FAST,
        7,
        |_| {},
        |rules| {
            let house = rules.findTemplate(b"house");
            rules.TheThingFactory[house].m_buildVariations = vec![b"soldier"[..].into()]
        },
    );
    let (soldier, house) = (s.soldier, s.house);
    let it = s.thing(house, 0, 0.0, 0.0, 0.0);
    assert_eq!(s.w[it].m_template, soldier)
}

/// Who is made for a team is as eager as the team wants it, and a veteran if his side has such ones. Nobody has to change his team for that.
#[test]
fn who_is_made_is_as_his_team_and_his_side_want_him() {
    let mut s = sceneWith(
        FAST,
        7,
        |_| {},
        |rules| {
            let (side, soldier) = (rules.TheNameKeyGenerator.nameToKey(b"side"), rules.TheNameKeyGenerator.nameToKey(b"soldier"));
            let veterans = PlayerTemplate { m_productionVeterancyLevels: vec![(soldier, VeterancyLevel::LEVEL_ELITE)], ..Default::default() };
            rules.ThePlayerTemplateStore.put(side, veterans, false);
            let soldier = rules.findTemplate(b"soldier");
            rules.TheThingFactory[soldier].m_nameString = b"soldier"[..].into()
        },
    );
    let side = s.w.rules::<Rules>().ThePlayerTemplateStore.iter().next().unwrap().0;
    let (soldier, team) = (s.soldier, s.teams[1]);
    s.w.now(Obj::default(), |w| {
        let (proto, player) = (w[team].m_proto, Team::getControllingPlayer(w, team));
        w[proto].m_teamTemplate.m_initialTeamAttitude = AttitudeType::AI_AGGRESSIVE;
        w[player].m_playerTemplate = side
    });
    let [other, one] = [0, 1].map(|side| s.thing(soldier, side, 0.0, 0.0, 0.0));
    let how = |it: Obj| (s.w[s.w[it].m_ai.unwrap()].m_attitude, s.w[it].m_experienceTracker.m_currentLevel);
    assert_eq!([how(other), how(one)], [(AttitudeType::AI_NORMAL, VeterancyLevel::LEVEL_REGULAR), (AttitudeType::AI_AGGRESSIVE, VeterancyLevel::LEVEL_ELITE)]);
    // It can be seen from the first moment on.
    let looksElite = |it: Obj| s.w[it].m_modelCondition.test(ModelConditionFlagType::MODELCONDITION_WEAPONSET_ELITE);
    assert_eq!([looksElite(other), looksElite(one)], [false, true])
}

/// Two equal sides that shoot at each other win equally often in the fast order, although one of them was made first. How long each waits between two shots goes by chance, so no game is like the other.
#[test]
fn equal_sides_win_equally_often() {
    let mut wins = [0i32; 2];
    for game in 0..400 {
        let mut s = sceneWith(
            FAST,
            game,
            |_| {},
            |rules| {
                let gun = rules.findWeaponTemplate(b"gun");
                rules.TheWeaponStore[gun].m_maxDelayBetweenShots = 9
            },
        );
        let sides = [0, 1].map(|side| [0, 1, 2, 3].map(|i| s.soldier(side, side as Real * 60.0, i as Real * 10.0)));
        for (one, other) in sides[0].into_iter().zip(sides[1]) {
            s.attack(one, other);
            s.attack(other, one)
        }
        let isOver = |s: &Scene| [0, 1].map(|side| sides[side].iter().all(|it| !s.w.isThere(*it) || s.isDead(*it)));
        for _ in 0..600 {
            logic::update(&mut s.w);
            if isOver(&s).contains(&true) {
                break;
            }
        }
        let [lost, won] = isOver(&s);
        if lost != won {
            wins[lost as usize] += 1
        }
    }
    let [a, b] = wins;
    assert!(a + b > 100 && ((a - b) as Real).abs() < 3.5 * ((a + b) as Real).sqrt(), "{wins:?}")
}

/// On a map a house may be the only one of its team. That team goes as soon as somebody is in the house, and yet the house is its player's again when he has left it.
#[test]
fn a_house_outlives_its_team() {
    for order in [Order::Exact, FAST] {
        let mut s = scene(order, |_| {});
        let (house, garrison) = s.house();
        let man = s.soldier(0, 5.0, 0.0);
        let team = s.w.now_nobody(|w| {
            let m_id = w.the::<TeamFactory>().m_uniqueTeamPrototypeID + 1;
            TeamFactory::addPrototype(w, TeamPrototype { m_id, m_name: "alone".into(), m_owningPlayer: 2, ..Default::default() });
            let team = TeamFactory::createTeam(w, &"alone".into()).unwrap();
            Object_setTeam(w, house, Some(team));
            team
        });
        s.w.now(man, |w| OpenContain::enter(w, garrison.up()));
        s.w.now_nobody(|w| PlayerList::updateTeamStates(w, |_, _| true));
        assert!(!s.w.isThere(team) && s.w.ask(|w| Object::getPlayerIndex(w, house)) == Some(0), "{order:?}");
        s.w.now_nobody(|w| ContainModuleInterface::removeAllContained(w, garrison.up(), false));
        assert_eq!(s.w.ask(|w| Object::getPlayerIndex(w, house)), Some(2), "{order:?}")
    }
}
