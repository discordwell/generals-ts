//! Zones that are counted again where the map has changed are those of a map that is counted whole, to the last number.

use enums::{LocomotorSurfaceType, ObjectID};
use math::basetype::{ICoord2D, IRegion2D};
use math::randomvalue::RandomValue;
use paths::*;
use threads::Threads;
use xfer::State;

const SIZE: i32 = 173;

struct Chance(RandomValue);
impl Chance {
    fn upTo(&mut self, most: i32) -> i32 {
        self.0.GameLogicRandomValue(0, most)
    }
}
fn bytesOf(cells: &Cells, zones: &PathfindZoneManager) -> Vec<u8> {
    let mut bytes = Vec::new();
    cells.put(&mut bytes);
    zones.put(&mut bytes);
    bytes
}

#[test]
fn zones_of_what_has_changed_are_those_of_the_whole_map() {
    let extent = IRegion2D { lo: ICoord2D { x: 0, y: 0 }, hi: ICoord2D { x: SIZE - 1, y: SIZE - 31 } };
    let mut chance = Chance(RandomValue::default());
    chance.0.InitRandom(4);
    let mut cells = Cells::new(false, extent);
    let mut layers = vec![PathfindLayer::default(); 15];
    let mut zones = PathfindZoneManager::default();
    zones.allocateBlocks(&extent);
    let (one, several) = (Threads::new(1), Threads::new(3));
    let mut number = 1;
    for round in 0..60 {
        // Lakes, cliffs, buildings and fences that come and go, and a bridge's ends; most rounds change little, and some nothing.
        for _ in 0..if round == 0 { 300 } else { chance.upTo(4) } {
            let (x, y) = (chance.upTo(extent.hi.x), chance.upTo(extent.hi.y));
            let (wide, high) = (chance.upTo(14), chance.upTo(14));
            let what = chance.upTo(6);
            number += 1;
            for i in x..=(x + wide).min(extent.hi.x) {
                for j in y..=(y + high).min(extent.hi.y) {
                    let cell = cells.ground(i, j);
                    match what {
                        0 => cells.setType(cell, CELL_WATER),
                        1 => cells.setType(cell, CELL_CLIFF),
                        2 | 3 => _ = cells.setTypeAsObstacle(cell, ObjectID(number), chance.upTo(20) == 0, what == 3, false),
                        4 => _ = cells.removeObstacle(cell, cells.getObstacleID(cell)),
                        5 => cells.setConnectLayer(cell, 2 + (i % 3) as u8),
                        _ => cells.setType(cell, CELL_CLEAR),
                    }
                }
            }
        }
        let (mut cellsOfAll, mut zonesOfAll, mut layersOfAll) = (cells.clone(), zones.clone(), layers.clone());
        zonesOfAll.calculateAllZones(&mut cellsOfAll, &mut layersOfAll, &extent);
        zones.calculateZones(&mut cells, &mut layers, &extent, if round % 2 == 0 { &several } else { &one });
        assert!(bytesOf(&cells, &zones) == bytesOf(&cellsOfAll, &zonesOfAll), "round {round}");
        assert_eq!(layers.iter().map(|layer| layer.m_zone).collect::<Vec<_>>(), layersOfAll.iter().map(|layer| layer.m_zone).collect::<Vec<_>>());
        // Whoever gets the state from somebody else knows nothing of what has changed, and comes to the same.
        if round % 7 == 3 {
            let bytes = bytesOf(&cells, &zones);
            let mut from = &bytes[..];
            cells.take(&mut from).unwrap();
            zones.take(&mut from).unwrap();
            assert!(from.is_empty())
        }
    }
    let ground = LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32;
    let mut all: Vec<u32> = (0..cells.groundCount()).map(|cell| zones.getEffectiveZone(ground, false, cells.getZone(Cell(cell as u32)))).collect();
    all.sort_unstable();
    all.dedup();
    assert!(all.len() > 20, "the map has too few zones to tell anything")
}

/// Fences and buildings of a map, one after the other: whoever remembers which blocks have nothing to find comes to the same zones as who looks at each cell each time.
#[test]
fn a_cell_that_finds_no_zone_is_not_asked_again_until_something_beside_it_changes() {
    let extent = IRegion2D { lo: ICoord2D { x: 0, y: 0 }, hi: ICoord2D { x: SIZE - 1, y: SIZE - 31 } };
    let mut chance = Chance(RandomValue::default());
    chance.0.InitRandom(5);
    let mut cells = Cells::new(false, extent);
    let mut zones = PathfindZoneManager::default();
    zones.allocateBlocks(&extent);
    for cell in (0..cells.groundCount() as u32).map(Cell) {
        if chance.upTo(2) == 0 {
            cells.setType(cell, CELL_CLIFF)
        }
    }
    zones.calculateZones(&mut cells, &mut vec![PathfindLayer::default(); 15], &extent, &Threads::new(1));
    let cellsOf = |bounds: &IRegion2D| (bounds.lo.x..=bounds.hi.x).flat_map(|i| (bounds.lo.y..=bounds.hi.y).map(move |j| (i, j))).collect::<Vec<_>>();
    let (mut all, mut passedOver) = ((cells.clone(), zones.clone()), 0);
    for number in 1..500 {
        let (x, y) = (chance.upTo(extent.hi.x), chance.upTo(extent.hi.y));
        let size = if chance.upTo(2) == 0 { 7 } else { 0 };
        let thing = IRegion2D { lo: ICoord2D { x, y }, hi: ICoord2D { x: (x + size).min(extent.hi.x), y: (y + size).min(extent.hi.y) } };
        // The bounds of a fence reach to the end of the map.
        let bounds = if size == 0 { IRegion2D { lo: thing.lo, hi: extent.hi } } else { thing };
        let what = chance.upTo(5);
        passedOver += cellsOf(&extent).iter().filter(|(i, j)| cells.getZone(cells.ground(*i, *j)) == 0 && !cells.mayFindZone(cells.ground(*i, *j))).count();
        for (cells, zones, isForgetful) in [(&mut cells, &mut zones, false), (&mut all.0, &mut all.1, true)] {
            for (i, j) in cellsOf(&thing) {
                let cell = cells.ground(i, j);
                let isOther = match what {
                    0 => cells.removeObstacle(cell, cells.getObstacleID(cell)),
                    // It keeps its zone, which the one beside it can take now.
                    1 => {
                        cells.setType(cell, if number % 2 == 0 { CELL_CLIFF } else { CELL_CLEAR });
                        false
                    }
                    _ => cells.setTypeAsObstacle(cell, ObjectID(number), false, size == 0, false),
                };
                if isOther {
                    zones.forgetZone(cells, i, j)
                }
            }
            if isForgetful {
                cellsOf(&extent).iter().for_each(|(i, j)| cells.findsZone(cells.ground(*i, *j), true))
            }
            zones.updateZonesForModify(cells, &bounds, &extent)
        }
        assert!(bytesOf(&cells, &zones) == bytesOf(&all.0, &all.1), "thing {number}")
    }
    assert!(passedOver > 1000, "only {passedOver} times a cell was passed over")
}
