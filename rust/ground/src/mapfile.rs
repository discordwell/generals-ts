/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: MapObject.h, SidesList.cpp, and of WorldHeightMap.cpp what it reads of the map's file beside the ground: the objects that stand on the map, its sides, teams and words.

use enums::*;
use formats::datachunk::{CorruptFile, DataChunkInfo, DataChunkInput, DataChunkParser, Dict, Result};
use math::basetype::Coord3D;
use math::trig::normalizeAngle;
use object::Real;
use text::{AsciiString, NameKeyGenerator, NameKeyType};

/// MapObject: something that is written in the map's file, a thing, a waypoint, or the end of a road or a bridge
#[derive(Clone, Default, Debug)]
pub struct MapObject {
    pub m_location: Coord3D,
    /// The name of its template
    pub m_objectName: AsciiString,
    /// positive x is 0 degrees, angle is counterclockwise
    pub m_angle: Real,
    /// FLAG_...
    pub m_flags: i32,
    pub m_properties: Dict,
    pub isWaypoint: bool,
    pub isLight: bool,
    pub isScorch: bool,
}
impl MapObject {
    pub fn getFlag(&self, flag: i32) -> bool {
        self.m_flags & flag != 0
    }
}

/// BuildListInfo: a building that a computer player of this map has or will build
#[derive(Clone, Debug)]
pub struct BuildListInfo {
    pub m_buildingName: AsciiString,
    pub m_templateName: AsciiString,
    pub m_location: Coord3D,
    pub m_angle: Real,
    /// Whether the building is built at the start of the game.
    pub m_isInitiallyBuilt: bool,
    /// Number of rebuilds allowed.
    pub m_numRebuilds: i32,
    pub m_script: AsciiString,
    pub m_health: i32,
    pub m_whiner: bool,
    pub m_unsellable: bool,
    pub m_repairable: bool,
}
/// SidesInfo: what a map says of a player
#[derive(Clone, Default, Debug)]
pub struct SidesInfo {
    pub m_dict: Dict,
    pub m_pBuildList: Vec<BuildListInfo>,
}

/// The file of a map as the logic asks for it. Scripts are not read here.
#[derive(Clone, Default)]
pub struct MapFile {
    pub heights: crate::WorldHeightMap,
    pub triggers: Vec<crate::PolygonTrigger>,
    /// In the order of the file
    pub objects: Vec<MapObject>,
    pub worldDict: Dict,
    /// The light has a whole chunk of its own, and only whether it is night is the logic's.
    pub timeOfDay: Option<i32>,
    pub sides: Vec<SidesInfo>,
    pub teams: Vec<Dict>,
    /// From which waypoint to which, by their IDs
    pub waypointLinks: Vec<(i32, i32)>,
}
struct Reader {
    map: MapFile,
    names: NameKeyGenerator,
    waterExtent: (Real, Real),
    isOptimized: bool,
    /// m_currentObject == NULL: with its first thing a list takes the place of the one before it in the file.
    isNewList: bool,
}

const PARSERS: &[DataChunkParser<Reader>] = &[
    DataChunkParser { label: "HeightMapData", parentLabel: "", parse: |file, info, to| to.map.heights.parseHeights(file, info) },
    DataChunkParser { label: "BlendTileData", parentLabel: "", parse: |file, info, to| to.map.heights.parseCliffs(file, info) },
    DataChunkParser {
        label: "WorldInfo",
        parentLabel: "",
        parse: |file, _, to| {
            to.map.worldDict = file.readDict(&mut to.names)?;
            Ok(true)
        },
    },
    DataChunkParser {
        label: "GlobalLighting",
        parentLabel: "",
        parse: |file, _, to| {
            to.map.timeOfDay = Some(file.readInt());
            Ok(true)
        },
    },
    DataChunkParser {
        label: "ObjectsList",
        parentLabel: "",
        parse: |file, _, to| {
            to.isNewList = true;
            file.parse(PARSERS, to)
        },
    },
    DataChunkParser { label: "Object", parentLabel: "ObjectsList", parse: parseObject },
    DataChunkParser {
        label: "PolygonTriggers",
        parentLabel: "",
        parse: |file, info, to| {
            to.map.triggers = crate::PolygonTrigger::parse(file, info, to.waterExtent, to.isOptimized)?;
            Ok(true)
        },
    },
    DataChunkParser { label: "SidesList", parentLabel: "", parse: parseSides },
    DataChunkParser {
        label: "WaypointsList",
        parentLabel: "",
        parse: |file, _, to| {
            let count = file.readInt();
            for _ in 0..count {
                if file.atEndOfFile() {
                    break;
                }
                to.map.waypointLinks.push((file.readInt(), file.readInt()))
            }
            Ok(true)
        },
    },
];
impl MapFile {
    /// `bytes`: the file, unpacked. `waterExtent`: m_waterExtentX and Y of the global data.
    pub fn read(bytes: &[u8], names: &mut NameKeyGenerator, waterExtent: (Real, Real), isOptimized: bool) -> Result<MapFile> {
        let mut reader = Reader { map: MapFile::default(), names: std::mem::take(names), waterExtent, isOptimized, isNewList: true };
        let isWhole = DataChunkInput::new(bytes).parse(PARSERS, &mut reader);
        *names = reader.names;
        if isWhole? && !reader.map.heights.m_data.is_empty() { Ok(reader.map) } else { Err(CorruptFile) }
    }
}

