//! Says a checksum of each model, animation and picture in the player's files: assets FOLDER [NAME], with a name all words of that model. tools/draw/models.ts compares.

use assets::{Assets, Wanted};
use files::{FileSystem, Folder};
use std::sync::Arc;

/// FNV, by words
fn checksum(words: impl IntoIterator<Item = u32>) -> u32 {
    words.into_iter().fold(0x811c_9dc5, |sum, word| (sum ^ word).wrapping_mul(0x0100_0193).rotate_left(5))
}
fn of_name(name: &[u8]) -> u32 {
    checksum(name.iter().map(|&c| c as u32))
}

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    let [folder, ..] = &words[..] else {
        eprintln!("usage: assets FOLDER [NAME]");
        std::process::exit(2);
    };
    let mut files = FileSystem::default();
    files.mount(b"", Folder::new(folder));
    files.mount(b"C:\\Generals\\", Folder::new(format!("{folder}/ZH_Generals")));
    files.init(b"C:\\Generals\\");
    let names: Vec<Vec<u8>> = files
        .getFileListInDirectory(b"Art\\W3D\\", b"*.w3d", false)
        .iter()
        .map(|path| path.rsplit(|&c| c == b'\\' || c == b'/').next().unwrap().to_ascii_lowercase())
        .collect();
    let mut assets = Assets::new(Arc::new(files), "english");
    let shown = |name: &[u8]| String::from_utf8_lossy(name).into_owned();
    for name in names {
        let name = &name[..name.len() - 4];
        if words.get(1).is_some_and(|wanted| wanted.as_bytes() != name) {
            continue;
        }
        let Some(mut loaded) = assets.model(name, Wanted::default()) else { continue };
        for part in loaded.parts.meshes.iter_mut().flat_map(|mesh| &mut mesh.passes).flat_map(|pass| &mut pass.parts) {
            [part.texture, part.detail] = [part.texture, part.detail].map(|number| if number == 0 { 0 } else { of_name(assets.skin_name(number)) });
        }
        let all = loaded.parts.write();
        if words.len() > 1 {
            all.iter().for_each(|word| println!("{word:08x}"));
        } else {
            println!("model {} {:08x} {:08x}", shown(name), checksum(all.iter().copied()), loaded.hidden);
        }
    }
    let animations: Vec<(Vec<u8>, Vec<u8>)> = assets.animations().map(|(name, bones)| (name.to_vec(), bones.to_vec())).collect();
    for (name, bones) in animations.iter().filter(|_| words.len() == 1) {
        if let Some((poses, _)) = assets.animation_of(bones, name) {
            println!("animation {} {:08x}", shown(name), checksum(draw::format::words(&poses).iter().copied()));
        }
    }
    for (number, picture) in assets.take_skins(&[0, 0x00ff_4020, 0x0020_60ff], false).iter().filter(|_| words.len() == 1) {
        let head = &picture.head;
        let form = [head.width, head.height, head.levels, head.layers, head.internal, head.min_filter, head.mag_filter, head.wrap[0], head.wrap[1]];
        println!("skin {} {:08x} {form:?}", shown(assets.skin_name(*number)), checksum(picture.bytes.iter().map(|&byte| byte as u32)));
    }
}
