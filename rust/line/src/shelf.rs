use files::{Disk, DiskEntry};

/// A folder that is only in memory, with files by their names and no folders in it
pub struct Shelf(pub Vec<(Vec<u8>, Vec<u8>)>);
impl Disk for Shelf {
    fn list(&self, path: &str) -> Vec<DiskEntry> {
        let entry = |(name, bytes): &(Vec<u8>, Vec<u8>)| DiskEntry { name: text::shown(name), isDirectory: false, size: bytes.len() as u64, time: 0.0 };
        if path.is_empty() { self.0.iter().map(entry).collect() } else { Vec::new() }
    }
    fn read(&self, path: &str, offset: u64, buffer: &mut [u8]) -> usize {
        let file = self.0.iter().find(|(name, _)| text::shown(name) == path).and_then(|(_, bytes)| bytes.get(offset as usize..));
        let count = file.map_or(0, |rest| rest.len().min(buffer.len()));
        buffer[..count].copy_from_slice(&file.unwrap_or_default()[..count]);
        count
    }
}
