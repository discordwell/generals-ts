//! Work for several threads, natively and in WebAssembly. The result is the same with one thread or eight as long as a part looks only at what no other part changes: so many parts there are, and which one
//! writes where, never depends on the number of threads.
//!
//! `each` is for rows that are changed in place, `gather` for what comes of them (who is hit, who died), which is then gone through in the order of the rows. `Beside` is for what goes on beside
//! something else, as the logic beside the picture.

mod behind;
mod beside;
mod clock;
mod columns;
mod gather;
#[cfg(target_family = "wasm")]
mod memory;

pub use behind::stand_behind;
pub use beside::Beside;
pub use clock::{clock, count_instructions};
pub use columns::Columns;
pub use gather::Gathered;

use std::cell::UnsafeCell;
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, AtomicUsize, Ordering::Relaxed, Ordering::SeqCst};
use std::thread::{Builder, JoinHandle, available_parallelism, park_timeout, yield_now};
use std::time::Duration;

/// So many looks a thread takes for new work before it sleeps: some 20 microseconds, longer than from one batch of a frame to the next.
const LOOKS: u32 = 2000;

/// So long a thread sleeps at a time, and behind each nap it asks something of the page (`yield_now`). Safari before 27.3 ends no worker that waits for ever, nor one whose loop never leaves WebAssembly, and keeps the memory of
/// every game that has ended (WebKit 147482360; tried by tools/guests/safari.ts).
pub(crate) const NAP: Duration = Duration::from_secs(1);

type Job<'a> = &'a (dyn Fn(usize) + Sync);

struct Shared {
    /// Counts the jobs. Who sleeps waits for it to change.
    job: AtomicU32,
    work: UnsafeCell<Option<Job<'static>>>,
    parts: AtomicUsize,
    next: AtomicUsize,
    is_open: AtomicBool,
    /// Threads that may look at `work` now.
    inside: AtomicUsize,
    has_failed: AtomicBool,
    ends: AtomicBool,
}

// SAFETY: `work` is written only by the one caller that holds `is_busy`, while `is_open` is false and `inside` is 0. Others read it only between `inside += 1`, `is_open` seen true, and `inside -= 1`.
unsafe impl Sync for Shared {}

impl Shared {
    fn take_parts(&self, work: Job) {
        let parts = self.parts.load(SeqCst);
        loop {
            let part = self.next.fetch_add(1, SeqCst);
            if part >= parts {
                return;
            }
            work(part);
        }
    }

    fn help(&self) {
        self.inside.fetch_add(1, SeqCst);
        if self.is_open.load(SeqCst) {
            // SAFETY: the job was open after this thread was counted, so its caller waits until it is out again.
            let work = unsafe { *self.work.get() };
            if let Some(work) = work
                && catch_unwind(AssertUnwindSafe(|| self.take_parts(work))).is_err()
            {
                self.has_failed.store(true, SeqCst);
            }
        }
        self.inside.fetch_sub(1, SeqCst);
    }
}

struct Helper {
    sleeps: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
}

pub struct Threads {
    shared: Arc<Shared>,
    helpers: Vec<Helper>,
    is_busy: AtomicBool,
    /// The one that calls does all by itself as long as this is set, and the others sleep.
    pub is_alone: AtomicBool,
    /// For whoever measures: whether the time is taken in which `run` is at work, and how long that was so far, in nanoseconds
    pub watched: AtomicBool,
    pub shared_time: AtomicU64,
    /// For a machine that has other work, where no clock says what several threads would take: one thread does it all, each part is measured, and the parts are laid on so many threads as these would take them. What that spares, in nanoseconds
    pub laid_on: AtomicUsize,
    pub spared_time: AtomicU64,
}

impl Threads {
    /// `count` with the one that calls. In WebAssembly the page has to have made the workers for the others (src/rust/program.ts). Where one is missing, those that are there do its part.
    pub fn new(count: usize) -> Threads {
        Threads::named("engine", count)
    }
    /// The others are called so, and by their numbers, for whoever looks what each thread of a program does.
    pub fn named(name: &str, count: usize) -> Threads {
        let shared = Arc::new(Shared {
            job: AtomicU32::new(0),
            work: UnsafeCell::new(None),
            parts: AtomicUsize::new(0),
            next: AtomicUsize::new(0),
            is_open: AtomicBool::new(false),
            inside: AtomicUsize::new(0),
            has_failed: AtomicBool::new(false),
            ends: AtomicBool::new(false),
        });
        let helpers = (1..count)
            .map_while(|number| {
                let (shared, sleeps) = (shared.clone(), Arc::new(AtomicBool::new(false)));
                let mark = sleeps.clone();
                let thread = Builder::new().name(format!("{name} {number}")).spawn(move || serve(&shared, &mark)).ok()?;
                Some(Helper { sleeps, thread: Some(thread) })
            })
            .collect();
        Threads {
            shared,
            helpers,
            is_busy: AtomicBool::new(false),
            is_alone: AtomicBool::new(false),
            watched: AtomicBool::new(false),
            shared_time: AtomicU64::new(0),
            laid_on: AtomicUsize::new(1),
            spared_time: AtomicU64::new(0),
        }
    }

