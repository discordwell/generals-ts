//! What the page is told of, and when: rows are compared with what it knows, without a page.

#![allow(clippy::unwrap_used)]

#[path = "../../logic/tests/field/mod.rs"]
#[allow(dead_code)]
mod field;

use crate::eyes::{Eyes, FORGOTTEN};
use crate::lent::Lent;
use crate::twins::{Twins, text};
use ai::AIUpdateInterfaceMembers;
use draw::format::{Unit, rows, words};
use enums::*;
use field::*;
use math::basetype::Coord3D;
use object::*;
use powers::StickyBombUpdate;
use world::{Order, World};

const THINGS: &str = "
GameData
  UnitDamagedThreshold = 0.5
  UnitReallyDamagedThreshold = 0.1
End
Locomotor Legs
  Surfaces = GROUND
  Speed = 40
  TurnRate = 360
  Acceleration = 300
  Braking = 300
  Appearance = TWO_LEGS
  StickToGround = Yes
End
Object Soldier
  KindOf = INFANTRY SELECTABLE
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior Tag_2
    Mass = 5
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Locomotor = SET_NORMAL Legs
  Geometry = CYLINDER
  GeometryMajorRadius = 3
  GeometryHeight = 10
End
Object Outpost
  KindOf = VEHICLE SELECTABLE REVEALS_ENEMY_PATHS
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Geometry = CYLINDER
  GeometryMajorRadius = 3
  GeometryHeight = 10
End
Object House
  KindOf = STRUCTURE IMMOBILE SELECTABLE
  Body = ActiveBody Tag_1
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Geometry = CYLINDER
  GeometryMajorRadius = 10
  GeometryHeight = 10
End
Object Truck
  KindOf = VEHICLE TRANSPORT
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = TransportContain Tag_2
    Slots = 5
    AllowInsideKindOf = INFANTRY
  End
  Behavior = AIUpdateInterface Tag_3
  End
  Geometry = CYLINDER
  GeometryMajorRadius = 5
  GeometryHeight = 10
End
Object Charge
  KindOf = NO_COLLIDE
  Behavior = LifetimeUpdate Tag_1
    MinLifetime = 10000
    MaxLifetime = 10000
  End
  Behavior = StickyBombUpdate Tag_2
  End
  Geometry = SPHERE
  GeometryMajorRadius = 1
End
Object Depot
  KindOf = STRUCTURE IMMOBILE
  Behavior = OCLUpdate Tag_1
    MinDelay = 20000
    MaxDelay = 20000
  End
  Geometry = CYLINDER
  GeometryMajorRadius = 10
End
Object Beam
  KindOf = NO_COLLIDE
  Draw = W3DLaserDraw Tag_1
    NumBeams = 1
  End
  Geometry = CYLINDER
  GeometryMajorRadius = 1
End
Object Wreck
  KindOf = IMMOBILE HULK
  Geometry = CYLINDER
  GeometryMajorRadius = 5
End
Object Shell
  KindOf = PROJECTILE
  Body = ActiveBody Tag_1
    MaxHealth = 1
    InitialHealth = 1
  End
  Geometry = SPHERE
  GeometryMajorRadius = 1
End
FXList Loud
  LightPulse
    Radius = 30
  End
  Sound
    Name = Bang
  End
End
FXList Silent
  LightPulse
    Radius = 30
  End
End
Weapon Cannon
  AttackRange = 100
  FireFX = Loud
End
Weapon Lamp
  AttackRange = 100
  FireFX = Silent
End
";

