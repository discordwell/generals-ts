//! What the crate `ini` makes of the many small files of judge/ini.ts, with one field for each parse function. The same struct stands in tools/original/ini.cpp and in judge/ini.ts.

use enums::{DamageTypeFlags_s_bitNameList, TheDeathNames, TheVeterancyNames};
use fields::fields;
use ini::{Fields, INI, INIBlockParse, INILoadType, Result, error};
use std::fmt::{Display, Write as _};
use std::io::{Read, Write};
use text::{AsciiString, isNone, shown};

const FLAGS: &[&str] = &[
    "Flag0", "Flag1", "Flag2", "Flag3", "Flag4", "Flag5", "Flag6", "Flag7", "Flag8", "Flag9", "Flag10", "Flag11", "Flag12", "Flag13", "Flag14", "Flag15",
    "Flag16", "Flag17", "Flag18", "Flag19", "Flag20", "Flag21", "Flag22", "Flag23", "Flag24", "Flag25", "Flag26", "Flag27", "Flag28", "Flag29", "Flag30",
    "Flag31", "Flag32", "Flag33", "Flag34", "Flag35", "Flag36", "Flag37", "Flag38", "Flag39",
];
const LOOKUP: &[(&str, i32)] = &[("Near", 7), ("Far", -300000), ("near", 8)];

#[derive(Clone, Default, Debug)]
pub struct Sound {
    name: AsciiString,
    infos: u32,
}
/// Every name is known but those that begin with an x.
fn find(ini: &mut INI) -> Result<Option<AsciiString>> {
    let name = ini.getNextToken()?;
    Ok((name[0] != b'x').then(|| name.into()))
}
fn findOrNone(ini: &mut INI) -> Result<Option<AsciiString>> {
    find(ini).map(|name| name.filter(|name| !isNone(name)))
}
fn science(name: &[u8]) -> Result<i32> {
    if name[0] == b'x' { error("INI_INVALID_DATA", "no such science") } else { Ok(name.len() as i32 * 256 + name[0] as i32) }
}
fn sciences(ini: &mut INI) -> Result<Vec<i32>> {
    let mut all = Vec::new();
    while let Some(token) = ini.getNextTokenOrNull() {
        if isNone(token) {
            return Ok(Vec::new());
        }
        all.push(science(token)?);
    }
    Ok(all)
}
fn label(ini: &mut INI) -> Result<AsciiString> {
    match find(ini)? {
        Some(name) => Ok(format!("text of {name}").chars().map(|c| c as u8).collect::<Vec<_>>().into()),
        None => error("INI_INVALID_DATA", ""),
    }
}
fn sound(ini: &mut INI, sound: &mut Sound) -> Result<()> {
    let name = ini.getNextToken()?;
    if !name.eq_ignore_ascii_case(b"NoSound") {
        sound.name = name.into()
    }
    sound.infos += 1;
    Ok(())
}
fn dynamicSound(ini: &mut INI, sound: &mut Option<Sound>) -> Result<()> {
    let name = ini.getNextToken()?;
    if name.eq_ignore_ascii_case(b"NoSound") {
        *sound = None;
    } else {
        let sound = sound.get_or_insert_default();
        sound.name = name.into();
        sound.infos += 1;
    }
    Ok(())
}
fn damageTypes(ini: &mut INI) -> Result<Vec<bool>> {
    let mut all = vec![true; DamageTypeFlags_s_bitNameList.len()];
    INI::parseFlags(ini, DamageTypeFlags_s_bitNameList, |which, state| match which {
        Some(one) => all[one as usize] = state,
        None => all.fill(state),
    })?;
    Ok(all)
}

