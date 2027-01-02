//! This program in a page: what rust/web/src/host.rs calls.

use crate::stand::Stand;
use crate::{chance, disk, game, hex, net};
use std::path::PathBuf;
use std::sync::Arc;
use threads::Threads;

pub struct Begins {
    /// For the rules, and about as many more for the letters
    pub threads: usize,
    /// `Stand::tries`
    pub tries: usize,
    /// Another page leads, and this one plays along until the relay says otherwise.
    pub follows: bool,
}
/// The thread that makes the steps
const MATCH: &str = "match";
fn folder() -> PathBuf {
    "match".into()
}
pub fn putChance(bytes: &[u8]) {
    net::putChance(bytes)
}
/// A file of a match that has gone on elsewhere until now
pub fn keep(name: &str, bytes: &[u8]) {
    disk::put(folder().join(name), bytes.into())
}
pub fn hear(word: u8, line: u32, bytes: &[u8]) {
    net::hear(word, line.into(), bytes)
}
/// On a thread of its own, so that the one that calls goes on hearing what comes. It plays what was kept, and then whatever the relay wants.
pub fn start(Begins { threads, tries, follows }: Begins) {
    if follows {
        net::follows()
    }
    let key = hex(&chance::<32>());
    let net = net::Net::open(&key);
    let run = move || {
        let stand = Stand {
            files: game::files(None),
            folders: crate::folders(None),
            threads: Arc::new(Threads::new(threads)),
            other: None,
            key,
            save: folder(),
            isLed: false,
            slow: std::time::Duration::ZERO,
            tries,
            isLasting: false,
        };
        if let Err(error) = stand.run(net, None, false) {
            panic!("{error}")
        }
    };
    crate::faults::noteBeforeItEnds(MATCH);
    std::thread::Builder::new().name(MATCH.into()).spawn(run).expect("a helper waits for it");
}
