//! One who means ill, with a ticket and without: the match of all others goes on, and he takes no more than his part of the machine.

use crate::bytes::Writer;
use crate::form::*;
use crate::ill::{Dice, spoil};
use crate::log::Entry;
use crate::net::{Event, Net, Options};
use crate::robots::{Single, open};
use crate::tests::{KEY, Table, hello, ticket};
use crate::{GUESTS, SPARE, STEER};
use std::io::{Read, Write};
use std::net::TcpStream;
use std::sync::Mutex;
use std::sync::atomic::Ordering::Relaxed;
use std::time::{Duration, Instant};

/// Everything that this program reads from a line gets what nobody means: `SECONDS=60 SEED=7` for longer. It ends, takes no more than it was sent, and what it takes for good is written just as it came.
#[test]
fn whatever_comes_is_read_or_refused() {
    let number = |name: &str, other: u64| std::env::var(name).ok().and_then(|text| text.parse().ok()).unwrap_or(other);
    let (seconds, dice) = (number("SECONDS", 10), &mut Dice(number("SEED", 1)));
    let hex = |line: &str| (0..line.len() / 2).filter_map(|i| u8::from_str_radix(line.get(2 * i..2 * i + 2)?, 16).ok()).collect::<Vec<u8>>();
    let lines = |text: &str| text.lines().filter_map(|line| line.split(' ').next_back()).map(hex).collect::<Vec<_>>();
    let (packets, wishes) = (lines(include_str!("forms.txt")), lines(include_str!("wishes.txt")));
    let mut rules = object::Rules::default();
    let key = rules.TheNameKeyGenerator.nameToKey(b"Hut");
    rules.TheThingFactory.put(key, object::ThingTemplate { m_templateID: 9, m_nameString: "Hut".into(), ..Default::default() }, false);
    let mut build = player::Orders::default();
    build.choose(&[4, 7, 300]);
    build.build("Hut", 5.0, 6.0, 0.5);
    build.gather(8, 1.0, 2.0);
    build.attack(6);
    let orders: Vec<Vec<u8>> = build.iter().map(Into::into).collect();
    let step = Entry::Step { step: 7, stands: Vec::new(), orders: orders.iter().filter_map(|it| orders::fromBytes(&rules, 2, it)).collect() }.write();
    // The letters of two players by turns, each behind its length: rust/seen/tests/letters.rs
    let all = include_bytes!("../../seen/tests/letters.bin");
    let long = |at: usize| u32::from_le_bytes(std::array::from_fn(|i| all[at + i])) as usize;
    let (mut letters, mut at) = (Vec::new(), 4 + long(0));
    while at < all.len() {
        letters.push(&all[at + 4..at + 4 + long(at)]);
        at += 4 + long(at)
    }

    let began = Instant::now();
    let (mut guest, mut next, mut read, mut longest) = (seen::Guest::new(1600.0, 1600, 0), 0, [0; 5], Duration::ZERO);
    while began.elapsed() < Duration::from_secs(seconds) {
        let from = Instant::now();
        let packet = spoil(packets[dice.next(packets.len())].clone(), dice);
        if let Ok(up) = Up::read(&packet) {
            assert_eq!(up.write(), packet);
            read[0] += 1
        }
        read[1] += Down::read(&packet).is_ok() as u32;
        let order = spoil(orders[dice.next(orders.len())].clone(), dice);
        if let Some(message) = orders::fromNames(&rules, 2, &order, |name| name) {
            assert!(message.arguments.len() < order.len());
            read[2] += 1
        }
        let entry = spoil(step.clone(), dice);
        if let Ok(it) = Entry::read(&entry) {
            assert_eq!(it.write(), entry);
            read[3] += 1
        }
        let wish = spoil(wishes[dice.next(wishes.len())].clone(), dice);
        let _ = crate::setup::Setup::read(&mut &wish[1.min(wish.len())..]).map(|it| it.write(&mut Writer::default()));
        let mut incoming = crate::websocket::Incoming::default();
        let frames = spoil([crate::websocket::masked(&packet, [1, 2, 3, 4]), crate::websocket::ping()].concat(), dice);
        frames.chunks(1 + dice.next(40)).for_each(|piece| drop(incoming.take(piece, 1000, false)));
        // One of twenty is spoilt, and the others come behind it as if nothing had been. Whoever cannot read one begins anew with the first.
        let letter = if dice.next(20) == 0 { spoil(letters[next].into(), dice) } else { letters[next].into() };
        next = (next + 2) % letters.len();
        match guest.read(&letter) {
            Ok(_) if next != 0 => read[4] += 1,
            _ => (guest, next) = (seen::Guest::new(1600.0, 1600, 0), 0),
        }
        longest = longest.max(from.elapsed())
    }
    assert!(read.iter().all(|count| *count > 20), "nearly all was refused: {read:?}");
    assert!(longest < Duration::from_secs(1), "{longest:?}")
}

