//! Guests that a program makes: each has three lines like a page, confirms his letters, looks somewhere and gives orders. They say how long everything takes, and whether anything has stood still.

use crate::bytes::*;
use crate::form::*;
use crate::websocket::{self, Came, Incoming};
use crate::{GUESTS, Words, chance, hex};
use enums::GameMessage_Type;
use seen::{F, M};
use std::io::{ErrorKind, Read, Write};
use std::net::TcpStream;
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

/// Without a word for so long another way is tried.
const SILENT: Duration = Duration::from_millis(2500);

/// One of the three lines of a guest
pub struct Single {
    socket: TcpStream,
    incoming: Incoming,
    hasHead: bool,
    out: Vec<u8>,
}
/// `address` may have the name of a match behind it, as the relay wants it: 127.0.0.1:8000/abcd-1
pub fn open(address: &str, name: &str, number: usize) -> std::io::Result<Single> {
    let (address, of) = address.split_once('/').unwrap_or((address, ""));
    let of = if of.is_empty() { String::new() } else { format!("{of}/") };
    let to = std::net::ToSocketAddrs::to_socket_addrs(address)?.next().ok_or(ErrorKind::NotFound)?;
    let mut socket = TcpStream::connect_timeout(&to, Duration::from_secs(2))?;
    socket.set_nodelay(true)?;
    write!(
        socket,
        "GET {GUESTS}{of}{name}{number} HTTP/1.1\r\nHost: {address}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n"
    )?;
    socket.set_nonblocking(true)?;
    Ok(Single { socket, incoming: Incoming::default(), hasHead: false, out: Vec::new() })
}
impl Single {
    pub fn send(&mut self, bytes: &[u8]) {
        self.out.extend(websocket::masked(bytes, [7, 1, 9, 4]));
        self.flush()
    }
    fn flush(&mut self) {
        while !self.out.is_empty()
            && let Ok(count) = self.socket.write(&self.out)
        {
            self.out.drain(..count);
        }
    }
    /// The messages that have come, and whether the line is still open
    pub fn take(&mut self) -> (Vec<Vec<u8>>, bool) {
        self.flush();
        let (mut all, mut piece) = (Vec::new(), [0; 0x4000]);
        loop {
            let count = match self.socket.read(&mut piece) {
                Ok(0) => return (all, false),
                Ok(count) => count,
                Err(error) if error.kind() == ErrorKind::WouldBlock => return (all, true),
                Err(_) => return (all, false),
            };
            let mut bytes = &piece[..count];
            if !self.hasHead {
                // The answer comes in one piece, and a message behind it at the most.
                let end = bytes.windows(4).position(|four| four == b"\r\n\r\n").filter(|_| bytes.starts_with(b"HTTP/1.1 101"));
                let Some(end) = end else { return (all, false) };
                self.hasHead = true;
                bytes = &bytes[end + 4..]
            }
            for came in self.incoming.take(bytes, 0x20000, true) {
                match came {
                    Came::Message(bytes) => all.push(bytes),
                    Came::Answer(_) | Came::Life => {}
                    Came::End => return (all, false),
                }
            }
        }
    }
}

