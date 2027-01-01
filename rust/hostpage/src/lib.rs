//! rust/host in a page, or in any other program that runs WebAssembly: the computer of a player works a match out for all. What src/host/machine.ts calls, always on the same thread: it writes into the room what it has to say, and calls one of the others.
//!
//! It is everything that rust/web is, and that besides. A match can go over from the pages to one of them while it runs, and then both have to come out of the same source to the last rule. As soon as people get it, these functions belong into rust/web.
#![cfg(target_family = "wasm")]

#[path = "../../web/src/lib.rs"]
mod web;

use host::inpage::{self, Begins};
use std::cell::RefCell;

thread_local! { static ROOM: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) }; }

#[unsafe(no_mangle)]
extern "C" fn host_room(size: usize) -> *mut u8 {
    ROOM.with_borrow_mut(|room| {
        room.resize(size, 0);
        room.as_mut_ptr()
    })
}
/// In the room: random bytes, before everything else
#[unsafe(no_mangle)]
extern "C" fn host_chance() {
    ROOM.with_borrow(|room| inpage::putChance(room))
}
/// In the room: a file of the match as the relay has kept it, its name first
#[unsafe(no_mangle)]
extern "C" fn host_keep(name: usize) {
    ROOM.with_borrow(|room| {
        let (name, bytes) = room.split_at(name);
        inpage::keep(&String::from_utf8_lossy(name), bytes)
    })
}
/// `threads`: for the rules. `tries`: so often it has ended in this match, one time shortly after the other. `follows`: another page leads the match, and this one plays it along.
#[unsafe(no_mangle)]
extern "C" fn host_start(threads: usize, tries: usize, follows: bool) {
    inpage::start(Begins { threads, tries, follows })
}
/// In the room: what has come over the line of this number (rust/host/src/pagenet.rs)
#[unsafe(no_mangle)]
extern "C" fn host_hear(word: u32, line: u32) {
    ROOM.with_borrow(|room| inpage::hear(word as u8, line, room))
}
