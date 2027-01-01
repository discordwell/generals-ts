//! Lines in a page: all of them end at the relay, and what goes over them comes here in messages of the page's own line to it, each with the number of the line (src/host/machine.ts). So there is nobody to greet, and no socket. What stands in net.rs of strangers, and of how much somebody may
//! send, is the relay's (tools/relay/pages.ts).

pub use crate::link::{Event, Link, Number};
use crate::{GUESTS, STEER};
use std::collections::{BTreeMap, VecDeque};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering::Relaxed};
use std::sync::mpsc::{Receiver, Sender, channel};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, Instant};

/// So long may somebody take until he is known.
const UNKNOWN: Duration = Duration::from_secs(5);
/// A page has so many lines to the relay. What comes for a guest over one of them goes back over the same.
const LANES: usize = 3;
/// The relay itself: it says what shall be played.
const RELAY: Number = 0;

struct Lines {
    sender: Sender<Event>,
    links: BTreeMap<Number, (Link, Instant)>,
    lanes: [Arc<AtomicUsize>; LANES],
    /// The match is played here. Before, while it is still being read or follows another page, guests have to wait: nobody would take what they say.
    leads: bool,
    held: Vec<Event>,
}
static LINES: Mutex<Option<Lines>> = Mutex::new(None);
/// Another page plays this match along, and keeps its states.
static IS_FOLLOWED: AtomicBool = AtomicBool::new(false);
/// What the page that leads writes down, as long as this one only plays along. None: this one leads.
static LEADER: Mutex<Option<(Sender<(Vec<u8>, Instant)>, Option<Entries>)>> = Mutex::new(None);
type Entries = Receiver<(Vec<u8>, Instant)>;
static CHANCE: Mutex<VecDeque<u8>> = Mutex::new(VecDeque::new());
static UP: AtomicUsize = AtomicUsize::new(0);

fn held<T>(it: &Mutex<T>) -> MutexGuard<'_, T> {
    it.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// Bytes that nobody can guess: the page gives as many as a match ever asks for, since the system under this program (src/rust/system.ts) has none on purpose.
pub fn chance<const N: usize>() -> [u8; N] {
    let mut all = held(&CHANCE);
    std::array::from_fn(|_| all.pop_front().expect("the page has given enough of them"))
}
pub fn putChance(bytes: &[u8]) {
    held(&CHANCE).extend(bytes)
}

pub struct Net {
    pub events: Receiver<Event>,
    sender: Sender<Event>,
    pub up: Arc<AtomicUsize>,
    pub down: Arc<AtomicUsize>,
}
/// Words to the page, before each the number of a line and how many bytes come
const SEND: u8 = 0;
const CLOSE: u8 = 1;
/// Words of the page
const OPENED: u8 = 0;
const MESSAGE: u8 = 1;
const CLOSED: u8 = 2;
const WAITS: u8 = 3;
const FOLLOWED: u8 = 4;
/// Entries of the match, each as it stands in the file, and that there are no more: this page leads from now on.
const ENTRIES: u8 = 5;
const LEADS: u8 = 6;
/// The relay has begun anew, and needs all that is written down.
const ALL: u8 = 7;

