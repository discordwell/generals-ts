//! A map of the host's own: its folder as a ZIP archive, as his page packs it for the others (src/browser/page/ownmap.ts). It comes from a stranger, so nothing in it is believed, and the rules read no more of it than the map and what it changes of them.

use files::{Disk, DiskEntry, inflateRaw};
use std::sync::Arc;

/// Bytes of it, unpacked
const LARGEST: usize = 64 << 20;
const MOST: usize = 200;
/// A file that is not there must not be looked for among those of the game.
const NEEDED: [&str; 2] = ["map.ini", "solo.ini"];

pub struct OwnMap(Vec<(String, Vec<u8>)>);

fn short(bytes: &[u8], at: usize) -> Option<usize> {
    Some(u16::from_le_bytes(bytes.get(at..at + 2)?.try_into().ok()?).into())
}
fn long(bytes: &[u8], at: usize) -> Option<usize> {
    Some(u32::from_le_bytes(bytes.get(at..at + 4)?.try_into().ok()?) as usize)
}
impl OwnMap {
    /// None when it is damaged or too large, or lacks the map.
    pub fn unpack(archive: &[u8]) -> Option<OwnMap> {
        let end = (0..archive.len().checked_sub(21)?).rev().find(|at| archive[*at..].starts_with(b"PK\x05\x06"))?;
        let (mut left, mut files) = (LARGEST, Vec::new());
        let mut at = long(archive, end + 16)?;
        for _ in 0..short(archive, end + 10).filter(|count| *count <= MOST)? {
            let entry = archive.get(at..end).filter(|it| it.starts_with(b"PK\x01\x02"))?;
            let (method, packed, size, name) = (short(entry, 10)?, long(entry, 20)?, long(entry, 24)?, short(entry, 28)?);
            let (local, name) = (long(entry, 42)?, String::from_utf8_lossy(entry.get(46..46 + name)?).into_owned());
            at += 46 + short(entry, 28)? + short(entry, 30)? + short(entry, 32)?;
            let isOfRules = name.to_ascii_lowercase().ends_with(".map") || NEEDED.iter().any(|it| name.eq_ignore_ascii_case(it));
            if !isOfRules || name.starts_with('.') || name.contains(['/', '\\']) {
                continue;
            }
            let start = local + 30 + short(archive, local + 26)? + short(archive, local + 28)?;
            let content = archive.get(start..start.checked_add(packed)?)?;
            left = left.checked_sub(size)?;
            let content = match method {
                0 => content.to_vec(),
                8 => inflateRaw(content, size)?,
                _ => return None,
            };
            if content.len() != size {
                return None;
            }
            files.push((name, content))
        }
        for name in NEEDED {
            if !files.iter().any(|(other, _)| other.eq_ignore_ascii_case(name)) {
                files.push((name.into(), Vec::new()))
            }
        }
        files.iter().any(|(name, _)| name.to_ascii_lowercase().ends_with(".map")).then_some(OwnMap(files))
    }
    /// The folder in which the rules look for it, from the line of settings. Only the last part of its path counts there too.
    pub fn folder(settings: &str) -> Option<String> {
        let map = settings.split(';').find_map(|pair| pair.strip_prefix("M="))?;
        let name = map.get(2..)?.rsplit(['/', '\\']).find(|word| !word.is_empty())?;
        (!name.starts_with('.')).then(|| format!("Maps\\{name}"))
    }
    /// The player's folder with this map among his own, for whoever reads a whole folder
    pub fn beside(self, folder: Arc<dyn Disk>, settings: &str) -> Option<Arc<dyn Disk>> {
        let name = OwnMap::folder(settings)?.strip_prefix("Maps\\")?.to_string();
        Some(files::withMaps(folder, Arc::new(Alone { name, map: self })))
    }
}
/// A folder of maps in which this one alone lies
struct Alone {
    name: String,
    map: OwnMap,
}
impl Disk for Alone {
    fn list(&self, path: &str) -> Vec<DiskEntry> {
        match path {
            "" => vec![DiskEntry { name: self.name.clone(), isDirectory: true, size: 0, time: 0.0 }],
            _ if path == self.name => self.map.list(""),
            _ => Vec::new(),
        }
    }
    fn read(&self, path: &str, offset: u64, buffer: &mut [u8]) -> usize {
        path.strip_prefix(&self.name).and_then(|rest| rest.strip_prefix('/')).map_or(0, |file| self.map.read(file, offset, buffer))
    }
}
impl Disk for OwnMap {
    fn list(&self, path: &str) -> Vec<DiskEntry> {
        let entry = |(name, bytes): &(String, Vec<u8>)| DiskEntry { name: name.clone(), isDirectory: false, size: bytes.len() as u64, time: 0.0 };
        if path.is_empty() { self.0.iter().map(entry).collect() } else { Vec::new() }
    }
    fn read(&self, path: &str, offset: u64, buffer: &mut [u8]) -> usize {
        let file = self.0.iter().find(|(name, _)| name == path).and_then(|(_, bytes)| bytes.get(offset as usize..)).unwrap_or_default();
        let count = file.len().min(buffer.len());
        buffer[..count].copy_from_slice(&file[..count]);
        count
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// test/machines.test.ts packs it: X.map with 300 times the letter m, and a picture.
    fn packed() -> Vec<u8> {
        let hex = include_str!("ownmap.txt").trim();
        (0..hex.len() / 2).map(|i| u8::from_str_radix(&hex[2 * i..2 * i + 2], 16).expect("hexadecimal digits")).collect()
    }
    #[test]
    fn it_comes_out_as_the_page_has_packed_it_and_without_pictures() {
        let map = OwnMap::unpack(&packed()).expect("a map");
        assert_eq!(map.0, [("X.map".to_string(), vec![b'm'; 300]), ("map.ini".into(), vec![]), ("solo.ini".into(), vec![])]);
        let mut piece = [0; 8];
        assert_eq!(map.read("x", 0, &mut piece), 0);
        assert_eq!((map.read("X.map", 295, &mut piece), &piece), (5, b"mmmmm\0\0\0"));
        assert_eq!(OwnMap::folder("US=1;M=07userdata/Maps/X;SD=1;").as_deref(), Some("Maps\\X"));
        assert_eq!(OwnMap::folder("US=1;M=07maps/..;SD=1;"), None)
    }
    #[test]
    fn it_lies_among_the_maps_of_the_player() {
        let own: Arc<dyn Disk> = Arc::new(OwnMap(vec![("game.dat".into(), vec![1])]));
        let all = OwnMap::unpack(&packed()).and_then(|map| map.beside(own, "US=1;M=07userdata/Maps/X;SD=1;")).expect("a folder");
        let names = |path: &str| all.list(path).into_iter().map(|it| it.name).collect::<Vec<_>>();
        assert_eq!(
            (names(""), names("Maps"), names("Maps/X")),
            (vec!["game.dat".into(), "Maps".into()], vec!["X".into()], vec!["X.map".into(), "map.ini".into(), "solo.ini".into()])
        );
        let mut piece = [0; 2];
        assert_eq!((all.read("Maps/X/X.map", 298, &mut piece), piece), (2, *b"mm"));
        assert_eq!((all.read("game.dat", 0, &mut piece), all.read("Maps/XX.map", 0, &mut piece)), (1, 0))
    }
    #[test]
    fn nothing_of_a_damaged_one_is_believed() {
        let whole = packed();
        for cut in 0..whole.len() {
            assert!(OwnMap::unpack(&whole[..cut]).is_none())
        }
        for at in 0..whole.len() {
            for bit in 0..8 {
                let mut other = whole.clone();
                other[at] ^= 1 << bit;
                // It ends, and takes no more memory than it may.
                if let Some(map) = OwnMap::unpack(&other) {
                    assert!(map.0.iter().map(|(_, bytes)| bytes.len()).sum::<usize>() <= LARGEST)
                }
            }
        }
    }
}
