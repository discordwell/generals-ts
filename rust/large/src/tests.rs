//! Grounds that are made anew only where the map has changed are those that somebody makes who sees the map for the first time, and so is what a search remembers.

use crate::gates::Goal;
use crate::ground::{Ground, Kind, LargeMap, Shape};
use crate::trace::{Search, goneAfter, withDesk};
use enums::{LocomotorSurfaceType, ObjectID, PathfindLayerEnum};
use math::basetype::{Coord2D, ICoord2D, IRegion2D, Region2D};
use math::randomvalue::RandomValue;
use paths::{CELL_CLEAR, CELL_CLIFF, CELL_WATER, Cells, Pathfinder};
use std::collections::BTreeMap;
use threads::Threads;

const WIDTH: i32 = 231;
const HEIGHT: i32 = 180;
const BRIDGE: PathfindLayerEnum = PathfindLayerEnum(2);

struct Chance(RandomValue);
impl Chance {
    fn upTo(&mut self, most: i32) -> i32 {
        self.0.GameLogicRandomValue(0, most)
    }
}
fn goalsOf(ground: &Ground, tiles: usize, chance: &mut Chance) -> Vec<(Goal, u32)> {
    let mut goals = Vec::new();
    while goals.len() < 12 {
        let (tile, from) = (chance.upTo(tiles as i32 - 1) as u32, chance.upTo(tiles as i32 - 1) as u32);
        let gates = &ground.fields(tile).gate;
        // From near and from far
        let from = if goals.len() % 3 == 0 { from } else { (tile + from % 3).min(tiles as u32 - 1) };
        if let Some(gate) = gates.first() {
            goals.push((Goal { tile, square: 0, shift: 3, slot: 0, middle: *gate }, from))
        }
    }
    goals
}
/// Everything that somebody can ask of them
fn compare(now: &Ground, new: &Ground, shape: &Shape, round: i32) {
    assert!(now.cells == new.cells, "round {round}: cells");
    assert_eq!(now.gateCount, new.gateCount, "round {round}");
    assert!(now.gateTile == new.gateTile && now.gateWidth == new.gateWidth, "round {round}: gates");
    let mut parts = BTreeMap::new();
    for tile in 0..shape.tileCount() as u32 {
        assert_eq!(now.gatesOf(tile), new.gatesOf(tile), "round {round}, tile {tile}");
        assert!(now.fields(tile).gate == new.fields(tile).gate && now.fields(tile).part == new.fields(tile).part, "round {round}, tile {tile}");
        assert_eq!(now.between(shape, tile), new.between(shape, tile), "round {round}, tile {tile}");
        for (slot, gate) in now.gatesOf(tile).iter().enumerate() {
            let side = (now.gateTile[*gate as usize * 2] != tile) as usize;
            assert_eq!(
                (now.gateSlot[*gate as usize * 2 + side], new.gateSlot[*gate as usize * 2 + side]),
                (slot as u8, slot as u8),
                "round {round}, gate {gate}"
            );
            assert_eq!(*parts.entry(now.partOfGate(*gate)).or_insert(new.partOfGate(*gate)), new.partOfGate(*gate), "round {round}, gate {gate}")
        }
    }
    let mut others: Vec<u32> = parts.values().copied().collect();
    others.sort_unstable();
    others.dedup();
    assert_eq!(others.len(), parts.len(), "round {round}: two parts in place of one")
}

