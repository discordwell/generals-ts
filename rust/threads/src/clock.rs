//! The time, for whoever measures.

#[cfg(target_os = "linux")]
use std::cell::Cell;
use std::time::{Duration, Instant};

/// So many instructions are a nanosecond, for whoever counts them: as many as a server of 2026 that has little else to do gets done.
#[cfg(target_os = "linux")]
const PER_NANOSECOND: u64 = 5;
#[cfg(target_os = "linux")]
thread_local! {
    /// Where the system counts those of this thread. -1: it has not asked for it.
    static COUNTER: Cell<i32> = const { Cell::new(-1) };
}

/// What the clock says, from some beginning on. `isAlone`: the time that the processor has worked for this thread, where the system tells it, so what else the machine does is not in it. That is for one thread; what several do together only the wall's clock can say.
pub fn clock(isAlone: bool) -> Duration {
    #[cfg(target_os = "linux")]
    if isAlone {
        if let Some(counted) = counted() {
            return counted;
        }
        #[repr(C)]
        struct Time(i64, i64);
        unsafe extern "C" {
            fn clock_gettime(clock: i32, to: *mut Time) -> i32;
        }
        let (mut time, CLOCK_THREAD_CPUTIME_ID) = (Time(0, 0), 3);
        // SAFETY: it writes two numbers of 64 bits, as a timespec is on a system of 64 bits.
        unsafe { clock_gettime(CLOCK_THREAD_CPUTIME_ID, &mut time) };
        return Duration::new(time.0 as u64, time.1 as u32);
    }
    static BEGIN: std::sync::LazyLock<Instant> = std::sync::LazyLock::new(Instant::now);
    let _ = isAlone;
    BEGIN.elapsed()
}

/// From now on `clock(true)` goes on this thread by the instructions that it has done and not by time, for a machine that has other work: there each measurement is another one, and instructions are always the same. False: the system does not allow it, or has no such
/// counter. Linux does where kernel.perf_event_paranoid is 2 or less, or for root.
pub fn count_instructions() -> bool {
    #[cfg(all(target_os = "linux", target_arch = "x86_64"))]
    {
        unsafe extern "C" {
            fn syscall(number: i64, ...) -> i64;
        }
        const PERF_EVENT_OPEN: i64 = 298;
        // perf_event_attr: of the kind "hardware" and 128 bytes long, PERF_COUNT_HW_INSTRUCTIONS, and without what the kernel does
        let mut attr = [0u64; 16];
        (attr[0], attr[1], attr[5]) = (128 << 32, 1, 1 << 5 | 1 << 6);
        // SAFETY: it reads the 128 bytes, and opens a file for this thread on whatever processor it runs.
        let file = unsafe { syscall(PERF_EVENT_OPEN, attr.as_ptr(), 0i32, -1i32, -1i32, 0u64) };
        COUNTER.set(file as i32);
        file >= 0
    }
    #[cfg(not(all(target_os = "linux", target_arch = "x86_64")))]
    false
}
#[cfg(target_os = "linux")]
fn counted() -> Option<Duration> {
    unsafe extern "C" {
        fn read(file: i32, to: *mut u64, size: usize) -> isize;
    }
    let file = COUNTER.get();
    if file < 0 {
        return None;
    }
    let mut count = 0u64;
    // SAFETY: the counter writes one number of 64 bits.
    unsafe { read(file, &mut count, size_of::<u64>()) };
    Some(Duration::from_nanos(count / PER_NANOSECOND))
}
