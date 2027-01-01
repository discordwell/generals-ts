//! Makes the masters: each picture of the list 2 or 4 times as large, by the way that suits its kind, and looks at each whether it came out well.

use crate::check::{self, Verdict};
use crate::cuts;
use crate::game::{Game, Source};
use crate::list::{self, Row};
use crate::rim;
use crate::strip;
use crate::ways::{self, Way};
use enlarge::make::{Kind, Picture};
use enlarge::net::Sheet;
use enlarge::{plain, soft};
use nets::{Net, Small, Weights, larger, looks_sharpened};
use std::collections::{BTreeMap, BTreeSet};
use std::io::Write;
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Condvar, Mutex};
use std::time::{Duration, Instant};

/// Every picture for itself: a line SUM WAY for each one that is there already, with what `check` found. The last line of a picture counts.
pub fn read_made(path: &str) -> BTreeMap<u64, String> {
    let text = std::fs::read_to_string(path).unwrap_or_default();
    text.lines().filter_map(|line| line.split_once('\t')).filter_map(|(sum, rest)| Some((u64::from_str_radix(sum, 16).ok()?, rest.to_owned()))).collect()
}

/// `kind` as ImageMagick names it. The file has its name only when it is whole: this program may be ended at any time.
fn write(kind: &str, path: &str, picture: &Picture) {
    let size = format!("{}x{}", picture.width, picture.height);
    // Without the hour at which it was made
    let options = ["-depth", "8", "rgba:-", "-strip", "-define", "png:exclude-chunks=date,time", "-quality", "85"];
    let begun = format!("{path}.new");
    let mut command = Command::new("convert");
    let mut child = command.args(["-size", &size]).args(options).arg(format!("{kind}:{begun}")).stdin(Stdio::piped()).spawn().expect("convert of ImageMagick");
    child.stdin.take().unwrap().write_all(picture.points.as_flattened()).unwrap();
    assert!(child.wait().unwrap().success(), "{path} cannot be written");
    std::fs::rename(begun, path).unwrap();
}

struct Nets {
    large: BTreeMap<&'static str, Net>,
    grain: enlarge::net::Net,
}

fn read_nets(folder: &str) -> Nets {
    let names: BTreeSet<&str> = ways::ALL.iter().flat_map(|way| way.nets.iter().map(|(name, _)| *name)).chain([ways::FOR_COVER]).collect();
    let read = |name: &'static str| {
        let path = format!("{folder}/{name}.pth");
        let bytes = std::fs::read(&path).unwrap_or_else(|error| panic!("{path}: {error}"));
        (name, Net::read(&Weights::read(&bytes).unwrap_or_else(|| panic!("{path} is no net"))))
    };
    Nets { large: names.into_iter().map(read).collect(), grain: enlarge::net::Net::read(include_bytes!("../../enlarge/textures.net")).unwrap() }
}

fn one(source: &Picture, row: &Row, way: &Way, scale: usize, nets: &Nets) -> Picture {
    let mended = (row.cover == "rimmed").then(|| rim::without_rim(source));
    let source = mended.as_ref().unwrap_or(source);
    let cuts = cuts::of(source, row);
    // Of a file with pictures of windows nothing is drawn but these.
    let has_only_cuts = !cuts.is_empty() && row.uses.iter().all(|place| place.starts_with("Image."));
    let mut large = if has_only_cuts { cuts::plainly(source, 4) } else { four_times(source, row.goes, row, way, nets) };
    for cut in cuts {
        // Beyond its own edge a picture that lies beside others sees itself, and not its neighbour.
        cuts::lay(&mut large, &four_times(&cuts::out_of(source, cut), [false; 2], row, ways::of_cut(cut), nets), cut);
    }
    if row.is("TerrainType") {
        grain_of_itself(source, &mut large.points, row.goes);
    }
    if row.takes_colour() {
        mark_colour(source, &mut large, row.goes);
    }
    if row.cover != "solid" && (row.is("model.cut") || row.is("W3DTree")) {
        keep_share(source, &mut large.points);
    }
    if scale == 4 { large } else { large.levels().swap_remove(1) }
}