#[test]
fn a_ground_that_is_made_anew_in_parts_is_the_whole_one() {
    let extent = IRegion2D { lo: ICoord2D { x: 0, y: 0 }, hi: ICoord2D { x: WIDTH - 1, y: HEIGHT - 1 } };
    let mut chance = Chance(RandomValue::default());
    chance.0.InitRandom(11);
    let mut pf = Pathfinder { m_cells: Cells::new(false, extent), m_logicalExtent: extent, ..Default::default() };
    pf.m_layers[BRIDGE.0 as usize].init(BRIDGE, true);
    let bounds = Region2D { lo: Coord2D { x: 300.0, y: 400.0 }, hi: Coord2D { x: 900.0, y: 500.0 } };
    pf.m_layers[BRIDGE.0 as usize].allocateCells(&mut pf.m_cells, &extent, &bounds);
    let ground = LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32;
    let cliff = LocomotorSurfaceType::LOCOMOTORSURFACE_CLIFF.0 as u32;
    let kinds: Vec<Kind> = [(ground, false, 0), (ground, true, 1), (ground | cliff, false, 0), (ground, false, 2)]
        .map(|(surfaces, isCrusher, radius)| Kind { surfaces, isCrusher, radius, isInside: false })
        .to_vec();
    let threads = Threads::new(3);
    let (mut map, mut number, mut kept, mut tails, mut still) = (LargeMap::default(), 1, 0, [0; 2], 0);
    for round in 0..40 {
        for _ in 0..if round == 0 { 260 } else { 1 + chance.upTo(2) } {
            let (x, y) = (chance.upTo(WIDTH - 1), chance.upTo(HEIGHT - 1));
            let (wide, high) = (chance.upTo(12), chance.upTo(12));
            let what = chance.upTo(if round == 0 { 5 } else { 4 });
            number += 1;
            for i in x..=(x + wide).min(WIDTH - 1) {
                for j in y..=(y + high).min(HEIGHT - 1) {
                    let (cells, bridge) = (&mut pf.m_cells, &pf.m_layers[BRIDGE.0 as usize]);
                    let cell = cells.ground(i, j);
                    let onBridge = bridge.getCell(cells, i, j);
                    match what {
                        0 | 1 => _ = cells.setTypeAsObstacle(cell, ObjectID(number), false, what == 1, false),
                        2 => _ = cells.removeObstacle(cell, cells.getObstacleID(cell)),
                        // Walls with holes make borders ragged.
                        3 if (i + j) % 3 == 0 => cells.setType(cell, CELL_CLIFF),
                        4 if onBridge.is_some() => {
                            let isOpen = chance.upTo(3) > 0;
                            cells.setConnectLayer(cell, if isOpen { BRIDGE.0 as u8 } else { 0 });
                            cells.setConnectLayer(onBridge.unwrap(), PathfindLayerEnum::LAYER_GROUND.0 as u8)
                        }
                        5 => cells.setType(cell, if number % 3 == 0 { CELL_WATER } else { CELL_CLEAR }),
                        _ => {}
                    }
                }
            }
        }
        let mut touched = std::mem::take(&mut pf.m_cells.m_changed);
        // A building of which nothing stands yet
        let isSite = |id: ObjectID| id.0 % 5 == 0 && id.0 + 3 > number;
        map.renew(&pf, &threads, &mut touched, round as u32 + 1, &kinds, isSite);
        pf.m_cells.m_changed = touched;
        still += (0..kinds.len()).filter(|i| round > 0 && map.at(*i).alone.isConnected()).count();
        map.prepare(&threads, 50);
        let mut whole = LargeMap::default();
        whole.renew(&pf, &threads, &mut [], round as u32 + 1, &kinds, isSite);
        for i in 0..kinds.len() {
            for (now, new) in [(&map.at(i).alone, &whole.at(i).alone), (&map.at(i).crowd, &whole.at(i).crowd)] {
                compare(now, new, &map.shape, round);
                kept += now.memory.count();
                let most = map.shape.tileCount() as u32;
                tails[0] += (now.gateCount > 6 * most as usize) as u32;
                tails[1] += (0..most).any(|tile| now.gatesOf(tile).len() > 12) as u32;
                withDesk(|desk| {
                    let search = Search { shape: &map.shape, ground: now, frame: 1, desk };
                    for i in 0..6 {
                        let (from, other) = (chance.upTo(WIDTH * HEIGHT - 1) as u32, chance.upTo(WIDTH * HEIGHT - 1) as u32);
                        let part = if i % 2 == 0 { search.partOf(other) } else { None };
                        let whole = search.nearestOpen(from, part, WIDTH.max(HEIGHT));
                        assert_eq!(search.nearestByTiles(from, part), whole, "round {round}: near {from}, part {part:?}")
                    }
                });
                for (goal, from) in goalsOf(now, map.shape.tileCount(), &mut chance) {
                    let (one, other) = (now.memory.ways(now, &map.shape, goal, from, 1, None), new.memory.ways(new, &whole.shape, goal, from, 1, None));
                    for gate in now.gatesOf(from) {
                        assert!(one.cost(*gate) == other.cost(*gate) && one.next(*gate) == other.next(*gate), "round {round}: the way from gate {gate}")
                    }
                }
            }
        }
    }
    assert!(kept > 100, "no search was ever kept");
    assert!(still > 20, "what hangs together was worked out anew nearly each time: kept {still} times");
    assert!(tails[0] > 20 && tails[1] > 20, "no border was ragged, or no tile had many gates: {tails:?}")
}

/// Somebody who counts how far he still has to fly remembers the corner from which he counted last. One that lies behind him is gone, and a match has ended for it.
#[test]
fn whoever_has_passed_corners_counts_on_from_one_that_is_there() {
    use moving::PathMembers;
    let mut path = object::Path::newInstance();
    let at = |x: f32| math::basetype::Coord3D { x, y: 0.0, z: 0.0 };
    (0..5).for_each(|i| path.appendNode(&at(100.0 * i as f32), PathfindLayerEnum::LAYER_GROUND));
    paths::chain(&mut path);
    assert_eq!(path.computeFlightDistToGoal(&at(310.0)), (90.0, at(400.0)));
    crate::follow::dropFirst(&mut path, 3);
    assert_eq!(path.m_nodes.len(), 2);
    assert_eq!(path.computeFlightDistToGoal(&at(310.0)), (90.0, at(400.0)))
}

/// A line is looked at only as far as it stays on the map. It was thought to end a cell farther in than it does when it goes to the left or down and its last step lies just between two cells: a tank at the edge of the map then looked beside the map, and
/// the match was over for everybody.
#[test]
fn a_line_ends_where_it_is_thought_to_end() {
    for (dx, dy) in (-30..=30).flat_map(|dx| (-30..=30).map(move |dy| (dx, dy))) {
        let (long, short) = (i32::max(i32::abs(dx), i32::abs(dy)), i32::min(i32::abs(dx), i32::abs(dy)));
        // As Search::lineCost goes
        let (mut aside, mut part) = (0, long >> 1);
        for step in 1..=long {
            part += short;
            if part >= long {
                part -= long;
                aside += 1
            }
            let (x, y) = if dx.abs() >= dy.abs() { (step, aside) } else { (aside, step) };
            let end = (goneAfter(step, dx, long), goneAfter(step, dy, long));
            assert_eq!(end, (x * dx.signum(), y * dy.signum()), "{step} steps of {dx} {dy}")
        }
    }
}
