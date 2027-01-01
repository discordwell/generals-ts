//! The engine as a whole: what the page (through the crate `web`) or a program without a picture (main.rs) starts and drives.
//!
//! The picture is drawn on the thread that calls, and the logic has one of its own beside it where there are several.

mod desk;
mod eyes;
pub mod fog;
mod lean;
mod lent;
mod play;
mod show;
#[cfg(test)]
mod tests;
mod twins;
pub use desk::Desk;
pub use play::reads;

use files::Disk;
use page::say;
use show::{Parade, Stage};
use std::sync::Arc;
use std::sync::atomic::{AtomicU32, Ordering::Relaxed};
use std::sync::mpsc::channel;
use threads::{Beside, Threads};

/// Milliseconds of a frame of the logic.
const FRAME: f64 = 1000.0 / 30.0;

/// What is said at the start: NAME=VALUE.
#[derive(Clone, Default)]
pub struct Words(Vec<(String, String)>);

impl Words {
    pub fn new(lines: &str) -> Words {
        Words(lines.lines().filter_map(|line| line.split_once('=')).map(|(name, value)| (name.into(), value.into())).collect())
    }

    pub fn get(&self, name: &str) -> Option<&str> {
        self.0.iter().find(|(each, _)| each == name).map(|(_, value)| value.as_str())
    }

    pub fn all<'a>(&'a self, name: &'a str) -> impl Iterator<Item = &'a str> {
        self.0.iter().filter(move |(each, _)| each == name).map(|(_, value)| value.as_str())
    }
}

/// The rules and all that they change. There is nothing yet but a clock, a look at the player's folders, and something to see.
struct Logic {
    /// Where there is a picture
    parade: Option<Parade>,
    threads: Threads,
    frame: Arc<AtomicU32>,
    files: usize,
}

impl Logic {
    fn frame(&mut self) {
        self.frame.fetch_add(1, Relaxed);
        if let Some(parade) = &mut self.parade {
            parade.frame();
        }
    }

    /// The state as text, for tests.
    fn answer(&self, question: &str) -> String {
        match question {
            "frame" => self.frame.load(Relaxed).to_string(),
            "threads" => self.threads.count().to_string(),
            "files" => self.files.to_string(),
            _ => format!("nobody knows: {question}"),
        }
    }
}

pub struct Engine {
    logic: Beside<Logic>,
    /// What is drawn. None without a page.
    stage: Option<Stage>,
    due: f64,
}

impl Engine {
    /// The folders are those of the game that is played, and of Generals beside Zero Hour. With `width` and `height` in the words there is a canvas of this size.
    pub fn start(words: Words, folders: [Arc<dyn Disk>; 2]) -> Engine {
        let frame = Arc::new(AtomicU32::new(0));
        let number = |name: &str| words.get(name).and_then(|number| number.parse::<i32>().ok());
        let count = number("threads").unwrap_or(1).max(1) as usize;
        let size = number("width").zip(number("height")).map(|(width, height)| [width, height]);
        let (to, from) = channel();
        let has_picture = size.is_some();
        let logic = Beside::new("logic", count > 1, move || Logic {
            threads: Threads::new(count),
            frame: frame.clone(),
            parade: has_picture.then(|| Parade::new(&folders, to.clone())),
            files: folders.iter().map(|folder| folder.list("").len()).sum(),
        });
        say("ready", b"");
        Engine { logic, stage: size.map(|size| Stage::new(size, from)), due: 0.0 }
    }

    pub fn hear(&mut self, kind: &str, data: &[u8]) {
        if kind == "ask" {
            let question = String::from_utf8_lossy(data).into_owned();
            self.logic.tell(move |logic| say("answer", logic.answer(&question).as_bytes()));
        }
    }

    /// Until all that was said has been answered.
    pub fn wait(&mut self) {
        self.logic.wait();
    }

    /// Starts what the logic has to do by this time, and draws what is there of it. Whether there is a new picture.
    pub fn picture(&mut self, now: f64, _step: f64) -> bool {
        if now >= self.due && self.logic.is_idle() {
            self.due = if now > self.due + 4.0 * FRAME { now + FRAME } else { self.due + FRAME };
            self.logic.tell(Logic::frame);
        }
        if let Some(stage) = &mut self.stage {
            stage.draw(now, FRAME);
        }
        self.stage.is_some()
    }
}
