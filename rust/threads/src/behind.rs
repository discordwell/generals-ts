//! Who works beside something that must not wait.

/// From now on this thread, and each that it starts, has what the others of this machine leave: where there is no processor left for all it gets about a tenth of what one of them gets, and it gives way as soon as one of them wakes. What goes on in step on all threads, as the rules of a match,
/// would else wait in each of its parts for the one thread whose processor has just been taken from it. Where the system has no such thing nothing happens.
pub fn stand_behind() {
    #[cfg(target_os = "linux")]
    {
        unsafe extern "C" {
            fn setpriority(which: i32, who: u32, priority: i32) -> i32;
        }
        const PRIO_PROCESS: i32 = 0;
        // SAFETY: it takes three numbers. In Linux 0 is the thread that calls. To ask for less is always allowed.
        unsafe { setpriority(PRIO_PROCESS, 0, 10) };
    }
}
