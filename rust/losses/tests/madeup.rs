#![allow(clippy::disallowed_methods, reason = "a test on one machine")]
//! Before a number of this crate is trusted: an army that goes man by man and one that goes together have to come out far apart.

use losses::{By, Count, Kind, Stand};

/// Twenty soldiers of player 0 at 100 each, and as many of player 1 who stand at 3000. Each soldier of player 0 sets out when `leaves` says, goes 30 in a second, and falls `lives` seconds after he has come within 200 of the others. The ones who wait stand at 0.
fn war(leaves: impl Fn(u32) -> f32, lives: impl Fn(u32) -> f32) -> Count {
    let mut count = Count::default();
    let placeAt = |i: u32, time: f32| (30.0 * (time - leaves(i))).clamp(0.0, 2800.0);
    let fallsAt = |i: u32| leaves(i) + 2800.0 / 30.0 + lives(i);
    for second in 0..2000 {
        let time = second as f32;
        let falls: Vec<(u32, By)> = (0..20).filter(|i| fallsAt(*i) <= time && fallsAt(*i) > time - 1.0).map(|i| (i, By::Player(1))).collect();
        let mine = (0..20).filter(|i| fallsAt(*i) > time).map(|i| Stand {
            id: i,
            owner: 0,
            kind: Kind::Soldier,
            cost: 100.0,
            range: 150.0,
            x: placeAt(i, time),
            y: 0.0,
            isHome: false,
            shoots: false,
        });
        let his = (20..40).map(|id| Stand { id, owner: 1, kind: Kind::Soldier, cost: 100.0, range: 150.0, x: 3000.0, y: 0.0, isHome: true, shoots: false });
        count.second(time, &falls, mine.chain(his))
    }
    assert_eq!(count.total(0).lost[0], 2000.0);
    assert_eq!(count.total(1).taken[0], 2000.0);
    count
}

#[test]
fn who_goes_man_by_man_falls_alone() {
    // One each twenty seconds, and each is dead when the next one comes.
    let it = war(|i| 20.0 * i as f32, |_| 10.0).total(0);
    assert!(it.strays() > 0.9, "{it:?}");
    assert!(it.leftOver <= 100.0 && it.outmatched > 1900.0, "{it:?}")
}
#[test]
fn who_goes_together_does_not() {
    // They fall one each two seconds.
    let it = war(|_| 60.0, |i| 2.0 * i as f32).total(0);
    assert!(it.strays() < 0.1, "{it:?}");
    // The first ones are not outmatched, and the last ones are.
    assert!(it.outmatched > 0.0 && it.outmatched < 1500.0, "{it:?}")
}
/// The same army in a fight of six minutes: the last ones have not come alone, they have not gone home.
#[test]
fn who_stays_when_most_have_fallen_is_left_over() {
    let it = war(|_| 60.0, |i| 18.0 * i as f32).total(0);
    assert!(it.alone == 0.0 && it.leftOver > 0.0, "{it:?}");
}
/// Three hundred on three fronts: a hundred who fall together are a third of them, twenty are a fifteenth and yet no few, and two are.
#[test]
fn a_company_of_a_large_army_is_no_few() {
    for (many, strays, few) in [(100, 0.0, 0.0), (20, 1.0, 0.0), (2, 1.0, 1.0)] {
        let mut count = Count::default();
        let stand = |id: u32| Stand {
            id,
            owner: 0,
            kind: Kind::Soldier,
            cost: 100.0,
            range: 150.0,
            x: if id < many { 3000.0 } else { 0.0 },
            y: 0.0,
            isHome: false,
            shoots: false,
        };
        count.second(0.0, &[], (0..300).map(stand));
        count.second(1.0, &[(0, By::Player(1))], (1..300).map(stand));
        let it = count.total(0);
        assert!((it.strays() - strays).abs() < 0.02, "{many}: {it:?}");
        assert_eq!(it.few, 100.0 * few, "{many}: {it:?}")
    }
}
/// Man by man out of a factory, and there is never an army at home
#[test]
fn an_army_that_is_never_there_is_no_excuse() {
    let mut count = Count::default();
    for second in 0..1800u32 {
        let (time, every) = (second as f32, 30);
        // Each comes out at 0, walks for eighty seconds and falls.
        let living = (0..60).filter(|i| i * every <= second && second < i * every + 80);
        let falls: Vec<(u32, By)> = (0..60).filter(|i| i * every + 80 == second).map(|i| (i, By::Player(1))).collect();
        let stands: Vec<Stand> = living
            .map(|id| Stand {
                id,
                owner: 0,
                kind: Kind::Soldier,
                cost: 100.0,
                range: 150.0,
                x: (second - id * every) as f32 * 30.0,
                y: 0.0,
                isHome: false,
                shoots: false,
            })
            .collect();
        count.second(time, &falls, stands)
    }
    let it = count.total(0);
    assert!(it.strays() > 0.9, "{it:?}")
}
/// Half of them stand at home: then it is half an army that goes, and it goes together.
#[test]
fn guards_at_home_do_not_make_strays_of_an_army() {
    let it = war(|i| if i < 10 { 60.0 } else { 1000.0 + 60.0 }, |i| 3.0 * (i % 10) as f32).total(0);
    assert!(it.strays() < 0.1, "{it:?}")
}
/// A gun that reaches 300 and stands 420 behind the others is with them. One who shoots no farther than they is not.
#[test]
fn who_fires_from_behind_is_not_alone() {
    for (range, strays) in [(300.0, 0.0), (150.0, 1.0)] {
        let mut count = Count::default();
        let stand = |id, x, range| Stand { id, owner: 0, kind: Kind::Soldier, cost: 100.0, range, x, y: 0.0, isHome: false, shoots: false };
        let all: Vec<Stand> = (1..10).map(|id| stand(id, 1000.0, 150.0)).chain([stand(0, 580.0, range)]).collect();
        count.second(0.0, &[], all.iter().copied());
        count.second(1.0, &[(0, By::Player(1))], all[..9].iter().copied());
        assert!((count.total(0).strays() - strays).abs() < 0.02, "{range}: {:?}", count.total(0))
    }
}
/// Four hold a place that was won while the army grows at home: who falls there has not been left. When the other three have gone he has.
#[test]
fn who_holds_ground_with_his_company_is_no_stray() {
    for (stay, leftOver) in [(4, 0.0), (1, 100.0)] {
        let mut count = Count::default();
        let stand = |id: u32, x| Stand { id, owner: 0, kind: Kind::Soldier, cost: 100.0, range: 150.0, x, y: 0.0, isHome: false, shoots: false };
        count.second(0.0, &[], (0..4).map(|id| stand(id, 3000.0)));
        let later = |from: u32| (from..stay).map(move |id| stand(id, 3000.0)).chain((10..50).map(move |id| stand(id, 0.0)));
        count.second(30.0, &[], later(0));
        count.second(31.0, &[(0, By::Player(1))], later(1));
        let it = count.total(0);
        assert_eq!((it.alone, it.leftOver), (0.0, leftOver), "{it:?}")
    }
}
/// What falls before the tenth minute stands apart from what falls later.
#[test]
fn the_first_ten_minutes_stand_apart() {
    let it = war(|_| 530.0, |i| 2.0 * i as f32);
    let [early, late] = [false, true].map(|late| it.tallies.get(&(0, late)).map_or(0.0, |it| it.lost[0]));
    assert!(early == 0.0 && late == 2000.0, "{early} {late}")
}

