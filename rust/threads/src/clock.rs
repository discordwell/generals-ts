//! The time, for whoever measures.

use std::time::{Duration, Instant};

/// What the clock says, from some beginning on. `isAlone`: the time that the processor has worked for this thread, where the system tells it, so what else the machine does is not in it. That is for one thread; what several do together only the wall's clock can say.
pub fn clock(isAlone: bool) -> Duration {
    #[cfg(target_os = "linux")]
    if isAlone {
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