fn four_times(source: &Picture, goes: [bool; 2], row: &Row, way: &Way, nets: &Nets) -> Picture {
    // Where the last part hides nothing the colours are seen everywhere, so none may grow into others.
    let hides_nothing = row.takes_colour() || row.is_always_whole();
    let small = Small {
        width: source.width,
        height: source.height,
        points: &source.points,
        goes,
        is_packed: row.format.starts_with("dxt"),
        is_mask: hides_nothing,
        is_sharpened: row.is("TerrainType") && looks_sharpened(source.width, &source.points),
    };
    let shares: Vec<(&Net, f32)> = way.nets.iter().map(|(name, share)| (&nets.large[name], *share)).collect();
    let mut points = larger(&small, &shares, &nets.large[ways::FOR_COVER]);
    if way.grain > 0.0 {
        let grain = source.enlarge(&nets.grain, 4, goes, 1, Kind::Pointer);
        for (to, from) in points.iter_mut().zip(&grain.points) {
            to[..3].iter_mut().zip(from).for_each(|(to, from)| *to = (*to as f32 + way.grain * (*from as f32 - *to as f32) + 0.5) as u8);
        }
    }
    if way.crisp > 0.0 {
        let whole = Picture { width: 4 * source.width, height: 4 * source.height, points };
        let sheet = colours_of(&whole);
        let soft = plain::blur(&sheet, goes);
        points = whole.points;
        for (at, point) in points.iter_mut().enumerate() {
            let (x, y) = (at % (4 * source.width), at / (4 * source.width));
            for ((to, is), soft) in point.iter_mut().zip(sheet.point(x, y)).zip(soft.point(x, y)) {
                *to = (is + way.crisp * (is - soft) + 0.5).clamp(0.0, 255.0) as u8;
            }
        }
    }
    let large = Picture { width: 4 * source.width, height: 4 * source.height, points };
    // Screens and lamps are painted point by point: a net makes pebbles of them, so they stay as they are.
    let is_dotted = looks_sharpened(source.width, &source.points);
    match way.harshness {
        Some(most) => soft::softened(source, &large, goes, if is_dotted { 1.0 } else { most }, hides_nothing),
        None => large,
    }
}

fn colours_of(picture: &Picture) -> Sheet {
    let mut sheet = Sheet::new(picture.width, picture.height, 3);
    for (at, point) in picture.points.iter().enumerate() {
        sheet.point_mut(at % picture.width, at / picture.width).iter_mut().zip(point).for_each(|(to, number)| *to = *number as f32);
    }
    sheet
}

