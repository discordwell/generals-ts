//! The rules of the game as the crate `rules` reads them, with all fields and their names. Of what it does not have yet only the names are taken, since others refer to them.

use files::FileSystem;
use object::PhysicsBehavior;
use rules::*;
use std::collections::BTreeMap;
use std::fmt::Debug;
use std::io::Write;
use std::sync::Arc;
use std::time::Instant;
use text::NameKeyType;

/// The kinds of templates whose fields are compared.
macro_rules! tables {
    ($($Class:ident)*) => { &[$((stringify!($Class), $Class::TOKENS)),*] };
}

/// `balance`: a list of changes that a game puts over them.
pub fn rules(files: &Arc<FileSystem>, isRepaired: bool, balance: Option<&str>) {
    let start = Instant::now();
    let mut rules = Rules::load(files).unwrap_or_else(|e| panic!("{e}"));
    if isRepaired {
        rules.repairFiles(REPAIRS)
    }
    eprintln!("Rust: all these rules in {:.1} ms", start.elapsed().as_secs_f64() * 1000.0);
    show(&rules, "");
    things(&rules, "", true);
    asTheyBegin(&mut rules);
    // Each map in turn, as a player goes from one to the next: what a game leaves behind stays.
    for name in files.getFileListInDirectory(b"Maps\\", b"map.ini", true) {
        rules.loadMap(files, &name).unwrap_or_else(|e| panic!("{e}"));
        show(&rules, &format!("{name} "));
        things(&rules, &format!("{name} "), false);
        rules.reset();
    }
    show(&rules, "after all maps ");
    if let Some(list) = balance {
        show(&rules, "without the set ");
        things(&rules, "without the set ", true);
        Changes::read(list.as_bytes()).and_then(|changes| rules.change(&changes.all)).unwrap_or_else(|e| panic!("{e}"));
        show(&rules, "with the set ");
        things(&rules, "with the set ", true)
    }

    let tables: &[(&str, &[fields::Token])] = tables! { ScienceInfo WeaponTemplate LocomotorTemplate ArmorTemplate PhysicsBehaviorModuleData UpgradeTemplate SpecialPowerTemplate ThingTemplate GlobalData TAiData PlayerTemplate CrateTemplate RankInfo CommandButton CommandSet TerrainRoadType };
    for (class, tokens) in tables {
        tokens.iter().for_each(|(token, field, parse)| println!("table\t{class}\t{token} {field} {}", parse.split_whitespace().collect::<String>()));
    }
}

/// The data of each class of modules, of which nothing is said yet: no thing of the game may have it, and a mod's things do.
fn asTheyBegin(rules: &mut Rules) {
    for module in TheModuleFactory.iter().filter(|it| it.moduleType != enums::ModuleType::MODULETYPE_DRAW) {
        let ini = &mut INI::new(b"End\n", b"begin", INILoadType::INI_LOAD_OVERWRITE, None);
        let data = (module.newModuleData)(ini, rules).unwrap_or_else(|e| panic!("{e}"));
        let text = format!("{data:?}");
        line(rules, text.split([' ', '(']).next().unwrap_or(""), &format!("begins {}", module.name), &*data)
    }
}

/// Things and the data of their modules: in a map only those that it has changed.
fn things(rules: &Rules, before: &str, isAll: bool) {
    for (at, it) in rules.TheThingFactory.iter() {
        if !isAll && !rules.TheThingFactory.isOverride(at) {
            continue;
        }
        // Of several overrides the last one has the name.
        let last = rules.TheThingFactory.getFinalOverride(at);
        if last != at {
            continue;
        }
        let name = format!("{before}{}", it.m_nameString);
        line(rules, "ThingTemplate", &name, it);
        for info in it.m_behaviorModuleInfo.iter().chain(&it.m_clientUpdateModuleInfo) {
            let data = rules.moduleDatas.whole(info.data);
            let text = format!("{data:?}");
            let kind = text.split([' ', '(']).next().unwrap_or("");
            line(rules, kind, &format!("{name} {}", info.m_moduleTag), data);
        }
    }
}

