//! Ours and not translated: what the players of a game have chosen over the files and the map: other numbers, new things, bans and limits. docs/balance.md says how somebody writes it, and how it becomes the plain list that
//! stands here. Names, languages and shares are settled by then, so this engine and the one in TypeScript (src/engine/changes.ts) only do what it says, one line after the other.

use crate::ends::{BEGINS, ENDS};
use crate::*;
use ini::Fields;
use std::collections::{BTreeMap, BTreeSet};
use text::shown;

/// What has numbers of its own, by the word with which its block begins in a file
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Kind {
    Object,
    Weapon,
    Armor,
    Locomotor,
    SpecialPower,
    Upgrade,
    Science,
    CommandButton,
    CommandSet,
}
const KINDS: [(&str, Kind); 9] = [
    ("Object", Kind::Object),
    ("Weapon", Kind::Weapon),
    ("Armor", Kind::Armor),
    ("Locomotor", Kind::Locomotor),
    ("SpecialPower", Kind::SpecialPower),
    ("Upgrade", Kind::Upgrade),
    ("Science", Kind::Science),
    ("CommandButton", Kind::CommandButton),
    ("CommandSet", Kind::CommandSet),
];

#[derive(Clone, Debug)]
pub enum Change {
    /// As if the line `field = value` stood in the block of this name. So a value is what the files have there: milliseconds, percent, names.
    Line {
        kind: Kind,
        name: AsciiString,
        /// Of an object its module, by its tag or the name of its class. Empty for what stands in the block of the object itself.
        module: AsciiString,
        field: AsciiString,
        value: AsciiString,
    },
    /// A new one, which begins as a copy of one that is there
    New { kind: Kind, name: AsciiString, like: AsciiString },
    /// One more module for a thing. Its numbers are at first those of its class, or those that a module of another thing has, by its name and the module's tag.
    Module { thing: AsciiString, class: AsciiString, tag: AsciiString, like: Option<(AsciiString, AsciiString)> },
    /// This thing has another weapon, armor or locomotor wherever it had the old one.
    Use { kind: Kind, thing: AsciiString, old: AsciiString, new: AsciiString },
    /// What a label says
    Words { label: AsciiString, text: UnicodeString },
    /// Nobody makes, buys or fires it.
    Ban { kind: Kind, name: AsciiString },
    /// So many of these together a player may have at once.
    Limit { most: i32, things: Vec<AsciiString> },
    /// Places, kinds of teams and scripts: events.rs
    Event(EventLine),
}

/// What nobody may have, and of what nobody may have more: object/src/prorules.rs asks.
#[derive(Clone, Default, Debug)]
pub struct Bans {
    /// The last override of each
    pub things: Vec<ThingTemplateRef>,
    pub upgrades: Vec<UpgradeTemplateRef>,
    pub powers: Vec<SpecialPowerTemplateRef>,
    pub sciences: Vec<ScienceType>,
    pub limits: Vec<(i32, Vec<ThingTemplateRef>)>,
}
impl Bans {
    pub fn isEmpty(&self) -> bool {
        self.things.is_empty() && self.upgrades.is_empty() && self.powers.is_empty() && self.sciences.is_empty() && self.limits.is_empty()
    }
}

/// The list as it stands in the settings of a game: src/engine/changes.ts writes it.
#[derive(Clone, Default, Debug)]
pub struct Changes {
    pub name: String,
    pub version: String,
    pub all: Vec<Change>,
}
/// The first word of a list: another form gets another number.
const FORM: &[u8] = b"B1";