fn comes(table: &Table) -> usize {
    table.said.iter().filter(|it| it.ends_with("comes")).count()
}

#[test]
fn with_one_ticket_one_has_three_lines_and_no_more() {
    let mut table = Table::new();
    let name = "a".repeat(32);
    let mut lines: Vec<Single> = (0..60).map(|number| open(&table.address(), &name, number % 3).expect("it listens")).collect();
    table.run(100);
    lines[59].send(&hello(ticket(0), 1, (0, Vec::new())));
    table.run(100);
    lines.extend((0..30).map(|number| open(&table.address(), &name, number % 3).expect("it listens")));
    table.run(100);
    assert_eq!((comes(&table), lines.iter_mut().filter_map(|it| it.take().1.then_some(())).count()), (1, 3));
    assert!(table.people.all[0].isHere())
}

#[test]
fn everything_anew_is_told_only_so_often() {
    let mut table = Table::new();
    let mut page = table.page('a', 0, 1, (0, Vec::new()));
    let series = table.people.all[0].series;
    (1..200).for_each(|again| page.send(&Up { again: Some(again), ..Default::default() }.write()));
    table.run(100);
    let anew = table.people.all[0].series - series;
    assert!((1..=8).contains(&anew), "{anew}");
    // Another page of his each time, and then he may again.
    let mut pages: Vec<Single> = (0..30).map(|life| table.page(if life % 2 == 0 { 'b' } else { 'c' }, 1, life, (0, Vec::new()))).collect();
    let before = comes(&table);
    assert!((5..=11).contains(&before), "{before}");
    table.run(2100);
    pages.push(table.page('d', 1, 99, (0, Vec::new())));
    assert_eq!(comes(&table), before + 1)
}

#[test]
fn an_order_with_thousands_of_units_counts_as_many() {
    let mut table = Table::new();
    let mut page = table.page('a', 0, 1, (0, Vec::new()));
    let order = UpBlock::Order { series: 0, letter: 0, bytes: vec![1; 20_000] };
    (0..20).for_each(|number| page.send(&Up { blocks: Some((number, vec![order.clone()])), ..Default::default() }.write()));
    table.run(200);
    let count = table.said.iter().filter(|it| *it == "0 does something").count();
    assert!((2..=5).contains(&count), "{count}")
}

/// What has been told him fills his line, he reads nothing and goes on talking.
#[test]
fn a_line_that_is_over_is_closed_also_when_he_does_not_read() {
    let net = Net::listen("127.0.0.1:0", Options { most: LARGEST_UP, guests: GUESTS, ours: &[SPARE, STEER], ..Default::default() }).expect("a port is free");
    let mut line = open(&net.address.to_string(), &"a".repeat(32), 0).expect("it listens");
    let Ok(Event::Opened { link, .. }) = net.events.recv_timeout(Duration::from_secs(2)) else { panic!("nobody came") };
    link.know();
    for _ in 0..200 {
        net.send([(link.number, vec![0; 200_000])]);
        std::thread::sleep(Duration::from_millis(10));
        if link.waiting.load(Relaxed) > 0 {
            break;
        }
    }
    assert!(link.waiting.load(Relaxed) > 0, "his line takes it all");
    net.close(link.number);
    let began = Instant::now();
    while began.elapsed() < Duration::from_secs(6) {
        line.send(&[0]);
        std::thread::sleep(Duration::from_millis(50));
        match net.events.try_recv() {
            Ok(Event::Closed { .. }) => return,
            Ok(Event::Message { .. }) if began.elapsed() > Duration::from_millis(200) => panic!("he is heard yet"),
            _ => {}
        }
    }
    panic!("it is still open")
}

