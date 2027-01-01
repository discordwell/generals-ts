//! Teams in a small world: made, filled, sent off, seen by their scripts, merged and ended.

#![cfg(not(target_family = "wasm"))]

use bitflags::KindOfMaskType;
use enums::*;
use math::basetype::Coord3D;
use object::*;
use std::cell::RefCell;
use std::sync::Arc;
use teams::*;
use text::AsciiString;
use threads::Threads;
use world::{Class, Idx, Now, Order, World};

const FAST: Order = Order::Fast(1);
type Me = Idx<Player>;

thread_local! {
    /// Which scripts have run, and for which team
    static RAN: RefCell<Vec<String>> = const { RefCell::new(Vec::new()) };
    /// The scripts that there are, and whether their conditions hold
    static SCRIPTS: RefCell<Vec<(&'static str, ScriptHead, bool)>> = const { RefCell::new(Vec::new()) };
}
fn ran() -> Vec<String> {
    RAN.take()
}
const ANY: ScriptHead = ScriptHead { m_isOneShot: false, m_easy: true, m_normal: true, m_hard: true, m_delayEvaluationSeconds: 0 };
fn scripts(all: &[(&'static str, ScriptHead, bool)]) {
    SCRIPTS.set(all.to_vec());
    fn at(number: u32) -> (&'static str, ScriptHead, bool) {
        SCRIPTS.with_borrow(|all| all[number as usize])
    }
    slots::ScriptEngine_findScript.fill(|_, name| SCRIPTS.with_borrow(|all| all.iter().position(|it| it.0.as_bytes() == &name[..])).map(|at| at as u32));
    slots::ScriptEngine_getScript.fill(|_, number| at(number).1);
    slots::ScriptEngine_evaluateConditions.fill(|_, number, _, _| at(number).2);
    let run = |w: &mut Now, name: &AsciiString, team: Option<Idx<Team>>| {
        RAN.with_borrow_mut(|all| all.push(format!("{} {}", String::from_utf8_lossy(name), team.map_or(0, |team| w[team].m_id))))
    };
    slots::ScriptEngine_runScript.fill(run);
    slots::ScriptEngine_executeActionsOf.fill(run);
    slots::ScriptEngine_notifyOfTeamDestruction.fill(|w, team| RAN.with_borrow_mut(|all| all.push(format!("gone {}", w[team].m_id))))
}

/// Three players, of whom 1 and 2 are enemies, and a soldier who sees 100 far.
struct Field {
    w: World,
    soldier: ThingTemplateRef,
    me: Me,
}
fn field(order: Order) -> Field {
    let mut rules = Rules::default();
    let mut datas = ModuleDatas::default();
    let data = datas.add(ActiveBodyModuleData { m_maxHealth: 100.0, m_initialHealth: 100.0, ..Default::default() });
    let soldier = ThingTemplate {
        m_nameString: "soldier".into(),
        m_kindof: KindOfMaskType::of([KindOfType::KINDOF_INFANTRY]),
        m_visionRange: 100.0,
        m_behaviorModuleInfo: vec![ModuleInfo { class: ActiveBody::NUMBER, data, ..Default::default() }],
        ..Default::default()
    };
    let soldier = rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(b"soldier"), soldier, false);
    rules.moduleDatas = datas;
    let w = logic::begin(order, 7, Arc::new(rules), 3, Arc::new(Threads::new(1)));
    let me = w.the::<PlayerList>().getNthPlayer(1);
    scripts(&[]);
    Field { w, soldier, me }
}
impl Field {
    fn kind(&mut self, name: &str, isSingleton: bool, info: TeamTemplateInfo) -> Idx<TeamPrototype> {
        self.w.now_nobody(|w| {
            let m_id = w.the::<TeamFactory>().m_uniqueTeamPrototypeID + 1;
            TeamFactory::addPrototype(
                w,
                TeamPrototype { m_id, m_name: name.into(), m_isSingleton: isSingleton, m_owningPlayer: 1, m_teamTemplate: info, ..Default::default() },
            )
        })
    }
    fn team(&mut self, name: &str) -> Idx<Team> {
        self.w.now_nobody(|w| TeamFactory::createTeam(w, &name.into())).unwrap()
    }
    fn soldier(&mut self, team: Idx<Team>, x: Real, y: Real) -> Obj {
        let soldier = self.soldier;
        self.w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, soldier, Some(team));
            setPosition(&mut w.be(it), &Coord3D { x, y, z: 0.0 });
            it
        })
    }
    fn enemy(&mut self, x: Real) -> Obj {
        let team = self.w[self.w.the::<PlayerList>().getNthPlayer(2)].m_defaultTeam.unwrap();
        self.soldier(team, x, 0.0)
    }
    /// A frame, and then the scripts, as the script engine has them at the end of its turn
    fn frame(&mut self) -> Vec<String> {
        logic::update(&mut self.w);
        self.w.now_nobody(|w| PlayerList::updateTeamStates(w, |_, _| true));
        ran()
    }
}

