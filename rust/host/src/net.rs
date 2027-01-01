//! All connections on one thread. What comes goes to whoever plays the match as an Event; what he sends waits here for the line and never holds him up.
//!
//! It stands in the open net. A stranger gets a short answer or none, has five seconds to say who he is, and takes no more than his few connections. There are no files here, and nothing that could hand one out.

use crate::websocket::{self, Came, Incoming};
use std::collections::{BTreeMap, BTreeSet};
use std::io::{ErrorKind, Read, Write};
use std::net::{IpAddr, SocketAddr, TcpListener, TcpStream};
use std::os::fd::{AsRawFd, RawFd};
use std::os::unix::net::UnixStream;
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering::Relaxed};
use std::sync::mpsc::{Receiver, Sender, channel};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

/// So many connections there are at most, so many of them that have not said yet who they are, and so many of these from one address.
const ALL: usize = 2000;
const STRANGERS: usize = 400;
const STRANGERS_OF_ADDRESS: usize = 100;
/// So long may somebody take until he is known.
const UNKNOWN: Duration = Duration::from_secs(5);
/// A line that is silent is asked, and given up when nothing comes.
const ASKED: Duration = Duration::from_secs(6);
const GIVEN_UP: Duration = Duration::from_secs(20);
const HEAD: usize = 8192;
/// Bytes that may come: at once, and for a long time in a second. Each message costs something beside its bytes.
const BURST: f64 = 524288.0;
const RATE: f64 = 200_000.0;
const COST: f64 = 1000.0;
/// So long what was sent before the end of a line may take to go out. Whoever does not read it is not waited for.
const ENDS: Duration = Duration::from_secs(3);
/// To ask the system about all connections costs more than anything else here. Whoever plays the match looks at what has come once a step, so that is not asked more often than this.
const ROUND: Duration = Duration::from_millis(3);
/// So much may wait for a line of a guest, and for the second machine, which gets whole states.
const WAITING: usize = 1 << 20;
const WAITING_OF_OURS: usize = 1 << 30;

pub use crate::link::{Event, Link, Number};
enum Job {
    Send(Number, Vec<u8>),
    Close(Number),
    End,
}

#[derive(Clone, Default)]
pub struct Options {
    /// Whoever comes from these machines, from this one, or from one from which a relay with the key has come, says who has come to it.
    pub proxies: Vec<IpAddr>,
    /// The longest message of a guest, and of whoever comes at a path of ours
    pub most: usize,
    /// How the paths of guests begin, and those of ours
    pub guests: &'static str,
    pub ours: &'static [&'static str],
    /// The one of ours that only a machine that leads has an answer for
    pub ofLeader: &'static str,
}

