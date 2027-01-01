//! Whole matches, in a small game that is written here.

use door::{Limit, Match, Rule};
use files::{Disk, DiskEntry, FileSystem};
use player::Orders;
use std::collections::BTreeMap;
use std::sync::Arc;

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
const WELL: &str = "
Object Well
  KindOf = STRUCTURE IMMOBILE
  Draw = W3DModelDraw Tag_1
    ConditionState = NONE
      Model = Well
    End
  End
  Body = ActiveBody Tag_2
    MaxHealth = 100
    InitialHealth = 100
  End
End
";
/// The files of the rules have to be there, and most of them say nothing.
fn folders() -> [Arc<dyn Disk>; 2] {
    let own = ["Roads", "Rank", "ParticleSystem", "Weapon", "Locomotor", "DamageFX", "Armor", "CommandSet"];
    let both = ["GameData", "SoundEffects", "Voice", "Science", "Multiplayer", "Roads", "PlayerTemplate", "FXList", "ObjectCreationList", "SpecialPower"];
    let late = ["Upgrade", "CommandButton", "AIData", "Crate"];
    let of = |folder: &str, name: &str| (format!("Data/INI/{folder}{name}.ini"), b"\n".to_vec());
    let mut files: BTreeMap<String, Vec<u8>> = own.iter().map(|name| of("", name)).collect();
    files.extend(both.iter().chain(&late).flat_map(|name| [of("", name), of("Default/", name)]));
    files.extend([of("Default/", "Object")]);
    files.insert("Data/INI/GameData.ini".into(), b"GameData\n  PartitionCellSize = 40.0\nEnd\n".to_vec());
    files.insert("Data/INI/Object/Things.ini".into(), written::THINGS.into());
    files.insert("Data/INI/Object/Well.ini".into(), WELL.into());
    files.insert("Maps/field/field.map".into(), written::mapWith(false, true));
    files.insert("Maps/well/well.map".into(), written::mapOf(false, true, &[("Well", 10.0, 10.0)]));
    [Arc::new(Written(files)), Arc::new(Written([("generals.txt".to_string(), Vec::new())].into()))]
}

fn filesOf(folders: &[Arc<dyn Disk>; 2]) -> Arc<FileSystem> {
    let mut files = FileSystem::default();
    files.mount(b"", folders[0].clone());
    files.mount(b"C:\\Generals\\", folders[1].clone());
    files.init(b"C:\\Generals\\");
    Arc::new(files)
}
fn settingsOn(map: &str) -> String {
    format!("US=1;SR=0;SC=5000;O=N;M=07maps/{map};MC=0;MS=0;SD=5;C=100;S=HAda,a,1,TT,-1,0,0,-1,1:HBob,a,1,TT,-1,0,1,-1,1:X:X:X:X:X:X;")
}

/// Everybody knows the houses of the map from the start. Who looked for the first time behind the first step did not: an army that does not see its supplies from home never found them.
#[test]
fn whoever_looks_late_knows_the_houses_of_the_map() {
    let files = filesOf(&folders());
    let mut game = Match::begin(&files, &Rule { settings: settingsOn("well"), isOptimized: true, steps: 30, limit: Limit::default() }).unwrap();
    let well = game.begins(1)[0].book.things.iter().find(|it| it.name == "Well").unwrap().look;
    game.step();
    let seen = game.glance(0);
    let at = seen.rows.iter().position(|row| row[player::F::LOOK] == well).expect("he knows of it");
    assert!(!seen.isSeen[at], "and does not see it")
}

/// Whoever keeps a match that was played behind the door can look at it later, and prove by it what has happened. Both begin it alike, also on a map whose scripts follow the player at the screen: here nobody sits at one.
#[test]
fn a_match_is_the_same_out_of_its_recording() {
    let folders = folders();
    let files = filesOf(&folders);
    for (isOptimized, steps) in [(true, 30), (true, 60), (false, 30)] {
        let settings = settingsOn("field");
        let mut game = Match::begin(&files, &Rule { settings, isOptimized, steps, limit: Limit::default() }).unwrap();
        assert_eq!(game.seats(), 2);
        for step in 0..60 {
            if step == 20 {
                let (his, mut orders) = (game.glance(0).names.clone(), Orders::default());
                orders.choose(&his);
                orders.sell();
                game.order(0, &orders)
            }
            game.step()
        }
        assert_eq!((game.orders(), game.refused()), (2, 0));
        let history = line::History::read(&game.recording()).unwrap();
        let mut again = line::Game::begin(&folders, history.began.clone(), 1).unwrap();
        for step in 0..history.steps {
            let at = history.orders.iter().find(|(at, _)| *at == step);
            again.frame(at.map_or(&[][..], |(_, orders)| &orders[..]));
        }
        assert_eq!(again.sum(), game.sum(), "by {} with {steps} steps", if isOptimized { "Optimized" } else { "Original" })
    }
}
