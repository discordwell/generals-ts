//! Who plays where: the line of settings, and what it leaves to chance.

use enums::SlotState;
use math::randomvalue::RandomValue;
use object::*;
use start::{GameInfo, MAX_SLOTS, lockedSides};

const LINE: &str = "US=1;SR=3;SC=5000;O=N;M=07maps/some field;MC=1f;MS=12;SD=99;C=100;";
/// Four sides that play, one that watches, and three colours
fn rules() -> Rules {
    let mut rules = Rules::default();
    for (i, name) in ["Red", "Green", "Blue", "Grey", "Watcher"].into_iter().enumerate() {
        let m_nameKey = rules.TheNameKeyGenerator.nameToKey(name.as_bytes());
        let m_startingBuilding = if i < 4 { "House".into() } else { Default::default() };
        rules.ThePlayerTemplateStore.put(m_nameKey, PlayerTemplate { m_nameKey, m_startingBuilding, ..Default::default() }, false);
    }
    rules.TheMultiplayerSettings.m_colorList = vec![MultiplayerColor::default(); 3];
    rules
}
fn game(slots: &str) -> Option<GameInfo> {
    GameInfo::parse(&format!("{LINE}S={slots};"), &rules())
}

#[test]
fn a_line_says_who_plays() {
    let game = game("HAda,a0b0c0d,8088,TT,2,1,3,0,1:CM,0,-1,-1,1:X:O:X:X:X:X:R1:Pinstant,truce5:F1").unwrap();
    assert_eq!((&*game.m_map, game.m_seed, game.m_superweaponRestriction, game.m_startingCash), (&b"maps/some field"[..], 99, 3, 5000));
    let [ada, computer, ..] = &game.m_slot[..] else { unreachable!() };
    assert!(
        ada.isHuman()
            && ada.m_name == text::UnicodeString::from("Ada")
            && (ada.m_color, ada.m_playerTemplate, ada.m_startPos, ada.m_teamNumber) == (2, 1, 3, 0)
    );
    assert!(computer.isAI() && (computer.m_color, computer.m_playerTemplate, computer.m_startPos, computer.m_teamNumber) == (0, -1, -1, 1));
    assert_eq!(game.m_slot.iter().filter(|slot| slot.isOccupied()).count(), 2);
    assert!(game.m_isLargeBattle && game.m_proRules == *"instant,truce5" && game.m_repairs == 1);
}
#[test]
fn a_computer_waits_for_the_place_of_whoever_can_go() {
    let canBeLeft = |slots: &str, m_isPlayedElsewhere: bool| GameInfo { m_isPlayedElsewhere, ..game(slots).unwrap() }.canBeLeft();
    let (one, two) = ("HAda,0,0,TT,-1,-1,-1,-1,1:CM,-1,-1,-1,-1:X:X:X:X:X:X", "HAda,0,0,TT,-1,-1,-1,-1,1:HBen,0,0,TT,-1,-1,-1,-1,1:X:X:X:X:X:X");
    assert_eq!([canBeLeft(one, false), canBeLeft(two, false)], [false, true]);
    assert!(canBeLeft(one, true), "the match is on another machine, and goes on there when his line has broken");
    assert!(!canBeLeft("CE,-1,-1,-1,-1:CM,-1,-1,-1,-1:X:X:X:X:X:X", true))
}
#[test]
fn a_line_with_a_mistake_is_none() {
    for bad in ["X:X:X", "HAda,a0b0c0d,8088,TT,3,1,3,0,1:X:X:X:X:X:X:X", "CE,0,5,0,-1:X:X:X:X:X:X:X", "CE,0,0,8,-1:X:X:X:X:X:X:X", "Q:X:X:X:X:X:X:X"] {
        assert!(game(bad).is_none(), "{bad}")
    }
    assert!(GameInfo::parse("US=1;M=07maps/a;S=X:X:X:X:X:X:X:X;", &rules()).is_none(), "no seed, no money")
}

/// In a room each says for himself what he has chosen.
#[test]
fn what_nobody_can_choose_in_a_room_is_left_to_chance_and_ends_nobodys_game() {
    let locked = lockedSides(b"GeneralPersona0\n  PlayerTemplate = Grey\n  StartsEnabled = No\nEnd\n");
    let slots = "HAda,0,0,TT,2,1,3,0,1:HBen,0,0,TT,999,-2,77,9,1:HCal,0,0,TT,-1,3,-1,-1,1:HDan,0,0,TT,-1,4,-1,-1,1:HEve,0,0,TT,3,5,8,4,1:X:X:X";
    assert!(game(slots).is_none());
    let game = GameInfo::parseOfRoom(&format!("{LINE}S={slots};"), &rules(), &locked).expect("they can play");
    let all: Vec<[i32; 4]> = game.m_slot.iter().map(|it| [it.m_color, it.m_playerTemplate, it.m_startPos, it.m_teamNumber]).collect();
    // The general of whom it is said there that nobody begins as he, whoever only watches, and no number that there is
    assert_eq!(all, [vec![[2, 1, 3, 0]], vec![[-1; 4]; 7]].concat());
    assert!(GameInfo::parseOfRoom(&format!("{LINE}S=Q:X:X:X:X:X:X:X;"), &rules(), &locked).is_none(), "but a line has to be one")
}