/// Ten meet ten, and one a minute follows them on each side: the fight is as long as the last one falls after the first, and who came after it had begun stands apart.
#[test]
fn a_fight_says_who_was_there_and_who_came() {
    let mut count = Count::default();
    for second in 0..200 {
        let time = second as f32;
        // From second 50 on one of player 0 falls every four seconds, ten of them. Of player 1 nobody does.
        let isDead = |id: u32| id < 10 && time >= 50.0 + 4.0 * id as f32;
        let falls: Vec<(u32, By)> = (0..10).filter(|id| 50.0 + 4.0 * *id as f32 == time).map(|id| (id, By::Player(1))).collect();
        let at = |id: u32| if id < 20 || time > 60.0 { 1000.0 } else { 0.0 };
        let stand = |id: u32| Stand {
            id,
            owner: (id % 20 / 10) as u8,
            kind: Kind::Soldier,
            cost: 100.0,
            range: 100.0,
            x: at(id),
            y: 0.0,
            isHome: id % 20 >= 10,
            shoots: false,
        };
        // 0 to 9 and 10 to 19 are there, 20 to 24 and 30 come at second 61.
        count.second(time, &falls, (0..25).chain([30]).filter(|id| !isDead(*id)).map(stand))
    }
    let fights: Vec<_> = count.fights.all().collect();
    assert_eq!(fights.len(), 1);
    let (fight, away, home) = (fights[0], &fights[0].sides[&0], &fights[0].sides[&1]);
    assert_eq!((fight.began, fight.last, fight.size()), (50.0, 86.0, 1000.0));
    assert_eq!((away.there, away.came, away.lost, away.took, away.isHome), (1000.0, 500.0, 1000.0, 0.0, false));
    assert_eq!((home.there, home.came, home.lost, home.took, home.isHome), (1000.0, 100.0, 0.0, 1000.0, true));
}

/// Two tanks at a house and eight men of its owner around it, of whom two shoot, two more too far away, and a gun that reaches the tanks at the end
#[test]
fn while_somebody_stands_at_a_house_it_counts_who_shoots() {
    let mut count = Count::default();
    let stand = |id, owner, kind, x, cost, shoots| Stand { id, owner, kind, cost, range: 150.0, x, y: 0.0, isHome: true, shoots };
    for second in 0..10 {
        let house = [stand(0, 0, Kind::Building, 0.0, 1000.0, false)];
        let tanks = (1..3).map(|id| stand(id, 1, Kind::Soldier, if second < 5 { 2000.0 } else { 300.0 }, 800.0, id == 1));
        let men = (3..13).map(|id| stand(id, 0, Kind::Soldier, if id < 11 { 700.0 } else { -900.0 }, 100.0, id < 5));
        // It reaches 150.
        let gun = [stand(20, 0, Kind::Gun, if second < 8 { 500.0 } else { 440.0 }, 900.0, false)];
        count.second(second as f32, &[], house.into_iter().chain(tanks).chain(men).chain(gun))
    }
    let door = count.fights.doors[&0];
    assert_eq!((door.seconds, door.others, door.othersShot, door.own, door.ownShot, door.guarded), (5.0, 8000.0, 4000.0, 4000.0, 1000.0, 2.0));
    assert!(!count.fights.doors.contains_key(&1))
}
