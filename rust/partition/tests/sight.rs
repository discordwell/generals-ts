//! What each player sees, held against the counters of the original: one for each player and cell.

use enums::*;
use math::basetype::{Coord3D, Region3D};
use object::*;
use partition::PartitionManager;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};
use xfer::State;

const PLAYERS: u8 = 6;
const FAST: Order = Order::Fast(1);

struct Dice(u32);
impl Dice {
    /// From 0 to `most`
    fn real(&mut self, most: f32) -> f32 {
        self.0 = self.0.wrapping_mul(1664525).wrapping_add(1013904223);
        (self.0 >> 8) as f32 / (1 << 24) as f32 * most
    }
    fn below(&mut self, count: usize) -> usize {
        self.real(count as f32) as usize % count
    }
}

/// ShroudLevel: m_currentShroud and m_activeShroudLevel, and what addLooker and the others make of them
type Level = [i16; 2];
fn addLooker(it: &mut Level) {
    it[0] = (it[0] - 1).min(-1)
}
fn removeLooker(it: &mut Level) {
    if it[0] == -1 { it[0] = it[1].min(1) } else { it[0] += 1 }
}
fn addShrouder(it: &mut Level) {
    it[1] += 1;
    if it[0] == 0 {
        it[0] = 1
    }
}
fn removeShrouder(it: &mut Level) {
    it[1] -= 1
}

fn world(order: Order, threads: usize, rules: Rules) -> World {
    logic::begin(order, 3, Arc::new(rules), PLAYERS as usize, Arc::new(Threads::new(threads)))
}
fn levels(p: &PartitionManager, players: u8) -> Vec<Vec<Level>> {
    (0..p.cells.count()).map(|cell| (0..players).map(|player| p.sight.levels(player, cell)).collect()).collect()
}

#[test]
fn circles_of_sight_and_shroud_leave_what_the_original_has() {
    // One player, or some who see together
    circles(PLAYERS, &[1, 2, 6, 8, 56, 63].map(Players), 600, 1)
}
/// More sets of players than there is room for: each of 64 by himself, all but him, and pairs
#[test]
fn circles_for_many_sets_of_players_leave_it_too() {
    let all = Players(u64::MAX as u128);
    let sets: Vec<Players> = (0..64).flat_map(|i| [Players::of(i), Players(all.0 & !Players::of(i).0), Players(3 << (i % 63))]).chain([all]).collect();
    circles(64, &sets, 1200, 60)
}
fn draw(p: &mut PartitionManager, (isLook, isNew, pos, radius, players): (bool, bool, Coord3D, f32, Players)) {
    match (isLook, isNew) {
        (true, true) => p.doShroudReveal(&pos, radius, players),
        (true, false) => p.undoShroudReveal(&pos, radius, players),
        (false, true) => p.doShroudCover(&pos, radius, players),
        (false, false) => p.undoShroudCover(&pos, radius, players),
    }
}
fn bytesOf(p: &PartitionManager) -> Vec<u8> {
    let mut bytes = Vec::new();
    p.sight.put(&mut bytes);
    bytes
}
fn circles(count: u8, sets: &[Players], rounds: usize, compared: usize) {
    // The same once more, many circles at a time and on three threads
    let (mut w, mut other) = (world(FAST, 1, Rules::default()), world(FAST, 3, Rules::default()));
    let mut waiting: Vec<(bool, bool, Coord3D, f32, Players)> = Vec::new();
    let p = w.the_mut::<PartitionManager>();
    let mut theirs = vec![vec![[1i16, 0]; count as usize]; p.cells.count()];
    assert_eq!(levels(p, count), theirs, "before anybody has looked");
    let mut dice = Dice(5);
    let mut there: Vec<(bool, Coord3D, f32, Players)> = Vec::new();
    for round in 0..rounds {
        let (isNew, circle) = if there.is_empty() || dice.below(5) < 3 {
            let pos = Coord3D { x: dice.real(1400.0) - 700.0, y: dice.real(1400.0) - 700.0, z: 0.0 };
            let players = sets[dice.below(sets.len())];
            let circle = (dice.below(4) > 0, pos, dice.real(400.0), players);
            there.push(circle);
            (true, circle)
        } else {
            (false, there.swap_remove(dice.below(there.len())))
        };
        let (isLook, pos, radius, players) = circle;
        let mut cells = Vec::new();
        p.cells.circleCells(pos.x, pos.y, radius, |range| cells.extend(range));
        let change = match (isLook, isNew) {
            (true, true) => addLooker,
            (true, false) => removeLooker,
            (false, true) => addShrouder,
            (false, false) => removeShrouder,
        };
        for cell in cells {
            (0..count).filter(|player| players.has(*player)).for_each(|player| change(&mut theirs[cell][player as usize]))
        }
        draw(p, (isLook, isNew, pos, radius, players));
        waiting.push((isLook, isNew, pos, radius, players));
        if round % 20 == 0 {
            let all = std::mem::take(&mut waiting);
            other.now_nobody(|w| PartitionManager_manyLooks(w, &mut |w| all.iter().for_each(|it| draw(w.the_mut(), *it))));
            assert!(bytesOf(p) == bytesOf(other.the()), "round {round}: one after the other and together")
        }
        let too = other.the_mut::<PartitionManager>();
        // The whole map, once, for good, and dark again
        let player = dice.below(count as usize);
        let all = theirs.iter_mut().map(|cell| &mut cell[player]);
        match round % 100 {
            20 => {
                p.revealMapForPlayer(player as u8);
                too.revealMapForPlayer(player as u8);
                all.for_each(|it| {
                    addLooker(it);
                    removeLooker(it)
                })
            }
            40 => {
                p.revealMapForPlayerPermanently(player as u8);
                too.revealMapForPlayerPermanently(player as u8);
                all.for_each(addLooker);
                assert_eq!(levels(p, count), theirs, "round {round}, all for player {player}");
                p.undoRevealMapForPlayerPermanently(player as u8);
                too.undoRevealMapForPlayerPermanently(player as u8);
                theirs.iter_mut().for_each(|cell| removeLooker(&mut cell[player]))
            }
            60 => {
                p.shroudMapForPlayer(player as u8);
                too.shroudMapForPlayer(player as u8);
                all.for_each(|it| {
                    addShrouder(it);
                    removeShrouder(it)
                })
            }
            _ => {}
        }
        if round % compared == 0 {
            assert_eq!(levels(p, count), theirs, "round {round}")
        }
    }
}

