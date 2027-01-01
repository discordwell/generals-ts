use std::collections::BTreeMap;
use std::io::{Read, Seek, SeekFrom};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

/// A file or folder of the player.
#[derive(Clone, Debug)]
pub struct DiskEntry {
    pub name: String,
    pub isDirectory: bool,
    /// 0 for a folder
    pub size: u64,
    /// The last change, in milliseconds since 1970.
    pub time: f64,
}

/// A folder on the player's disk. A path begins in this folder, is `""` for the folder itself, and has / between its names, which are spelled as `list` gives them. The files stay as they are while the game runs.
pub trait Disk: Send + Sync {
    /// The files and folders that lie in the folder itself, in any order.
    fn list(&self, path: &str) -> Vec<DiskEntry>;
    /// Fills the buffer with what stands in the file from `offset` on, and says how much that was.
    fn read(&self, path: &str, offset: u64, buffer: &mut [u8]) -> usize;
}

/// A folder of this machine. What was read once stays open.
pub struct Folder {
    root: PathBuf,
    open: Mutex<BTreeMap<String, Arc<Mutex<std::fs::File>>>>,
}
impl Folder {
    pub fn new(root: impl Into<PathBuf>) -> Arc<Self> {
        Arc::new(Folder { root: root.into(), open: Default::default() })
    }
}
impl Disk for Folder {
    fn list(&self, path: &str) -> Vec<DiskEntry> {
        let Ok(entries) = std::fs::read_dir(self.root.join(path)) else { return Vec::new() };
        entries
            .filter_map(|entry| {
                let entry = entry.ok()?;
                // macOS writes a file of its own beside each one on a foreign disk: src/browser/page/folders.ts leaves them out too.
                let name = entry.file_name().into_string().ok().filter(|name| !name.starts_with("._"))?;
                // Through a link to what it leads to.
                let data = std::fs::metadata(entry.path()).ok()?;
                let time = data.modified().ok().and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok());
                let size = if data.is_file() { data.len() } else { 0 };
                Some(DiskEntry { name, isDirectory: data.is_dir(), size, time: time.map_or(0.0, |time| time.as_nanos() as f64 / 1e6) })
            })
            .collect()
    }

    fn read(&self, path: &str, offset: u64, buffer: &mut [u8]) -> usize {
        let known = self.open.lock().unwrap().get(path).cloned();
        let file = match known {
            Some(file) => file,
            None => {
                let Ok(file) = std::fs::File::open(self.root.join(path)) else { return 0 };
                self.open.lock().unwrap().entry(path.into()).or_insert(Arc::new(Mutex::new(file))).clone()
            }
        };
        let mut file = file.lock().unwrap();
        if file.seek(SeekFrom::Start(offset)).is_err() {
            return 0;
        }
        let mut count = 0;
        while count < buffer.len() {
            match file.read(&mut buffer[count..]) {
                Ok(0) | Err(_) => break,
                Ok(more) => count += more,
            }
        }
        count
    }
}

/// The player's folder with more maps in its folder of maps: a folder for each, as in maps/ of this repository. They stand in the place of his own with the same names.
pub fn withMaps(folder: Arc<dyn Disk>, maps: Arc<dyn Disk>) -> Arc<dyn Disk> {
    let own = folder.list("").into_iter().find(|entry| entry.isDirectory && entry.name.eq_ignore_ascii_case("maps"));
    Arc::new(WithMaps {
        place: own.map_or("Maps".into(), |entry| entry.name),
        names: maps.list("").into_iter().map(|entry| entry.name).collect(),
        folder,
        maps,
    })
}
struct WithMaps {
    folder: Arc<dyn Disk>,
    maps: Arc<dyn Disk>,
    /// How its folder of maps is spelled, and which there are beside its own
    place: String,
    names: Vec<String>,
}
impl WithMaps {
    fn isMore(&self, name: &str) -> bool {
        self.names.iter().any(|more| more.eq_ignore_ascii_case(name))
    }
    /// What lies in one of them
    fn inside<'a>(&self, path: &'a str) -> Option<&'a str> {
        path.strip_prefix(&self.place)?.strip_prefix('/').filter(|rest| self.isMore(rest.split('/').next().unwrap_or_default()))
    }
}
impl Disk for WithMaps {
    fn list(&self, path: &str) -> Vec<DiskEntry> {
        if let Some(inside) = self.inside(path) {
            return self.maps.list(inside);
        }
        let mut all = self.folder.list(path);
        if path == self.place {
            all.retain(|entry| !self.isMore(&entry.name));
            all.extend(self.maps.list(""))
        } else if path.is_empty() && !all.iter().any(|entry| entry.name == self.place) {
            all.push(DiskEntry { name: self.place.clone(), isDirectory: true, size: 0, time: 0.0 })
        }
        all
    }
    fn read(&self, path: &str, offset: u64, buffer: &mut [u8]) -> usize {
        match self.inside(path) {
            Some(inside) => self.maps.read(inside, offset, buffer),
            None => self.folder.read(path, offset, buffer),
        }
    }
}
