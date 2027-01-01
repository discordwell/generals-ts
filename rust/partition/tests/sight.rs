//! What each player sees, held against the counters of the original: one for each player and cell.

use enums::*;
use math::basetype::Coord3D;
use object::*;
use partition::PartitionManager;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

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
fn levels(p: &PartitionManager) -> Vec<[Level; PLAYERS as usize]> {
    (0..p.cells.count()).map(|cell| std::array::from_fn(|player| p.sight.levels(player as u8, cell))).collect()
}

#[test]
fn circles_of_sight_and_shroud_leave_what_the_original_has() {
    let mut w = world(FAST, 1, Rules::default());
    let p = w.the_mut::<PartitionManager>();
    let mut theirs = vec![[[1i16, 0]; PLAYERS as usize]; p.cells.count()];
    assert_eq!(levels(p), theirs, "before anybody has looked");
    let mut dice = Dice(5);
    let mut there: Vec<(bool, Coord3D, f32, Players)> = Vec::new();
    for round in 0..600 {
        let (isNew, circle) = if there.is_empty() || dice.below(5) < 3 {
            let pos = Coord3D { x: dice.real(1400.0) - 700.0, y: dice.real(1400.0) - 700.0, z: 0.0 };
            // One player, or some who see together
            let players = Players([1, 2, 6, 8, 56, 63][dice.below(6)]);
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
            (0..PLAYERS).filter(|player| players.has(*player)).for_each(|player| change(&mut theirs[cell][player as usize]))
        }
        match (isLook, isNew) {
            (true, true) => p.doShroudReveal(&pos, radius, players),
            (true, false) => p.undoShroudReveal(&pos, radius, players),
            (false, true) => p.doShroudCover(&pos, radius, players),
            (false, false) => p.undoShroudCover(&pos, radius, players),
        }
        // The whole map, once, for good, and dark again
        let player = dice.below(PLAYERS as usize);
        let all = theirs.iter_mut().map(|cell| &mut cell[player]);
        match round % 100 {
            20 => {
                p.revealMapForPlayer(player as u8);
                all.for_each(|it| {
                    addLooker(it);
                    removeLooker(it)
                })
            }
            40 => {
                p.revealMapForPlayerPermanently(player as u8);
                all.for_each(addLooker);
                assert_eq!(levels(p), theirs, "round {round}, all for player {player}");
                p.undoRevealMapForPlayerPermanently(player as u8);
                theirs.iter_mut().for_each(|cell| removeLooker(&mut cell[player]))
            }
            60 => {
                p.shroudMapForPlayer(player as u8);
                all.for_each(|it| {
                    addShrouder(it);
                    removeShrouder(it)
                })
            }
            _ => {}
        }
        assert_eq!(levels(p), theirs, "round {round}")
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
