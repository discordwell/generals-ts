//! Finds in a match what is worth a film, and says how the match stood when that began. `node tools/film.ts` calls it, and takes the pictures. The player's folders are ZEROHOUR and GENERALS.
//!
//!     film moments MATCH [minutes=30] [from=STATE] [states=FOLDER] [every=60] [many=12] [out=FILE] [threads=4]
//!         where the most fight, where the most fall within ten seconds, and where the hardest blows strike, as tables and, with `out`, as lines of JSON. With `states` it also keeps the whole state every so many seconds
//!     film states MATCH FOLDER STEP... [from=STATE] [threads=4]
//!         the whole state behind each of these steps, FOLDER/STEP.state, from which the page goes on
//!     film sum MATCH STEP... [from=STATE] [threads=4]
//!         the sum of the whole state behind each of these steps
//!     film places MATCH
//!         of each player, in the order of the slots, his army and his place, as chance has chosen them: for a page that begins the same match
//!     film orders MATCH FROM TO
//!         what people have ordered in these steps
//!
//! MATCH is a file: what a page or a robot has kept of a game (`line::History`), or, where computers play alone, the line of its settings as it stands in the head of a recording. Steps are those of the page, 30 a second.

mod moments;

use line::{Game, History, Start};
use object::PlayerList;
use rules::Rules;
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
        _ => {
            return Err(
                "usage: film moments MATCH | film states MATCH FOLDER STEP... | film sum MATCH STEP... | film places MATCH | film orders MATCH FROM TO".into(),
            );
        }
    };
    if let ("orders", [from, to]) = (what, &plain[2..]) {
        return sayOrders(&read(path)?, stepOf(from)?..stepOf(to)?);
    }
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
                game.playTo(stepOf(step)?);
                keep(&game, Path::new(folder))?;
                println!("step {}: {:08x}", game.step(), game.game.sum())
            }
            Ok(())
        }
        ("places", []) => {
            let world = &game.game.world;
            let armies = &world.rules::<Rules>().ThePlayerTemplateStore;
            for it in world.the::<PlayerList>().m_players.iter().map(|player| &world[*player]) {
                // People, and computers, whose names say their side and their place. The others belong to the map, and one watches.
                if [&b"player"[..], b"Skirmish"].iter().any(|name| it.m_playerName.starts_with(name)) {
                    let army = armies.iter().position(|(at, _)| at == it.m_playerTemplate).ok_or("somebody has no army")?;
                    println!("army {army} place {}", it.m_mpStartIndex)
                }
            }
            Ok(())
        }
        ("sum", steps) => {
            for step in steps {
                game.playTo(stepOf(step)?);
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
    fn playTo(&mut self, step: u32) {
        while self.step() < step {
            self.play()
        }
    }
    /// One more. Behind the last order the computers go on by themselves.
    pub fn play(&mut self) {
        let step = self.step();
        while self.orders.next_if(|(at, _)| *at < step).is_some() {}
        let orders = self.orders.next_if(|(at, _)| *at == step).map_or(Vec::new(), |(_, orders)| orders);
        self.game.frame(&orders);
    }
}

fn stepOf(word: &str) -> Result<u32, String> {
    word.parse().map_err(|_| format!("{word} is no step"))
}
/// What people have ordered in these steps, for a page that goes on from a state: a line for each step that has some, its number and the bytes as the page writes them.
fn sayOrders(file: &[u8], steps: std::ops::Range<u32>) -> Result<(), String> {
    for (step, orders) in &History::read(file).map_err(|error| error.0.to_string())?.orders {
        if steps.contains(step) {
            println!("{step} {}", orders.iter().map(|byte| format!("{byte:02x}")).collect::<String>())
        }
    }
    Ok(())
}
fn read(path: &str) -> Result<Vec<u8>, String> {
    std::fs::read(path).map_err(|error| format!("{path}: {error}"))
}
/// The whole state of this moment, as tools/film.ts looks for it
pub fn keep(game: &Match, folder: &Path) -> Result<(), String> {
    let path = folder.join(format!("{:06}.state", game.step()));
    std::fs::write(&path, line::pack(&game.game.state())).map_err(|error| format!("{}: {error}", path.display()))
}
