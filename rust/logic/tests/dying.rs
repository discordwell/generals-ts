//! How things end, played with things that are made up here: as the original has it, in the fast order, and in that with 60 steps a second. What takes so many seconds in one of them has to take as many in the others.

use bitflags::KindOfMaskType;
use damage::*;
use enums::*;
use math::basetype::Coord3D;
use object::*;
use std::sync::Arc;
use threads::Threads;
use world::{Class, Order, W, World};

const WAYS: [(Order, u32); 3] = [(Order::Exact, 30), (Order::Fast(1), 30), (Order::Fast(1), 60)];

struct Files(Rules);
impl Files {
    fn new() -> Files {
        let TheGlobalData = GlobalData {
            m_gravity: -64.0 / 900.0,
            m_groundStiffness: 0.5,
            m_unitDamagedThresh: 0.7,
            m_unitReallyDamagedThresh: 0.35,
            m_movementPenaltyDamageState: BodyDamageType::BODY_REALLYDAMAGED,
            m_historicDamageLimit: 60,
            m_healthBonus: [1.0, 1.25, 1.5, 2.0],
            ..Default::default()
        };
        Files(Rules { TheGlobalData, ..Default::default() })
    }
    /// What can be hurt, with more modules if it is to have some
    fn thing(&mut self, name: &str, kinds: &[KindOfType], health: Real, geometry: GeometryInfo, modules: &[(u16, u32)]) -> ThingTemplateRef {
        let body = self.data::<ActiveBody>(ActiveBodyModuleData { m_maxHealth: health, m_initialHealth: health, ..Default::default() });
        let info = |&(class, data): &(u16, u32)| ModuleInfo { class, data, ..Default::default() };
        let template = ThingTemplate {
            m_kindof: KindOfMaskType::of(kinds.iter().copied()),
            m_geometryInfo: geometry,
            m_behaviorModuleInfo: [body].iter().chain(modules).map(info).collect(),
            ..Default::default()
        };
        let key = self.0.TheNameKeyGenerator.nameToKey(name.as_bytes());
        self.0.TheThingFactory.put(key, template, false)
    }
    fn data<T: Class>(&mut self, data: impl ModuleData) -> (u16, u32) {
        (T::NUMBER, self.0.moduleDatas.add(data))
    }
    fn physics(&mut self) -> (u16, u32) {
        self.data::<PhysicsBehavior>(PhysicsBehaviorModuleData { m_minFallSpeedForDamage: 1000.0, ..Default::default() })
    }
    fn flies(&mut self, m_appearance: LocomotorAppearance) -> (u16, u32) {
        let wings = LocomotorTemplate {
            m_surfaces: LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 as u32,
            m_maxSpeed: 3.0,
            m_maxTurnRate: 0.1,
            m_acceleration: 1.0,
            m_lift: 0.1,
            m_braking: 1.0,
            m_preferredHeight: 100.0,
            m_appearance,
            m_behaviorZ: LocomotorBehaviorZ::Z_SURFACE_RELATIVE_HEIGHT,
            ..Default::default()
        };
        let key = self.0.TheNameKeyGenerator.nameToKey(b"wings");
        let wings = self.0.TheLocomotorStore.put(key, wings, false);
        let m_locomotorTemplates = vec![(LocomotorSetType::LOCOMOTORSET_NORMAL, vec![wings])];
        self.data::<AIUpdateInterface>(AIUpdateModuleData { m_locomotorTemplates, ..Default::default() })
    }
    fn weapon(&mut self, name: &str, damage: Real, radius: Real) -> WeaponTemplateRef {
        let weapon = WeaponTemplate { m_primaryDamage: damage, m_primaryDamageRadius: radius, m_attackRange: 1000.0, ..Default::default() };
        self.0.TheWeaponStore.put(self.0.TheNameKeyGenerator.nameToKey(name.as_bytes()), weapon, false)
    }
    fn begin(self, way: (Order, u32)) -> Game {
        self.beginOn(if way.0 == Order::Exact { 1 } else { 3 }, way)
    }
    fn beginOn(self, threads: usize, (order, steps): (Order, u32)) -> Game {
        let w = logic::begin(order, 7, Arc::new(self.0.finish(steps)), 3, Arc::new(Threads::new(threads)));
        let teams = w.the::<PlayerList>().m_players.iter().filter_map(|player| w[*player].m_defaultTeam).collect();
        Game { w, steps, teams }
    }
}
struct Game {
    w: World,
    steps: u32,
    teams: Vec<Idx<Team>>,
}
impl Game {
    fn put(&mut self, template: ThingTemplateRef, side: usize, x: Real, y: Real, z: Real) -> Obj {
        let team = self.teams[side];
        self.w.now(Obj::default(), |w| {
            let it = TheThingFactory_newObject(w, template, Some(team));
            setTransformMatrix(&mut w.be(it), &logic::at(x, y, z));
            it
        })
    }
    /// Until it is so, or 20 seconds are over: how many seconds that took
    fn until(&mut self, mut isSo: impl FnMut(&World) -> bool) -> Real {
        for step in 0..20 * self.steps {
            if isSo(&self.w) {
                return step as Real / self.steps as Real;
            }
            logic::update(&mut self.w)
        }
        panic!("it never came to that")
    }
    fn wait(&mut self, seconds: Real) {
        (0..(seconds * self.steps as Real) as u32).for_each(|_| logic::update(&mut self.w))
    }
    fn hurt(&mut self, it: Obj, by: Option<Obj>, m_damageType: DamageType, m_amount: Real) {
        let m_sourceID = ObjectID(by.map_or(0, |by| self.w.number(by) as i32));
        let in_ = DamageInfoInput { m_damageType, m_amount, m_sourceID, ..Default::default() };
        self.w.now(it, |w| Object::attemptDamage(w, it, &mut DamageInfo { in_, ..Default::default() }))
    }
    fn kill(&mut self, it: Obj) {
        self.w.now(it, |w| Object::kill(w, it))
    }
    fn health(&self, it: Obj) -> Real {
        self.w[self.w.down::<_, ActiveBody>(self.w[it].m_body.unwrap()).unwrap()].m_currentHealth
    }
    fn module<T: Class + world::Is<BehaviorModule>>(&self, it: Obj) -> Idx<T> {
        self.w[it].m_behaviors.iter().find_map(|module| module.down()).unwrap()
    }
}
fn isDead(w: &World, it: Obj) -> bool {
    w[it].isEffectivelyDead()
}
fn isGone(w: &World, number: u32) -> bool {
    w.find::<Object>(number).is_none()
}
fn post(height: Real) -> GeometryInfo {
    GeometryInfo::new(GeometryType::GEOMETRY_CYLINDER, false, height, 5.0, 5.0)
}
/// The same number of seconds in all three ways, to within so much
fn same(seconds: &[Real], within: Real) {
    assert!(seconds.iter().all(|it| (it - seconds[0]).abs() <= within), "{seconds:?}")
}

