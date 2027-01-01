//! Which pictures there are, and what each has to bear: from what the engine says of its definitions (tools/art/uses.ts), and from the models.

use crate::game::Game;
use crate::rim;
use assets::{Assets, Wanted};
use draw::model::{MAPPER_ENVIRONMENT, MAPPER_GRID, MAPPER_LINEAR_OFFSET, MeshParts, PassParts};
use enlarge::make::Picture;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Default)]
pub struct Row {
    pub sum: u64,
    pub width: usize,
    pub height: usize,
    pub format: String,
    /// `solid`, `cut` (holes with narrow edges), `rimmed` (the same, painted upon another colour), `soft`
    pub cover: String,
    /// Whether it goes on beyond its edges with its other side: across, down
    pub goes: [bool; 2],
    /// How many of its points come upon a unit of the map where it is drawn out most, or 0 where nobody knows
    pub density: f32,
    /// What a definition or a model says of it
    pub uses: BTreeSet<String>,
    pub sides: BTreeSet<String>,
    pub names: BTreeSet<String>,
    /// Pictures that lie in it side by side, each drawn by itself: left, top, width, height
    pub cuts: BTreeSet<[usize; 4]>,
}

const HEAD: &str = "#sum\twidth\theight\tformat\tcover\tgoes\tdensity\tuses\tsides\tnames\tcuts";

impl Row {
    fn write(&self) -> String {
        let words = |set: &BTreeSet<String>| if set.is_empty() { "-".into() } else { set.iter().cloned().collect::<Vec<_>>().join(",") };
        let goes = ["", "u"][self.goes[0] as usize].to_owned() + ["", "v"][self.goes[1] as usize];
        let cuts: BTreeSet<String> = self.cuts.iter().map(|cut| cut.map(|number| number.to_string()).join(" ")).collect();
        format!(
            "{:016x}\t{}\t{}\t{}\t{}\t{}\t{:.2}\t{}\t{}\t{}\t{}",
            self.sum,
            self.width,
            self.height,
            self.format,
            self.cover,
            if goes.is_empty() { "-" } else { &goes },
            self.density,
            words(&self.uses),
            words(&self.sides),
            words(&self.names),
            words(&cuts)
        )
    }
    fn read(line: &str) -> Option<Row> {
        let mut parts = line.split('\t');
        let mut next = || parts.next();
        let words = |text: &str| text.split(',').filter(|word| *word != "-").map(str::to_owned).collect();
        Some(Row {
            sum: u64::from_str_radix(next()?, 16).ok()?,
            width: next()?.parse().ok()?,
            height: next()?.parse().ok()?,
            format: next()?.into(),
            cover: next()?.into(),
            goes: next().map(|goes| ["u", "v"].map(|axis| goes.contains(axis)))?,
            density: next()?.parse().ok()?,
            uses: words(next()?),
            sides: words(next()?),
            names: words(next()?),
            cuts: next()
                .unwrap_or("")
                .split(',')
                .filter_map(|cut| cut.split(' ').filter_map(|number| number.parse().ok()).collect::<Vec<_>>().try_into().ok())
                .collect(),
        })
    }
    /// Whether a use, a side, a kind or a name begins so
    pub fn has(&self, word: &str) -> bool {
        [&self.uses, &self.sides, &self.names].iter().any(|set| set.iter().any(|own| own.starts_with(word)))
    }
    /// Where its last part of four is not whole the colour of the player comes: W3DAssetManager. It is no hole.
    pub fn takes_colour(&self) -> bool {
        self.names.iter().any(|name| name.starts_with("zhca"))
    }
    /// Its first sixteen points are read, and nothing of it is drawn.
    pub fn has_only_colours(&self) -> bool {
        self.names.iter().all(|name| name.starts_with("zhcd"))
    }
    /// What hangs on several bones is a living body, and what only soldiers have is theirs. A picture of 64 points for a whole man gives a net nothing to go by: the page draws it out softly by itself.
    pub fn is_of_soldiers(&self) -> bool {
        let others = ["vehicle", "structure", "aircraft", "other", "projectile"];
        self.uses.contains("model.skin") || self.sides.contains("infantry") && !others.iter().any(|kind| self.sides.contains(*kind))
    }
    /// Nobody asks how much hides what is behind.
    pub fn is_always_whole(&self) -> bool {
        self.uses.iter().all(|own| ["model.solid", "model.skin", "model.house", "model.moves", "model.detail", "model.mirrored"].contains(&own.as_str()))
    }
    pub fn is(&self, use_of: &str) -> bool {
        self.uses.iter().any(|own| own.starts_with(use_of))
    }
}

pub fn read(path: &str) -> Vec<Row> {
    std::fs::read_to_string(path)
        .unwrap_or_else(|error| panic!("{path}: {error}"))
        .lines()
        .filter(|line| !line.starts_with('#'))
        .filter_map(Row::read)
        .collect()
}

