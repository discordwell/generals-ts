//! The line with real connections on this machine, without a game: who is let in, what a stranger gets, and what counts once.

use crate::form::*;
use crate::log::Stand;
use crate::net::{Event, Net, Options};
use crate::ours::{Heard as Of, Ours, Wish};
use crate::people::{Due, People, Said};
use crate::robots::{Single, open};
use crate::setup::Seat;
use crate::{GUESTS, SPARE, STEER};
use std::io::{Read, Write};
use std::net::TcpStream;
use std::time::{Duration, Instant};

pub const KEY: &str = "0123456789abcdef0123456789abcdef";

pub struct Table {
    pub net: Net,
    ours: Ours,
    pub people: People,
    pub said: Vec<String>,
    wishes: Vec<Wish>,
}
pub fn ticket(slot: u8) -> Ticket {
    [slot + 1; 16]
}
impl Table {
    pub fn new() -> Table {
        let options = Options { proxies: Vec::new(), most: LARGEST_UP, guests: GUESTS, ours: &[SPARE, STEER], ofLeader: SPARE };
        let net = Net::listen("127.0.0.1:0", options).expect("a port is free");
        net.leads(true);
        let seats: Vec<Seat> = (0..3).map(|slot| Seat { ticket: ticket(slot), slot, name: String::new(), away: 0 }).collect();
        Table { net, ours: Ours::new(KEY), people: People::new(&seats, 40_000.0), said: Vec::new(), wishes: Vec::new() }
    }
    pub fn address(&self) -> String {
        self.net.address.to_string()
    }
    /// Plays host for so many milliseconds.
    pub fn run(&mut self, milliseconds: u64) {
        let until = Instant::now() + Duration::from_millis(milliseconds);
        while Instant::now() < until {
            while let Ok(event) = self.net.events.recv_timeout(Duration::from_millis(2)) {
                self.hear(event)
            }
            let now = Instant::now();
            let packets: Vec<_> = self.people.all.iter_mut().filter_map(|it| it.packet(None, now)).collect();
            self.net.send(packets)
        }
    }
    fn hear(&mut self, event: Event) {
        let event = match self.ours.hear(&self.net, event) {
            Of::Other(event) => event,
            Of::Wish(wish) => return self.wishes.push(wish),
            _ => return,
        };
        for said in self.people.hear(&self.net, event, true) {
            if let Said::Came { who, isNew: true } = said {
                self.people.all[who].tell(&News::Pause { is: false, name: "", seconds: 0 })
            }
            self.said.push(match said {
                Said::Came { who, isNew } => format!("{who} {}", if isNew { "comes" } else { "is back" }),
                Said::Block { who, block: UpBlock::Chat { text, .. } } => format!("{who}: {text}"),
                Said::Block { who, .. } => format!("{who} does something"),
            })
        }
    }
    pub fn page(&mut self, name: char, slot: u8, life: u32, blocks: (u32, Vec<UpBlock>)) -> Single {
        let mut line = open(&self.address(), &name.to_string().repeat(32), 0).expect("it listens");
        line.send(&hello(ticket(slot), life, blocks));
        self.run(60);
        line
    }
}
pub fn hello(ticket: Ticket, life: u32, blocks: (u32, Vec<UpBlock>)) -> Vec<u8> {
    Up { hello: Some(Hello { ticket, life, series: 0, news: 0 }), blocks: Some(blocks), ..Default::default() }.write()
}
fn chat(text: &str) -> UpBlock {
    UpBlock::Chat { isForAllies: false, text: text.into() }
}
/// Why the host has closed it. None: it has not, or without a word.
fn closed(line: &mut Single) -> Option<u8> {
    line.take().0.iter().filter_map(|bytes| Down::read(bytes).ok()?.closed).next_back()
}

/// Whoever comes to a machine that does not lead waits there, and is let in without another word when it does. One who does not say who he is is asked: the relay has led him here from another one.
#[test]
fn who_comes_too_early_waits_at_the_door() {
    let mut table = Table::new();
    let mut line = open(&table.address(), &"a".repeat(32), 0).expect("it listens");
    line.send(&Up { ping: Some(1), ..Default::default() }.write());
    table.run(60);
    assert!(line.take().0.iter().any(|it| Down::read(it).is_ok_and(|it| it.anew)), "he is not asked who he is");
    line.send(&hello(ticket(0), 1, (0, vec![chat("I am here")])));
    let mut early = Vec::new();
    let until = Instant::now() + Duration::from_millis(60);
    while Instant::now() < until {
        if let Ok(event) = table.net.events.recv_timeout(Duration::from_millis(5)) {
            early.push(event.clone());
            assert!(table.people.hear(&table.net, event, false).is_empty())
        }
    }
    assert!(table.people.all[0].knockedAt.is_some() && closed(&mut line).is_none() && table.said.is_empty());
    early.into_iter().for_each(|event| table.hear(event));
    assert_eq!(table.said, ["0 comes", "0: I am here"])
}

