//! A door that is opened in the middle of a game: on the second machine, or for those who watch later.

#![allow(clippy::unwrap_used)]

use door::Door;
use object::*;
use players::ObjectObjectUpgrades;
use seen::{KIND, wordsOf};
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

const THINGS: &str = "
Upgrade Rockets
  Type = OBJECT
End
Object Car
  KindOf = VEHICLE SELECTABLE
  Draw = W3DModelDraw Tag_1
  End
  Behavior = SubObjectsUpgrade Tag_2
    TriggeredBy = Rockets
    ShowSubObjects = LAUNCHER
  End
End
";

/// Two cars, and one of them has rockets on its roof by now.
fn game(order: Order) -> World {
    let mut rules = Rules::default();
    let mut text = THINGS.as_bytes().to_vec();
    INI::ready(&mut text);
    INI::new(&text, b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    let car = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(b"Car").unwrap());
    let upgrade = rules.TheUpgradeCenter.iter().next().unwrap().0;
    let mut w = logic::begin(order, 7, Arc::new(rules.finish(30)), 3, Arc::new(Threads::new(1)));
    let corner = |x: f32, z: f32| math::basetype::Coord3D { x, y: x, z };
    logic::newMap(&mut w, ground::TerrainLogic::field(math::basetype::Region3D { lo: corner(-400.0, 0.0), hi: corner(400.0, 1.0) }));
    let team = w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
    let [with, _without] = [0; 2].map(|_| w.now_nobody(|w| TheThingFactory_newObject(w, car, team)));
    w.now(with, |w| Object::giveUpgrade(w, with, upgrade));
    logic::update(&mut w);
    w
}

#[test]
fn whoever_comes_then_is_told_of_the_parts_that_upgrades_have_given_to_whom() {
    for order in [Order::Exact, Order::Fast(1)] {
        let mut w = game(order);
        let mut door = Door::new(&mut w);
        door.look(&mut w);
        let told: Vec<_> = door.world.lasting.iter().map(|(row, all)| (*row, all.iter().map(|it| (it.kind, it.more.clone())).collect::<Vec<_>>())).collect();
        assert_eq!(told, [(0, vec![(KIND::SUB_OBJECTS, [vec![1], wordsOf(b"LAUNCHER")].concat())])], "{order:?}")
    }
}
