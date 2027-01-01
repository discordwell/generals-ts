//! Which way enlarges which kind of picture.

use crate::cuts::Cut;
use crate::list::Row;

pub struct Way {
    /// Changes with whatever changes its pictures.
    pub name: &'static str,
    /// Nets of the crate `nets` and how much each counts
    pub nets: &'static [(&'static str, f32)],
    /// How much counts beside them what the small net of the crate `enlarge` makes: scratches and grain, too much of it by itself
    pub grain: f32,
    /// How much of the finest is laid upon it once more: the mean of several nets is a little soft.
    pub crisp: f32,
    /// How much stronger all that is finer than a point of the player's picture becomes: seams beside their plates, a door in its wall. From where one plays this is what one sees of a larger picture.
    pub depth: f32,
}

/// What belongs to a side, plants and roads: one net takes the squares of the packing away and keeps the grain, the other draws straight edges and clean letters. Where both see a line it stays sharp, and what only one invents
/// goes under.
const THINGS: Way = Way { name: "things-4", nets: &[("pbrify", 0.5), ("general", 0.5)], grain: 0.25, crisp: 0.25, depth: 0.4 };
/// The towns: two thirds of all pictures. The first net takes twenty times as long as the others, and from where one plays nobody would see it here.
const TOWNS: Way = Way { name: "towns-2", nets: &[("general", 1.0)], grain: 0.3, crisp: 0.2, depth: 0.3 };
/// The ground: `make` gives it back the grain that the net takes for noise.
const GROUND: Way = Way { name: "ground-2", nets: &[("general", 1.0)], grain: 0.0, crisp: 0.0, depth: 0.0 };
/// Water, sky, windows with their small pictures, puffs
const REST: Way = Way { name: "rest-2", nets: &[("general", 1.0)], grain: 0.0, crisp: 0.0, depth: 0.0 };

/// The pictures of buttons and of what is selected, small and drawn out most of all
const BUTTONS: Way = Way { name: "buttons-1", nets: &[("general", 1.0)], grain: 0.0, crisp: 0.25, depth: 0.0 };

pub const ALL: [&Way; 5] = [&THINGS, &TOWNS, &GROUND, &REST, &BUTTONS];
/// The net that makes the outlines of holes larger
pub const FOR_COVER: &str = "general";

/// Sides begin with a capital letter, and beside them stand the kinds of objects.
fn belongs_to_a_side(row: &Row) -> bool {
    row.sides.iter().any(|side| side.starts_with(|first: char| first.is_ascii_uppercase()) && side != "Civilian")
        || row.sides.contains("infantry")
        || row.sides.contains("vehicle")
}

/// The way and how many times as large
pub fn of(row: &Row) -> (&'static Way, usize) {
    let way = if row.is("W3DTree") || row.is("TerrainRoadType") || row.is("RoadType") || row.is("model") && belongs_to_a_side(row) {
        &THINGS
    } else if row.is("model") {
        &TOWNS
    } else if row.is("TerrainType") {
        &GROUND
    } else {
        &REST
    };
    // What has as many points as the finest screen shows of it needs no more, but its blocks go.
    let scale = match row.density {
        density if density > 7.0 => 2,
        _ => 4,
    };
    (way, if row.width.max(row.height) * scale > 4096 { 2 } else { scale })
}

/// For one of several pictures in a file
pub fn of_cut([.., width, height]: Cut) -> &'static Way {
    if width * height <= 128 * 128 { &BUTTONS } else { &REST }
}

/// By which way a picture was made.
pub fn version(row: &Row) -> String {
    let (way, scale) = of(row);
    let cuts = if row.cuts.is_empty() { String::new() } else { format!(" {}", BUTTONS.name) };
    format!("{}{cuts} {scale}{}{}", way.name, ["", "u"][row.goes[0] as usize], ["", "v"][row.goes[1] as usize])
}