/// References and keys as names, which are the same in both engines.
fn line(rules: &Rules, kind: &str, name: &str, it: &(impl Debug + ?Sized)) {
    let mut text = format!("{it:?}");
    let of = |key| rules.TheNameKeyGenerator.keyToName(key).clone();
    macro_rules! stores {
        ($($Class:ident $store:ident$(.$list:ident)?)*) => { [
            $((concat!(stringify!($Class), "#"), &(|at| of(rules.$store$(.$list)?.keyOf(Ref::new(at)))) as &dyn Fn(usize) -> text::AsciiString),)*
            ("NameKeyType(", &|key| of(NameKeyType(key as i32))),
            ("ScienceType(", &|key| of(NameKeyType(key as i32))),
        ] };
    }
    for (what, name) in stores! {
        WeaponTemplate TheWeaponStore ThingTemplate TheThingFactory ArmorTemplate TheArmorStore LocomotorTemplate TheLocomotorStore SpecialPowerTemplate TheSpecialPowerStore UpgradeTemplate TheUpgradeCenter
        FXList TheFXListStore ParticleSystemTemplate TheParticleSystemManager ObjectCreationList TheObjectCreationListStore DamageFX TheDamageFXStore
        CommandButton TheControlBar.m_commandButtons
    } {
        let mut parts = text.split(what);
        let mut whole = parts.next().unwrap().to_string();
        for part in parts {
            if part.starts_with('-') {
                whole += what;
                whole += part; // SCIENCE_INVALID
                continue;
            }
            let digits = part.find(|c: char| !c.is_ascii_digit()).unwrap_or(part.len());
            whole += &format!("{:?}", name(part[..digits].parse().unwrap_or(0)));
            whole += part[digits..].strip_prefix(if what.ends_with('(') { ")" } else { "" }).unwrap_or(&part[digits..]);
        }
        text = whole;
    }
    // An enum of Rust has no number there.
    let text = text.replace("m_type: CONSTANT", "m_type: 0").replace("m_type: UNIFORM", "m_type: 1");
    println!("{kind}\t{name}\t{text}");
}

/// The last override of each template, by its name, with `before` in front of that.
fn show(rules: &Rules, before: &str) {
    line(rules, "GlobalData", &format!("{before}all"), &rules.TheGlobalData);
    // The original's list of sides turns around with each map: nobody asks in which order they stand.
    let mut ai = rules.TheAIData.clone();
    ai.m_sideInfo.sort_by(|a, b| a.m_side.as_bytes().cmp(b.m_side.as_bytes()));
    ai.m_sideBuildLists.sort_by(|a, b| a.m_side.as_bytes().cmp(b.m_side.as_bytes()));
    line(rules, "TAiData", &format!("{before}all"), &ai);
    line(rules, "MultiplayerSettings", &format!("{before}all"), &rules.TheMultiplayerSettings);
    (1..=rules.TheRankInfoStore.getRankLevelCount())
        .filter_map(|level| Some((level, rules.TheRankInfoStore.getRankInfo(level)?)))
        .for_each(|(level, it)| line(rules, "RankInfo", &format!("{before}{level}"), it));
    fn all<T: Debug>(rules: &Rules, kind: &str, before: &str, store: &Overridables<T>) {
        for (at, it) in store.iter().filter(|(at, _)| store.getFinalOverride(*at) == *at) {
            line(rules, kind, &format!("{before}{}", rules.TheNameKeyGenerator.keyToName(store.keyOf(at))), it)
        }
    }
    all(rules, "ObjectCreationList", before, &rules.TheObjectCreationListStore);
    all(rules, "PlayerTemplate", before, &rules.ThePlayerTemplateStore);
    all(rules, "CrateTemplate", before, &rules.TheCrateSystem);
    all(rules, "CommandButton", before, &rules.TheControlBar.m_commandButtons);
    all(rules, "DamageFX", before, &rules.TheDamageFXStore);
    all(rules, "TerrainRoadType", before, &rules.TheTerrainRoads);
    all(rules, "CommandSet", before, &rules.TheControlBar.m_commandSets);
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
        let upgrade = rules.findUpgradeByKey(key);
        if upgrade.is_some() {
            line(rules, "UpgradeTemplate", &name, &rules.TheUpgradeCenter[upgrade]);
        }
        let power = rules.TheSpecialPowerStore.find(key);
        if power.is_some() {
            line(rules, "SpecialPowerTemplate", &name, rules.specialPower(power));
        }
        if armor.is_some() {
            line(rules, "ArmorTemplate", &name, &rules.TheArmorStore[armor]);
        }
    }
}

