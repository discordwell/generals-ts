//! A small game that is written here, its things and its map, for the tests of more than one crate.

// None of them uses all of it.
#![allow(dead_code)]

use files::{Disk, DiskEntry};
use math::basetype::Real;

pub const THINGS: &str = "
MultiplayerColor Red
  RGBColor = R:255 G:0 B:0
End
MultiplayerColor Blue
  RGBColor = R:0 G:0 B:255
End
PlayerTemplate FactionRed
  Side = Red
  PlayableSide = Yes
  StartingBuilding = House
  StartingUnit0 = Dozer
End
PlayerTemplate FactionCivilian
  Side = Civilian
  PlayableSide = No
End
PlayerTemplate FactionObserver
  Side = Observer
  PlayableSide = No
  IsObserver = Yes
End
Object House
  KindOf = STRUCTURE COMMANDCENTER MP_COUNT_FOR_VICTORY
  VisionRange = 150
  ShroudClearingRange = 150
  Geometry = CYLINDER
  GeometryMajorRadius = 30
  GeometryHeight = 20
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = DestroyDie ModuleTag_02
  End
End
Object Tower
  Side = Red
  KindOf = STRUCTURE
  BuildCost = 100
  MaxSimultaneousOfType = DeterminedBySuperweaponRestriction
End
Object Mine
  KindOf = MINE IMMOBILE
  Geometry = CYLINDER
  GeometryMajorRadius = 5
  GeometryHeight = 1
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = MinefieldBehavior ModuleTag_02
    NumVirtualMines = 1
  End
End
Object Dozer
  KindOf = VEHICLE
  VisionRange = 50
  ShroudClearingRange = 50
  Geometry = CYLINDER
  GeometryMajorRadius = 5
  GeometryHeight = 5
  Body = ActiveBody ModuleTag_01
    MaxHealth = 10
    InitialHealth = 10
  End
  Behavior = DestroyDie ModuleTag_02
  End
End
";

/// So many places in a row, and as many rows
pub const ROW: i32 = 8;
pub const APART: i32 = 400;
pub fn placeOf(at: i32) -> (Real, Real) {
    (((at % ROW) * APART + APART / 2) as Real, ((at / ROW) * APART + APART / 2) as Real)
}

