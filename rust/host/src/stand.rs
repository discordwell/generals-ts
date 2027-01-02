//! Two machines for one match. One leads. The other one works the same match out beside it from the orders of each step, keeps its state on its own disk every minute, which costs the first one nothing, and compares the sums. When the first one is
//! gone it goes on, at the same step or hardly before it.
//!
//! Who leads the guests decide, so that two never lead at once: a page that hears nothing goes to the other machine and knocks there. The second one begins when it hears nothing of the first one itself and more than half of those who
//! were there have knocked. Also when it hears that the first one is there and its clock stands still: then nobody can reach that one. A first one that is alive and has lost more than half of them stands still (`Play::seeWhoIsHere`), looks whether the other one leads, and follows it then. Whoever starts again after a fault does the same.

use crate::SPARE;
use crate::along::{Along, Files, There};
use crate::faults;
use crate::form::Is;
use crate::game::Game;
use crate::late::Readings;
use crate::log::{Entry, Log, NOW};
use crate::net::{Event, Net};
use crate::ours::{Heard, Next, Ours, Stands, Wish};
use crate::people::{People, Person};
use crate::play::{ALONE, Before, End, FIRST_OF_OURS, Leads, Place, Play, SAVES, SUMS};
use crate::replay::Follower;
use crate::setup::Setup;
use crate::websocket::{self, Came, Incoming};
use door::Door;
use files::{Disk, FileSystem};
use orders::{Argument, Message};
use std::collections::{BTreeMap, VecDeque};
use std::io::{ErrorKind, Read, Write};
use std::net::{IpAddr, SocketAddr, TcpStream, ToSocketAddrs};
use std::path::PathBuf;
use std::sync::mpsc::{Receiver, TryRecvError, channel};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use threads::Threads;

/// The first one sends something with each thirtieth of a second. So long without a word, and it is taken for dead.
const SILENT: Duration = Duration::from_millis(1500);
/// So long the clock of the first one stands still, and it is taken for one that nobody can reach when its guests are here.
const STANDS: Duration = Duration::from_secs(1);
/// Who has knocked within so long still stands at the door.
const KNOCKS: Duration = Duration::from_secs(6);
/// After so long one of them is enough: the others may have gone to bed.
const LONG: Duration = Duration::from_secs(20);

/// So many seconds of the match behind the first one this machine works out nothing more of what has come, but goes on from the state that the first one has now: where it is too slow it would fall behind by minutes, and everybody would wait so long when the first one ends.
const LATE: u32 = 10;
/// And not more often, since the clock of the first one stands still for it for some hundredths of a second.
const AGAIN: Duration = Duration::from_secs(30);
/// For so long at once it hears only the first one.
const BUSY: Duration = Duration::from_millis(100);
/// So long a guest waits at the door of a machine that still hears the first one. His relay may have known earlier that that one is gone.
const WAITS: Duration = Duration::from_millis(200);

/// What comes of a match that this machine has and does not lead
enum Followed {
    /// It goes on here.
    Leads(Box<Leads>),
    /// It is over, and perhaps the next one of its room has to begin.
    Over(Option<Next>),
}

pub struct Stand {
    pub files: Arc<FileSystem>,
    /// The same, for a game as a page has it
    pub folders: [Arc<dyn Disk>; 2],
    pub threads: Arc<Threads>,
    /// Where the other machine is, when there is one
    pub other: Option<String>,
    pub key: String,
    pub save: PathBuf,
    /// For a trial: `Place::isLed`
    pub isLed: bool,
    /// For a trial: so much longer each step of a match takes as long as this machine follows, as on a server whose processors others take
    pub slow: Duration,
    /// So often this program has ended in the same match, one time shortly after the other: `SECONDS`
    pub tries: usize,
    /// `Play::isLasting`
    pub isLasting: bool,
}

/// What a machine that has a match and does not lead it does when the relay wants something
#[derive(Debug, PartialEq)]
enum Answer {
    Ends,
    Next(Next),
    Busy(String),
    Nothing,
}
/// `isAlone`: no other machine leads it now.
fn ofFollower(wish: Wish, own: &Setup, isAlone: bool) -> Answer {
    match wish {
        Wish::End { of } if of == own.name => Answer::Ends,
        // The relay may have said that it is over while this program was not there to hear it.
        Wish::Begin(next) if isAlone && own.isBefore(&next.setup) => Answer::Next(next),
        Wish::Begin(next) if next.setup.name != own.name => Answer::Busy(next.setup.name),
        Wish::Along { of, .. } if of != own.name => Answer::Busy(of),
        _ => Answer::Nothing,
    }
}

