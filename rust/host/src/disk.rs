//! Where a match is written down: a folder of this machine, or in a page a folder in its memory. There everything that happens to it goes to the relay too, which keeps it for the page that takes over when this one is gone (docs/hosted.md, "The computer of a player").

#[cfg(not(target_family = "wasm"))]
mod own {
    use std::io::{Result, Write};
    use std::path::Path;

    pub use std::fs::{create_dir_all, read, remove_file, rename, write};

    /// One that grows at its end
    pub struct File(std::fs::File);
    impl File {
        pub fn open(path: &Path) -> Result<File> {
            Ok(File(std::fs::OpenOptions::new().create(true).append(true).open(path)?))
        }
        pub fn add(&mut self, bytes: &[u8]) -> Result<()> {
            self.0.write_all(bytes)
        }
        pub fn cut(&mut self, size: u64) -> Result<()> {
            self.0.set_len(size)
        }
    }
    pub fn exists(path: &Path) -> bool {
        path.exists()
    }
    /// What lies in this folder
    pub fn names(folder: &Path) -> Result<Vec<String>> {
        Ok(std::fs::read_dir(folder)?.flatten().filter_map(|it| it.file_name().into_string().ok()).collect())
    }
    /// Nobody else has anything of it here.
    pub fn goesBack(_: &Path, _: u32) {}
    /// Nothing here has to be small.
    pub fn begins(_: impl FnOnce() -> Vec<u8>) {}
    /// With all that is in it. Without an error when there is none.
    pub fn remove(folder: &Path) -> Result<()> {
        match std::fs::remove_dir_all(folder) {
            Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err(error),
            _ => Ok(()),
        }
    }
}

#[cfg(target_family = "wasm")]
mod own {
    use crate::shrink::{shrink, unshrink};
    use std::collections::BTreeMap;
    use std::io::{ErrorKind, Result};
    use std::path::{Path, PathBuf};
    use std::sync::{Arc, Mutex, MutexGuard};

    #[derive(Clone)]
    enum Kept {
        Whole(Arc<Vec<u8>>),
        /// A state without what the first one of this match has too
        Less(Arc<Vec<u8>>),
    }
    #[derive(Default)]
    struct Files {
        all: BTreeMap<PathBuf, Kept>,
        first: Arc<Vec<u8>>,
    }
    static FILES: Mutex<Option<Files>> = Mutex::new(None);

    fn with<T>(act: impl FnOnce(&mut Files) -> T) -> T {
        let mut files: MutexGuard<'static, Option<Files>> = FILES.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        act(files.get_or_insert_default())
    }
    fn nameOf(path: &Path) -> String {
        path.file_name().map(|it| it.to_string_lossy().into_owned()).unwrap_or_default()
    }
    fn isState(path: &Path) -> bool {
        nameOf(path).starts_with("state-")
    }
    /// What the page hands on to the relay: the word, the name of the file and what it gets. DISK in src/net/pagehost.ts
    fn tell(word: u8, path: &Path, bytes: &[u8]) {
        let name = nameOf(path);
        page::say("disk", &[&[word, name.len() as u8], name.as_bytes(), bytes].concat())
    }
    const WRITE: u8 = 0;
    const ADD: u8 = 1;
    const CUT: u8 = 2;
    const REMOVE: u8 = 3;
    const ALL: u8 = 4;
    const BACK: u8 = 5;