/// What the models of one game say of a picture
#[derive(Default)]
struct Found {
    uses: BTreeSet<String>,
    sides: BTreeSet<String>,
    goes: [bool; 2],
    cuts: Vec<[f32; 4]>,
    /// Surface and points for a unit of the map, for each triangle
    laid: Vec<(f32, f32)>,
}

/// Does a triangle go over a line where the picture begins anew?
fn goes_over(corners: [f32; 3]) -> bool {
    let (least, most) =
        corners.iter().fold((f32::INFINITY, f32::NEG_INFINITY), |(least, most), &at| (if at < least { at } else { least }, if at > most { at } else { most }));
    let line = (least + 0.02).ceil();
    line < most - 0.02
}

fn look_at(mesh: &MeshParts, pass: &PassParts, triangle: usize, corners: [usize; 3], stage: usize, found: &mut Found, size: [f32; 2]) {
    let part = &pass.parts[pass.part_of[triangle] as usize];
    let shader = part.shader.0;
    let coordinates = if stage == 0 { &pass.coordinates } else { &pass.detail };
    let laid = corners.map(|corner| coordinates.get(corner).copied().unwrap_or_default());
    for axis in 0..2 {
        found.goes[axis] |= goes_over(laid.map(|at| at[axis]));
    }
    let material = &pass.materials[pass.material_of[corners[0]] as usize];
    let kind = match (material.mappers[stage], shader >> 5 & 7, shader >> 18 & 1) {
        (MAPPER_ENVIRONMENT, ..) => "mirrored",
        (_, 0, 0) => "solid",
        (_, 0, _) => "cut",
        (_, 1, _) => "glowing",
        _ => "clear",
    };
    found.uses.insert(format!("model.{kind}"));
    if stage == 1 {
        found.uses.insert("model.detail".into());
    }
    if material.mappers[stage] == MAPPER_GRID {
        found.uses.insert("model.steps".into());
    }
    if material.mappers[stage] == MAPPER_LINEAR_OFFSET && material.motions[stage] != [0.0; 2] {
        found.uses.insert("model.moves".into());
        found.goes = [true; 2];
    }
    if mesh.flags & draw::model::SKIN != 0 {
        found.uses.insert("model.skin".into());
    }
    if mesh.flags & draw::model::HOUSE_COLOUR != 0 {
        found.uses.insert("model.house".into());
    }
    let [a, b, c] = corners.map(|corner| mesh.places[corner]);
    let [one, two] = [b, c].map(|to| std::array::from_fn::<f32, 3, _>(|i| to[i] - a[i]));
    let across = [one[1] * two[2] - one[2] * two[1], one[2] * two[0] - one[0] * two[2], one[0] * two[1] - one[1] * two[0]];
    let surface = across.iter().map(|part| part * part).sum::<f32>().sqrt();
    let [one, two] = [laid[1], laid[2]].map(|to| [to[0] - laid[0][0], to[1] - laid[0][1]]);
    let own = (one[0] * two[1] - one[1] * two[0]).abs() * size[0] * size[1];
    if surface > 1e-3 && own > 0.0 {
        found.laid.push((surface, (own / surface).sqrt()));
    }
}

/// What no model says: the ground, water, clouds and beams are laid beside themselves, and so is a road along its way. A sky is not.
fn goes_by_use(place: &str) -> [bool; 2] {
    if place.to_lowercase().contains("sky") {
        [false; 2]
    } else if ["TerrainType", "Water", "CODE.water", "CODE.w3dwater", "CODE.terraintex", "W3DLaser", "W3DProjectileStream"]
        .iter()
        .any(|own| place.starts_with(own))
        || place.ends_with("m_trackFile")
    {
        [true; 2]
    } else {
        [place.starts_with("TerrainRoadType") || place.starts_with("RoadType"), false]
    }
}

/// A quarter of what it covers is drawn out more than this.
fn density(mut laid: Vec<(f32, f32)>) -> f32 {
    laid.sort_by(|a, b| a.1.total_cmp(&b.1));
    let mut rest = laid.iter().map(|part| part.0).sum::<f32>() / 4.0;
    laid.iter()
        .find(|part| {
            rest -= part.0;
            rest <= 0.0
        })
        .map_or(0.0, |part| part.1)
}

fn cover(picture: &Picture) -> &'static str {
    let [between, seen] = [8..232, 232..256].map(|part| picture.points.iter().filter(|point| part.contains(&(point[3] as u32))).count());
    if seen == picture.points.len() {
        "solid"
    } else if between * 6 < picture.points.len() && between < 2 * seen {
        if rim::has_rim(picture) { "rimmed" } else { "cut" }
    } else {
        "soft"
    }
}

