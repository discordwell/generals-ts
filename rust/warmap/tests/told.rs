//! What is counted of a small match that is written here, and who is told it.

use door::{Door, Limit, Match, Rule, Viewer, Who as Reader};
use files::{Disk, DiskEntry, FileSystem};
use object::PlayerList;
use players::VictoryConditions;
use seen::{Guest, NOTE, View};
use std::collections::BTreeMap;
use std::sync::Arc;
use warmap::{MARK, Warmap, Who};

#[path = "../../start/tests/written/mod.rs"]
mod written;

/// A folder that holds these files, by their paths with / in them
struct Written(BTreeMap<String, Vec<u8>>);
impl Disk for Written {
    fn list(&self, path: &str) -> Vec<DiskEntry> {
        let inside = if path.is_empty() { String::new() } else { format!("{path}/") };
        let mut entries: Vec<DiskEntry> = Vec::new();
        for (name, bytes) in self.0.iter().filter_map(|(name, bytes)| Some((name.strip_prefix(&inside)?, bytes))) {
            let (name, isDirectory) = name.split_once('/').map_or((name, false), |(folder, _)| (folder, true));
            if entries.last().is_none_or(|last| last.name != name) {
                entries.push(DiskEntry { name: name.into(), isDirectory, size: if isDirectory { 0 } else { bytes.len() as u64 }, time: 0.0 })
            }
        }
        entries
    }
    fn read(&self, path: &str, offset: u64, buffer: &mut [u8]) -> usize {
        let rest = self.0.get(path).map_or(&[][..], |bytes| &bytes[offset as usize..]);
        let count = rest.len().min(buffer.len());
        buffer[..count].copy_from_slice(&rest[..count]);
        count
    }
}
/// The files of the rules have to be there, and most of them say nothing.
fn files() -> Arc<FileSystem> {
    let own = ["Roads", "Rank", "ParticleSystem", "Weapon", "Locomotor", "DamageFX", "Armor", "CommandSet"];
    let both = ["GameData", "SoundEffects", "Voice", "Science", "Multiplayer", "Roads", "PlayerTemplate", "FXList", "ObjectCreationList", "SpecialPower"];
    let late = ["Upgrade", "CommandButton", "AIData", "Crate"];
    let of = |folder: &str, name: &str| (format!("Data/INI/{folder}{name}.ini"), b"\n".to_vec());
    let mut files: BTreeMap<String, Vec<u8>> = own.iter().map(|name| of("", name)).collect();
    files.extend(both.iter().chain(&late).flat_map(|name| [of("", name), of("Default/", name)]));
    files.extend([of("Default/", "Object")]);
    files.insert("Data/INI/GameData.ini".into(), b"GameData\n  PartitionCellSize = 40.0\nEnd\n".to_vec());
    files.insert("Data/INI/Object/Things.ini".into(), written::THINGS.into());
    files.insert("Maps/field/field.map".into(), written::mapWith(false, true));
    let mut all = FileSystem::default();
    all.mount(b"", Arc::new(Written(files)));
    all.mount(b"C:\\Generals\\", Arc::new(Written([("generals.txt".to_string(), Vec::new())].into())));
    all.init(b"C:\\Generals\\");
    Arc::new(all)
}

#[test]
fn whoever_plays_is_told_nothing_of_what_is_counted() {
    let settings = "US=1;SR=0;SC=5000;O=N;M=07maps/field;MC=0;MS=0;SD=5;C=100;S=HAda,a,1,TT,-1,0,0,-1,1:HBob,a,1,TT,-1,0,1,-1,1:X:X:X:X:X:X;".to_string();
    let mut game = Match::begin(&files(), &Rule { settings, isOptimized: true, steps: 60, limit: Limit::default() }).unwrap();
    let players: Vec<u8> = game.world.the::<VictoryConditions>().m_players.iter().collect();
    assert_eq!(players.len(), 2);
    let who = |(i, player): (usize, &u8)| Who { player: game.world.the::<PlayerList>().getNthPlayer(*player), number: i as u8 + 1, name: "A \"B\" C".into() };
    let mut war = Warmap::new(&game.world, players.iter().enumerate().map(who).collect());
    let head = war.head(&mut game.world, 8);
    assert!(head.starts_with(MARK) && String::from_utf8_lossy(&head).contains(r#""name":"A \"B\" C""#));
    (0..60).for_each(|_| game.step());
    let second = war.second(&mut game.world);
    assert_eq!(second[..4], (game.world.frame / 2).to_le_bytes());
    // Each stands in the list, and nobody has fallen.
    assert_eq!(war.rows.iter().map(|row| (row.player, row.fall)).collect::<Vec<_>>(), players.iter().map(|player| (*player, None)).collect::<Vec<_>>());
    assert!(war.rows.iter().all(|row| row.units + row.buildings > 0), "{:?}", war.rows);

    let mut door = Door::new(&mut game.world);
    door.stands = war.rows.iter().map(|row| (row.player, row.words().map(|word| word as i32).to_vec())).collect();
    door.look(&mut game.world);
    let (across, cells) = (door.world.across, (door.world.cellsWide * door.world.cellsHigh) as usize);
    let readers = players.iter().map(|player| (Reader::Player(*player), *player)).chain([(Reader::Watcher, door::WATCHER)]);
    let told: Vec<usize> = readers
        .map(|(who, number)| {
            let (mut viewer, mut guest) = (Viewer::new(who, 7, Limit::default()), Guest::new(across, cells, number));
            viewer.look(&door);
            for _ in 0..8 {
                let letter = viewer.letter(&door, &View { x: 0.0, y: 0.0, across: 1000.0, up: 1000.0 }, 2400);
                guest.read(&letter).unwrap();
                let (newest, before) = guest.confirmation();
                viewer.confirm(newest, before)
            }
            guest.notes.iter().filter(|(key, (words, _))| key.kind == NOTE::WHO && words.as_ref().is_some_and(|words| words.len() > 2)).count()
        })
        .collect();
    assert_eq!(told, [0, 0, 2])
}
