//! Memory in WebAssembly that several threads share: it grows ahead of what is asked for, in large pieces, and between two jobs.
//!
//! In Node 24 a thread hears too late that another one has let it grow: what it does there with `memory.copy` stops the program with "memory access out of bounds", although the memory is there. malloc grows by 64 kB each time, so
//! `threads grow` stopped in 15 of 25 runs and a battle on four threads in 3 of 24. No browser has done that so far. Now it happens before a job begins, when nobody has anything that lies there.

use std::ffi::c_void;
use std::sync::atomic::{AtomicUsize, Ordering::SeqCst};

const PAGE: usize = 1 << 16;
const MEGABYTE: usize = 1 << 20;
const PIECE: usize = 32 * MEGABYTE;
/// As much as all threads together may want in one job
const AHEAD: usize = 16 * MEGABYTE;

/// Where what malloc has ends. 0 before the first time.
static GIVEN: AtomicUsize = AtomicUsize::new(0);
/// Where the memory ends, as far as anybody here has let it grow. What an instance says of it itself may be too old.
static THERE: AtomicUsize = AtomicUsize::new(0);

unsafe extern "C" {
    /// The linker's: where the memory ends with which the program is built. malloc has all below it from the beginning.
    static __heap_end: u8;
}

fn grow(bytes: usize) -> bool {
    let pages = bytes.div_ceil(PAGE);
    let before = std::arch::wasm32::memory_grow::<0>(pages);
    if before == usize::MAX {
        return false;
    }
    THERE.fetch_max((before + pages) * PAGE, SeqCst);
    true
}

/// To be called where no other thread is at work.
pub fn grow_ahead() {
    let given = GIVEN.load(SeqCst);
    if given != 0 && THERE.load(SeqCst) < given + AHEAD {
        grow(PIECE);
    }
}

/// The one of the C library asks for no more than is needed. It is malloc alone that calls it, under its lock.
#[unsafe(no_mangle)]
extern "C" fn sbrk(increment: isize) -> *mut c_void {
    const NOTHING_LEFT: *mut c_void = usize::MAX as *mut c_void;
    let mut given = GIVEN.load(SeqCst);
    if given == 0 {
        given = (&raw const __heap_end).addr();
        // Growing by nothing says how much there is for all: the page may have given more than the program was built with.
        grow(0);
        GIVEN.store(given, SeqCst)
    }
    let Some(end) = given.checked_add_signed(increment).filter(|end| *end <= isize::MAX as usize + 1) else { return NOTHING_LEFT };
    while end > THERE.load(SeqCst) {
        let missing = end - THERE.load(SeqCst);
        if !grow(missing.max(PIECE)) && !grow(missing) {
            return NOTHING_LEFT;
        }
    }
    GIVEN.store(end, SeqCst);
    std::ptr::with_exposed_provenance_mut(given)
}
