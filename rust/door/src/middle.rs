//! `door watch ... middle=900`: each so many 30ths of a second another door is opened out of the state of the game, as for somebody who watches late or whose page is loaded again. Is he told of all that goes on there what those know who have
//! been there from the beginning?

use crate::{Words, begin, files};
use door::Door;
use object::{Object, Rules};
use seen::KIND;
use std::collections::{BTreeMap, BTreeSet};
use world::World;

/// What goes on with whom
type GoesOn = BTreeSet<(u32, String)>;

pub(crate) struct Middle {
    world: World,
    /// Of each: how often both doors had it, only the first one, and only the one in the middle
    counts: BTreeMap<String, [u32; 3]>,
    notes: BTreeMap<(u8, i64), [Option<String>; 2]>,
}
impl Middle {
    pub fn new(words: &Words, settings: &str) -> Result<Middle, String> {
        Ok(Middle { world: begin(words, &files(words), settings)?.0, counts: BTreeMap::new(), notes: BTreeMap::new() })
    }
    pub fn compare(&mut self, w: &World, first: &Door) -> Result<(), String> {
        let mut state = Vec::new();
        w.put_state(&mut state);
        self.world.take_state(&mut &state[..]).map_err(|error| error.0)?;
        let mut second = Door::new(&mut self.world);
        second.look(&mut self.world);
        let [old, new] = [first, &second].map(|door| goesOn(w, door));
        for it in old.union(&new) {
            let which = if !new.contains(it) {
                1
            } else if !old.contains(it) {
                2
            } else {
                0
            };
            self.counts.entry(it.1.clone()).or_default()[which] += 1
        }
        self.rows(w, &first.world, &second.world);
        self.memories(w, first, &second);
        Ok(())
    }
    /// What each player has on his screen of the buildings that he does not see now
    fn memories(&mut self, w: &World, first: &Door, second: &Door) {
        let list = w.the::<object::PlayerList>();
        let players = (0..list.m_players.len()).filter(|player| w[list.m_players[*player]].m_isPlayableSide && !w[list.m_players[*player]].isPlayerObserver());
        for player in players {
            let [old, new] = [(first, w), (second, &self.world)]
                .map(|(door, w)| door.memories(w, player as u8).things.into_iter().map(|it| (it.id, it)).collect::<BTreeMap<_, _>>());
            for id in old.keys().chain(new.keys().filter(|id| !old.contains_key(id))) {
                let whose = w.find::<Object>(*id).map_or("one that is gone".into(), |it| w.rules::<Rules>().thing(w[it].m_template).m_nameString.clone());
                let (which, what) = match (old.get(id), new.get(id)) {
                    (Some(_), None) => (1, "is there"),
                    (None, Some(_)) => (2, "is there"),
                    (Some(a), Some(b)) if a.owner != b.owner || a.seemsOwner != b.seemsOwner => (1, "owner"),
                    (Some(a), Some(b)) if a.health != b.health || a.conditions != b.conditions || a.seemsConditions != b.seemsConditions => (1, "health"),
                    _ => (0, "same"),
                };
                self.counts.entry(format!("MEMORY {what}")).or_default()[which] += 1;
                if which != 0 {
                    self.counts.entry(format!("MEMORY {what} of {}", String::from_utf8_lossy(&whose))).or_default()[which] += 1
                }
            }
        }
    }
    /// And whether each thing looks the same: how often a field is another one
    fn rows(&mut self, w: &World, first: &seen::World, second: &seen::World) {
        let others: BTreeMap<u32, &seen::Thing> = second.things.iter().map(|it| (it.id, it)).collect();
        for it in &first.things {
            let whose = w.find::<Object>(it.id).map(|it| w.rules::<Rules>().thing(w[it].m_template).m_nameString.clone()).unwrap_or_default();
            let Some(other) = others.get(&it.id) else {
                self.counts.entry(format!("ROW {}", String::from_utf8_lossy(&whose))).or_default()[1] += 1;
                continue;
            };
            let holder = |world: &seen::World, it: &seen::Thing| it.holder.map(|row| world.things[row as usize].id);
            let same = |a: f32, b: f32| (a - b).abs() < 0.01;
            let fields = [
                ("marks", it.marks == other.marks),
                ("owner", it.owner == other.owner && it.seemsOwner == other.seemsOwner),
                ("look", it.look == other.look && it.seemsLook == other.seemsLook),
                ("outfit", it.outfit == other.outfit && it.seemsOutfit == other.seemsOutfit),
                ("place", same(it.x, other.x) && same(it.y, other.y) && same(it.high, other.high)),
                ("angle", same(it.angle, other.angle)),
                ("turret", same(it.turret, other.turret) && same(it.pitch, other.pitch)),
                ("health", it.health == other.health && it.level == other.level && it.built == other.built),
                ("conditions", it.conditions == other.conditions),
                ("seemsConditions", it.seemsConditions == other.seemsConditions),
                ("task", it.task == other.task && it.seemsTask == other.seemsTask),
                ("load", it.load == other.load && it.seemsLoad == other.seemsLoad),
                ("progress", it.progress == other.progress),
                ("holder", holder(first, it) == holder(second, other)),
            ];
            for (name, isSame) in fields {
                let count = self.counts.entry(format!("FIELD {name}")).or_default();
                count[if isSame { 0 } else { 1 }] += 1;
                if !isSame {
                    if name == "task" && self.counts.get("FIELD task").is_none_or(|it| it[1] < 12) {
                        println!("  task of {} {}: {:x} | {:x}", it.id, String::from_utf8_lossy(&whose), it.task, other.task)
                    }
                    self.counts.entry(format!("FIELD {name} of {}", String::from_utf8_lossy(&whose))).or_default()[1] += 1
                }
            }
        }
        for (names, world) in [(0, first), (1, second)] {
            for note in &world.notes {
                let about = match note.about {
                    seen::About::Thing(row) => world.things[row as usize].id as i64,
                    seen::About::Player(player) => -(player as i64) - 1,
                };
                let key = (note.kind, about);
                let text = format!(
                    "{:?} {:?}",
                    note.words,
                    note.names.iter().map(|name| String::from_utf8_lossy(&world.names[*name as usize]).into_owned()).collect::<Vec<_>>()
                );
                self.notes.entry(key).or_default()[names] = Some(text)
            }
        }
        for ((kind, about), [a, b]) in std::mem::take(&mut self.notes) {
            let which = if a == b {
                0
            } else if b.is_none() {
                1
            } else if a.is_none() {
                2
            } else {
                3
            };
            let key = format!("NOTE {kind}{}", if which == 3 { " says something else" } else { "" });
            self.counts.entry(key).or_default()[which.min(2)] += 1;
            if which == 3 && self.counts[&format!("NOTE {kind} says something else")][2] < 3 {
                println!("  note {kind} about {about}: {} | {}", a.unwrap_or_default(), b.unwrap_or_default())
            }
        }
    }
    pub fn say(&self) {
        println!("what goes on: both doors, only the first one, only the one that was opened in the middle");
        self.counts.iter().for_each(|(what, [both, first, middle])| println!("{both:7} {first:7} {middle:7}  {what}"))
    }
}