const KINDS: [&[KindOfType]; 3] =
    [&[KindOfType::KINDOF_INFANTRY], &[KindOfType::KINDOF_IMMOBILE], &[KindOfType::KINDOF_VEHICLE, KindOfType::KINDOF_REVEAL_TO_ALL]];
/// Units of all players who walk about for some frames: what stands in the world then, and who sees each of them.
fn walk(order: Order, threads: usize) -> (World, Vec<Obj>) {
    let mut rules = Rules::default();
    let templates = KINDS.map(|kinds| {
        let template = ThingTemplate { m_kindof: bitflags::KindOfMaskType::of(kinds.iter().copied()), m_shroudClearingRange: 150.0, ..Default::default() };
        let key = rules.TheNameKeyGenerator.nameToKey(format!("{kinds:?}").as_bytes());
        rules.TheThingFactory.put(key, template, false)
    });
    let mut w = world(order, threads, rules);
    w.the_mut::<PartitionManager>().sight.asksWhoSees = true;
    w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ALLIES);
    let (mut dice, mut all) = (Dice(9), Vec::new());
    for i in 0..120 {
        let team = w[w.the::<PlayerList>().getNthPlayer(i as u8 % PLAYERS)].m_defaultTeam;
        let (template, x, y) = (templates[[0, 0, 0, 0, 1, 1, 2][i % 7]], dice.real(4000.0) - 2000.0, dice.real(4000.0) - 2000.0);
        all.push(w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, template, team);
            w[it].m_geometryInfo = GeometryInfo::new(GeometryType::GEOMETRY_CYLINDER, i % 3 > 0, 10.0, 5.0 + i as f32, 5.0);
            setPosition(&mut w.be(it), &Coord3D { x, y, z: 0.0 });
            it
        }))
    }
    logic::settle(&mut w);
    for frame in 0..40 {
        for (i, it) in all.iter().enumerate().filter(|(i, _)| [1, 2, 3, 0, 0, 0, 1][i % 7] > frame % 4) {
            let Coord3D { x, y, z } = *w[*it].getPosition();
            let step = 20.0 * (1.0 + i as f32 / 60.0);
            w.now_nobody(|w| setPosition(&mut w.be(*it), &Coord3D { x: x + step, y: y - step, z }))
        }
        logic::update(&mut w)
    }
    (w, all)
}

