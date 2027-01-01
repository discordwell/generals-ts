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
            return folder;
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
        // SAFETY: the page writes no more than the size of the buffer.
        unsafe { read_file(self.0, path.as_ptr(), path.len(), offset as f64, buffer.as_mut_ptr(), buffer.len()) }
    }
}