#[test]
fn a_tree_falls_over_away_from_who_pushes_it_and_is_dead() {
    let fallen = WAYS.map(|way| {
        let mut files = Files::new();
        let topples = files.data::<ToppleUpdate>(ToppleUpdateModuleData::default());
        let tree = files.thing("tree", &[KindOfType::KINDOF_SHRUBBERY], 100.0, post(30.0), &[topples]);
        let mut game = files.begin(way);
        let tree = game.put(tree, 2, 0.0, 0.0, 0.0);
        let speed = 30.0 / game.steps as Real;
        let push = |game: &mut Game, x: Real| game.w.now(tree, |w| Object::topple(w, tree, &Coord3D { x, y: 0.0, z: 0.0 }, speed, TOPPLE_OPTIONS_NONE as u32));
        push(&mut game, 1.0);
        game.wait(0.1);
        push(&mut game, -1.0);
        let seconds = game.until(|w| isDead(w, tree));
        let up = game.w[tree].getTransformMatrix().Get_Z_Vector();
        // It turns while it falls, so it does not come to lie exactly there.
        assert!(up.X > 0.85 && up.Y.abs() < 0.45 && up.Z > 0.0, "{up:?}");
        assert!(game.w[tree].m_modelCondition.test(ModelConditionFlagType::MODELCONDITION_TOPPLED));
        seconds
    });
    same(&fallen, 0.1)
}

/// A warning that his tank is hit is for a player whose tank burns or whom somebody shoots at, not for one who hits it himself. Of who burns the original says that he harms himself, and that nobody has shot.
#[test]
fn a_page_is_told_whether_a_hit_was_a_shot_of_his_own_player() {
    for way in WAYS {
        let mut files = Files::new();
        let tank = files.thing("tank", &[KindOfType::KINDOF_VEHICLE], 100.0, post(10.0), &[]);
        let mut game = files.begin(way);
        let (own, other) = (game.put(tank, 1, 0.0, 0.0, 0.0), game.put(tank, 2, 100.0, 0.0, 0.0));
        let told = [(own, Players::NONE), (own, Players::of(1)), (other, Players::of(2))].map(|(by, m_sourcePlayerMask)| {
            let in_ = DamageInfoInput { m_amount: 5.0, m_sourceID: ObjectID(game.w.number(by) as i32), m_sourcePlayerMask, ..Default::default() };
            game.w.now(own, |w| Object::attemptDamage(w, own, &mut DamageInfo { in_, ..Default::default() }));
            let last = game.w.the::<Shown>().0.iter().rev().find_map(|(_, seen)| if let Seen::Hit { isOwn, .. } = seen { Some(*isOwn) } else { None });
            last.unwrap()
        });
        assert_eq!(told, [false, true, false])
    }
}

