//! What a player's crate promises: orders in the bytes of a room, and no way around the door.

use crate::*;

#[test]
fn a_player_knows_the_form_of_the_letters_and_nothing_else() {
    // Whoever adds a crate here gives every player a way to look where he may not.
    let manifest = include_str!("../Cargo.toml");
    let depends: Vec<&str> = manifest.split("[dependencies]").nth(1).unwrap().lines().filter(|line| line.contains('=')).collect();
    assert_eq!(depends, ["seen = { path = \"../seen\" }"]);
    assert!(!include_str!("../../seen/Cargo.toml").split("[dependencies]").nth(1).unwrap().contains('='))
}

#[test]
fn the_book_is_json_for_others() {
    let thing = Thing {
        look: 7,
        name: "A \"tank\"".into(),
        kinds: vec!["VEHICLE".into()],
        weapons: vec![Weapon::default()],
        makes: vec![Makes::Thing(3), Makes::Upgrade(0)],
        needs: vec![vec![1, 2]],
        ..Thing::default()
    };
    let book = Book { things: vec![thing], upgrades: vec![Upgrade { name: "Flag".into(), cost: 5, time: 1.5 }], steps: 60 };
    let json = book.json();
    assert!(json.contains(r#""name":"A _tank_""#) && json.contains(r#""makes":[{"thing":3},{"upgrade":0}],"needs":[[1,2]]"#), "{json}");
    assert_eq!(json.matches('{').count(), json.matches('}').count());
    assert_eq!(book.thing(7).map(|it| it.is("VEHICLE")), Some(true));
    assert!(book.thing(6).is_none())
}

#[test]
fn the_small_copy_knows_who_is_stronger() {
    let weapon = Weapon { range: 100.0, damage: 10.0, pause: 1.0, hitsGround: true, hurts: true, flies: 1000.0, ..Weapon::default() };
    let tank = Thing { look: 1, health: 200.0, speed: 30.0, radius: 10.0, armor: vec![0.5], weapons: vec![weapon.clone()], ..Thing::default() };
    let soldier = Thing { look: 2, health: 50.0, speed: 20.0, radius: 5.0, armor: vec![1.0], weapons: vec![weapon], ..Thing::default() };
    let hut = Thing { look: 3, health: 500.0, radius: 20.0, ..Thing::default() };
    let trial = Trial::new(&Book { things: vec![tank, soldier, hut], ..Book::default() });
    let crowd = |look: i32, side: u8, count: usize| {
        (0..count).map(move |i| Fighter { look, side, at: [if side == 0 { -100.0 } else { 100.0 }, i as f32 * 20.0], health: 1.0 })
    };
    let left = |all: &[Fighter], side: u8| all.iter().filter(|it| it.side == side).map(|it| it.health).sum::<f32>();
    let fight = |a: (i32, usize), b: (i32, usize), seconds: f32| {
        let mut all: Vec<Fighter> = crowd(a.0, 0, a.1).chain(crowd(b.0, 1, b.1)).collect();
        trial.fight(&mut all, seconds, None);
        (left(&all, 0), left(&all, 1))
    };
    let (tanks, soldiers) = fight((1, 5), (2, 5), 60.0);
    assert!(tanks > 1.0 && soldiers == 0.0, "{tanks} {soldiers}");
    // Two that are the same lose the same: nobody gains by standing first in the list.
    let (one, other) = fight((1, 6), (1, 6), 15.0);
    assert!(one == other && one < 6.0, "{one} {other}");
    // What cannot shoot loses, and nobody fights who has no enemy.
    let (soldiers, hut) = fight((2, 10), (3, 1), 60.0);
    assert_eq!((soldiers, hut), (10.0, 0.0));
    assert_eq!(fight((2, 10), (2, 0), 60.0), (10.0, 0.0));
    // Water on the way: they stay where they are, and out of range.
    let sea = Ground { wide: 40, high: 40, kind: vec![1; 1600], height: vec![0; 1600], starts: Vec::new() };
    let mut all: Vec<Fighter> = crowd(2, 0, 3).chain(crowd(2, 1, 3)).collect();
    trial.fight(&mut all, 30.0, Some(&sea));
    assert_eq!((left(&all, 0), left(&all, 1)), (3.0, 3.0))
}

#[test]
fn orders_in_words_are_those_of_the_functions() {
    let (mut one, mut other) = (Orders::default(), Orders::default());
    one.choose(&[4, 7]);
    one.build("Hut", 1.5, 2.0, 0.0);
    one.attack(3);
    one.number(2, &[5]);
    for line in ["choose 4 7", "build Hut 1.5 2", "  attack   3 ", "number 2 5", ""] {
        assert!(other.say(line), "{line}")
    }
    assert!(one.iter().eq(other.iter()));
    for line in ["dance", "attack", "attack -1", "goTo 1", "goTo NaN 3", "number 12 5", "choose 1 x"] {
        assert!(!other.say(line), "{line}")
    }
    assert_eq!(other.len(), 4)
}

#[test]
fn what_an_outside_program_gets_is_all_in_its_words() {
    let event = seen::Heard { kind: 3, number: 9, things: vec![4, -1], at: [1, 2, 3], more: vec![70], ..seen::Heard::default() };
    let seen = Glance {
        frame: 5,
        names: vec![2],
        rows: vec![[1; seen::FIELDS]],
        isSeen: vec![true],
        cells: vec![0, 2, 0],
        cellsWide: 3,
        cellSize: 40.0,
        facts: vec![100, 7],
        events: vec![event],
    };
    let (mut cells, mut words) = (Vec::new(), Vec::new());
    words_of(&seen, &mut cells, &mut words);
    let row = [&[2, 1][..], &[1; seen::FIELDS]].concat();
    assert_eq!(words, [&[words.len() as i32 - 1, 5, 1][..], &row, &[2, 100, 7], &[1, 1, 2], &[1, 9, 3, 9, 1, 2, 3, 2, 4, -1, 70]].concat());
    // What has not turned is not said again.
    words_of(&seen, &mut cells, &mut words);
    assert_eq!(words[3 + row.len() + 3], 0);
    let begin = Begin {
        ground: std::sync::Arc::new(Ground { wide: 2, high: 1, kind: vec![0, 2], height: vec![1, 255], starts: vec![[1.0, 2.5]] }),
        ..Begin::default()
    };
    assert!(first_line(&begin).contains(r#""ground":{"wide":2,"high":1,"kind":"02","height":"01ff","starts":[[1,2.5]]}"#))
}