/// Whatever somebody sends over a line of his own, and what he gets
fn ask(table: &mut Table, text: &str) -> String {
    let mut socket = TcpStream::connect(table.net.address).expect("it listens");
    socket.set_read_timeout(Some(Duration::from_secs(1))).expect("a real socket");
    let _ = socket.write_all(text.as_bytes());
    table.run(30);
    let mut answer = Vec::new();
    let _ = socket.read_to_end(&mut answer);
    String::from_utf8_lossy(&answer).into_owned()
}

#[test]
fn a_stranger_gets_nothing() {
    let mut table = Table::new();
    let paths = [
        "/",
        "/index.html",
        "/../../etc/passwd",
        "/%2e%2e/etc/passwd",
        "/play/",
        "/play/x",
        "/spare",
        "/steer",
        "/Data/INI/Weapon.ini",
        "/match",
        "/build/host/match",
        "//",
        "*",
    ];
    for path in paths {
        for method in ["GET", "HEAD", "POST", "PUT", "OPTIONS"] {
            let answer = ask(&mut table, &format!("{method} {path} HTTP/1.1\r\nHost: x\r\n\r\n"));
            assert!(answer.starts_with("HTTP/1.1 404 Not Found\r\n") && answer.ends_with("\r\n\r\n"), "{method} {path}: {answer}")
        }
    }
    assert!(ask(&mut table, "GET /health HTTP/1.1\r\n\r\n").ends_with("\r\n\r\nleads"));
    // Too long for a head, and no words at all
    assert_eq!(ask(&mut table, &"x".repeat(20_000)), "");
    assert_eq!(ask(&mut table, "\0\0\0\0\r\n\r\n").lines().next(), Some("HTTP/1.1 404 Not Found"));

    // A line, but no ticket
    let mut line = open(&table.address(), &"a".repeat(32), 0).expect("it listens");
    line.send(&hello([9; 16], 1, (0, vec![chat("let me in")])));
    table.run(60);
    assert_eq!(closed(&mut line), Some(Closed::Ticket as u8));
    // And nonsense
    for bytes in [&b"nonsense"[..], &[], &[0xff; 3000]] {
        let mut line = open(&table.address(), &"b".repeat(32), 0).expect("it listens");
        line.send(bytes);
        table.run(60);
        assert!(line.take().0.iter().all(|it| Down::read(it).is_ok_and(|it| it.closed.is_some())))
    }
    // One of ours without the key
    for path in [SPARE, STEER] {
        let mut socket = TcpStream::connect(table.net.address).expect("it listens");
        write!(socket, "GET {path} HTTP/1.1\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n")
            .expect("it takes it");
        socket.write_all(&crate::websocket::masked(&[b'0'; 32], [0; 4])).expect("it takes it");
        table.run(60);
        let mut answer = Vec::new();
        socket.set_read_timeout(Some(Duration::from_secs(1))).expect("a real socket");
        let _ = socket.read_to_end(&mut answer);
        let end = answer.windows(4).position(|four| four == b"\r\n\r\n").expect("a head") + 4;
        assert_eq!(answer[end..], crate::websocket::close()[..])
    }
    assert!(table.said.is_empty() && table.wishes.is_empty())
}

/// Two machines 40 ms apart that led nothing followed each other for ever, and neither heard what the relay wanted: no match could begin.
#[test]
fn a_machine_that_leads_nothing_is_followed_by_nobody_and_hears_the_relay() {
    let mut table = Table::new();
    table.net.leads(false);
    let asks =
        |path: &str| format!("GET {path} HTTP/1.1\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n");
    assert!(ask(&mut table, &asks(SPARE)).starts_with("HTTP/1.1 503 "));
    let mut relay = TcpStream::connect(table.net.address).expect("it listens");
    for bytes in [asks(STEER).into_bytes(), crate::websocket::masked(KEY.as_bytes(), [0; 4]), crate::websocket::masked(&[2, 1, b'x'], [0; 4])] {
        relay.write_all(&bytes).expect("it takes it")
    }
    table.run(60);
    assert_eq!(table.wishes, [Wish::End { of: "x".into() }])
}

