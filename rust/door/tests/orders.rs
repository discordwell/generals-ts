//! Orders as the crate `player` writes them, which knows nothing of the engine, are those that the engine reads.

use enums::GameMessage_Type as Type;
use object::{Rules, ThingTemplate};
use player::{Orders, kind};

#[test]
fn what_a_player_writes_the_engine_reads() {
    let mut rules = Rules::default();
    let key = rules.TheNameKeyGenerator.nameToKey(b"Hut");
    rules.TheThingFactory.put(key, ThingTemplate { m_templateID: 9, m_nameString: "Hut".into(), ..Default::default() }, false);
    let mut orders = Orders::default();
    orders.choose(&[4, 7]);
    orders.number(3, &[4]);
    orders.call(3);
    orders.goTo(10.0, 20.5);
    orders.attackTowards(1.0, 2.0);
    orders.attack(6);
    orders.shootAt(1.0, 2.0);
    orders.guard(1.0, 2.0);
    orders.stop();
    orders.dock(1);
    orders.enter(2);
    orders.leaveAll();
    orders.repair(3);
    orders.goOnBuilding(3);
    orders.build("Hut", 5.0, 6.0, 0.5);
    orders.train("Hut", 1);
    orders.sell();
    orders.gather(8, 1.0, 2.0);
    orders.hack();
    let wanted = [
        Type::MSG_CREATE_SELECTED_GROUP,
        Type(Type::MSG_CREATE_TEAM0.0 + 3),
        Type(Type::MSG_SELECT_TEAM0.0 + 3),
        Type::MSG_DO_MOVETO,
        Type::MSG_DO_ATTACKMOVETO,
        Type::MSG_DO_ATTACK_OBJECT,
        Type::MSG_DO_FORCE_ATTACK_GROUND,
        Type::MSG_DO_GUARD_POSITION,
        Type::MSG_DO_STOP,
        Type::MSG_DOCK,
        Type::MSG_ENTER,
        Type::MSG_EVACUATE,
        Type::MSG_DO_REPAIR,
        Type::MSG_RESUME_CONSTRUCTION,
        Type::MSG_DOZER_CONSTRUCT,
        Type::MSG_QUEUE_UNIT_CREATE,
        Type::MSG_SELL,
        Type::MSG_SET_RALLY_POINT,
        Type::MSG_INTERNET_HACK,
    ];
    // Names become the numbers of things: his name n is the thing 100 + n.
    let read: Vec<_> = orders
        .iter()
        .map(|bytes| orders::fromNames(&rules, 2, bytes, |name| if name == 0 { 0 } else { 99 + name }).unwrap_or_else(|| panic!("{bytes:?}")))
        .collect();
    assert_eq!(read.iter().map(|it| it.kind).collect::<Vec<_>>(), wanted);
    let words = |i: usize| read[i].arguments.iter().map(|it| it.integer()).collect::<Vec<_>>();
    assert_eq!((words(0), words(1), words(5), words(10)), (vec![1, 104, 107], vec![104], vec![106], vec![0, 102]));
    assert_eq!((read[3].arguments[0].location().x, read[3].arguments[0].location().y), (10.0, 20.5));
    assert_eq!((words(14)[0], read[14].arguments[1].location().y, read[14].arguments[2].real()), (9, 6.0, 0.5));
    assert!(read.iter().all(|it| it.player == 2));
    assert_eq!((kind::QUEUE_UPGRADE, kind::PURCHASE_SCIENCE), (Type::MSG_QUEUE_UPGRADE.0, Type::MSG_PURCHASE_SCIENCE.0))
}
