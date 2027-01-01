//! A match that the pages of a room work out goes over to this machine while it runs. First it plays along: from the state of a page that the relay has kept, and with the orders since then, faster than the clock. When it is as far as
//! the clock, and its words have been those of the players, the relay closes the last frame of theirs, and from there on it leads (`Stand::begin`). Nobody waits for it before that. src/net/goesover.ts is the other end.

use crate::game::Game;
use crate::ownmap::OwnMap;
use crate::setup::Setup;
use files::{Disk, FileSystem};
use std::sync::Arc;
use std::sync::mpsc::{Receiver, Sender, TryRecvError, channel};
use std::thread::JoinHandle;
use std::time::Duration;
use threads::Threads;

/// How far it is, in frames of the room, and what it has come to behind some of them
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Came {
    pub frame: u32,
    pub words: Vec<(u32, u32)>,
}
/// The world behind the last frame, and how many steps a second it has
struct Behind {
    frame: u32,
    rate: u32,
    world: Vec<u8>,
}
/// What this machine leads from there on
pub struct There {
    pub frame: u32,
    pub rate: u32,
    pub world: Vec<u8>,
    /// The match before its first frame, for that world
    pub game: Game,
}
impl std::fmt::Debug for There {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        write!(f, "a match that was played along to frame {}", self.frame)
    }
}
impl PartialEq for There {
    fn eq(&self, other: &There) -> bool {
        (self.frame, self.rate, &self.world) == (other.frame, other.rate, &other.world)
    }
}
enum Told {
    Frames(Vec<u8>),
    Turn,
}
enum Says {
    Came(Came),
    There(Behind),
}
/// The match that is played along, on a thread of its own
pub struct Along {
    pub of: String,
    to: Sender<Told>,
    from: Receiver<Says>,
    /// The match as `Stand::begin` needs it, in which that world is put in the end. To read rules and map takes longer than all the rest, and then the people would wait for it.
    prepared: JoinHandle<Result<Game, String>>,
}
/// What is read of the game's files, by the match that is played along and by that which is prepared
pub struct Files {
    pub folders: [Arc<dyn Disk>; 2],
    pub system: Arc<FileSystem>,
    pub threads: Arc<Threads>,
}
/// So long the last frames may take.
const PATIENCE: Duration = Duration::from_secs(10);
/// So many frames go into one word about how far it is.
const AT_ONCE: u32 = 60;

impl Along {
    /// `state`: as a page has given it, or nothing, and then it plays the match from its first frame.
    pub fn begin(of: String, Files { folders, system, threads }: Files, settings: String, map: Vec<u8>, state: Vec<u8>) -> Along {
        let (to, told) = channel();
        let (says, own) = channel();
        let count = threads.count();
        let setup = Setup { settings: settings.clone(), steps: if settings.contains(":R1:") { 60 } else { 30 }, map: map.clone(), ..Default::default() };
        let prepared = std::thread::spawn(move || Game::begin(&system, &setup, threads));
        std::thread::Builder::new()
            .name("along".into())
            .spawn(move || {
                // Whoever has let go of it wants nothing any more, and who has not hears by the end of the line that it cannot be.
                if let Err(error) = run(&folders, count, settings, &map, &state, &told, &says) {
                    println!("cannot play along: {error}")
                }
            })
            .expect("a thread to play along");
        Along { of, to, from: own, prepared }
    }
    /// What the relay has in the next frames: of each how many bytes, and these
    pub fn frames(&self, bytes: Vec<u8>) {
        let _ = self.to.send(Told::Frames(bytes));
    }
    /// What it has come to since the last call. None: it has broken off.
    pub fn came(&self) -> Option<Came> {
        let mut all = Came::default();
        loop {
            match self.from.try_recv() {
                Ok(Says::Came(Came { frame, words })) => {
                    all.frame = frame;
                    all.words.extend(words)
                }
                Ok(Says::There(_)) => {}
                Err(TryRecvError::Empty) => return Some(all),
                Err(TryRecvError::Disconnected) => return None,
            }
        }
    }
    /// All frames have come, and it goes on here.
    pub fn turn(self) -> Option<There> {
        self.to.send(Told::Turn).ok()?;
        loop {
            match self.from.recv_timeout(PATIENCE) {
                Ok(Says::There(Behind { frame, rate, world })) => {
                    let game = self.prepared.join().ok()?.inspect_err(|error| println!("cannot lead: {error}")).ok()?;
                    return Some(There { frame, rate, world, game });
                }
                Ok(Says::Came(_)) => {}
                Err(_) => return None,
            }
        }
    }
}

fn run(
    folders: &[Arc<dyn Disk>; 2],
    threads: usize,
    settings: String,
    map: &[u8],
    state: &[u8],
    told: &Receiver<Told>,
    says: &Sender<Says>,
) -> Result<(), String> {
    let [first, second] = folders.clone();
    let first =
        if map.is_empty() { first } else { OwnMap::unpack(map).and_then(|map| map.beside(first, &settings)).ok_or("the map that came with it is damaged")? };
    let mut along = line::Along::begin(&[first, second], settings, threads)?;
    if !state.is_empty() {
        along.take(state)?
    }
    let mut came = Came { frame: along.game.steps(), words: Vec::new() };
    while let Ok(next) = told.recv() {
        let Told::Frames(bytes) = next else {
            let mut world = Vec::new();
            along.game.world.put_state(&mut world);
            let _ = says.send(Says::There(Behind { frame: along.game.steps(), rate: along.game.world.steps(), world }));
            return Ok(());
        };
        let mut rest = &bytes[..];
        while let Some((size, all)) = rest.split_first_chunk() {
            let (entries, others) = all.split_at_checked(u32::from_le_bytes(*size) as usize).ok_or("a frame that ends too soon")?;
            rest = others;
            came.words.extend(along.frame(entries).ok_or("a frame that nobody can read")?);
            // Nobody here looks at it.
            along.game.world.the_mut::<object::Shown>().0.clear();
            came.frame = along.game.steps();
            if came.frame.is_multiple_of(AT_ONCE) && says.send(Says::Came(std::mem::take(&mut came))).is_err() {
                return Ok(());
            }
        }
        came.frame = along.game.steps();
        if says.send(Says::Came(std::mem::take(&mut came))).is_err() {
            return Ok(());
        }
    }
    Ok(())
}