#[test]
fn whoever_walks_sees_what_is_around_him_and_his_allies_see_it_too() {
    for order in [Order::Exact, FAST] {
        let (mut w, all) = walk(order, 1);
        // Counted anew: what everybody has done, and what is still to be undone.
        let looks: Vec<SightingInfo> = w.all::<ObjectMore>().collect::<Vec<_>>().into_iter().map(|it| w[it].m_partitionLastLook).collect();
        let p = w.the::<PartitionManager>();
        let mut seen = vec![Players::NONE; p.cells.count()];
        for look in looks.iter().chain(p.sight.pending()).filter(|look| look.m_howFar > 0.0) {
            p.cells.circleCells(look.m_where.x, look.m_where.y, look.m_howFar, |cells| cells.for_each(|cell| seen[cell] = seen[cell] | look.m_forWhom))
        }
        assert!(p.sight.clear == seen, "{order:?}");
        assert!(seen.iter().zip(&p.sight.explored).all(|(clear, explored)| (*clear & *explored) == *clear));
        assert!(seen.iter().any(|it| it.has(1)) && seen.iter().all(|it| !it.has(1) || it.has(2)), "the ally sees it");
        for it in all {
            let seenBy = w.the::<PartitionManager>().sight.seenBy(it)[0];
            let owner = w.ask(|w| Object::getPlayerIndex(w, it)).unwrap();
            for player in (0..PLAYERS).filter(|player| *player != owner && (owner, *player) != (1, 2)) {
                let status = w.ask(|w| Object_getShroudedStatus(w, it, player));
                let isSeen = matches!(status, ObjectShroudStatus::OBJECTSHROUD_CLEAR | ObjectShroudStatus::OBJECTSHROUD_PARTIAL_CLEAR);
                assert_eq!(seenBy.has(player), isSeen, "{order:?}: {} by {player}, {status:?}", w.number(it))
            }
        }
    }
}

#[test]
fn all_threads_see_the_same() {
    let (one, all) = walk(FAST, 1);
    for threads in [3, 8] {
        let (other, _) = walk(FAST, threads);
        assert_eq!(one.sums(), other.sums());
        let seen = |w: &World| all.iter().map(|it| w.the::<PartitionManager>().sight.seenBy(*it)).collect::<Vec<_>>();
        assert!(seen(&one) == seen(&other))
    }
}

fn put(w: &mut World, template: ThingTemplateRef, player: u8, x: Real) -> Obj {
    let team = w[w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam;
    w.now_nobody(|w| {
        let it = TheThingFactory_newObject(w, template, team);
        setPosition(&mut w.be(it), &Coord3D { x, y: 0.0, z: 0.0 });
        it
    })
}
/// A house of player 1, and a scout of player 2 who sees it
fn houseAndScout(order: Order, asksWhoSees: bool) -> (World, Obj, Obj) {
    houseOf(1, order, asksWhoSees)
}
fn houseOf(owner: u8, order: Order, asksWhoSees: bool) -> (World, Obj, Obj) {
    let mut rules = Rules::default();
    let mut thing = |name: &str, kind: KindOfType, sees: Real| {
        let body = rules.moduleDatas.add(ActiveBodyModuleData { m_maxHealth: 100.0, m_initialHealth: 100.0, ..Default::default() });
        let template = ThingTemplate {
            m_kindof: bitflags::KindOfMaskType::of([kind]),
            m_shroudClearingRange: sees,
            m_behaviorModuleInfo: vec![ModuleInfo { class: <ActiveBody as world::Class>::NUMBER, data: body, ..Default::default() }],
            // What draws nothing nobody keeps in mind.
            m_drawModuleInfo: vec![ModuleInfo { first: "W3DModelDraw", ..Default::default() }],
            m_geometryInfo: GeometryInfo::new(GeometryType::GEOMETRY_BOX, false, 10.0, 20.0, 20.0),
            ..Default::default()
        };
        rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(name.as_bytes()), template, false)
    };
    let (house, scout) = (thing("house", KindOfType::KINDOF_IMMOBILE, 50.0), thing("scout", KindOfType::KINDOF_VEHICLE, 200.0));
    let mut w = world(order, 1, rules);
    // What the map has belongs to the first one, who is nobody's enemy.
    let list = w.the_mut::<PlayerList>();
    (1..PLAYERS).for_each(|player| list.setPlayerRelationship(player, 0, Relationship::NEUTRAL));
    w.the_mut::<PartitionManager>().sight.asksWhoSees = asksWhoSees;
    let (house, scout) = (put(&mut w, house, owner, 0.0), put(&mut w, scout, 2, 100.0));
    logic::settle(&mut w);
    (w, house, scout)
}
fn goTo(w: &mut World, scout: Obj, x: Real) {
    w.now_nobody(|w| setPosition(&mut w.be(scout), &Coord3D { x, y: 0.0, z: 0.0 }));
    (0..90).for_each(|_| logic::update(w))
}
fn inMind(w: &World, player: u8) -> Vec<partition::Remembered> {
    w.the::<PartitionManager>().rememberedBy(player).cloned().collect()
}