/// What comes from the first machine, read on a thread of its own
struct Line {
    entries: Receiver<(Vec<u8>, Instant)>,
    /// What has been taken from `entries` already, and whether another match may begin in it
    early: VecDeque<(Vec<u8>, Instant)>,
    isMixed: bool,
    /// The step of the last one that has one
    newest: u32,
    /// When the state of now was wanted
    askedAt: Option<Instant>,
    /// For what goes the other way. One at a time, and each of them whole. None in a page: there the relay stands between the two, and has what both say.
    socket: Option<Arc<Mutex<TcpStream>>>,
}
impl Line {
    fn next(&mut self) -> Result<(Vec<u8>, Instant), TryRecvError> {
        if let Some(early) = self.early.pop_front() {
            return Ok(early);
        }
        self.isMixed = false;
        self.entries.try_recv()
    }
    /// What has come and need not be worked out any more, since the state behind it is there too. This machine is before `step`: when that is `late` steps behind what comes it asks for such a state.
    fn jump(&mut self, step: u32, late: u32, now: Instant) -> Vec<Vec<u8>> {
        let mut last = 0;
        for (bytes, at) in self.entries.try_iter() {
            if let Some(step) = Entry::stepOfState(&bytes) {
                self.newest = step;
                if !self.isMixed {
                    last = self.early.len()
                }
            } else if let Ok(entry) = Entry::read(&bytes) {
                self.newest = entry.step().unwrap_or(self.newest);
                self.isMixed |= matches!(entry, Entry::Begin(_) | Entry::End)
            }
            self.early.push_back((bytes, at))
        }
        if self.newest < step.saturating_add(late) {
            return Vec::new();
        }
        if self.askedAt.is_none_or(|it| now.saturating_duration_since(it) > AGAIN) {
            self.askedAt = Some(now);
            self.say(|| Some(Entry::Wants(NOW)))
        }
        self.early.drain(..last).map(|(bytes, _)| bytes).collect()
    }
    /// Beside everything else: a state takes a while.
    fn say(&self, entry: impl FnOnce() -> Option<Entry> + Send + 'static) {
        let Some(socket) = self.socket.clone() else { return };
        std::thread::spawn(move || {
            if let Some(entry) = entry()
                && let Ok(mut socket) = socket.lock()
            {
                let _ = socket.write_all(&websocket::masked(&entry.write(), [3, 1, 4, 1]));
            }
        });
    }
}
/// A program of the system looks for a name. The one that machines get has its C library in it (STATIC in rust/x), and that would load parts of the system's own one for it, and dies of it where that is another version.
pub fn addressOf(address: &str) -> std::io::Result<SocketAddr> {
    if cfg!(target_os = "linux")
        && address.parse::<SocketAddr>().is_err()
        && let Some((name, port)) = address.rsplit_once(':')
    {
        let said = std::process::Command::new("getent").args(["ahosts", name]).output()?.stdout;
        let first = String::from_utf8_lossy(&said).split_whitespace().next().and_then(|it| it.parse::<IpAddr>().ok());
        return Ok(SocketAddr::new(first.ok_or(ErrorKind::NotFound)?, port.parse().map_err(|_| ErrorKind::InvalidInput)?));
    }
    address.to_socket_addrs()?.next().ok_or_else(|| ErrorKind::NotFound.into())
}
fn connect(address: &str, key: &str) -> std::io::Result<Line> {
    let to = addressOf(address)?;
    let mut socket = TcpStream::connect_timeout(&to, Duration::from_secs(1))?;
    socket.set_nodelay(true)?;
    socket.set_read_timeout(Some(Duration::from_secs(3)))?;
    write!(
        socket,
        "GET {SPARE} HTTP/1.1\r\nHost: {address}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n"
    )?;
    socket.write_all(&websocket::masked(key.as_bytes(), [1, 2, 3, 4]))?;
    let (sender, entries) = channel();
    let (mut head, mut piece) = (Vec::new(), vec![0; 1 << 18]);
    let end = loop {
        let count = socket.read(&mut piece)?;
        head.extend_from_slice(&piece[..count]);
        match head.windows(4).position(|four| four == b"\r\n\r\n") {
            _ if count == 0 || head.len() > 1 << 20 => return Err(ErrorKind::ConnectionRefused.into()),
            Some(end) => break end,
            None => {}
        }
    };
    if !head.starts_with(b"HTTP/1.1 101") {
        return Err(ErrorKind::ConnectionRefused.into());
    }
    // The next step comes soon or never.
    socket.set_read_timeout(Some(Duration::from_secs(5)))?;
    let mut rest = head.split_off(end + 4);
    let writes = Arc::new(Mutex::new(socket.try_clone()?));
    let answers = writes.clone();
    std::thread::Builder::new().name("the first machine".into()).spawn(move || {
        let mut incoming = Incoming::default();
        loop {
            for came in incoming.take(&rest, 1 << 30, true) {
                match came {
                    Came::Message(bytes) => {
                        if sender.send((bytes, Instant::now())).is_err() {
                            return;
                        }
                    }
                    Came::Life => {}
                    Came::Answer(bytes) => {
                        // The mask may be anything: nobody stands between the two who could be misled.
                        let answer = [&[bytes[0], bytes[1] | 0x80, 0, 0, 0, 0], &bytes[2..]].concat();
                        if let Ok(mut socket) = answers.lock() {
                            let _ = socket.write_all(&answer);
                        }
                    }
                    Came::End => return,
                }
            }
            match socket.read(&mut piece) {
                Ok(0) | Err(_) => return,
                Ok(count) => rest = piece[..count].into(),
            }
        }
    })?;
    Ok(Line { entries, early: VecDeque::new(), isMixed: false, newest: 0, askedAt: None, socket: Some(writes) })
}

