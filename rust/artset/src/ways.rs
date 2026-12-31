//! Which way enlarges which kind of picture.

use crate::list::Row;

pub struct Way {
    /// Changes with whatever changes its pictures.
    pub name: &'static str,
    /// Nets and how much each counts
    pub nets: &'static [(&'static str, f32)],
}

/// Metal, walls, roofs, concrete: their grain stays.
const HARD: Way = Way { name: "hard-1", nets: &[("textures", 1.0)] };
/// Grass, rock, leaves, cloth, faces and letters
const SOFT: Way = Way { name: "soft-1", nets: &[("general", 1.0)] };
/// What is both: a building with its signs, a vehicle with its number
const MIXED: Way = Way { name: "mixed-1", nets: &[("textures", 0.6), ("general", 0.4)] };

pub const ALL: [&Way; 3] = [&HARD, &SOFT, &MIXED];

/// Words in the names of the ground's kinds that say what it is: these belong to no net that knows only metal and stone.
fn grows(row: &Row) -> bool {
    row.is("W3DTree") || row.sides.contains("shrubbery")
}

/// The way and how many times as large
pub fn of(row: &Row) -> (&'static Way, usize) {
    let way = if row.is("TerrainType") || grows(row) || row.is("Image") || row.is("MapPreview") || row.sides.contains("infantry") {
        &SOFT
    } else if row.is("model") {
        &MIXED
    } else {
        &HARD
    };
    // What has as many points as the finest screen shows of it needs no more, but its blocks go.
    let scale = match row.density {
        density if density > 7.0 => 2,
        _ => 4,
    };
    (way, if row.width.max(row.height) * scale > 4096 { 2 } else { scale })
}

/// By which way a picture was made. The number goes up with whatever else changes such pictures.
pub fn version(row: &Row) -> String {
    let (way, scale) = of(row);
    let around = if row.cover == "solid" { 2 } else { 3 };
    format!("{} {scale} {around}", way.name)
}