/// The file of a map as the original's editor writes it
#[derive(Default)]
pub struct MapWriter {
    names: Vec<&'static str>,
}
pub enum Value<'a> {
    Int(i32),
    Text(&'a str),
}
impl MapWriter {
    pub fn number(&mut self, name: &'static str) -> u32 {
        let at = self.names.iter().position(|it| *it == name).unwrap_or_else(|| {
            self.names.push(name);
            self.names.len() - 1
        });
        at as u32 + 1
    }
    pub fn chunk(&mut self, name: &'static str, version: u16, data: &[u8]) -> Vec<u8> {
        [&self.number(name).to_le_bytes()[..], &version.to_le_bytes(), &(data.len() as u32).to_le_bytes(), data].concat()
    }
    pub fn dict(&mut self, pairs: &[(&'static str, Value)]) -> Vec<u8> {
        let mut data = (pairs.len() as u16).to_le_bytes().to_vec();
        for (name, value) in pairs {
            let kind = if let Value::Int(_) = value { 1 } else { 3 };
            data.extend((self.number(name) << 8 | kind).to_le_bytes());
            match value {
                Value::Int(number) => data.extend(number.to_le_bytes()),
                Value::Text(text) => data.extend(string(text)),
            }
        }
        data
    }
    pub fn file(self, chunks: Vec<u8>) -> Vec<u8> {
        let mut file = b"CkMp".to_vec();
        file.extend((self.names.len() as u32).to_le_bytes());
        for (i, name) in self.names.iter().enumerate() {
            file.push(name.len() as u8);
            file.extend(name.bytes());
            file.extend((i as u32 + 1).to_le_bytes())
        }
        file.extend(chunks);
        file
    }
}
pub fn string(text: &str) -> Vec<u8> {
    [&(text.len() as u16).to_le_bytes()[..], text.as_bytes()].concat()
}
/// Flat, with a waypoint for each place. For computers of the side Red it has a team for each of them, and two kinds of teams whose names differ by a digit. `hasScripts`: one script for them too.
pub fn map(hasScripts: bool) -> Vec<u8> {
    mapWith(hasScripts, false)
}
/// `asksForHim`: a script that follows the player at the screen asks whether he has won.
pub fn mapWith(hasScripts: bool, asksForHim: bool) -> Vec<u8> {
    mapOf(hasScripts, asksForHim, &[])
}
/// The same with things that belong to nobody, and where they stand
pub fn mapOf(hasScripts: bool, asksForHim: bool, things: &[(&str, Real, Real)]) -> Vec<u8> {
    let (mut to, points) = (MapWriter::default(), ROW * APART / 10 + 1);
    let heights: Vec<u8> = [points, points, 0, 1, points - 1, points - 1, points * points].into_iter().flat_map(i32::to_le_bytes).collect();
    let mut chunks = to.chunk("HeightMapData", 4, &[heights, vec![16; (points * points) as usize]].concat());
    let sides = [("", ""), ("PlyrCivilian", "FactionCivilian"), ("SkirmishRed", "FactionRed")];
    let mut data = (sides.len() as i32).to_le_bytes().to_vec();
    for (name, faction) in sides {
        data.extend(to.dict(&[("playerName", Value::Text(name)), ("playerFaction", Value::Text(faction))]));
        data.extend(0i32.to_le_bytes())
    }
    let teams = ["teamSkirmishRed", "Guards", "Guards1"];
    data.extend((teams.len() as i32).to_le_bytes());
    for team in teams {
        data.extend(to.dict(&[("teamName", Value::Text(team)), ("teamOwner", Value::Text("SkirmishRed")), ("teamHome", Value::Text("Player_2_Start"))]))
    }
    // Without a script it is a map that has nothing for computers.
    let group = if hasScripts { to.chunk("ScriptGroup", 2, &[string("Plans"), vec![1, 0]].concat()) } else { Vec::new() };
    let asks = if asksForHim {
        let won = [enums::Condition_ConditionType::MULTIPLAYER_ALLIED_VICTORY.0, 0].into_iter().flat_map(i32::to_le_bytes).collect::<Vec<_>>();
        let won = to.chunk("Condition", 1, &won);
        let won = to.chunk("OrCondition", 1, &won);
        to.chunk("Script", 1, &[string("Won"), string(""), string(""), string(""), vec![1, 0, 1, 1, 1, 0], won].concat())
    } else {
        Vec::new()
    };
    let lists = [to.chunk("ScriptList", 1, &[]), to.chunk("ScriptList", 1, &asks), to.chunk("ScriptList", 1, &group)].concat();
    data.extend(to.chunk("PlayerScriptsList", 1, &lists));
    chunks.extend(to.chunk("SidesList", 2, &data));
    let mut objects = Vec::new();
    for at in 0..ROW * ROW {
        let (x, y) = placeOf(at);
        let name = format!("Player_{}_Start", at + 1);
        let mut data: Vec<u8> = [x, y, 0.0, 0.0].into_iter().flat_map(Real::to_le_bytes).collect();
        data.extend(0i32.to_le_bytes());
        data.extend(string("*Waypoints/Waypoint"));
        data.extend(to.dict(&[("waypointID", Value::Int(at + 1)), ("waypointName", Value::Text(&name))]));
        objects.extend(to.chunk("Object", 3, &data))
    }
    for (name, x, y) in things {
        let mut data: Vec<u8> = [*x, *y, 0.0, 0.0].into_iter().flat_map(Real::to_le_bytes).collect();
        data.extend(0i32.to_le_bytes());
        data.extend(string(name));
        data.extend(to.dict(&[("originalOwner", Value::Text("teamPlyrCivilian"))]));
        objects.extend(to.chunk("Object", 3, &data))
    }
    chunks.extend(to.chunk("ObjectsList", 3, &objects));
    to.file(chunks)
}

pub struct OneFile(pub &'static str, pub Vec<u8>);
impl Disk for OneFile {
    fn list(&self, _: &str) -> Vec<DiskEntry> {
        vec![DiskEntry { name: self.0.into(), isDirectory: false, size: self.1.len() as u64, time: 0.0 }]
    }
    fn read(&self, _: &str, offset: u64, buffer: &mut [u8]) -> usize {
        let rest = &self.1[offset as usize..];
        let count = rest.len().min(buffer.len());
        buffer[..count].copy_from_slice(&rest[..count]);
        count
    }
}
