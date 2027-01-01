//! Games without a picture, with somebody behind the door for each who plays. The player's folders are ZEROHOUR and GENERALS.
//!
//!     door watch "US=1;M=07maps/NAME;...;S=..." [NAME=VALUE...]   computers play, and each of them has a viewer and a guest who reads his letters
//!         last=9000        so many 30ths of a second
//!         steps=60         a second. 30 by Original
//!         order=exact      as Original
//!         lost=1           so many of 100 letters are lost; rtt=4: 30ths of a second there and back
//!         every=1          a letter each so many 30ths
//!         prove=yes        each row that comes is held against what the engine itself lets this player see, and the other way round
//!         leak=NAME        plants a fault in the door that prove=yes has to find: hidden, inside, fog, health, front, number, late
//!         words=FILE       the worlds and the letters, for judge/seenrust.ts, from=0 on; seats=2,3 only of these players
//!         middle=900       each so many 30ths another door is opened out of the state of the game: whether whoever comes then is told of all that goes on
//!         again=3000       in this 30th of a second the host's machine dies, and another one goes on
//!         maps=FOLDER      maps of one's own
//!
//!     door play map=NAME [NAME=VALUE...]   whole matches, as many side by side as there are processors, and a line for each: who won, when and why, and what it took
//!         players=example,easy   who plays: example, net, idle behind the door, 'plan:center=1 barracks=1 factory=2@3 wave=12' (docs/macro.md), or 'run:PROGRAM WORDS' for one of your own (docs/players.md); easy, medium, hard are the game's own computers, and brutal is ours (docs/brutal.md)
//!         sides=2,3        their armies, as numbers of the rules: 2 America, 3 China, 4 the GLA
//!         seed=1 matches=8 each match has the next seed, and the players change places with every second one
//!         jobs=8           so many at a time
//!         minutes=30       when nobody has won by then, whoever has more
//!         over=6           it is over when one has had six times as much as all others together for half a minute, with his money: to find the last house takes long
//!         steps=60         a second; 30 is quicker. rules=original: by the rules Original, 30. 10 or 5: macro mode, whole wars in seconds to try plans (docs/macro.md)
//!         cash=10000       in the beginning
//!         every=8          a player is asked each so many 30ths of a second
//!         limit=90,10,6,24 so many orders a minute, so many in one go, 30ths of a second until one counts, and how large a group without a number may be
//!         twice=yes        plays each match once more, and once out of its recording: both have to end in the same state
//!         deep=yes         what the time went for. The watch itself costs some of it
//!         long=yes         what each of them has after every minute
//!         keep=FOLDER      a recording of each match: rust/x run line again FILE
//!
//!     door plans plans=FILE [NAME=VALUE...]   the same matches for each plan of a file, which has lines NAME: PLAYER, and who has made how many points (docs/macro.md)
//!         against=hard sides=2:3,4:3 maps=NAME,NAME matches=8     the enemy; his army and the other's; each plan plays so many in each case
//!         to=FILE          a line for each match. What stands there already is not played again
//!         steps=10 and the other words of 'play'
//!     door agree FULL MACRO            two such files: of how many pairs of plans both have the same one in front. long=yes: each pair
//!
//!     door try [NAME=VALUE...]         fights by chance in the small copy that a player can make (player::Trial) and in the engine itself: how often the same side wins, and how long each takes
//!         fights=200 each=20 seconds=10 seed=1 long=yes
//!         steps=60 against=10      not the small copy but macro mode, the engine with so few steps (docs/macro.md); kinds=yes: each kind by itself

mod middle;
mod plans;
mod play;
mod trial;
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
        Some("play") => play::play(&words),
        Some("plans") => plans::plans(&words),
        Some("agree") => plans::agree(&words),
        Some("try") => trial::try_out(&words),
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
    let mut game = start::GameInfo::parse(settings, &rules).ok_or("these settings are not understood")?;
    if !isExact {
        rules.repairFiles(game.repairs())
    }
    let order = if isExact { Order::Exact } else { Order::Fast(1) };
    orders::fill();
    start::startNewGame(
        rules,
        files,
        &mut game,
        order,
        words.number("steps", if isExact { 30 } else { 60 }),
        Arc::new(Threads::new(words.number("threads", 1) as usize)),
    )
}
