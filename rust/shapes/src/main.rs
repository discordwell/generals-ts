//! Says of all models in the player's files what the rounder shapes of the crate `draw` (enhance_shapes.rs) make of them, and paints them plain and rounded beside each other.
//!
//!   FAST=1 rust/x run shapes FOLDER [WORDS IN NAMES...]                     what they gain, how much larger or smaller they get, and those that change most
//!   FAST=1 rust/x run shapes FOLDER --sheets OUT [--every N] [--most N] [WORDS...]     and OUT-1.png and so on, 48 models on each, those first that change most. They are made from the player's files and stay with him.
#![allow(clippy::disallowed_methods)] // A tool for looking.

mod paint;

use assets::{Assets, Wanted};
use draw::enhance_curves::{Curves, FINE, OUTSIDE, Round, Span};
use draw::model::{Geometry, Look, Model, Vertex};
use draw::pose::{Vector, add, cross, dot, rotate};
use files::{FileSystem, Folder};
use std::sync::Arc;

/// A model as it is drawn, at rest
pub struct Drawn {
    pub batches: Vec<(Look, Span)>,
    pub vertices: Vec<Vertex>,
    pub indices: Vec<u32>,
    pub places: Vec<Vector>,
    pub normals: Vec<Vector>,
    pub walls: usize,
}

/// `spans` says where the triangles of each batch are.
fn drawn(model: &Model, spans: Vec<Span>, vertices: Vec<Vertex>, indices: &[u32], walls: usize) -> Drawn {
    let hung = |vertex: &Vertex| model.pose(0, 0.0)[model.seen[vertex.bone as usize] as usize];
    let places = vertices.iter().map(|vertex| add(hung(vertex).place, rotate(hung(vertex).turn, vertex.place))).collect();
    let normals = vertices.iter().map(|vertex| rotate(hung(vertex).turn, vertex.normal.map(|k| k as f32 / 32767.0))).collect();
    let own = spans.iter().flat_map(|&(first, count)| indices[first as usize..(first + count) as usize].iter().copied()).collect();
    let mut start = 0;
    let batches = model.batches.iter().zip(spans).map(|(batch, (_, count))| {
        start += count;
        (batch.look, (start - count, count))
    });
    Drawn { batches: batches.collect(), indices: own, places, normals, vertices, walls }
}

fn as_file(model: &Model, geometry: &Geometry) -> Drawn {
    let spans = model.batches.iter().map(|batch| (batch.first, batch.count)).collect();
    drawn(model, spans, geometry.vertices.clone(), &geometry.indices, geometry.walls.corners.len() / 6)
}

fn at_level(model: &Model, round: &Round, level: usize) -> Drawn {
    let own = |mut vertex: Vertex| {
        vertex.bone &= if round.is_soft { 255 } else { 0xffff };
        vertex
    };
    let vertices = round.vertices.iter().map(|bent| own(bent.vertex)).collect();
    drawn(model, round.spans.iter().map(|spans| spans[level]).collect(), vertices, &round.indices, round.walls[level].1 as usize / 6)
}

struct Said {
    name: String,
    triangles: Vec<usize>,
    vertices: Vec<usize>,
    walls: Vec<usize>,
    /// How far it reaches out further on any side, and how long its longest side is
    grown: f32,
    size: f32,
    volume: [f32; 2],
    surface: f32,
    far: f32,
    /// Points of the paint behind which the plain one has something, and the rounded one nothing
    holes: usize,
    micros: u128,
    is_skin: bool,
}

fn bounds(drawn: &Drawn) -> [Vector; 2] {
    let mut both = [[f32::MAX; 3], [f32::MIN; 3]];
    for &index in &drawn.indices {
        let place = drawn.places[index as usize];
        both = [std::array::from_fn(|k| both[0][k].min(place[k])), std::array::from_fn(|k| both[1][k].max(place[k]))];
    }
    both
}

