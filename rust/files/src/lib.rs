/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! The files of the game: the player's folders, the archives in them and what the game writes. Nothing here asks the operating system: [`Disk`] does, natively a [`Folder`].
//!
//! Translated to Rust and changed: FileSystem.cpp, ArchiveFileSystem.cpp, ArchiveFile.cpp, Win32BIGFileSystem.cpp, Win32LocalFileSystem.cpp and what they ask of Windows (src/engine/disk.ts).
//!
//! Where a file is found: first what the game has written itself, then the player's folder, then the archives. These are opened in the order of their paths, compared in lower case (so `_` stands before the
//! letters), and the first one that has a file gives it, or the last one of a modification. Upper and lower case are the same everywhere. An archive is never read whole: only its table, and then each file by itself.

mod archive;
mod compression;
mod disk;
mod eac;
mod inflate;
mod lzhl;
mod mods;
mod path;
mod refpack;
pub use compression::*;
pub use disk::*;
pub use inflate::inflateRaw;
pub use mods::{withMods, withoutMods};
pub use path::*;
pub use refpack::REF_encode;

use archive::{Archived, archivedKey, readTable, searchStringMatches};
use std::collections::BTreeMap;
use std::sync::{Arc, Mutex, OnceLock};
use text::AsciiString;

/// What lies on the player's disk, by its key: see [`pathKey`].
#[derive(Clone)]
struct Node {
    disk: Arc<dyn Disk>,
    /// Below the folder that was mounted, as the disk spells it.
    path: Arc<str>,
    entry: DiskEntry,
}

/// What the game has written. A folder has no content.
#[derive(Clone)]
struct Stored {
    name: AsciiString,
    content: Option<Arc<[u8]>>,
    time: f64,
}

#[derive(Clone, Copy, Default, PartialEq, Eq, Debug)]
pub struct FileInfo {
    pub size: u64,
    /// As Windows counts: in 100 nanoseconds since 1601.
    pub timestamp: u64,
}

#[derive(Default)]
pub struct FileSystem {
    mounted: Vec<AsciiString>,
    local: BTreeMap<AsciiString, Node>,
    written: BTreeMap<AsciiString, Stored>,
    m_archiveFileMap: Vec<AsciiString>,
    /// So many of them are of the working directory, and those of the first game come behind them.
    own: usize,
    archived: BTreeMap<AsciiString, Archived>,
    m_fileExist: Mutex<BTreeMap<AsciiString, bool>>,
    m_language: OnceLock<AsciiString>,
}

/// A file from which one reads pieces, for as long as one likes.
#[derive(Clone)]
pub struct File {
    source: Source,
    start: u64,
    pub size: u64,
}
#[derive(Clone)]
enum Source {
    Disk(Arc<dyn Disk>, Arc<str>),
    Memory(Arc<[u8]>),
}
impl File {
    /// Fills the buffer from the place on, and says how much was there.
    pub fn read(&self, offset: u64, buffer: &mut [u8]) -> usize {
        let count = self.size.saturating_sub(offset).min(buffer.len() as u64) as usize;
        let buffer = &mut buffer[..count];
        match &self.source {
            _ if count == 0 => 0,
            Source::Disk(disk, path) => disk.read(path, self.start + offset, buffer),
            Source::Memory(bytes) => {
                buffer.copy_from_slice(&bytes[offset as usize..][..count]);
                count
            }
        }
    }
    pub fn readEntire(&self) -> Vec<u8> {
        let mut bytes = vec![0; self.size as usize];
        let count = self.read(0, &mut bytes);
        bytes.truncate(count);
        bytes
    }
}