/// Maps of the game have things a million away. Who is farther, or at a place that is no number, is not there, as if he were too high.
const FARTHEST: Real = 10_000_000.0;

/// ParseObjectData
fn parseObject(file: &mut DataChunkInput, info: &DataChunkInfo, to: &mut Reader) -> Result<bool> {
    let mut m_location = Coord3D { x: file.readReal(), y: file.readReal(), z: file.readReal() };
    if info.version <= 2 {
        m_location.z = 0.0
    }
    let (angle, m_flags, m_objectName) = (file.readReal(), file.readInt(), file.readAsciiString());
    let m_properties = if info.version >= 2 { file.readDict(&mut to.names)? } else { Dict::default() };
    let (lowest, highest) = (-100.0 * crate::MAP_XY_FACTOR, 255.0 * 10.0 * crate::MAP_HEIGHT_SCALE);
    let isNear = |at: Real| at.abs() <= FARTHEST;
    if m_location.z < lowest || m_location.z > highest || !isNear(m_location.x) || !isNear(m_location.y) {
        return Ok(true);
    }
    let key = |to: &mut Reader, name: &[u8]| to.names.nameToKey(name);
    let (waypoint, light, scorch) = (key(to, b"waypointID"), key(to, b"lightHeightAboveTerrain"), key(to, b"scorchType"));
    if std::mem::take(&mut to.isNewList) {
        to.map.objects.clear()
    }
    to.map.objects.push(MapObject {
        m_location,
        m_objectName,
        m_angle: normalizeAngle(angle),
        m_flags,
        isWaypoint: m_properties.getInt(waypoint).is_some(),
        isLight: m_properties.getReal(light).is_some(),
        isScorch: m_properties.getInt(scorch).is_some(),
        m_properties,
    });
    Ok(true)
}

fn parseSides(file: &mut DataChunkInput, info: &DataChunkInfo, to: &mut Reader) -> Result<bool> {
    (to.map.sides, to.map.teams) = ParseSidesDataChunk(file, info, &mut to.names)?;
    Ok(true)
}
/// Teams or buildings of a side: as many as the TypeScript engine takes. Maps of the game have 300 and 100.
const MOST: i32 = 10_000;

/// The sides of a map and its teams. Behind them in the same chunk come its scripts, for whoever reads on.
pub fn ParseSidesDataChunk(file: &mut DataChunkInput, info: &DataChunkInfo, names: &mut NameKeyGenerator) -> Result<(Vec<SidesInfo>, Vec<Dict>)> {
    let (mut sides, mut teams) = (Vec::new(), Vec::new());
    let countOf = |file: &mut DataChunkInput| Some(file.readInt()).filter(|count| *count <= MOST).ok_or(CorruptFile);
    let count = file.readInt().min(MAX_PLAYER_COUNT);
    for _ in 0..count {
        let m_dict = file.readDict(names)?;
        let mut m_pBuildList = Vec::new();
        for _ in 0..countOf(file)? {
            if file.atEndOfFile() {
                break;
            }
            let (m_buildingName, m_templateName) = (file.readAsciiString(), file.readAsciiString());
            let (x, y) = (file.readReal(), file.readReal());
            file.readReal(); // force to ground level
            let mut it = BuildListInfo {
                m_buildingName,
                m_templateName,
                m_location: Coord3D { x, y, z: 0.0 },
                m_angle: file.readReal(),
                m_isInitiallyBuilt: file.readByte() != 0,
                m_numRebuilds: file.readInt(),
                m_script: AsciiString::default(),
                m_health: 100,
                m_whiner: true,
                m_unsellable: false,
                m_repairable: true,
            };
            if info.version >= 3 {
                it.m_script = file.readAsciiString();
                it.m_health = file.readInt();
                it.m_whiner = file.readByte() != 0;
                it.m_unsellable = file.readByte() != 0;
                it.m_repairable = file.readByte() != 0
            }
            m_pBuildList.push(it)
        }
        sides.push(SidesInfo { m_dict, m_pBuildList })
    }
    if info.version >= 2 {
        for _ in 0..countOf(file)? {
            if file.atEndOfFile() {
                break;
            }
            teams.push(file.readDict(names)?)
        }
    }
    Ok((sides, teams))
}

/// What a dictionary says under this name, where it is asked for once
pub fn word(dict: &Dict, key: NameKeyType) -> &[u8] {
    dict.getAsciiString(key).map_or(b"", |it| it)
}