/// The ground's grain: what a net has smoothed away as noise comes back as fine as it would be at this size, half as large as in the player's picture and out of that picture itself, only where it is missing and only as strong as
/// it was. It goes on beyond the edges, since it is laid twice along each side.
fn grain_of_itself(source: &Picture, points: &mut [[u8; 4]], goes: [bool; 2]) {
    let (width, height) = (source.width, source.height);
    let was = colours_of(source);
    let mut is = Sheet::new(width, height, 3);
    for (at, point) in points.iter().enumerate() {
        let to = is.point_mut(at % (4 * width) / 4, at / (4 * width) / 4);
        to.iter_mut().zip(point).for_each(|(sum, number)| *sum += *number as f32 / 16.0);
    }
    let light = |sheet: &Sheet, soft: &Sheet, x: usize, y: usize| (0..3).map(|part| sheet.point(x, y)[part] - soft.point(x, y)[part]).sum::<f32>() / 3.0;
    let fine = |sheet: &Sheet| {
        let soft = plain::blur(sheet, goes);
        let mut fine = Sheet::new(width, height, 1);
        (0..width * height).for_each(|at| fine.point_mut(at % width, at / width)[0] = light(sheet, &soft, at % width, at / width));
        fine
    };
    let strength = |fine: &Sheet| {
        let mut squares = fine.clone();
        (0..width * height).for_each(|at| squares.point_mut(at % width, at / width)[0] = fine.point(at % width, at / width)[0].powi(2));
        (0..6).fold(squares, |squares, _| plain::blur(&squares, goes))
    };
    let [fine_was, fine_is] = [&was, &is].map(fine);
    let [strength_was, strength_is] = [&fine_was, &fine_is].map(strength);
    let mut missing = Sheet::new(width, height, 1);
    let mut even = Sheet::new(width, height, 1);
    for at in 0..width * height {
        let (x, y) = (at % width, at / width);
        let left = strength_was.point(x, y)[0] - strength_is.point(x, y)[0];
        missing.point_mut(x, y)[0] = GRAIN * left.max(0.0).sqrt();
        even.point_mut(x, y)[0] = fine_was.point(x, y)[0] / (strength_was.point(x, y)[0] + 1.0).sqrt();
    }
    let [missing, even] = [(&missing, 4), (&even, 2)].map(|(sheet, by)| plain::bicubic(sheet, by, goes));
    for (at, point) in points.iter_mut().enumerate() {
        let (x, y) = (at % (4 * width), at / (4 * width));
        let more = missing.point(x, y)[0] * even.point(x % (2 * width), y % (2 * height))[0];
        point.iter_mut().take(3).for_each(|number| *number = (*number as f32 + more + 0.5).clamp(0.0, 255.0) as u8);
    }
}
/// All of it would be as rough as the files, which were sharpened too much.
const GRAIN: f32 = 0.6;

/// Below this the original throws a point away where a model has holes.
const THROWN_AWAY: u8 = 0x60;
/// As much of a net, a fence or a leaf is left as before: what is thinner than a point would be lost else. The cover goes up or down between nothing and all.
fn keep_share(source: &Picture, points: &mut [[u8; 4]]) {
    let share = |points: &[[u8; 4]], least: u8| points.iter().filter(|point| point[3] >= least).count() as f64 / points.len() as f64;
    let was = share(&source.points, THROWN_AWAY);
    let Some(least) = (THROWN_AWAY / 3..=THROWN_AWAY + 80).min_by(|a, b| (share(points, *a) - was).abs().total_cmp(&(share(points, *b) - was).abs())) else {
        return;
    };
    let [from, to] = [least, THROWN_AWAY].map(|number| number as f32);
    for point in points {
        let is = point[3] as f32;
        point[3] = (if is < from { is * to / from } else { 255.0 - (255.0 - is) * (255.0 - to) / (255.0 - from) } + 0.5) as u8;
    }
}

/// The player's colour comes wherever the last part is not whole (W3DAssetManager), and there is nothing between. So it is asked in the player's picture first, and then the outline of the answer is made larger, a little over the
/// edge: what is left of the painted colour there would be seen as a rim.
fn mark_colour(source: &Picture, large: &mut Picture, goes: [bool; 2]) {
    let mut mark = Sheet::new(source.width, source.height, 1);
    for (at, point) in source.points.iter().enumerate() {
        mark.point_mut(at % source.width, at / source.width)[0] = if point[3] != 255 { 1.0 } else { 0.0 };
    }
    while mark.width < large.width {
        mark = plain::along_edges(&mark, goes);
    }
    for (at, point) in large.points.iter_mut().enumerate() {
        point[3] = if mark.point(at % large.width, at / large.width)[0] > 0.4 { 0 } else { 255 };
    }
}

/// So many points of the player's pictures are in work at once: a net needs a thousand numbers for each.
const AT_ONCE: usize = 1 << 21;
/// Lets nobody begin before there is room. A single one always has it.
#[derive(Default)]
struct Room {
    taken: Mutex<usize>,
    freed: Condvar,
}
impl Room {
    fn with<T>(&self, points: usize, act: impl FnOnce() -> T) -> T {
        let mut taken = self.freed.wait_while(self.taken.lock().unwrap(), |taken| *taken > 0 && *taken + points > AT_ONCE).unwrap();
        *taken += points;
        drop(taken);
        let done = act();
        *self.taken.lock().unwrap() -= points;
        self.freed.notify_all();
        done
    }
}