#[test]
fn a_building_falls_away_from_who_shot_it_and_crushes_what_is_there() {
    let fallen = WAYS.map(|way| {
        let mut files = Files::new();
        files.weapon("crush", 500.0, 20.0);
        let data = StructureToppleUpdateModuleData {
            m_minToppleDelay: 30,
            m_maxToppleDelay: 30,
            m_structuralIntegrity: 0.5,
            m_structuralDecay: 0.9,
            m_crushingWeaponName: b"crush"[..].into(),
            m_minToppleBurstDelay: 5,
            m_maxToppleBurstDelay: 9,
            ..Default::default()
        };
        let topples = files.data::<StructureToppleUpdate>(data);
        let tower = files.thing("tower", &[KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_IMMOBILE], 1000.0, post(100.0), &[topples]);
        let soldier = files.thing("soldier", &[KindOfType::KINDOF_INFANTRY], 100.0, post(10.0), &[]);
        let mut game = files.begin(way);
        let tower = game.put(tower, 2, 0.0, 0.0, 0.0);
        let [shooter, behind, beside] = [(-90.0, 0.0), (60.0, 0.0), (0.0, 80.0)].map(|(x, y)| game.put(soldier, 0, x, y, 0.0));
        game.hurt(tower, Some(shooter), DamageType::DAMAGE_EXPLOSION, 5000.0);
        assert!(isDead(&game.w, tower) && !isDead(&game.w, behind), "it still stands");
        let seconds = game.until(|w| isDead(w, behind));
        let topple = game.module::<StructureToppleUpdate>(tower);
        game.until(|w| w[topple].m_toppleState == StructureToppleUpdate_StructureToppleStateType::TOPPLESTATE_DONE);
        assert!(!isDead(&game.w, beside) && !isDead(&game.w, shooter));
        assert!(game.w[tower].m_modelCondition.test(ModelConditionFlagType::MODELCONDITION_POST_COLLAPSE));
        assert!(seconds > 1.0, "it takes a second until it begins");
        seconds
    });
    same(&fallen, 0.15)
}

#[test]
fn a_jet_rolls_falls_and_bursts_and_one_on_the_ground_is_gone_at_once() {
    let gone = WAYS.map(|way| {
        let mut files = Files::new();
        let base = SlowDeathBehaviorModuleData { m_destructionDelay: 99999, ..Default::default() };
        let data = JetSlowDeathBehaviorModuleData {
            base,
            m_fallHowFast: 0.5,
            m_rollRate: 0.2,
            m_rollRateDelta: 0.99,
            m_delayFinalBlowUpFromHitGround: 15,
            ..Default::default()
        };
        let modules = [files.physics(), files.flies(LocomotorAppearance::LOCO_WINGS), files.data::<JetSlowDeathBehavior>(data)];
        let jet = files.thing("jet", &[KindOfType::KINDOF_AIRCRAFT], 100.0, post(5.0), &modules);
        let mut game = files.begin(way);
        let high = game.put(jet, 0, 0.0, 0.0, 100.0);
        game.wait(0.1);
        let low = game.put(jet, 0, 300.0, 0.0, 0.0);
        let numbers = [high, low].map(|it| game.w.number(it));
        game.kill(high);
        game.kill(low);
        game.wait(0.1);
        assert!(isGone(&game.w, numbers[1]) && !isGone(&game.w, numbers[0]));
        let death = game.module::<JetSlowDeathBehavior>(high);
        let down = game.until(|w| w[death].m_timerOnGroundFrame != 0);
        let rest = game.until(|w| isGone(w, numbers[0]));
        assert!((rest - 0.5).abs() < 0.1, "{rest}");
        down
    });
    same(&gone, 0.15)
}

