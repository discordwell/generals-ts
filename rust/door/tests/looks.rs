//! What the door says of things that are made up here.

#![allow(clippy::unwrap_used)]

use door::Door;
use economy::{ProductionEntry, ProductionUpdate};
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
Object Ping
  KindOf = NO_COLLIDE IMMOBILE UNATTACKABLE INERT
  Draw = W3DDefaultDraw Tag_1
  End
End
Object Trap
  KindOf = BOOBY_TRAP NO_COLLIDE MINE
End
Object Factory
  KindOf = STRUCTURE IMMOBILE
  Draw = W3DModelDraw Tag_1
  End
  Behavior = ProductionUpdate Tag_2
  End
End
";

/// With these things, all of one player
fn game(order: Order, names: &[&str]) -> (World, Vec<Obj>) {
    let mut rules = Rules::default();
    let mut text = THINGS.as_bytes().to_vec();
    INI::ready(&mut text);
    INI::new(&text, b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    let templates: Vec<_> = names.iter().map(|name| rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name.as_bytes()).unwrap())).collect();
    let mut w = logic::begin(order, 7, Arc::new(rules.finish(30)), 3, Arc::new(Threads::new(1)));
    let corner = |x: f32, z: f32| math::basetype::Coord3D { x, y: x, z };
    logic::newMap(&mut w, ground::TerrainLogic::field(math::basetype::Region3D { lo: corner(-400.0, 0.0), hi: corner(400.0, 1.0) }));
    let team = w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
    let all = templates.into_iter().map(|it| w.now_nobody(|w| TheThingFactory_newObject(w, it, team))).collect();
    (w, all)
}

/// On the second machine, or for those who watch later: a door that is opened in the middle of a game
#[test]
fn whoever_comes_then_is_told_of_the_parts_that_upgrades_have_given_to_whom() {
    for order in [Order::Exact, Order::Fast(1)] {
        let (mut w, cars) = game(order, &["Car", "Car"]);
        let upgrade = w.rules::<Rules>().TheUpgradeCenter.iter().next().unwrap().0;
        w.now(cars[0], |w| Object::giveUpgrade(w, cars[0], upgrade));
        logic::update(&mut w);
        let mut door = Door::new(&mut w);
        door.look(&mut w);
        let told: Vec<_> = door.world.lasting.iter().map(|(row, all)| (*row, all.iter().map(|it| (it.kind, it.more.clone())).collect::<Vec<_>>())).collect();
        assert_eq!(told, [(0, vec![(KIND::SUB_OBJECTS, [vec![1], wordsOf(b"LAUNCHER")].concat())])], "{order:?}")
    }
}

/// Whoever plays behind the door asks by it whether a factory has something to do. What stands still is only looked at when its sign is another one.
#[test]
fn how_far_a_factory_is_goes_on() {
    let (mut w, _) = game(Order::Fast(1), &["Factory"]);
    let production = w.all::<ProductionUpdate>().next().unwrap();
    let mut door = Door::new(&mut w);
    let mut told = |w: &mut World| {
        // Nobody sees it here, so it may take some looks.
        (0..20).for_each(|_| door.look(w));
        door.world.things[0].progress
    };
    assert_eq!(told(&mut w), 0);
    w[production].m_productionQueue.push(ProductionEntry { m_percentComplete: 10.0, ..Default::default() });
    assert_eq!(told(&mut w), 11);
    w[production].m_productionQueue[0].m_percentComplete = 60.0;
    assert_eq!(told(&mut w), 61);
    w[production].m_productionQueue.clear();
    assert_eq!(told(&mut w), 0)
}

/// A scan from above names the place where somebody looks, another one the place where a strike will fall, and a trap sits in a house: a person sees none of them, and a letter that named them would give them away.
#[test]
fn what_draws_nothing_is_known_to_its_own_side_alone() {
    let (mut w, all) = game(Order::Fast(1), &["Ping", "Trap", "Car"]);
    w.now_nobody(|w| (1..3).for_each(|player| PartitionManager_revealMapForPlayerPermanently(w, player)));
    logic::update(&mut w);
    let mut door = Door::new(&mut w);
    for _ in 0..3 {
        door.look(&mut w);
        let seen = |it: Obj| {
            let id = w.number(it);
            let row = door.world.things.iter().position(|row| row.id == id).unwrap();
            [1, 2].map(|player| door.world.seenBy[row] >> player & 1 == 1)
        };
        assert_eq!([seen(all[0]), seen(all[1]), seen(all[2])], [[true, false], [true, false], [true, true]]);
        logic::update(&mut w)
    }
}
