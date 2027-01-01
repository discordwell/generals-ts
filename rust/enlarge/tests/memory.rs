//! What making a picture larger takes at most. In the page this is a memory of WebAssembly, which keeps its largest size: with the largest pictures of the game it had half a gigabyte to a whole one.
use std::alloc::{GlobalAlloc, Layout, System};
use std::sync::atomic::{AtomicUsize, Ordering::Relaxed};

use enlarge::make::{Kind, Picture};
use enlarge::net::Net;
use enlarge::pieces::Making;

struct Counted;
static TAKEN: AtomicUsize = AtomicUsize::new(0);
static MOST: AtomicUsize = AtomicUsize::new(0);
// SAFETY: it is the system's, and only counts.
unsafe impl GlobalAlloc for Counted {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        MOST.fetch_max(TAKEN.fetch_add(layout.size(), Relaxed) + layout.size(), Relaxed);
        // SAFETY: as it was asked for
        unsafe { System.alloc(layout) }
    }
    unsafe fn dealloc(&self, at: *mut u8, layout: Layout) {
        TAKEN.fetch_sub(layout.size(), Relaxed);
        // SAFETY: as it was asked for
        unsafe { System.dealloc(at, layout) }
    }
}
#[global_allocator]
static ALL: Counted = Counted;

/// Megabytes at most while it is done, beside what there was
fn most(act: impl FnOnce()) -> usize {
    let before = TAKEN.load(Relaxed);
    MOST.store(before, Relaxed);
    act();
    (MOST.load(Relaxed) - before) / 1_000_000
}

#[test]
fn no_picture_takes_much_memory() {
    let net = Net::read(include_bytes!("../textures.net")).unwrap();
    // With holes, so there are two to make larger
    let source = || Picture {
        width: 1024,
        height: 1024,
        points: (0..1 << 20).map(|i: u32| [i as u8, (i >> 10) as u8, 90, if i % 60 < 20 { 0 } else { 255 }]).collect(),
    };
    let on_card = most(|| {
        let mut making = Making::new(source(), 2, [true; 2], Kind::Thing, 384, net.reach());
        for number in 0..making.count() {
            let (small, _) = making.seen(number);
            making.take(number, &vec![0x8080_8080; 16 * small.width * small.height], 4);
        }
        let bytes: usize = making.done().levels().iter().map(|level| level.pack().len()).sum();
        assert_eq!(bytes, 5_592_432);
    });
    let on_processor = most(|| {
        let mut making = Making::new(source(), 2, [true; 2], Kind::Thing, 256, net.reach());
        net.draw(&mut making, 0, 1);
    });
    assert!(on_card < 130 && on_processor < 230, "{on_card} MB with the net on a graphics card, {on_processor} on the processor");
}