#[test]
fn a_helicopter_comes_down_in_a_spiral_and_leaves_its_wreck() {
    let down = WAYS.map(|way| {
        let mut files = Files::new();
        let wreck = files.thing("wreck", &[KindOfType::KINDOF_HULK], 1.0, post(5.0), &[]);
        let base = SlowDeathBehaviorModuleData { m_destructionDelay: 99999, ..Default::default() };
        let data = HelicopterSlowDeathBehaviorModuleData {
            base,
            m_spiralOrbitTurnRate: 0.05,
            m_spiralOrbitForwardSpeed: 2.0,
            m_spiralOrbitForwardSpeedDamping: 0.99,
            m_minSelfSpin: 0.1,
            m_maxSelfSpin: 0.3,
            m_selfSpinUpdateDelay: 3.0,
            m_selfSpinUpdateAmount: 0.6,
            m_fallHowFast: 0.3,
            m_minBladeFlyOffDelay: 10.0,
            m_maxBladeFlyOffDelay: 10.0,
            m_delayFromGroundToFinalDeath: 20.0,
            m_finalRubbleObject: b"wreck"[..].into(),
            ..Default::default()
        };
        let modules = [files.physics(), files.flies(LocomotorAppearance::LOCO_HOVER), files.data::<HelicopterSlowDeathBehavior>(data)];
        let copter = files.thing("copter", &[KindOfType::KINDOF_AIRCRAFT], 100.0, post(5.0), &modules);
        let mut game = files.begin(way);
        let copter = game.put(copter, 0, 0.0, 0.0, 100.0);
        let number = game.w.number(copter);
        game.wait(0.1);
        game.kill(copter);
        game.wait(0.5);
        let (at, angle) = (*game.w[copter].getPosition(), game.w[copter].getOrientation());
        let death = game.module::<HelicopterSlowDeathBehavior>(copter);
        let seconds = game.until(|w| w[death].m_hitGroundFrame != 0);
        game.until(|w| isGone(w, number));
        let wrecks: Vec<Obj> = game.w.all::<Object>().filter(|it| game.w[*it].m_template == wreck).collect();
        assert_eq!(wrecks.len(), 1);
        // When it was down, and how far it had come and turned half a second after its death: with 60 steps it has begun to do so half a frame sooner.
        [seconds, (at.x * at.x + at.y * at.y).sqrt(), angle]
    });
    for (i, within) in [0.1, 25.0, 0.3].into_iter().enumerate() {
        same(&down.map(|it| it[i]), within)
    }
}

/// Whom a blast tumbles about turns as fast with 60 steps, and not half as fast: the rules have that for a step already.
#[test]
fn a_blast_turns_as_fast_however_fine_the_steps_are() {
    let fast = WAYS.map(|way| {
        let mut files = Files::new();
        let physics = files.physics();
        let soldier = files.thing("soldier", &[KindOfType::KINDOF_INFANTRY], 100.0, post(10.0), &[physics]);
        let mut game = files.begin(way);
        let it = game.put(soldier, 0, 0.0, 0.0, 0.0);
        let mut most = [0.0; 3];
        for _ in 0..50 {
            let (before, rates) = game.w.now(it, |w| {
                let mut w = w.be(it);
                let this = w.mine(w[it].m_physics.unwrap());
                let rates = |w: &W| [w[this].m_yawRate, w[this].m_pitchRate, w[this].m_rollRate];
                let before = rates(&w);
                PhysicsBehavior_applyRandomRotation(&mut w, this);
                (before, rates(&w))
            });
            for ((most, rate), before) in most.iter_mut().zip(rates).zip(before) {
                let it = (rate - before).abs() * game.steps as Real;
                if it > *most {
                    *most = it
                }
            }
        }
        most
    });
    for i in 0..3 {
        assert!(fast[0][i] > 0.5, "{fast:?}");
        same(&fast.map(|it| it[i]), 0.01)
    }
}

/// With 60 steps it threw him up half as fast and a quarter as high: the force was turned over twice.
#[test]
fn a_blast_throws_as_high_however_fine_the_steps_are() {
    let high = WAYS.map(|way| {
        let mut files = Files::new();
        let physics = files.physics();
        let soldier = files.thing("soldier", &[KindOfType::KINDOF_INFANTRY], 100.0, post(10.0), &[physics]);
        let m_affectsMask = (WeaponAffectsMaskType::WEAPON_AFFECTS_ENEMIES.0 | WeaponAffectsMaskType::WEAPON_AFFECTS_NEUTRALS.0) as u32;
        let bomb = WeaponTemplate {
            m_primaryDamage: 1.0,
            m_primaryDamageRadius: 50.0,
            m_shockWaveAmount: 3.0,
            m_shockWaveRadius: 100.0,
            m_affectsMask,
            ..Default::default()
        };
        let bomb = files.0.TheWeaponStore.put(files.0.TheNameKeyGenerator.nameToKey(b"bomb"), bomb, false);
        let mut game = files.begin(way);
        let (from, it) = (game.put(soldier, 0, -10.0, 0.0, 0.0), game.put(soldier, 1, 20.0, 0.0, 0.0));
        game.wait(0.1);
        game.w.now(from, |w| {
            let id = w.getID(from);
            weapons::dealDamageInternal(w, bomb, id, ObjectID::INVALID_ID, &Coord3D::default(), &WeaponBonus::default(), false)
        });
        let mut high = 0.0;
        for _ in 0..3 * game.steps {
            logic::update(&mut game.w);
            let z = game.w[it].getPosition().z;
            if z > high {
                high = z
            }
        }
        high
    });
    assert!(high[0] > 20.0, "{high:?}");
    same(&high, 1.0)
}

