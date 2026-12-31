//! The rules of the game as the crate `rules` reads them, with all fields and their names. Of what it does not have yet only the names are taken, since others refer to them.

use files::FileSystem;
use formats::gametext::GameText;
use object::PhysicsBehavior;
use rules::*;
use std::fmt::Debug;
use std::time::Instant;
use text::{NameKeyType, shown};

/// Rules, and what this program alone wants of them: the name of the object that is being read, and its physics.
#[derive(Default)]
struct All {
    rules: Rules,
    object: String,
    physics: Vec<(String, PhysicsBehaviorModuleData)>,
}

fn load(files: &FileSystem, all: &mut All, name: &[u8], loadType: INILoadType, block: fn(&[u8]) -> Option<INIBlockParse<All>>) {
    let mut bytes = files.readFile(name).unwrap_or_else(|| panic!("{} is missing", shown(name)));
    INI::ready(&mut bytes);
    INI::new(&bytes, name, loadType, None).load(all, block).unwrap_or_else(|e| panic!("{e}"));
}
const FILES: INILoadType = INILoadType::INI_LOAD_OVERWRITE;

const NOTHING: INIBlockParse<All> = |_, _| Ok(());

fn templates(token: &[u8]) -> Option<INIBlockParse<All>> {
    // A function for a block knows only the store that it is for.
    Some(match token {
        b"Armor" => |ini, all| ArmorStore::parseArmorDefinition(ini, &mut all.rules),
        b"Locomotor" => |ini, all| LocomotorStore::parseLocomotorTemplateDefinition(ini, &mut all.rules),
        b"Science" => |ini, all| ScienceStore::friend_parseScienceDefinition(ini, &mut all.rules),
        b"Weapon" => |ini, all| WeaponStore::parseWeaponTemplateDefinition(ini, &mut all.rules),
        _ => return None,
    })
}
/// What a map changes. Of its objects the lines are gone over: there such a word has a = behind it.
fn ofMap(token: &[u8]) -> Option<INIBlockParse<All>> {
    fn unless(ini: &mut INI, all: &mut All, parse: INIBlockParse<Rules>) -> Result<()> {
        if ini.getLine().contains(&b'=') { Ok(()) } else { parse(ini, &mut all.rules) }
    }
    Some(match token {
        b"Armor" => |ini, all| unless(ini, all, ArmorStore::parseArmorDefinition),
        b"Locomotor" => |ini, all| unless(ini, all, LocomotorStore::parseLocomotorTemplateDefinition),
        b"Science" => |ini, all| unless(ini, all, ScienceStore::friend_parseScienceDefinition),
        b"Weapon" => |ini, all| unless(ini, all, WeaponStore::parseWeaponTemplateDefinition),
        _ => NOTHING,
    })
}
fn gameData(token: &[u8]) -> Option<INIBlockParse<All>> {
    Some(match token {
        b"Gravity" => |ini, All { rules, .. }| {
            rules.m_gravity = INI::parseAccelerationReal(ini)?;
            Ok(())
        },
        _ => NOTHING,
    })
}
fn names(token: &[u8]) -> Option<INIBlockParse<All>> {
    Some(match token {
        b"FXList" => |ini, All { rules, .. }| {
            rules.TheFXListStore.add(rules.TheNameKeyGenerator.nameToKey(ini.getNextToken()?));
            Ok(())
        },
        b"ParticleSystem" => |ini, All { rules, .. }| {
            // In a list of effects the word stands alone.
            if let Some(name) = ini.getNextTokenOrNull() {
                rules.TheParticleSystemManager.add(rules.TheNameKeyGenerator.nameToKey(name))
            }
            Ok(())
        },
        _ => NOTHING,
    })
}
fn objects(token: &[u8]) -> Option<INIBlockParse<All>> {
    Some(match token {
        b"Object" | b"ObjectReskin" | b"ChildObject" => |ini, all| {
            // With a = it is what an object needs to be built.
            if !ini.getLine().contains(&b'=') {
                all.object = ini.getNextTokenOrNull().map(shown).unwrap_or_default();
            }
            Ok(())
        },
        b"Behavior" => |ini, all| {
            if ini.getNextTokenOrNull() == Some(b"PhysicsBehavior") {
                let tag = ini.getNextToken()?;
                let mut data = PhysicsBehaviorModuleData::new(&mut all.rules);
                data.m_moduleTagNameKey = all.rules.TheNameKeyGenerator.nameToKey(tag);
                ini.initFromINI(&mut data, &mut all.rules)?;
                all.physics.push((format!("{} {}", all.object, shown(tag)), data));
            }
            Ok(())
        },
        _ => NOTHING,
    })
}