/// One after the other, or the system has no lines left for this program.
static CROWDS: Mutex<()> = Mutex::new(());
fn house(number: usize) -> String {
    format!("192.0.2.{number}")
}
/// Opens a line at this path for somebody from this address.
fn asks(table: &Table, path: &str, from: &str) -> TcpStream {
    let mut socket = TcpStream::connect(table.address()).expect("it listens");
    let asked = "Upgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==";
    write!(socket, "GET {path} HTTP/1.1\r\nX-Forwarded-For: {from}\r\n{asked}\r\n\r\n").expect("it takes it");
    socket
}
#[test]
fn a_crowd_of_strangers_shuts_nobody_out() {
    let _one = CROWDS.lock();
    let mut table = Table::new();
    let stranger = |number: usize| asks(&table, &format!("{GUESTS}{number:032x}0"), &house(1 + number % 5));
    let crowd: Vec<TcpStream> = (0..400).map(stranger).collect();
    table.run(100);
    let _page = table.page('a', 0, 1, (0, Vec::new()));
    assert_eq!(table.said, ["0 comes"]);
    drop(crowd)
}

/// Who says that he is the relay or the second machine may send whole states, but not before he has said the key.
#[test]
fn who_has_no_key_cannot_fill_the_memory() {
    let mut table = Table::new();
    let large = crate::websocket::masked(&vec![0; 20 << 20], [1, 2, 3, 4]);
    let taken = [None, Some(KEY)].map(|key| {
        let before = table.net.up.load(Relaxed);
        let (mut socket, large) = (asks(&table, STEER, ""), large.clone());
        let writes = std::thread::spawn(move || {
            let _ = key.map(|key| socket.write_all(&crate::websocket::masked(key.as_bytes(), [0; 4])));
            let _ = socket.set_write_timeout(Some(Duration::from_secs(1)));
            let _ = socket.write_all(&large);
            std::thread::sleep(Duration::from_secs(1))
        });
        table.run(1500);
        writes.join().expect("it ends");
        table.net.up.load(Relaxed) - before
    });
    assert!(taken[0] < 100_000 && taken[1] > 20 << 20, "{taken:?}")
}

/// All guests come over the relay. One who opens line after line there must not use up the places of the others.
#[test]
fn the_relay_says_who_comes_over_it_and_one_of_them_shuts_nobody_out() {
    let _one = CROWDS.lock();
    // Of those that are for examples
    let (one, two, other, relayed) = (house(1), house(2), house(9), house(7));
    let mut table = Table::new();
    let mut relay = asks(&table, STEER, &relayed);
    relay.write_all(&crate::websocket::masked(KEY.as_bytes(), [0; 4])).expect("it takes it");
    table.run(60);
    let guest = |table: &Table, number: usize, from: &str| asks(table, &format!("{GUESTS}{number:032x}0"), from);
    let crowd: Vec<TcpStream> = (0..130).map(|number| guest(&table, number, &format!("{one}, {relayed}"))).collect();
    table.run(60);
    let mut answer = |from: &str| {
        let (mut socket, mut piece) = (guest(&table, 999, from), [0; 12]);
        table.run(60);
        let _ = socket.set_read_timeout(Some(Duration::from_secs(1)));
        let _ = socket.read_exact(&mut piece);
        String::from_utf8_lossy(&piece).into_owned()
    };
    assert_eq!(answer(&format!("{one}, {relayed}")), "HTTP/1.1 429");
    assert_eq!(answer(&format!("{two}, {relayed}")), "HTTP/1.1 101");
    // Anybody can write such a line, but not that he comes from the relay.
    assert_eq!(answer(&format!("{other}, {one}")), "HTTP/1.1 429");
    drop(crowd)
}