/// A part of it with the letters that would mean something else there: %2A is a star.
fn plain(part: &[u8]) -> Result<Vec<u8>> {
    let mut out = Vec::with_capacity(part.len());
    let mut rest = part;
    while let Some((&c, after)) = rest.split_first() {
        let digit = |at: usize| after.get(at).and_then(|c| (*c as char).to_digit(16));
        rest = match (c, digit(0), digit(1)) {
            (b'%', Some(high), Some(low)) => {
                out.push((high * 16 + low) as u8);
                &after[2..]
            }
            // A list that somebody reads as a whole would end here in the settings of a game.
            (b'%' | b':' | b';', ..) => return error("INI_INVALID_DATA", "a list of changes that is broken"),
            _ => {
                out.push(c);
                after
            }
        }
    }
    Ok(out)
}
impl Changes {
    pub fn read(list: &[u8]) -> Result<Changes> {
        let bad = |line: &[u8]| error("INI_INVALID_DATA", format!("no change that this program knows: {}", shown(line)));
        let mut lines = list.split(|c| *c == b'|');
        let head = lines.next().unwrap_or_default();
        let words = head.split(|c| *c == b'*').map(plain).collect::<Result<Vec<_>>>()?;
        let [form, name, version] = &words[..] else { return bad(head) };
        if form != FORM {
            return bad(head);
        }
        let word = |text: &[u8]| String::from_utf8_lossy(text).into_owned();
        let mut changes = Changes { name: word(name), version: word(version), all: Vec::new() };
        for line in lines {
            let words = line.split(|c| *c == b'*').map(plain).collect::<Result<Vec<_>>>()?;
            let words: Vec<&[u8]> = words.iter().map(|word| &word[..]).collect();
            if let Some(event) = EventLine::read(&words) {
                match event {
                    Some(event) => changes.all.push(Change::Event(event)),
                    None => return bad(line),
                }
                continue;
            }
            let kind = |name: &[u8]| KINDS.iter().find(|(word, _)| word.as_bytes() == name).map(|(_, kind)| *kind);
            let of = |name: &[u8]| AsciiString::from(name);
            let change = match words[..] {
                [b"=", it, name, module, field, value] => {
                    kind(it).map(|kind| Change::Line { kind, name: of(name), module: of(module), field: of(field), value: of(value) })
                }
                [b"+", it, name, like] => kind(it).map(|kind| Change::New { kind, name: of(name), like: of(like) }),
                [b"#", thing, class, tag] => Some(Change::Module { thing: of(thing), class: of(class), tag: of(tag), like: None }),
                [b"#", thing, class, tag, from, old] => {
                    Some(Change::Module { thing: of(thing), class: of(class), tag: of(tag), like: Some((of(from), of(old))) })
                }
                [b">", it, thing, old, new] => kind(it).map(|kind| Change::Use { kind, thing: of(thing), old: of(old), new: of(new) }),
                [b"'", label, text] => Some(Change::Words { label: of(label), text: word(text).as_str().into() }),
                [b"-", it, name] => kind(it).map(|kind| Change::Ban { kind, name: of(name) }),
                [b"<", most, ref things @ ..] => {
                    word(most).parse().ok().map(|most| Change::Limit { most, things: things.iter().map(|name| of(name)).collect() })
                }
                // What its author has written. It is for people.
                [b"~", _] => continue,
                // The pack out of which the list was made, and what is seen or heard of a thing, which is for the page.
                [b"@", _, _, _] => continue,
                [b"^", it, _, _, _] if kind(it).is_some() => continue,
                _ => None,
            };
            match change {
                Some(change) => changes.all.push(change),
                None => return bad(line),
            }
        }
        Ok(changes)
    }
}