fn walk(f: &mut Field, who: Obj, x: f32, y: f32) {
    f.w.now(who, |w| {
        let ai = w.mine(w[who].m_ai.unwrap());
        AIUpdateInterface::aiMoveToPosition(w, ai, &Coord3D { x, y, z: 0.0 }, CommandSourceType::CMD_FROM_PLAYER)
    })
}
fn look(twins: &mut Twins, lo: [f32; 2], hi: [f32; 2], chosen: &[u32]) {
    // What is in the picture lies so far within the box.
    let (lo, hi) = (lo.map(|it| it - 220.0), hi.map(|it| it + 220.0));
    let box_: Vec<u32> = [lo, hi].concat().into_iter().map(f32::to_bits).chain([0]).chain(chosen.iter().copied()).collect();
    twins.look_at(Eyes::read(&box_))
}
/// A frame of the page, and who was told of in it
fn frame(f: &mut Field, twins: &mut Twins) -> Vec<u32> {
    (0..f.steps / 30).for_each(|_| logic::update(&mut f.w));
    let mut to = Vec::new();
    twins.write(&mut f.w, &mut to, 1);
    twins.told_last()
}
fn is_known(w: &World, twins: &Twins, who: Obj) -> bool {
    twins.place_told(w, who) == Some([w[who].getPosition().x, w[who].getPosition().y])
}

#[test]
fn who_is_out_of_sight_is_told_of_now_and_then_and_whole_when_he_comes_into_it() {
    let mut f = field((FAST, 60, 1), THINGS);
    let (near, far, house) = (f.put(b"Soldier", 1, 100.0, 100.0), f.put(b"Soldier", 1, 1500.0, 1500.0), f.put(b"House", 2, 1600.0, 1700.0));
    let mut twins = Twins::default();
    look(&mut twins, [0.0; 2], [400.0; 2], &[]);
    let all = [near, far, house].map(|it| f.w.number(it));
    // All of them are new.
    assert_eq!(frame(&mut f, &mut twins), all);
    walk(&mut f, near, 300.0, 300.0);
    walk(&mut f, far, 1000.0, 1000.0);
    let (mut told, mut late) = (0, 0);
    for _ in 0..64 {
        let who = frame(&mut f, &mut twins);
        assert!(is_known(&f.w, &twins, near) && who.contains(&all[0]));
        told += who.contains(&all[1]) as u32;
        late += !is_known(&f.w, &twins, far) as u32
    }
    assert!(told == 4 && late > 50, "told {told} times of 64, {late} times too late");

    // The camera goes there between two frames.
    (0..3).for_each(|_| drop(frame(&mut f, &mut twins)));
    look(&mut twins, [900.0; 2], [1800.0; 2], &[]);
    twins.near(&mut f.w, &mut Vec::new());
    assert!(is_known(&f.w, &twins, far));
    assert!(frame(&mut f, &mut twins).contains(&all[1]));
    // The one whom it has left sleeps from now on, but where he is not seen any more.
    assert!(frame(&mut f, &mut twins).len() == 1)
}

/// A script gives a building that stands still a colour of its own.
#[test]
fn a_colour_of_his_own_is_told_once_and_its_end_too() {
    let mut f = field((Order::Exact, 30, 1), THINGS);
    let house = f.put(b"House", 2, 200.0, 200.0);
    let (mut twins, number) = (Twins::default(), f.w.number(house));
    (0..3).for_each(|_| drop(frame(&mut f, &mut twins)));
    for color in [0, -16776961, -16776961, 0, 0] {
        let isNew = f.w[house].m_indicatorColor != color;
        f.w[house].m_indicatorColor = color;
        assert_eq!(frame(&mut f, &mut twins).contains(&number), isNew, "{color}")
    }
}

/// Else the bar counts the time until the next supplies from a number that is none, nobody sees when a charge goes off, and who goes in a formation has no F beside him.
#[test]
fn a_drop_zone_says_its_time_a_charge_whom_it_is_on_and_a_formation_its_number() {
    for steps in [30, 60] {
        let mut f = field((FAST, steps, 1), THINGS);
        let [man, charge, depot] = [&b"Soldier"[..], b"Charge", b"Depot"].map(|what| f.put(what, 1, 100.0, 100.0));
        let (mut twins, on) = (Twins::default(), f.w.number(man));
        frame(&mut f, &mut twins);
        assert!(twins.more_told(&f.w, man).is_empty());
        f.w.now(man, |w| {
            let bomb = w[charge].m_behaviors.iter().find_map(|module| module.down::<StickyBombUpdate>()).unwrap();
            StickyBombUpdate::initStickyBomb(w, bomb, Some(man), Some(man), None);
            w[man].m_formationID = FormationID(7)
        });
        frame(&mut f, &mut twins);
        // In frames of the page, of which a second has 30.
        let [[bomb, whom, dies], [timer, next, since]] = [charge, depot].map(|it| <[u32; 3]>::try_from(twins.more_told(&f.w, it)).unwrap());
        assert_eq!((bomb, whom, timer, next - since), (512, on, 1024, 600), "{steps}");
        assert!((298..=302).contains(&dies), "{dies} of {steps}");
        assert_eq!(twins.more_told(&f.w, man), [2048, 7])
    }
}