/// The original shows the houses of the map from the start. When another machine goes on with a match that is played for all, the page of whoever had never been at a derrick lost it if somebody had taken it meanwhile, and told him so.
#[test]
fn a_house_of_the_map_stands_for_everybody_as_it_stood_at_the_start_until_he_sees_it() {
    for order in [Order::Exact, FAST] {
        let (mut w, house, _) = houseOf(0, order, true);
        (0..3).for_each(|_| logic::update(&mut w));
        let start = inMind(&w, 3);
        assert_eq!((start.len(), inMind(&w, 2).len()), (1, 0), "{order:?}: player 2 sees it");
        assert_eq!((start[0].owner, start[0].health), (0, 1.0));
        w.now_nobody(|w| {
            let team = w[w.the::<PlayerList>().getNthPlayer(2)].m_defaultTeam;
            let body = Object::getActiveBody(w, house).unwrap();
            w[body].m_currentHealth = 40.0;
            Object_setTeam(w, house, team)
        });
        (0..90).for_each(|_| logic::update(&mut w));
        assert!(inMind(&w, 3) == start, "{order:?}: of what has become of it he knows nothing");
        w.now_nobody(|w| TheGameLogic_destroyObject(w, house));
        (0..90).for_each(|_| logic::update(&mut w));
        assert!(inMind(&w, 3) == start && inMind(&w, 2).is_empty(), "{order:?}: nor that it is gone")
    }
}

/// A scout of player 2 walks past a house of player 1 and away again. He keeps it in mind as it was, also when it burns down behind him, until he comes back.
#[test]
fn a_house_in_the_fog_is_remembered_as_it_was_seen_last() {
    for order in [Order::Exact, FAST] {
        let (mut w, house, scout) = houseAndScout(order, true);
        goTo(&mut w, scout, 120.0);
        assert_eq!(inMind(&w, 2).len(), 0, "{order:?}: he sees it");
        // A machine that takes the state from the very step before he loses sight of it has it in mind for him too: the second machine of a match that is played for all had other sums.
        w.now_nobody(|w| setPosition(&mut w.be(scout), &Coord3D { x: 1500.0, y: 0.0, z: 0.0 }));
        let mut before = Vec::new();
        for left in (0..1000).rev() {
            if !inMind(&w, 2).is_empty() {
                break;
            }
            assert!(left > 0, "{order:?}: he has lost sight of it and does not keep it in mind");
            before.clear();
            w.put_state(&mut before);
            logic::update(&mut w)
        }
        let (sums, kept) = (w.sums(), inMind(&w, 2));
        w.take_state(&mut &before[..]).unwrap();
        logic::update(&mut w);
        assert!(w.sums() == sums && inMind(&w, 2) == kept, "{order:?}: another machine goes on with the same");
        goTo(&mut w, scout, 1500.0);
        let seen = inMind(&w, 2);
        assert_eq!(seen.len(), 1, "{order:?}: he does not see it any more");
        assert_eq!((seen[0].owner, seen[0].place.x, seen[0].damageState), (1, 0.0, BodyDamageType::BODY_PRISTINE));
        assert!((0..PLAYERS).filter(|player| *player != 2).all(|player| inMind(&w, player).is_empty()), "{order:?}: nobody else has seen it");
        // It goes, and somebody else gets its row: nobody knows of either.
        w.now_nobody(|w| TheGameLogic_destroyObject(w, house));
        (0..3).for_each(|_| logic::update(&mut w));
        let template = w[scout].m_template;
        put(&mut w, template, 3, -1500.0);
        (0..3).for_each(|_| logic::update(&mut w));
        assert!(inMind(&w, 2) == seen, "{order:?}: what becomes of it in the fog he does not see");
        let mut bytes = Vec::new();
        w.put_state(&mut bytes);
        goTo(&mut w, scout, 120.0);
        assert_eq!(inMind(&w, 2).len(), 0, "{order:?}: he comes back and sees that it is gone");
    }
}

