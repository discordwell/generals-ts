//! What the door says of things that are made up here.

#![allow(clippy::unwrap_used)]

use door::Door;
use economy::{ProductionEntry, ProductionUpdate};
use enums::{ModelConditionFlagType, ObjectID};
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
Weapon Gun
  PrimaryDamage = 10
  AttackRange = 100
  ClipSize = 7
End
Object Tank
  KindOf = VEHICLE SELECTABLE CAN_ATTACK
  Draw = W3DTankDraw Tag_1
    ConditionState = NONE
      Model = Tank
    End
    ConditionState = TURRET_ROTATE
      Model = Turning
    End
  End
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Gun
  End
  Body = ActiveBody Tag_2
    MaxHealth = 300
    InitialHealth = 300
  End
  Behavior = AIUpdateInterface Tag_3
    Turret
      ControlledWeaponSlots = PRIMARY
      NaturalTurretAngle = 30
    End
    AltTurret
      NaturalTurretAngle = 60
    End
  End
End
Object Truck
  KindOf = VEHICLE SELECTABLE
  Draw = W3DTruckDraw Tag_1
    ConditionState = NONE
      Model = Truck
    End
  End
  Body = ActiveBody Tag_2
    MaxHealth = 220
    InitialHealth = 220
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Behavior = StealthUpdate Tag_4
    DisguisesAsTeam = Yes
    DisguiseTransitionTime = 100
    DisguiseRevealTransitionTime = 1000
  End
  Behavior = SubObjectsUpgrade Tag_5
    TriggeredBy = Rockets
    ShowSubObjects = BOMB
  End
End
Object House
  KindOf = STRUCTURE IMMOBILE
  Side = Desert
  DisplayName = OBJECT:House
  Draw = W3DModelDraw Tag_1
    ConditionState = NONE
      Model = House
    End
    ConditionState = DOOR_1_OPENING
      Model = Open
    End
  End
  Body = StructureBody Tag_2
    MaxHealth = 1000
    InitialHealth = 1000
  End
End
Object Front
  KindOf = STRUCTURE IMMOBILE FS_FAKE
  Side = Desert
  DisplayName = OBJECT:House
  Draw = W3DModelDraw Tag_1
    ConditionState = NONE
      Model = House
    End
  End
  Body = StructureBody Tag_2
    MaxHealth = 300
    InitialHealth = 300
  End
End
Object Ping
  KindOf = NO_COLLIDE IMMOBILE UNATTACKABLE INERT
  Draw = W3DDefaultDraw Tag_1
  End
End
Object Charge
  KindOf = MINE IMMOBILE
  Draw = W3DModelDraw Tag_1
    ConditionState = NONE
      Model = Charge
    End
  End
  Behavior = StealthUpdate Tag_2
    StealthDelay = 0
    InnateStealth = Yes
  End
End
Object Spy
  KindOf = INFANTRY
  Draw = W3DModelDraw Tag_1
    ConditionState = NONE
      Model = Spy
    End
  End
  Behavior = StealthUpdate Tag_2
    StealthDelay = 500
    InnateStealth = Yes
  End
End
PlayerTemplate Desert
  PlayableSide = Yes
  BeaconName = Beacon
End
Object Beacon
  KindOf = IMMOBILE ALWAYS_VISIBLE
  Draw = W3DModelDraw Tag_1
    ConditionState = NONE
      Model = Beacon
    End
  End
End
Object Wreck
  KindOf = IMMOBILE NO_COLLIDE HULK
  Draw = W3DModelDraw Tag_1
    ConditionState = NONE
      Model = Wreck
    End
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

/// A mine hides in the step behind the one in which it is laid. Whoever looks there is not told of it in between either: a program would keep the place for the whole match. Who needs a while to hide is seen until then.
#[test]
fn who_hides_at_once_is_told_to_no_stranger_in_the_step_of_his_birth() {
    for order in [Order::Exact, Order::Fast(1)] {
        let (mut w, cars) = game(order, &["Car"]);
        w.now_nobody(|w| (1..3).for_each(|player| PartitionManager_revealMapForPlayerPermanently(w, player)));
        logic::update(&mut w);
        let mut door = Door::new(&mut w);
        door.look(&mut w);
        let born = ["Charge", "Spy"].map(|name| {
            let rules = w.rules::<Rules>();
            let template = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name.as_bytes()).unwrap());
            let team = w[cars[0]].m_team;
            w.now_nobody(|w| TheThingFactory_newObject(w, template, team))
        });
        let mut seen = Vec::new();
        for _ in 0..40 {
            door.look(&mut w);
            seen.push(born.map(|it| {
                let id = w.number(it);
                let row = door.world.things.iter().position(|row| row.id == id).unwrap();
                [1, 2].map(|player| door.world.seenBy[row] >> player & 1 == 1)
            }));
            logic::update(&mut w)
        }
        seen.dedup();
        assert_eq!(seen, [[[true, false], [true, true]], [[true, false], [true, false]]], "{order:?}")
    }
}