impl FileSystem {
    /// The same files, and a folder more: [`FileSystem::mount`].
    pub fn with(&self, path: &[u8], disk: Arc<dyn Disk>) -> FileSystem {
        let mut files = FileSystem {
            mounted: self.mounted.clone(),
            local: self.local.clone(),
            written: self.written.clone(),
            m_archiveFileMap: self.m_archiveFileMap.clone(),
            own: self.own,
            archived: self.archived.clone(),
            m_fileExist: Mutex::default(),
            m_language: self.m_language.clone(),
        };
        files.mount(path, disk);
        files
    }
    /// Puts a folder of the player's where the game finds it: `""` is the working directory, in which every relative path begins, and any other path has a drive. A folder inside of another one hides what lies there.
    pub fn mount(&mut self, path: &[u8], disk: Arc<dyn Disk>) {
        let root = pathKey(path);
        let inside = |key: &[u8], root: &[u8]| key.starts_with(root) && matches!(key.get(root.len()), None | Some(b'\\'));
        self.local.retain(|key, _| !inside(key, &root));
        self.mounted.push(root.clone());
        let deeper: Vec<AsciiString> = self.mounted.iter().filter(|other| other.len() > root.len() && inside(other, &root)).cloned().collect();

        let mut folders = vec![(root, String::new())];
        while let Some((key, path)) = folders.pop() {
            let mut entries = disk.list(&path);
            // Of two names that differ only in upper and lower case, which Windows does not allow, the first one counts.
            entries.sort_by(|a, b| a.name.cmp(&b.name));
            for entry in entries {
                let mut key = key.clone();
                key.push(b'\\');
                key.append(&entry.name.as_bytes().to_ascii_lowercase());
                if self.local.contains_key(&key) || deeper.iter().any(|other| inside(&key, other)) {
                    continue;
                }
                let path = if path.is_empty() { entry.name.clone() } else { format!("{path}/{}", entry.name) };
                if entry.isDirectory {
                    folders.push((key.clone(), path.clone()));
                }
                self.local.insert(key, Node { disk: disk.clone(), path: path.into(), entry });
            }
        }
    }

    /// Opens the archives of the working directory, and then those of the first game, whose files Zero Hour needs.
    pub fn init(&mut self, installPath: &[u8]) {
        self.loadBigFilesFromDirectory(b"", b"*.big", false);
        self.own = self.m_archiveFileMap.len();
        if !installPath.is_empty() {
            self.loadBigFilesFromDirectory(installPath, b"*.big", false);
        }
    }

    /// A modification: its files stand before all others.
    pub fn loadMods(&mut self, modBIG: &[u8], modDir: &[u8]) {
        if !modBIG.is_empty() {
            self.openArchiveFile(modBIG, true);
        }
        if !modDir.is_empty() {
            self.loadBigFilesFromDirectory(modDir, b"*.big", true);
        }
    }

    /// All in the folder and in those below it.
    pub fn loadBigFilesFromDirectory(&mut self, dir: &[u8], fileMask: &[u8], overwrite: bool) -> bool {
        let mut found = BTreeMap::new();
        self.localFiles(dir, fileMask, true, &mut found);
        let mut actuallyAdded = false;
        for name in found.into_values() {
            // Some editions have this archive twice. GameEngine::init deletes the second one before it comes to this.
            if !name.eq_ignore_ascii_case(b"Data\\INI\\INIZH.big") {
                actuallyAdded |= self.openArchiveFile(&name, overwrite)
            }
        }
        actuallyAdded
    }

    /// False also for an archive whose table breaks off, as in the reference. Electronic Arts' code would read on past its end.
    fn openArchiveFile(&mut self, filename: &[u8], overwrite: bool) -> bool {
        let Some(entries) = self.openLocal(filename).and_then(|file| readTable(&file)) else { return false };
        let archive = self.m_archiveFileMap.len() as u32;
        self.m_archiveFileMap.push(filename.into());
        // Of two files of one name in the same archive the last one counts.
        for (key, offset, size) in entries {
            let new = Archived { archive, offset, size };
            self.archived
                .entry(key)
                .and_modify(|known| {
                    if overwrite || known.archive == archive {
                        *known = new
                    }
                })
                .or_insert(new);
        }
        true
    }

    fn archivedFile(&self, filename: &[u8]) -> Option<&Archived> {
        self.archived.get(&archivedKey(filename)?)
    }

    /// Only in the player's folders and in what the game has written.
    pub fn openLocal(&self, filename: &[u8]) -> Option<File> {
        let key = pathKey(filename);
        if let Some(stored) = self.written.get(&key) {
            let content = stored.content.clone()?;
            return Some(File { size: content.len() as u64, start: 0, source: Source::Memory(content) });
        }
        let node = self.local.get(&key).filter(|node| !node.entry.isDirectory)?;
        Some(File { source: Source::Disk(node.disk.clone(), node.path.clone()), start: 0, size: node.entry.size })
    }

