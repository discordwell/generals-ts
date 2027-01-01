//! Orders as a player gives them, in a world that is made up here: he selects, he sends, he attacks.

use bitflags::KindOfMaskType;
use enums::*;
use math::basetype::Coord3D;
use object::*;
use orders::*;
use std::sync::Arc;
use threads::Threads;
use world::{Class, Order, World};

fn location(x: Real, y: Real) -> Argument {
    Argument([x.to_bits(), y.to_bits(), 0, 0])
}
fn word(number: u32) -> Argument {
    Argument([number, 0, 0, 0])
}
fn order(w: &mut World, player: u8, kind: GameMessage_Type, arguments: &[Argument]) {
    dispatch(w, &Message { kind, player, arguments: arguments.to_vec() })
}
fn select(w: &mut World, player: u8, who: &[Obj]) {
    let ids: Vec<Argument> = std::iter::once(word(1)).chain(who.iter().map(|it| word(w.number(*it)))).collect();
    order(w, player, GameMessage_Type::MSG_CREATE_SELECTED_GROUP, &ids)
}
fn x(w: &World, who: Obj) -> Real {
    w[who].getPosition().x
}

/// Two tanks of player 0 and one of player 1, 200 apart in y.
fn scene(threads: usize, turret: Option<TurretAIData>) -> (World, Vec<Obj>) {
    sceneBy(Rules::default(), threads, turret)
}
fn sceneBy(mut rules: Rules, threads: usize, turret: Option<TurretAIData>) -> (World, Vec<Obj>) {
    let text = "Locomotor Treads\n Surfaces = GROUND\n Speed = 60\n TurnRate = 720\n Acceleration = 600\n Braking = 600\n Appearance = TREADS\n StickToGround = Yes\nEnd\nWeapon Gun\n PrimaryDamage = 60\n AttackRange = 150\n AcceptableAimDelta = 5\n DelayBetweenShots = 100\nEnd\n";
    let mut bytes = text.as_bytes().to_vec();
    INI::ready(&mut bytes);
    INI::new(&bytes, b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    let key = |rules: &mut Rules, name: &[u8]| rules.TheNameKeyGenerator.nameToKey(name);
    let body = rules.moduleDatas.add(ActiveBodyModuleData { m_maxHealth: 100.0, m_initialHealth: 100.0, ..Default::default() });
    let treads = key(&mut rules, b"Treads");
    let locomotors = vec![(LocomotorSetType::LOCOMOTORSET_NORMAL, vec![rules.TheLocomotorStore.find(treads)])];
    let ai = rules.moduleDatas.add(AIUpdateModuleData { m_locomotorTemplates: locomotors, m_turretData: [turret.map(Box::new), None], ..Default::default() });
    let die = rules.moduleDatas.add(DieModuleData::default());
    let physics = rules.moduleDatas.add(PhysicsBehaviorModuleData::default());
    let guns = [rules.findWeaponTemplate(b"Gun"), WeaponTemplateRef::NONE, WeaponTemplateRef::NONE];
    let template = ThingTemplate {
        m_weaponTemplateSets: vec![WeaponTemplateSet { m_template: guns, ..Default::default() }],
        m_kindof: KindOfMaskType::of([KindOfType::KINDOF_SELECTABLE, KindOfType::KINDOF_VEHICLE]),
        m_behaviorModuleInfo: vec![
            ModuleInfo { class: ActiveBody::NUMBER, data: body, ..Default::default() },
            ModuleInfo { class: AIUpdateInterface::NUMBER, data: ai, ..Default::default() },
            ModuleInfo { class: PhysicsBehavior::NUMBER, data: physics, ..Default::default() },
            ModuleInfo { class: classes::DESTROY_DIE, data: die, ..Default::default() },
        ],
        ..Default::default()
    };
    let tank = key(&mut rules, b"Tank");
    let tank = rules.TheThingFactory.put(tank, template, false);
    rules.isLoaded = true;
    let mut w = logic::begin(Order::Fast(1), 1, Arc::new(rules), 2, Arc::new(Threads::new(threads)));
    let teams = [0, 1].map(|player| w[w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam.unwrap());
    let tanks = [(0, 0.0), (0, 20.0), (1, 200.0)].map(|(player, y)| {
        let it = w.now_nobody(|w| TheThingFactory_newObject(w, tank, Some(teams[player])));
        w.now(it, |w| setPosition(w, &Coord3D { x: 0.0, y, z: 0.0 }));
        it
    });
    (w, tanks.to_vec())
}

#[test]
fn who_is_told_to_cheer_cheers_for_three_seconds() {
    let (mut w, tanks) = scene(1, None);
    select(&mut w, 0, &[tanks[0], tanks[1]]);
    order(&mut w, 0, GameMessage_Type::MSG_DO_CHEER, &[]);
    let cheers = |w: &World| [0, 1, 2].map(|it| w[tanks[it]].m_modelCondition.test(ModelConditionFlagType::MODELCONDITION_SPECIAL_CHEERING));
    assert_eq!(cheers(&w), [true, true, false]);
}

#[test]
fn who_is_selected_and_is_ones_own_drives_there() {
    let (mut w, tanks) = scene(1, None);
    select(&mut w, 0, &[tanks[0], tanks[2]]);
    order(&mut w, 0, GameMessage_Type::MSG_DO_MOVETO, &[location(100.0, 0.0)]);
    (0..100).for_each(|_| logic::update(&mut w));
    assert!((x(&w, tanks[0]) - 100.0).abs() < 1.0, "{}", x(&w, tanks[0]));
    assert_eq!([x(&w, tanks[1]), x(&w, tanks[2])], [0.0, 0.0]);

    order(&mut w, 0, GameMessage_Type::MSG_DO_MOVETO, &[location(0.0, 0.0)]);
    (0..30).for_each(|_| logic::update(&mut w));
    order(&mut w, 0, GameMessage_Type::MSG_DO_STOP, &[]);
    let there = x(&w, tanks[0]);
    (0..30).for_each(|_| logic::update(&mut w));
    assert!(there > 1.0 && there < 99.0 && x(&w, tanks[0]) == there);
}

/// After a number key the window says nothing more: the order that follows is for the squad and not for whoever was selected before.
#[test]
fn a_number_key_selects_its_squad() {
    use GameMessage_Type as T;
    let (mut w, tanks) = scene(1, None);
    let selected = |w: &World| w[w.the::<PlayerList>().getNthPlayer(0)].m_currentSelection.iter().map(|id| id.0 as u32).collect::<Vec<_>>();
    let number = |w: &World, at: usize| w.number(tanks[at]);
    let (one, other) = (number(&w, 0), number(&w, 1));
    order(&mut w, 0, T::MSG_CREATE_TEAM1, &[word(other)]);
    select(&mut w, 0, &tanks[..1]);
    order(&mut w, 0, T::MSG_SELECT_TEAM1, &[]);
    order(&mut w, 0, T::MSG_DO_MOVETO, &[location(100.0, 20.0)]);
    (0..100).for_each(|_| logic::update(&mut w));
    assert!(x(&w, tanks[0]) == 0.0 && (x(&w, tanks[1]) - 100.0).abs() < 1.0);

    // Who gets another number loses the one that he had.
    order(&mut w, 0, T::MSG_CREATE_TEAM2, &[word(one), word(other)]);
    order(&mut w, 0, T::MSG_SELECT_TEAM1, &[]);
    assert_eq!(selected(&w), []);
    order(&mut w, 0, T::MSG_ADD_TEAM2, &[]);
    assert_eq!(selected(&w), [one, other]);
    order(&mut w, 0, T::MSG_REMOVE_FROM_SELECTED_GROUP, &[word(one)]);
    assert_eq!(selected(&w), [other]);
    // His selection is his own, and lies in a saved game with him.
    select(&mut w, 1, &tanks[2..]);
    assert_eq!(selected(&w), [other]);

    w.now_nobody(|w| TheGameLogic_destroyObject(w, tanks[1]));
    logic::update(&mut w);
    order(&mut w, 0, T::MSG_SELECT_TEAM2, &[]);
    assert_eq!(selected(&w), [one])
}

/// The same one a thousand times in an order, or a squad called up again and again beside what is chosen: each order looks at all of it, and all of it is in the state.
/// Two seats, one army: each sends whom he has chosen himself, and each has his own number keys. Who is gone goes from both.
#[test]
fn of_two_who_lead_an_army_each_has_a_choice_of_his_own() {
    use GameMessage_Type as T;
    orders::fill();
    let (mut w, tanks) = scene(1, None);
    let give = |w: &mut World, seat: u8, kind: T, arguments: &[Argument]| dispatchOf(w, &Message { kind, player: 0, arguments: arguments.to_vec() }, seat);
    let choose = |w: &mut World, seat: u8, who: Obj| {
        let id = word(w.number(who));
        give(w, seat, T::MSG_CREATE_SELECTED_GROUP, &[word(1), id]);
        give(w, seat, T::MSG_CREATE_TEAM0, &[id])
    };
    choose(&mut w, 0, tanks[0]);
    choose(&mut w, 1, tanks[1]);
    let from = [x(&w, tanks[0]), x(&w, tanks[1])];
    give(&mut w, 1, T::MSG_DO_MOVETO, &[location(400.0, 200.0)]);
    (0..30).for_each(|_| logic::update(&mut w));
    assert!(x(&w, tanks[0]) == from[0] && x(&w, tanks[1]) != from[1], "the second one's tank drives, and not that of the first");
    give(&mut w, 0, T::MSG_SELECT_TEAM0, &[]);
    give(&mut w, 1, T::MSG_SELECT_TEAM0, &[]);
    let player = w.the::<PlayerList>().getNthPlayer(0);
    let chosen = |w: &World| {
        [w[player].m_currentSelection.clone(), w[player].m_hands[0].m_currentSelection.clone()].map(|all| all.iter().map(|id| id.0 as u32).collect::<Vec<_>>())
    };
    assert_eq!(chosen(&w), [vec![w.number(tanks[0])], vec![w.number(tanks[1])]]);
    w.now(tanks[1], |w| GameLogic_deselectObject(w, tanks[1]));
    assert_eq!(chosen(&w), [vec![w.number(tanks[0])], vec![]])
}

#[test]
fn nobody_holds_more_than_there_is_however_often_he_chooses_it() {
    use GameMessage_Type as T;
    let (mut w, tanks) = scene(1, None);
    let selected = |w: &World| w[w.the::<PlayerList>().getNthPlayer(0)].m_currentSelection.iter().map(|id| id.0 as u32).collect::<Vec<_>>();
    let [one, other, third] = [0, 1, 2].map(|at| w.number(tanks[at]));
    order(&mut w, 0, T::MSG_CREATE_TEAM1, &[word(other), word(one), word(other)].repeat(1000));
    order(&mut w, 0, T::MSG_SELECT_TEAM1, &[]);
    assert_eq!(selected(&w), [one, other]);
    (0..1000).for_each(|_| order(&mut w, 0, T::MSG_ADD_TEAM1, &[]));
    order(&mut w, 0, T::MSG_DO_STOP, &[]);
    assert_eq!(selected(&w), [one, other]);
    for _ in 0..10 {
        order(&mut w, 0, T::MSG_CREATE_SELECTED_GROUP, &[&[word(0)][..], &[word(third), word(one)].repeat(1000)].concat())
    }
    order(&mut w, 0, T::MSG_DO_MOVETO, &[location(100.0, 0.0)]);
    assert_eq!(selected(&w), [other, third, one]);
    (0..100).for_each(|_| logic::update(&mut w));
    assert!([0, 1].map(|at| x(&w, tanks[at]) > 50.0) == [true, true] && x(&w, tanks[2]) == 0.0);
    order(&mut w, 0, T::MSG_REMOVE_FROM_SELECTED_GROUP, &[word(third), word(99), word(other)].repeat(1000));
    assert_eq!(selected(&w), [one])
}

/// Where one machine plays the match for all nobody has an enemy followed into the dark: who guards him goes wherever he goes.
#[test]
fn nobody_guards_an_enemy_where_the_dark_is_dark() {
    for known in [false, true] {
        let (mut w, tanks) = sceneBy(Rules { known, ..Rules::default() }, 1, None);
        w.the_mut::<PlayerList>().setPlayerRelationship(0, 1, Relationship::ENEMIES);
        let goal = |w: &World, at: usize| word(w.number(tanks[at]));
        let isGuarding = |w: &World| w[w[tanks[0]].m_ai.unwrap()].m_stateMachine.m_currentState == AIStateType::AI_GUARD.0 as u32;
        select(&mut w, 0, &tanks[..1]);
        let of = goal(&w, 2);
        order(&mut w, 0, GameMessage_Type::MSG_DO_GUARD_OBJECT, &[of, word(0)]);
        assert_eq!(isGuarding(&w), !known);
        let of = goal(&w, 1);
        order(&mut w, 0, GameMessage_Type::MSG_DO_GUARD_OBJECT, &[of, word(0)]);
        assert!(isGuarding(&w))
    }
}

/// The button of hackers reaches all who are selected with them, and whoever is none stops.
#[test]
fn who_is_no_hacker_stops_at_the_button_of_hackers() {
    let (mut w, tanks) = scene(1, None);
    select(&mut w, 0, &tanks[..1]);
    order(&mut w, 0, GameMessage_Type::MSG_DO_MOVETO, &[location(100.0, 0.0)]);
    (0..30).for_each(|_| logic::update(&mut w));
    order(&mut w, 0, GameMessage_Type::MSG_INTERNET_HACK, &[]);
    (0..30).for_each(|_| logic::update(&mut w));
    let there = x(&w, tanks[0]);
    (0..30).for_each(|_| logic::update(&mut w));
    assert!(there > 1.0 && there < 99.0 && x(&w, tanks[0]) == there, "{there}, {}", x(&w, tanks[0]))
}

/// Civilians and the animals of a map have no KINDOF_SELECTABLE. The first of a selection is taken without being asked, but no order reaches it.
#[test]
fn who_cannot_be_chosen_obeys_nobody() {
    let (mut w, tanks) = scene(1, None);
    w[tanks[0]].m_isSelectable = false;
    select(&mut w, 0, &tanks[..1]);
    order(&mut w, 0, GameMessage_Type::MSG_DO_MOVETO, &[location(100.0, 0.0)]);
    (0..30).for_each(|_| logic::update(&mut w));
    assert_eq!(x(&w, tanks[0]), 0.0);

    w[tanks[0]].m_isSelectable = true;
    order(&mut w, 0, GameMessage_Type::MSG_DO_MOVETO, &[location(100.0, 0.0)]);
    (0..30).for_each(|_| logic::update(&mut w));
    assert!(x(&w, tanks[0]) > 1.0);
}

#[test]
fn he_comes_near_and_shoots_until_the_other_is_gone_with_any_number_of_threads() {
    // without a turret he turns himself
    for hasTurret in [false, true] {
        let games = [1, 3].map(|threads| shootDown(threads, hasTurret));
        assert_eq!(games[0], games[1])
    }
}
fn shootDown(threads: usize, hasTurret: bool) -> Vec<(&'static str, u64)> {
    let turret = TurretAIData { m_turretWeaponSlots: 1, m_turnRate: 0.2, ..Default::default() };
    let (mut w, tanks) = scene(threads, hasTurret.then_some(turret));
    select(&mut w, 0, &tanks[..2]);
    let victim = word(w.number(tanks[2]));
    order(&mut w, 0, GameMessage_Type::MSG_DO_ATTACK_OBJECT, &[victim]);
    let mut shots = 0;
    for _ in 0..300 {
        logic::update(&mut w);
        shots += std::mem::take(&mut w.the_mut::<Shown>().0).iter().filter(|(_, seen)| matches!(seen, Seen::Shot { .. })).count()
    }
    assert!(!w.isThere(tanks[2]) && w.isThere(tanks[0]) && shots >= 2, "{hasTurret}: {shots}");
    w.sums()
}

/// The button for a weapon locks it first, and nobody attacked while nobody could lock one.
#[test]
fn a_weapon_is_chosen_by_its_button_and_shoots() {
    let (mut w, tanks) = scene(1, None);
    select(&mut w, 0, &tanks[..2]);
    let victim = word(w.number(tanks[2]));
    order(&mut w, 0, GameMessage_Type::MSG_DO_WEAPON_AT_OBJECT, &[word(0), victim, word(0x7fffffff)]);
    (0..300).for_each(|_| logic::update(&mut w));
    assert!(!w.isThere(tanks[2]))
}

/// What only the page knows, and scripts wait for.
#[test]
fn scripts_hear_what_the_page_says() {
    use scripts::ScriptEngine;
    let mut w = logic::begin(Order::Fast(1), 1, Arc::new(Rules::default()), 2, Arc::new(Threads::new(1)));
    let mut say = |kind: i32, text: &str| {
        let mut bytes = text.as_bytes().to_vec();
        bytes.resize((bytes.len() / 16 + 1) * 16, 0);
        let word = |four: &[u8]| u32::from_le_bytes(four.try_into().unwrap());
        let arguments = bytes.chunks(16).map(|it| Argument([0, 4, 8, 12].map(|at| word(&it[at..at + 4])))).collect();
        dispatch(&mut w, &Message { kind: GameMessage_Type(kind), player: 0, arguments })
    };
    say(3001, "A film of more than sixteen letters");
    say(3003, "2 Some music");
    let scripts = w.the::<ScriptEngine>();
    assert_eq!(scripts.m_completedVideo, ["A film of more than sixteen letters"]);
    assert_eq!(scripts.m_musicTrack, ("Some music".into(), 2))
}