/// Each script of a team runs when its hour comes, and once: made, an enemy in sight, nobody in sight any more, one is lost, half are lost. The team goes with its last one.
#[test]
fn what_happens_to_a_team_runs_its_scripts() {
    for order in [Order::Exact, FAST] {
        let mut f = field(order);
        let info = TeamTemplateInfo {
            m_scriptOnCreate: "made".into(),
            m_scriptOnEnemySighted: "sees".into(),
            m_scriptOnAllClear: "clear".into(),
            m_scriptOnUnitDestroyed: "lost".into(),
            m_scriptOnDestroyed: "beaten".into(),
            m_destroyedThreshold: 0.5,
            ..Default::default()
        };
        f.kind("four", false, info);
        let team = f.w.now_nobody(|w| TeamFactory::createInactiveTeam(w, &"four".into())).unwrap();
        let id = f.w[team].m_id;
        let all = [0.0, 10.0, 20.0, 30.0].map(|y| f.soldier(team, 0.0, y));
        // As long as it is being made it has no scripts, and nobody takes it away.
        assert!(f.frame().is_empty(), "{order:?}");
        f.w.now_nobody(|w| Team::setActive(w, team));
        assert_eq!(f.frame(), [format!("made {id}")]);
        assert!(f.frame().is_empty());
        let enemy = f.enemy(80.0);
        logic::settle(&mut f.w);
        assert_eq!(f.frame(), [format!("sees {id}")]);
        assert!(f.frame().is_empty());
        f.w.now(enemy, |w| Object_kill(w, enemy));
        assert_eq!(f.frame(), [format!("clear {id}")]);
        f.w.now(all[0], |w| Object_kill(w, all[0]));
        assert_eq!(f.frame(), [format!("lost {id}")]);
        f.w.now(all[1], |w| Object_kill(w, all[1]));
        assert_eq!(f.frame(), [format!("lost {id}"), format!("beaten {id}")]);
        // It is beaten only once, and it goes when the last one has gone for good.
        let last = [all[2], all[3]];
        last.iter().for_each(|it| f.w.now(*it, |w| Object_kill(w, *it)));
        assert_eq!(f.frame(), [format!("lost {id}"), format!("lost {id}")]);
        all.iter().for_each(|it| f.w.now(*it, |w| TheGameLogic_destroyObject(w, *it)));
        assert_eq!(f.frame(), [format!("gone {id}")]);
        let me = f.me;
        assert!(f.w.now_nobody(|w| !Player::teams(w, me).any(|it| it == team)))
    }
}