/// What the files have for a number: as it is, without a fraction, in milliseconds, a length or an angle a second, percent
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Form {
    Number,
    Whole,
    Time,
    Speed,
    Angle,
    Share,
}
/// What goes along with a number in proportion may come to more than that one may be.
const ALONG: f64 = 100.0;
/// Whether a set could say this line of the block or the module `of`. The one in the page has looked already (src/packs/check.ts), but a program that plays for a room has only the word of its host.
fn isWithin(of: &str, field: &[u8], value: &str) -> bool {
    let number = |form: Form, text: &str| -> Option<f64> {
        let (digits, isShare) = text.strip_suffix('%').map_or((text, false), |digits| (digits, true));
        // Of a number without a fraction the engine reads the digits in front: 0.99 shots are none.
        if matches!(form, Form::Whole | Form::Time) && !digits.strip_prefix('-').unwrap_or(digits).bytes().all(|c| c.is_ascii_digit()) {
            return None;
        }
        let n = digits.parse::<f64>().ok().filter(|n| n.is_finite() && isShare == (form == Form::Share))?;
        Some(if form == Form::Time {
            n / 1000.0
        } else if isShare {
            n / 100.0
        } else {
            n
        })
    };
    ENDS.iter().filter(|(its, ini, ..)| *its == of && ini.as_bytes() == field).any(|(_, _, form, isFirst, least, most, count)| {
        let numbers: Vec<Option<f64>> = value.split(' ').map(|text| number(*form, text)).collect();
        // Numbers of the files are rounded.
        let near = (least.abs() + 1e-4) / 100.0;
        let fits = |n: f64| {
            if *isFirst { (n != 0.0 || *least <= 0.0) && n >= least - near && n <= most * 1.01 } else { (n >= 0.0 || n >= *least) && n <= most * ALONG }
        };
        numbers.len() == *count && numbers.iter().all(|n| n.is_some_and(fits))
    })
}
/// Modules that carry out a power all by themselves, wherever they are: src/packs/births.ts
const SPELLS: [&str; 5] = ["OCLSpecialPower", "CashHackSpecialPower", "SpyVisionSpecialPower", "CleanupAreaPower", "FireWeaponPower"];
/// The same for what names somebody and is no number
fn isWord(kind: Kind, field: &[u8]) -> bool {
    let words: &[&str] = match kind {
        Kind::Object => &["DisplayName", "CommandSet", "WeaponSet", "Prerequisites", "ButtonImage", "SelectPortrait"],
        Kind::Weapon => &["ProjectileObject"],
        Kind::CommandButton => &["Object", "SpecialPower", "TextLabel", "DescriptLabel", "ButtonImage"],
        Kind::CommandSet => &["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"],
        Kind::SpecialPower => &["RequiredScience", "PublicTimer", "SharedSyncedTimer", "ShortcutPower"],
        Kind::Science => &["PrerequisiteSciences"],
        _ => &[],
    };
    words.iter().any(|word| word.as_bytes() == field)
}
/// `class`: of the module, empty for the block itself
fn mayBe(kind: Kind, class: &str, field: &[u8], value: &[u8]) -> bool {
    let Ok(text) = std::str::from_utf8(value) else { return false };
    let isPlain = || value.iter().all(|c| c.is_ascii_alphanumeric() || b"_.-:=, ".contains(c));
    if !class.is_empty() {
        return if class.ends_with("Body") {
            isWithin("Body", field, text)
        } else if SPELLS.contains(&class) {
            field == b"SpecialPowerTemplate" && isPlain() || field == b"StartsPaused" && value == b"No"
        } else {
            isWithin(class, field, text) || BEGINS.iter().any(|(of, ini, begin)| *of == class && ini.as_bytes() == field && *begin == text)
        };
    }
    let name = KINDS.iter().find(|(_, it)| *it == kind).map_or("", |(name, _)| name);
    match (kind, field) {
        (Kind::Armor, b"Armor") => text.split_once(' ').is_some_and(|(_, share)| isWithin(name, field, share)),
        (Kind::Object, b"Scale") => text.parse::<f32>().is_ok_and(|size| (0.2..=5.0).contains(&size)),
        // By chance between two times
        (Kind::Weapon, b"DelayBetweenShots") if text.starts_with("Min:") => text["Min:".len()..].split_once(" Max:").is_some_and(|(least, most)| {
            let number = |time: &str| time.parse::<u32>().ok().filter(|_| isWithin(name, field, time));
            number(least).zip(number(most)).is_some_and(|(least, most)| least <= most)
        }),
        _ => isWord(kind, field) && isPlain() || isWithin(name, field, text),
    }
}

/// So many modules a list gives one thing, and no copy of a copy: with both a short one could fill the memory of the machine that plays for a room. src/packs/check.ts refuses the same.
const MOST_MODULES: usize = 20;
fn isModest(changes: &[Change]) -> bool {
    let mut made = BTreeSet::new();
    let mut modules = BTreeMap::new();
    changes.iter().all(|change| match change {
        Change::New { kind, name, like } => {
            made.insert((*kind as u8, name));
            !made.contains(&(*kind as u8, like))
        }
        Change::Module { thing, .. } => {
            let count = modules.entry(thing).or_insert(0);
            *count += 1;
            *count <= MOST_MODULES
        }
        _ => true,
    })
}