pub struct Job<'a> {
    pub list: &'a str,
    pub out: &'a str,
    pub nets: &'a str,
    /// The first game's folder lies in that of Zero Hour.
    pub folder: &'a str,
    /// Which part of how many
    pub part: [usize; 2],
    /// After so many minutes no other picture is begun.
    pub minutes: f32,
    /// Only rows whose uses, sides or names begin with one of these words, or that have this checksum
    pub only: Vec<String>,
}

/// The player's own picture of a row
pub fn source_of(games: &[Game], row: &Row) -> Option<Source> {
    games.iter().find_map(|game| row.names.iter().find_map(|name| game.picture(name).filter(|source| source.sum == row.sum)))
}

pub fn make(job: &Job) {
    let games = [Game::open(job.folder), Game::open(&format!("{}/ZH_Generals", job.folder))];
    let nets = read_nets(job.nets);
    std::fs::create_dir_all(format!("{}/look", job.out)).unwrap();
    let made_path = format!("{}/made.txt", job.out);
    let made = read_made(&made_path);
    let rows = list::read(job.list);
    let wanted = |row: &Row| {
        job.only.is_empty()
            || job.only.iter().any(|word| row.has(word) || ways::of(row).0.name.starts_with(word.as_str()) || format!("{:016x}", row.sum) == *word)
    };
    // By the checksum, so that a part is the same whatever is there already.
    let is_mine = |row: &Row| row.sum % job.part[1] as u64 == job.part[0] as u64;
    let is_made = |row: &Row| made.get(&row.sum).is_some_and(|made| made.starts_with(&format!("{}\t", ways::version(row))));
    let todo: Vec<&Row> = rows.iter().filter(|row| !row.has_only_colours() && !row.is_of_soldiers() && wanted(row) && is_mine(row) && !is_made(row)).collect();
    println!("{} of {} pictures to be made here", todo.len(), rows.len());
    let next = AtomicUsize::new(0);
    let room = Room::default();
    let end = Instant::now() + Duration::from_secs_f32(60.0 * job.minutes);
    // A line as soon as a picture is there: what was made counts, however the program ends.
    let done = Mutex::new(std::fs::OpenOptions::new().append(true).create(true).open(&made_path).unwrap());
    std::thread::scope(|scope| {
        for _ in 0..std::thread::available_parallelism().map_or(1, |count| count.get()) {
            scope.spawn(|| {
                while let Some(row) = todo.get(next.fetch_add(1, Ordering::Relaxed)).filter(|_| Instant::now() < end) {
                    let Some(source) = source_of(&games, row) else {
                        println!("{:016x} is not there any more", row.sum);
                        continue;
                    };
                    let (way, scale) = ways::of(row);
                    let mut large = room.with(row.width * row.height, || one(&source.picture, row, way, scale, &nets));
                    let Verdict { numbers, faults } = {
                        let mended = (row.cover == "rimmed").then(|| rim::without_rim(&source.picture));
                        check::look(mended.as_ref().unwrap_or(&source.picture), &large, row, scale)
                    };
                    cuts::fill_between(&mut large, &cuts::of(&source.picture, row), scale);
                    write("PNG32", &format!("{}/{:016x}.png", job.out, row.sum), &large);
                    write("JPG", &format!("{}/look/{:016x}.jpg", job.out, row.sum), &strip::strip(&source.picture, &large, scale));
                    let faults = if faults.is_empty() { "well".into() } else { faults.join(",") };
                    writeln!(done.lock().unwrap(), "{:016x}\t{}\t{faults}\t{numbers}", row.sum, ways::version(row)).unwrap();
                }
            });
        }
    });
}