/// A computer player fills a team out of others: the nearest whose team counts for less. Who belongs to no team in particular comes before all, and nobody is taken out of a team that is being made, or that says no.
#[test]
fn a_team_takes_soldiers_from_lesser_ones() {
    let mut f = field(FAST);
    let kind = |priority, recruitable| TeamTemplateInfo { m_productionPriority: priority, m_isAIRecruitable: recruitable, ..Default::default() };
    for (name, info) in [("best", kind(10, false)), ("lesser", kind(5, true)), ("as good", kind(10, true)), ("keeps", kind(1, false))] {
        f.kind(name, false, info);
    }
    let best = f.team("best");
    let home = Coord3D::default();
    let (soldier, most) = (f.soldier, 500.0);
    let find = move |f: &mut Field, most| f.w.now_nobody(|w| Team::tryToRecruit(w, best, soldier, &home, most));
    for (name, x) in [("as good", 10.0), ("keeps", 20.0)] {
        let team = f.team(name);
        f.soldier(team, x, 0.0);
    }
    assert_eq!(find(&mut f, most), None);
    let lesser = f.team("lesser");
    let [near, far] = [100.0, 200.0].map(|x| f.soldier(lesser, x, 0.0));
    assert_eq!(find(&mut f, most), Some(near));
    assert_eq!(find(&mut f, 50.0), None);
    f.w.now_nobody(|w| Object_setTeam(w, near, Some(best)));
    assert_eq!(find(&mut f, most), Some(far));
    f.w.now_nobody(|w| Team::setRecruitable(w, lesser, false));
    assert_eq!(find(&mut f, most), None);
    // However far he is: he has nothing else to do.
    let default = f.w[f.me].m_defaultTeam.unwrap();
    let idle = f.soldier(default, 900.0, 0.0);
    assert_eq!(find(&mut f, most), Some(idle))
}

/// A script may say of one team what its player does not say of all, until one of the two goes.
#[test]
fn a_single_team_can_have_friends_of_its_own() {
    let mut f = field(Order::Exact);
    f.kind("guests", false, TeamTemplateInfo::default());
    let guests = f.team("guests");
    let guest = f.soldier(guests, 0.0, 0.0);
    let enemy = f.enemy(10.0);
    let his = f.w[enemy].m_team.unwrap();
    let sees = |f: &mut Field, this, that| f.w.now_nobody(|w| Object::getRelationship(w, this, that));
    assert_eq!([sees(&mut f, guest, enemy), sees(&mut f, enemy, guest)], [Relationship::ENEMIES; 2]);
    f.w.now_nobody(|w| Team::setOverrideTeamRelationship(w, his, w[guests].m_id, Relationship::ALLIES));
    assert_eq!([sees(&mut f, guest, enemy), sees(&mut f, enemy, guest)], [Relationship::ENEMIES, Relationship::ALLIES]);
    f.w.now_nobody(|w| {
        Team::transferUnitsTo(w, guests, w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam.unwrap());
        Team::deleteInstance(w, guests)
    });
    assert_eq!(sees(&mut f, enemy, guest), Relationship::ENEMIES);
    assert!(f.w[his].m_teamRelations.is_empty())
}

/// A team is due when its script says so: for players of this strength only, and not more often than the script wants to be asked.
#[test]
fn when_it_is_time_for_a_team() {
    let mut f = field(FAST);
    slots::Player_getPlayerDifficulty.fill(|_, _| GameDifficulty::DIFFICULTY_EASY);
    let info = |script: &str| TeamTemplateInfo { m_productionCondition: script.into(), ..Default::default() };
    let all = ["yes", "no", "hard", "slow", "nowhere", ""].map(|script| f.kind(&format!("team {script}"), false, info(script)));
    scripts(&[
        ("yes", ANY, true),
        ("no", ANY, false),
        ("hard", ScriptHead { m_easy: false, ..ANY }, true),
        ("slow", ScriptHead { m_delayEvaluationSeconds: 1, ..ANY }, true),
    ]);
    let mut due = || {
        logic::update(&mut f.w);
        all.map(|kind| f.w.now_nobody(|w| TeamPrototype::evaluateProductionCondition(w, kind)))
    };
    assert_eq!(due(), [true, false, false, true, false, false]);
    assert_eq!(due(), [true, false, false, true, false, false]);
    let times = (0..60).filter(|_| due()[3]).count();
    assert_eq!(times, 2)
}
