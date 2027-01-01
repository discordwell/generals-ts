//! A match that the pages of a room work out goes over to this machine while it runs. First it plays along: from the state of a page that the relay has kept, and with the orders since then, faster than the clock. When it is as far as
//! the clock, and its words have been those of the players, the relay closes the last frame of theirs, and from there on it leads (`Stand::begin`). Nobody waits for it before that. src/net/goesover.ts is the other end.

use files::Disk;
use std::sync::Arc;
use std::sync::mpsc::{Receiver, Sender, TryRecvError, channel};
use std::time::Duration;

/// How far it is, in frames of the room, and what it has come to behind some of them
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Came {
    pub frame: u32,
    pub words: Vec<(u32, u32)>,
}
/// The world behind the last frame, and how many steps a second it has
#[derive(Debug, PartialEq)]
pub struct There {
    pub frame: u32,
    pub rate: u32,
    pub world: Vec<u8>,
}
enum Told {
    Frames(Vec<u8>),
    Turn,
}
enum Says {
    Came(Came),
    There(There),
}
/// The match that is played along, on a thread of its own
pub struct Along {
    pub of: String,
    to: Sender<Told>,
    from: Receiver<Says>,
}
/// So long the last frames may take.
const PATIENCE: Duration = Duration::from_secs(10);
/// So many frames go into one word about how far it is.
const AT_ONCE: u32 = 60;

impl Along {
    /// `state`: as a page has given it, or nothing, and then it plays the match from its first frame.
    pub fn begin(of: String, folders: [Arc<dyn Disk>; 2], threads: usize, settings: String, state: Vec<u8>) -> Along {
        let (to, told) = channel();
        let (says, own) = channel();
        std::thread::Builder::new()
            .name("along".into())
            .spawn(move || {
                // Whoever has let go of it wants nothing any more, and who has not hears by the end of the line that it cannot be.
                if let Err(error) = run(&folders, threads, settings, &state, &told, &says) {
                    println!("cannot play along: {error}")
                }
            })
            .expect("a thread to play along");
        Along { of, to, from: own }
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
                Ok(Says::There(there)) => return Some(there),
                Ok(Says::Came(_)) => {}
                Err(_) => return None,
            }
        }
    }
}

fn run(folders: &[Arc<dyn Disk>; 2], threads: usize, settings: String, state: &[u8], told: &Receiver<Told>, says: &Sender<Says>) -> Result<(), String> {
    let mut along = line::Along::begin(folders, settings, threads)?;
    if !state.is_empty() {
        along.take(state)?
    }
    let mut came = Came { frame: along.game.steps(), words: Vec::new() };
    while let Ok(next) = told.recv() {
        let Told::Frames(bytes) = next else {
            let mut world = Vec::new();
            along.game.world.put_state(&mut world);
            let _ = says.send(Says::There(There { frame: along.game.steps(), rate: along.game.world.steps(), world }));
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