#[test]
fn whoever_is_poisoned_is_hurt_for_a_while_until_he_is_healed() {
    let left = WAYS.map(|way| {
        let mut files = Files::new();
        let poison =
            files.data::<PoisonedBehavior>(PoisonedBehaviorModuleData { m_poisonDamageIntervalData: 10, m_poisonDurationData: 45, ..Default::default() });
        let soldier = files.thing("soldier", &[KindOfType::KINDOF_INFANTRY], 100.0, post(10.0), &[poison]);
        let mut game = files.begin(way);
        let [a, b, c] = [0.0, 50.0, 100.0].map(|x| game.put(soldier, 0, x, 0.0, 0.0));
        game.wait(0.1);
        for it in [a, b] {
            game.hurt(it, None, DamageType::DAMAGE_POISON, 5.0)
        }
        game.hurt(c, None, DamageType::DAMAGE_POISON, 30.0);
        game.wait(0.5);
        game.w.now(b, |w| Object::attemptHealing(w, b, 1.0, None));
        game.wait(3.0);
        assert_eq!(game.w[game.module::<PoisonedBehavior>(a)].m_poisonOverallStopFrame, 0);
        assert!(isDead(&game.w, c));
        [game.health(a), game.health(b)]
    });
    // 5 at once, and 5 more each third of a second for a second and a half
    assert_eq!(left, [[75.0, 91.0]; 3])
}

#[test]
fn fire_spreads_and_burns_out() {
    for way in WAYS {
        let mut files = Files::new();
        let burns = files.data::<FlammableUpdate>(FlammableUpdateModuleData {
            m_burnedDelay: 60,
            m_aflameDuration: 90,
            m_aflameDamageDelay: 15,
            m_aflameDamageAmount: 2,
            m_flameDamageLimitData: 20.0,
            m_flameDamageExpirationDelay: 60,
            ..Default::default()
        });
        let spreads = files.data::<FireSpreadUpdate>(FireSpreadUpdateModuleData {
            m_minSpreadTryDelayData: 15,
            m_maxSpreadTryDelayData: 30,
            m_spreadTryRange: 30.0,
            ..Default::default()
        });
        let tree = files.thing("tree", &[KindOfType::KINDOF_SHRUBBERY], 100.0, post(30.0), &[burns, spreads]);
        let mut game = files.begin(way);
        let [near, next, far] = [0.0, 20.0, 200.0].map(|x| game.put(tree, 2, x, 0.0, 0.0));
        let aflame = ObjectStatusTypes::OBJECT_STATUS_AFLAME;
        game.wait(3.0); // For so long after the start of a game it forgets what has burnt it, as the original does.
        game.hurt(near, None, DamageType::DAMAGE_FLAME, 15.0);
        assert!(!game.w[near].testStatus(aflame));
        game.hurt(near, None, DamageType::DAMAGE_FLAME, 15.0);
        assert!(game.w[near].testStatus(aflame) && !game.w[next].testStatus(aflame));
        let seconds = game.until(|w| w[next].testStatus(aflame));
        assert!((0.5..=1.05).contains(&seconds), "{seconds}");
        let out = seconds + game.until(|w| !w[near].testStatus(aflame));
        assert!((out - 3.0).abs() < 0.1, "{out}");
        assert!(game.w[near].testStatus(ObjectStatusTypes::OBJECT_STATUS_BURNED));
        // Each half of a second 2, for three seconds: but what it does in the frame in which the fire goes out counts too
        assert!((58.0..=60.0).contains(&game.health(near)), "{}", game.health(near));
        game.wait(5.0);
        assert!(!game.w[far].testStatus(aflame) && game.health(far) == 100.0)
    }
}

#[test]
fn a_pilot_is_left_alone_for_a_while() {
    for way in WAYS {
        let mut files = Files::new();
        let soldier = files.thing("soldier", &[KindOfType::KINDOF_INFANTRY], 100.0, post(10.0), &[]);
        let mut game = files.begin(way);
        let [pilot, other] = [(0, 0.0), (1, 50.0)].map(|(player, x)| game.put(soldier, player, x, 0.0, 0.0));
        let time = 3 * game.steps;
        let between = |game: &mut Game| game.w.ask(|w| [Object::getRelationship(w, other, pilot), Object::getRelationship(w, pilot, other)]);
        let before = between(&mut game);
        game.w.now(pilot, |w| Object::goInvulnerable(w, pilot, time));
        assert!(game.w[pilot].isUndetectedDefector());
        // Nobody aims at him by himself, and he at nobody.
        assert_eq!(between(&mut game), [Relationship::ALLIES, Relationship::NEUTRAL]);
        let seconds = game.until(|w| !w[pilot].isUndetectedDefector());
        assert!((seconds - 3.0).abs() < 0.1, "{seconds}");
        assert_eq!(between(&mut game), before)
    }
}

