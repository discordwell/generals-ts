//! Finds in a match what is worth a film, and says how the match stood when that began. `node tools/film.ts` calls it, and takes the pictures. The player's folders are ZEROHOUR and GENERALS.
//!
//!     film moments MATCH [minutes=30] [from=STATE] [states=FOLDER] [every=60] [many=12] [out=FILE] [threads=4]
//!         where the most fight, where the most fall within ten seconds, and where the hardest blows strike, as tables and, with `out`, as lines of JSON. With `states` it also keeps the whole state every so many seconds
//!     film states MATCH FOLDER STEP... [from=STATE] [threads=4]
//!         the whole state behind each of these steps, FOLDER/STEP.state, from which the page goes on
//!
//! MATCH is a file: what a page or a robot has kept of a game (`line::History`), or, where computers play alone, the line of its settings as it stands in the head of a recording. Steps are those of the page, 30 a second.

mod moments;

use line::{Game, History, Start};
use std::path::Path;

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    if let Err(error) = act(&words) {
        eprintln!("{error}");
        std::process::exit(1)
    }
}
fn act(words: &[String]) -> Result<(), String> {
    let word = |name: &str| words.iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='));
    let number = |name: &str, other: u32| word(name).map_or(Ok(other), |text| text.parse::<u32>().map_err(|_| format!("{text} is no number")));
    let plain: Vec<&str> = words.iter().map(String::as_str).filter(|word| !word.contains('=')).collect();
    let (what, path) = match plain[..] {
        [what, path, ..] => (what, path),
        _ => return Err("usage: film moments MATCH | film states MATCH FOLDER STEP...".into()),
    };
    let mut game = Match::begin(&read(path)?, number("threads", 1)? as usize).map_err(|error| format!("{path}: {error}"))?;
    if let Some(from) = word("from") {
        let state = line::unpack(&read(from)?, 1 << 30).and_then(|state| game.game.take(&state));
        state.map_err(|error| format!("{from}: {}", error.0))?
    }
    match (what, &plain[2..]) {
        ("moments", []) => {
            let (minutes, every, many) = (number("minutes", 30)?, number("every", 60)?, number("many", 12)? as usize);
            moments::find(&mut game, minutes * 60, every, many, word("states").map(Path::new), word("out").map(Path::new))
        }
        ("states", [folder, steps @ ..]) => {
            for step in steps {
                let step = step.parse::<u32>().map_err(|_| format!("{step} is no step"))?;
                while game.step() < step {
                    game.play()
                }
                keep(&game, Path::new(folder))?;
                println!("step {}: {:08x}", game.step(), game.game.sum())
            }
            Ok(())
        }
        _ => Err(format!("film does not know {what} with these words")),
    }
}

pub struct Match {
    pub game: Game,
    orders: std::iter::Peekable<std::vec::IntoIter<(u32, Vec<u8>)>>,
}
impl Match {
    fn begin(file: &[u8], threads: usize) -> Result<Match, String> {
        let settings = std::str::from_utf8(file).ok().filter(|text| text.contains(";S="));
        let (began, orders) = match settings {
            Some(text) => (Start::Settings { text: text.trim().into(), units: 0, steps: 60, isOptimized: true, isAmongOthers: false }, Vec::new()),
            None => History::read(file).map(|it| (it.began, it.orders)).map_err(|error| error.0.to_string())?,
        };
        Ok(Match { game: Game::begin(&page::folders(), began, threads)?, orders: orders.into_iter().peekable() })
    }
    /// So many have been played.
    pub fn step(&self) -> u32 {
        self.game.went()
    }
    /// One more. Behind the last order the computers go on by themselves.
    pub fn play(&mut self) {
        let step = self.step();
        while self.orders.next_if(|(at, _)| *at < step).is_some() {}
        let orders = self.orders.next_if(|(at, _)| *at == step).map_or(Vec::new(), |(_, orders)| orders);
        self.game.frame(&orders);
    }
}

fn read(path: &str) -> Result<Vec<u8>, String> {
    std::fs::read(path).map_err(|error| format!("{path}: {error}"))
}
/// The whole state of this moment, as tools/film.ts looks for it
pub fn keep(game: &Match, folder: &Path) -> Result<(), String> {
    let path = folder.join(format!("{:06}.state", game.step()));
    std::fs::write(&path, line::pack(&game.game.state())).map_err(|error| format!("{}: {error}", path.display()))
}