    /// A match has made its first step. All states behind it are kept without what this one has too.
    pub fn begins(state: impl FnOnce() -> Vec<u8>) {
        let state = Arc::new(state());
        with(|files| files.first = state)
    }
    /// What the relay has kept of it, before the match goes on here
    pub fn put(path: PathBuf, bytes: Vec<u8>) {
        let bytes = Arc::new(bytes);
        let kept = if isState(&path) { Kept::Less(bytes) } else { Kept::Whole(bytes) };
        with(|files| files.all.insert(path, kept));
    }
    /// Once more all that is there, for a relay that has nothing any more
    pub fn tellAll() {
        let all = with(|files| files.all.clone());
        for (path, kept) in all.iter().filter(|(path, _)| nameOf(path) != "new") {
            let (Kept::Whole(bytes) | Kept::Less(bytes)) = kept;
            tell(WRITE, path, bytes)
        }
    }
    /// The match in this folder goes on from before this step. The relay has states of what has been since then from the page that plays along too, which this one knows nothing of, and that page would go on with what has been.
    pub fn goesBack(folder: &Path, step: u32) {
        tell(BACK, &folder.join("match"), &step.to_le_bytes())
    }
    fn change(path: &Path, act: impl FnOnce(&mut Vec<u8>)) {
        with(|files| {
            if let Kept::Whole(bytes) = files.all.entry(path.into()).or_insert_with(|| Kept::Whole(Arc::default())) {
                act(Arc::make_mut(bytes))
            }
        })
    }

    pub struct File(PathBuf);
    impl File {
        pub fn open(path: &Path) -> Result<File> {
            change(path, |_| {});
            Ok(File(path.into()))
        }
        pub fn add(&mut self, bytes: &[u8]) -> Result<()> {
            change(&self.0, |all| all.extend_from_slice(bytes));
            tell(ADD, &self.0, bytes);
            Ok(())
        }
        pub fn cut(&mut self, size: u64) -> Result<()> {
            change(&self.0, |all| all.truncate(size as usize));
            tell(CUT, &self.0, &(size as u32).to_le_bytes());
            Ok(())
        }
    }
    pub fn create_dir_all(_: &Path) -> Result<()> {
        Ok(())
    }
    pub fn exists(path: &Path) -> bool {
        with(|files| files.all.contains_key(path))
    }
    pub fn read(path: impl AsRef<Path>) -> Result<Vec<u8>> {
        let (kept, first) = with(|files| (files.all.get(path.as_ref()).cloned(), files.first.clone()));
        match kept.ok_or(ErrorKind::NotFound)? {
            Kept::Whole(bytes) => Ok(bytes.to_vec()),
            Kept::Less(bytes) => unshrink(&first, &bytes).ok_or(ErrorKind::InvalidData.into()),
        }
    }
    /// A state is written under another name first (`Log::writeState`), and nobody else hears of that.
    pub fn write(path: impl AsRef<Path>, bytes: impl Into<Vec<u8>>) -> Result<()> {
        let bytes = Arc::new(bytes.into());
        with(|files| files.all.insert(path.as_ref().into(), Kept::Whole(bytes)));
        Ok(())
    }
    pub fn rename(from: impl AsRef<Path>, to: impl AsRef<Path>) -> Result<()> {
        let (from, to) = (from.as_ref(), to.as_ref());
        let (kept, first) = with(|files| (files.all.remove(from), files.first.clone()));
        let Some(Kept::Whole(mut bytes)) = kept else { return Err(ErrorKind::NotFound.into()) };
        if isState(to) {
            bytes = Arc::new(shrink(&first, &bytes))
        }
        tell(WRITE, to, &bytes);
        with(|files| files.all.insert(to.into(), if isState(to) { Kept::Less(bytes) } else { Kept::Whole(bytes) }));
        Ok(())
    }
    pub fn remove_file(path: impl AsRef<Path>) -> Result<()> {
        tell(REMOVE, path.as_ref(), &[]);
        with(|files| files.all.remove(path.as_ref())).map(|_| ()).ok_or(ErrorKind::NotFound.into())
    }
    pub fn names(folder: &Path) -> Result<Vec<String>> {
        Ok(with(|files| files.all.keys().filter(|it| it.parent() == Some(folder)).map(|it| nameOf(it)).collect()))
    }
    pub fn remove(folder: &Path) -> Result<()> {
        with(|files| files.all.retain(|path, _| !path.starts_with(folder)));
        tell(ALL, folder, &[]);
        Ok(())
    }
}

pub use own::*;
