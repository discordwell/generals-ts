//! Folders and archives made up here.
use files::{Disk, DiskEntry, FileSystem};
use std::sync::Arc;

/// Files in memory, by their paths.
struct Shelf(Vec<(&'static str, Vec<u8>)>);
impl Disk for Shelf {
    fn list(&self, path: &str) -> Vec<DiskEntry> {
        let start = if path.is_empty() { String::new() } else { format!("{path}/") };
        let mut found: Vec<DiskEntry> = Vec::new();
        for (name, bytes) in &self.0 {
            let Some(rest) = name.strip_prefix(&start) else { continue };
            let (name, isDirectory) = rest.split_once('/').map_or((rest, false), |(folder, _)| (folder, true));
            if !found.iter().any(|entry| entry.name == name) {
                found.push(DiskEntry { name: name.into(), isDirectory, size: if isDirectory { 0 } else { bytes.len() as u64 }, time: 1000.0 });
            }
        }
        found
    }
    fn read(&self, path: &str, offset: u64, buffer: &mut [u8]) -> usize {
        let bytes = &self.0.iter().find(|(name, _)| *name == path).unwrap().1[offset as usize..];
        let count = bytes.len().min(buffer.len());
        buffer[..count].copy_from_slice(&bytes[..count]);
        count
    }
}

fn big(files: &[(&str, &str)]) -> Vec<u8> {
    let table = 16 + files.iter().map(|(name, _)| 9 + name.len()).sum::<usize>();
    let mut bytes = b"BIGF".to_vec();
    bytes.extend(0u32.to_le_bytes());
    bytes.extend((files.len() as u32).to_be_bytes());
    bytes.extend((table as u32).to_be_bytes());
    let mut offset = table;
    for (name, text) in files {
        bytes.extend((offset as u32).to_be_bytes());
        bytes.extend((text.len() as u32).to_be_bytes());
        bytes.extend(name.bytes().chain([0]));
        offset += text.len();
    }
    files.iter().for_each(|(_, text)| bytes.extend(text.bytes()));
    bytes
}

fn game() -> FileSystem {
    let mut broken = big(&[("a.ini", "broken")]);
    broken.truncate(20);
    let mut files = FileSystem::default();
    files.mount(
        b"",
        Arc::new(Shelf(vec![
            (
                "Second.big",
                big(&[
                    ("Data\\INI\\One.ini", "one of Second"),
                    ("Data\\INI\\Two.ini", "two"),
                    ("Data/INI/Sub/Three.ini", "three"),
                    ("Data\\None", "nobody finds it"),
                ]),
            ),
            ("_first.big", big(&[("data\\ini\\ONE.INI", "one of _first"), ("data\\ini\\one.ini", "the last of two")])),
            ("Broken.big", broken),
            ("Mods/Other.big", big(&[("Data\\INI\\Two.ini", "two of the mod"), ("New.ini", "new")])),
            ("With.Point/Never.big", big(&[("Never.ini", "")])),
            ("Data/INI/Four.ini", b"four".to_vec()),
            ("Data/INI/Deep/Five.INI", b"five".to_vec()),
        ])),
    );
    files.mount(b"D:\\Old\\", Arc::new(Shelf(vec![("Old.big", big(&[("Data\\INI\\Two.ini", "old two"), ("Old.ini", "old")]))])));
    files.init(b"D:\\Old\\");
    files
}

fn text(files: &FileSystem, name: &str) -> Option<String> {
    files.readFile(name.as_bytes()).map(|bytes| String::from_utf8(bytes).unwrap())
}

#[test]
fn the_first_archive_that_has_a_file_gives_it() {
    let files = game();
    // _ stands before the letters, and Mods before Second.
    assert_eq!(text(&files, "DATA/ini\\One.ini").unwrap(), "the last of two");
    assert_eq!(text(&files, "Data\\INI\\Two.ini").unwrap(), "two of the mod");
    assert_eq!(text(&files, "Old.ini").unwrap(), "old");
    assert_eq!(text(&files, "data\\ini\\four.ini").unwrap(), "four");
    assert_eq!([text(&files, "Data\\None"), text(&files, "Never.ini"), text(&files, "a.ini"), text(&files, "")], [None, None, None, None]);
    // What stands behind the name with the last point is forgotten.
    assert_eq!(text(&files, "Old.ini\\more").unwrap(), "old");
    assert_eq!(files.getFileInfo(b"old.ini").unwrap().size, 3);
}

#[test]
fn a_modification_stands_before_all() {
    let mut files = game();
    files.mount(b"E:\\", Arc::new(Shelf(vec![("My.big", big(&[("Data\\INI\\Two.ini", "mine")]))])));
    files.loadMods(b"E:\\My.big", b"");
    assert_eq!(text(&files, "Data\\INI\\Two.ini").unwrap(), "mine");
}

#[test]
fn a_folder_is_listed_with_what_lies_on_the_disk_and_in_the_archives() {
    let files = game();
    let list = |subdirectories| files.getFileListInDirectory(b"Data\\INI\\", b"*.ini", subdirectories).iter().map(|name| name.to_string()).collect::<Vec<_>>();
    assert_eq!(list(true), ["Data\\INI\\Deep\\Five.INI", "Data\\INI\\Four.ini", "Data\\INI\\one.ini", "Data\\INI\\sub\\three.ini", "Data\\INI\\two.ini"]);
    // The archives go below the folder all the same.
    assert_eq!(list(false), ["Data\\INI\\Four.ini", "Data\\INI\\one.ini", "Data\\INI\\sub\\three.ini", "Data\\INI\\two.ini"]);
}

#[test]
fn what_the_game_writes_hides_the_file_and_can_go_again() {
    let mut files = game();
    assert!(!files.doesFileExist(b"Save\\1.sav"));
    files.writeFile(b"Save\\1.sav", b"saved".to_vec(), 0.0);
    files.writeFile(b"Data\\INI\\Four.ini", b"other".to_vec(), 0.0);
    assert_eq!((text(&files, "save/1.SAV").unwrap(), text(&files, "Data\\INI\\Four.ini").unwrap()), ("saved".into(), "other".into()));
    assert!(files.isDirectory(b"Save") && files.isLocal(b"Save\\1.sav"));
    // The first answer stays.
    assert!(!files.doesFileExist(b"Save\\1.sav") && files.doesFileExist(b"Old.ini"));
    assert_eq!(files.getFileListInDirectory(b"Save\\", b"*.*", false), [text::AsciiString::from("Save\\1.sav")]);
    assert!(files.deleteFile(b"Data\\INI\\Four.ini") && !files.deleteFile(b"Data\\INI\\Four.ini"));
    assert_eq!(text(&files, "Data\\INI\\Four.ini").unwrap(), "four");
}

#[test]
fn a_piece_of_a_file_in_an_archive() {
    let files = game();
    let file = files.openFile(b"Data\\INI\\One.ini").unwrap();
    let mut piece = [0; 8];
    assert_eq!((file.size, file.read(12, &mut piece), &piece[..3]), (15, 3, &b"two"[..]));
}

#[test]
fn what_is_packed_comes_back() {
    let mut data = Vec::new();
    let mut state = 1u32;
    for i in 0..200_000u32 {
        state = state.wrapping_mul(1103515245).wrapping_add(12345);
        // Runs, repeats from near and far, and noise.
        let byte = match i / 5000 % 4 {
            0 => 7,
            1 => (state >> 16) as u8,
            2 => data[(i - 4000 - (state >> 20) % 3) as usize],
            _ => data[(i as usize).saturating_sub(100_000)],
        };
        data.push(byte);
    }
    for length in [0, 1, 3, 4, 5, 8, 115, 5000, 200_000] {
        let packed = files::compressData(&data[..length]);
        assert_eq!(files::decompressData(packed).unwrap(), data[..length], "{length} bytes");
    }
    // A head that promises more than there is.
    let mut more = files::compressData(&data[..5000]);
    more[4] += 1;
    assert!(files::decompressData(more).is_none());
    let packed = files::compressData(&data);
    assert!(packed.len() < 100_000, "{}", packed.len());
    assert!(files::decompressData(packed[..packed.len() - 9].to_vec()).is_none());
}

#[test]
fn zlib() {
    let unpack = |size: u32, packed: &str| {
        let mut file = b"ZL5\0".to_vec();
        file.extend(size.to_le_bytes());
        file.extend((0..packed.len()).step_by(2).map(|i| u8::from_str_radix(&packed[i..i + 2], 16).unwrap()));
        files::decompressData(file).map(|bytes| String::from_utf8(bytes).unwrap())
    };
    // What Python's zlib makes of these: with the fixed codes, stored, and with codes of its own.
    let tanks = "78da2b49cccb562881113a0826917c00e3ce1659";
    assert_eq!(unpack(64, tanks).unwrap(), "tank tank tank, ".repeat(4));
    assert_eq!(unpack(6, "7801010600f9ff73746f726564093c0292").unwrap(), "stored");
    let mixed = "78da4d8f8111043108026b05b5ff169ed5dccc67923b425041f248e39c29491c396455754078b95cd9d0305e7150b479a0080aed07f349792ad87b3b75070f034074cbaa1bf8fa59cdb5fd7c2c8f1c0feb0e9bfd371087e03adf8fe6376bb936ddae4b0ab7a6fc0576d3da63326b9dd4a568f82d0cf10381d572c3";
    assert_eq!(
        unpack(300, mixed).unwrap(),
        "aabeaaebaaeecaaacaaaababecccdabaaaeabcbccbcabababaabbaaeeabacaabccaaacbbaabaaaaacbbaabbbaccdcabcabcbbbacbacaabdbbbeaaabbdbbababbbbcaaabababacaabbadaabadbaaaababbabacbbdbcbccacaaaecaadbbaabaaaaacaaeaabaacaababeabaaaaaabaaecababcaebaaaaaaaeaaebababccbbbabcaaacaaabdcacabebccdaaabacacaabbbadacabaaeaacaa"
    );
    assert!(unpack(299, mixed).is_none() && unpack(300, &mixed[..60]).is_none());
}

#[test]
fn the_other_kinds() {
    // Packed by the published encoders of Electronic Arts and by LZH-Light.
    let text = "tank tank tank, ".repeat(9) + &"one map, two maps; three maps. ".repeat(3) + &"=".repeat(48) + "Zero.";
    for packed in [
        "454142002201000046fb000122ff10fe3d3dfd2074fc616efbfc6bfafefef9fdfbf8f9f9f7fafaf6206df56170f4f6f5f32cf8f2f7f7f1f3f9f065f4eff1f174fbf8efefefef2c206f6ef02cfd776ff4733bfd687265f0732e206f6ef02cfd776ff4733bfd687265f0732e206f6ef02cfd776ff4733bfd687265f0732e20f2f2f25a65726f2eff00",
        "454148002201000032fb000122759119243e221281384c1721048b82086f48fd81143231c207cd12702c04908219bfd07050705078928382838283c4941c141c141e24a0e0a0e0a0f12507050705078928382838283c4941c141c141e24a0e0a0e0a0f125070507050789d3deef69aed269e6b69ad37e0ce7d657b4d697e74f7bbda6bb49a79ada6b4df8339f595ed35a5f9d3deef69aed269e6b69ad37e0ce7d657b4d697e7e65f465f3f83fdf640",
        "4e4f580022010000a18e9b982a24015685005952360084e4dc9159a8e9d5a2b434938566a3a7681a0ad0cacfc90202b40b842a03ed440a0030f253f38b9fd0",
    ] {
        let file: Vec<u8> = (0..packed.len()).step_by(2).map(|i| u8::from_str_radix(&packed[i..i + 2], 16).unwrap()).collect();
        assert!(files::decompressData(file[..file.len() - 4].to_vec()).is_none());
        assert_eq!(files::decompressData(file).map(|bytes| String::from_utf8(bytes).unwrap()), Some(text.clone()));
    }
}

/// Whoever has another one beside the English has chosen that, and who brings texts alone for one that is not there has not.
#[test]
fn the_language_is_the_folder_with_the_texts() {
    let of = |archives: &[(&'static str, &[&str])]| {
        let pack = |names: &[&str]| big(&names.iter().map(|name| (*name, "")).collect::<Vec<_>>());
        let mut files = FileSystem::default();
        files.mount(b"", Arc::new(Shelf(archives.iter().map(|(name, files)| (*name, pack(files))).collect())));
        files.init(b"");
        String::from_utf8(files.GetRegistryLanguage().to_vec()).unwrap()
    };
    let english: (&str, &[&str]) = ("EnglishZH.big", &["Data\\English\\Generals.csf", "Data\\English\\Language.ini"]);
    assert_eq!(of(&[]), "english");
    assert_eq!(of(&[english]), "english");
    assert_eq!(of(&[("PortugueseZH.big", &["Data\\Brazilian\\generals.csf", "Data\\Brazilian\\Language.ini"])]), "brazilian");
    assert_eq!(of(&[english, ("KoreanZH.big", &["Data\\Korean\\generals.csf", "Data\\Korean\\Language.ini"])]), "korean");
    assert_eq!(of(&[english, ("!HotkeysGermanZH.big", &["Data\\German\\generals.csf"])]), "english");
}

/// Its texts, and its soldiers, are other files: who has them in a room with others would see them stand elsewhere.
#[test]
fn the_first_game_may_be_in_another_language() {
    let pack = |names: &[&str]| big(&names.iter().map(|name| (*name, "")).collect::<Vec<_>>());
    let mut files = FileSystem::default();
    files.mount(b"", Arc::new(Shelf(vec![("EnglishZH.big", pack(&["Data\\English\\Generals.csf", "Data\\English\\Language.ini"]))])));
    files.mount(b"D:\\Old", Arc::new(Shelf(vec![("German.big", pack(&["Data\\German\\Generals.csf", "Data\\German\\Language.ini"]))])));
    files.init(b"D:\\Old\\");
    assert_eq!(files.GetRegistryLanguage(), b"english");
}

/// The same cases as in test/mods.test.ts: what people have beside the game, as their patchers and mods name it.
#[test]
fn a_mod_with_other_rules_is_left_out_as_in_the_page() {
    fn texts(language: &str) -> Vec<String> {
        vec![format!("Data\\{language}\\generals.csf"), format!("Data\\{language}\\Language.ini")]
    }
    let pack = |names: &[String]| big(&names.iter().map(|name| (&name[..], "x")).collect::<Vec<_>>());
    let of = |names: &[&str]| names.iter().map(|name| name.to_string()).collect::<Vec<_>>();
    let out = |beside: Vec<(&'static str, Option<Vec<String>>)>| {
        let game = [
            ("INIZH.big", of(&["Data\\INI\\GameData.ini", "Data\\INI\\Object\\x.ini"])),
            ("W3DZH.big", of(&["Art\\W3D\\x.w3d"])),
            ("EnglishZH.big", texts("English")),
            ("W3DEnglishZH.big", [texts("English"), of(&["Data\\English\\Art\\W3D\\z.w3d"])].concat()),
            ("AudioEnglishZH.big", of(&["Data\\Audio\\Sounds\\English\\x.wav"])),
            ("Data/INI/INIZH.big", of(&["Data\\INI\\GameData.ini"])),
            ("ZH_Generals/INI.big", of(&["Data\\INI\\GameData.ini"])),
            ("ZH_Generals/English.big", texts("English")),
        ];
        let all = game.into_iter().map(|(name, inside)| (name, pack(&inside)));
        let all = all.chain(beside.into_iter().map(|(name, inside)| (name, inside.map_or(b"x".to_vec(), |inside| pack(&inside)))));
        let (disk, mut out) = files::withoutMods(Arc::new(Shelf(all.chain([("Data/Scripts/SkirmishScripts.scb", b"x".to_vec())]).collect())));
        let mut files = FileSystem::default();
        files.mount(b"", disk);
        assert!(files.isLocal(b"INIZH.big") && out.iter().all(|path| !files.isLocal(path.as_bytes())));
        out.sort();
        out
    };
    let none: [&str; 0] = [];
    assert_eq!(out(vec![]), none);
    assert_eq!(
        out(vec![
            ("!HotkeysZH.big", Some(of(&["Data\\English\\generals.csf"]))),
            ("340_ControlBarZH.big", Some(of(&["Window\\ControlBar.wnd", "Data\\INI\\ControlBarScheme.ini", "Data\\INI\\MappedImages\\x\\x.ini"]))),
            ("Music2.big", Some(of(&["Data\\INI\\Music.ini"]))),
            ("MyMaps.big", Some(of(&["Maps\\x\\x.map"]))),
            ("Data/INI/Mouse.ini", None),
        ]),
        none
    );
    let hotkeys = || ("!HotkeysZH.big", Some(of(&["Data\\English\\generals.csf"])));
    assert_eq!(out(vec![("!CameraZH.big", Some(of(&["Data/INI/GameData.ini"]))), hotkeys()]), ["!CameraZH.big"]);
    assert_eq!(out(vec![("Data/INI/Weapon.ini", None), ("Art/W3D/x.W3D", None)]), ["Art/W3D/x.W3D", "Data/INI/Weapon.ini"]);
    // Another game with units of its own goes with all its pictures and texts.
    let mods = || vec![("!Mod_INI.big", Some(of(&["Data\\INI\\Object\\New.ini"]))), ("!Mod_Art.big", Some(of(&["Art\\Textures\\x.dds"]))), hotkeys()];
    assert_eq!(out([mods(), vec![("GermanZH.big", Some(texts("German")))]].concat()), ["!HotkeysZH.big", "!Mod_Art.big", "!Mod_INI.big"]);
    assert_eq!(out(vec![("Backup/INIZH.big", Some(of(&["Data\\INI\\Weapon.ini"])))]), ["Backup/INIZH.big"]);
    // What an edition of the game brings in its own language is no mod, whatever it is.
    let german = [texts("German"), of(&["Art\\W3D\\soldier.w3d"])].concat();
    assert_eq!(out(vec![("GermanZH.big", Some(german.clone())), ("W3DGermanZH.big", Some(of(&["Art\\W3D\\soldier.w3d"])))]), none);
}

#[test]
fn scripts_of_a_mod_go_before_those_that_the_game_has_laid_open() {
    let script = "Data\\Scripts\\SkirmishScripts.scb";
    let folder = || {
        let files = [
            ("!Mod.big", big(&[(script, "of the mod"), ("Data\\INI\\Weapon.ini", "x")])),
            ("Data/Scripts/SkirmishScripts.scb", b"of the game".to_vec()),
            ("Data/Scripts/MultiplayerScripts.scb", b"of the game".to_vec()),
        ];
        Arc::new(Shelf(files.into_iter().collect()))
    };
    let read = |disk, path: &str| {
        let mut files = FileSystem::default();
        files.mount(b"", disk);
        files.init(b"");
        text(&files, path).unwrap()
    };
    assert_eq!(read(files::withMods(folder()), script), "of the mod");
    assert_eq!(read(files::withMods(folder()), "Data\\Scripts\\MultiplayerScripts.scb"), "of the game");
    assert_eq!(read(files::withoutMods(folder()).0, script), "of the game");
}

#[test]
fn more_maps_lie_beside_those_of_the_game_however_its_folder_is_spelled() {
    let shelf = |files: &[&'static str]| Arc::new(Shelf(files.iter().map(|name| (*name, name.as_bytes().to_vec())).collect()));
    for folder in [&["INIZH.big", "MAPS/Own/Own.map"][..], &["INIZH.big"]] {
        let mut files = FileSystem::default();
        files.mount(b"", files::withMaps(shelf(folder), shelf(&["New/New.map", "New/map.ini"])));
        let text = |path: &[u8]| files.openLocal(path).map(|file| file.readEntire());
        assert_eq!(text(b"Maps\\New\\New.map").as_deref(), Some(&b"New/New.map"[..]));
        assert_eq!(text(b"Maps\\Own\\Own.map").is_some(), folder.len() == 2);
        assert!(files.isLocal(b"INIZH.big") && files.isLocal(b"maps\\new\\map.ini") && !files.isLocal(b"Maps\\None\\None.map"));
    }
}
