//! Grounds that are made anew only where the map has changed are those that somebody makes who sees the map for the first time, and so is what a search remembers.

use crate::gates::Goal;
use crate::ground::{Asked, Ground, Kind, LargeMap, News, Shape};
use crate::trace::{Search, goneAfter, withDesk};
use enums::{LocomotorSurfaceType, ObjectID, PathfindLayerEnum};
use math::basetype::{Coord2D, Coord3D, ICoord2D, IRegion2D, Region2D};
use math::randomvalue::RandomValue;
use object::Players;
use paths::{CELL_CLEAR, CELL_CLIFF, CELL_WATER, Cell, Cells, Changed, Footprint, Pathfinder, Touched, Viewer};
use std::collections::BTreeMap;
use threads::Threads;
use xfer::State;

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
fn news<'a>(touched: &'a mut Touched, wanted: &'a [Kind]) -> News<'a> {
    News { touched, wanted, asked: &[], known: Changed::default() }
}
/// Everything that somebody can ask of them
fn compare(now: &Ground, new: &Ground, shape: &Shape, round: i32) {
    assert_eq!(now.gateCount, new.gateCount, "round {round}");
    for gate in 0..now.gateCount as u32 {
        assert_eq!(now.gateWidth(gate), new.gateWidth(gate), "round {round}, gate {gate}");
        assert_eq!([0, 1].map(|side| now.gateTile(gate, side)), [0, 1].map(|side| new.gateTile(gate, side)), "round {round}, gate {gate}")
    }
    let mut parts = BTreeMap::new();
    for tile in 0..shape.tileCount() as u32 {
        assert!(now.plot(tile).cells == new.plot(tile).cells, "round {round}, tile {tile}: cells");
        assert_eq!(now.gatesOf(tile), new.gatesOf(tile), "round {round}, tile {tile}");
        assert!(now.fields(tile).gate == new.fields(tile).gate && now.fields(tile).part == new.fields(tile).part, "round {round}, tile {tile}");
        assert_eq!(now.between(shape, tile), new.between(shape, tile), "round {round}, tile {tile}");
        for (slot, gate) in now.gatesOf(tile).iter().enumerate() {
            let side = (now.gateTile(*gate, 0) != tile) as u32;
            assert_eq!([now, new].map(|ground| ground.gateSlot(*gate, side)), [slot as u8; 2], "round {round}, gate {gate}");
            assert_eq!(now.gateAt(*gate), new.gateAt(*gate), "round {round}, gate {gate}");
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
        let mut touched = pf.m_cells.takeChanged();
        // A building of which nothing stands yet
        let isSite = |id: ObjectID| id.0 % 5 == 0 && id.0 + 3 > number;
        map.renew(&pf, &threads, news(&mut touched, &kinds), round as u32 + 1, isSite);
        pf.m_cells.giveBack(touched);
        still += (0..kinds.len()).filter(|i| round > 0 && map.at(*i).alone.isConnected()).count();
        map.prepare(&threads, 50);
        let mut whole = LargeMap::default();
        whole.renew(&pf, &threads, news(&mut Touched::default(), &kinds), round as u32 + 1, isSite);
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

/// What a player does not know does not stand on his ground: it is to the last cell and gate that of a map on which only what he has come to know of has happened, and then when he has come to know of it.
#[test]
fn the_ground_of_a_player_is_that_of_a_map_without_what_he_does_not_know() {
    const ME: u8 = 1;
    let extent = IRegion2D { lo: ICoord2D { x: 0, y: 0 }, hi: ICoord2D { x: WIDTH - 1, y: HEIGHT - 1 } };
    let mut chance = Chance(RandomValue::default());
    chance.0.InitRandom(5);
    let begin = || Pathfinder { m_cells: Cells::new(false, extent), m_logicalExtent: extent, ..Default::default() };
    let (mut all, mut his) = (begin(), begin());
    all.m_known.begin(true);
    let everybody = Players::of(0) | Players::of(ME);
    let ground = LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32;
    let kinds: Vec<Kind> = [0, 1, 2].map(|radius| Kind { surfaces: ground, isCrusher: radius == 1, radius, isInside: false }).to_vec();
    let asked: Vec<Asked> = kinds.iter().flat_map(|kind| [((0, *kind), 0), ((ME, *kind), 0)]).collect();
    let threads = Threads::new(3);
    let (mut map, mut there, mut number, mut others) = (LargeMap::default(), BTreeMap::<ObjectID, Footprint>::new(), 0, [0; 3]);
    let (mut before, mut still) = (vec![(0, Vec::new()); 3], 0);
    // What he takes to stand there
    let mut known = BTreeMap::<ObjectID, Footprint>::new();
    for round in 0..120 {
        let mut seen = Vec::new();
        for _ in 0..if round == 0 { 40 } else { 1 + chance.upTo(3) } {
            let isSeen = chance.upTo(2) == 0;
            if chance.upTo(2) == 0
                && let Some(id) = there.keys().nth(chance.upTo(there.len() as i32) as usize).copied()
                && !seen.iter().any(|(other, _)| *other == id)
            {
                all.putFootprint(&there.remove(&id).unwrap(), false, false);
                seen.push((id, isSeen));
                continue;
            }
            number += 1;
            let isWall = chance.upTo(4) == 0;
            let at = |chance: &mut Chance, most: i32| chance.upTo(10 * most - 1) as f32;
            let it = Footprint {
                id: ObjectID(number),
                pos: Coord3D { x: at(&mut chance, WIDTH), y: at(&mut chance, HEIGHT), z: 0.0 },
                isBox: isWall || chance.upTo(1) == 0,
                isRubble: chance.upTo(9) == 0,
                angle: chance.upTo(31) as f32 / 10.0,
                halfX: if isWall { 300.0 } else { 20.0 + chance.upTo(60) as f32 },
                halfY: 10.0 + chance.upTo(40) as f32,
                ..Default::default()
            };
            let it = Footprint { left: it.halfX, ..it };
            all.putFootprint(&it, true, false);
            there.insert(it.id, it.clone());
            seen.push((it.id, isSeen))
        }
        // And some of what stands or lies about he comes to see now.
        let sees = |id: ObjectID| seen.iter().find(|(new, _)| *new == id).map_or((id.0 + round) % 7 == 0, |(_, isSeen)| *isSeen);
        let mut events = seen.clone();
        events.retain(|(_, isSeen)| *isSeen);
        let frame = round as u32;
        let found = all.m_known.settle(&all.m_cells, Some(frame), everybody, |id, _, _| if sees(id) { everybody } else { Players::of(0) });
        let learned = found.iter().filter(|it| it.players.has(ME)).map(|it| (it.id, true));
        for (id, _) in events.into_iter().chain(learned) {
            let (was, now) = (known.get(&id).cloned(), there.get(&id).cloned());
            if was != now {
                was.iter().for_each(|it| _ = his.putFootprint(it, false, false));
                now.iter().for_each(|it| _ = his.putFootprint(it, true, false));
                match now {
                    Some(it) => known.insert(id, it),
                    None => known.remove(&id),
                };
            }
        }
        let own = all.m_known.of(&all.m_cells, Viewer::Player(ME));
        for cell in (0..(WIDTH * HEIGHT) as u32).map(Cell) {
            let (mine, real) = ((own.getType(cell), own.getPinched(cell), own.getObstacleID(cell)), &his.m_cells);
            let at = (cell.0 as i32 / HEIGHT, cell.0 as i32 % HEIGHT);
            assert_eq!(mine, (real.getType(cell), real.getPinched(cell), real.getObstacleID(cell)), "round {round}, cell {at:?}")
        }
        let mut touched = all.m_cells.takeChanged();
        let known_ = all.m_known.takeChanged();
        // A building of which nothing stands yet
        let isSite = |id: ObjectID| id.0 % 5 == 0 && id.0 + 3 > number;
        map.renew(&all, &threads, News { touched: &mut touched, wanted: &kinds, asked: &asked, known: known_ }, frame + 1, isSite);
        all.m_cells.giveBack(touched);
        let mut whole = LargeMap::default();
        whole.renew(&his, &threads, news(&mut Touched::default(), &kinds), frame + 1, isSite);
        for (i, kind) in kinds.iter().enumerate() {
            let (at, version) = map.find(*kind, Viewer::Player(ME)).unwrap();
            let (truth, own) = (map.at(i), map.at(at));
            // What he does not know does not show in the number either.
            let plots: Vec<_> = (0..map.shape.tileCount() as u32).map(|tile| own.alone.plot(tile).cells).collect();
            assert_eq!(version == before[i].0, plots == before[i].1, "round {round}: version {version}");
            still += (version == before[i].0) as i32;
            before[i] = (version, plots);
            compare(&own.alone, &whole.at(i).alone, &map.shape, round);
            compare(&own.crowd, &whole.at(i).crowd, &map.shape, round);
            others[i] += (0..map.shape.tileCount() as u32).filter(|tile| truth.alone.plot(*tile).cells != own.alone.plot(*tile).cells).count()
        }
        // Whoever comes late gets the same.
        let (mut bytes, mut again, mut late) = (Vec::new(), Vec::new(), Pathfinder::default());
        all.m_known.put(&mut bytes);
        late.m_known.take(&mut &bytes[..]).unwrap();
        late.m_known.put(&mut again);
        assert!(bytes == again, "round {round}: another state")
    }
    assert!(others.iter().all(|count| *count > 500), "he hardly ever took anything to be otherwise than it was: {others:?}");
    assert!(still > 10, "his ground was another one nearly each time: the same {still} times")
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