/// In a room each page works the match out, and nobody asks who sees what. When it goes over to one machine that one knows what everybody has seen before.
#[test]
fn who_is_asked_only_in_the_middle_of_a_game_has_in_mind_what_he_saw_before() {
    for order in [Order::Exact, FAST] {
        let (mut w, house, scout) = houseAndScout(order, false);
        goTo(&mut w, scout, 1500.0);
        assert!(inMind(&w, 2).is_empty(), "{order:?}: nobody has asked");
        let mut state = Vec::new();
        w.put_state(&mut state);
        w.take_state(&mut &state[..]).unwrap();
        PartitionManager::beginsToRemember(&mut w);
        logic::update(&mut w);
        let seen: Vec<_> = inMind(&w, 2).iter().map(|it| it.thing).collect();
        let itsID = w.ask(|w| w.getID(house));
        assert!(seen == [itsID] && (0..PLAYERS).filter(|player| *player != 2).all(|player| inMind(&w, player).is_empty()), "{order:?}");
        goTo(&mut w, scout, 120.0);
        assert!(inMind(&w, 2).is_empty(), "{order:?}: he sees it again")
    }
}

/// What everybody sees and knows is the same after saving and loading, in the original's form for its 16 players and in ours for more.
#[test]
fn what_many_players_see_can_be_saved() {
    for players in [16u8, 40] {
        let begin = || logic::begin(FAST, 3, Arc::new(Rules::default()), players as usize, Arc::new(Threads::new(1)));
        let (mut one, mut other, mut dice) = (begin(), begin(), Dice(7));
        for i in 0..100 {
            let (p, player) = (one.the_mut::<PartitionManager>(), i % players);
            let pos = Coord3D { x: dice.real(4000.0) - 2000.0, y: dice.real(4000.0) - 2000.0, z: 0.0 };
            match i % 4 {
                0 => p.doShroudCover(&pos, 300.0, Players::of(player)),
                1 if i == 1 => p.revealMapForPlayerPermanently(player),
                _ => p.doShroudReveal(&pos, 250.0, Players::of(player)),
            }
            if i % 3 == 0 {
                p.undoShroudReveal(&pos, 250.0, Players::of(player))
            }
        }
        let mut save = xfer::XferSave::forPlayers(players as usize);
        partition::xferPartition(&mut one, &mut save).unwrap();
        let mut load = xfer::XferLoad::new(&save.data).forPlayers(players as usize);
        partition::xferPartition(&mut other, &mut load).unwrap();
        assert_eq!(load.position(), save.data.len());
        assert!(levels(one.the(), players) == levels(other.the(), players), "{players}")
    }
}

/// A map can say that somebody sees a thousand million far.
#[test]
fn who_sees_farther_than_the_map_sees_all_of_it_at_once() {
    let world = Region3D { lo: Coord3D::default(), hi: Coord3D { x: 1200.0, y: 800.0, z: 0.0 } };
    let cells = partition::Cells::new(world, 40.0);
    let seen = |x: Real, y: Real, far: Real| {
        let mut count = 0;
        cells.circleCells(x, y, far, |row| count += row.len());
        count
    };
    assert!((20..cells.count()).contains(&seen(600.0, 400.0, 150.0)));
    let start = std::time::Instant::now();
    for (x, y) in [(600.0, 400.0), (0.0, 0.0), (-4000.0, 9000.0)] {
        for _ in 0..200 {
            assert_eq!((seen(x, y, 20_000.0), seen(x, y, 1e9)), (cells.count(), cells.count()))
        }
    }
    assert!(start.elapsed().as_secs() < 2)
}

/// How high the ground is in a cell is asked step by step, and a map can say that one is two thousand million large.
#[test]
fn a_cell_is_neither_tiny_nor_endless() {
    let world = Region3D { lo: Coord3D::default(), hi: Coord3D { x: 400.0, y: 300.0, z: 0.0 } };
    for (said, is) in [(40.0, 40.0), (2147483647.0, 10_000.0), (0.001, 10.0), (Real::NAN, 10.0)] {
        assert_eq!(partition::Cells::new(world, said).m_cellSize, is)
    }
}