pub fn rules(files: &FileSystem) {
    let mut all = All::default();
    let file = |name: &str| files.readFile(name.as_bytes());
    all.rules.TheGameText =
        GameText::new(file("data\\Generals.str").as_deref(), file("data\\english\\Generals.csf").as_deref(), file("data\\patch.str").as_deref());

    let start = Instant::now();
    for (name, block) in [
        ("Data\\INI\\Default\\GameData.ini", gameData as fn(&[u8]) -> _),
        ("Data\\INI\\GameData.ini", gameData),
        ("Data\\INI\\Default\\Science.ini", templates),
        ("Data\\INI\\Science.ini", templates),
        ("Data\\INI\\ParticleSystem.ini", names),
        ("Data\\INI\\Default\\FXList.ini", names),
        ("Data\\INI\\FXList.ini", names),
        ("Data\\INI\\Weapon.ini", templates),
        ("Data\\INI\\Locomotor.ini", templates),
        ("Data\\INI\\Armor.ini", templates),
        ("Data\\INI\\Default\\Object.ini", objects),
    ] {
        load(files, &mut all, name.as_bytes(), FILES, block);
    }
    for name in files.getFileListInDirectory(b"Data\\INI\\Object\\", b"*.ini", true) {
        load(files, &mut all, &name, FILES, objects);
    }
    load(files, &mut all, b"Data\\INI\\Crate.ini", FILES, objects);
    eprintln!("Rust: these files with their templates in {:.1} ms", start.elapsed().as_secs_f64() * 1000.0);

    show(&all, "");
    all.physics.iter().for_each(|(name, it)| line(&all.rules, "PhysicsBehaviorModuleData", name, it));
    // Each map in turn, as a player goes from one to the next: what a game leaves behind stays.
    for name in files.getFileListInDirectory(b"Maps\\", b"map.ini", true) {
        load(files, &mut all, &name, INILoadType::INI_LOAD_CREATE_OVERRIDES, ofMap);
        show(&all, &format!("{name} "));
        all.rules.TheLocomotorStore.reset();
        all.rules.TheScienceStore.reset();
    }
    show(&all, "after all maps ");

    for (class, tokens) in [
        ("ScienceInfo", ScienceInfo::TOKENS),
        ("WeaponTemplate", WeaponTemplate::TOKENS),
        ("LocomotorTemplate", LocomotorTemplate::TOKENS),
        ("ArmorTemplate", ArmorTemplate::TOKENS),
        ("PhysicsBehaviorModuleData", PhysicsBehaviorModuleData::TOKENS),
    ] {
        tokens.iter().for_each(|(token, field, parse)| println!("table\t{class}\t{token} {field} {}", parse.split_whitespace().collect::<String>()));
    }
}

/// References and keys as names, which are the same in both engines.
fn line(rules: &Rules, kind: &str, name: &str, it: &dyn Debug) {
    let mut text = format!("{it:?}");
    for (what, name) in [
        ("WeaponTemplate#", &(|at| rules.TheWeaponStore[Ref::new(at)].m_name.clone()) as &dyn Fn(usize) -> text::AsciiString),
        ("NameKeyType(", &|key| rules.TheNameKeyGenerator.keyToName(NameKeyType(key as i32)).clone()),
        ("ScienceType(", &|key| rules.TheNameKeyGenerator.keyToName(NameKeyType(key as i32)).clone()),
    ] {
        let mut parts = text.split(what);
        let mut whole = parts.next().unwrap().to_string();
        for part in parts {
            let digits = part.find(|c: char| !c.is_ascii_digit()).unwrap_or(part.len());
            whole += &format!("{:?}", name(part[..digits].parse().unwrap_or(0)));
            whole += part[digits..].strip_prefix(if what.ends_with('(') { ")" } else { "" }).unwrap_or(&part[digits..]);
        }
        text = whole;
    }
    println!("{kind}\t{name}\t{text}");
}

/// The last override of each template, by its name, with `before` in front of that.
fn show(All { rules, .. }: &All, before: &str) {
    let names = &rules.TheNameKeyGenerator;
    let keys = (1..).map(NameKeyType).take_while(|&key| !names.keyToName(key).is_empty());
    for key in keys {
        let name = format!("{before}{}", names.keyToName(key));
        let science = rules.TheScienceStore.findScienceInfo(enums::ScienceType(key.0));
        science.iter().for_each(|it| line(rules, "ScienceInfo", &name, it));
        let (weapon, locomotor, armor) = (rules.TheWeaponStore.find(key), rules.TheLocomotorStore.find(key), rules.TheArmorStore.find(key));
        if weapon.is_some() {
            line(rules, "WeaponTemplate", &name, &rules.TheWeaponStore[weapon]);
        }
        if locomotor.is_some() {
            line(rules, "LocomotorTemplate", &name, &rules.TheLocomotorStore[rules.TheLocomotorStore.getFinalOverride(locomotor)]);
        }
        if armor.is_some() {
            line(rules, "ArmorTemplate", &name, &rules.TheArmorStore[armor]);
        }
    }
}

/// Loads a PhysicsBehavior from the input and writes down its fields, the same thing saved again, its checksum, and its sum as the judge has it.
pub fn saved() {
    use xfer::{Snapshot, XferCRC, XferJudge, XferLoad, XferSave};
    let mut bytes = Vec::new();
    std::io::Read::read_to_end(&mut std::io::stdin(), &mut bytes).unwrap();
    let mut load = XferLoad::new(&bytes);
    while load.position() < bytes.len() {
        let mut physics = PhysicsBehavior::default();
        let (mut save, mut crc, mut judge) = (XferSave::default(), XferCRC::deep(), XferJudge::new(false));
        physics.xfer(&mut load).unwrap();
        physics.xfer(&mut save).unwrap();
        physics.xfer(&mut crc).unwrap();
        physics.xfer(&mut judge).unwrap();
        let hex: String = save.data.iter().map(|b| format!("{b:02x}")).collect();
        println!("{hex}\t{:08x}\t{:08x}\t{physics:?}", crc.getCRC(), judge.sum);
    }
}
