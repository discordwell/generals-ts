//! Makes the masters: each picture of the list 2 or 4 times as large, by the way that suits its kind, and looks at each whether it came out well.

use crate::check::{self, Verdict};
use crate::game::{Game, Source};
use crate::list::{self, Row};
use crate::strip;
use crate::ways::{self, Way};
use enlarge::make::Picture;
use enlarge::net::{Goes, Net, Sheet};
use enlarge::plain;
use std::collections::{BTreeMap, BTreeSet};
use std::io::Write;
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};

/// Every picture for itself: a line SUM WAY for each one that is there already, with what `check` found
pub fn read_made(path: &str) -> BTreeMap<u64, String> {
    let text = std::fs::read_to_string(path).unwrap_or_default();
    text.lines().filter_map(|line| line.split_once('\t')).filter_map(|(sum, rest)| Some((u64::from_str_radix(sum, 16).ok()?, rest.to_owned()))).collect()
}

/// `path` is PNG32:FILE, or a FILE with another ending.
fn write(path: &str, picture: &Picture) {
    let size = format!("{}x{}", picture.width, picture.height);
    // Without the hour at which it was made
    let options = ["-depth", "8", "rgba:-", "-strip", "-define", "png:exclude-chunks=date,time", "-quality", "85"];
    let mut child = Command::new("convert").args(["-size", &size]).args(options).arg(path).stdin(Stdio::piped()).spawn().expect("convert of ImageMagick");
    child.stdin.take().unwrap().write_all(picture.points.as_flattened()).unwrap();
    assert!(child.wait().unwrap().success(), "{path} cannot be written");
}

fn nets(folder: &str) -> BTreeMap<&'static str, Net> {
    let names: BTreeSet<&str> = ways::ALL.iter().flat_map(|way| way.nets.iter().map(|(name, _)| *name)).collect();
    let read = |name: &'static str| {
        let path = format!("{folder}/{name}.net");
        let bytes = std::fs::read(&path).unwrap_or_else(|error| panic!("{path}: {error}"));
        (name, Net::read(&bytes).unwrap_or_else(|| panic!("{path} is no net")))
    };
    names.into_iter().map(read).collect()
}

fn one(source: &Picture, row: &Row, way: &Way, scale: usize, nets: &BTreeMap<&str, Net>) -> Picture {
    if row.cover != "solid" && (row.takes_colour() || row.is_always_whole()) {
        // The colours are seen everywhere, so none may grow into others. What the last part says goes its own way.
        let only = |part: fn(&[u8; 4]) -> [u8; 4]| Picture { width: source.width, height: source.height, points: source.points.iter().map(part).collect() };
        let mut large = coloured(&only(|&[r, g, b, _]| [r, g, b, 255]), row, way, scale, nets);
        let mut sheet = Sheet::new(source.width, source.height, 1);
        for (at, point) in source.points.iter().enumerate() {
            sheet.point_mut(at % source.width, at / source.width)[0] = point[3] as f32 / 255.0;
        }
        for _ in 0..scale.trailing_zeros() {
            sheet = plain::along_edges(&sheet, row.goes);
        }
        for (at, point) in large.points.iter_mut().enumerate() {
            let last = sheet.point(at % large.width, at / large.width)[0];
            // The player's colour comes or does not: there is nothing between.
            point[3] = if !row.takes_colour() {
                (last.clamp(0.0, 1.0) * 255.0 + 0.5) as u8
            } else if last < 0.5 {
                0
            } else {
                255
            };
        }
        return large;
    }
    coloured(source, row, way, scale, nets)
}

/// Red, green and blue of the picture made `by` times as small
fn small(picture: &Picture, by: usize) -> Sheet {
    let mut sheet = Sheet::new(picture.width / by, picture.height / by, 3);
    let part = 1.0 / (by * by) as f32;
    for (at, point) in picture.points.iter().enumerate() {
        let to = sheet.point_mut(at % picture.width / by, at / picture.width / by);
        to.iter_mut().zip(point).for_each(|(sum, number)| *sum += part * *number as f32);
    }
    sheet
}

fn add(picture: &mut Picture, more: &Sheet, scale: usize, goes: Goes) {
    let more = plain::bicubic(more, scale, goes);
    for (at, point) in picture.points.iter_mut().enumerate() {
        let more = more.point(at % picture.width, at / picture.width);
        point.iter_mut().zip(more).for_each(|(number, more)| *number = (*number as f32 + more + 0.5).clamp(0.0, 255.0) as u8);
    }
}

/// How much of what is missing comes back: all of it would bring the squares of the packing and the rims of a filter back, which a net has just taken out.
const BACK: f32 = 0.15;
/// The finest that the player's picture has to say is made so many times as strong at most.
const STRONGER: f32 = 1.25;

