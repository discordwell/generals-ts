use std::sync::atomic::{AtomicU32, Ordering::Relaxed};
use threads::{Beside, Gathered, Threads};

#[test]
fn every_part_is_done_once() {
    let threads = Threads::new(8);
    for parts in 0..300 {
        let done: Vec<AtomicU32> = (0..parts).map(|_| AtomicU32::new(0)).collect();
        threads.run(parts, |part| {
            done[part].fetch_add(1, Relaxed);
        });
        assert!(done.iter().all(|count| count.load(Relaxed) == 1));
    }
}

#[test]
fn the_same_with_one_thread_or_eight() {
    let results: Vec<_> = [1, 2, 3, 8].map(|count| work(&Threads::new(count))).into_iter().collect();
    assert!(results.iter().all(|result| *result == results[0]));
}

fn work(threads: &Threads) -> (Vec<u32>, Vec<usize>) {
    let mut place: Vec<f32> = (0..5000).map(|row| row as f32 * 0.37).collect();
    let speed: Vec<f32> = (0..5000).map(|row| 1.0 / (row as f32 + 3.0)).collect();
    let mut found = Gathered::default();
    let mut all = Vec::new();
    for _ in 0..50 {
        threads.each((&mut place[..], &speed[..]), 64, |first, (place, speed)| {
            for (row, (place, speed)) in place.iter_mut().zip(speed).enumerate() {
                *place = *place * 0.99 + *speed * (first + row) as f32;
            }
        });
        threads.gather(&mut found, place.len(), 100, |rows, found| found.extend(rows.filter(|&row| place[row] < 40.0)));
        all.extend(found.iter().copied());
    }
    (place.iter().map(|place| place.to_bits()).collect(), all)
}

#[test]
fn work_within_work_goes_on_the_same_thread() {
    let threads = Threads::new(4);
    let sum = AtomicU32::new(0);
    threads.run(10, |_| {
        threads.run(10, |_| {
            sum.fetch_add(1, Relaxed);
        })
    });
    assert_eq!(sum.load(Relaxed), 100);
}

#[test]
fn a_thread_can_sleep() {
    let start = std::time::Instant::now();
    std::thread::sleep(std::time::Duration::from_millis(30));
    assert!((30..3000).contains(&start.elapsed().as_millis()));
}

/// WebAssembly has no way to go on after a panic.
#[cfg(not(target_family = "wasm"))]
#[test]
fn a_part_that_fails_is_told_and_the_threads_go_on() {
    let threads = Threads::new(4);
    let failed = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| threads.run(100, |part| assert!(part != 57))));
    assert!(failed.is_err());
    let sum = AtomicU32::new(0);
    threads.run(100, |_| {
        sum.fetch_add(1, Relaxed);
    });
    assert_eq!(sum.load(Relaxed), 100);
}

#[test]
fn what_lives_beside_carries_out_its_orders_in_turn() {
    for is_alone in [false, true] {
        let (say, heard) = std::sync::mpsc::channel();
        let mut list = Beside::new("list", is_alone, Vec::new);
        for number in 0..100 {
            let say = say.clone();
            list.tell(move |list| {
                list.push(number);
                if number == 99 {
                    say.send(list.clone()).unwrap();
                }
            });
        }
        assert_eq!(heard.recv().unwrap(), (0..100).collect::<Vec<_>>());
        for _ in 0..1000 {
            list.tell(|list| list.clear());
            list.wait();
            assert!(list.is_idle());
        }
    }
}

/// Equal parts on four threads take a quarter of the time of one, and what one thread does alone spares nothing.
#[test]
#[cfg_attr(target_arch = "wasm32", ignore = "it measures the time of a thread, which a page does not tell")]
fn what_more_threads_would_spare() {
    let threads = Threads::new(1);
    threads.watched.store(true, Relaxed);
    threads.laid_on.store(4, Relaxed);
    let done = AtomicU32::new(0);
    let work = |_| {
        let begin = threads::clock(true);
        while threads::clock(true) - begin < std::time::Duration::from_millis(2) {
            done.fetch_add(1, Relaxed);
        }
    };
    threads.run(1, work);
    assert_eq!(threads.spared_time.load(Relaxed), 0);
    threads.shared_time.store(0, Relaxed);
    threads.run(8, work);
    let part = threads.spared_time.load(Relaxed) as f64 / threads.shared_time.load(Relaxed) as f64;
    // Never more than three quarters, and less where a busy machine makes one of the pieces longer
    assert!((0.3..0.751).contains(&part), "{part}")
}

/// Two tests of one program measure at the same time, and one of them counts instructions: the clock of the other one has to go on as before.
#[cfg(target_os = "linux")]
#[test]
fn who_counts_instructions_changes_the_clock_of_no_other_thread() {
    use std::sync::mpsc::channel;
    use std::time::Duration;
    let ((tell, told), (answer, answered)) = (channel(), channel());
    let other = std::thread::spawn(move || {
        while threads::clock(true) < Duration::from_millis(50) {}
        let before = threads::clock(true);
        tell.send(()).unwrap();
        answered.recv().unwrap();
        (before, threads::clock(true))
    });
    told.recv().unwrap();
    threads::count_instructions();
    answer.send(()).unwrap();
    let (before, after) = other.join().unwrap();
    assert!(after >= before, "the clock went from {before:?} back to {after:?}")
}