    pub fn openFile(&self, filename: &[u8]) -> Option<File> {
        if filename.is_empty() {
            return None;
        }
        self.openLocal(filename).or_else(|| {
            let &Archived { archive, offset, size } = self.archivedFile(filename)?;
            let file = self.openLocal(&self.m_archiveFileMap[archive as usize])?;
            // What the archive promises and does not have is not there at all.
            (offset as u64 + size as u64 <= file.size).then_some(File { start: offset as u64, size: size as u64, ..file })
        })
    }

    /// All of a file.
    pub fn readFile(&self, filename: &[u8]) -> Option<Vec<u8>> {
        self.openFile(filename).map(|file| file.readEntire())
    }

    /// The first answer for a name stays, also when the file is made later.
    pub fn doesFileExist(&self, filename: &[u8]) -> bool {
        let there = || self.isLocal(filename) || self.archivedFile(filename).is_some();
        *self.m_fileExist.lock().unwrap().entry(filename.to_ascii_lowercase().into()).or_insert_with(there)
    }
    /// A file or folder on the disk, as things are now.
    pub fn isLocal(&self, filename: &[u8]) -> bool {
        let key = pathKey(filename);
        !filename.is_empty() && (self.written.contains_key(&key) || self.local.contains_key(&key) || self.mounted.contains(&key))
    }
    pub fn isDirectory(&self, path: &[u8]) -> bool {
        let key = pathKey(path);
        match self.written.get(&key) {
            Some(stored) => stored.content.is_none(),
            None => self.mounted.contains(&key) || self.local.get(&key).is_some_and(|node| node.entry.isDirectory),
        }
    }

    pub fn getFileInfo(&self, filename: &[u8]) -> Option<FileInfo> {
        let info = |size, time: f64| FileInfo { size, timestamp: (time.floor() as i64 + 11644473600000) as u64 * 10000 };
        let local = |filename: &[u8]| {
            let key = pathKey(filename);
            match self.written.get(&key) {
                Some(stored) => Some(info(stored.content.as_ref().map_or(0, |bytes| bytes.len() as u64), stored.time)),
                None => self.local.get(&key).map(|node| info(node.entry.size, node.entry.time)),
            }
        };
        local(filename).or_else(|| {
            let file = self.archivedFile(filename)?;
            Some(FileInfo { size: file.size as u64, ..local(&self.m_archiveFileMap[file.archive as usize]).unwrap_or_default() })
        })
    }

    /// The language of this copy, as the folder is called in which its texts and some of its models lie: `Data\German`. The original asks the registry, and here the files say it, in the page too (src/browser/page/mods.ts):
    /// whoever has another one beside the English has chosen that, and a mod may bring texts alone for one that is not there. Of the first game beside this one nobody asks: it may be in another language.
    pub fn GetRegistryLanguage(&self) -> &[u8] {
        self.m_language.get_or_init(|| {
            let isOwn = |path: &[u8]| self.openLocal(path).is_some() || self.archivedFile(path).is_some_and(|file| (file.archive as usize) < self.own);
            let texts = self.getFileListInDirectory(b"Data\\", b"generals.csf", true);
            let languages = texts.iter().filter(|path| isOwn(path)).map(|path| path.to_ascii_lowercase());
            let languages = languages.filter_map(|path| match path.split(|&c| c == b'\\').collect::<Vec<_>>()[..] {
                [_, language, _] => Some(language.to_vec()),
                _ => None,
            });
            let isWhole = |language: &Vec<u8>| isOwn(&[b"Data\\", &language[..], b"\\Language.ini"].concat());
            let (whole, other): (Vec<_>, Vec<_>) = languages.partition(isWhole);
            let of = |some: Vec<Vec<u8>>| some.iter().find(|language| *language != b"english").or(some.first()).cloned();
            of(whole).or_else(|| of(other)).map_or(b"english"[..].into(), |language| language[..].into())
        })
    }