pub struct Net {
    pub events: Receiver<Event>,
    sender: Sender<Event>,
    pub address: SocketAddr,
    /// Bytes that have come and gone since the beginning
    pub up: Arc<AtomicUsize>,
    pub down: Arc<AtomicUsize>,
    jobs: Arc<Mutex<Vec<Job>>>,
    wake: UnixStream,
    isOpen: Arc<AtomicBool>,
    thread: Option<std::thread::JoinHandle<()>>,
}
impl Net {
    pub fn listen(address: &str, options: Options) -> std::io::Result<Net> {
        let listener = TcpListener::bind(address)?;
        listener.set_nonblocking(true)?;
        let (wake, woken) = UnixStream::pair()?;
        wake.set_nonblocking(true)?;
        woken.set_nonblocking(true)?;
        let (sender, events) = channel();
        let address = listener.local_addr()?;
        let (jobs, up, down, isOpen) = (Arc::default(), Arc::default(), Arc::default(), Arc::new(AtomicBool::new(true)));
        let mut all = All {
            listener,
            woken,
            sender: sender.clone(),
            options,
            jobs: Arc::clone(&jobs),
            up: Arc::clone(&up),
            down: Arc::clone(&down),
            isOpen: Arc::clone(&isOpen),
            links: BTreeMap::new(),
            next: 1,
        };
        // Without the lines the rest is of no use: then the program ends as a whole, and begins again.
        let run = move || catch_unwind(AssertUnwindSafe(|| all.run())).unwrap_or_else(|_| std::process::abort());
        let thread = std::thread::Builder::new().name("lines".into()).spawn(run)?;
        Ok(Net { events, sender, address, up, down, jobs, wake, isOpen, thread: Some(thread) })
    }
    /// Whoever waits for what comes wakes when this is called.
    pub fn waker(&self) -> impl Fn() + Send + 'static {
        let sender = self.sender.clone();
        move || drop(sender.send(Event::Woken))
    }
    /// While it is closed `/health` says so, and whoever comes as a guest hears that he shall come later: see `Event::Opened`.
    pub fn leads(&self, is: bool) {
        self.isOpen.store(is, Relaxed)
    }
    /// A message for each of these links, all at once
    pub fn send(&self, all: impl IntoIterator<Item = (Number, Vec<u8>)>) {
        let mut jobs = self.jobs.lock().expect("nobody panics with it");
        jobs.extend(all.into_iter().map(|(link, bytes)| Job::Send(link, websocket::message(&bytes))));
        drop(jobs);
        self.ring()
    }
    /// What has been sent before goes out first.
    pub fn close(&self, link: Number) {
        self.jobs.lock().expect("nobody panics with it").push(Job::Close(link));
        self.ring()
    }
    fn ring(&self) {
        let _ = (&self.wake).write(&[1]); // When it is full somebody has rung already.
    }
}
impl Drop for Net {
    fn drop(&mut self) {
        self.jobs.lock().expect("nobody panics with it").push(Job::End);
        self.ring();
        let _ = self.thread.take().map(|thread| thread.join());
    }
}

#[repr(C)]
struct PollFd {
    fd: i32,
    events: i16,
    revents: i16,
}
const IN: i16 = 1;
const OUT: i16 = 4;
unsafe extern "C" {
    fn poll(fds: *mut PollFd, count: std::ffi::c_ulong, timeout: i32) -> i32;
}
/// Waits until one of them has something, or for so many milliseconds. The standard library has no way to wait for many at once.
fn wait(fds: &mut [PollFd], timeout: i32) {
    // SAFETY: the system writes `revents` of so many rows and nothing else, and keeps no address.
    unsafe { poll(fds.as_mut_ptr(), fds.len() as std::ffi::c_ulong, timeout) };
}

