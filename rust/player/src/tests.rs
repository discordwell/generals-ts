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
