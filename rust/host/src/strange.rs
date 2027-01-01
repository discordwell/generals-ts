//! One who means ill, with a ticket and without: the match of all others goes on, and he takes no more than his part of the machine.

use crate::form::*;
use crate::net::{Event, Net, Options};
use crate::robots::{Single, open};
use crate::tests::{Table, hello, ticket};
use crate::{GUESTS, SPARE, STEER};
use std::io::Write;
use std::net::TcpStream;
use std::sync::atomic::Ordering::Relaxed;
use std::time::{Duration, Instant};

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

#[test]
fn a_crowd_of_strangers_shuts_nobody_out() {
    let mut table = Table::new();
    let stranger = |number: usize| {
        let mut socket = TcpStream::connect(table.address()).expect("it listens");
        let from = 1 + number % 5;
        write!(
            socket,
            "GET {GUESTS}{number:032x}0 HTTP/1.1\r\nX-Forwarded-For: 192.0.2.{from}\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n"
        )
        .expect("it takes it");
        socket
    };
    let crowd: Vec<TcpStream> = (0..400).map(stranger).collect();
    table.run(100);
    let _page = table.page('a', 0, 1, (0, Vec::new()));
    assert_eq!(table.said, ["0 comes"]);
    drop(crowd)
}
