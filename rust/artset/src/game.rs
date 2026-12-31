//! The player's files, and the pictures in them.

use enlarge::make::Picture;
use files::{FileSystem, Folder};
use formats::dds::{DDSFile, WW3DFormat, decodeDXT};
use formats::tga::{Targa, TargaOptions};
use std::sync::Arc;

pub struct Game {
    pub files: Arc<FileSystem>,
}

/// What the program says of a file that holds a picture
pub struct Source {
    pub sum: u64,
    /// As a word: dxt1, dxt3, dxt5, tga8, tga16, tga24, tga32
    pub format: &'static str,
    pub picture: Picture,
}

/// FNV-1a of 64 bits, by bytes: under this number a picture lies in the set.
pub fn checksum(bytes: &[u8]) -> u64 {
    bytes.iter().fold(0xcbf2_9ce4_8422_2325, |sum, &byte| (sum ^ byte as u64).wrapping_mul(0x0100_0000_01b3))
}

impl Game {
    /// The folder of Zero Hour with the first game in ZH_Generals, or that of the first game alone
    pub fn open(folder: &str) -> Game {
        let mut files = FileSystem::default();
        files.mount(b"", Folder::new(folder));
        let first = format!("{folder}/ZH_Generals");
        if std::path::Path::new(&first).is_dir() {
            files.mount(b"C:\\Generals\\", Folder::new(first));
            files.init(b"C:\\Generals\\");
        } else {
            files.init(b"");
        }
        Game { files: Arc::new(files) }
    }

    /// As the game looks for it: first in the player's language, and packed ones before others. The ground has a folder of its own.
    pub fn read(&self, stem: &str) -> Option<(Vec<u8>, bool)> {
        if stem.contains('\\') {
            return self.files.readFile(format!("{stem}.tga").as_bytes()).map(|file| (file, false));
        }
        ["dds", "tga"].iter().find_map(|end| {
            let folders = ["Data\\English\\Art\\Textures\\", "Art\\Textures\\", "Art\\Terrain\\", "Data\\English\\"];
            folders.iter().find_map(|folder| self.files.readFile(format!("{folder}{stem}.{end}").as_bytes())).map(|file| (file, *end == "dds"))
        })
    }

    pub fn picture(&self, stem: &str) -> Option<Source> {
        let (file, is_packed) = self.read(stem)?;
        let sum = checksum(&file);
        if is_packed {
            let dds = DDSFile::new(&file, 0)?;
            let (width, height) = (dds.Get_Width(0) as usize, dds.Get_Height(0) as usize);
            let format = match dds.Format {
                WW3DFormat::WW3D_FORMAT_DXT1 => "dxt1",
                WW3DFormat::WW3D_FORMAT_DXT2 | WW3DFormat::WW3D_FORMAT_DXT3 => "dxt3",
                WW3DFormat::WW3D_FORMAT_DXT4 | WW3DFormat::WW3D_FORMAT_DXT5 => "dxt5",
                _ => return None,
            };
            let points = decodeDXT(dds.Get_Memory_Pointer(0, 0), width, height, dds.Format).as_chunks::<4>().0.to_vec();
            return Some(Source { sum, format, picture: Picture { width, height, points } });
        }
        let targa = Targa::Load(&file, TargaOptions { flip: true, ..Default::default() }).ok()?;
        let (format, points): (_, Vec<[u8; 4]>) = match targa.Header.BytesPerPixel() {
            1 => ("tga8", targa.Image.iter().map(|&grey| [grey, grey, grey, 255]).collect()),
            2 => {
                let part = |word: u16, shift: u32| ((word >> shift & 31) as u32 * 255 / 31) as u8;
                let points = targa.Image.as_chunks::<2>().0.iter().map(|&two| u16::from_le_bytes(two));
                ("tga16", points.map(|word| [part(word, 10), part(word, 5), part(word, 0), if word >> 15 != 0 { 255 } else { 0 }]).collect())
            }
            3 => ("tga24", targa.Image.as_chunks::<3>().0.iter().map(|&[b, g, r]| [r, g, b, 255]).collect()),
            _ => ("tga32", targa.Image.as_chunks::<4>().0.iter().map(|&[b, g, r, a]| [r, g, b, a]).collect()),
        };
        Some(Source { sum, format, picture: Picture { width: targa.Header.Width as usize, height: targa.Header.Height as usize, points } })
    }
}
