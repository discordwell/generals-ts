//! What the engine asks of the page. The other side is src/rust/page.ts, which knows the same names. Every thread may do so.

/// Tells the page something. The kinds, and what stands in them, are in src/rust/page.ts. Natively it is printed.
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
}

/// The folder of a game that the player has chosen: 0 of the game that is played, 1 of Generals beside Zero Hour.
#[cfg(target_family = "wasm")]
pub struct PlayersFolder(pub u32);

#[cfg(target_family = "wasm")]
impl files::Disk for PlayersFolder {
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
