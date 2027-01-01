//! What a start has around it, as the engine sees it: how far it is to supplies, tech buildings and neighbours by its own ways, how wide the way to each neighbour is, and how much of the ground near by takes a building.

use crate::far;
use economy::BuildAssistant;
use enums::BuildAssistant_LocalLegalToBuildOptions as Options;
use enums::*;
use ground::TerrainLogic;
use math::basetype::{Coord3D, Real};
use object::*;
use world::{W, World};

/// So far around a start one looks, as the crow flies.
const GOODS: Real = 1900.0;
const NEIGHBOURS: Real = 3600.0;
/// A base is built within this, and its buildings are tried so far apart.
const BASE: Real = 560.0;
const APART: Real = 40.0;
/// As wide as a way for a group, in cells
const WIDEST: i32 = 40;

fn wayTo(w: &W, from: &Coord3D, to: &Coord3D, width: i32) -> Option<Real> {
    let path = Pathfinder_findGroundPath(w, from, to, width, false)?;
    // Nobody walks its steps, one cell each, but straight from corner to corner.
    let corners: Vec<Coord3D> = std::iter::successors(Some(0), |at| path.m_nodes[*at as usize].m_nextOpti).map(|at| path.m_nodes[at as usize].m_pos).collect();
    Some(corners.windows(2).map(|two| far(&two[0], &two[1])).sum())
}
/// Beside a building and not in it: the nearest place to the start on a circle around it
fn beside(from: &Coord3D, to: &Coord3D, radius: Real) -> Coord3D {
    let share = radius / far(from, to);
    let share = if share > 0.9 { 0.9 } else { share };
    Coord3D { x: to.x + (from.x - to.x) * share, y: to.y + (from.y - to.y) * share, z: to.z }
}
/// The widest group, in cells, for which the way is not longer than for a single one by more than a fifth
fn widest(w: &W, from: &Coord3D, to: &Coord3D, alone: Real) -> i32 {
    (1..=WIDEST).rev().step_by(3).find(|width| wayTo(w, from, to, *width).is_some_and(|way| way < alone * 1.2)).unwrap_or(1)
}

pub fn say(w: &mut World) {
    (0..5).for_each(|_| logic::update(w));
    // Whoever plays has a command center already, and no way begins in a house.
    let isHis = |w: &World, it: &Obj| w.rules::<Rules>().thing(w[*it].m_template).isKindOf(KindOfType::KINDOF_COMMANDCENTER);
    let centers: Vec<Obj> = w.the::<GameLogic>().objects.iter().copied().filter(|it| isHis(w, it)).collect();
    w.now_nobody(|w| centers.into_iter().for_each(|it| TheGameLogic_destroyObject(w, it)));
    (0..5).for_each(|_| logic::update(w));
    let lines = w.ask(|w| {
        let ways = &w.the::<TerrainLogic>().m_waypoints.0;
        let number = |name: &[u8]| text::shown(name.strip_prefix(b"Player_")?.strip_suffix(b"_Start")?).parse::<u32>().ok();
        let mut starts: Vec<(u32, Coord3D)> = ways.iter().filter_map(|way| Some((number(&way.m_name)?, way.m_location))).collect();
        starts.sort_by_key(|(number, _)| *number);
        let plant =
            w.rules::<Rules>().TheThingFactory.iter().find(|(_, it)| it.isKindOf(KindOfType::KINDOF_FS_WARFACTORY) && it.isBuildableItem()).map(|(at, _)| at);
        let goods: Vec<(String, Coord3D, Real)> = allObjects(w)
            .filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_TECH_BUILDING) || Object::isKindOf(w, *it, KindOfType::KINDOF_SUPPLY_SOURCE))
            .map(|it| (text::shown(&Object::getTemplate(w, it).m_nameString).to_string(), *w[it].getPosition(), w[it].m_geometryInfo.m_boundingCircleRadius))
            .collect();
        let line = |(start, home): &(u32, Coord3D)| {
            let near = goods.iter().filter(|(_, pos, _)| far(pos, home) < GOODS);
            let goods = near.map(|(name, pos, radius)| {
                let way = wayTo(w, home, &beside(home, pos, radius + 20.0), 1).map_or("null".into(), |way| format!("{way:.0}"));
                format!("{{\"name\":\"{name}\",\"x\":{:.0},\"y\":{:.0},\"crow\":{:.0},\"way\":{way}}}", pos.x, pos.y, far(pos, home))
            });
            let others = starts.iter().filter(|(other, pos)| other != start && far(pos, home) < NEIGHBOURS);
            let neighbours = others.filter_map(|(other, pos)| {
                let way = wayTo(w, home, pos, 1)?;
                Some(format!("{{\"start\":{other},\"crow\":{:.0},\"way\":{way:.0},\"wide\":{}}}", far(pos, home), widest(w, home, pos, way)))
            });
            let steps = (BASE / APART) as i32;
            let options = Options::TERRAIN_RESTRICTIONS.0 | Options::NO_OBJECT_OVERLAP.0;
            let places = (-steps..=steps)
                .flat_map(|j| (-steps..=steps).map(move |i| (i as Real * APART, j as Real * APART)))
                .filter(|(x, y)| x * x + y * y < BASE * BASE);
            let isFree = |(x, y): &(Real, Real)| {
                let pos = Coord3D { x: home.x + x, y: home.y + y, z: 0.0 };
                plant.is_some_and(|plant| BuildAssistant::isLocationLegalToBuild(w, &pos, plant, 0.0, options, None, None) == LegalBuildCode::LBC_OK)
            };
            let (all, free) = places.fold((0, 0), |(all, free), at| (all + 1, free + isFree(&at) as i32));
            format!(
                "{{\"start\":{start},\"x\":{:.0},\"y\":{:.0},\"room\":{:.3},\"goods\":[{}],\"neighbours\":[{}]}}",
                home.x,
                home.y,
                free as f64 / all as f64,
                goods.collect::<Vec<_>>().join(","),
                neighbours.collect::<Vec<_>>().join(",")
            )
        };
        starts.iter().map(line).collect::<Vec<_>>()
    });
    lines.iter().for_each(|line| println!("{line}"))
}