fn nobody<T>(name: &[u8]) -> Result<T> {
    error("INI_INVALID_DATA", format!("there is none of this name: {}", shown(name)))
}
/// The last override of whatever has this name
fn last<T>(rules: &mut Rules, store: fn(&mut Rules) -> &mut Overridables<T>, name: &[u8]) -> Result<Ref<T>> {
    let key = rules.TheNameKeyGenerator.nameToKey(name);
    let all = store(rules);
    let at = all.find(key);
    if at.is_none() { nobody(name) } else { Ok(all.getFinalOverride(at)) }
}
/// Reads the lines into it.
fn into<T: Clone + Fields<Rules>>(rules: &mut Rules, ini: &mut INI, store: fn(&mut Rules) -> &mut Overridables<T>, name: &[u8]) -> Result<()> {
    let at = last(rules, store, name)?;
    let mut template = store(rules)[at].clone();
    ini.initFromINI(&mut template, rules)?;
    store(rules)[at] = template;
    Ok(())
}
/// A copy under another name. `named` gives it what it has alone.
fn copy<T: Clone>(
    rules: &mut Rules,
    store: fn(&mut Rules) -> &mut Overridables<T>,
    name: &[u8],
    like: &[u8],
    named: impl FnOnce(&mut T, NameKeyType, Ref<T>),
) -> Result<()> {
    let from = last(rules, store, like)?;
    let key = rules.TheNameKeyGenerator.nameToKey(name);
    if store(rules).find(key).is_some() {
        return error("INI_INVALID_DATA", format!("there is one already: {}", shown(name)));
    }
    let template = store(rules)[from].clone();
    let at = store(rules).put(key, template, false);
    named(&mut store(rules)[at], key, at);
    Ok(())
}

const THINGS: fn(&mut Rules) -> &mut ThingFactory = |rules| &mut rules.TheThingFactory;
const WEAPONS: fn(&mut Rules) -> &mut WeaponStore = |rules| &mut rules.TheWeaponStore;
const ARMORS: fn(&mut Rules) -> &mut ArmorStore = |rules| &mut rules.TheArmorStore;
const LOCOMOTORS: fn(&mut Rules) -> &mut LocomotorStore = |rules| &mut rules.TheLocomotorStore;
const POWERS: fn(&mut Rules) -> &mut SpecialPowerStore = |rules| &mut rules.TheSpecialPowerStore;
const UPGRADES: fn(&mut Rules) -> &mut UpgradeCenter = |rules| &mut rules.TheUpgradeCenter;
const SCIENCES: fn(&mut Rules) -> &mut ScienceStore = |rules| &mut rules.TheScienceStore;
const BUTTONS: fn(&mut Rules) -> &mut Overridables<CommandButton> = |rules| &mut rules.TheControlBar.m_commandButtons;
const SETS: fn(&mut Rules) -> &mut Overridables<CommandSet> = |rules| &mut rules.TheControlBar.m_commandSets;

