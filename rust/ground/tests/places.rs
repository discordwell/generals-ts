//! Where the events of a pack put their places, areas and ways on a map. test/eventplaces.test.ts has written places.txt, the lines and what they come to, out of the engine in TypeScript: here it has to be the same.

use ground::{TerrainLogic, Waypoint, WorldHeightMap};
use math::basetype::{Coord3D, ICoord2D};
use rules::{Change, Changes, EventLine};
use std::fmt::Write;

#[test]
fn places_areas_and_ways_come_to_the_same_numbers_in_both_engines() {
    let text = include_str!("places.txt");
    let (lines, wanted) = text.split_once("\n\n").unwrap();
    let changes = Changes::read(format!("B1*x*1|{}", lines.replace(':', "%3A").replace('\n', "|")).as_bytes()).unwrap();
    let lines: Vec<EventLine> = changes.all.into_iter().filter_map(|it| if let Change::Event(line) = it { Some(line) } else { None }).collect();

    let mut map = WorldHeightMap::flat(230, 180, 0);
    map.m_boundaries = vec![ICoord2D { x: 200, y: 150 }];
    let mut ground = TerrainLogic::new(map);
    for (i, (name, x, y)) in [("Player_1_Start", 300.0, 250.0), ("Player_2_Start", 1650.0, 1210.0), ("Gate", 40.0, 700.0)].into_iter().enumerate() {
        ground.m_waypoints.0.insert(0, Waypoint { m_id: i as i32 + 1, m_name: name.into(), m_location: Coord3D { x, y, z: 0.0 }, ..Default::default() })
    }
    ground.addEventPlaces(&lines, true);

    let mut told = String::new();
    let all = &ground.m_waypoints.0;
    for way in all {
        let links: Vec<String> = way.m_links.iter().map(|at| text::shown(&all[*at as usize].m_name).to_string()).collect();
        let line = format!(
            "{} {}: {} {} \"{}\" {}",
            way.m_id,
            text::shown(&way.m_name),
            way.m_location.x as f64,
            way.m_location.y as f64,
            text::shown(&way.m_pathLabels[0]),
            links.join(" ")
        );
        let _ = writeln!(told, "{}", line.trim_end());
    }
    for name in ["Pack.a1", "Pack.a2.1", "Pack.a2.2"] {
        let area = ground.getTriggerAreaByName(name.as_bytes()).and_then(|it| ground.trigger(it)).unwrap();
        let points: Vec<String> = area.m_points.iter().map(|it| format!("{},{}", it.x, it.y)).collect();
        let _ = writeln!(told, "{} {name}: {}", area.m_triggerID, points.join(" "));
    }
    assert_eq!(told, wanted)
}
