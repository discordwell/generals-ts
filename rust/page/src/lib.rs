//! What a program asks of the page, or natively of the machine: the player's folders, and somebody who hears what it says. Every thread may do so. The other side is src/rust/functions.ts, in Node as well.

use files::Disk;
use std::sync::Arc;

/// Tells the page something. The kinds, and what stands in them, are in src/browser/page/worker.ts. Natively it is printed.
pub fn say(kind: &str, data: &[u8]) {
    #[cfg(target_family = "wasm")]
    // SAFETY: the page only reads, and is done when the call returns.
    unsafe {
        say_letter(kind.as_ptr(), kind.len(), data.as_ptr(), data.len())
    }
    #[cfg(not(target_family = "wasm"))]
    println!("{kind}: {}", String::from_utf8_lossy(data));
}

#[cfg(target_family = "wasm")]
#[link(wasm_import_module = "page")]
unsafe extern "C" {
    fn say_letter(kind: *const u8, kind_size: usize, data: *const u8, size: usize);
    /// The size of the list, which `take` then gives.
    fn list_folder(folder: u32, path: *const u8, path_size: usize) -> usize;
    fn take(into: *mut u8);
    fn read_file(folder: u32, path: *const u8, path_size: usize, offset: f64, into: *mut u8, size: usize) -> usize;
    /// A line for each piece of its files that is read next: offset, size, path. They come from the disk with one question.
    fn expect(folder: u32, pieces: *const u8, size: usize);
    fn clock() -> f64;
}

/// Milliseconds of a clock that is the same in all threads and in the page. Only for when something is due, and never for what comes of it.
pub fn now() -> f64 {
    #[cfg(target_family = "wasm")]
    // SAFETY: it has no arguments and no memory.
    unsafe {
        clock()
    }
    #[cfg(not(target_family = "wasm"))]
    {
        static BEGAN: std::sync::OnceLock<std::time::Instant> = std::sync::OnceLock::new();
        BEGAN.get_or_init(std::time::Instant::now).elapsed().as_secs_f64() * 1000.0
    }
}

/// The folders of the player: of the game that is played, and of Generals beside Zero Hour. Outside of the page they are ZEROHOUR and GENERALS in the environment.
///
/// The page hands over what it has chosen of them. Natively a mod with other rules is left out too, or a referee and a machine that plays for all would go by other rules than every page: MODS=yes opens it.
#[cfg(target_family = "wasm")]
pub fn folders() -> [Arc<dyn Disk>; 2] {
    [Arc::new(PlayersFolder(0)), Arc::new(PlayersFolder(1))]
}
#[cfg(not(target_family = "wasm"))]
pub fn folders() -> [Arc<dyn Disk>; 2] {
    static FOLDERS: std::sync::OnceLock<[Arc<dyn Disk>; 2]> = std::sync::OnceLock::new();
    let open = |name: &str| -> Arc<dyn Disk> {
        let folder = files::Folder::new(std::env::var_os(name).unwrap_or_default());
        if std::env::var("MODS").is_ok_and(|mods| mods == "yes") {
            return files::withMods(folder);
        }
        let (folder, out) = files::withoutMods(folder);
        if !out.is_empty() {
            let more = if out.len() > 5 { format!(" and {} more", out.len() - 5) } else { String::new() };
            eprintln!("Without the mod in {name}, as every page that does not ask for it (MODS=yes opens it): {}{more}", out[..out.len().min(5)].join(", "))
        }
        folder
    };
    FOLDERS.get_or_init(|| ["ZEROHOUR", "GENERALS"].map(open)).clone()
}

/// What is read anew for each game, the player's rules, `act` reads: the first time it is noted which pieces of files they are, and from then on they come with one question, also on another thread. One after the other they take a second.
#[cfg(not(target_family = "wasm"))]
pub fn rereading<T>(act: impl FnOnce() -> T) -> T {
    act()
}
#[cfg(target_family = "wasm")]
pub fn rereading<T>(act: impl FnOnce() -> T) -> T {
    let (isKnown, lists) = {
        let mut noted = NOTED.lock().expect("nobody fails with it in hand");
        noted.goesOn = noted.pieces.is_empty();
        (
            !noted.goesOn,
            [0, 1].map(|folder| {
                noted.pieces.iter().filter(|it| it.0 == folder).map(|(_, path, from, to)| format!("{from}\t{}\t{path}\n", to - from)).collect::<String>()
            }),
        )
    };
    let tell = |lists: [&str; 2]| {
        for (folder, pieces) in lists.into_iter().enumerate() {
            // SAFETY: the page only reads.
            unsafe { expect(folder as u32, pieces.as_ptr(), pieces.len()) }
        }
    };
    if isKnown {
        tell([&lists[0], &lists[1]])
    }
    let done = act();
    if isKnown {
        tell(["", ""])
    }
    NOTED.lock().expect("nobody fails with it in hand").goesOn = false;
    done
}
#[cfg(target_family = "wasm")]
struct Noted {
    goesOn: bool,
    /// Folder, path, from where and to where
    pieces: Vec<(u32, String, u64, u64)>,
}
#[cfg(target_family = "wasm")]
static NOTED: std::sync::Mutex<Noted> = std::sync::Mutex::new(Noted { goesOn: false, pieces: Vec::new() });

#[cfg(target_family = "wasm")]
struct PlayersFolder(u32);

#[cfg(target_family = "wasm")]
impl Disk for PlayersFolder {
    /// The page gives a line for each: folder or not, size, time, name.
    fn list(&self, path: &str) -> Vec<files::DiskEntry> {
        // SAFETY: the page only reads.
        let mut list = vec![0; unsafe { list_folder(self.0, path.as_ptr(), path.len()) }];
        // SAFETY: it has the size that the page has just said.
        unsafe { take(list.as_mut_ptr()) };
        let list = String::from_utf8(list).expect("the page writes UTF-8");
        let entry = |line: &str| {
            let mut parts = line.splitn(4, '\t');
            let mut next = || parts.next().unwrap_or_default();
            files::DiskEntry { isDirectory: next() == "1", size: next().parse().unwrap_or(0), time: next().parse().unwrap_or(0.0), name: next().into() }
        };
        list.lines().map(entry).collect()
    }

    fn read(&self, path: &str, offset: u64, buffer: &mut [u8]) -> usize {
        let mut noted = NOTED.lock().expect("nobody fails with it in hand");
        if noted.goesOn {
            let to = offset + buffer.len() as u64;
            match noted.pieces.last_mut() {
                Some((folder, last, _, end)) if *folder == self.0 && *last == path && *end == offset => *end = to,
                _ => noted.pieces.push((self.0, path.into(), offset, to)),
            }
        }
        drop(noted);
        // SAFETY: the page writes no more than the size of the buffer.
        unsafe { read_file(self.0, path.as_ptr(), path.len(), offset as f64, buffer.as_mut_ptr(), buffer.len()) }
    }
}