/// Else the page draws no lines while Alt is held.
#[test]
fn the_way_of_who_is_chosen_is_told_point_by_point_and_an_enemy_s_goal_to_an_outpost_alone() {
    let mut f = field((FAST, 30, 1), THINGS);
    let (own, post, foe) = (f.put(b"Soldier", 1, 100.0, 100.0), f.put(b"Outpost", 1, 200.0, 100.0), f.put(b"Soldier", 2, 300.0, 100.0));
    let mut twins = Twins::default();
    twins.sit(1);
    let all = [own, post, foe].map(|it| f.w.number(it));
    let way = |twins: &Twins, f: &Field, who: Obj| -> Option<(bool, Vec<[f32; 2]>)> {
        let more = twins.more_told(&f.w, who);
        let [isWay, count, places @ ..] = more.get(1..)? else { return None };
        assert!(places.len() == 3 * *count as usize);
        Some((*isWay == 1, places.chunks(3).map(|at| [at[0], at[1]].map(f32::from_bits)).collect()))
    };
    for x in [140.0, 180.0, 260.0] {
        f.w.now(own, |w| {
            let ai = w.mine(w[own].m_ai.unwrap());
            AIUpdateInterface::aiFollowPathAppend(w, ai, &Coord3D { x, y: 100.0, z: 0.0 }, CommandSourceType::CMD_FROM_PLAYER)
        });
    }
    walk(&mut f, foe, 300.0, 300.0);
    look(&mut twins, [0.0; 2], [400.0; 2], &[]);
    frame(&mut f, &mut twins);
    assert_eq!(way(&twins, &f, own), None);
    look(&mut twins, [0.0; 2], [400.0; 2], &[all[0], all[2]]);
    frame(&mut f, &mut twins);
    assert_eq!(way(&twins, &f, own), Some((true, vec![[140.0, 100.0], [180.0, 100.0], [260.0, 100.0]])));
    assert_eq!(way(&twins, &f, foe), None);
    look(&mut twins, [0.0; 2], [400.0; 2], &[all[0], all[1], all[2]]);
    (0..45).for_each(|_| drop(frame(&mut f, &mut twins)));
    assert_eq!(way(&twins, &f, own), Some((true, vec![[180.0, 100.0], [260.0, 100.0]])));
    assert_eq!(way(&twins, &f, foe), Some((false, vec![[300.0, 300.0]])));
    (0..200).for_each(|_| drop(frame(&mut f, &mut twins)));
    assert_eq!(way(&twins, &f, own), None)
}

#[test]
fn who_is_beside_the_picture_is_told_of_in_each_fourth_frame() {
    let mut f = field((FAST, 30, 1), THINGS);
    let man = f.put(b"Soldier", 1, 402.0, 200.0);
    let mut twins = Twins::default();
    look(&mut twins, [0.0; 2], [400.0; 2], &[]);
    frame(&mut f, &mut twins);
    walk(&mut f, man, 1500.0, 200.0);
    let told: usize = (0..20).map(|_| frame(&mut f, &mut twins).len()).sum();
    assert!(twins.is_awake(&f.w, man) && (4..=6).contains(&told), "told {told} times of 20");
    // The camera goes there between two frames.
    while is_known(&f.w, &twins, man) {
        frame(&mut f, &mut twins);
    }
    look(&mut twins, [400.0, 0.0], [1400.0, 400.0], &[]);
    twins.near(&mut f.w, &mut Vec::new());
    assert!(is_known(&f.w, &twins, man));
    (0..4).for_each(|_| {
        frame(&mut f, &mut twins);
        assert!(is_known(&f.w, &twins, man))
    })
}