    /// The files in a folder whose names match, such as `*.ini`, in the order of their paths in lower case. A name keeps the spelling of the place where it was found first. The archives look below the folder
    /// whatever `searchSubdirectories` says, as in the original.
    pub fn getFileListInDirectory(&self, directory: &[u8], searchName: &[u8], searchSubdirectories: bool) -> Vec<AsciiString> {
        let mut found = BTreeMap::new();
        self.localFiles(directory, searchName, searchSubdirectories, &mut found);

        let mut start = join(directory);
        if !start.is_empty() {
            start.push(b'\\')
        }
        let mut shown = AsciiString::from(directory);
        if !directory.is_empty() && !directory.ends_with(b"\\") {
            shown.push(b'\\')
        }
        for key in self.archived.range(start.clone()..).map(|(key, _)| key).take_while(|key| key.starts_with(&start)) {
            let name = &key[key.iter().rposition(|&c| c == b'\\').map_or(0, |at| at + 1)..];
            if searchStringMatches(name, searchName) {
                let mut full = shown.clone();
                full.append(&key[start.len()..]);
                found.entry(full.to_ascii_lowercase().into()).or_insert(full);
            }
        }
        found.into_values().collect()
    }

    /// FindFirstFile and FindNextFile. Below the folder it looks only into folders without a point in their names.
    fn localFiles(&self, directory: &[u8], searchName: &[u8], searchSubdirectories: bool, found: &mut BTreeMap<AsciiString, AsciiString>) {
        // The name may begin with a part of a path, and `directory` end in the middle of a name.
        let search = [directory, searchName].concat();
        let cut = search.iter().rposition(|&c| c == b'\\' || c == b'/').map_or(0, |at| at + 1);
        let (directory, pattern) = search.split_at(cut);
        let mut start = pathKey(directory);
        start.push(b'\\');

        let mut add = |key: &AsciiString, name: &[u8]| {
            let below = &key[start.len()..];
            let (folders, file) = below.split_at(below.iter().rposition(|&c| c == b'\\').map_or(0, |at| at + 1));
            if (folders.is_empty() || searchSubdirectories && !folders.contains(&b'.')) && fileMatches(file, pattern) {
                let mut full = AsciiString::from(directory);
                full.append(&name[name.len() - below.len()..]);
                found.entry(full.to_ascii_lowercase().into()).or_insert(full);
            }
        };
        let within = |key: &&AsciiString| key.starts_with(&start);
        for (key, node) in self.local.range(start.clone()..).take_while(|(key, _)| within(key)) {
            if !node.entry.isDirectory && self.written.get(key).is_none_or(|stored| stored.content.is_some()) {
                // The path below the mounted folder may be shorter than the one that is asked for.
                let mut name = key.clone();
                let from = name.len() - node.path.len();
                name.truncate(from);
                node.path.bytes().for_each(|c| name.push(if c == b'/' { b'\\' } else { c }));
                add(key, &name);
            }
        }
        for (key, stored) in self.written.range(start.clone()..).take_while(|(key, _)| within(key)) {
            if stored.content.is_some() {
                add(key, &stored.name);
            }
        }
    }

    // What the game writes. It hides a file of the same name in the player's folders, which are only read.

    /// Makes the folders above it too when they are missing. `time` is in milliseconds since 1970.
    pub fn writeFile(&mut self, name: &[u8], content: Vec<u8>, time: f64) {
        let full = normalizePath(name);
        self.createDirectory(parentPath(&full), time);
        let stored = self.written.entry(pathKey(name)).or_insert(Stored { name: full, content: None, time });
        stored.content = Some(content.into());
        stored.time = time;
    }
    pub fn createDirectory(&mut self, path: &[u8], time: f64) {
        let mut name = normalizePath(path);
        while !name.is_empty() && !self.written.contains_key(&pathKey(&name)) && !self.isDirectory(&name) {
            self.written.insert(pathKey(&name), Stored { name: name.clone(), content: None, time });
            name = parentPath(&name).into();
        }
    }
    /// Only what the game has written can go.
    pub fn deleteFile(&mut self, name: &[u8]) -> bool {
        self.written.remove(&pathKey(name)).is_some()
    }
}