/// A blast throws whoever is in the air: where he comes down he lives, but not outside of the map.
#[test]
fn who_is_thrown_off_the_map_dies() {
    for way in WAYS {
        let mut files = Files::new();
        let physics = files.data::<PhysicsBehavior>(PhysicsBehaviorModuleData { m_mass: 1.0, m_minFallSpeedForDamage: 1000.0, ..Default::default() });
        let soldier = files.thing("soldier", &[KindOfType::KINDOF_INFANTRY], 100.0, post(10.0), &[physics]);
        let mut game = files.begin(way);
        let all = [-4000.0, 4990.0].map(|x| game.put(soldier, 0, x, 0.0, 30.0));
        // Of a weapon the rules have it for one step.
        let m_shockWaveAmount = 12.0 * 30.0 / game.steps as Real;
        for it in all {
            let m_shockWaveVector = Coord3D { x: 1.0, y: 0.0, z: 0.0 };
            let in_ = DamageInfoInput { m_shockWaveVector, m_shockWaveAmount, m_shockWaveRadius: 100.0, m_shockWaveTaperOff: 1.0, ..Default::default() };
            game.w.now(it, |w| Object::attemptDamage(w, it, &mut DamageInfo { in_, ..Default::default() }))
        }
        game.wait(16.0);
        assert!(game.w[all[0]].getPosition().x > -3000.0, "{way:?}: he has flown");
        assert_eq!(all.map(|it| isDead(&game.w, it)), [false, true], "{way:?}")
    }
}

#[test]
fn a_nuclear_missile_goes_off_in_rings() {
    for way in WAYS {
        let mut files = Files::new();
        let blast = |delay, outerRadius, maxDamage| BlastInfo {
            enabled: true,
            delay,
            scorchDelay: delay,
            innerRadius: outerRadius - 20.0,
            outerRadius,
            maxDamage,
            minDamage: 1.0,
            toppleSpeed: 0.5,
            ..Default::default()
        };
        let mut m_blastInfo: [BlastInfo; NeutronBlast::MAX_NEUTRON_BLASTS.0 as usize] = Default::default();
        (m_blastInfo[0], m_blastInfo[1]) = (blast(5.0, 50.0, 1000.0), blast(30.0, 150.0, 40.0));
        let base = SlowDeathBehaviorModuleData { m_destructionDelay: 90, ..Default::default() };
        let death = files.data::<NeutronMissileSlowDeathBehavior>(NeutronMissileSlowDeathBehaviorModuleData { base, m_blastInfo, ..Default::default() });
        let topples = files.data::<ToppleUpdate>(ToppleUpdateModuleData::default());
        let missile = files.thing("missile", &[KindOfType::KINDOF_PROJECTILE], 10.0, post(10.0), &[death]);
        let tree = files.thing("tree", &[KindOfType::KINDOF_SHRUBBERY], 1e6, post(30.0), &[topples]);
        let soldier = files.thing("soldier", &[KindOfType::KINDOF_INFANTRY], 100.0, post(10.0), &[]);
        let mut game = files.begin(way);
        let missile = game.put(missile, 0, 0.0, 0.0, 1.0);
        let number = game.w.number(missile);
        let [near, far, away] = [20.0, 120.0, 400.0].map(|x| game.put(soldier, 1, x, 0.0, 0.0));
        let tree = game.put(tree, 2, 0.0, 100.0, 0.0);
        game.wait(0.1);
        game.kill(missile);
        // It wakes when the first of its times has come. From then on the blasts are counted.
        game.until(|w| isDead(w, near));
        assert_eq!(game.health(far), 100.0);
        let second = game.until(|w| !isDead(w, far) && w[w.down::<_, ActiveBody>(w[far].m_body.unwrap()).unwrap()].m_currentHealth == 60.0);
        assert!((second - 25.0 / 30.0).abs() < 0.1, "{second}");
        assert!(game.w[far].m_modelCondition.test(ModelConditionFlagType::MODELCONDITION_BURNED));
        assert!(game.w[tree].m_modelCondition.test(ModelConditionFlagType::MODELCONDITION_TOPPLED));
        game.until(|w| isGone(w, number));
        assert_eq!(game.health(away), 100.0)
    }
}

/// A tank whose death has no delay is gone in the frame in which it dies: a frame later all others would get other random numbers than in the original.
#[test]
fn a_death_without_delay_is_over_in_the_same_frame() {
    for way in WAYS {
        let mut files = Files::new();
        let death = files.data::<SlowDeathBehavior>(SlowDeathBehaviorModuleData { m_probabilityModifier: 10, ..Default::default() });
        let tank = files.thing("tank", &[KindOfType::KINDOF_VEHICLE], 100.0, post(10.0), &[death]);
        let mut game = files.begin(way);
        let it = game.put(tank, 0, 0.0, 0.0, 0.0);
        let number = game.w.number(it);
        game.wait(0.1);
        game.kill(it);
        logic::update(&mut game.w);
        assert!(isGone(&game.w, number), "{way:?}")
    }
}