#[test]
fn who_is_chosen_never_sleeps_and_neither_do_the_buildings_of_who_sits_there() {
    let mut f = field((FAST, 30, 1), THINGS);
    let (chosen, own, theirs) = (f.put(b"Soldier", 1, 1500.0, 1500.0), f.put(b"House", 1, 1600.0, 1700.0), f.put(b"House", 2, 1400.0, 1700.0));
    let mut twins = Twins::default();
    twins.sit(1);
    let number = f.w.number(chosen);
    look(&mut twins, [0.0; 2], [400.0; 2], &[number]);
    frame(&mut f, &mut twins);
    walk(&mut f, chosen, 1000.0, 1000.0);
    for _ in 0..20 {
        frame(&mut f, &mut twins);
        assert!(is_known(&f.w, &twins, chosen))
    }
    assert!(twins.is_awake(&f.w, own) && !twins.is_awake(&f.w, theirs))
}

/// From `at` on to both sides, as a page that leaves others out
fn see(twins: &mut Twins, at: f32) {
    let (lo, hi) = ((at - 220.0).to_bits(), (at + 620.0).to_bits());
    twins.look_at(Eyes::read(&[lo, lo, hi, hi, 2]))
}
fn far(f: &Field, twins: &Twins) -> Vec<u32> {
    let mut to = Vec::new();
    twins.far(&f.w, &mut to);
    to
}

#[test]
fn whoever_sits_in_something_far_away_has_a_twin_when_that_has_one() {
    let mut f = field((FAST, 30, 1), THINGS);
    // One man was there before what he sits in, and one came later.
    let (first, truck, second) = (f.put(b"Soldier", 2, 1500.0, 1500.0), f.put(b"Truck", 2, 1500.0, 1500.0), f.put(b"Soldier", 2, 1500.0, 1500.0));
    let (own, theirs) = (f.put(b"Soldier", 1, 1600.0, 1600.0), f.put(b"Truck", 2, 1600.0, 1600.0));
    for (man, truck) in [(first, truck), (second, truck), (own, theirs)] {
        f.w.now(truck, |w| ContainModuleInterface::addToContain(w, w[truck].m_contain.unwrap(), man))
    }
    let [first, truck, second, own, theirs] = [first, truck, second, own, theirs].map(|it| f.w.number(it));
    let mut twins = Twins::default();
    twins.sit(1);
    see(&mut twins, 0.0);
    // In the other one sits one of his own.
    assert_eq!(frame(&mut f, &mut twins), [own, theirs]);
    assert_eq!(far(&f, &twins)[0], 3);
    see(&mut twins, 1400.0);
    let told = frame(&mut f, &mut twins);
    assert!([first, truck, second].iter().all(|it| told.contains(it)), "{told:?}")
}

#[test]
fn a_unit_of_the_others_has_no_twin_until_it_is_seen_and_a_minute_later_none_again() {
    let mut f = field((FAST, 30, 1), THINGS);
    let (own, theirs, house) = (f.put(b"Soldier", 1, 1500.0, 1500.0), f.put(b"Soldier", 2, 1600.0, 1700.0), f.put(b"House", 2, 1400.0, 1700.0));
    let [own, theirs, house] = [own, theirs, house].map(|it| f.w.number(it));
    let mut twins = Twins::default();
    twins.sit(1);
    see(&mut twins, 0.0);
    assert_eq!(frame(&mut f, &mut twins), [own, house]);
    let all = far(&f, &twins);
    assert_eq!((all[0], all.len(), f32::from_bits(all[1]), f32::from_bits(all[2]), all[4]), (1, 9, 1600.0, 1700.0, 2));

    see(&mut twins, 1400.0);
    assert!(frame(&mut f, &mut twins).contains(&theirs));
    assert_eq!(far(&f, &twins), [0]);

    see(&mut twins, 0.0);
    let gone = |f: &mut Field, twins: &mut Twins| {
        logic::update(&mut f.w);
        let mut to = Vec::new();
        twins.write(&mut f.w, &mut to, 1);
        to[1..=to[0] as usize].to_vec()
    };
    let when: Vec<_> = (0..FORGOTTEN + 64).filter_map(|at| Some((at, gone(&mut f, &mut twins))).filter(|(_, who)| !who.is_empty())).collect();
    assert!(when.len() == 1 && when[0].0 > FORGOTTEN - 64 && when[0].1 == [theirs], "{when:?}");
    assert_eq!(far(&f, &twins)[0], 1);
    see(&mut twins, 1400.0);
    assert!(frame(&mut f, &mut twins).contains(&theirs))
}

