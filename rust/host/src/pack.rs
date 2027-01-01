//! What of the game's files the rules read, and nothing that is only seen, heard or read by people: this is all that a rented machine gets. Models become what the rules ask of them, where their bones are and how they move, and how wide a bridge is:
//! no face and no picture is left. `host same` plays a match with both and holds them against each other.

use files::FileSystem;
use formats::chunkio::{Chunk, Chunks};
use formats::w3d::W3dPrototype;
use formats::w3d_file::*;
use std::collections::BTreeMap;
use std::path::Path;

/// Where it may lie, and how its name ends
const KINDS: [(&str, &str); 6] =
    [("Data\\INI\\", "*.ini"), ("Data\\Scripts\\", "*.scb"), ("Maps\\", "*.map"), ("Maps\\", "*.ini"), ("Art\\W3D\\", "*.w3d"), ("Data\\", "*.w3d")];

/// A chunk as it lies in a file
fn chunk(id: u32, isHolder: bool, data: &[u8]) -> Vec<u8> {
    let size = data.len() as u32 | (isHolder as u32) << 31;
    [&id.to_le_bytes()[..], &size.to_le_bytes(), data].concat()
}
/// `Rules::bridgeSides` asks for the points of this one.
fn isSideOfBridge(mesh: &Chunk) -> bool {
    W3dPrototype::Load_W3D(mesh).is_some_and(|part| part.Get_Name().to_ascii_uppercase().windows(12).any(|name| name == b".BRIDGE_LEFT"))
}
/// Whatever is no bone and no motion is only a name. What `rules::Bones` makes of both is the same.
pub fn bonesOf(model: &[u8]) -> Vec<u8> {
    let one = |it: Chunk| match it.id {
        W3D_CHUNK_HIERARCHY | W3D_CHUNK_ANIMATION | W3D_CHUNK_COMPRESSED_ANIMATION | W3D_CHUNK_HLOD => Some(chunk(it.id, true, it.data)),
        W3D_CHUNK_MESH if isSideOfBridge(&it) => {
            let parts = it.chunks().filter(|part| [W3D_CHUNK_MESH_HEADER3, W3D_CHUNK_VERTICES].contains(&part.id));
            Some(chunk(it.id, true, &parts.flat_map(|part| chunk(part.id, false, part.data)).collect::<Vec<_>>()))
        }
        _ => {
            let part = W3dPrototype::Load_W3D(&it)?;
            let mut nothing = [0; 48];
            let name = part.Get_Name();
            let length = name.len().min(31);
            nothing[16..16 + length].copy_from_slice(&name[..length]);
            Some(chunk(W3D_CHUNK_NULL_OBJECT, false, &nothing))
        }
    };
    Chunks(model).filter_map(one).flatten().collect()
}

/// Gives how many files there are of each kind, and their bytes.
pub fn pack(files: &FileSystem, to: &Path) -> Result<BTreeMap<String, (usize, usize)>, String> {
    let mut counts = BTreeMap::<String, (usize, usize)>::new();
    let mut write = |name: &[u8], bytes: &[u8]| {
        let name = text::shown(name).replace('\\', "/");
        let path = to.join(&name);
        let error = |error: std::io::Error| format!("{}: {error}", path.display());
        std::fs::create_dir_all(path.parent().unwrap_or(to)).map_err(error)?;
        std::fs::write(&path, bytes).map_err(error)?;
        let (count, size) = counts.entry(name.rsplit('.').next().unwrap_or("").to_lowercase()).or_default();
        *count += 1;
        *size += bytes.len();
        Ok::<(), String>(())
    };
    for (folder, pattern) in KINDS {
        for name in files.getFileListInDirectory(folder.as_bytes(), pattern.as_bytes(), true) {
            let Some(bytes) = files.readFile(&name) else { continue };
            write(&name, if pattern == "*.w3d" { bonesOf(&bytes) } else { bytes }.as_slice())?
        }
    }
    // By the place of its texts the engine knows the language of a copy, and where the models of that language lie.
    let language = text::shown(files.GetRegistryLanguage());
    write(format!("Data\\{language}\\generals.csf").as_bytes(), b"")?;
    write(format!("Data\\{language}\\Language.ini").as_bytes(), b"")?;
    Ok(counts)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn of_a_model_only_its_bones_and_the_names_of_its_parts_are_left() {
        let bones = chunk(W3D_CHUNK_HIERARCHY, true, &chunk(0x101, false, b"bones"));
        let mut ball = [0; 48];
        ball[16..20].copy_from_slice(b"BALL");
        let part = chunk(W3D_CHUNK_NULL_OBJECT, false, &ball);
        let model = [&bones[..], &chunk(0x1234, false, b"something that nobody knows"), &part].concat();
        assert_eq!(bonesOf(&model), [bones, part].concat());
        assert_eq!(bonesOf(b"nonsense"), b"")
    }
}