/// Whom a blast throws into a tree slides down in it, as fast with 60 steps as with 30.
#[test]
fn who_hangs_in_a_tree_comes_down_as_soon() {
    let down = WAYS.map(|way| {
        let mut files = Files::new();
        let death = SlowDeathBehaviorModuleData { m_probabilityModifier: 10, m_sinkRate: 0.02, m_destructionDelay: 1000, ..Default::default() };
        let (death, physics) = (files.data::<SlowDeathBehavior>(death), files.physics());
        let tree = files.thing("tree", &[KindOfType::KINDOF_SHRUBBERY], 100.0, post(30.0), &[]);
        let soldier = files.thing("soldier", &[KindOfType::KINDOF_INFANTRY], 100.0, post(10.0), &[physics, death]);
        let mut game = files.begin(way);
        let (tree, soldier) = (game.put(tree, 2, 0.0, 0.0, 0.0), game.put(soldier, 0, 0.0, 0.0, 90.0));
        let numbers = [tree, soldier].map(|it| game.w.number(it));
        game.kill(soldier);
        let death = game.w[soldier].m_behaviors.iter().find_map(|module| game.w.down::<_, SlowDeathBehavior>(*module)).unwrap();
        let physics = game.module::<PhysicsBehavior>(soldier);
        game.w[death].m_flags |= 1 << SlowDeathBehavior_FLUNG_INTO_AIR;
        game.w[physics].m_lastCollidee = ObjectID(numbers[0] as i32);
        game.until(|w| isGone(w, numbers[1]))
    });
    assert!((2.9..3.1).contains(&down[0]), "{down:?}");
    same(&down, 0.1)
}

/// A closed fault: some units have no end for some kinds of death, and lie there for ever as an obstacle.
#[test]
fn who_has_no_end_for_his_death_is_gone_with_the_repairs() {
    for way in WAYS {
        let mut files = Files::new();
        let normal = DieMuxData { m_deathTypes: 1u32.wrapping_shl((DeathType::DEATH_NORMAL.0 - 1) as u32), ..Default::default() };
        let keep = files.data::<KeepObjectDie>(DieModuleData { m_dieMuxData: normal, ..Default::default() });
        let drives = files.flies(LocomotorAppearance::LOCO_TREADS);
        let tank = files.thing("tank", &[KindOfType::KINDOF_VEHICLE], 100.0, post(10.0), &[drives, keep]);
        let mut game = files.begin(way);
        let [shot, crushed] = [0.0, 200.0].map(|x| game.put(tank, 0, x, 0.0, 0.0));
        let numbers = [shot, crushed].map(|it| game.w.number(it));
        for (it, m_deathType) in [(shot, DeathType::DEATH_NORMAL), (crushed, DeathType::DEATH_CRUSHED)] {
            let in_ = DamageInfoInput { m_damageType: DamageType::DAMAGE_UNRESISTABLE, m_deathType, m_amount: 1000.0, ..Default::default() };
            game.w.now(it, |w| Object::attemptDamage(w, it, &mut DamageInfo { in_, ..Default::default() }))
        }
        game.wait(0.1);
        assert!(!isGone(&game.w, numbers[0]), "{way:?}");
        assert_eq!(isGone(&game.w, numbers[1]), way.0 != Order::Exact, "{way:?}")
    }
}

/// What flies is no wreck: a bomb that leaves its gas above the ground falls on and bursts there. It was gone at once, and with it a third of the harm.
#[test]
fn a_bomb_that_dies_above_the_ground_falls_on_with_the_repairs_too() {
    for way in WAYS {
        let mut files = Files::new();
        let flies = files.flies(LocomotorAppearance::LOCO_THRUST);
        let bomb = files.thing("bomb", &[KindOfType::KINDOF_PROJECTILE], 100.0, post(1.0), &[flies]);
        let mut game = files.begin(way);
        let it = game.put(bomb, 0, 0.0, 0.0, 50.0);
        let number = game.w.number(it);
        game.kill(it);
        game.wait(0.1);
        assert!(!isGone(&game.w, number), "{way:?}")
    }
}