#[test]
fn a_laser_and_a_wreck_far_away_are_not_told_of_but_a_laser_that_stands_nowhere_is() {
    let mut f = field((FAST, 30, 1), THINGS);
    let (beam, wreck, lost) = (f.put(b"Beam", 2, 1500.0, 1500.0), f.put(b"Wreck", 1, 1500.0, 1500.0), f.put(b"Beam", 2, 0.0, 0.0));
    let [beam, wreck, lost] = [beam, wreck, lost].map(|it| f.w.number(it));
    let mut twins = Twins::default();
    twins.sit(1);
    see(&mut twins, 400.0);
    f.w.now_nobody(|w| {
        let (laser, place) = (ObjectID(beam as i32), Coord3D::default());
        show(w, Audience::Thing, Seen::Laser { laser, from: laser, to: laser, start: place, end: place, bone: Default::default() })
    });
    assert_eq!(frame(&mut f, &mut twins), [lost]);
    assert_eq!(twins.held(), 1);
    see(&mut twins, 1400.0);
    let told = frame(&mut f, &mut twins);
    assert!(told.contains(&beam) && told.contains(&wreck), "{told:?}");
    assert_eq!(twins.held(), 0);
    // Once the page has it it is told of wherever one looks, and a wreck sleeps.
    see(&mut twins, 400.0);
    frame(&mut f, &mut twins);
    assert!(twins.is_awake(&f.w, f.w.find(beam).unwrap()) && !twins.is_awake(&f.w, f.w.find(wreck).unwrap()))
}

#[test]
fn a_shell_far_away_is_told_of_when_it_comes_near_with_its_smoke() {
    let mut f = field((FAST, 60, 1), THINGS);
    let mut twins = Twins::default();
    look(&mut twins, [0.0; 2], [400.0; 2], &[]);
    let shell = f.put(b"Shell", 1, 1500.0, 1500.0);
    let (id, system) = (ObjectID(f.w.number(shell) as i32), f.w.rules::<Rules>().TheNameKeyGenerator.findKey(b"Shell").unwrap());
    f.w.now_nobody(|w| show(w, Audience::Thing, Seen::Smoke { system, who: id, pos: Coord3D::default(), slot: 0, isEndless: true }));
    assert_eq!(frame(&mut f, &mut twins), []);
    assert_eq!(twins.held(), 1);
    f.w.now_nobody(|w| setPosition(&mut w.be(shell), &Coord3D { x: 200.0, y: 200.0, z: 0.0 }));
    assert_eq!(frame(&mut f, &mut twins), [id.0 as u32]);
    assert_eq!(twins.held(), 0)
}