/// Whether the machine at this address plays a match now
pub fn leads(address: &str) -> bool {
    let ask = || -> std::io::Result<String> {
        let to = addressOf(address)?;
        let mut socket = TcpStream::connect_timeout(&to, Duration::from_millis(600))?;
        socket.set_read_timeout(Some(Duration::from_millis(600)))?;
        write!(socket, "GET /health HTTP/1.1\r\nHost: {address}\r\n\r\n")?;
        let mut answer = String::new();
        let _ = socket.read_to_string(&mut answer);
        Ok(answer)
    };
    ask().is_ok_and(|answer| answer.starts_with("HTTP/1.1 200"))
}

/// For whoever looks for the fault: in which parts of the state the two machines had come apart. What was ordered in the last moment is missing here.
fn sayWhatDiffers(mut old: Follower, step: u32, state: &[u8]) {
    old.runTo(step);
    for it in old.game.world.differences(state, 2).unwrap_or_default().iter().take(12) {
        println!("  {} {}: {}", it.part, it.whose, it.field)
    }
}
/// What made the program end once does it again when everything is the same. So the last seconds of the match are not played again but go on with other chance and without orders, and the next time more of them. By `Stand::tries`.
const SECONDS: [u32; 6] = [0, 2, 10, 60, 180, 600];
/// What the machine that does not lead has of the match
struct Beside {
    follower: Follower,
    people: People,
    log: Log,
    /// The step of the last state on the disk
    savedAt: u32,
    /// In a page: a state that is not given away yet, and its step. All sums have to have been the same once more, or everybody who goes on from it would have the fault in it that nobody has noticed yet.
    unsure: Option<(u32, Vec<u8>)>,
    /// For those who watch later, should this machine lead one day
    readings: Readings,
}
/// Steps in which each share of the state is compared once: `Game::shareOf`
const SURE: u32 = SUMS * 60;
impl Beside {
    fn begin(stand: &Stand, setup: &Setup, log: Log) -> Result<Beside, String> {
        let mut follower = Follower::begin(&stand.files, setup.clone(), stand.threads.clone())?;
        follower.folder = Some(stand.save.clone());
        Ok(Beside { follower, people: People::new(&setup.seats, 0.0), log, savedAt: 0, unsure: None, readings: Readings::default() })
    }
    /// Who comes to watch or is sent away, before the follower hears it
    fn seat(&mut self, net: &Net, entry: &Entry) {
        let setup = &self.follower.setup;
        match entry {
            Entry::Seat(seat) => {
                if let Some(who) = setup.placeFor(&seat.ticket) {
                    self.people.sit(who, seat)
                }
            }
            Entry::Unseat(ticket) => {
                if let Some(who) = setup.find(ticket) {
                    self.people.unseat(net, who)
                }
            }
            Entry::Again { was, ticket } => {
                if let Some(who) = setup.find(was) {
                    self.people.again(net, who, *ticket)
                }
            }
            _ => {}
        }
    }
    /// One that the next state has in it already: it is only written down.
    fn pass(&mut self, net: &Net, bytes: &[u8]) -> Result<(), String> {
        let entry = Entry::read(bytes).map_err(|_| "the first machine says what nobody understands")?;
        if let Entry::Wants(_) | Entry::State { .. } = entry {
            return Ok(());
        }
        if let Entry::Reading(reading) = entry {
            self.readings.push(reading);
            return Ok(());
        }
        self.seat(net, &entry);
        self.log.add(bytes).map_err(|error| error.to_string())?;
        if entry.step().is_none() { self.follower.take(entry) } else { Ok(()) }
    }
    /// An entry of the first machine
    fn take(&mut self, bytes: &[u8], entry: Entry) -> Result<(), String> {
        let error = |error: std::io::Error| error.to_string();
        if let Entry::State { step, .. } = entry {
            self.savedAt = step;
            self.log.keep(step, bytes).map_err(error)?
        } else {
            self.log.add(bytes).map_err(error)?
        }
        self.follower.take(entry)?;
        let Follower { step, setup, game, .. } = &self.follower;
        if *step >= self.savedAt + SAVES * setup.steps {
            self.savedAt = *step;
            let state = Entry::State { step: *step, rate: game.rate(), stands: self.follower.stands(), bytes: game.state() };
            if cfg!(target_family = "wasm") {
                self.unsure = Some((self.savedAt, state.write()))
            } else {
                self.log.keep(self.savedAt, &state.write()).map_err(error)?
            }
        }
        let now = self.follower.step;
        if let Some((step, state)) = self.unsure.take_if(|(step, _)| now > *step + SURE && !self.follower.hasParted) {
            self.log.keep(step, &state).map_err(error)?
        }
        Ok(())
    }
    /// How many of those who were there stand at this door now, of how many, and whether anybody does
    fn knocks(&self, now: Instant) -> (usize, usize, bool) {
        let stands = self.follower.stands();
        let hasKnocked = |it: &Person| it.knockedAt.is_some_and(|at| now.duration_since(at) < KNOCKS);
        let here: Vec<&Person> = stands.iter().filter(|it| it.is == Is::Here).filter_map(|it| self.people.all.get(usize::from(it.who))).collect();
        (here.iter().filter(|it| hasKnocked(it)).count(), here.len(), self.people.all.iter().any(hasKnocked))
    }
}

