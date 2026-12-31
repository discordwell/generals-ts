//! What the page calls, always on the same thread: src/rust/page.ts. It asks for `room`, writes there what it has to say, and calls one of the others.

use crate::page::PlayersFolder;
use crate::{Engine, Words};
use std::cell::RefCell;
use std::sync::Arc;

#[derive(Default)]
struct Called {
    room: Vec<u8>,
    engine: Option<Engine>,
}

thread_local! { static CALLED: RefCell<Called> = RefCell::default(); }

fn with<T>(act: impl FnOnce(&mut Engine, &str, &[u8]) -> T, kind_size: usize) -> T {
    CALLED.with_borrow_mut(|Called { room, engine }| {
        let (kind, data) = room.split_at(kind_size);
        act(engine.as_mut().expect("the engine was started"), std::str::from_utf8(kind).expect("the page writes UTF-8"), data)
    })
}

#[unsafe(no_mangle)]
extern "C" fn room(size: usize) -> *mut u8 {
    CALLED.with_borrow_mut(|called| {
        called.room.resize(size, 0);
        called.room.as_mut_ptr()
    })
}

/// In the room: a NAME=VALUE for each line.
#[unsafe(no_mangle)]
extern "C" fn start() {
    CALLED.with_borrow_mut(|called| {
        let words = Words::new(&String::from_utf8_lossy(&called.room));
        called.engine = Some(Engine::start(words, [Arc::new(PlayersFolder(0)), Arc::new(PlayersFolder(1))]));
    });
}

/// In the room: the kind of a letter, and behind it what stands in it.
#[unsafe(no_mangle)]
extern "C" fn hear(kind_size: usize) {
    with(|engine, kind, data| engine.hear(kind, data), kind_size);
}

/// The next picture of the screen, by a clock in milliseconds, and how long one stands. Whether there is a new one.
#[unsafe(no_mangle)]
extern "C" fn picture(now: f64, step: f64) -> bool {
    with(|engine, _, _| engine.picture(now, step), 0)
}
