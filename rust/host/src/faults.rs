//! What has stopped the engine, and whose order it was. An order that finds a fault of the rules ends the match, and the program goes on from the same step without it; but whoever knows such an order can give it again. So it is written down beside the match, and who has done it twice
//! is not heard any more: a computer plays for him, and the others play on.

use crate::disk;
use crate::game::Game;
use orders::Message;
use std::collections::BTreeMap;
#[cfg(not(target_family = "wasm"))]
use std::panic::{AssertUnwindSafe, catch_unwind, resume_unwind};
use std::path::{Path, PathBuf};
use std::sync::atomic::Ordering::Relaxed;

/// Whose order was being carried out counts more than who had given one in the same step: in a match of many there are several in each.
const HIS: u32 = 3;
const AMONG: u32 = 2;
const ENOUGH: u32 = 6;

fn file(folder: &Path) -> PathBuf {
    folder.join("faults")
}
/// Runs a step of the match that lies in this folder. When it breaks off that is written down, and it breaks off all the same.
#[cfg(target_family = "wasm")]
pub fn step(game: &mut Game, folder: Option<&Path>, step: u32, orders: &[Message]) {
    *running() = folder.filter(|_| !orders.is_empty()).map(|folder| Running { folder: folder.into(), step, orders: orders.to_vec(), at: game.at.clone() });
    game.step(orders);
    *running() = None
}
/// A page cannot catch a fault: the program is over with it. What can be done before is written down when it is said.
#[cfg(target_family = "wasm")]
struct Running {
    folder: PathBuf,
    step: u32,
    orders: Vec<Message>,
    at: std::sync::Arc<std::sync::atomic::AtomicUsize>,
}
#[cfg(target_family = "wasm")]
fn running() -> std::sync::MutexGuard<'static, Option<Running>> {
    static RUNNING: std::sync::Mutex<Option<Running>> = std::sync::Mutex::new(None);
    RUNNING.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}
/// For the thread of this name, which makes the steps: a fault of another one is nobody's order.
#[cfg(target_family = "wasm")]
pub fn noteBeforeItEnds(thread: &'static str) {
    std::panic::set_hook(Box::new(move |fault| {
        eprintln!("{fault}");
        if std::thread::current().name() == Some(thread)
            && let Some(Running { folder, step, orders, at }) = running().take()
        {
            let _ = note(&folder, step, &orders, at.load(Relaxed));
        }
    }))
}
#[cfg(not(target_family = "wasm"))]
pub fn step(game: &mut Game, folder: Option<&Path>, step: u32, orders: &[Message]) {
    let Err(fault) = catch_unwind(AssertUnwindSafe(|| game.step(orders))) else { return };
    // Without a line he is heard once more.
    let _ = folder.map(|folder| note(folder, step, orders, game.at.load(Relaxed)));
    resume_unwind(fault)
}
/// `at`: the order that was being carried out, or none of them
fn note(folder: &Path, step: u32, orders: &[Message], at: usize) -> std::io::Result<()> {
    let (points, whose): (u32, Vec<u8>) = match orders.get(at) {
        Some(order) => (HIS, vec![order.player]),
        None => (AMONG, orders.iter().map(|it| it.player).collect()),
    };
    let words: Vec<String> = [step, points].into_iter().chain(whose.into_iter().map(u32::from)).map(|it| it.to_string()).collect();
    disk::File::open(&file(folder))?.add(format!("{}\n", words.join(" ")).as_bytes())
}
#[derive(Debug, PartialEq)]
pub struct Fault {
    pub step: u32,
    points: u32,
    pub players: Vec<u8>,
}
fn all(folder: &Path) -> Vec<Fault> {
    let text = String::from_utf8(disk::read(file(folder)).unwrap_or_default()).unwrap_or_default();
    let fault = |line: &str| {
        let numbers: Vec<u32> = line.split(' ').filter_map(|it| it.parse().ok()).collect();
        let [step, points, ref whose @ ..] = numbers[..] else { return None };
        Some(Fault { step, points, players: whose.iter().map(|it| *it as u8).collect() })
    };
    text.lines().filter_map(fault).collect()
}
/// What has stopped it the last time, if it was a step
pub fn last(folder: &Path) -> Option<Fault> {
    all(folder).pop()
}
/// The players who have stopped this match often enough. The same step counts once, however often it was played again.
pub fn notHeard(folder: &Path) -> Vec<u8> {
    let steps: BTreeMap<(u32, u8), u32> = all(folder).iter().flat_map(|it| it.players.iter().map(|player| ((it.step, *player), it.points))).collect();
    let mut all = BTreeMap::<u8, u32>::new();
    steps.into_iter().for_each(|((_, player), points)| *all.entry(player).or_default() += points);
    all.into_iter().filter(|(_, points)| *points >= ENOUGH).map(|(player, _)| player).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn who_stops_the_match_twice_is_not_heard_a_third_time() {
        const NONE: usize = usize::MAX;
        let folder = std::env::temp_dir().join(format!("host-faults-{}", std::process::id()));
        std::fs::create_dir_all(&folder).expect("there is room");
        assert_eq!((last(&folder), notHeard(&folder)), (None, vec![]));
        let orders: Vec<Message> = [2, 5, 5, 7].map(|player| Message { player, ..Message::default() }).into();
        let breaks = |step: u32, at: usize| note(&folder, step, &orders, at).expect("there is room");
        // The same one, again and again while the match is played from the disk
        (0..5).for_each(|_| breaks(50, 1));
        assert_eq!((last(&folder).map(|it| (it.step, it.players)), notHeard(&folder)), (Some((50, vec![5])), vec![]));
        // Nobody knows which one it was: those who had given none in these steps are not to blame.
        breaks(70, NONE);
        breaks(80, NONE);
        assert_eq!(notHeard(&folder), [5]);
        breaks(90, NONE);
        assert_eq!(notHeard(&folder), [2, 5, 7]);
        std::fs::remove_dir_all(&folder).expect("it is ours")
    }
}
