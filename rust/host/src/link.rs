//! What whoever plays the match sees of a line, whether it ends in this program (net.rs) or at the relay, which leads it into a page (pagenet.rs).

use std::sync::Arc;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering::Relaxed};
use std::time::Instant;

pub type Number = u64;
/// An open connection, for whoever sends
#[derive(Clone)]
pub struct Link {
    pub number: Number,
    /// Bytes that the line has not taken yet
    pub waiting: Arc<AtomicUsize>,
    pub isKnown: Arc<AtomicBool>,
}
impl Link {
    /// He has shown that he belongs here. `isOurs`: the second machine or the relay, whom nothing holds back.
    pub fn know(&self) {
        self.isKnown.store(true, Relaxed)
    }
}
#[derive(Clone)]
pub enum Event {
    Opened {
        link: Link,
        path: String,
    },
    Message {
        link: Number,
        bytes: Vec<u8>,
        at: Instant,
    },
    Closed {
        link: Number,
    },
    /// Nothing has come: somebody in this program has something ready, and says so here.
    Woken,
}