fn goesOn(w: &World, door: &Door) -> GoesOn {
    let kinds = [
        (KIND::LOOP, "sound"),
        (KIND::SMOKE, "smoke"),
        (KIND::TINT, "color"),
        (KIND::UPLINK, "particle cannon"),
        (KIND::DECAL, "circle"),
        (KIND::HIDDEN, "hidden"),
        (KIND::GRID, "grid"),
        (KIND::SUB_OBJECTS, "parts"),
        (KIND::GUNS, "guns at windows"),
        (KIND::LASER, "beam"),
        (KIND::DEBRIS, "debris"),
        (KIND::ROPE, "rope"),
        (KIND::WAVE, "wave"),
        (KIND::OFFSET, "beside its place"),
        (KIND::ANIMATION_AT, "picture of an animation"),
    ];
    let mut all = GoesOn::new();
    for (row, events) in &door.world.lasting {
        for event in events {
            let kind = kinds.iter().find(|(kind, _)| *kind == event.kind).map_or("something else", |(_, name)| name);
            let name = match event.kind {
                KIND::LOOP | KIND::SMOKE | KIND::DECAL => String::from_utf8_lossy(&door.world.names[event.number as usize]).into_owned(),
                _ => String::new(),
            };
            let id = door.world.things[*row as usize].id;
            let whose = w.find::<Object>(id).map(|it| w.rules::<Rules>().thing(w[it].m_template).m_nameString.clone()).unwrap_or_default();
            all.insert((id, format!("{kind} {name} of {}", String::from_utf8_lossy(&whose))));
        }
    }
    all
}