/// artset list OUT { FOLDER USES }...
pub fn list(out: &str, games: &[String]) {
    let mut rows: BTreeMap<u64, Row> = BTreeMap::new();
    for [folder, uses] in games.as_chunks::<2>().0 {
        let game = Game::open(folder);
        let mut found: BTreeMap<String, Found> = BTreeMap::new();
        let mut sides: BTreeMap<String, BTreeSet<String>> = BTreeMap::new();
        for line in std::fs::read_to_string(uses).unwrap_or_else(|error| panic!("{uses}: {error}")).lines() {
            match line.split('\t').collect::<Vec<_>>()[..] {
                ["picture", name, place] => {
                    let found = found.entry(name.into()).or_default();
                    found.uses.insert(place.into());
                    let goes = goes_by_use(place);
                    found.goes = [found.goes[0] | goes[0], found.goes[1] | goes[1]];
                }
                ["cut", name, ref cut @ ..] => {
                    found.entry(name.into()).or_default().cuts.push(std::array::from_fn(|i| cut[i].parse().unwrap()));
                }
                ["model", name, side, kind] => {
                    let sides = sides.entry(name.into()).or_default();
                    sides.insert(side.into());
                    sides.insert(kind.to_lowercase());
                }
                _ => {}
            }
        }
        models(&game, &sides, &mut found);
        let mut missing = 0;
        for (name, found) in found {
            let Some(source) = game.picture(&name) else {
                missing += 1;
                continue;
            };
            let row = rows.entry(source.sum).or_default();
            row.sum = source.sum;
            (row.width, row.height, row.format, row.cover) = (source.picture.width, source.picture.height, source.format.into(), cover(&source.picture).into());
            row.goes = [row.goes[0] | found.goes[0], row.goes[1] | found.goes[1]];
            let own = density(found.laid);
            row.density = if row.density == 0.0 || own != 0.0 && own < row.density { own } else { row.density };
            row.uses.extend(found.uses);
            row.sides.extend(found.sides);
            row.names.insert(name);
            let size = [row.width, row.height];
            let cuts = found.cuts.iter().map(|cut| std::array::from_fn(|i| (cut[i] * size[i % 2] as f32).round() as usize));
            row.cuts.extend(cuts.filter(|[x, y, width, height]| width * height > 0 && x + width <= size[0] && y + height <= size[1]));
        }
        println!("{folder}: {} pictures so far, {missing} are named and not there", rows.len());
    }
    for row in rows.values_mut().filter(|row| row.uses.iter().any(|place| place.contains("sky"))) {
        row.goes = [false; 2];
    }
    let lines: Vec<String> = [HEAD.to_owned()].into_iter().chain(rows.values().map(Row::write)).collect();
    std::fs::write(out, lines.join("\n") + "\n").unwrap();
}

fn models(game: &Game, sides: &BTreeMap<String, BTreeSet<String>>, found: &mut BTreeMap<String, Found>) {
    let files = game.files.getFileListInDirectory(b"Art\\W3D\\", b"*.w3d", false);
    let mut names: BTreeSet<String> = files.iter().map(|path| String::from_utf8_lossy(path).rsplit(['\\', '/']).next().unwrap().to_ascii_lowercase()).collect();
    names.extend(sides.keys().map(|name| format!("{name}.w3d")));
    let mut assets = Assets::new(game.files.clone(), "english");
    let mut stems: BTreeMap<u32, (String, [f32; 2])> = BTreeMap::new();
    for name in names {
        let name = &name[..name.len() - 4];
        let Some(loaded) = assets.model(name.as_bytes(), Wanted::default()) else { continue };
        let own = sides.get(name);
        for mesh in &loaded.parts.meshes {
            for pass in &mesh.passes {
                for (triangle, corners) in mesh.corners.as_chunks::<3>().0.iter().enumerate() {
                    let part = &pass.parts[pass.part_of[triangle] as usize];
                    for (stage, number) in [part.texture, part.detail].into_iter().enumerate().filter(|(_, number)| *number != 0) {
                        let (stem, size) = stems.entry(number).or_insert_with(|| {
                            let name = String::from_utf8_lossy(assets.skin_name(number)).to_lowercase();
                            let stem = name.rsplit_once('.').map_or(&name[..], |(stem, _)| stem).to_owned();
                            let size = game.picture(&stem).map_or([0.0; 2], |source| [source.picture.width as f32, source.picture.height as f32]);
                            (stem, size)
                        });
                        let found = found.entry(stem.clone()).or_default();
                        look_at(mesh, pass, triangle, corners.map(|corner| corner as usize), stage, found, *size);
                        found.sides.extend(own.into_iter().flatten().cloned());
                    }
                }
            }
        }
    }
}