/// What one guest has to say at the end
#[derive(Default, Clone, Debug)]
pub struct Told {
    pub letters: u32,
    pub bytes: u64,
    /// The latest time of the match in one of them, in milliseconds, and that of the last one
    pub at: u32,
    pub now: u32,
    /// Milliseconds from an order to the letter that says it has counted
    pub orders: Vec<f64>,
    /// Orders that nobody has confirmed in the end
    pub waiting: usize,
    /// Milliseconds between two letters, the longest of them, and how often more than 250
    pub longest: f64,
    pub stood: u32,
    /// How often his lines broke off, and the milliseconds until letters came again
    pub back: Vec<f64>,
    pub closed: Option<u8>,
    pub isOver: bool,
    /// What he has heard of who sits where: the slot, and what has become of him
    pub seats: Vec<(u8, u8)>,
    /// What else he has been told: for whom the clock waits, who has paused it, and who is called otherwise. And the second from which the match has gone on when it went back
    pub news: Vec<String>,
    /// Letters that could not be read, rows and things that he sees at the end, and milliseconds that reading has taken
    pub spoilt: u32,
    pub rows: u64,
    pub things: usize,
    pub own: usize,
    pub reading: f64,
}
/// A piece of news in a few words, if it is one of those of which somebody wants to know that they have come
fn shortly(mut block: &[u8]) -> Option<String> {
    let from = &mut block;
    let word = |from: &mut &[u8]| crate::bytes::text(from, 60).ok();
    let number = |from: &mut &[u8]| crate::bytes::uint(from).ok();
    Some(match crate::bytes::byte(from).ok()? {
        3 if crate::bytes::flag(from).ok()? => format!("paused by '{}' for {}", word(from)?, number(from)?),
        3 => "goes on".into(),
        5 => match crate::bytes::byte(from).ok()? {
            0 => "waits for nobody".into(),
            1 => format!("waits for {} and {} more, {} s", word(from)?, number(from)?, number(from)?),
            _ => "waits for most".into(),
        },
        6 => format!("{} is {}", number(from)?, word(from)?),
        _ => return None,
    })
}
/// What he knows of the match from its setup
#[derive(Clone, Copy, Default)]
struct Match {
    /// His number in the engine
    player: u8,
    ground: Ground,
}
impl Match {
    fn read(mut block: &[u8]) -> crate::bytes::Read<Match> {
        let from = &mut block;
        byte(from)?;
        let (_, me, _, _) = (uint(from)?, uint(from)?, uint(from)?, uint(from)?);
        text(from, crate::setup::MOST_TEXT)?;
        let mut player = 127;
        for _ in 0..upTo(from, 64)? {
            let (slot, index) = (uint(from)?, uint(from)?);
            text(from, 60)?;
            flag(from)?;
            for _ in 0..4 {
                uint(from)?;
            }
            if slot == me {
                player = index as u8
            }
        }
        Ok(Match { player, ground: Ground { across: uint(from)?, wide: uint(from)?, high: uint(from)? } })
    }
}
/// An order in the bytes of src/engine/networkorders.ts
struct Order(Vec<u8>, i32);
impl Order {
    fn new(kind: GameMessage_Type) -> Order {
        let mut order = Order(Vec::new(), 0);
        order.int(kind.0);
        order
    }
    fn int(&mut self, value: i32) {
        let mut n = (value << 1 ^ value >> 31) as u32;
        while n > 127 {
            self.0.push(n as u8 | 128);
            n >>= 7
        }
        self.0.push(n as u8)
    }
    fn arguments(&mut self, letter: u8, count: usize) -> &mut Order {
        self.0.push(letter);
        self.int(count as i32);
        self
    }
    fn thing(&mut self, name: u16) {
        let number = i32::from(name) + 1;
        self.int(number - self.1);
        self.1 = number
    }
}
struct Guest {
    addresses: Vec<String>,
    turn: usize,
    ticket: Ticket,
    life: u32,
    lines: Vec<Option<Single>>,
    lineTurn: usize,
    isAnswered: bool,
    heardAt: Instant,
    /// One more than that of the last letter
    series: u32,
    newest: Option<u32>,
    before: u64,
    newsHere: u32,
    blocks: Vec<(UpBlock, Instant, Option<Instant>)>,
    first: u32,
    again: u32,
    letterAt: Option<Instant>,
    gaps: bool,
    of: Match,
    /// What he makes of the letters. None: he only counts them.
    eyes: Option<seen::Guest>,
    isBlind: bool,
    /// So many of his go with one order.
    many: usize,
    dice: u32,
    lostAt: Option<Instant>,
    told: Told,
}
impl Guest {
    fn connect(&mut self) {
        let address = self.addresses[self.turn % self.addresses.len()].clone();
        self.turn += 1;
        let name = hex(&chance::<16>());
        self.lines = (0..3).map(|number| open(&address, &name, number).ok()).collect();
        self.isAnswered = false;
        self.heardAt = Instant::now();
        self.blocks.iter_mut().for_each(|(.., sent)| *sent = None);
        if self.lines.iter().any(Option::is_some) {
            self.send(true)
        }
    }
    fn send(&mut self, hasConfirm: bool) {
        let now = Instant::now();
        let due = |sent: &Option<Instant>| sent.is_none_or(|at| now.duration_since(at) > Duration::from_millis(400));
        let from = self.blocks.iter().position(|(.., sent)| due(sent));
        let blocks = from.map(|from| {
            let list = self.blocks[from..].iter_mut().take(20).map(|(block, _, sent)| {
                *sent = Some(now);
                block.clone()
            });
            (self.first + from as u32, list.collect())
        });
        let up = Up {
            hello: (!self.isAnswered).then_some(Hello { ticket: self.ticket, life: self.life, series: self.series, news: self.newsHere }),
            letters: self.newest.filter(|_| hasConfirm).map(|newest| Confirmed { series: self.series - 1, newest, before: self.before, held: 0 }),
            news: Some(self.newsHere),
            view: Some(self.view()),
            blocks,
            again: (self.again > 0).then_some(self.again),
            ..Default::default()
        };
        let bytes = up.write();
        for _ in 0..3 {
            self.lineTurn = (self.lineTurn + 1) % 3;
            // He may just have heard that he shall come again, and then he has none.
            if let Some(line) = self.lines.get_mut(self.lineTurn).and_then(Option::as_mut) {
                return line.send(&bytes);
            }
        }
    }
    /// His own things that are no buildings, by their names
    fn army(&self) -> Vec<(u16, [i32; 2])> {
        let Some(eyes) = &self.eyes else { return Vec::new() };
        let isOwn = |row: &seen::Row| row[F::OWNER] == i32::from(self.of.player) && row[F::MARKS] & i32::from(M::BUILDING | M::DEAD | M::SHOT) == 0;
        eyes.shown.iter().filter(|(_, it)| isOwn(&it.row)).map(|(name, it)| (*name, [it.row[F::X], it.row[F::Y]])).collect()
    }
    fn view(&self) -> View {
        let army = self.army();
        let [x, y] = army.get(army.len() / 2).map_or([1000; 2], |(_, at)| at.map(|it| (it / seen::PLACE).max(0) as u32));
        View { x, y, across: 300, up: 200 }
    }
    fn chance(&mut self, of: u32) -> u32 {
        self.dice = self.dice.wrapping_mul(1664525).wrapping_add(1013904223);
        (self.dice >> 8) % of
    }
    /// Some of his go somewhere near.
    fn order(&mut self) {
        let army = self.army();
        if army.is_empty() {
            return self.give(Order::new(GameMessage_Type::MSG_DO_STOP));
        }
        let first = self.chance(army.len() as u32) as usize;
        let chosen = &army[first..army.len().min(first + self.many)];
        let mut choose = Order::new(GameMessage_Type::MSG_CREATE_SELECTED_GROUP);
        choose.arguments(b'b', 1).int(1);
        choose.arguments(b'o', chosen.len());
        chosen.iter().for_each(|(name, _)| choose.thing(*name));
        let at = chosen[0].1.map(|it| it as f32 / seen::PLACE as f32);
        let mut go = Order::new(GameMessage_Type::MSG_DO_ATTACKMOVETO);
        go.arguments(b'l', 1);
        for middle in at {
            let to = middle + self.chance(600) as f32 - 300.0;
            go.0.extend(if to < 20.0 { 20.0f32 } else { to }.to_le_bytes())
        }
        go.0.extend(0f32.to_le_bytes());
        self.give(choose);
        self.give(go)
    }
    fn give(&mut self, order: Order) {
        let order = UpBlock::Order { series: self.series.saturating_sub(1), letter: self.newest.unwrap_or(0), bytes: order.0 };
        self.blocks.push((order, Instant::now(), None))
    }
    fn heard(&mut self, bytes: &[u8]) {
        let Ok(heard) = Down::read(bytes) else { return };
        let now = Instant::now();
        self.heardAt = now;
        if let Some(why) = heard.closed {
            self.lines.clear();
            if why != Closed::Later as u8 {
                self.told.closed = Some(why)
            }
            return;
        }
        if heard.anew {
            self.isAnswered = false;
            self.blocks.iter_mut().for_each(|(.., sent)| *sent = None);
            return self.send(true);
        }
        self.isAnswered = true;
        while heard.heard.is_some_and(|heard| heard > self.first) && !self.blocks.is_empty() {
            let (_, given, _) = self.blocks.remove(0);
            self.first += 1;
            self.told.orders.push(now.duration_since(given).as_secs_f64() * 1000.0)
        }
        let hasNews = heard.news.is_some();
        if let Some((first, blocks)) = heard.news {
            for (number, block) in (first..).zip(blocks) {
                if number == self.newsHere {
                    self.newsHere += 1;
                    self.told.isOver |= block.first() == Some(&4);
                    if let [1, slot, is] = block {
                        self.told.seats.push((*slot, *is))
                    }
                    self.told.news.extend(shortly(block));
                    if block.first() == Some(&0) {
                        self.of = Match::read(block).unwrap_or_default()
                    }
                }
            }
        }
        let Some(letter) = heard.letter.filter(|it| it.series + 1 >= self.series) else {
            // As a page does: nobody gets a letter before he has said that he knows for whom it is.
            if hasNews {
                self.send(true)
            }
            return;
        };
        if letter.series + 1 > self.series {
            (self.series, self.newest, self.before) = (letter.series + 1, None, 0);
            let Ground { across, wide, high } = self.of.ground;
            self.eyes = (!self.isBlind && wide > 0).then(|| seen::Guest::new(across as f32, (wide * high) as usize, self.of.player))
        }
        if let Some(eyes) = &mut self.eyes {
            match eyes.read(letter.bytes) {
                Ok(Some(letter)) => self.told.rows += letter.listed.len() as u64,
                Ok(None) => {}
                Err(_) => {
                    self.told.spoilt += 1;
                    self.again += 1;
                    self.eyes = None
                }
            }
            self.told.reading += now.elapsed().as_secs_f64() * 1000.0
        }
        if letter.at + 5000 < self.told.now {
            self.told.news.push(format!("back to {}", letter.at / 1000))
        }
        self.told.now = letter.at;
        let low = u32::from(letter.bytes[0]) | u32::from(letter.bytes[1]) << 8;
        let newest = self.newest.unwrap_or(0);
        let number = newest.wrapping_add_signed(i32::from(low.wrapping_sub(newest) as i16));
        match self.newest {
            Some(newest) if number <= newest => {
                let back = newest - number;
                if (1..=64).contains(&back) {
                    self.before |= 1 << (back - 1)
                }
            }
            Some(newest) => {
                let more = number - newest;
                self.before = if more > 64 { 0 } else { self.before.checked_shl(more).unwrap_or(0) | 1 << (more - 1) };
                self.newest = Some(number)
            }
            None => self.newest = Some(number),
        }
        self.told.letters += 1;
        self.told.at = self.told.at.max(letter.at);
        self.told.bytes += letter.bytes.len() as u64;
        if let Some(at) = self.lostAt.take() {
            self.told.back.push(now.duration_since(at).as_secs_f64() * 1000.0)
        } else if let Some(at) = self.letterAt.filter(|_| self.gaps) {
            let gap = now.duration_since(at).as_secs_f64() * 1000.0;
            self.told.stood += u32::from(gap > 250.0);
            if gap > self.told.longest {
                self.told.longest = gap
            }
        }
        self.letterAt = Some(now);
        self.gaps = letter.speed > 0;
        self.send(true)
    }
    /// `away`: for so long he has no line, after his first quarter of a minute.
    /// `comes`: so late he comes. `pauses`: after so long he asks for a pause, and after seven seconds more takes it back.
    fn run(mut self, until: &AtomicBool, rests: Duration, orders: Duration, away: Duration, comes: Duration, pauses: Duration) -> Told {
        std::thread::sleep(comes);
        let mut pauses = (!pauses.is_zero())
            .then(|| Instant::now() + pauses)
            .into_iter()
            .flat_map(|at| [(at + Duration::from_secs(7), false), (at, true)])
            .collect::<Vec<_>>();
        let leaves = Instant::now() + Duration::from_secs(15);
        let mut next = Instant::now() + orders;
        while !until.load(Relaxed) && self.told.closed.is_none() {
            if !away.is_zero() && Instant::now() > leaves && Instant::now() < leaves + away {
                self.lines.clear();
                std::thread::sleep(Duration::from_millis(50));
                continue;
            }
            if self.lines.iter().all(Option::is_none) || self.heardAt.elapsed() > SILENT {
                if self.letterAt.is_some() {
                    self.lostAt.get_or_insert(self.heardAt);
                }
                std::thread::sleep(Duration::from_millis(200));
                self.connect();
                continue;
            }
            for number in 0..3 {
                let Some(line) = self.lines.get_mut(number).and_then(Option::as_mut) else { continue };
                let (all, isOpen) = line.take();
                if !isOpen {
                    self.lines[number] = None
                }
                all.iter().for_each(|bytes| self.heard(bytes))
            }
            if self.letterAt.is_some()
                && let Some((_, is)) = pauses.pop_if(|(at, _)| Instant::now() > *at)
            {
                self.blocks.push((UpBlock::Pause(is), Instant::now(), None));
                self.send(true)
            }
            if !orders.is_zero() && self.letterAt.is_some() && Instant::now() > next {
                next += orders;
                self.order();
                self.send(true)
            }
            std::thread::sleep(rests)
        }
        self.told.things = self.eyes.as_ref().map_or(0, |eyes| eyes.shown.len());
        self.told.own = self.army().len();
        self.told.waiting = self.blocks.len();
        self.told
    }
}

