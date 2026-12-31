//! Both orders against the same rules in TypeScript, written apart: `node judge/fight.ts sums 300 400 [fast]` says the numbers.

use fight::field::{begin, checksum, twoArmies, update};
use std::sync::Arc;
use threads::Threads;
use world::{Order, World, readAgain};

fn sums(order: Order, threads: usize, backwards: bool) -> [u32; 4] {
    let mut w = begin(&twoArmies(300, 2026), order, Arc::new(Threads::new(threads)));
    w.backwards = backwards;
    [0, 100, 100, 200].map(|frames| {
        (0..frames).for_each(|_| update(&mut w));
        checksum(&w)
    })
}

#[test]
fn the_exact_order_is_that_of_the_typescript() {
    assert_eq!(sums(Order::Exact, 1, false), [0x38889756, 0x57bf95f8, 0xb0fd45fb, 0x053a04b9])
}

/// On one thread and on many, and with every batch from its end.
#[test]
fn the_fast_order_is_that_of_the_typescript() {
    for (threads, backwards) in [(1, false), (3, false), (2, true)] {
        assert_eq!(sums(Order::Fast(1), threads, backwards), [0xed628d9d, 0x607633a7, 0x7aa99e3d, 0x66acf45d], "{threads} threads, backwards: {backwards}")
    }
    // No rule reads somebody to whom it has just done something.
    assert_eq!(readAgain(), Vec::<String>::new())
}

/// Whoever comes late gets the state as bytes and goes on the same.
#[test]
fn another_world_goes_on_from_the_state() {
    let start = twoArmies(200, 7);
    let world = || begin(&start, Order::Fast(1), Arc::new(Threads::new(2)));
    let (mut w, mut other) = (world(), world());
    (0..150).for_each(|_| update(&mut w));
    let mut bytes = Vec::new();
    w.put_state(&mut bytes);
    assert!(other.take_state(&mut &bytes[..]).is_ok());
    fight::partition::fill(&mut other);
    let differs = |w: &World, other: &World| w.sums() != other.sums() || checksum(w) != checksum(other);
    for _ in 0..100 {
        assert!(!differs(&w, &other));
        update(&mut w);
        update(&mut other)
    }
}
