//! One area asks by a slot, and the other one has the function: it has to be put in too, or the game goes on without it, and only the page says so when somebody comes across it.

use std::sync::Arc;

use object::Rules;
use threads::Threads;
use world::Order;

/// Whoever asks for something that is still to be written puts its name here.
const STILL_TO_BE_WRITTEN: &[&str] = &["Object_killPilot"];

#[test]
fn every_slot_has_its_function() {
    orders::fill();
    logic::begin(Order::Fast(1), 1, Arc::new(Rules::default()), 2, Arc::new(Threads::new(1)));
    let empty: Vec<_> = object::slots::empty().into_iter().filter(|name| !STILL_TO_BE_WRITTEN.contains(name)).collect();
    assert!(empty.is_empty(), "Nobody has put a function into these slots of rust/object/src/calls.rs: {empty:?}")
}