#[test]
fn whoever_has_the_ticket_sits_there_and_only_the_last_page_of_his() {
    let mut table = Table::new();
    let mut first = table.page('a', 1, 77, (0, vec![chat("hello")]));
    assert_eq!(table.said, ["1 comes", "1: hello"]);
    // The same page over a new line, which has not heard that its words have come
    let _second = table.page('b', 1, 77, (0, vec![chat("hello"), chat("again")]));
    assert_eq!(table.said[2..], ["1 is back", "1: again"]);
    assert_eq!(closed(&mut first), None);
    let mut other = table.page('c', 1, 78, (0, vec![chat("from another page")]));
    assert_eq!(table.said[4..], ["1 comes", "1: from another page"]);
    assert!(table.people.all[1].isHere());
    drop(other.take());
    drop(other);
    table.run(100);
    assert!(!table.people.all[1].isHere())
}

/// server-guest has seen it: a page that stood still for six minutes took all names that there are, one for each thing that came and went meanwhile, and the match of all ended.
#[test]
fn whoever_is_sent_away_is_out_at_once_and_his_ticket_is_good_for_nothing() {
    let mut table = Table::new();
    let (mut bad, mut good) = (table.page('a', 1, 77, (0, vec![chat("hello")])), table.page('b', 0, 78, (0, vec![])));
    table.people.unseat(&table.net, 1);
    table.run(60);
    assert_eq!((closed(&mut bad), closed(&mut good)), (Some(Closed::Over as u8), None));
    bad.send(&Up { blocks: Some((1, vec![chat("still here")])), ..Default::default() }.write());
    let mut again = table.page('c', 1, 79, (0, vec![chat("me again")]));
    assert_eq!(closed(&mut again), Some(Closed::Ticket as u8));
    // Nor is the one that stands for nobody.
    let mut none = open(&table.address(), &"d".repeat(32), 0).expect("it listens");
    none.send(&hello(NOBODY, 80, (0, vec![chat("nobody")])));
    table.run(60);
    assert!(closed(&mut none).is_some());
    assert_eq!(table.said, ["1 comes", "1: hello", "0 comes"]);
    // Another machine that begins with what stands there now keeps him out too.
    assert!(People::new(&[Seat { ticket: NOBODY, slot: 1, name: String::new(), away: 0 }], 0.0).all[0].hasLeft)
}

#[test]
fn whoever_comes_from_another_computer_has_his_place_by_another_ticket_and_the_old_one_is_good_for_nothing() {
    let mut table = Table::new();
    let mut old = table.page('a', 1, 77, (0, vec![chat("hello")]));
    table.people.again(&table.net, 1, [9; 16]);
    table.run(60);
    assert_eq!(closed(&mut old), Some(Closed::Elsewhere as u8));
    let mut again = table.page('b', 1, 77, (1, vec![chat("still me")]));
    assert_eq!(closed(&mut again), Some(Closed::Ticket as u8));
    let mut new = open(&table.address(), &"c".repeat(32), 0).expect("it listens");
    new.send(&hello([9; 16], 78, (0, vec![chat("from my other computer")])));
    table.run(60);
    assert_eq!((closed(&mut new), &table.said[..]), (None, &["1 comes", "1: hello", "1 comes", "1: from my other computer"].map(String::from)[..]))
}

#[test]
fn who_says_nothing_gets_no_letters_until_he_is_heard_again() {
    let mut table = Table::new();
    let mut page = table.page('a', 1, 77, (0, vec![]));
    let now = Instant::now();
    let person = &mut table.people.all[1];
    assert!(person.listens(now));
    let series = person.series;
    person.packet(Some(Due { at: 0, speed: 100, bytes: &[1], room: 100 }), now);
    assert!(person.listens(now + Duration::from_secs(4)));
    assert!(!person.listens(now + Duration::from_secs(6)));
    assert!(!person.listens(now + Duration::from_secs(60)) && person.isHere());
    page.send(&Up { ping: Some(1), ..Default::default() }.write());
    table.run(60);
    let person = &mut table.people.all[1];
    assert!(person.listens(Instant::now()));
    assert_eq!(person.series, series + 1, "his letters begin anew");

    // Nor before he knows for whom they are: one that has overtaken the news of it over another of the three lines he could not read.
    let ground = Ground { across: 100, wide: 10, high: 10 };
    person.tellSetup(&News::Setup { number: 1, me: 255, steps: 60, letters: 30, settings: "", players: &[], ground }, false);
    person.tell(&News::Seat { slot: 1, is: Is::Out });
    // The first piece of news is from when he came.
    for (here, listens) in [(1, false), (2, true)] {
        page.send(&Up { news: Some(here), ..Default::default() }.write());
        table.run(60);
        assert_eq!(table.people.all[1].listens(Instant::now()), listens, "{here}")
    }
}