/// With more than eight slots there are more colours than in the files, so that each has his own. With eight there are not.
#[test]
fn nobody_of_sixteen_has_the_colour_of_another() {
    let game = |count: usize| {
        let mut game = game(&vec!["CE,-1,-1,-1,-1"; count].join(":")).unwrap();
        let mut random = RandomValue::default();
        random.InitRandom(5);
        game.populateRandomSideAndColor(&rules(), &[], &mut random);
        game.m_slot.iter().map(|slot| slot.m_color).collect::<std::collections::BTreeSet<_>>()
    };
    assert_eq!(game(16).len(), 16);
    assert!(game(8).into_iter().eq(0..3));
    assert!(self::game(&format!("CE,58,0,0,-1{}", ":X".repeat(8))).is_some(), "the last of them");
    assert!(self::game(&format!("CE,59,0,0,-1{}", ":X".repeat(8))).is_none());
    assert!(self::game(&format!("CE,3,0,0,-1{}", ":X".repeat(7))).is_none());
}

/// Whoever leaves side, colour and place to chance gets one that can be played and that nobody else has, teammates stand next to each other, and the same seed gives the same game.
#[test]
fn chance_is_fair_and_the_same_for_all() {
    let places = [(0.0, 0.0), (100.0, 0.0), (5000.0, 5000.0), (5000.0, 5100.0)].map(Some);
    let grey =
        b"GeneralPersona0\n  StartsEnabled = No ; not he\n  PlayerTemplate = Grey\nEnd\nGeneralPersona1\n  PlayerTemplate = Blue\n  StartsEnabled = Yes\nEnd\n";
    let locked = lockedSides(grey);
    assert!(locked.len() == 1 && locked[0] == *"Grey");
    for seed in 0..200 {
        let play = || {
            let mut game = game("CE,-1,-1,-1,0:CE,-1,-1,-1,1:CE,-1,-1,-1,0:X:X:X:X:X").unwrap();
            let mut random = RandomValue::default();
            random.InitRandom(seed);
            game.populateRandomSideAndColor(&rules(), &locked, &mut random);
            game.populateRandomStartPosition(&places, &mut random);
            game.m_slot.iter().map(|slot| (slot.m_playerTemplate, slot.m_color, slot.m_startPos)).collect::<Vec<_>>()
        };
        let slots = play();
        assert_eq!(slots, play());
        let [a, b, c, ..] = slots[..] else { unreachable!() };
        assert!([a, b, c].iter().all(|slot| (0..3).contains(&slot.0)), "{seed}: {slots:?}");
        for get in [|slot: (i32, i32, i32)| slot.1, |slot: (i32, i32, i32)| slot.2] {
            assert!(get(a) != get(b) && get(b) != get(c) && get(a) != get(c), "{seed}: {slots:?}")
        }
        assert!(a.2 / 2 == c.2 / 2 && a.2 / 2 != b.2 / 2, "{seed}: friends stand together and foes far away: {slots:?}");
    }
    const { assert!(MAX_SLOTS == 8) }
}

/// Whoever only watches needs no place, also when the line of settings gives him one: two of them on a map for two would keep the players out, and the search for a place would never end.
#[test]
fn who_watches_keeps_nobody_out() {
    let mut game = game("HAda,a,1,TT,-1,-2,0,-1,1:HBob,a,1,TT,-1,-2,1,-1,1:CE,-1,0,-1,-1:CE,-1,0,-1,-1:X:X:X:X").unwrap();
    let mut random = RandomValue::default();
    random.InitRandom(3);
    game.populateRandomStartPosition(&[Some((0.0, 0.0)), Some((500.0, 0.0))], &mut random);
    let mut places = [2, 3].map(|slot: usize| game.m_slot[slot].m_startPos);
    places.sort();
    assert_eq!(places, [0, 1])
}

/// A mod may have none that a player can begin with.
#[test]
fn without_any_side_or_colour_nobody_has_one_and_the_drawing_ends() {
    let mut game = game("CE,-1,-1,-1,0:X:X:X:X:X:X:X").unwrap();
    let mut random = RandomValue::default();
    random.InitRandom(5);
    game.populateRandomSideAndColor(&Rules::default(), &[], &mut random);
    assert!(!game.haveSidesAndColors(&Rules::default()));
    game.populateRandomSideAndColor(&rules(), &[], &mut random);
    assert!(game.haveSidesAndColors(&rules()))
}
/// The fourth level has a letter of its own, and is a computer like the others.
#[test]
fn brutal_is_a_computer_too() {
    let game = game("CB,-1,-1,-1,-1:CH,-1,-1,-1,-1:X:X:X:X:X:X").unwrap();
    assert_eq!(game.m_slot[0].m_state, SlotState::SLOT_HARDEST_AI);
    assert_eq!(game.m_slot[1].m_state, SlotState::SLOT_BRUTAL_AI);
    assert!(game.m_slot[0].isAI() && game.m_slot[0].isOccupied())
}