    /// As many as THREADS says, or as the machine can run at once. In WebAssembly nobody but THREADS knows.
    pub fn from_environment() -> Threads {
        let told = std::env::var("THREADS").ok().and_then(|count| count.parse().ok());
        Threads::new(told.unwrap_or_else(|| available_parallelism().map_or(1, |count| count.get())))
    }

    pub fn count(&self) -> usize {
        self.helpers.len() + 1
    }

    /// Calls `work` once with each number below `parts`, in no order. Within a part it does everything on its own thread.
    pub fn run(&self, parts: usize, work: impl Fn(usize) + Sync) {
        if !self.watched.load(Relaxed) {
            return self.run_parts(parts, work);
        }
        let isOne = self.helpers.is_empty();
        let begin = clock(isOne);
        let laid_on = self.laid_on.load(Relaxed);
        if isOne && laid_on > 1 && parts > 1 && !self.is_alone.load(Relaxed) && !self.is_busy.swap(true, SeqCst) {
            self.run_laid(laid_on, parts, work);
            self.is_busy.store(false, SeqCst)
        } else {
            self.run_parts(parts, work)
        }
        self.shared_time.fetch_add((clock(isOne) - begin).as_nanos() as u64, Relaxed);
    }
    /// Each part goes to the thread that would be free first.
    #[cold]
    fn run_laid(&self, threads: usize, parts: usize, work: impl Fn(usize)) {
        let mut busy = vec![Duration::ZERO; threads];
        let begin = clock(true);
        let mut last = begin;
        for part in 0..parts {
            work(part);
            let now = clock(true);
            if let Some(first) = busy.iter_mut().min() {
                *first += now - last
            }
            last = now
        }
        let longest = busy.into_iter().max().unwrap_or_default();
        self.spared_time.fetch_add((last - begin).saturating_sub(longest).as_nanos() as u64, Relaxed);
    }
    fn run_parts(&self, parts: usize, work: impl Fn(usize) + Sync) {
        if self.helpers.is_empty() || parts < 2 || self.is_alone.load(Relaxed) || self.is_busy.swap(true, SeqCst) {
            return (0..parts).for_each(work);
        }
        #[cfg(target_family = "wasm")]
        memory::grow_ahead();
        let shared = &*self.shared;
        let work: Job = &work;
        // SAFETY: only the lifetime is another one. No thread holds the reference when this function returns: see the end of `inside` below.
        let forever = unsafe { std::mem::transmute::<Job<'_>, Job<'static>>(work) };
        // SAFETY: nobody is inside, and the job is closed.
        unsafe { *shared.work.get() = Some(forever) };
        shared.parts.store(parts, SeqCst);
        shared.next.store(0, SeqCst);
        shared.is_open.store(true, SeqCst);
        shared.job.fetch_add(1, SeqCst);
        for helper in &self.helpers[..self.helpers.len().min(parts - 1)] {
            if helper.sleeps.load(SeqCst)
                && let Some(thread) = &helper.thread
            {
                thread.thread().unpark();
            }
        }
        let own = catch_unwind(AssertUnwindSafe(|| shared.take_parts(work)));
        shared.is_open.store(false, SeqCst);
        let mut looks = 0;
        while shared.inside.load(SeqCst) != 0 {
            looks += 1;
            if looks < LOOKS { std::hint::spin_loop() } else { yield_now() }
        }
        self.is_busy.store(false, SeqCst);
        if own.is_err() || shared.has_failed.swap(false, SeqCst) {
            panic!("a part of the work has failed");
        }
    }

    /// Cuts the rows into parts of `size` and calls `work` with the number of each part's first row and the part. `rows` is a slice or several of the same length: `(&mut x, &mut y, &speed)`.
    pub fn each<C: Columns>(&self, rows: C, size: usize, work: impl Fn(usize, C::Part) + Sync) {
        let count = rows.rows();
        let whole = rows.whole();
        self.run(count.div_ceil(size), |part| {
            let first = part * size;
            // SAFETY: each part is taken once, parts do not overlap, and `rows` is borrowed until all are done.
            work(first, unsafe { C::part(&whole, first, size.min(count - first)) });
        });
    }
}

impl Drop for Threads {
    fn drop(&mut self) {
        self.shared.ends.store(true, SeqCst);
        self.shared.job.fetch_add(1, SeqCst);
        for thread in self.helpers.iter_mut().filter_map(|helper| helper.thread.take()) {
            thread.thread().unpark();
            let _ = thread.join();
        }
    }
}

fn serve(shared: &Shared, sleeps: &AtomicBool) {
    let mut seen = 0;
    loop {
        let mut looks = 0;
        while shared.job.load(SeqCst) == seen {
            looks += 1;
            if looks < LOOKS {
                std::hint::spin_loop();
                continue;
            }
            sleeps.store(true, SeqCst);
            if shared.job.load(SeqCst) == seen {
                park_timeout(NAP);
                yield_now();
            }
            sleeps.store(false, SeqCst);
        }
        seen = shared.job.load(SeqCst);
        if shared.ends.load(SeqCst) {
            return;
        }
        shared.help();
    }
}