/// A wreck wears what the one wore that it was, also for somebody who comes back and is told what he had seen before.
#[test]
fn a_wreck_in_the_fog_is_remembered_as_it_was_seen() {
    let (mut w, all) = game(Order::Fast(1), &["Car", "Wreck"]);
    Door::keepMemories(&mut w);
    let (car, wreck) = (ObjectID(w.number(all[0]) as i32), all[1]);
    w[wreck].m_producerID = car;
    w.now_nobody(|w| PartitionManager_revealMapForPlayerPermanently(w, 2));
    let mut door = Door::new(&mut w);
    let mut outfits = |w: &mut World| {
        (0..3).for_each(|_| logic::update(w));
        door.look(w);
        let id = w.number(wreck);
        let of = |world: &seen::World| world.things.iter().find(|row| row.id == id).map(|row| row.seemsOutfit);
        (of(&door.world), of(&door.memories(w, 2)), door.outfits.outfit(car))
    };
    let (seen, _, maker) = outfits(&mut w);
    assert_eq!(seen, Some(maker));
    w.now_nobody(|w| PartitionManager_undoRevealMapForPlayerPermanently(w, 2));
    assert_eq!(outfits(&mut w).1, Some(maker));
}

/// Where somebody wants to meet his friends the others do not read, and their pages show nothing there, as in the original.
#[test]
fn a_beacon_is_known_to_its_own_side_alone() {
    let (mut w, all) = game(Order::Fast(1), &["Beacon", "Car"]);
    w.now_nobody(|w| (1..3).for_each(|player| PartitionManager_revealMapForPlayerPermanently(w, player)));
    logic::update(&mut w);
    let mut door = Door::new(&mut w);
    door.look(&mut w);
    let seen = [all[0], all[1]].map(|it| {
        let row = door.world.things.iter().position(|row| row.id == w.number(it)).unwrap();
        [1, 2].map(|player| door.world.seenBy[row] >> player & 1 == 1)
    });
    assert_eq!(seen, [[true, false], [true, true]]);
    // What goes on with it the others do not hear of either, whether somebody looks behind this step or only behind the next one.
    for isBetween in [false, true] {
        w.now_nobody(|w| {
            for it in &all {
                let who = ObjectID(w.number(*it) as i32);
                let pos = *w[*it].getPosition();
                show(w, Audience::Thing, Seen::Sound { name: AsciiString::from("Hum"), who, pos, owner: 1 })
            }
        });
        if isBetween {
            door.listen(&mut w)
        }
        door.look(&mut w);
        let sounds: Vec<_> = door.world.events.iter().filter(|event| event.kind == KIND::SOUND).collect();
        assert_eq!(
            sounds.iter().map(|event| [1, 2].map(|player| door.world.isHeard(event, player))).collect::<Vec<_>>(),
            [[true, false], [true, true]],
            "{isBetween}"
        )
    }
}

/// The row in which this player is told of a thing, but for its place on the map and its outfit, which are never the same, the notes about it that he may read, and what goes on with it that he hears of when he meets it
fn told(door: &Door, w: &World, it: Obj, player: u8) -> (Vec<i32>, Vec<(u8, Vec<i32>)>, Vec<u8>) {
    let world = &door.world;
    let row = world.things.iter().position(|row| row.id == w.number(it)).unwrap();
    assert!(seen::has(world.seenBy[row], player), "player {player} sees it: {:?}, {:?}", world.things[row], world.cellsOf(&world.things[row]));
    let notes = world.notes.iter().filter(|note| note.about == seen::About::Thing(row as u32) && world.mayRead(note, player));
    let lasting = world.lasting.iter().filter(|(of, _)| *of == row as u32).flat_map(|(_, all)| all).filter(|event| world.isHeard(event, player));
    (
        seen::rowOf(world, row, player, 0)[seen::F::HIGH..seen::F::OUTFIT].to_vec(),
        notes.map(|note| (note.kind, note.words.clone())).collect(),
        lasting.map(|event| event.kind).collect(),
    )
}