/// How far the first machine is, and since when
struct Clock {
    step: u32,
    at: Instant,
}
impl Clock {
    fn hears(&mut self, entry: &Entry, at: Instant) {
        // It may also go back to an earlier step.
        if let Some(step) = entry.step().filter(|step| *step != self.step) {
            (self.step, self.at) = (step, at)
        }
    }
    /// It says that it is there, and more than half of those who were there are at this door: its way to them is gone, and it has stopped the clock for them. It follows as soon as this machine leads.
    fn isForsaken(&self, knocks: usize, here: usize, now: Instant) -> bool {
        knocks * 2 > here && now.saturating_duration_since(self.at) > STANDS
    }
}

/// So much at most of what guests say is kept until this machine leads their match.
const MOST_EARLY: usize = 10_000;
/// The match of these is not played here: they look again.
fn turnAway(net: &Net, early: &mut Vec<Event>) {
    for event in early.drain(..) {
        if let Event::Opened { link, .. } = event {
            net.close(link.number)
        }
    }
}

impl Stand {
    /// Whatever comes: follows the other machine when that one leads, goes on with what lies on the disk, or plays `first`. With `isOnce` it ends with the match.
    pub fn run(&self, mut net: Net, mut first: Option<Next>, isOnce: bool) -> Result<(), String> {
        let mut ours = Ours::new(&self.key);
        let mut along = None;
        let mut early = Vec::new();
        loop {
            net.leads(false);
            ours.sendAway(&net);
            // Whoever plays along is wanted here, and nobody else leads.
            let line = if along.is_none() { self.connect() } else { None };
            // In a page the match lies here in any case, as far as the relay has it.
            let found = if (line.is_none() || cfg!(target_family = "wasm")) && first.is_none() && along.is_none() {
                Log::again(&self.save).map_err(|error| error.to_string())?
            } else {
                None
            };
            let leads = match (line, found, first.take()) {
                (None, None, None) => {
                    first = self.wait(&net, &mut ours, &mut along, &mut early);
                    continue;
                }
                (None, None, Some(next)) => {
                    let name = next.setup.name.clone();
                    // So that no other process of the relay begins one here while the map is being read.
                    ours.tell(&net, Stands { of: name.clone(), ..Default::default() });
                    let (setup, game, before, log) = match self.begin(next) {
                        Ok(it) => it,
                        Err(error) if isOnce => return Err(error),
                        Err(error) => {
                            println!("a match cannot begin: {error}");
                            ours.cannot(&net, &name);
                            continue;
                        }
                    };
                    let mut play = Play::new(net, ours, setup, game, before, Some(log), self.place());
                    early.drain(..).for_each(|event| play.hear(event));
                    play
                }
                (line, found, _) => {
                    let Leads { setup, game, before, log } = match self.follow(&net, &mut ours, line, found, &mut early)? {
                        Followed::Leads(leads) => *leads,
                        Followed::Over(_) if isOnce => return Ok(()),
                        Followed::Over(next) => {
                            first = next;
                            continue;
                        }
                    };
                    let mut play = Play::new(net, ours, setup, game, Some(before), log, self.place());
                    early.drain(..).for_each(|event| play.hear(event));
                    play
                }
            };
            let mut end;
            (net, ours, end) = leads.run();
            while let End::Back(leads) = end {
                let Leads { setup, game, before, log } = *leads;
                (net, ours, end) = Play::new(net, ours, setup, game, Some(before), log, self.place()).run()
            }
            if let End::Over(next) = end {
                first = next;
                Log::shelve(&self.save).map_err(|error| error.to_string())?;
                if isOnce {
                    return Ok(());
                }
            }
        }
    }
    /// A match from its first frame, or one that was saved from where it was: then the rules, the map and the places are those of then, and only who sits there and who may come is new.
    fn begin(&self, Next { setup, absent, saved, there }: Next) -> Result<(Setup, Game, Option<Before>, Log), String> {
        let begin = |setup: &Setup| Log::begin(&self.save, setup).map_err(|error| error.to_string());
        if let Some(There { frame, rate, world, game }) = there.map(|it| *it) {
            let step = frame * (setup.steps / 30);
            return self.goOnWith(setup, game, (step, rate, world), BTreeMap::new(), Vec::new(), true);
        }
        if saved.is_empty() {
            let setup = setup.withSecret(0);
            let game = Game::begin(&self.files, &setup, self.threads.clone())?;
            let log = begin(&setup)?;
            return Ok((setup, game, None, log));
        }
        let (then, step, rate, bytes) = crate::log::ofAnotherDay(&saved).ok_or("what was saved of it is damaged")?;
        let fell = crate::log::fallenIn(&saved);
        let setup = Setup { settings: then.settings, steps: then.steps, map: then.map, ..setup };
        let game = Game::begin(&self.files, &setup, self.threads.clone())?;
        self.goOnWith(setup, game, (step, rate, bytes), fell, absent, false)
    }
    /// From the state before this step, with so many of them in a second. `fell`: who was out already, by his slot, and since which step
    fn goOnWith(
        &self,
        setup: Setup,
        mut game: Game,
        (step, rate, bytes): (u32, u32, Vec<u8>),
        fell: BTreeMap<u8, u32>,
        absent: Vec<u8>,
        isAlong: bool,
    ) -> Result<(Setup, Game, Option<Before>, Log), String> {
        // As in Play::new
        game.step(&[]);
        game.take(&bytes, rate)?;
        // Until now its pages may have worked it out themselves, and then they know all who are there by their numbers.
        let setup = setup.withSecret(game.newest() + 1);
        // What everybody knows from now on belongs to the state too: whoever goes on from it has to come to the same.
        let bytes = if isAlong {
            Door::keepMemoriesFromNowOn(&mut game.world);
            game.state()
        } else {
            bytes
        };
        // Without the state on the disk nobody could go on with it after a fault: these orders alone are not the whole match.
        let mut log = Log::begin(&self.save, &setup).map_err(|error| error.to_string())?;
        log.keep(step, &Entry::State { step, rate, stands: Vec::new(), bytes }.write()).map_err(|error| error.to_string())?;
        for (slot, step) in &fell {
            log.add(&Entry::Fell { step: *step, slot: *slot }.write()).map_err(|error| error.to_string())?
        }
        Ok((setup, game, Some(Before { step, fell, absent: Some(absent), isAlong, ..Default::default() }), log))
    }
    fn place(&self) -> Place<'_> {
        Place { folder: &self.save, other: self.other.clone(), isLasting: self.isLasting, isLed: self.isLed }
    }
    #[cfg(not(target_family = "wasm"))]
    fn connect(&self) -> Option<Line> {
        connect(self.other.as_ref()?, &self.key).ok()
    }
    /// The same beside everything else, for while there are knocks to be heard: the way to the first machine may take what goes there and never answer, and that is only known after seconds.
    #[cfg(not(target_family = "wasm"))]
    fn connects(&self) -> Receiver<Line> {
        let (sender, comes) = channel();
        let (other, key) = (self.other.clone(), self.key.clone());
        std::thread::spawn(move || {
            if let Some(Ok(line)) = other.map(|other| connect(&other, &key)) {
                let _ = sender.send(line);
            }
        });
        comes
    }
    #[cfg(target_family = "wasm")]
    fn connects(&self) -> Receiver<Line> {
        let (sender, comes) = channel();
        self.connect().into_iter().for_each(|line| drop(sender.send(line)));
        comes
    }
    #[cfg(target_family = "wasm")]
    fn connect(&self) -> Option<Line> {
        crate::net::entries().map(|entries| Line { entries, early: VecDeque::new(), isMixed: false, newest: 0, askedAt: None, socket: None })
    }
    /// The relay has said who leads, so nobody needs to knock first.
    fn isSure(&self) -> bool {
        #[cfg(target_family = "wasm")]
        return crate::net::leads();
        #[cfg(not(target_family = "wasm"))]
        false
    }
    /// Nobody plays: whoever comes meanwhile hears that it is too early. Gives the match that the relay wants. `early`: what the guests of a match say that this machine plays along. They come shortly before it leads, and then it has heard them.
    fn wait(&self, net: &Net, ours: &mut Ours, along: &mut Option<Along>, early: &mut Vec<Event>) -> Option<Next> {
        ours.tell(net, Stands::default());
        if let Some(it) = along {
            match it.came() {
                Some(came) if came.frame > 0 => ours.came(net, &it.of, &came),
                Some(_) => {}
                None => {
                    ours.cannot(net, &it.of);
                    *along = None
                }
            }
        }
        if along.is_none() {
            turnAway(net, early)
        }
        let until = Instant::now() + if along.is_some() { Duration::from_millis(10) } else { Duration::from_millis(300) };
        while let Ok(event) = net.events.recv_timeout(until.saturating_duration_since(Instant::now())) {
            match ours.hear(net, event) {
                Heard::Wish(Wish::Begin(next)) => {
                    // Another relay did not know of that one. Its room has to hear that it stays where it is.
                    if let Some(it) = along.take() {
                        ours.cannot(net, &it.of)
                    }
                    return Some(next);
                }
                Heard::Wish(Wish::Along { of, settings, map, state }) => {
                    println!("plays match {of} along, {} KB of it were there", state.len() >> 10);
                    *along = Some(Along::begin(
                        of,
                        Files { folders: self.folders.clone(), system: self.files.clone(), threads: self.threads.clone() },
                        settings,
                        map,
                        state,
                    ))
                }
                Heard::Wish(Wish::Frames { of, bytes }) => {
                    if let Some(it) = along.as_ref().filter(|it| it.of == of) {
                        it.frames(bytes)
                    }
                }
                Heard::Wish(Wish::End { of }) => {
                    along.take_if(|it| it.of == of);
                }
                Heard::Wish(Wish::Leads(setup)) => match along.take_if(|it| it.of == setup.name).and_then(Along::turn) {
                    Some(there) => {
                        println!("leads match {} from frame {}", setup.name, there.frame);
                        return Some(Next { setup, there: Some(Box::new(there)), ..Default::default() });
                    }
                    None => ours.cannot(net, &setup.name),
                },
                Heard::Friend(_) => ours.sendAway(net),
                Heard::Other(Event::Woken) => {}
                Heard::Other(event) if along.is_some() && early.len() < MOST_EARLY => early.push(event),
                Heard::Other(Event::Message { link, .. }) => net.close(link),
                _ => {}
            }
        }
        None
    }

    /// What the match that lies here goes on with from a step on, in the place of what was written down from there on. None: nothing has stopped it, and it goes on as it was.
    fn otherwise(&self, entries: &[Entry], steps: u32) -> Option<Entry> {
        let last = entries.iter().filter_map(Entry::step).max()?;
        // It was this step: the same without the order that has stopped it.
        if let (Some(fault), Some(Entry::Step { step, stands, orders })) = (faults::last(&self.save), entries.last())
            && fault.step == *step
        {
            let others: Vec<Message> = orders.iter().filter(|it| it.kind.0 >= FIRST_OF_OURS || !fault.players.contains(&it.player)).cloned().collect();
            if others.len() < orders.len() {
                return Some(Entry::Step { step: *step, stands: stands.clone(), orders: others });
            }
        }
        let chance = Argument([u32::from_le_bytes(crate::chance()), 0, 0, 0]);
        let chance = Message { kind: enums::GameMessage_Type(orders::NEW_CHANCE), player: 0, arguments: vec![chance] };
        let step = last.saturating_sub(SECONDS[self.tries.min(SECONDS.len() - 1)] * steps);
        (self.tries > 0).then(|| Entry::Step { step, stands: Vec::new(), orders: vec![chance] })
    }

    /// Plays along until the match is over or this machine's turn.
    /// `early`: what those guests have said who are here when it is.
    fn follow(&self, net: &Net, ours: &mut Ours, mut line: Option<Line>, found: Option<(Log, Vec<Entry>)>, early: &mut Vec<Event>) -> Result<Followed, String> {
        let mut beside: Option<Beside> = None;
        // What this machine has had when it came out otherwise than the first one
        let mut parted: Option<Follower> = None;
        if let Some((log, entries)) = found {
            let Some(Entry::Begin(setup)) = entries.first().cloned() else { return Err("a match without a beginning".into()) };
            let mut own = Beside::begin(self, &setup, log)?;
            let other = self.otherwise(&entries, setup.steps);
            let end = other.as_ref().and_then(Entry::step).unwrap_or(u32::MAX);
            if let Some(state) = own.log.lastState(end) {
                own.follower.take(state)?
            }
            for entry in entries {
                own.seat(net, &entry);
                match entry {
                    Entry::Step { step, stands, .. } if step >= end => own.follower.standLater(stands),
                    entry if !entry.isBefore(end) => {}
                    entry => own.follower.take(entry)?,
                }
            }
            if let Some(other) = other {
                own.follower.runTo(end);
                own.log.forget(end).map_err(|error| error.to_string())?;
                own.take(&other.write(), other)?
            }
            println!("a match lies here as far as step {}", own.follower.step);
            own.savedAt = own.follower.step;
            beside = Some(own)
        }
        let (mut heardAt, mut triedAt, mut knockedAt, mut earlyAt) = (Instant::now(), Instant::now(), Instant::now(), Instant::now());
        let mut clock = Clock { step: 0, at: Instant::now() };
        let mut comes: Option<Receiver<Line>> = None;
        loop {
            let (mut isSilent, began) = (true, Instant::now());
            while let Some(from) = &mut line {
                if began.elapsed() > BUSY {
                    isSilent = false;
                    break;
                }
                let (bytes, at) = match from.next() {
                    Ok(it) => it,
                    Err(TryRecvError::Empty) => {
                        #[cfg(target_family = "wasm")]
                        crate::net::hasCaughtUp();
                        isSilent = heardAt.elapsed() > SILENT;
                        break;
                    }
                    Err(TryRecvError::Disconnected) => {
                        println!("the first machine is gone");
                        line = None;
                        break;
                    }
                };
                heardAt = at;
                let entry = Entry::read(&bytes).map_err(|_| "the first machine says what nobody understands")?;
                clock.hears(&entry, at);
                match (entry, &mut beside) {
                    (Entry::End, _) => {
                        println!("the match is over");
                        Log::shelve(&self.save).map_err(|error| error.to_string())?;
                        return Ok(Followed::Over(None));
                    }
                    (Entry::Begin(setup), _) => {
                        println!("follows match {}", setup.number);
                        let log = Log::begin(&self.save, &setup).map_err(|error| error.to_string())?;
                        parted = beside.take().map(|own| own.follower).filter(|old| old.hasParted);
                        beside = Some(Beside::begin(self, &setup, log)?)
                    }
                    (Entry::Reading(reading), Some(own)) => {
                        own.readings.push(reading);
                        let Setup { watchDelay, steps, .. } = own.follower.setup;
                        own.readings.forget(own.follower.step.saturating_sub(watchDelay * steps))
                    }
                    (entry, Some(own)) => {
                        // With a state it is there at once, however far it was from it, as when it has only just come.
                        let step = if let Entry::State { step, .. } = entry { step } else { own.follower.step };
                        let steps = own.follower.setup.steps;
                        let passed = from.jump(step, LATE * steps, Instant::now());
                        if !passed.is_empty() {
                            println!("{} s behind the first machine, and goes on from the state that it has now", (from.newest - step) / steps);
                            for bytes in std::iter::once(bytes).chain(passed) {
                                own.pass(net, &bytes)?
                            }
                            continue;
                        }
                        if let (Entry::State { step, bytes, .. }, Some(old)) = (&entry, parted.take()) {
                            sayWhatDiffers(old, *step, bytes)
                        }
                        own.seat(net, &entry);
                        if let Entry::Wants(step) = entry {
                            let folder = self.save.clone();
                            from.say(move || Log::state(&folder, step));
                            continue;
                        }
                        let savedAt = own.savedAt;
                        let worksOut = !matches!(entry, Entry::State { .. });
                        own.take(&bytes, entry)?;
                        if worksOut {
                            std::thread::sleep(self.slow * own.follower.step.saturating_sub(step))
                        }
                        if own.savedAt != savedAt {
                            let step = own.savedAt;
                            from.say(move || Some(Entry::Kept(step)))
                        }
                        if own.follower.hasParted {
                            // One of the two has a fault, and nobody knows which. The one that plays is right.
                            println!("the sums differ before step {}: takes the whole match anew", own.follower.step);
                            if cfg!(target_family = "wasm") {
                                return Err("this page has come to another state than the one that leads".into());
                            }
                            line = self.connect();
                            break;
                        }
                    }
                    (_, None) => {}
                }
            }
            let Some(own) = &mut beside else {
                if line.is_none() {
                    return Ok(Followed::Over(None));
                }
                std::thread::sleep(Duration::from_millis(2));
                continue;
            };
            ours.tell(net, Stands::default());
            while let Ok(event) = net.events.try_recv() {
                match ours.hear(net, event) {
                    Heard::Other(event) if early.len() < MOST_EARLY => {
                        if early.is_empty() {
                            earlyAt = Instant::now()
                        }
                        early.push(event.clone());
                        own.people.hear(net, event, false);
                    }
                    Heard::Other(_) => {}
                    // Both of them follow, and nobody leads: each of the two has to hear it.
                    Heard::Friend(_) => ours.sendAway(net),
                    Heard::Wish(wish) => match ofFollower(wish, &own.follower.setup, line.is_none()) {
                        Answer::Ends => {
                            Log::remove(&self.save).map_err(|error| error.to_string())?;
                            return Ok(Followed::Over(None));
                        }
                        Answer::Next(next) => {
                            println!("the room of the match that lies here wants its next one");
                            Log::shelve(&self.save).map_err(|error| error.to_string())?;
                            return Ok(Followed::Over(Some(next)));
                        }
                        Answer::Busy(name) => ours.busy(net, &name),
                        Answer::Nothing => {}
                    },
                    Heard::Nothing | Heard::OfFriend(_) => {}
                }
            }
            std::thread::sleep(Duration::from_millis(2));
            let (knocks, here, isAny) = own.knocks(Instant::now());
            if !isSilent && !clock.isForsaken(knocks, here, Instant::now()) {
                if heardAt > earlyAt && earlyAt.elapsed() > WAITS {
                    turnAway(net, early)
                }
                continue;
            }
            if line.is_none() {
                if comes.is_none() && triedAt.elapsed() > Duration::from_millis(500) {
                    triedAt = Instant::now();
                    comes = Some(self.connects())
                }
                match comes.as_ref().map(Receiver::try_recv) {
                    Some(Ok(it)) => {
                        (line, comes, heardAt) = (Some(it), None, Instant::now());
                        continue;
                    }
                    Some(Err(TryRecvError::Disconnected)) => comes = None,
                    _ => {}
                }
            }
            // As of a match that is played and where nobody is. Else this machine would stand by for it for ever, and play no other one.
            if isAny {
                knockedAt = Instant::now()
            }
            if !cfg!(target_family = "wasm") && line.is_none() && knockedAt.max(heardAt).elapsed() > ALONE {
                println!("nobody has come to the match that lies here");
                Log::shelve(&self.save).map_err(|error| error.to_string())?;
                return Ok(Followed::Over(None));
            }
            if self.isSure() || knocks * 2 > here || isAny && (here == 0 || heardAt.elapsed() > LONG) {
                println!("goes on with the match at step {}: {knocks} of {here} have come here", own.follower.step);
                let Some(Beside { follower, log, readings, .. }) = beside.take() else { continue };
                let before = Before { readings: readings.from(follower.step), ..follower.before() };
                return Ok(Followed::Leads(Box::new(Leads { setup: follower.setup, game: follower.game, before, log: Some(log) })));
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A machine whose other one was given by its name died at once on Debian 12 and Ubuntu 22.04.
    #[test]
    fn a_machine_finds_the_other_one_by_its_name_or_by_its_address() {
        assert!(addressOf("localhost:8100").is_ok_and(|it| it.ip().is_loopback() && it.port() == 8100));
        assert_eq!(addressOf("127.0.0.1:8101").ok(), "127.0.0.1:8101".parse().ok());
        assert_eq!(addressOf("[::1]:8101").ok(), "[::1]:8101".parse().ok());
        assert!(addressOf("nobody.invalid:8100").is_err());
    }

    /// The first machine and the second one heard each other, and no guest came through to the first one any more: everybody stood as long as its way was gone.
    #[test]
    fn a_machine_that_nobody_can_reach_is_followed_by_the_other_one() {
        let now = Instant::now();
        let later = |milliseconds| now + Duration::from_millis(milliseconds);
        let mut clock = Clock { step: 0, at: now };
        clock.hears(&Entry::Ran(600), later(100));
        assert!(!clock.isForsaken(4, 4, later(900)), "it goes on yet");
        // It says each second that it is there, and is no farther.
        clock.hears(&Entry::Ran(600), later(1000));
        assert_eq!([0, 2, 3].map(|knocks| clock.isForsaken(knocks, 4, later(1200))), [false, false, true]);
        clock.hears(&Entry::Ran(602), later(1200));
        assert!(!clock.isForsaken(4, 4, later(1300)), "they are back")
    }

    /// A second machine on a server whose processors others took was seven minutes behind at the 75th minute of a match of sixty-four, and nobody knew.
    #[test]
    fn a_second_machine_that_has_fallen_behind_goes_on_from_the_state_of_now() {
        let (sender, entries) = channel();
        let mut line = Line { entries, early: VecDeque::new(), isMixed: false, newest: 0, askedAt: None, socket: None };
        let (came, state) = (Instant::now(), |step| Entry::State { step, rate: 60, stands: Vec::new(), bytes: vec![1, 2] }.write());
        let say = |all: &[Vec<u8>]| all.iter().for_each(|it| sender.send((it.clone(), came)).expect("it listens"));
        let ran = |step| Entry::Ran(step).write();
        say(&[ran(2), ran(4), state(4), ran(6)]);
        assert_eq!(line.next().map(|(bytes, _)| bytes), Ok(ran(2)));
        assert!(line.jump(2, 600, came).is_empty() && line.askedAt.is_none(), "it is hardly behind");
        say(&[ran(700)]);
        assert!(line.jump(2, 600, came).is_empty() && line.askedAt.is_some(), "the state has not come yet");
        say(&[ran(702), state(702), ran(704)]);
        assert_eq!(line.jump(2, 600, came), [ran(4), state(4), ran(6), ran(700), ran(702)]);
        assert_eq!([line.next(), line.next()].map(|it| it.map(|(bytes, _)| bytes)), [Ok(state(702)), Ok(ran(704))]);
        // Nothing is left out of a match that ends, or the next one would begin without it.
        say(&[ran(2000), Entry::End.write(), state(2)]);
        line.jump(702, 600, came);
        say(&[state(2000)]);
        assert!(line.jump(702, 600, came).is_empty());
        assert_eq!(line.next().map(|(bytes, _)| bytes), Ok(ran(2000)));
    }
    /// It answered that it was busy with the match that lay there, and nobody comes to that one any more: its place was gone for half an hour.
    #[test]
    fn a_machine_with_a_match_that_nobody_leads_takes_the_next_one_of_its_room_and_no_other() {
        let of = |name: &str| Setup { name: name.into(), ..Default::default() };
        let begin = |name: &str| Wish::Begin(Next { setup: of(name), ..Default::default() });
        let answer = |wish, isAlone| ofFollower(wish, &of("abcd-3"), isAlone);
        let busy = |name: &str| Answer::Busy(name.into());
        assert_eq!(answer(begin("abcd-4"), true), Answer::Next(Next { setup: of("abcd-4"), ..Default::default() }));
        assert_eq!(answer(begin("abcd-4"), false), busy("abcd-4"), "the other machine leads the one that it has");
        assert_eq!([answer(begin("efgh-9"), true), answer(begin("abcd-2"), true)], [busy("efgh-9"), busy("abcd-2")]);
        assert_eq!(answer(begin("abcd-3"), true), Answer::Nothing, "it is said again");
        assert_eq!([answer(Wish::End { of: "abcd-3".into() }, true), answer(Wish::End { of: "abcd-2".into() }, true)], [Answer::Ends, Answer::Nothing])
    }
}
