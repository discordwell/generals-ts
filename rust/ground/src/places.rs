//! Ours and not translated: the places, areas and ways that the events of a pack bring to a map, behind its own. src/engine/events.ts says what each line means, and does the same in the same order.

use crate::*;
use math::basetype::{Coord3D, Region3D};
use rules::{EventLine, EventWord, Real};

/// So far from the edge of the map somebody still stands on it.
const BORDER: Real = 30.0;

#[derive(Clone, Copy)]
struct At {
    x: Real,
    y: Real,
}
impl From<Coord3D> for At {
    fn from(at: Coord3D) -> At {
        At { x: at.x, y: at.y }
    }
}

fn number(word: &str) -> Real {
    word.parse().unwrap_or(0.0)
}

impl TerrainLogic {
    pub fn addEventPlaces(&mut self, lines: &[EventLine], isOptimized: bool) {
        let mut areas = Vec::new();
        let mut id = self.m_triggers.iter().map(|it| it.m_triggerID).max().unwrap_or(0);
        for line in lines.iter().filter(|line| matches!(line.does, EventWord::Place | EventWord::Area | EventWord::Way)) {
            // Where a name has <start> there is one for each place where somebody can begin.
            let isForEach = line.words[0].contains("<start>");
            for start in 1.. {
                if if isForEach { self.wayPoint(&format!("Player_{start}_Start")).is_none() } else { start > 1 } {
                    break;
                }
                let words: Vec<String> = line.words.iter().map(|word| word.replace("<start>", &start.to_string())).collect();
                let map = self.getExtent();
                if line.does == EventWord::Way {
                    let places: Vec<At> = words[1..].iter().filter_map(|place| self.placeOf(place, &map, &areas)).collect();
                    self.addWays(&words[0], &places, true);
                    continue;
                }
                let Some(base) = self.placeOf(&words[1], &map, &areas) else { continue };
                if line.does == EventWord::Place {
                    let count = number(&words[2]) as usize;
                    // All players have theirs around one place: each the next ones.
                    let skip = if line.words[1].contains("<start>") { 0 } else { (start - 1) * count };
                    let places = self.roomAt(base, &map, count, &words[3..], skip);
                    self.addWays(&words[0], &places, false)
                } else {
                    id += 1;
                    let square = PolygonTrigger::square(words[0].as_str().into(), (base.x, base.y), number(&words[2]), &map, isOptimized);
                    areas.push(PolygonTrigger { m_triggerID: id, ..square })
                }
            }
        }
        self.addAreas(areas)
    }
    fn wayPoint(&self, name: &str) -> Option<At> {
        self.m_waypoints.getWaypointByName(name.as_bytes()).map(|at| self.m_waypoints.0[at].m_location.into())
    }
    /// `way:NAME`, `area:NAME`, `at:X:Y`, `map:X:Y` in percent, `front:DISTANCE:NAME` from that way point towards the middle of the map, `edge:NAME` from the middle through it to the edge. None: this map has none of that name.
    fn placeOf(&self, place: &str, map: &Region3D, areas: &[PolygonTrigger]) -> Option<At> {
        let (lo, hi) = (&map.lo, &map.hi);
        let middle = At { x: (lo.x + hi.x) / 2.0, y: (lo.y + hi.y) / 2.0 };
        let (kind, rest) = place.split_once(':')?;
        let share = |lo: Real, hi: Real, percent: &str| lo + (hi - lo) * number(percent) / 100.0;
        let (distance, name) = match kind {
            "way" => return self.wayPoint(rest),
            "area" => {
                let own = self.getTriggerAreaByName(rest.as_bytes()).and_then(|it| self.trigger(it));
                return own.or_else(|| areas.iter().find(|it| *it.m_triggerName == *rest.as_bytes())).map(|it| it.getCenterPoint().into());
            }
            "at" => {
                let (x, y) = rest.split_once(':')?;
                return Some(At { x: number(x), y: number(y) });
            }
            "map" => {
                let (x, y) = rest.split_once(':')?;
                return Some(At { x: share(lo.x, hi.x, x), y: share(lo.y, hi.y, y) });
            }
            "front" => rest.split_once(':')?,
            _ => ("", rest),
        };
        let at = self.wayPoint(name)?;
        let way = At { x: at.x - middle.x, y: at.y - middle.y };
        let long = (way.x * way.x + way.y * way.y).sqrt();
        if long < 1.0 {
            return Some(at);
        }
        let (x, y) = (way.x / long, way.y / long);
        if kind == "front" {
            return Some(At { x: at.x - x * number(distance), y: at.y - y * number(distance) });
        }
        // How far it is to the edge that comes first
        let toEdge = |part: Real, half: Real| if part == 0.0 { Real::INFINITY } else { (half - BORDER) / part.abs() };
        let (sideways, upwards) = (toEdge(x, (hi.x - lo.x) / 2.0), toEdge(y, (hi.y - lo.y) / 2.0));
        let far = if upwards < sideways { upwards } else { sideways };
        Some(At { x: middle.x + x * far, y: middle.y + y * far })
    }
    fn canStand(&self, At { x, y }: At, Region3D { lo, hi }: &Region3D) -> bool {
        let isOnMap = x >= lo.x + BORDER && y >= lo.y + BORDER && x <= hi.x - BORDER && y <= hi.y - BORDER;
        isOnMap && !self.m_map.isCliffCell(x, y) && self.isUnderwater(x, y).is_none()
    }
    /// Of these distances as many places as are wanted where somebody can stand, behind the first `skip`. Where there are too few several stand at one.
    fn roomAt(&self, base: At, map: &Region3D, count: usize, distances: &[String], skip: usize) -> Vec<At> {
        let all = distances.iter().filter_map(|text| text.split_once(',')).map(|(dx, dy)| At { x: base.x + number(dx), y: base.y + number(dy) });
        let good: Vec<At> = all.filter(|at| self.canStand(*at, map)).collect();
        (0..count).map(|i| if good.is_empty() { base } else { good[(skip + i) % good.len()] }).collect()
    }
    /// NAME 1, NAME 2 and so on. `isLinked`: each leads to the next one, and they are the path of this name.
    fn addWays(&mut self, name: &str, places: &[At], isLinked: bool) {
        let id = self.m_waypoints.0.iter().map(|way| way.m_id).max().unwrap_or(0).max(0);
        for (i, At { x, y }) in places.iter().enumerate() {
            let here = self.m_waypoints.0.len();
            let mut way = Waypoint {
                m_id: id + i as i32 + 1,
                m_name: format!("{name} {}", i + 1).as_str().into(),
                m_location: Coord3D { x: *x, y: *y, z: self.getGroundHeight(*x, *y) },
                ..Default::default()
            };
            if isLinked {
                way.m_pathLabels[0] = name.into();
                if i + 1 < places.len() {
                    way.m_links.push(here as u32 + 1)
                }
            }
            self.m_waypoints.0.push(way)
        }
    }
}