/// Whoever reads letters with a program knows no more than whoever looks: a bomb in disguise is told as what it pretends to be, to whom it gives for its owner and to everybody else.
#[test]
fn who_pretends_is_told_as_a_true_one() {
    for order in [Order::Exact, Order::Fast(1)] {
        let (mut w, all) = game(order, &["Truck", "Tank", "Tank"]);
        let [truck, own, other] = all[..] else { unreachable!() };
        w.now_nobody(|w| {
            (1..3).for_each(|player| PartitionManager_revealMapForPlayerPermanently(w, player));
            let team = w[w.the::<PlayerList>().getNthPlayer(2)].m_defaultTeam;
            (1..3).for_each(|i| Object_setTeam(w, all[i], team));
            StealthUpdate_disguiseAsObject(w, truck, own)
        });
        let upgrade = w.rules::<Rules>().TheUpgradeCenter.iter().next().unwrap().0;
        w.now(truck, |w| Object::giveUpgrade(w, truck, upgrade));
        let mut door = Door::new(&mut w);
        (0..10).for_each(|_| logic::update(&mut w));
        door.look(&mut w);
        assert!(w[w[truck].m_stealth.unwrap()].m_disguised, "{order:?}");
        // To player 2, whose tank it seems to be
        assert_eq!(told(&door, &w, truck, 2), told(&door, &w, own, 2), "{order:?}");
        // What only says what somebody is at goes to his own side, and to others what his picture shows.
        for condition in [ModelConditionFlagType::MODELCONDITION_RELOADING_A, ModelConditionFlagType::MODELCONDITION_TURRET_ROTATE] {
            let before = [told(&door, &w, other, 1), told(&door, &w, other, 2)];
            w[other].m_modelCondition.set(condition, true);
            logic::update(&mut w);
            door.look(&mut w);
            let isOther = [1, 2].map(|player| told(&door, &w, other, player) != before[player as usize - 1]);
            assert_eq!(isOther, [condition == ModelConditionFlagType::MODELCONDITION_TURRET_ROTATE, true], "{order:?}")
        }
        // Somebody finds him out. Until the picture is another one he is told as before, and then he is the truck of player 1: for the half of a second in between the engine no longer knows what he looked like.
        w.now_nobody(|w| StealthUpdate_markAsDetected(w, truck, 90));
        let mut told = Vec::new();
        for _ in 0..40 {
            logic::update(&mut w);
            door.look(&mut w);
            let row = door.world.things.iter().find(|row| row.id == w.number(truck)).unwrap();
            // By the same outfit one would know him again.
            told.push((w[w[truck].m_stealth.unwrap()].m_disguised, row.seemsOwner, row.seemsLook == row.look && row.seemsOutfit == row.outfit))
        }
        told.dedup();
        assert_eq!(told, [(true, 2, false), (false, 1, true)], "{order:?}")
    }
}

/// A bomb may also look like a tank of its own side. Its player hears once of each thing what its buttons ask: a letter that said it twice could not be read by his page.
#[test]
fn who_pretends_to_be_one_of_his_own_is_told_once() {
    let (mut w, all) = game(Order::Fast(1), &["Truck", "Tank"]);
    w.now_nobody(|w| {
        PartitionManager_revealMapForPlayerPermanently(w, 1);
        StealthUpdate_disguiseAsObject(w, all[0], all[1])
    });
    let mut door = Door::new(&mut w);
    (0..10).for_each(|_| logic::update(&mut w));
    door.look(&mut w);
    assert!(w[w[all[0]].m_stealth.unwrap()].m_disguised);
    let kinds: Vec<u8> = told(&door, &w, all[0], 1).1.into_iter().map(|(kind, _)| kind).collect();
    let mut once = kinds.clone();
    once.sort();
    once.dedup();
    assert!(once.contains(&seen::NOTE::STATE) && once.len() == kinds.len(), "{kinds:?}")
}

