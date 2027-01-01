//! Maps and saved games that somebody else has made: whatever a file says of itself, it is read to its end, or it is not taken. None of these may take longer than a moment or more memory than the file is worth.
use formats::datachunk::{CorruptFile, DataChunkInput};
use ground::{MapFile, PolygonTrigger, TerrainLogic, WorldHeightMap};
use math::basetype::Coord3D;
use math::trig::normalizeAngle;
use text::NameKeyGenerator;
use xfer::{Snapshot, Xfer, XferLoad};

const MANY: i32 = i32::MAX;
/// The chunks of a file are numbered by this list.
const KINDS: [&str; 8] = ["End", "HeightMapData", "BlendTileData", "ObjectsList", "Object", "PolygonTriggers", "SidesList", "WaypointsList"];

fn ints(numbers: &[i32]) -> Vec<u8> {
    numbers.iter().flat_map(|it| it.to_le_bytes()).collect()
}
fn reals(numbers: &[f32]) -> Vec<u8> {
    numbers.iter().flat_map(|it| it.to_le_bytes()).collect()
}
fn chunk(kind: &str, version: u16, content: &[u8]) -> Vec<u8> {
    let id = KINDS.iter().position(|it| *it == kind).unwrap() as u32 + 1;
    [&id.to_le_bytes()[..], &version.to_le_bytes(), &(content.len() as i32).to_le_bytes(), content].concat()
}
fn named(names: &[(String, u32)]) -> Vec<u8> {
    let mut all = [b"CkMp", &(names.len() as i32).to_le_bytes()[..]].concat();
    for (name, id) in names {
        all.push(name.len() as u8);
        all.extend(name.as_bytes());
        all.extend(id.to_le_bytes())
    }
    all
}
/// 8 by 8 cells, of which these are played on
fn heights(borders: &[[i32; 2]]) -> Vec<u8> {
    chunk("HeightMapData", 4, &[ints(&[8, 8, 0, borders.len() as i32]), ints(borders.as_flattened()), ints(&[64]), vec![0; 64]].concat())
}
fn read(chunks: &[Vec<u8>]) -> Result<MapFile, CorruptFile> {
    let names: Vec<_> = KINDS.iter().zip(1..).map(|(name, id)| (name.to_string(), id)).collect();
    let all = [named(&names), chunks.concat(), chunk("End", 1, &[0; 4])].concat();
    MapFile::read(&all, &mut NameKeyGenerator::default(), (0.0, 0.0), true)
}

#[test]
fn what_is_played_on_is_no_more_than_the_largest_map_has() {
    assert_eq!(read(&[heights(&[[8, 8], [-8, 0]])]).unwrap().heights.m_boundaries.len(), 2);
    for border in [[1_000_000, 8], [8, 1_000_000], [8192, 8192]] {
        assert!(read(&[heights(&[border])]).is_err(), "{border:?}")
    }
}

#[test]
fn lists_of_a_map_end_with_the_file_and_none_is_longer_than_that_of_any_map_by_far() {
    // What comes before the count, and whether it has an end of its own
    for (kind, before, hasEnd) in [("PolygonTriggers", vec![], true), ("SidesList", vec![0], true), ("WaypointsList", vec![], false)] {
        let list = |count: i32| read(&[heights(&[[8, 8]]), chunk(kind, 3, &ints(&[before.clone(), vec![count]].concat()))]);
        assert!(list(9999).is_ok(), "{kind}");
        assert_eq!(list(MANY).is_err(), hasEnd, "{kind}")
    }
}

#[test]
fn things_stand_on_the_map_or_beside_it_and_nowhere_else() {
    let places = [(10.0, 20.0), (f32::INFINITY, 20.0), (10.0, f32::NAN), (1e30, 20.0), (10.0, -1e9), (-3000.0, 900_000.0)];
    let things = places.map(|(x, y)| chunk("Object", 3, &[reals(&[x, y, 0.0, 1e30]), ints(&[0]), vec![0; 4]].concat()));
    let map = read(&[heights(&[[8, 8]]), chunk("ObjectsList", 3, &things.concat())]).unwrap();
    let there: Vec<_> = map.objects.iter().map(|it| (it.m_location.x, it.m_location.y, it.m_angle)).collect();
    assert_eq!(there, [(10.0, 20.0, 0.0), (-3000.0, 900_000.0, 0.0)]);
}

#[test]
fn a_second_list_of_things_takes_the_place_of_the_first_unless_it_is_empty() {
    let list = |places: &[[f32; 3]]| {
        let things: Vec<_> = places.iter().map(|[x, y, z]| chunk("Object", 3, &[reals(&[*x, *y, *z, 0.0]), ints(&[0]), vec![0; 4]].concat())).collect();
        chunk("ObjectsList", 3, &things.concat())
    };
    let there = |lists: &[Vec<u8>]| -> Vec<f32> {
        read(&[vec![heights(&[[8, 8]])], lists.to_vec()].concat()).unwrap().objects.iter().map(|it| it.m_location.x).collect()
    };
    let (two, tooHigh) = (list(&[[1.0, 0.0, 0.0], [2.0, 0.0, 0.0]]), [9.0, 0.0, 1e6]);
    assert_eq!(there(&[two.clone(), list(&[tooHigh, [3.0, 0.0, 0.0], [4.0, 0.0, 0.0]])]), [3.0, 4.0]);
    assert_eq!(there(&[two.clone(), list(&[])]), [1.0, 2.0]);
    assert_eq!(there(&[two, list(&[tooHigh])]), [1.0, 2.0])
}

