//! saves HAND FILE.sav...   loads each saved game and writes it again: is it the same byte for byte? HAND says what the crate `rules` does not have yet of the templates, a line each, until it has them.

use bitflags::{KindOfMaskType, WeaponSetFlags};
use object::*;
use std::sync::Arc;
use text::AsciiString;
use threads::Threads;
use world::Order;

/// Which set has all these names of bits
fn flags<T: bitflags::Names>(names: &str) -> bitflags::BitFlags<T> {
    bitflags::BitFlags::of(names.split_whitespace().map(|name| T::s_bitNameList.iter().position(|it| *it == name).expect("a name of a bit") as i32))
}
fn read(text: &str) -> (Rules, Vec<(u32, AsciiString)>) {
    let mut rules = Rules::default();
    let mut upgrades = Vec::new();
    let mut template = ThingTemplateRef::NONE;
    let mut owners: Vec<(ThingTemplateRef, String)> = Vec::new();
    for line in text.lines() {
        let words: Vec<&str> = line.split('\t').collect();
        match words[..] {
            ["thing", name, kinds] => {
                let key = rules.TheNameKeyGenerator.nameToKey(name.as_bytes());
                let new = ThingTemplate { m_nameString: name.into(), m_kindof: flags(kinds), ..Default::default() };
                template = rules.TheThingFactory.put(key, new, false)
            }
            ["set", conditions, hasWeapons, whose] => {
                let mut set = WeaponTemplateSet { m_types: flags(conditions), ..Default::default() };
                owners.push((template, whose.to_string()));
                if hasWeapons == "true" {
                    set.m_template[0] = Ref::new(0)
                }
                rules.TheThingFactory[template].m_weaponTemplateSets.push(set)
            }
            ["repulsors", are] => rules.m_enableRepulsors = are == "true",
            ["module", class, tag] => {
                let m_moduleTagNameKey = rules.TheNameKeyGenerator.nameToKey(tag.as_bytes());
                let base = UpdateModuleData { base: BehaviorModuleData { m_moduleTagNameKey } };
                let Some(class) = logic::MODULES.iter().find(|it| it.class.name == class).map(|it| it.class.number) else { continue };
                let data = match class {
                    classes::PHYSICS_BEHAVIOR => rules.moduleDatas.add(PhysicsBehaviorModuleData { base, ..Default::default() }),
                    _ => rules.moduleDatas.add(ActiveBodyModuleData { base: BodyModuleData { base: base.base }, ..Default::default() }),
                };
                rules.TheThingFactory[template].m_behaviorModuleInfo.push(ModuleInfo { class, data, ..Default::default() })
            }
            ["upgrade", bit, name] => upgrades.push((bit.parse().expect("a bit"), name.into())),
            ["weapon", name] => {
                let key = rules.TheNameKeyGenerator.nameToKey(name.as_bytes());
                rules.TheWeaponStore.put(key, WeaponTemplate { m_name: name.into(), ..Default::default() }, false);
            }
            ["locomotor", name] => {
                let key = rules.TheNameKeyGenerator.nameToKey(name.as_bytes());
                rules.TheLocomotorStore.put(key, LocomotorTemplate { m_name: name.into(), ..Default::default() }, false);
            }
            _ => panic!("a line that nobody knows: {line}"),
        }
    }
    let mut before = (ThingTemplateRef::NONE, 0);
    for (template, whose) in owners {
        before = (template, if before.0 == template { before.1 + 1 } else { 0 });
        let key = rules.TheNameKeyGenerator.nameToKey(whose.as_bytes());
        rules.TheThingFactory[template].m_weaponTemplateSets[before.1].m_thingTemplate = rules.TheThingFactory.find(key)
    }
    (rules, upgrades)
}

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    let (rules, upgrades) = read(&std::fs::read_to_string(&words[0]).expect("the hand-over"));
    let rules = Arc::new(rules);
    let mut good = 0;
    for file in &words[1..] {
        let bytes = std::fs::read(file).expect("a saved game");
        for order in [Order::Exact, Order::Fast(1)] {
            let again =
                saves::load(&bytes, rules.clone(), upgrades.clone(), order, 0, Arc::new(Threads::new(1))).and_then(|mut w| saves::save(&mut w, rules.clone()));
            match again {
                Err(error) => println!("{file} {order:?}: {}", error.0),
                Ok(again) => {
                    match bytes.iter().zip(&again).position(|(a, b)| a != b).or((bytes.len() != again.len()).then_some(bytes.len().min(again.len()))) {
                        None => good += 1,
                        Some(at) => {
                            if std::env::var("WRITE").is_ok() {
                                std::fs::write(format!("{file}.again"), &again).expect("room for it")
                            }
                            println!("{file} {order:?}: another byte at {at} of {} ({} written)", bytes.len(), again.len())
                        }
                    }
                }
            }
        }
    }
    println!("{good} of {} the same", 2 * (words.len() - 1));
    let _: KindOfMaskType = Default::default();
    let _: WeaponSetFlags = Default::default();
}