/// The button of an upgrade goes out on a guest's page for whoever has it. It stayed lit, since nobody told him which of its modules have had theirs.
#[test]
fn his_own_know_which_upgrades_they_have() {
    let (mut w, cars) = game(Order::Fast(1), &["Car", "Car"]);
    let upgrade = w.rules::<Rules>().TheUpgradeCenter.iter().next().unwrap().0;
    w.now(cars[0], |w| {
        PartitionManager_revealMapForPlayerPermanently(w, 2);
        Object::giveUpgrade(w, cars[0], upgrade)
    });
    logic::update(&mut w);
    let mut door = Door::new(&mut w);
    door.look(&mut w);
    let more = |car: Obj, player: u8| told(&door, &w, car, player).1.into_iter().find(|(kind, _)| *kind == seen::NOTE::MORE).map(|(_, words)| words);
    assert_eq!([more(cars[0], 1), more(cars[1], 1)], [1, 0].map(|upgrade| Some(vec![16, 0, 0, 0, upgrade, 0, 0, 0, 0, 0])));
    assert_eq!(more(cars[0], 2), None)
}

/// The same for somebody who is on neither side, and for a house that is only a front.
#[test]
fn a_third_one_cannot_tell_them_apart_either() {
    let (mut w, all) = game(Order::Fast(1), &["Truck", "Tank", "House", "Front"]);
    w.now_nobody(|w| {
        PartitionManager_revealMapForPlayerPermanently(w, 2);
        StealthUpdate_disguiseAsObject(w, all[0], all[1])
    });
    let mut door = Door::new(&mut w);
    (0..10).for_each(|_| logic::update(&mut w));
    door.look(&mut w);
    assert_eq!(told(&door, &w, all[0], 2), told(&door, &w, all[1], 2));
    assert_eq!(told(&door, &w, all[2], 2), told(&door, &w, all[3], 2));
    // Its own side knows.
    assert!(told(&door, &w, all[0], 1) != told(&door, &w, all[1], 1) && told(&door, &w, all[2], 1) != told(&door, &w, all[3], 1))
}

/// Marks at a barrel are there for everybody, in three steps and never as a number. That somebody has just come out of a tunnel would tell an enemy of the tunnel. And no sum knows of either: a picture throws nobody out of a room.
#[test]
fn what_somebody_has_been_through_is_told_to_others_as_far_as_they_see_it_and_to_no_sum() {
    for order in [Order::Exact, Order::Fast(1)] {
        let (mut w, all) = game(order, &["Tank", "Car", "Spy"]);
        let [tank, car, spy] = all[..] else { unreachable!() };
        w.now_nobody(|w| (1..3).for_each(|player| PartitionManager_revealMapForPlayerPermanently(w, player)));
        let mut door = Door::new(&mut w);
        let mut told = |w: &mut World| {
            door.look(w);
            let row = door.world.things.iter().position(|row| row.id == w.number(tank)).unwrap();
            [1, 2]
                .map(|player| seen::rowOf(&door.world, row, player, 0))
                .map(|row| (row[seen::F::LEVEL] >> 2, row[seen::F::MARKS] & seen::M::TUNNEL as i32 != 0))
        };
        assert_eq!(told(&mut w), [(0, false); 2]);
        let sums: Vec<u64> = (0..4).map(|share| w.sum_of_share(share, 4)).collect();
        w.now(tank, |w| {
            Stories::leftTunnel(w, tank);
            Stories::shot(w, tank, spy);
            (0..5).for_each(|_| Stories::shot(w, tank, car))
        });
        assert_eq!(told(&mut w), [(2, true), (2, false)], "{order:?}");
        w.now(tank, |w| {
            Stories::shot(w, tank, car);
            Stories::mark(w, tank, object::told::CRUSHED)
        });
        let now = (3 | object::told::CRUSHED) as i32;
        assert_eq!(told(&mut w), [(now, true), (now, false)]);
        assert_eq!(sums, (0..4).map(|share| w.sum_of_share(share, 4)).collect::<Vec<_>>());
        // Whoever comes late has it with the state.
        let mut state = Vec::new();
        xfer::State::put(w.the::<Stories>(), &mut state);
        w.put(Stories::default());
        assert_eq!(told(&mut w), [(0, false); 2]);
        xfer::State::take(w.the_mut::<Stories>(), &mut &state[..]).unwrap();
        assert_eq!(told(&mut w), [(now, true), (now, false)])
    }
}