/// A closed fault: a building that is only begun goes off as a finished one when it is taken back.
#[test]
fn a_building_that_is_only_begun_does_no_harm_when_it_dies() {
    for way in WAYS {
        let mut files = Files::new();
        let bomb = files.weapon("bomb", 50.0, 100.0);
        let death = files.data::<InstantDeathBehavior>(InstantDeathBehaviorModuleData { m_weapons: vec![bomb], ..Default::default() });
        let house = files.thing("house", &[KindOfType::KINDOF_STRUCTURE], 100.0, post(10.0), &[death]);
        let soldier = files.thing("soldier", &[KindOfType::KINDOF_INFANTRY], 1000.0, post(10.0), &[]);
        let mut game = files.begin(way);
        let (begun, near) = (game.put(house, 1, 0.0, 0.0, 0.0), game.put(soldier, 0, 30.0, 0.0, 0.0));
        game.w[begun].setStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION, true);
        game.wait(0.1);
        game.kill(begun);
        game.wait(0.1);
        assert_eq!(game.health(near), if way.0 == Order::Exact { 950.0 } else { 1000.0 }, "{way:?}");
        let whole = game.put(house, 1, 0.0, 0.0, 0.0);
        game.wait(0.1);
        game.kill(whole);
        game.wait(0.1);
        assert!(game.health(near) <= 950.0, "{way:?}")
    }
}

/// What disables wears off to the end. In the exact order it stopped one step before, so a tank kept a part of it for ever.
#[test]
fn harm_that_disables_wears_off_to_the_end() {
    for way in WAYS {
        let mut files = Files::new();
        let drives = files.flies(LocomotorAppearance::LOCO_TREADS);
        let tank = files.thing("tank", &[KindOfType::KINDOF_VEHICLE], 100.0, post(10.0), &[drives]);
        let (_, body) = files.data::<ActiveBody>(ActiveBodyModuleData {
            m_maxHealth: 100.0,
            m_initialHealth: 100.0,
            m_subdualDamageCap: 150.0,
            m_subdualDamageHealRate: 10,
            m_subdualDamageHealAmount: 40.0,
            ..Default::default()
        });
        files.0.TheThingFactory[tank].m_behaviorModuleInfo[0].data = body;
        let mut game = files.begin(way);
        let it = game.put(tank, 0, 0.0, 0.0, 0.0);
        game.wait(0.1);
        game.hurt(it, None, DamageType::DAMAGE_SUBDUAL_VEHICLE, 110.0);
        assert!(game.w[it].isDisabledByType(DisabledType::DISABLED_SUBDUED), "{way:?}");
        game.wait(3.0);
        assert!(!game.w[it].isDisabledByType(DisabledType::DISABLED_SUBDUED), "{way:?}");
        let body = game.w.ask(|w| Object::getActiveBody(w, it)).unwrap();
        assert!(game.w[body].m_currentSubdualDamage <= 0.0, "{way:?}: {}", game.w[body].m_currentSubdualDamage)
    }
}

/// A crowd in which each death kills more of them, by blasts that reach all around and throw them about. On eight threads it is to the last bit the one of one thread.
#[test]
fn a_crowd_dies_the_same_on_one_thread_and_on_eight() {
    for steps in [30, 60] {
        let [mut one, mut eight] = [1, 8].map(|threads| {
            let mut files = Files::new();
            let bomb = files.weapon("bomb", 60.0, 40.0);
            let bursts = files.data::<FireWeaponWhenDeadBehavior>(FireWeaponWhenDeadBehaviorModuleData {
                m_initiallyActive: true,
                m_deathWeapon: bomb,
                ..Default::default()
            });
            let sinks = files.data::<SlowDeathBehavior>(SlowDeathBehaviorModuleData {
                m_probabilityModifier: 10,
                m_sinkDelay: 10,
                m_sinkDelayVariance: 20,
                m_sinkRate: 0.1,
                m_destructionDelay: 40,
                m_destructionDelayVariance: 30,
                ..Default::default()
            });
            let flies = files.data::<SlowDeathBehavior>(SlowDeathBehaviorModuleData {
                m_probabilityModifier: 10,
                m_destructionDelay: 60,
                m_flingForce: 3.0,
                m_flingForceVariance: 2.0,
                m_flingPitch: 1.0,
                ..Default::default()
            });
            let physics = files.physics();
            let soldier = files.thing("soldier", &[KindOfType::KINDOF_INFANTRY], 100.0, post(8.0), &[physics, bursts, sinks, flies]);
            let mut game = files.beginOn(threads, (Order::Fast(1), steps));
            let all: Vec<Obj> = (0..900).map(|i| game.put(soldier, i % 2, 12.0 * (i % 30) as Real, 12.0 * (i / 30) as Real, 0.0)).collect();
            game.wait(0.2);
            all[..30].iter().for_each(|it| game.kill(*it));
            game
        });
        for step in 0..6 * steps {
            logic::update(&mut one.w);
            logic::update(&mut eight.w);
            assert_eq!(one.w.sums(), eight.w.sums(), "after {step} steps of {steps} a second")
        }
        let left = one.w.all::<Object>().count();
        assert!(left < 300, "{left} are left")
    }
}
