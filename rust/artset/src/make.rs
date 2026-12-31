//! Makes the masters: each picture of the list 2 or 4 times as large, by the way that suits its kind, and looks at each whether it came out well.

use crate::check::{self, Verdict};
use crate::game::{Game, Source};
use crate::list::{self, Row};
use crate::strip;
use crate::ways::{self, Way};
use enlarge::make::Picture;
use enlarge::net::{Net, Sheet};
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
    source.finish(larger.collect(), scale, row.goes)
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
