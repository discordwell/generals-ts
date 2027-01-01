//! Games without a picture, with somebody behind the door for each who plays. The player's folders are ZEROHOUR and GENERALS.
//!
//!     door watch "US=1;M=07maps/NAME;...;S=..." [NAME=VALUE...]   computers play, and each of them has a viewer and a guest who reads his letters
//!         last=9000        so many 30ths of a second
//!         steps=60         a second. 30 by Original
//!         order=exact      as Original
//!         lost=1           so many of 100 letters are lost; rtt=4: 30ths of a second there and back
//!         every=1          a letter each so many 30ths
//!         prove=yes        each row that comes is held against what the engine itself lets this player see, and the other way round
//!         words=FILE       the worlds and the letters, for judge/seenrust.ts, from=0 on; seats=2,3 only of these players
//!         again=3000       in this 30th of a second the host's machine dies, and another one goes on
//!         maps=FOLDER      maps of one's own

mod watch;

use files::FileSystem;
use object::Rules;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

pub(crate) struct Words(Vec<String>);
impl Words {
    pub fn get(&self, name: &str) -> Option<&str> {
        self.0.iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='))
    }
    pub fn number(&self, name: &str, other: u32) -> u32 {
        self.get(name).map_or(other, |text| text.parse().unwrap_or_else(|_| panic!("{name}={text} is no number")))
    }
}

fn main() {
    let words = Words(std::env::args().skip(1).collect());
    let done = match words.0.first().map(|word| &word[..]) {
        Some("watch") => watch::watch(&words),
        _ => Err("usage: door watch SETTINGS [NAME=VALUE...]: see the head of rust/door/src/main.rs".into()),
    };
    if let Err(error) = done {
        eprintln!("{error}");
        std::process::exit(1)
    }
}

/// The player's files, and maps of one's own
pub(crate) fn files(words: &Words) -> Arc<FileSystem> {
    let mut files = FileSystem::default();
    let first = b"C:\\Generals\\";
    for (path, disk) in [&b""[..], first].into_iter().zip(page::folders()) {
        files.mount(path, disk)
    }
    for map in words.get("maps").into_iter().flat_map(|folder| std::fs::read_dir(folder).into_iter().flatten().flatten()) {
        files.mount(format!("Maps\\{}", map.file_name().to_string_lossy()).as_bytes(), files::Folder::new(map.path()))
    }
    files.init(first);
    Arc::new(files)
}
pub(crate) fn begin(words: &Words, files: &Arc<FileSystem>, settings: &str) -> Result<(World, Arc<Rules>), String> {
    let isExact = words.get("order") == Some("exact");
    let mut rules = Rules::load(files).map_err(|error| error.to_string())?;
    if !isExact {
        rules.repairFiles()
    }
    let mut game = start::GameInfo::parse(settings, &rules).ok_or("these settings are not understood")?;
    let order = if isExact { Order::Exact } else { Order::Fast(1) };
    orders::fill();
    let (mut w, rules) = start::startNewGame(
        rules,
        files,
        &mut game,
        order,
        words.number("steps", if isExact { 30 } else { 60 }),
        Arc::new(Threads::new(words.number("threads", 1) as usize)),
    )?;
    let players = w.the::<object::PlayerList>().getPlayerCount();
    w.put(orders::Selections::new(players));
    Ok((w, rules))
}
