//! Who holds the memory of a game, natively: `memory=yes`. At the end it says who had the large blocks when most was taken, and who has them then. As WebAssembly the peak is what counts: that memory grows and never gets smaller again.

use std::alloc::{GlobalAlloc, Layout, System};
use std::backtrace::Backtrace;
use std::cell::Cell;
use std::collections::BTreeMap;
use std::fmt::Write;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering::Relaxed};

/// From so many bytes on it is asked who wants a block.
const LARGE: usize = 1 << 18;

pub struct Watched;
static IS_ON: AtomicBool = AtomicBool::new(false);
static TAKEN: AtomicUsize = AtomicUsize::new(0);
static BLOCKS: Mutex<Blocks> = Mutex::new(Blocks { live: BTreeMap::new(), peak: 0, atPeak: BTreeMap::new() });
thread_local! { static IS_ASKING: Cell<bool> = const { Cell::new(false) }; }

struct Blocks {
    /// By their address
    live: BTreeMap<usize, (usize, String)>,
    peak: usize,
    atPeak: BTreeMap<String, (usize, usize)>,
}
fn byOwner(live: &BTreeMap<usize, (usize, String)>) -> BTreeMap<String, (usize, usize)> {
    let mut all = BTreeMap::<String, (usize, usize)>::new();
    for (size, who) in live.values() {
        let sum = all.entry(who.clone()).or_default();
        *sum = (sum.0 + size, sum.1 + 1)
    }
    all
}
/// The functions of this engine that wanted it, the nearest first
fn who() -> String {
    let all = Backtrace::force_capture().to_string();
    let isOurs = |name: &&str| {
        !["std::", "core::", "alloc::", "<alloc::", "<core::", "<std::", "__", "start::memory", "<start::memory", "_start", "main"]
            .iter()
            .any(|other| name.starts_with(other))
            && !name.starts_with("at ")
    };
    let names =
        all.lines().filter_map(|line| line.trim().split_once(": ").filter(|(number, _)| number.parse::<u32>().is_ok()).map(|(_, name)| name)).filter(isOurs);
    names.take(5).collect::<Vec<_>>().join(" < ")
}
/// What the watching itself takes is not watched.
fn aside(act: impl FnOnce()) {
    IS_ASKING.with(|is| {
        if !is.replace(true) {
            act();
            is.set(false)
        }
    })
}
fn came(at: usize, size: usize) {
    let taken = TAKEN.fetch_add(size, Relaxed) + size;
    if size < LARGE || !IS_ON.load(Relaxed) {
        return;
    }
    aside(|| {
        let who = who();
        let mut blocks = BLOCKS.lock().expect("nobody fails with it");
        blocks.live.insert(at, (size, who));
        if taken > blocks.peak {
            blocks.peak = taken;
            blocks.atPeak = byOwner(&blocks.live)
        }
    })
}
fn went(at: usize, size: usize) {
    TAKEN.fetch_sub(size, Relaxed);
    if size >= LARGE && IS_ON.load(Relaxed) {
        aside(|| drop(BLOCKS.lock().expect("nobody fails with it").live.remove(&at)))
    }
}

// SAFETY: the system gives and takes every block, as it was asked. This only counts.
unsafe impl GlobalAlloc for Watched {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        // SAFETY: as above
        let at = unsafe { System.alloc(layout) };
        came(at as usize, layout.size());
        at
    }
    unsafe fn alloc_zeroed(&self, layout: Layout) -> *mut u8 {
        // SAFETY: as above
        let at = unsafe { System.alloc_zeroed(layout) };
        came(at as usize, layout.size());
        at
    }
    unsafe fn dealloc(&self, at: *mut u8, layout: Layout) {
        went(at as usize, layout.size());
        // SAFETY: as above
        unsafe { System.dealloc(at, layout) }
    }
}

pub fn watch() {
    IS_ON.store(true, Relaxed)
}
/// So many megabytes are taken now.
pub fn taken() -> f64 {
    TAKEN.load(Relaxed) as f64 / 1e6
}
fn listed(what: &str, taken: f64, all: BTreeMap<String, (usize, usize)>, text: &mut String) {
    let large = all.values().map(|(size, _)| size).sum::<usize>() as f64 / 1e6;
    let _ = writeln!(text, "{what}: {taken:.0} MB, {large:.0} of it in large blocks");
    let mut all: Vec<_> = all.into_iter().collect();
    all.sort_by_key(|(_, (size, _))| std::cmp::Reverse(*size));
    for (who, (size, count)) in all.into_iter().take(25) {
        let _ = writeln!(text, "  {:7.1} MB in {count:3} {who}", size as f64 / 1e6);
    }
}
/// As it is now, the largest first
pub fn now() -> String {
    let (taken, mut text) = (taken(), String::new());
    aside(|| {
        let all = byOwner(&BLOCKS.lock().expect("nobody fails with it").live);
        listed("now", taken, all, &mut text)
    });
    text
}
/// The peak and now
pub fn told() -> String {
    IS_ON.store(false, Relaxed);
    let blocks = BLOCKS.lock().expect("nobody fails with it");
    let mut text = String::new();
    for (what, taken, all) in [("at most", blocks.peak as f64 / 1e6, blocks.atPeak.clone()), ("at the end", taken(), byOwner(&blocks.live))] {
        listed(what, taken, all, &mut text)
    }
    text
}