fields! {
    pub struct Axle {
        m_load: f32, "Load": INI::parseReal;
        m_wheel: i32, "SecondWheel": INI::parseInt;
    }
}
fields! {
    pub struct Wagon {
        m_byte: u8 = 0xa5, "Byte": INI::parseUnsignedByte;
        m_short: i16 = -2, "Short": INI::parseShort;
        m_unsignedShort: u16 = 0xfffe, "UnsignedShort": INI::parseUnsignedShort;
        m_int: i32 = -3, "Int": INI::parseInt;
        m_unsignedInt: u32 = 4, "UnsignedInt": INI::parseUnsignedInt;
        m_real: f32 = 0.5, "Real": INI::parseReal;
        m_positive: f32 = 0.5, "Positive": INI::parsePositiveNonZeroReal;
        m_angle: f32 = 0.5, "Angle": INI::parseAngleReal;
        m_angularVelocity: f32 = 0.5, "AngularVelocity": INI::parseAngularVelocityReal;
        m_bool: bool, "Bool": INI::parseBool;
        m_bitInInt: u32 = 0x80000001, "Bit0": INI::parseBitInInt32(1), "Bit31": INI::parseBitInInt32(0x80000000);
        m_string: AsciiString, "String": INI::parseAsciiString;
        m_quoted: AsciiString, "Quoted": INI::parseQuotedAsciiString;
        m_strings: Vec<AsciiString> = vec!["kept".into()], "Strings": INI::parseAsciiStringVector;
        m_append: Vec<AsciiString> = vec!["kept".into()], "Append": INI::parseAsciiStringVectorAppend;
        m_sciences: Vec<i32>, "Sciences": sciences;
        m_label: AsciiString, "Label": label;
        m_image: Option<AsciiString>, "Image": find;
        m_anim: Option<AsciiString>, "Anim": find;
        m_percent: f32 = 0.5, "Percent": INI::parsePercentToReal;
        m_bits8: u8 = 0x41, "Bits8": INI::parseBitString8(FLAGS);
        m_bits32: u32 = 0x80000100, "Bits32": INI::parseBitString32(FLAGS);
        m_rgb: [f32; 3], "RGB": INI::parseRGBColor;
        m_rgba: [u32; 4], "RGBA": INI::parseRGBAColorInt;
        m_color: i32, "Color": INI::parseColorInt;
        m_coord3: [f32; 3], "Coord3": INI::parseCoord3D;
        m_coord2: [f32; 2], "Coord2": INI::parseCoord2D;
        m_icoord2: [i32; 2], "ICoord2": INI::parseICoord2D;
        m_dynamicSound: Option<Sound>, "DynamicSound": dynamicSound;
        m_sound: Sound, "Sound": sound;
        m_thing: Option<AsciiString>, "Thing": findOrNone;
        m_armor: Option<AsciiString>, "Armor": findOrNone;
        m_weapon: Option<AsciiString>, "Weapon": find;
        m_fx: Option<AsciiString>, "FX": find;
        m_particles: Option<AsciiString>, "Particles": find;
        m_damageFX: Option<AsciiString>, "DamageFX": findOrNone;
        m_ocl: Option<AsciiString>, "OCL": find;
        m_upgrade: Option<AsciiString>, "Upgrade": find;
        m_power: Option<AsciiString>, "Power": find;
        m_science: i32, "Science": |ini: &mut INI| science(ini.getNextToken()?);
        m_index: i32 = 9, "Index": INI::parseIndexList(FLAGS);
        m_byteIndex: u8, "ByteIndex": INI::parseByteSizedIndexList(FLAGS);
        m_lookup: i32 = 9, "Lookup": INI::parseLookupList(LOOKUP);
        m_random: (f32, f32, i32), "Random": INI::parseGameClientRandomVariable;
        m_durationReal: f32, "DurationReal": INI::parseDurationReal;
        m_duration: u32, "Duration": INI::parseDurationUnsignedInt;
        m_durationShort: u16, "DurationShort": INI::parseDurationUnsignedShort;
        m_velocity: f32, "Velocity": INI::parseVelocityReal;
        m_acceleration: f32, "Acceleration": INI::parseAccelerationReal;
        m_veterancy: u32, "Veterancy": INI::parseVeterancyLevelFlags(TheVeterancyNames);
        m_sounds: Vec<AsciiString>, "Sounds": INI::parseSoundsList;
        m_damageTypes: Vec<bool> = vec![false; DamageTypeFlags_s_bitNameList.len()], "DamageTypes": damageTypes;
        m_deathTypes: u32, "DeathTypes": INI::parseDeathTypeFlags(TheDeathNames);
        m_front: Axle;
        m_rear: Axle, "Axle": |ini: &mut INI, axle: &mut Axle| ini.initFromINI(axle, &mut ());
        m_other: AsciiString;
        /// The blocks that this program does not read: which functions they would have called.
        called: Vec<AsciiString>;
    }
}