impl Rules {
    /// The changes of a game, one after the other, over the files and the map. It goes before `finish`. An error says which one cannot be, and the rules are not to be used then.
    pub fn change(&mut self, changes: &[Change]) -> Result<()> {
        assert!(self.rate == 0, "changes come before `finish`");
        if changes.is_empty() {
            return Ok(());
        }
        if !isModest(changes) {
            return error("INI_INVALID_DATA", "more than a set gives one thing");
        }
        let mut own = Vec::new();
        changes.iter().try_for_each(|it| self.changeOne(it, &mut own).map_err(|e| e.inside(format!("{it:?}\n"))))?;
        if let Some(line) = noEvents(&self.TheEvents) {
            return error("INI_INVALID_DATA", format!("no set says this: {line:?}"));
        }
        WeaponStore::postProcessLoad(self);
        Ok(())
    }
    /// `own`: the things that have their modules for themselves already
    fn changeOne(&mut self, it: &Change, own: &mut Vec<ThingTemplateRef>) -> Result<()> {
        match it {
            Change::Line { kind, name, module, field, value } => self.changeLine(*kind, name, module, field, value, own),
            Change::New { kind, name, like } => {
                self.newLike(*kind, name, like)?;
                // What the other one is from now on does not touch it.
                if *kind == Kind::Object {
                    self.withOwnData(name, own)?;
                }
                Ok(())
            }
            Change::Module { thing, class, tag, like } => self.addModule(thing, class, tag, like.as_ref()),
            Change::Use { kind, thing, old, new } => self.useInstead(*kind, thing, old, new, own),
            Change::Words { label, text } => {
                self.TheGameText.add(label.clone(), text.clone());
                Ok(())
            }
            Change::Ban { kind, name } => {
                match kind {
                    Kind::Object => {
                        let it = last(self, THINGS, name)?;
                        self.TheBans.things.push(it)
                    }
                    Kind::Upgrade => {
                        let it = last(self, UPGRADES, name)?;
                        self.TheBans.upgrades.push(it)
                    }
                    Kind::SpecialPower => {
                        let it = last(self, POWERS, name)?;
                        self.TheBans.powers.push(it)
                    }
                    Kind::Science => {
                        let it = self.scanScience(name)?;
                        self.TheBans.sciences.push(it)
                    }
                    _ => return error("INI_INVALID_DATA", "nobody can ban that"),
                }
                Ok(())
            }
            Change::Limit { most, things } => {
                let things = things.iter().map(|name| last(self, THINGS, name)).collect::<Result<_>>()?;
                self.TheBans.limits.push((*most, things));
                Ok(())
            }
            Change::Event(line) => {
                self.TheEvents.push(line.clone());
                Ok(())
            }
        }
    }

