//! What the page hears of the fog.

use engine::fog::Fog;

const LOOKED_AT: u32 = 1 << 30;
const KNOWN: u32 = 1 << 31;

#[test]
fn a_cell_is_told_when_it_is_seen_otherwise() {
    let mut fog = Fog::default();
    assert_eq!(fog.tells(5, true, true), Some(5 | LOOKED_AT | KNOWN));
    assert_eq!(fog.tells(5, true, true), None);
    assert_eq!(fog.tells(5, false, true), Some(5 | KNOWN));
    // Nothing is known of it, and that is told too: it may lie open at the page.
    assert_eq!(fog.tells(4, false, false), Some(4));
}

/// China's fourth mission: its map grows behind the opening. Cell 5 is another place then, and the page has made all of its cells anew.
#[test]
fn behind_a_new_border_all_is_told_again() {
    let mut fog = Fog::default();
    fog.within(0);
    fog.tells(5, true, true);
    fog.within(0);
    assert_eq!(fog.tells(5, true, true), None);
    fog.within(1);
    assert_eq!(fog.tells(5, true, true), Some(5 | LOOKED_AT | KNOWN));
}

#[test]
fn who_sits_down_hears_all() {
    let mut fog = Fog::default();
    assert!(fog.sit(2));
    fog.tells(5, false, true);
    assert!(!fog.sit(2));
    assert_eq!(fog.tells(5, false, true), None);
    assert!(fog.sit(3));
    assert_eq!(fog.tells(5, false, true), Some(5 | KNOWN));
}