/// Holds a picture to what it was, as it is seen from afar. A net smooths what looks to it like noise, and the ground would be duller than before: so what it has drawn there itself is made as lively as it was, place by place.
fn hold(mut large: Picture, source: &Picture, row: &Row, scale: usize) -> Picture {
    let (was, goes) = (small(source, 1), row.goes);
    let each = |act: &dyn Fn(usize, usize, usize) -> f32| {
        let mut sheet = Sheet::new(source.width, source.height, 3);
        for at in 0..source.points.len() {
            let (x, y) = (at % source.width, at / source.width);
            let seen = source.points[at][3] as f32 / 255.0;
            sheet.point_mut(x, y).iter_mut().enumerate().for_each(|(part, to)| *to = seen * act(x, y, part));
        }
        sheet
    };
    let is = small(&large, scale);
    add(&mut large, &each(&|x, y, part| BACK * (was.point(x, y)[part] - is.point(x, y)[part])), scale, goes);

    let is = small(&large, scale);
    let fine = |sheet: &Sheet| {
        let soft = plain::blur(sheet, goes);
        each(&|x, y, part| sheet.point(x, y)[part] - soft.point(x, y)[part])
    };
    let strength = |fine: &Sheet| {
        let squares = each(&|x, y, _| fine.point(x, y).iter().map(|part| part * part).sum());
        (0..4).fold(squares, |squares, _| plain::blur(&squares, goes))
    };
    let [fine_was, fine_is] = [&was, &is].map(fine);
    let [strength_was, strength_is] = [&fine_was, &fine_is].map(strength);
    let more = each(&|x, y, part| {
        let ratio = ((strength_was.point(x, y)[0] + 1.0) / (strength_is.point(x, y)[0] + 1.0)).sqrt();
        (ratio.clamp(1.0, STRONGER) - 1.0) * fine_is.point(x, y)[part]
    });
    add(&mut large, &more, scale, goes);
    large
}

fn coloured(source: &Picture, row: &Row, way: &Way, scale: usize, nets: &BTreeMap<&str, Net>) -> Picture {
    let sheets = source.sheets(row.goes);
    let larger = sheets.iter().map(|sheet| {
        let mut sum: Option<Sheet> = None;
        for (name, share) in way.nets {
            let made = nets[name].run(sheet, row.goes, 1);
            let sum = sum.get_or_insert_with(|| Sheet::new(made.width, made.height, made.depth));
            for y in 0..made.height {
                for x in 0..made.width {
                    sum.point_mut(x, y).iter_mut().zip(made.point(x, y)).for_each(|(sum, number)| *sum += share * number);
                }
            }
        }
        sum.unwrap()
    });
    hold(source.finish(larger.collect(), scale, row.goes), source, row, scale)
}

pub struct Job<'a> {
    pub list: &'a str,
    pub out: &'a str,
    pub nets: &'a str,
    /// The first game's folder lies in that of Zero Hour.
    pub folder: &'a str,
    /// Which part of how many
    pub part: [usize; 2],
    /// Only rows whose uses, sides or names have one of these words
    pub only: Vec<String>,
}

/// The player's own picture of a row
pub fn source_of(games: &[Game], row: &Row) -> Option<Source> {
    games.iter().find_map(|game| row.names.iter().find_map(|name| game.picture(name).filter(|source| source.sum == row.sum)))
}

pub fn make(job: &Job) {
    let games = [Game::open(job.folder), Game::open(&format!("{}/ZH_Generals", job.folder))];
    let nets = nets(job.nets);
    std::fs::create_dir_all(format!("{}/look", job.out)).unwrap();
    let made_path = format!("{}/made.txt", job.out);
    let made = read_made(&made_path);
    let rows = list::read(job.list);
    let wanted = |row: &Row| job.only.is_empty() || job.only.iter().any(|word| row.has(word));
    let todo: Vec<&Row> = rows
        .iter()
        .filter(|row| wanted(row) && !made.get(&row.sum).is_some_and(|made| made.starts_with(&format!("{}\t", ways::version(row)))))
        .enumerate()
        .filter(|(at, _)| at % job.part[1] == job.part[0])
        .map(|(_, row)| row)
        .collect();
    println!("{} of {} pictures to be made here", todo.len(), rows.len());
    let next = AtomicUsize::new(0);
    let done: Mutex<Vec<String>> = Mutex::default();
    std::thread::scope(|scope| {
        for _ in 0..std::thread::available_parallelism().map_or(1, |count| count.get()) {
            scope.spawn(|| {
                while let Some(row) = todo.get(next.fetch_add(1, Ordering::Relaxed)) {
                    let Some(source) = source_of(&games, row) else {
                        println!("{:016x} is not there any more", row.sum);
                        continue;
                    };
                    let (way, scale) = ways::of(row);
                    let large = one(&source.picture, row, way, scale, &nets);
                    let Verdict { numbers, faults } = check::look(&source.picture, &large, row, scale);
                    write(&format!("PNG32:{}/{:016x}.png", job.out, row.sum), &large);
                    write(&format!("{}/look/{:016x}.jpg", job.out, row.sum), &strip::strip(&source.picture, &large, scale));
                    let faults = if faults.is_empty() { "well".into() } else { faults.join(",") };
                    done.lock().unwrap().push(format!("{:016x}\t{}\t{faults}\t{numbers}", row.sum, ways::version(row)));
                }
            });
        }
    });
    let mut all = made;
    all.extend(
        done.into_inner().unwrap().iter().filter_map(|line| line.split_once('\t')).map(|(sum, rest)| (u64::from_str_radix(sum, 16).unwrap(), rest.to_owned())),
    );
    let part = if job.part[1] == 1 { made_path } else { format!("{}/made-{}-{}.txt", job.out, job.part[0], job.part[1]) };
    std::fs::write(part, all.iter().map(|(sum, rest)| format!("{sum:016x}\t{rest}\n")).collect::<String>()).unwrap();
}