#[test]
fn what_lies_on_the_ground_comes_behind_the_ground() {
    assert!(read(&[chunk("BlendTileData", 8, &ints(&[0])), heights(&[[8, 8]])]).is_err());
}

#[test]
fn of_many_names_each_is_found_at_once_and_of_several_with_a_number_the_last_one() {
    const COUNT: u32 = 200_000;
    let mut names: Vec<(String, u32)> = (0..COUNT).map(|i| (format!("name {i}"), i ^ 1)).collect();
    names.push(("again".into(), 7));
    let all = [named(&names), vec![0; 4]].concat();
    let file = DataChunkInput::new(&all);
    assert_eq!(file.getName(7), b"again");
    assert!((0..COUNT).filter(|id| *id != 7).all(|id| file.getName(id) == format!("name {}", id ^ 1).as_bytes()));
}

#[test]
fn an_angle_that_never_comes_back_into_the_circle_is_none() {
    for angle in [f32::NAN, f32::INFINITY, f32::NEG_INFINITY, 1e30, -3e8] {
        assert_eq!(normalizeAngle(angle), 0.0)
    }
    assert!((normalizeAngle(7.0) - (7.0 - 2.0 * std::f32::consts::PI)).abs() < 1e-5)
}

#[test]
fn a_thousand_areas_as_large_as_a_world_need_no_table_and_each_place_is_in_those_in_which_it_lies() {
    for count in [3, 1000] {
        let area = |i: i32| {
            let far = 90_000 + i;
            let corners = [-far, -far, 0, far, -far, 0, far, far, 0, -far, far, 0];
            [vec![1, 0, b'a'], ints(&[i]), vec![0, 0], ints(&[0, 4]), ints(&corners)].concat()
        };
        let all: Vec<u8> = (0..count).flat_map(area).collect();
        let map = read(&[heights(&[[8, 8]]), chunk("PolygonTriggers", 3, &[ints(&[count]), all].concat())]).unwrap();
        assert_eq!(map.triggers.len(), count as usize);
        let mut ground = TerrainLogic::new(WorldHeightMap::flat(8, 8, 0));
        ground.setTriggers(map.triggers);
        for (x, y) in [(0, 0), (-90_001, 5), (90_002, 90_002), (70_000, -70_000), (95_000, 0)] {
            let here = |it: &&PolygonTrigger| it.pointInTrigger(x, y);
            assert_eq!(ground.areasAt(x, y).count(), ground.m_triggers.iter().filter(here).count(), "{count} areas, {x} {y}")
        }
    }
}

#[test]
fn a_building_far_from_the_map_moves_no_ground() {
    let mut ground = TerrainLogic::new(WorldHeightMap::flat(8, 8, 9));
    let large = |m_majorRadius: f32| object::GeometryInfo { m_majorRadius, m_minorRadius: m_majorRadius, ..Default::default() };
    ground.createCraterInTerrain(&Coord3D { x: 9_000_000.0, y: 9_000_000.0, z: 0.0 }, &large(50.0));
    ground.flattenTerrain(&Coord3D { x: 500.0, y: 2e10, z: 0.0 }, 0.0, &large(100.0));
    assert!(ground.m_map.m_data.iter().all(|z| *z == 9))
}

#[test]
fn a_way_of_more_points_than_the_file_has_bytes_is_none() {
    let mut path = object::Path::default();
    assert!(path.xfer(&mut XferLoad::new(&[vec![1], ints(&[MANY]), vec![0; 64]].concat())).is_err());
    let mut list = vec![5u32];
    assert!(xfer::resized::<u32, _>(&mut list, &mut XferLoad::new(&ints(&[-1, 1, 2]))).is_err());
    assert!(xfer::resized::<u32, _>(&mut list, &mut XferLoad::new(&ints(&[2, 1, 2]))).is_ok());
    assert_eq!(list, [1, 2])
}

#[test]
fn a_packed_map_that_says_it_is_larger_than_any_map_is_not_unpacked() {
    for size in [-1, (256 << 20) + 1, MANY] {
        for kind in [b"EAR\0", b"ZL5\0", b"NOX\0", b"EAB\0", b"EAH\0"] {
            assert!(files::decompressData([&kind[..], &size.to_le_bytes(), &[0x78, 0x9c], &[0; 64]].concat()).is_none())
        }
    }
}

#[test]
fn a_block_of_a_saved_game_lies_in_the_file() {
    for (size, isThere) in [(4, true), (0, true), (5, false), (-1, false), (-8, false), (MANY, false)] {
        assert_eq!(XferLoad::new(&[ints(&[size]), vec![0; 4]].concat()).beginBlock().is_ok(), isThere, "{size}")
    }
}
