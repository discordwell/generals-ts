//! The fourth level of computer players is stronger because it plays better, and not because it may more: it knows of an enemy what one of its own has seen, and it has no money but what it earns.

use computer::AISkirmishPlayerKnows as _;
use enums::*;
use files::FileSystem;
use math::basetype::Coord3D;
use object::*;
use players::*;
use start::{GameInfo, startNewGame};
use std::sync::Arc;
use teams::PlayerTeams as _;
use threads::Threads;
use world::{Idx, Order, World};

mod written;
use written::*;

/// A computer of this level in the first place, and an easy one in the second, 400 away
fn begin(level: &str) -> (World, [Idx<Player>; 2]) {
    beginAt(level, 30)
}
fn beginAt(level: &str, steps: u32) -> (World, [Idx<Player>; 2]) {
    let (w, all) = beginOf(&format!("C{level},-1,-1,0,-1:CE,-1,-1,1,-1:X:X:X:X:X:X"), steps);
    (w, [all[0], all[1]])
}
/// Whoever plays on these slots, in their order
fn beginOf(slots: &str, steps: u32) -> (World, Vec<Idx<Player>>) {
    let mut files = FileSystem::default();
    files.mount(b"Maps\\field", Arc::new(OneFile("field.map", map(true))));
    let mut rules = Rules::default();
    rules.TheGlobalData.m_partitionCellSize = 40.0;
    INI::new(THINGS.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    let line = format!("US=1;O=N;M=07maps/field;MC=0;MS=0;SD=5;C=100;SR=0;SC=5000;S={slots}:;");
    let mut game = GameInfo::parse(&line, &rules).expect("a line of settings");
    let (w, _) = startNewGame(rules, &files, &mut game, Order::Fast(1), steps, Arc::new(Threads::new(1))).unwrap();
    let at = |place: i32| {
        let is = |player: &&Idx<Player>| w[**player].m_isPlayableSide && w[**player].m_mpStartIndex == place;
        *w.the::<PlayerList>().m_players.iter().find(is).expect("somebody at this place")
    };
    let all = game.m_slot.iter().filter(|slot| slot.isOccupied()).map(|slot| at(slot.m_startPos)).collect();
    (w, all)
}
fn knows(w: &World, player: Idx<Player>) -> Vec<Sighting> {
    let ai = w[player].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)).expect("a computer");
    w[ai].m_brutal.m_known.clone()
}
fn seconds(w: &mut World, many: u32) {
    for _ in 0..30 * many {
        logic::update(w)
    }
}