impl Net {
    /// The relay is there at once, and says its key as over a socket.
    pub fn open(key: &str) -> Net {
        let (sender, events) = channel();
        let lanes = std::array::from_fn(|_| Arc::default());
        *held(&LINES) = Some(Lines { sender: sender.clone(), links: BTreeMap::new(), lanes, leads: false, held: Vec::new() });
        hear(OPENED, RELAY, STEER.as_bytes());
        hear(MESSAGE, RELAY, key.as_bytes());
        Net { events, sender, up: Arc::default(), down: Arc::default() }
    }
    pub fn waker(&self) -> impl Fn() + Send + 'static {
        let sender = self.sender.clone();
        move || drop(sender.send(Event::Woken))
    }
    pub fn leads(&self, is: bool) {
        let mut lines = held(&LINES);
        let Some(Lines { sender, links, leads, held, .. }) = &mut *lines else { return };
        *leads = is;
        if is {
            // Their time to say who they are begins now.
            links.values_mut().for_each(|(_, at)| *at = Instant::now());
            held.drain(..).for_each(|event| drop(sender.send(event)))
        }
    }
    pub fn send(&self, all: impl IntoIterator<Item = (Number, Vec<u8>)>) {
        let (mut words, mut size) = (Vec::new(), 0);
        for (link, bytes) in all {
            size += bytes.len();
            write(&mut words, SEND, link, &bytes)
        }
        self.down.fetch_add(size, Relaxed);
        self.up.store(UP.load(Relaxed), Relaxed);
        for link in strangers() {
            write(&mut words, CLOSE, link, &[])
        }
        if !words.is_empty() {
            page::say("lines", &words)
        }
    }
    pub fn close(&self, link: Number) {
        let mut words = Vec::new();
        write(&mut words, CLOSE, link, &[]);
        page::say("lines", &words)
    }
}
fn write(to: &mut Vec<u8>, word: u8, link: Number, bytes: &[u8]) {
    to.push(word);
    to.extend((link as u32).to_le_bytes());
    to.extend((bytes.len() as u32).to_le_bytes());
    to.extend(bytes)
}
pub fn isFollowed() -> bool {
    IS_FOLLOWED.load(Relaxed)
}
/// This page begins by playing along with another one.
pub fn follows() {
    let (sender, entries) = channel();
    *held(&LEADER) = Some((sender, Some(entries)))
}
/// What comes of the other one, once. It ends when that one is gone.
pub fn entries() -> Option<Entries> {
    held(&LEADER).as_mut()?.1.take()
}
/// It has played everything that the other one has written down, and could go on with it at once.
pub fn hasCaughtUp() {
    static IS_SAID: AtomicBool = AtomicBool::new(false);
    if !IS_SAID.swap(true, Relaxed) {
        page::say("caught up", &[])
    }
}
/// Whether the relay has said that this page leads
pub fn leads() -> bool {
    held(&LEADER).is_none()
}
/// Who has not said in time who he is
fn strangers() -> Vec<Number> {
    let mut lines = held(&LINES);
    let Some(Lines { links, sender, leads: true, .. }) = &mut *lines else { return Vec::new() };
    let over: Vec<Number> = links.iter().filter(|(_, (link, at))| !link.isKnown.load(Relaxed) && at.elapsed() > UNKNOWN).map(|(link, _)| *link).collect();
    for link in &over {
        links.remove(link);
        let _ = sender.send(Event::Closed { link: *link });
    }
    over
}
/// The page calls this whenever something has come, on its own thread.
pub fn hear(word: u8, number: Number, mut bytes: &[u8]) {
    match word {
        FOLLOWED => return IS_FOLLOWED.store(number != 0, Relaxed),
        ENTRIES => {
            if let Some((to, _)) = &*held(&LEADER) {
                while let Some(entry) = crate::log::unframed(&mut bytes) {
                    let _ = to.send((entry.into(), Instant::now()));
                }
            }
            return;
        }
        LEADS => return *held(&LEADER) = None,
        ALL => return crate::disk::tellAll(),
        _ => {}
    }
    let mut lines = held(&LINES);
    let Some(Lines { sender, links, lanes, leads, held }) = &mut *lines else { return };
    let event = match word {
        OPENED => {
            let link = Link { number, waiting: lanes[number as usize % LANES].clone(), isKnown: Arc::new(AtomicBool::new(number == RELAY)) };
            links.insert(number, (link.clone(), Instant::now()));
            let name = String::from_utf8_lossy(bytes);
            Event::Opened { link, path: if number == RELAY { name.into() } else { format!("{GUESTS}{name}") } }
        }
        MESSAGE => {
            UP.fetch_add(bytes.len(), Relaxed);
            Event::Message { link: number, bytes: bytes.into(), at: Instant::now() }
        }
        CLOSED => {
            if links.remove(&number).is_none() {
                return;
            }
            Event::Closed { link: number }
        }
        WAITS => {
            let waiting = bytes.try_into().map_or(0, u32::from_le_bytes) as usize;
            return lanes[number as usize % LANES].store(waiting, Relaxed);
        }
        _ => return,
    };
    if number == RELAY || *leads {
        let _ = sender.send(event);
    } else {
        held.push(event)
    }
}