    fn changeLine(&mut self, kind: Kind, name: &[u8], module: &[u8], field: &[u8], value: &[u8], own: &mut Vec<ThingTemplateRef>) -> Result<()> {
        if [field, value].iter().any(|text| text.iter().any(|c| matches!(c, b'\n' | b';' | 0))) {
            return error("INI_INVALID_DATA", "more than a line");
        }
        let class = if module.is_empty() { "" } else { self.classOf(name, module)? };
        if !mayBe(kind, class, field, value) {
            return error("INI_INVALID_DATA", "no set says this");
        }
        // What somebody needs to build a thing, and its weapons, are blocks of their own: their lines stand side by side here, and nothing else is in them.
        let lines: &[&[u8]] = match field {
            b"Prerequisites" if kind == Kind::Object && module.is_empty() => &[b"Object = ", b"Science = "],
            b"WeaponSet" if kind == Kind::Object && module.is_empty() => &[b"Conditions = ", b"Weapon = "],
            _ => &[],
        };
        let isBlock = !lines.is_empty();
        if isBlock && !value.is_empty() && !value.split(|c| *c == b',').all(|line| lines.iter().any(|word| line.starts_with(word))) {
            return error("INI_INVALID_DATA", "something else belongs here");
        }
        let mut text = if isBlock {
            let lines: Vec<u8> = value.iter().map(|c| if *c == b',' { b'\n' } else { *c }).collect();
            [field, b"\n", &lines, b"\nEnd\nEnd\n"].concat()
        } else {
            [field, b" = ", value, b"\nEnd\n"].concat()
        };
        INI::ready(&mut text);
        let ini = &mut INI::new(&text, b"changes", INILoadType::INI_LOAD_CREATE_OVERRIDES, None);
        match kind {
            Kind::Weapon => into(self, ini, WEAPONS, name),
            Kind::Armor => into(self, ini, ARMORS, name),
            Kind::Locomotor => into(self, ini, LOCOMOTORS, name),
            Kind::SpecialPower => into(self, ini, POWERS, name),
            Kind::Upgrade => into(self, ini, UPGRADES, name),
            Kind::Science => into(self, ini, SCIENCES, name),
            Kind::CommandButton => into(self, ini, BUTTONS, name),
            Kind::CommandSet => into(self, ini, SETS, name),
            Kind::Object if module.is_empty() => {
                let at = last(self, THINGS, name)?;
                if field == b"WeaponSet" {
                    // In the files each one of them stands beside the others.
                    self.TheThingFactory[at].m_weaponTemplateSets.clear()
                }
                into(self, ini, THINGS, name)?;
                if field == b"Prerequisites" {
                    self.resolveNames(at)
                }
                Ok(())
            }
            Kind::Object => {
                let at = self.withOwnData(name, own)?;
                let info =
                    self.TheThingFactory[at].m_behaviorModuleInfo.iter().find(|info| info.m_moduleTag.as_bytes() == module || info.first.as_bytes() == module);
                let Some(module) = info.map(|info| info.data) else { return error("INI_INVALID_DATA", "it has no such module") };
                let mut data = self.moduleDatas.whole(module).copy();
                ini.initFromINI(&mut Whole(&mut *data), self)?;
                self.moduleDatas.replace(module, data);
                Ok(())
            }
        }
    }
    fn classOf(&mut self, thing: &[u8], module: &[u8]) -> Result<&'static str> {
        let at = last(self, THINGS, thing)?;
        let modules = &self.TheThingFactory[at].m_behaviorModuleInfo;
        let info = modules.iter().find(|info| info.m_moduleTag.as_bytes() == module || info.first.as_bytes() == module);
        info.map_or_else(|| error("INI_INVALID_DATA", "it has no such module"), |info| Ok(info.first))
    }
    /// Things that began as copies of one share the data of their modules: this one gets its own.
    fn withOwnData(&mut self, name: &[u8], own: &mut Vec<ThingTemplateRef>) -> Result<ThingTemplateRef> {
        let at = last(self, THINGS, name)?;
        if own.contains(&at) {
            return Ok(at);
        }
        own.push(at);
        let mut modules = std::mem::take(&mut self.TheThingFactory[at].m_behaviorModuleInfo);
        for info in &mut modules {
            let copy = self.moduleDatas.whole(info.data).copy();
            info.data = self.moduleDatas.push(copy)
        }
        self.TheThingFactory[at].m_behaviorModuleInfo = modules;
        Ok(at)
    }

    fn newLike(&mut self, kind: Kind, name: &[u8], like: &[u8]) -> Result<()> {
        match kind {
            Kind::Weapon => copy(self, WEAPONS, name, like, |it, key, _| (it.m_name, it.m_nameKey) = (name.into(), key)),
            Kind::Armor => copy(self, ARMORS, name, like, |_, _, _| {}),
            Kind::Locomotor => copy(self, LOCOMOTORS, name, like, |it, _, _| it.m_name = name.into()),
            Kind::CommandButton => copy(self, BUTTONS, name, like, |it, _, _| it.m_name = name.into()),
            Kind::CommandSet => copy(self, SETS, name, like, |it, _, _| it.m_name = name.into()),
            Kind::SpecialPower => {
                self.m_nextSpecialPowerID += 1;
                let id = self.m_nextSpecialPowerID;
                copy(self, POWERS, name, like, |it, _, _| (it.m_name, it.m_id) = (name.into(), id))
            }
            Kind::Object => {
                self.m_nextTemplateID = self.m_nextTemplateID.wrapping_add(1);
                let id = self.m_nextTemplateID;
                copy(self, THINGS, name, like, |it, _, at| {
                    (it.m_this, it.m_templateID, it.m_nameString) = (at, id, name.into());
                    it.m_buildVariations.clear();
                    it.m_weaponTemplateSets.iter_mut().for_each(|set| set.m_thingTemplate = at)
                })
            }
            Kind::Upgrade | Kind::Science => error("INI_INVALID_DATA", "there is no new one of this kind yet"),
        }
    }
    fn addModule(&mut self, thing: &[u8], class: &[u8], tag: &[u8], like: Option<&(AsciiString, AsciiString)>) -> Result<()> {
        // Another one may need what this thing does not have.
        let isOne = |name: &str| name.as_bytes() == class;
        let mayBe = if like.is_some() { SPELLS.iter().any(|name| isOne(name)) } else { BEGINS.iter().any(|(of, ..)| isOne(of)) };
        if !mayBe {
            return error("INI_INVALID_DATA", "no set gives anybody such a module");
        }
        let at = last(self, THINGS, thing)?;
        let Some(module) = findModuleTemplate(class, enums::ModuleType::MODULETYPE_BEHAVIOR) else {
            return error("INI_INVALID_DATA", "there is no such class");
        };
        if self.TheThingFactory[at].m_behaviorModuleInfo.iter().any(|info| info.m_moduleTag.as_bytes() == tag) {
            return error("INI_INVALID_DATA", "this tag is taken");
        }
        let ini = &mut INI::new(b"End\n", b"changes", INILoadType::INI_LOAD_CREATE_OVERRIDES, None);
        let mut data = match like {
            None => (module.newModuleData)(ini, self)?,
            Some((from, old)) => {
                let from = last(self, THINGS, from)?;
                let pattern = self.TheThingFactory[from].m_behaviorModuleInfo.iter().find(|info| info.first.as_bytes() == class && info.m_moduleTag == *old);
                let Some(pattern) = pattern else { return nobody(old) };
                self.moduleDatas.whole(pattern.data).copy()
            }
        };
        data.setModuleTagNameKey(self.TheNameKeyGenerator.nameToKey(tag));
        let data = self.moduleDatas.push(data);
        self.TheThingFactory[at].m_behaviorModuleInfo.push(ModuleInfo {
            first: module.name,
            m_moduleTag: tag.into(),
            class: module.class,
            data,
            interfaceMask: module.interfaces(),
            ..Default::default()
        });
        Ok(())
    }
    fn useInstead(&mut self, kind: Kind, thing: &[u8], old: &[u8], new: &[u8], own: &mut Vec<ThingTemplateRef>) -> Result<()> {
        // What stands in a thing is the first template of a name and not its last override.
        fn first<T>(rules: &mut Rules, store: fn(&mut Rules) -> &mut Overridables<T>, name: &[u8]) -> Result<Ref<T>> {
            last(rules, store, name)?;
            let key = rules.TheNameKeyGenerator.nameToKey(name);
            Ok(store(rules).find(key))
        }
        fn replace<'a, T: 'a>(all: impl Iterator<Item = &'a mut Ref<T>>, old: Ref<T>, new: Ref<T>) {
            all.filter(|it| **it == old).for_each(|it| *it = new)
        }
        match kind {
            Kind::Weapon => {
                let (old, new, at) = (first(self, WEAPONS, old)?, first(self, WEAPONS, new)?, last(self, THINGS, thing)?);
                replace(self.TheThingFactory[at].m_weaponTemplateSets.iter_mut().flat_map(|set| &mut set.m_template), old, new)
            }
            Kind::Armor => {
                let (old, new, at) = (first(self, ARMORS, old)?, first(self, ARMORS, new)?, last(self, THINGS, thing)?);
                replace(self.TheThingFactory[at].m_armorTemplateSets.iter_mut().map(|set| &mut set.m_template), old, new)
            }
            Kind::Locomotor => {
                let (old, new, at) = (first(self, LOCOMOTORS, old)?, first(self, LOCOMOTORS, new)?, self.withOwnData(thing, own)?);
                let Some(ai) = self.TheThingFactory[at].friend_getAIModuleInfo(self) else { return error("INI_INVALID_DATA", "it does not move") };
                let data = self.moduleDatas.get_mut::<AIUpdateModuleData>(ai);
                replace(data.m_locomotorTemplates.iter_mut().flat_map(|(_, templates)| templates), old, new)
            }
            _ => return error("INI_INVALID_DATA", "no thing has such a one"),
        }
        Ok(())
    }
}

struct Whole<'a>(&'a mut dyn ModuleData);
impl Fields<Rules> for Whole<'_> {
    fn field(&mut self, name: &str, ini: &mut INI, rules: &mut Rules) -> Result<bool> {
        self.0.field(name, ini, rules)
    }
}