#[test]
fn brutal_knows_whom_one_of_its_own_has_seen_and_where() {
    let (mut w, [brutal, other]) = begin("B");
    seconds(&mut w, 3);
    assert!(knows(&w, brutal).is_empty(), "it has seen nobody, and knows somebody");
    let (home, his) = w.now(brutal, |w| {
        let isHouse = |it: &Obj| Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE);
        let home = Player::objects(w, brutal).find(isHouse).map(|it| *w[it].getPosition()).expect("its house");
        (home, Player::objects(w, other).find(|it| !isHouse(it)).expect("his dozer"))
    });
    let id = w.now(other, |w| w.getID(his));
    let near = Coord3D { x: home.x + 80.0, ..home };
    w.now(other, |w| setPosition(&mut w.be(his), &near));
    seconds(&mut w, 2);
    let seen = knows(&w, brutal).into_iter().find(|it| it.m_id == id).expect("he stands before its house");
    assert!((seen.m_pos.x - near.x).abs() < 1.0);
    // Where nobody of its own looks he may go as he likes.
    let away = Coord3D { x: home.x + 1500.0, ..home };
    w.now(other, |w| setPosition(&mut w.be(his), &away));
    seconds(&mut w, 2);
    assert!(!knows(&w, brutal).iter().any(|it| (it.m_pos.x - away.x).abs() < 100.0), "it knows where he has gone");
}
#[test]
fn brutal_has_no_money_from_nowhere() {
    let (mut w, [brutal, _]) = begin("B");
    let mut before = w[brutal].m_money.countMoney();
    for second in 0..90 {
        seconds(&mut w, 1);
        let now = w[brutal].m_money.countMoney();
        assert!(now <= before, "nobody of its own has earned anything, and it has {} more in second {second}", now - before);
        before = now
    }
}
/// A pile that somebody else has emptied, and a tower that somebody else has taken, look as before to whoever does not see them.
#[test]
fn brutal_does_not_know_what_has_changed_in_the_dark() {
    let (mut w, [brutal, other]) = begin("B");
    seconds(&mut w, 2);
    let ai = w[brutal].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)).expect("a computer");
    let rules = w.rules::<Rules>();
    let tower = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(b"Tower").unwrap());
    let (nobody, his) = (w.the::<PlayerList>().m_players[0], w[other].m_defaultTeam);
    let team = w[nobody].m_defaultTeam;
    let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
    let put = |w: &mut World, x: f32| {
        w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, tower, team);
            setPosition(&mut w.be(it), &Coord3D { x: home.x + x, ..home });
            it
        })
    };
    let (near, far) = (put(&mut w, 60.0), put(&mut w, 1500.0));
    seconds(&mut w, 2);
    let seems = |w: &mut World, it: Obj| w.now(brutal, |w| AISkirmishPlayer::seemsNobodys(w, ai, it));
    assert!(seems(&mut w, near) && seems(&mut w, far));
    for it in [near, far] {
        w.now(it, |w| Object::setTeam(w, it, his))
    }
    seconds(&mut w, 2);
    assert!(!seems(&mut w, near), "it stands before its house");
    assert!(seems(&mut w, far), "it knows who has taken what none of its own sees")
}
/// Scripts may say of a team what somebody thinks of it, and then a search for enemies has to ask everybody, himself too. It ended the program here, and would have taken its own for enemies.
#[test]
fn brutal_takes_for_an_enemy_who_is_one_also_where_scripts_say_it_of_teams() {
    let (mut w, [brutal, other]) = begin("B");
    seconds(&mut w, 1);
    let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
    let (id, his) = w.now(other, |w| {
        let it = Player::objects(w, other).find(|it| !Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE)).expect("his dozer");
        setPosition(&mut w.be(it), &Coord3D { x: home.x + 80.0, ..home });
        (w.getID(it), w[it].m_team.expect("his team"))
    });
    for (says, isKnown) in [(Relationship::ENEMIES, true), (Relationship::NEUTRAL, false)] {
        w.now(brutal, |w| Player::setTeamRelationship(w, brutal, his, says));
        seconds(&mut w, 2);
        let all = knows(&w, brutal);
        assert_eq!(all.iter().any(|it| it.m_id == id), isKnown, "his dozer stands before its house, and its team is {says:?}");
        assert!(all.iter().all(|it| it.m_player == w[other].m_playerIndex), "it takes its own for enemies")
    }
}
/// Its hands are no faster than the rules allow: it thinks, and gives all its orders, in one step of a second, with 30 steps and with 60.
#[test]
fn brutal_gives_its_orders_once_a_second() {
    for steps in [30, 60] {
        let (mut w, [brutal, other]) = beginAt("B", steps);
        logic::update(&mut w);
        let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
        w.now(other, |w| {
            let his = Player::objects(w, other).find(|it| !Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE)).expect("his dozer");
            setPosition(&mut w.be(his), &Coord3D { x: home.x + 80.0, ..home })
        });
        // Each turn begins by writing down when it has seen whom.
        let mut turns = Vec::new();
        for _ in 0..5 * steps {
            logic::update(&mut w);
            if let Some(last) = knows(&w, brutal).iter().map(|it| it.m_frame).max().filter(|at| turns.last() != Some(at)) {
                turns.push(last)
            }
        }
        assert!(turns.len() >= 4, "it has had {} turns in five seconds", turns.len());
        assert!(turns.windows(2).all(|two| two[1] - two[0] == steps), "turns in {turns:?}, with {steps} steps a second")
    }
}
/// Somebody who has lost his base and builds somewhere else was never found: its soldiers stood where he had begun.
#[test]
fn brutal_looks_through_the_whole_map_for_who_is_left() {
    let (mut w, [brutal, _]) = begin("B");
    seconds(&mut w, 2);
    let ai = w[brutal].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)).expect("a computer");
    assert!(w[ai].m_brutal.m_unsearched.is_empty(), "there are places where he may have begun that it has not seen");
    w[ai].m_brutal.m_unseenPlaces.clear();
    seconds(&mut w, 2);
    let home = w.now(brutal, |w| Player::objects(w, brutal).next().map(|it| *w[it].getPosition()).expect("its house"));
    let pieces = &w[ai].m_brutal.m_unsearched;
    let isNear = |x: f32, y: f32, at: &Coord3D| (at.x - x).abs() <= 150.0 && (at.y - y).abs() <= 150.0;
    for (x, y) in (0..ROW * ROW).map(placeOf).filter(|(x, y)| (x - home.x).abs() > 300.0 || (y - home.y).abs() > 300.0) {
        assert!(pieces.iter().any(|at| isNear(x, y, at)), "nobody would look at {x} {y}")
    }
}
/// In macro mode players have a turn once a second. Whose was to come between two of them had none at all.
#[test]
fn in_macro_mode_brutal_plays_at_every_place() {
    let line: Vec<String> = (0..12).map(|i| format!("CB,-1,-1,{i},-1")).collect();
    for steps in [5, 10, 30] {
        let (mut w, players) = beginOf(&line.join(":"), steps);
        for _ in 0..3 * steps {
            logic::update(&mut w)
        }
        for player in players {
            let ai = w[player].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)).expect("a computer");
            assert!(w[ai].m_brutal.m_hasBegun, "{steps} steps: number {} has not had a turn in three seconds", w[player].m_playerIndex)
        }
    }
}