/// The sum of what lies between each side and a point: exact for a closed model, and for others good enough to compare two of them.
fn volume(drawn: &Drawn, middle: Vector) -> [f32; 2] {
    let mut sum = [0.0; 2];
    for corners in drawn.indices.chunks_exact(3) {
        let [a, b, c] = [0, 1, 2].map(|k| std::array::from_fn(|axis| drawn.places[corners[k] as usize][axis] - middle[axis]));
        sum[0] += dot(a, cross(b, c)) / 6.0;
        let across = cross(std::array::from_fn(|k| b[k] - a[k]), std::array::from_fn(|k| c[k] - a[k]));
        sum[1] += dot(across, across).sqrt() * 0.5;
    }
    sum
}

/// The part of a name before what says in which state it is
fn shown_family(name: &str) -> String {
    name.split('_').next().unwrap().to_owned()
}

fn main() {
    let mut words: Vec<String> = std::env::args().skip(1).collect();
    let mut option = |name: &str| {
        let at = words.iter().position(|word| word == name)?;
        words.remove(at);
        Some(words.remove(at))
    };
    let (sheets, every) = (option("--sheets"), option("--every").map_or(1, |n| n.parse::<usize>().unwrap()));
    let most_painted = option("--most").map_or(usize::MAX, |n| n.parse::<usize>().unwrap());
    let shown_lines = option("--lines").map_or(12, |n| n.parse::<usize>().unwrap());
    let Some(folder) = words.first() else {
        eprintln!("usage: shapes FOLDER [--sheets OUT] [--every N] [WORDS IN NAMES...]");
        std::process::exit(2);
    };
    let mut files = FileSystem::default();
    files.mount(b"", Folder::new(folder));
    files.mount(b"C:\\Generals\\", Folder::new(format!("{folder}/ZH_Generals")));
    files.init(b"C:\\Generals\\");
    let mut names: Vec<Vec<u8>> = files
        .getFileListInDirectory(b"Art\\W3D\\", b"*.w3d", false)
        .iter()
        .map(|path| path.rsplit(|&c| c == b'\\' || c == b'/').next().unwrap().to_ascii_lowercase())
        .map(|name| name[..name.len() - 4].to_vec())
        .collect();
    names.sort();
    names.dedup();
    let mut assets = Assets::new(Arc::new(files), "english");
    let mut all: Vec<Said> = Vec::new();
    let mut plain = 0;
    let mut painted = Vec::new();
    let mut seen = std::collections::BTreeSet::new();
    for name in &names {
        let shown = String::from_utf8_lossy(name).into_owned();
        let is_meant = |word: &String| word.strip_prefix('=').map_or(shown.contains(&word[..]), |whole| shown == whole);
        if words.len() > 1 && !words[1..].iter().any(is_meant) {
            continue;
        }
        let Some(loaded) = assets.model(name, Wanted::default()) else { continue };
        let parts = loaded.parts;
        if parts.meshes.iter().all(|mesh| mesh.corners.is_empty()) {
            continue;
        }
        let mut geometry = Geometry::default();
        let model = Model::build(&parts, &mut geometry);
        let start = std::time::Instant::now();
        let round = Curves::of(&model, &geometry).round();
        let micros = start.elapsed().as_micros();
        let Some(round) = round else {
            plain += 1;
            continue;
        };
        let was = as_file(&model, &geometry);
        let levels = [0, 1].map(|level| at_level(&model, &round, level));
        let is = &levels[1];
        let far = round.errors[0];
        let (a, b) = (bounds(&was), bounds(is));
        let size = (0..3).map(|k| a[1][k] - a[0][k]).fold(0.0, f32::max);
        let grown = (0..3).map(|k| (a[0][k] - b[0][k]).max(b[1][k] - a[1][k])).fold(0.0, f32::max);
        let middle: Vector = std::array::from_fn(|k| (a[0][k] + a[1][k]) * 0.5);
        let (v, w) = (volume(&was, middle), volume(is, middle));
        let mut said = Said {
            name: shown,
            triangles: vec![was.indices.len() / 3],
            vertices: vec![was.vertices.len()],
            walls: vec![was.walls],
            grown,
            size,
            volume: [v[0], w[0]],
            surface: v[1],
            far,
            holes: paint::holes(&was, is, loaded.hidden),
            micros,
            is_skin: parts.meshes.iter().any(|mesh| !mesh.links.is_empty()),
        };
        for level in &levels {
            said.triangles.push(level.indices.len() / 3);
            said.vertices.push(round.vertices.len());
            said.walls.push(level.walls);
        }
        // By night, in snow and as a wreck many are the same again, with other pictures.
        let is_new = seen.insert((shown_family(&said.name), was.indices.len()));
        if sheets.is_some() && is_new && seen.len().is_multiple_of(every) {
            let [_, is] = levels;
            painted.push((said.far / said.size, said.name.clone(), was, is, loaded.hidden));
        }
        all.push(said);
    }
    let sum = |of: &dyn Fn(&Said) -> f64| all.iter().map(of).sum::<f64>();
    println!("{} models have something round, {plain} have not; {} of them are more than the same in another state", all.len(), seen.len());
    for level in 0..=FINE.len() {
        println!(
            "level {level}: {:.0} triangles, {:.0} vertices, {:.0} walls",
            sum(&|said| said.triangles[level] as f64),
            sum(&|said| said.vertices[level] as f64),
            sum(&|said| said.walls[level] as f64)
        );
    }
    println!(
        "{:.1} s for all of them, the longest {:.1} ms",
        sum(&|said| said.micros as f64) / 1e6,
        all.iter().map(|said| said.micros).max().unwrap_or(0) as f64 / 1e3
    );
    let list = |title: &str, by: &dyn Fn(&Said) -> f32| {
        let mut order: Vec<&Said> = all.iter().collect();
        order.sort_by(|a, b| by(b).total_cmp(&by(a)));
        println!("\n{title}");
        for part in [0.5, 0.1, 0.01] {
            print!("  {:.0} of 100 below {:.4}", 100.0 * (1.0 - part), order.get((order.len() as f32 * part) as usize).map_or(0.0, |said| by(said)));
        }
        println!();
        for said in order.iter().take(shown_lines) {
            println!(
                "  {:>9.4}  {:24} size {:6.1} grown {:6.3} thicker {:6.3} far {:6.3} triangles {:?} walls {:?}{}",
                by(said),
                said.name,
                said.size,
                said.grown,
                (said.volume[1] - said.volume[0]) / said.surface,
                said.far,
                said.triangles,
                said.walls,
                if said.is_skin { " skin" } else { "" }
            );
        }
    };
    list("how much further it reaches, in parts of its size", &|said| said.grown / said.size);
    list("how much further it reaches than it may, in steps of the world", &|said| said.grown - (OUTSIDE[0] * said.size).max(OUTSIDE[1]));
    list("how much thicker it is on average, in parts of its size", &|said| (said.volume[1] - said.volume[0]) / said.surface / said.size);
    list("how much thinner", &|said| (said.volume[0] - said.volume[1]) / said.surface / said.size);
    list("how far the file was from the curve", &|said| said.far);
    list("how many times more triangles", &|said| said.triangles[FINE.len()] as f32 / said.triangles[0] as f32);
    list("points that are holes now", &|said| said.holes as f32);
    list("triangles", &|said| said.triangles[FINE.len()] as f32);
    if let Some(out) = sheets {
        // Those that change most come first.
        painted.sort_by(|a, b| b.0.total_cmp(&a.0));
        painted.truncate(most_painted);
        let skins = paint::skins(assets.take_skins(false));
        for (number, sheet) in painted.chunks(paint::ON_A_SHEET).enumerate() {
            let path = format!("{out}-{}.png", number + 1);
            std::fs::write(&path, paint::sheet(sheet, &skins)).unwrap();
            println!("{path}: {}", sheet.iter().map(|(_, name, ..)| &name[..]).collect::<Vec<_>>().join(", "));
        }
    }
}