/// A tank that fires beside the picture, the storm of rockets across the map, and the tick while a house is captured were silent.
#[test]
fn what_is_not_in_the_picture_is_heard() {
    let mut f = field((FAST, 30, 1), THINGS);
    let [near, far, shell] = [(&b"Soldier"[..], 100.0), (b"Soldier", 1500.0), (b"Shell", 1500.0)].map(|(what, at)| f.put(what, 1, at, at));
    let mut twins = Twins::default();
    look(&mut twins, [0.0; 2], [400.0; 2], &[]);
    let [loud, silent] = [&b"Cannon"[..], b"Lamp"].map(|name| {
        let rules = f.w.rules::<Rules>();
        rules.TheWeaponStore.find(rules.TheNameKeyGenerator.findKey(name).unwrap())
    });
    (0..3).for_each(|_| drop(frame(&mut f, &mut twins)));
    let mut told = |who: Obj, weapon: Option<WeaponTemplateRef>| {
        let number = ObjectID(f.w.number(who) as i32);
        let seen = match weapon {
            Some(weapon) => {
                Seen::Shot { who: number, weapon, slot: WeaponSlotType::PRIMARY_WEAPON, barrel: 0, victim: ObjectID::INVALID_ID, pos: Coord3D::default() }
            }
            None => Seen::Flash { who: number, by: ObjectID::INVALID_ID },
        };
        twins.sift(&f.w, (Audience::Thing, seen)).map(|(_, seen)| seen)
    };
    for weapon in [loud, silent] {
        assert!(matches!(told(near, Some(weapon)), Some(Seen::Shot { .. })));
    }
    for who in [far, shell] {
        assert!(matches!(told(who, Some(loud)), Some(Seen::Effect { pos, .. }) if pos.x == 1500.0));
        assert!(told(who, Some(silent)).is_none());
    }
    assert!(matches!(told(far, None), Some(Seen::MiscSound { .. })))
}

/// A machine that is late plays several frames and then tells of all of them at once. Who has shot and died in between had no flash and no sound: he was gone when the page came to his shot.
#[test]
fn of_frames_that_were_not_told_nothing_is_lost() {
    let mut f = field((FAST, 60, 1), THINGS);
    let [near, far, mate] = [100.0, 1500.0, 120.0].map(|at| f.put(b"Soldier", 1, at, at));
    let ids = [near, far, mate].map(|it| f.w.number(it));
    let mut twins = Twins::default();
    look(&mut twins, [0.0; 2], [400.0; 2], &[]);
    (0..3).for_each(|_| drop(frame(&mut f, &mut twins)));
    let rules = f.w.rules::<Rules>();
    let weapon = rules.TheWeaponStore.find(rules.TheNameKeyGenerator.findKey(b"Cannon").unwrap());
    let shot = |who: u32| Seen::Shot {
        who: ObjectID(who as i32),
        weapon,
        slot: WeaponSlotType::PRIMARY_WEAPON,
        barrel: 0,
        victim: ObjectID::INVALID_ID,
        pos: Coord3D::default(),
    };
    for who in [near, far] {
        let number = f.w.number(who);
        f.w.now(who, |w| show(w, Audience::Thing, shot(number)));
    }
    twins.keep(&mut f.w);
    f.w.now_nobody(|w| [near, far, mate].into_iter().for_each(|it| TheGameLogic_destroyObject(w, it)));
    (0..4).for_each(|_| {
        logic::update(&mut f.w);
        twins.keep(&mut f.w)
    });
    assert!(ids.iter().all(|it| f.w.find::<Object>(*it).is_none()));
    let mut to = Vec::new();
    twins.write(&mut f.w, &mut to, 3);
    // Whoever has done nothing goes first, and the gunner behind his shot. Who was out of sight has become a sound at a place.
    let first = &to[1..1 + to[0] as usize];
    assert!(first.contains(&ids[2]) && !first.contains(&ids[0]), "{first:?} of {ids:?}");
    assert_eq!(to[to.len() - 2..], [1, ids[0]]);
    assert!(to.windows(4).any(|it| it[0] == 1 && it[3] == ids[0]), "the shot is not there");
    let bang: Vec<u32> = {
        let mut to = Vec::new();
        text(&mut to, b"Loud");
        to
    };
    assert!(to.windows(bang.len()).any(|it| it == bang), "nobody hears who was out of sight")
}