/// Each field whose number is another one at 60 steps a second: what the one is of the other, and how often.
pub fn rates(files: &Arc<FileSystem>) {
    let [original, game] = [30, 60].map(|steps| Rules::load(files).unwrap_or_else(|e| panic!("{e}")).finish(steps));
    let mut found: BTreeMap<(String, String), usize> = BTreeMap::new();
    let mut compare = |a: String, b: String| {
        let words = |text: &str| -> Vec<String> { text.split_inclusive([' ', ',', '(', ')', '[', ']']).map(str::to_string).collect() };
        let (class, mut field) = (a.split(' ').next().unwrap_or("").to_string(), String::new());
        for (a, b) in words(&a).iter().zip(&words(&b)) {
            let plain = |it: &str| it.trim_end_matches([' ', ',', '(', ')', '[', ']']).to_string();
            if let Some(name) = plain(a).strip_suffix(':') {
                field = name.to_string()
            }
            if a != b {
                let ratio = plain(b).parse::<f64>().unwrap_or(0.0) / plain(a).parse::<f64>().unwrap_or(1.0);
                let ratio = if field.contains("riction") {
                    "of two steps as much as of one".into()
                } else {
                    format!("{ratio:.4}").trim_end_matches('0').trim_end_matches('.').to_string()
                };
                *found.entry((format!("{class}.{field}"), ratio)).or_default() += 1
            }
        }
    };
    compare(format!("{:?}", original.TheGlobalData), format!("{:?}", game.TheGlobalData));
    compare(format!("{:?}", original.TheAIData), format!("{:?}", game.TheAIData));
    macro_rules! stores {
        ($($store:ident)*) => { $(original.$store.iter().zip(game.$store.iter()).for_each(|((_, a), (_, b))| compare(format!("{a:?}"), format!("{b:?}")));)* };
    }
    stores!(TheWeaponStore TheLocomotorStore TheSpecialPowerStore TheUpgradeCenter TheObjectCreationListStore TheThingFactory);
    for at in 0..original.moduleDatas.len() as u32 {
        compare(format!("{:?}", original.moduleDatas.whole(at)), format!("{:?}", game.moduleDatas.whole(at)))
    }
    for ((field, ratio), count) in found {
        println!("{field}\t{ratio}\t{count}")
    }
}

/// Each line of the input is the type of a module, its name and a token.
pub fn tokens() {
    let mut rules = Rules::default();
    for words in std::io::read_to_string(std::io::stdin()).unwrap().lines() {
        let [moduleType, name, token] = words.split(' ').collect::<Vec<_>>()[..] else { panic!("{words}") };
        let known = findModuleTemplate(name.as_bytes(), enums::ModuleType(moduleType.parse().unwrap())).is_some_and(|module| {
            let text = format!("{token} =\nEnd\n");
            let error = (module.newModuleData)(&mut INI::new(text.as_bytes(), b"", INILoadType::INI_LOAD_OVERWRITE, None), &mut rules).err();
            !error.is_some_and(|e| e.to_string().contains(&format!("Unknown field '{token}'")))
        });
        if !known {
            println!("{words}")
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

/// A line for each bone: the thing, its module, the state, the name of the bone, its number and its matrix in bits.
pub fn bones(files: &Arc<FileSystem>) {
    let rules = Rules::load(files).unwrap_or_else(|e| panic!("{e}"));
    let mut out = std::io::BufWriter::new(std::io::stdout());
    for (_, thing) in rules.TheThingFactory.iter() {
        rules.eachBone(thing, |module, state, name, index, mtx| {
            let bits: Vec<String> = mtx.Row.iter().flatten().map(|x| format!("{:08x}", (x + 0.0).to_bits())).collect();
            writeln!(out, "{}|{module}|{state}|{name}|{index}|{}", text::shown(&thing.m_nameString), bits.join(" ")).unwrap()
        })
    }
}