#[test]
fn on_the_second_machine_nothing_counts_twice_and_nothing_is_lost() {
    let mut first = Table::new();
    let _page = first.page('a', 2, 5, (0, vec![chat("one"), chat("two")]));
    let person = &first.people.all[2];
    let stand = Stand { who: 2, life: person.life.expect("he was here"), heard: person.heard, is: Is::Here, away: 0 };
    let mut second = Table::new();
    (second.people.all[2].life, second.people.all[2].heard) = (Some(stand.life), stand.heard);
    // His page has not heard of the second one either, and has said one more since.
    let _page = second.page('b', 2, 5, (1, vec![chat("two"), chat("three")]));
    assert_eq!(second.said, ["2 comes", "2: three"])
}

#[test]
fn who_says_too_much_is_heard_slowly_and_nobody_else_waits() {
    let mut table = Table::new();
    let mut loud = table.page('a', 0, 1, (0, Vec::new()));
    for number in 0..1000 {
        loud.send(&Up { blocks: Some((number, vec![chat("x")])), ..Default::default() }.write())
    }
    let began = Instant::now();
    let _quiet = table.page('b', 1, 1, (0, vec![chat("me too")]));
    assert!(began.elapsed() < Duration::from_secs(1));
    let count = |table: &Table| table.said.iter().filter(|it| *it == "0: x").count();
    assert!(table.said.contains(&"1: me too".into()));
    assert!((300..=500).contains(&count(&table)), "{}", count(&table))
}

/// What others were told before he came stood in his way: he was not told what match it is, and heard nothing of it until as much had been said as he knew already. So he never saw the score.
#[test]
fn who_comes_last_to_the_second_machine_is_told_everything_like_the_first() {
    let mut second = Table::new();
    let person = &mut second.people.all[2];
    (person.life, person.heard) = (Some(5), 0);
    (0..3).for_each(|_| person.tell(&News::Seat { slot: 1, is: Is::Gone }));
    let mut line = open(&second.address(), &"a".repeat(32), 0).expect("it listens");
    line.send(&Up { hello: Some(Hello { ticket: ticket(2), life: 5, series: 0, news: 57 }), ..Default::default() }.write());
    second.run(60);
    assert_eq!(second.said, ["2 comes"]);
    let first = line.take().0.iter().filter_map(|bytes| Down::read(bytes).ok()?.news.map(|(first, _)| first)).next();
    assert_eq!(first, Some(57))
}

#[test]
fn whose_page_goes_on_at_another_program_is_there_with_his_first_word_and_a_new_page_has_to_show_that_it_reads() {
    for (life, isThere) in [(5, true), (6, false)] {
        let mut second = Table::new();
        second.people.all[2].life = Some(5);
        let _line = second.page('b', 2, life, (0, Vec::new()));
        second.run(60);
        let person = &mut second.people.all[2];
        assert_eq!((person.isHere(), person.sees(), person.goesOn), (true, isThere, isThere));
        // Behind a fault in his letters he has to show it again.
        person.restart();
        assert!(!person.sees())
    }
}
/// The machine that has led before had told him of more blocks than the second one has heard of: in a pause nothing is written down, and the line between the two may be longer than his. He was not heard any more until the match was over.
#[test]
fn whoever_has_been_told_more_than_the_second_machine_knows_is_heard_there_all_the_same() {
    for first in [3, 200] {
        let mut second = Table::new();
        (second.people.all[2].life, second.people.all[2].heard) = (Some(5), 1);
        let mut line = second.page('b', 2, 5, (first, vec![chat("go"), chat("on")]));
        let began = Instant::now();
        while second.said.len() < 3 && began.elapsed() < Duration::from_secs(6) {
            line.send(&Up { blocks: Some((first, vec![chat("go"), chat("on")])), ..Default::default() }.write());
            second.run(300)
        }
        assert_eq!(second.said, ["2 comes", "2: go", "2: on"]);
        assert!(began.elapsed() > Duration::from_secs(2), "one that is only late is waited for")
    }
}