struct Connection {
    socket: TcpStream,
    link: Link,
    address: String,
    openedAt: Instant,
    heardAt: Instant,
    isAsked: bool,
    isOurs: bool,
    /// The relay, if he knows the key
    isRelay: bool,
    /// The head of his request as far as it is here. None: he is a WebSocket.
    head: Option<Vec<u8>>,
    incoming: Incoming,
    out: std::collections::VecDeque<Vec<u8>>,
    /// Bytes of the first of them that are gone
    gone: usize,
    /// It is over, and then at the latest it is closed.
    ends: Option<Instant>,
    budget: f64,
    budgetAt: Instant,
}
impl Connection {
    /// Nothing more is read of him now. Whoever says that he is one of ours may send much, but not before he has said the key: until then it stays with him.
    fn waits(&self) -> bool {
        self.budget < 0.0 || self.isOurs && !self.link.isKnown.load(Relaxed) && self.incoming.len() > HEAD
    }
}
struct All {
    listener: TcpListener,
    woken: UnixStream,
    sender: Sender<Event>,
    options: Options,
    jobs: Arc<Mutex<Vec<Job>>>,
    up: Arc<AtomicUsize>,
    down: Arc<AtomicUsize>,
    isOpen: Arc<AtomicBool>,
    links: BTreeMap<Number, Connection>,
    next: Number,
}
impl All {
    fn run(&mut self) {
        let mut lookedAt = Instant::now();
        loop {
            let (mut fds, mut whose) = (vec![row(self.woken.as_raw_fd(), IN), row(self.listener.as_raw_fd(), IN)], Vec::with_capacity(self.links.len()));
            for (number, it) in &self.links {
                let reads = if it.waits() { 0 } else { IN };
                fds.push(row(it.socket.as_raw_fd(), reads | if it.out.is_empty() { 0 } else { OUT }));
                whose.push(*number)
            }
            wait(&mut fds, 100);
            std::thread::sleep(ROUND);
            let now = Instant::now();
            if fds[0].revents != 0 {
                while (&self.woken).read(&mut [0; 256]).is_ok_and(|count| count == 256) {}
            }
            let jobs = std::mem::take(&mut *self.jobs.lock().expect("nobody panics with it"));
            for job in jobs {
                match job {
                    Job::Send(link, bytes) => self.put(link, bytes),
                    Job::Close(link) => {
                        self.put(link, websocket::close());
                        if let Some(it) = self.links.get_mut(&link) {
                            it.ends = Some(now + ENDS)
                        }
                    }
                    Job::End => return,
                }
            }
            if fds[1].revents != 0 {
                self.accept(now)
            }
            for (fd, number) in fds[2..].iter().zip(&whose) {
                if fd.revents & !OUT != 0 && fd.events & IN != 0 {
                    self.read(*number, now)
                }
            }
            // Also those for whom something has come just now: most lines take it at once.
            for number in whose {
                self.write(number)
            }
            if now.duration_since(lookedAt) > Duration::from_millis(100) {
                lookedAt = now;
                self.look(now)
            }
        }
    }
    fn strangers(&self) -> impl Iterator<Item = &Connection> {
        self.links.values().filter(|it| !it.link.isKnown.load(Relaxed))
    }
    /// Whoever has a ticket says so at once. So when there are too many strangers the one goes who has been here the longest, of those from where the most are.
    fn sendOneAway(&mut self) {
        let mut all: BTreeMap<&str, (usize, Number)> = BTreeMap::new();
        for it in self.strangers() {
            all.entry(&it.address).or_insert((0, it.link.number)).0 += 1
        }
        if let Some((_, oldest)) = all.into_values().max_by_key(|(count, _)| *count) {
            self.end(oldest)
        }
    }
    fn accept(&mut self, now: Instant) {
        while let Ok((socket, address)) = self.listener.accept() {
            if self.links.len() >= ALL || socket.set_nonblocking(true).is_err() {
                continue;
            }
            if self.strangers().count() >= STRANGERS {
                self.sendOneAway()
            }
            let _ = socket.set_nodelay(true);
            let link = Link { number: self.next, waiting: Arc::default(), isKnown: Arc::default() };
            self.next += 1;
            let it = Connection {
                socket,
                address: address.ip().to_canonical().to_string(),
                openedAt: now,
                heardAt: now,
                isAsked: false,
                isOurs: false,
                isRelay: false,
                head: Some(Vec::new()),
                incoming: Incoming::default(),
                out: Default::default(),
                gone: 0,
                ends: None,
                budget: BURST,
                budgetAt: now,
                link,
            };
            self.links.insert(it.link.number, it);
        }
    }
    fn put(&mut self, number: Number, bytes: Vec<u8>) {
        let Some(it) = self.links.get_mut(&number).filter(|it| it.ends.is_none()) else { return };
        let waiting = it.link.waiting.fetch_add(bytes.len(), Relaxed) + bytes.len();
        it.out.push_back(bytes);
        if waiting > if it.isOurs { WAITING_OF_OURS } else { WAITING } { self.end(number) } else { self.write(number) }
    }
    fn write(&mut self, number: Number) {
        let Some(it) = self.links.get_mut(&number) else { return };
        while let Some(first) = it.out.front() {
            match it.socket.write(&first[it.gone..]) {
                Ok(0) => return self.end(number),
                Ok(count) => {
                    it.gone += count;
                    it.link.waiting.fetch_sub(count, Relaxed);
                    self.down.fetch_add(count, Relaxed);
                    if it.gone == first.len() {
                        it.out.pop_front();
                        it.gone = 0
                    }
                }
                Err(error) if error.kind() == ErrorKind::WouldBlock => return,
                Err(error) if error.kind() == ErrorKind::Interrupted => {}
                Err(_) => return self.end(number),
            }
        }
        if it.ends.is_some() {
            self.end(number)
        }
    }
    fn read(&mut self, number: Number, now: Instant) {
        let mut piece = [0; 0x4000];
        loop {
            let Some(it) = self.links.get_mut(&number).filter(|it| !it.waits()) else { return };
            match it.socket.read(&mut piece) {
                Ok(0) => return self.end(number),
                Ok(count) => {
                    self.up.fetch_add(count, Relaxed);
                    it.heardAt = now;
                    it.isAsked = false;
                    it.budget -= count as f64;
                    match &mut it.head {
                        Some(head) => {
                            head.extend_from_slice(&piece[..count]);
                            self.greet(number, now)
                        }
                        None => self.take(number, &piece[..count], now),
                    }
                    if count < piece.len() {
                        return;
                    }
                }
                Err(error) if error.kind() == ErrorKind::WouldBlock => return,
                Err(error) if error.kind() == ErrorKind::Interrupted => {}
                Err(_) => return self.end(number),
            }
        }
    }
    fn take(&mut self, number: Number, piece: &[u8], now: Instant) {
        let Some(it) = self.links.get_mut(&number) else { return };
        let most = if it.isOurs { WAITING_OF_OURS } else { self.options.most };
        let all = it.incoming.take(piece, most, false);
        it.budget = if it.isOurs && it.link.isKnown.load(Relaxed) { BURST } else { it.budget - COST * all.len() as f64 };
        let isOver = it.ends.is_some();
        for came in all {
            match came {
                Came::Message(_) if isOver => {}
                Came::Message(bytes) => {
                    let _ = self.sender.send(Event::Message { link: number, bytes, at: now });
                }
                Came::Answer(bytes) => self.put(number, bytes),
                Came::Life => {}
                Came::End => return self.end(number),
            }
        }
    }
    /// Reads the request with which he comes.
    fn greet(&mut self, number: Number, now: Instant) {
        let relays: BTreeSet<String> = self.links.values().filter(|it| it.isRelay && it.link.isKnown.load(Relaxed)).map(|it| it.address.clone()).collect();
        let Some(it) = self.links.get_mut(&number) else { return };
        let Some(head) = &it.head else { return };
        let Some(end) = head.windows(4).position(|four| four == b"\r\n\r\n") else {
            if head.len() > HEAD {
                self.end(number)
            }
            return;
        };
        let rest = head[end + 4..].to_vec();
        let request = String::from_utf8_lossy(&head[..end]).into_owned();
        let mut lines = request.split("\r\n");
        let mut first = lines.next().unwrap_or("").split(' ');
        let (method, path) = (first.next().unwrap_or(""), first.next().unwrap_or(""));
        let headers: Vec<(String, &str)> =
            lines.filter_map(|line| line.split_once(':')).map(|(name, value)| (name.to_ascii_lowercase(), value.trim())).collect();
        let header = |name: &str| headers.iter().find(|(it, _)| it == name).map_or("", |(_, value)| *value);
        // Whoever stands between says at the end of the line who has come to him. What stands in front of a stranger's address anybody can have written.
        let mut before = header("x-forwarded-for").split(',').map(str::trim).filter(|it| it.parse::<IpAddr>().is_ok()).rev();
        let mut address = it.address.as_str();
        while (self.options.proxies.iter().any(|proxy| proxy.to_string() == address) || relays.contains(address) || address == "127.0.0.1" || address == "::1")
            && let Some(other) = before.next()
        {
            address = other
        }
        it.address = address.into();
        let isOpen = self.isOpen.load(Relaxed);
        let isUpgrade = method == "GET" && header("upgrade").eq_ignore_ascii_case("websocket") && header("sec-websocket-version") == "13";
        let key = header("sec-websocket-key");
        let (isGuest, isOurs) = (path.strip_prefix(self.options.guests).is_some_and(isName), self.options.ours.contains(&path));
        let answer = |status: &str, body: &str| {
            format!(
                "HTTP/1.1 {status}\r\nconnection: close\r\ncache-control: no-store\r\ncontent-type: text/plain\r\ncontent-length: {}\r\n\r\n{body}",
                body.len()
            )
        };
        let refusal = if method == "GET" && path == "/health" {
            Some(answer(if isOpen { "200 OK" } else { "503 Service Unavailable" }, if isOpen { "leads" } else { "waits" }))
        } else if !isUpgrade || key.len() != 24 || !(isGuest || isOurs) {
            Some(answer("404 Not Found", ""))
        } else if !isOpen && path == self.options.ofLeader {
            // Two that lead nothing would else follow each other, and neither would hear what the relay wants of it.
            Some(answer("503 Service Unavailable", "waits"))
        } else {
            let address = it.address.clone();
            let isMany = self.strangers().filter(|it| it.address == address).count() > STRANGERS_OF_ADDRESS;
            isMany.then(|| answer("429 Too Many Requests", ""))
        };
        let Some(it) = self.links.get_mut(&number) else { return };
        it.head = None;
        if let Some(refusal) = refusal {
            it.out.push_back(refusal.into());
            it.ends = Some(now + ENDS);
            return self.write(number);
        }
        (it.isOurs, it.isRelay) = (isOurs, isOurs && path != self.options.ofLeader);
        let accepted = websocket::acceptance(key);
        let hello = format!("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {accepted}\r\n\r\n");
        it.link.waiting.fetch_add(hello.len(), Relaxed);
        it.out.push_back(hello.into());
        let _ = self.sender.send(Event::Opened { link: it.link.clone(), path: path.into() });
        self.write(number);
        if !rest.is_empty() {
            self.take(number, &rest, now)
        }
    }
    fn end(&mut self, number: Number) {
        if let Some(it) = self.links.remove(&number)
            && it.head.is_none()
        {
            let _ = self.sender.send(Event::Closed { link: number });
        }
    }
    /// Now and then: who is silent, who has never said who he is, and who may speak again
    fn look(&mut self, now: Instant) {
        let (mut over, mut asks) = (Vec::new(), Vec::new());
        for (number, it) in &mut self.links {
            it.budget = (it.budget + now.duration_since(it.budgetAt).as_secs_f64() * RATE).clamp(-BURST, BURST);
            it.budgetAt = now;
            let silence = now.duration_since(it.heardAt);
            if silence > GIVEN_UP || it.ends.is_some_and(|at| now > at) || (!it.link.isKnown.load(Relaxed) && now.duration_since(it.openedAt) > UNKNOWN) {
                over.push(*number)
            } else if silence > ASKED && !it.isAsked && it.head.is_none() {
                it.isAsked = true;
                asks.push(*number)
            }
        }
        over.into_iter().for_each(|number| self.end(number));
        asks.into_iter().for_each(|number| self.put(number, websocket::ping()))
    }
}
fn row(fd: RawFd, events: i16) -> PollFd {
    PollFd { fd, events, revents: 0 }
}
/// What stands behind the path of guests: the name that a page has made for its lines, 32 hexadecimal digits, and the number of the line
fn isName(text: &str) -> bool {
    text.len() == 33 && text.bytes().all(|it| it.is_ascii_hexdigit())
}