/// Another table for the same struct: that of the front axle, and one that takes every other name.
struct Weapon<'a>(&'a mut Wagon);
impl Fields<()> for Weapon<'_> {
    fn field(&mut self, name: &str, ini: &mut INI, cx: &mut ()) -> Result<bool> {
        if !self.0.m_front.field(name, ini, cx)? {
            let value = ini.getNextToken()?;
            self.0.m_other.append(ini.getFieldName());
            self.0.m_other.push(b'=');
            self.0.m_other.append(value);
            self.0.m_other.push(b';');
        }
        Ok(true)
    }
}

impl Wagon {
    fn dump(&self) -> String {
        let mut out = String::new();
        let mut put = |value: &dyn Display| _ = write!(out, "{value} ");
        fn name(name: &AsciiString) -> String {
            format!("'{name}'")
        }
        let maybe = |it: &Option<AsciiString>| name(it.as_ref().unwrap_or(&"null".into()));
        let list = |list: &[AsciiString]| [format!("{:x}", list.len())].into_iter().chain(list.iter().map(name)).collect::<Vec<_>>().join(" ");
        let hex = |list: &[u32]| list.iter().map(|n| format!("{n:x}")).collect::<Vec<_>>().join(" ");
        let real = |list: &[f32]| hex(&list.iter().map(|r| r.to_bits()).collect::<Vec<_>>());
        put(&hex(&[self.m_byte as u32, self.m_short as u16 as u32, self.m_unsignedShort as u32, self.m_int as u32, self.m_unsignedInt]));
        put(&real(&[self.m_real, self.m_positive, self.m_angle, self.m_angularVelocity]));
        put(&hex(&[self.m_bool as u32, self.m_bitInInt]));
        put(&format!("{} {} {} {}", name(&self.m_string), name(&self.m_quoted), list(&self.m_strings), list(&self.m_append)));
        put(&hex(&[&[self.m_sciences.len() as u32][..], &self.m_sciences.iter().map(|&n| n as u32).collect::<Vec<_>>()].concat()));
        put(&format!("{} {} {}", name(&self.m_label), maybe(&self.m_image), maybe(&self.m_anim)));
        put(&real(&[self.m_percent]));
        put(&hex(&[self.m_bits8 as u32, self.m_bits32]));
        put(&real(&self.m_rgb));
        put(&hex(&[&self.m_rgba[..], &[self.m_color as u32]].concat()));
        put(&real(&[&self.m_coord3[..], &self.m_coord2].concat()));
        put(&hex(&self.m_icoord2.map(|n| n as u32)));
        let heard = |sound: &Sound| format!("{} {:x}", name(&sound.name), sound.infos);
        put(&self.m_dynamicSound.as_ref().map_or("'null'".into(), heard));
        put(&heard(&self.m_sound));
        for it in [&self.m_thing, &self.m_armor, &self.m_weapon, &self.m_fx, &self.m_particles, &self.m_damageFX, &self.m_ocl, &self.m_upgrade, &self.m_power] {
            put(&maybe(it));
        }
        put(&hex(&[self.m_science as u32, self.m_index as u32, self.m_byteIndex as u32, self.m_lookup as u32]));
        put(&real(&[self.m_random.0, self.m_random.1]));
        put(&hex(&[self.m_random.2 as u32]));
        put(&real(&[self.m_durationReal]));
        put(&hex(&[self.m_duration, self.m_durationShort as u32]));
        put(&real(&[self.m_velocity, self.m_acceleration]));
        put(&hex(&[self.m_veterancy]));
        put(&list(&self.m_sounds));
        put(&self.m_damageTypes.iter().map(|&bit| if bit { '1' } else { '0' }).collect::<String>());
        put(&hex(&[self.m_deathTypes]));
        for axle in [&self.m_front, &self.m_rear] {
            put(&format!("{} {}", real(&[axle.m_load]), hex(&[axle.m_wheel as u32])));
        }
        put(&name(&self.m_other));
        put(&format!("'{}'", self.called.iter().map(|name| name.to_string()).collect::<String>()));
        out
    }
}