/// It was counted and had no words: the page read what came behind it, and where nothing did, the game stopped.
#[test]
fn a_shot_whose_effect_is_held_back_is_no_line_for_the_page() {
    let mut f = field((FAST, 30, 1), THINGS);
    let (house, mut twins) = (f.put(b"House", 1, 100.0, 100.0), Twins::default());
    let mut told = |f: &mut Field, seen: Vec<Seen>| {
        f.w.now(house, |w| seen.into_iter().for_each(|it| show(w, Audience::All, it)));
        let mut to = Vec::new();
        twins.write(&mut f.w, &mut to, 1);
        to
    };
    (0..3).for_each(|_| drop(told(&mut f, vec![])));
    let silent = || Seen::SilentShot {
        who: ObjectID::INVALID_ID,
        weapon: WeaponTemplateRef::default(),
        slot: WeaponSlotType::PRIMARY_WEAPON,
        victim: ObjectID::INVALID_ID,
        pos: Coord3D::default(),
    };
    let heard = || Seen::Launch { player: 0, pos: Coord3D::default() };
    let (nothing, one) = (told(&mut f, vec![]), told(&mut f, vec![heard()]));
    assert!(one.len() > nothing.len());
    assert_eq!(told(&mut f, vec![silent()]), nothing);
    assert_eq!(told(&mut f, vec![silent(), heard(), silent()]), one)
}

#[test]
fn who_is_lent_goes_on_in_his_row() {
    let mut f = field((FAST, 60, 1), THINGS);
    let who = f.put(b"Soldier", 1, 100.0, 100.0);
    let mut twins = Twins::default();
    let mut lent = Lent::default();
    frame(&mut f, &mut twins);
    lent.hear(twins.stands(&mut f.w));
    let number = f.w.number(who);
    let row = Unit { look: 7, id: 5, scale: 1.0, opacity: 65535, ..Unit::default() };
    // 30 frames of a movement, 30 a second, over and over
    let motion = [0.0f32.to_bits(), 0, 31.0f32.to_bits(), 30.0f32.to_bits(), 1.0f32.to_bits(), 1.0f32.to_bits(), 1, 0];
    assert!(lent.lend(&[&[number, 0], words(&[row]), &motion[..]].concat()));
    twins.lent(&f.w, number, true);
    walk(&mut f, who, 300.0, 100.0);
    let drawn = |lent: &mut Lent, now: u32| {
        let mut to = Vec::new();
        lent.draw(now, false, &mut to);
        assert_eq!(to[0], 1);
        rows::<Unit>(&to[2..], 1).unwrap().0[0]
    };
    for at in 1..30 {
        // That he walks the page hears, and where he is by the list of those who are lent.
        assert!(frame(&mut f, &mut twins).is_empty() || at < 3);
        lent.hear(twins.stands(&mut f.w));
        let unit = drawn(&mut lent, at * 100 / 3);
        let place = *f.w[who].getPosition();
        assert_eq!((unit.place, unit.look, unit.id), ([place.x, place.y, place.z], 7, 5));
        assert!((unit.frame - at as f32).abs() < 0.1, "{} in frame {at}", unit.frame)
    }
    assert!(f.w[who].getPosition().x > 110.0 && !is_known(&f.w, &twins, who));
    lent.back(number, &mut Vec::new());
    // Until the rules have heard of it his place comes with those who are lent.
    let mut to = Vec::new();
    lent.tell(&mut to);
    assert_eq!(to[..2], [1, number]);
    twins.lent(&f.w, number, false);
    assert_eq!(frame(&mut f, &mut twins), [number]);
    assert!(is_known(&f.w, &twins, who))
}

/// A machine on which a bit has flipped plays its last seconds again, out of a copy. Nobody at the page shall see that: whom Rust draws he saw walk those seconds once more.
#[test]
fn while_the_last_seconds_are_played_again_nobody_is_drawn_elsewhere() {
    let mut f = field((FAST, 60, 1), THINGS);
    let who = f.put(b"Soldier", 1, 100.0, 100.0);
    let (mut twins, mut lent) = (Twins::default(), Lent::default());
    frame(&mut f, &mut twins);
    let mut before = Vec::new();
    f.w.put_state(&mut before);
    walk(&mut f, who, 300.0, 100.0);
    let late = f.put(b"Soldier", 1, 500.0, 500.0);
    frame(&mut f, &mut twins);
    lent.hear(twins.stands(&mut f.w));
    for (who, id) in [(who, 5), (late, 6)] {
        let row = Unit { id, scale: 1.0, opacity: 65535, ..Unit::default() };
        assert!(lent.lend(&[&[f.w.number(who), 0], words(&[row]), &[0; 8][..]].concat()))
    }
    (0..30).for_each(|_| drop(frame(&mut f, &mut twins)));
    lent.hear(twins.stands(&mut f.w));
    let drawn = |lent: &mut Lent, now: u32, isHealing: bool| {
        let mut to = Vec::new();
        lent.draw(now, isHealing, &mut to);
        rows::<Unit>(&to[2..], to[0] as usize).unwrap().0.iter().map(|it| it.place).collect::<Vec<_>>()
    };
    let seen = drawn(&mut lent, 100, false);
    assert!(seen[0][0] > 110.0 && seen[1][0] == 500.0);
    f.w.take_state(&mut &before[..]).unwrap();
    assert_eq!(drawn(&mut lent, 200, true), seen)
}

