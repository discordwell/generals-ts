//! Which of a player's files the game opens, as the page chooses them (src/browser/page/mods.ts, where the reasons stand): a mod that only looks, reads or sounds otherwise stays, and one with other rules or other models is left
//! out. What lies in an archive tells it, and not its name.

use crate::{Disk, DiskEntry, FileSystem, archive};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::Arc;

/// The game's own archives, in the first game without ZH
const OWN: [&str; 15] =
    ["audio", "gensec", "ini", "maps", "music", "patch", "patchdata", "patchini", "patchwindow", "shaders", "speech", "terrain", "textures", "w3d", "window"];
/// INI files that say how something looks, reads or sounds
const LOOKS: [&str; 25] = [
    "animation2d",
    "audiosettings",
    "commandmap",
    "commandmapdebug",
    "commandmapdemo",
    "controlbarresizer",
    "controlbarscheme",
    "credits",
    "drawgroupinfo",
    "eva",
    "gamelod",
    "gamelodpresets",
    "headertemplate",
    "ingameui",
    "language",
    "miscaudio",
    "mouse",
    "music",
    "shellmenuscheme",
    "soundeffects",
    "speech",
    "video",
    "voice",
    "webpages",
    "windowtransitions",
];

// All paths are in lower case, with / between the names.

fn archiveName(path: &str) -> Option<&str> {
    path.strip_prefix("zh_generals/").unwrap_or(path).strip_suffix(".big")
}
fn isOwn(path: &str) -> bool {
    path == "data/ini/inizh.big" || archiveName(path).is_some_and(|name| OWN.contains(&name.strip_suffix("zh").unwrap_or(name)))
}
/// As the shops give them: EnglishZH.big, W3DGermanZH.big. Mods begin with a sign or a number.
fn isPlainName(path: &str) -> bool {
    archiveName(path).map(|name| name.strip_prefix("w3d").unwrap_or(name)).is_some_and(|name| !name.is_empty() && name.bytes().all(|c| c.is_ascii_alphabetic()))
}
fn hasRules(path: &str) -> bool {
    if let Some(name) = path.strip_prefix("data/ini/").and_then(|path| path.strip_suffix(".ini")) {
        return !name.starts_with("mappedimages/") && !LOOKS.contains(&name.strip_prefix("default/").unwrap_or(name));
    }
    path.starts_with("art/w3d/") && path.ends_with(".w3d") || matches!(path, "data/scripts/skirmishscripts.scb" | "data/scripts/multiplayerscripts.scb")
}
/// Another game on the same engine: its pictures and texts are nothing without its units.
fn hasUnits(path: &str) -> bool {
    path == "data/ini/object.ini" || path.starts_with("data/ini/object/") && path.ends_with(".ini")
}

/// The game itself lays these open in Data, where they go before all archives.
fn isLaidOpen(path: &str) -> bool {
    ["data/scripts/", "data/cursors/", "data/waterplane/"].iter().any(|folder| path.starts_with(folder))
}

/// The same folder without what the page leaves out, and the paths of the mods among that.
pub fn withoutMods(disk: Arc<dyn Disk>) -> (Arc<dyn Disk>, Vec<String>) {
    chosen(disk, false)
}
/// The same folder with its mods: what one brings in its archive goes before what the game has laid open.
pub fn withMods(disk: Arc<dyn Disk>) -> Arc<dyn Disk> {
    chosen(disk, true).0
}
fn chosen(disk: Arc<dyn Disk>, withMods: bool) -> (Arc<dyn Disk>, Vec<String>) {
    let mut files = Vec::new();
    let mut folders = vec![String::new()];
    while let Some(folder) = folders.pop() {
        for DiskEntry { name, isDirectory, .. } in disk.list(&folder) {
            let path = if folder.is_empty() { name } else { format!("{folder}/{name}") };
            if isDirectory { folders.push(path) } else { files.push((path.to_lowercase(), path)) }
        }
    }
    files.sort();

    // What lies in each that is not the game's own
    let mut all = FileSystem::default();
    all.mount(b"", disk.clone());
    let namesIn = |path: &str| all.openLocal(path.as_bytes()).and_then(|file| archive::readTable(&file)).unwrap_or_default();
    let plain = |name: &[u8]| name.iter().map(|&c| if c == b'\\' { '/' } else { c as char }).collect::<String>();
    let mut inArchives: BTreeMap<&str, Vec<String>> = BTreeMap::new();
    for (path, name) in files.iter().filter(|(path, _)| path.ends_with(".big") && !isOwn(path)) {
        inArchives.insert(path, namesIn(name).iter().map(|(name, ..)| plain(name)).collect());
    }

    // What an edition of the game brings in its own language is no mod.
    let languagesWith = |name: &str| -> BTreeSet<&str> {
        let paths = files.iter().map(|(path, _)| &path[..]).chain(inArchives.values().flatten().map(|path| &path[..]));
        paths.filter_map(|path| path.strip_prefix("data/")?.strip_suffix(name)?.strip_suffix('/')).filter(|language| !language.contains('/')).collect()
    };
    let (texts, settings) = (languagesWith("generals.csf"), languagesWith("language.ini"));
    let whole: Vec<String> = texts.intersection(&settings).map(|language| language.to_string()).collect();
    inArchives.retain(|path, inside| {
        !(isPlainName(path) && whole.iter().any(|language| path.contains(&language[..]) || inside.contains(&format!("data/{language}/language.ini"))))
    });

    let isMod = |path: &str| inArchives.get(path).map_or_else(|| hasRules(path) && !path.ends_with(".scb"), |inside| inside.iter().any(|path| hasRules(path)));
    let isOfGame = |path: &str| hasUnits(path) || inArchives.get(path).is_some_and(|inside| inside.iter().any(|path| hasUnits(path)));
    let isAnotherGame = files.iter().any(|(path, _)| isMod(path) && isOfGame(path));
    let isOut = |path: &str| !withMods && (isMod(path) || isAnotherGame && inArchives.contains_key(path));
    let out: Vec<String> = files.iter().filter(|(path, _)| isOut(path)).map(|(_, name)| name.clone()).collect();
    let brought: BTreeSet<&str> =
        inArchives.iter().filter(|(path, _)| !isOut(path)).flat_map(|(_, inside)| inside).map(|path| &path[..]).filter(|path| isLaidOpen(path)).collect();
    let behind = files.iter().filter(|(path, _)| brought.contains(&path[..])).map(|(_, name)| name.clone());
    let all: BTreeSet<String> = out.iter().cloned().chain(behind).collect();
    if all.is_empty() { (disk, out) } else { (Arc::new(Without { disk, out: all }), out) }
}

struct Without {
    disk: Arc<dyn Disk>,
    out: BTreeSet<String>,
}
impl Disk for Without {
    fn list(&self, path: &str) -> Vec<DiskEntry> {
        let mut entries = self.disk.list(path);
        entries.retain(|entry| if path.is_empty() { !self.out.contains(&entry.name) } else { !self.out.contains(&format!("{path}/{}", entry.name)) });
        entries
    }
    fn read(&self, path: &str, offset: u64, buffer: &mut [u8]) -> usize {
        self.disk.read(path, offset, buffer)
    }
}
