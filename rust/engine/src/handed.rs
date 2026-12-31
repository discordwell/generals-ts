//! What the page hands over of a map that the engine in TypeScript has started, as the bytes of `xfer::State`: src/rust/logic.ts writes them in the same order. It shrinks as the crates learn to read it themselves, and goes when this
//! engine starts a map or loads a saved game.

use bitflags::*;
use enums::*;
use fields::fields;
use files::FileSystem;
use math::matrix3d::Matrix3D;
use object::*;
use text::shown;
use xfer::State;

fields! {
    pub struct Handed, state {
        seed: u32, state;
        frame: u32, state;
        nextObjectID: u32, state;
        /// The height map that the logic goes by: columns, rows, border, and a byte for each point
        size: [i32; 3], state;
        heights: Vec<u8>, state;
        groundStiffness: Real, state;
        unitDamagedThresh: Real, state;
        unitReallyDamagedThresh: Real, state;
        historicDamageLimit: u32, state;
        templates: Vec<HandedTemplate>, state;
        /// For each player what he thinks of each: Relationship
        relationships: Vec<Vec<i32>>, state;
        /// Their numbers, and whose they are
        teams: Vec<(u32, u32)>, state;
        objects: Vec<HandedObject>, state;
    }
}
fields! {
    pub struct HandedTemplate, state {
        name: AsciiString, state;
        id: u32, state;
        kindof: KindOfMaskType, state;
        geometry: GeometryInfo, state;
        hasBody: bool, state;
        maxHealth: Real, state;
        initialHealth: Real, state;
        armor: AsciiString, state;
        weapons: [AsciiString; 3], state;
        hasAI: bool, state;
        locomotor: AsciiString, state;
        isTrainable: bool, state;
        experienceValues: [i32; 4], state;
        experienceRequired: [i32; 4], state;
        occlusionDelay: u32, state;
    }
}
fields! {
    pub struct HandedObject, state {
        id: u32, state;
        /// In the list above
        template: u32, state;
        team: u32, state;
        producer: ObjectID, state;
        transform: Matrix3D, state;
        geometry: GeometryInfo, state;
        status: ObjectStatusMaskType, state;
        disabled: DisabledMaskType, state;
        condition: ModelConditionFlags, state;
        maxHealth: Real, state;
        health: Real, state;
    }
}
impl Handed {
    pub fn read(mut bytes: &[u8]) -> Handed {
        let mut handed = Handed::default();
        handed.take(&mut bytes).expect("the page writes what this engine reads");
        assert!(bytes.is_empty(), "the page has written more than this engine reads");
        handed
    }
}

/// The rules as far as this engine reads them itself.
pub fn rulesFrom(files: &FileSystem) -> Rules {
    let mut rules = Rules::default();
    let gameData = |token: &[u8]| -> Option<ini::INIBlockParse<Rules>> {
        Some(match token {
            b"Gravity" => |ini, rules| {
                rules.m_gravity = INI::parseAccelerationReal(ini)?;
                Ok(())
            },
            _ => |_, _| Ok(()),
        })
    };
    type Blocks = fn(&[u8]) -> Option<ini::INIBlockParse<Rules>>;
    for (name, block) in [
        ("Data\\INI\\Default\\GameData.ini", gameData as Blocks),
        ("Data\\INI\\GameData.ini", gameData),
        ("Data\\INI\\Weapon.ini", theTypeTable),
        ("Data\\INI\\Locomotor.ini", theTypeTable),
        ("Data\\INI\\Armor.ini", theTypeTable),
    ] {
        let name = name.as_bytes();
        let mut bytes = files.readFile(name).unwrap_or_else(|| panic!("{} is missing", shown(name)));
        INI::ready(&mut bytes);
        INI::new(&bytes, name, INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, block).unwrap_or_else(|e| panic!("{e}"))
    }
    rules
}