fn middle(all: &mut [f64], share: f64) -> f64 {
    all.sort_by(f64::total_cmp);
    all.get((all.len() as f64 * share) as usize).copied().unwrap_or(0.0)
}
/// `at=ADDRESS[,ADDRESS]` of the host and of the second machine, `tickets=FILE` with a ticket in each line behind its slot, as `host play` says them, and `seconds=60`. `last=8`: the last one comes so many seconds late; `pause=20`: the first one asks for a pause then. `orders=300 many=12`: each that often sends so many of his somewhere. `rests=10`: so many milliseconds each of them sleeps between two looks at his lines, for
/// many of them on the machine that is measured
pub fn guests(words: &Words) -> Result<(), String> {
    let addresses: Vec<String> = words.text("at").unwrap_or("127.0.0.1:8100").split(',').map(Into::into).collect();
    let file = words.text("tickets").ok_or("tickets=FILE")?;
    let text = std::fs::read_to_string(file).map_err(|error| format!("{file}: {error}"))?;
    let ticketOf = |line: &str| {
        let ticket = line.strip_prefix("ticket ")?.split(' ').nth(1)?.to_string();
        let bytes: Vec<u8> = (0..16).filter_map(|i| u8::from_str_radix(ticket.get(2 * i..2 * i + 2)?, 16).ok()).collect();
        Ticket::try_from(bytes).ok()
    };
    let tickets: Vec<Ticket> = text.lines().filter_map(ticketOf).take(words.number("count", 1000)? as usize).collect();
    let (isOver, all) = (Arc::new(AtomicBool::new(false)), Arc::new(Mutex::new(Vec::new())));
    let rests = Duration::from_millis(u64::from(words.number("rests", 2)?));
    let (isBlind, many) = (words.text("blind").is_some(), words.number("many", 12)? as usize);
    let away = Duration::from_secs(u64::from(words.number("away", 0)?));
    let orders = Duration::from_millis(u64::from(words.number("orders", 300)?));
    let (late, pauses) = (Duration::from_secs(u64::from(words.number("last", 0)?)), Duration::from_secs(u64::from(words.number("pause", 0)?)));
    let last = tickets.len().saturating_sub(1);
    let threads: Vec<_> = (tickets.into_iter().enumerate())
        .map(|(i, ticket)| {
            let (isOver, all, addresses) = (isOver.clone(), all.clone(), addresses.clone());
            std::thread::spawn(move || {
                let now = Instant::now();
                let life = u32::from_le_bytes(chance());
                let guest = Guest {
                    addresses,
                    turn: 0,
                    ticket,
                    life,
                    lines: Vec::new(),
                    lineTurn: 0,
                    isAnswered: false,
                    heardAt: now,
                    series: 0,
                    newest: None,
                    before: 0,
                    newsHere: 0,
                    blocks: Vec::new(),
                    first: 0,
                    letterAt: None,
                    gaps: false,
                    of: Match::default(),
                    eyes: None,
                    isBlind,
                    many,
                    dice: life,
                    again: 0,
                    lostAt: None,
                    told: Told::default(),
                };
                let only = |who: usize, long: Duration| if i == who { long } else { Duration::ZERO };
                let told = guest.run(&isOver, rests, orders, only(0, away), only(last, late), only(0, pauses));
                all.lock().expect("nobody panics with it").push((i, told))
            })
        })
        .collect();
    std::thread::sleep(Duration::from_secs(u64::from(words.number("seconds", 60)?)));
    isOver.store(true, Relaxed);
    for thread in threads {
        thread.join().map_err(|_| "a guest has broken off")?
    }
    let mut all = std::mem::take(&mut *all.lock().expect("they have ended"));
    all.sort_by_key(|(i, _)| *i);
    for (i, told) in &mut all {
        println!(
            "guest {i}: as far as {:.1} s; {} letters, {} bytes each, {} rows, {:.2} ms to read one, {} spoilt; {} things, {} units of his own; an order counts after {:.0} ms, {:.0} in 95 of 100, {} not yet; stood still {} times, {:.0} ms at most; came back {:?}; heard {:?}{}{}{}",
            f64::from(told.at) / 1000.0,
            told.letters,
            told.bytes / u64::from(told.letters.max(1)),
            told.rows / u64::from(told.letters.max(1)),
            told.reading / f64::from(told.letters.max(1)),
            told.spoilt,
            told.things,
            told.own,
            middle(&mut told.orders, 0.5),
            middle(&mut told.orders, 0.95),
            told.waiting,
            told.stood,
            told.longest,
            told.back.iter().map(|it| *it as u32).collect::<Vec<_>>(),
            told.seats,
            if told.news.is_empty() { String::new() } else { format!("; told: {}", told.news.join(", ")) },
            if told.isOver { "; saw the end" } else { "" },
            told.closed.map_or(String::new(), |why| format!("; closed: {why}"))
        )
    }
    Ok(())
}