/// The words of the blocks that stand in a file, and what judge/ini.ts writes for each that it does not read: the line behind them is empty.
fn block(token: &[u8]) -> Option<INIBlockParse<Wagon>> {
    Some(match token {
        b"Armor" => |ini, wagon| ini.initFromINI(&mut Own(wagon), &mut ()),
        b"Weapon" => |ini, wagon| ini.initFromINI(&mut Weapon(wagon), &mut ()),
        b"Science" => |_, _| error("ERROR_BUG", "too many multi-fields in INI::initFromINIMultiProc"),
        b"Rank" => |_, _| error("INI_INVALID_PARAMS", ""),
        b"Road" => |ini, _| ini.initFromINI(&mut Nothing, &mut ()),
        _ if OTHERS.with_borrow(|others| others.iter().any(|(word, _)| word[..] == *token)) => |ini, wagon| {
            let word = ini.getLine();
            let word = text::nextToken(&mut &word[..], b" =");
            OTHERS.with_borrow(|others| wagon.called.extend(others.iter().find(|(other, _)| other[..] == *word).map(|(_, name)| name.clone())));
            Ok(())
        },
        _ => return None,
    })
}
struct Own<'a>(&'a mut Wagon);
impl Fields<()> for Own<'_> {
    fn field(&mut self, name: &str, ini: &mut INI, cx: &mut ()) -> Result<bool> {
        self.0.field(name, ini, cx)
    }
}
struct Nothing;
impl Fields<()> for Nothing {
    fn field(&mut self, _: &str, _: &mut INI, _: &mut ()) -> Result<bool> {
        Ok(false)
    }
}
thread_local! {
    static OTHERS: std::cell::RefCell<Vec<(AsciiString, AsciiString)>> = const { std::cell::RefCell::new(Vec::new()) };
}

/// Texts from the input, each behind its length; first a list of the other blocks. A text for each comes out, likewise.
pub fn files() {
    let mut input = Vec::new();
    std::io::stdin().read_to_end(&mut input).unwrap();
    let mut rest = &input[..];
    let mut pieces = std::iter::from_fn(|| {
        let (length, behind) = rest.split_first_chunk()?;
        let (piece, behind) = behind.split_at(u32::from_le_bytes(*length) as usize);
        rest = behind;
        Some(piece)
    });
    let others = pieces.next().unwrap().split(|&c| c == b'\n').filter_map(|line| {
        let at = line.iter().position(|&c| c == b' ')?;
        Some((line[..at].into(), line[at + 1..].into()))
    });
    OTHERS.set(others.collect());

    let mut out = std::io::BufWriter::new(std::io::stdout().lock());
    for (number, piece) in pieces.enumerate() {
        let mut text = piece.to_vec();
        INI::ready(&mut text);
        let mut sum = 0u32;
        let mut add = |line: &[u8]| {
            sum = sum.wrapping_mul(31).wrapping_add(line.len() as u32);
            line.iter().for_each(|&c| sum = sum.wrapping_mul(31).wrapping_add(c as u32));
        };
        let name = format!("#{number}");
        let mut wagon = Wagon::default();
        let end = match INI::new(&text, name.as_bytes(), INILoadType::INI_LOAD_OVERWRITE, Some(&mut add)).load(&mut wagon, block) {
            Ok(()) => "read".into(),
            Err(e) if e.name == "INIException" => format!("INIException {}", e.what),
            Err(_) => "thrown".to_string(),
        };
        // One byte for each character, as in the files.
        let whole: Vec<u8> = format!("{end}|{sum} 0 None|{}", wagon.dump()).chars().map(|c| c as u8).collect();
        out.write_all(&(whole.len() as u32).to_le_bytes()).unwrap();
        out.write_all(&whole).unwrap();
    }
    let _ = shown(b"");
}

/// Numbers in lines, and the bits of each.
pub fn numbers() {
    let mut input = Vec::new();
    std::io::stdin().read_to_end(&mut input).unwrap();
    let bits: Vec<u8> = input.split(|&c| c == b'\n').flat_map(|line| INI::scanReal(line).unwrap().to_bits().to_le_bytes()).collect();
    std::io::stdout().write_all(&bits).unwrap();
}