/// Whoever is not touched is not looked at, and the page hears the same words as when all are looked at in each frame: with a camera that goes about, some who walk, get into something, are hurt, sold to another player or gone.
#[test]
fn nobody_hears_that_those_who_stand_still_are_passed_over() {
    for (steps, leavesOut) in [(30, 0), (60, 2)] {
        let begin = |isThorough: bool| {
            let mut f = field((FAST, steps, 1), THINGS);
            f.w.isThorough = isThorough;
            let men: Vec<Obj> = (0..60).map(|i| f.put(b"Soldier", 1 + i % 2, 100.0 + 30.0 * i as f32, 100.0 + 400.0 * (i % 5) as f32)).collect();
            let others = [(b"House", 1), (b"House", 2), (b"Truck", 1), (b"Truck", 2)].map(|(name, player)| f.put(name, player, 400.0 * player as f32, 700.0));
            let mut twins = Twins::default();
            twins.sit(1);
            (f, twins, men, others)
        };
        let (mut one, mut other) = (begin(false), begin(true));
        for step in 0..900 {
            let words = [&mut one, &mut other].map(|(f, twins, men, others)| {
                let (who, truck) = (men[step * 7 % 60], others[2 + step / 90 % 2]);
                let isThere = f.w.isThere(who);
                let isOutside = isThere && f.w[who].m_containedBy.is_none();
                let at = Coord3D { x: 50.0 + (step * 37 % 1800) as f32, y: 50.0 + (step * 91 % 1800) as f32, z: 0.0 };
                match step % 60 {
                    _ if step < 2 => {}
                    5 | 25 if isOutside => walk(f, who, at.x, at.y),
                    10 if isOutside => f.w.now(truck, |w| ContainModuleInterface::addToContain(w, w[truck].m_contain.unwrap(), who)),
                    15 if isThere => f.w.now(who, |w| {
                        let body = Object::getActiveBody(w, who).unwrap();
                        w[body].m_currentHealth -= 1.0
                    }),
                    20 if isOutside => f.w.now(who, |w| {
                        let team = w[w.the::<PlayerList>().getNthPlayer(1 + (step / 60 % 2) as u8)].m_defaultTeam;
                        Object_setTeam(w, who, team)
                    }),
                    40 if isThere && step > 300 => f.w.now(who, |w| TheGameLogic_destroyObject(w, who)),
                    30 | 45 => {
                        let (lo, hi) = ([at.x, at.y].map(f32::to_bits), [at.x + 700.0, at.y + 700.0].map(f32::to_bits));
                        twins.look_at(Eyes::read(&[lo[0], lo[1], hi[0], hi[1], leavesOut, f.w.number(men[59])]));
                        let mut to = Vec::new();
                        twins.near(&mut f.w, &mut to);
                        return to;
                    }
                    50 => _ = twins.sit(1 + (step / 60 % 2) as u8),
                    _ => {}
                }
                (0..steps / 30).for_each(|_| logic::update(&mut f.w));
                let mut to = Vec::new();
                twins.write(&mut f.w, &mut to, 1);
                to
            });
            assert!(words[0] == words[1], "{steps} steps a second, step {step}: {} words and {}", words[0].len(), words[1].len())
        }
    }
}
