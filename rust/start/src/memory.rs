//! Who holds the memory of a program, natively: `memory=yes` of `rust/start` and of `host hours`. At the end it says who had it when most was taken, and who has it then. As WebAssembly the peak is what counts: that memory grows and never gets smaller again.
//!
//! Large blocks are counted each by itself, and of the small ones one is taken for each half a megabyte that a thread asks for, as a sample: where a list of small things grows without end it is seen all the same.

use std::alloc::{GlobalAlloc, Layout, System};
use std::backtrace::Backtrace;
use std::cell::Cell;
use std::collections::BTreeMap;
use std::fmt::Write;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicU8, AtomicUsize, Ordering::Relaxed};

/// From so many bytes on it is asked who wants a block, and once for so many bytes of smaller ones.
const LARGE: usize = 1 << 18;
const SAMPLE: usize = 1 << 19;

pub struct Watched;
static IS_ON: AtomicBool = AtomicBool::new(false);
static TAKEN: AtomicUsize = AtomicUsize::new(0);
static BLOCKS: Mutex<Blocks> = Mutex::new(Blocks { live: BTreeMap::new(), peak: 0, atPeak: BTreeMap::new() });
/// How many blocks that are counted may lie at addresses like this one: whoever is given back mostly is none of them, and nobody has to wait for the list.
static MARKS: [AtomicU8; 1 << 16] = [const { AtomicU8::new(0) }; 1 << 16];
thread_local! {
    static IS_ASKING: Cell<bool> = const { Cell::new(false) };
    static LEFT: Cell<usize> = const { Cell::new(SAMPLE) };
}

/// By who wanted it: bytes and blocks
type Owners = BTreeMap<String, (usize, usize)>;
struct Blocks {
    /// By their address: for how many bytes each stands, and who wanted it, as addresses until somebody reads it
    live: BTreeMap<usize, (usize, Backtrace)>,
    peak: usize,
    atPeak: Owners,
}
fn markOf(at: usize) -> &'static AtomicU8 {
    &MARKS[((at as u64 >> 4).wrapping_mul(0x9e37_79b9_7f4a_7c15) >> 48) as usize]
}
fn byOwner(live: &BTreeMap<usize, (usize, Backtrace)>) -> Owners {
    let mut all = Owners::new();
    for (size, who) in live.values() {
        let sum = all.entry(named(who)).or_default();
        *sum = (sum.0 + size, sum.1 + 1)
    }
    all
}
/// The functions of this engine that wanted it, the nearest first
fn named(who: &Backtrace) -> String {
    let all = who.to_string();
    let isOurs = |name: &&str| {
        !["std::", "core::", "alloc::", "<alloc::", "<core::", "<std::", "__", "start::memory", "<start::memory", "_start", "main", "hashbrown", "<hashbrown"]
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
    let _ = IS_ASKING.try_with(|is| {
        if !is.replace(true) {
            act();
            is.set(false)
        }
    });
}
/// For how many bytes this block stands, if it is one that counts
fn weightOf(size: usize) -> Option<usize> {
    if size >= LARGE {
        return Some(size);
    }
    LEFT.try_with(|left| {
        let isDue = left.get() <= size;
        left.set(if isDue { SAMPLE } else { left.get() - size });
        isDue.then_some(SAMPLE)
    })
    .ok()?
}
fn came(at: usize, size: usize) {
    if !IS_ON.load(Relaxed) {
        return;
    }
    let taken = TAKEN.fetch_add(size, Relaxed) + size;
    let Some(weight) = weightOf(size) else { return };
    aside(|| {
        let who = Backtrace::force_capture();
        let mut blocks = BLOCKS.lock().expect("nobody fails with it");
        markOf(at).fetch_add(1, Relaxed);
        blocks.live.insert(at, (weight, who));
        // To ask for all names takes a while, so only when it is worth it.
        if taken > blocks.peak + blocks.peak / 20 {
            blocks.peak = taken;
            blocks.atPeak = byOwner(&blocks.live)
        }
    })
}
fn went(at: usize, size: usize) {
    if !IS_ON.load(Relaxed) {
        return;
    }
    TAKEN.fetch_sub(size, Relaxed);
    if markOf(at).load(Relaxed) > 0 {
        aside(|| {
            let old = BLOCKS.lock().expect("nobody fails with it").live.remove(&at);
            if old.is_some() {
                markOf(at).fetch_sub(1, Relaxed);
            }
        })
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
    unsafe fn realloc(&self, at: *mut u8, layout: Layout, size: usize) -> *mut u8 {
        went(at as usize, layout.size());
        // SAFETY: as above
        let to = unsafe { System.realloc(at, layout, size) };
        // Nobody has it: then the old one is still there.
        came(if to.is_null() { at } else { to } as usize, if to.is_null() { layout.size() } else { size });
        to
    }
    unsafe fn dealloc(&self, at: *mut u8, layout: Layout) {
        went(at as usize, layout.size());
        // SAFETY: as above
        unsafe { System.dealloc(at, layout) }
    }
}

/// From the beginning of the program on: what was there before is not known.
pub fn watch() {
    IS_ON.store(true, Relaxed)
}
/// So many megabytes are taken now.
pub fn taken() -> f64 {
    TAKEN.load(Relaxed) as f64 / 1e6
}
fn listed(what: &str, taken: f64, all: Owners, text: &mut String) {
    let _ = writeln!(text, "{what}: {taken:.0} MB");
    let mut all: Vec<_> = all.into_iter().collect();
    all.sort_by_key(|(_, (size, _))| std::cmp::Reverse(*size));
    for (who, (size, count)) in all.into_iter().take(30) {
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
