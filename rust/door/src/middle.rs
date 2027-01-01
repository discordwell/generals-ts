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
}
impl Middle {
    pub fn new(words: &Words, settings: &str) -> Result<Middle, String> {
        Ok(Middle { world: begin(words, &files(words), settings)?.0, counts: BTreeMap::new() })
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
        Ok(())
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
