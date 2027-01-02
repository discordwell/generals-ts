//! A World as words of 32 bits, as src/seen/words.ts writes and reads it: so a test can hold this host against the one in TypeScript over the same worlds, and the proof in judge/seen looks at what this engine gives.

use crate::kinds::wordsOf;
use crate::world::{About, At, Event, For, NOBODY, Note, Players, Thing, World};

fn putSet(to: &mut Vec<i32>, set: Players) {
    to.extend([0, 32, 64, 96].map(|shift| (set >> shift) as i32))
}
fn whom(to: For) -> [i32; 2] {
    match to {
        For::Place => [0, NOBODY as i32],
        For::Thing => [1, NOBODY as i32],
        For::Side(player) => [2, player as i32],
        For::One(player) => [3, player as i32],
        // Only a program that gets arrays has these, and no test in two languages.
        For::All | For::Of(_) => [4, NOBODY as i32],
    }
}
fn putEvents(to: &mut Vec<i32>, all: &[Event]) {
    to.push(all.len() as i32);
    for it in all {
        to.extend([it.kind as i32, it.number as i32]);
        to.extend(it.at.map(bits));
        to.extend([it.cell.map_or(-1, |cell| cell as i32), it.things.len() as i32]);
        to.extend(it.things.iter().map(|row| row.map_or(-1, |row| row as i32)));
        to.push(it.end.is_some() as i32);
        to.extend(it.end.iter().flatten().map(|it| bits(*it)));
        to.push(it.more.len() as i32);
        to.extend(&it.more);
        to.extend(whom(it.to));
        to.push(it.isSure as i32)
    }
}
fn bits(value: f32) -> i32 {
    value.to_bits() as i32
}

impl World {
    /// Cells only where they have turned, all of them in the first World of a game. So many names have been put before.
    pub fn put(&self, to: &mut Vec<i32>, names: usize) {
        to.extend([self.frame, self.things.len() as i32, self.cellsWide as i32, self.cellsHigh as i32, bits(self.across), self.turned.len() as i32]);
        for cell in &self.turned {
            to.push(*cell as i32);
            putSet(to, self.clear[*cell as usize]);
            putSet(to, self.explored[*cell as usize])
        }
        let players = self.allies.iter().rposition(|allies| *allies != 0).map_or(0, |last| last + 1);
        to.push(players as i32);
        self.allies[..players].iter().for_each(|allies| putSet(to, *allies));
        for it in &self.things {
            to.extend([
                it.id as i32,
                it.marks as i32,
                it.owner as i32,
                it.look as i32,
                it.seemsLook as i32,
                it.seemsOwner as i32,
                it.outfit as i32,
                it.seemsOutfit as i32,
                it.built as i32,
                it.level as i32,
            ]);
            to.extend([it.task as i32, it.load as i32, it.progress as i32, it.seemsTask as i32, it.seemsLoad as i32, it.holder.map_or(-1, |row| row as i32)]);
            to.extend([it.x, it.y, it.high, it.angle, it.turret, it.pitch, it.speed, it.drift, it.climb, it.health].map(bits));
            to.extend(it.conditions.iter().chain(&it.seemsConditions).map(|word| *word as i32));
            let cells = self.cellsOf(it);
            to.push(cells.len() as i32);
            to.extend(cells.iter().map(|cell| *cell as i32))
        }
        to.push(self.facts.len() as i32);
        for facts in &self.facts {
            to.push(facts.len() as i32);
            to.extend(facts)
        }
        to.push((self.names.len() - names) as i32);
        self.names[names..].iter().for_each(|name| to.extend(wordsOf(name)));
        putEvents(to, &self.events);
        to.push(self.lasting.len() as i32);
        for (row, events) in &self.lasting {
            to.push(*row as i32);
            putEvents(to, events)
        }
        to.push(self.notes.len() as i32);
        for note in &self.notes {
            let (isOfThing, about) = match note.about {
                About::Thing(row) => (1, row as i32),
                About::Player(player) => (0, player as i32),
            };
            to.extend([note.kind as i32, about, isOfThing]);
            to.extend(whom(note.to));
            to.push(note.words.len() as i32);
            to.extend(&note.words);
            to.push(note.things.len() as i32);
            to.extend(note.things.iter().map(|row| row.map_or(-1, |row| row as i32)));
            to.push(note.names.len() as i32);
            to.extend(note.names.iter().map(|name| *name as i32))
        }
    }

    /// The next World out of these words, over the one before. None at their end. Only a test reads them: what does not fit stops it.
    pub fn take(&mut self, from: &mut &[i32]) -> Option<()> {
        if from.is_empty() {
            return None;
        }
        let from = &mut Words(from);
        self.turn();
        self.frame = from.next();
        let count = from.next();
        (self.cellsWide, self.cellsHigh, self.across) = (from.next() as u32, from.next() as u32, from.float());
        let cells = (self.cellsWide * self.cellsHigh) as usize;
        self.clear.resize(cells, 0);
        self.explored.resize(cells, 0);
        self.turned = from.list(|from| {
            let cell = from.next();
            self.clear[cell as usize] = from.set();
            self.explored[cell as usize] = from.set();
            cell as u32
        });
        self.allies = from.list(Words::set);
        for _ in 0..count {
            let [id, marks, owner, look, seemsLook, seemsOwner, outfit, seemsOutfit, built, level, task, load, progress, seemsTask, seemsLoad, holder] =
                std::array::from_fn(|_| from.next());
            let [x, y, high, angle, turret, pitch, speed, drift, climb, health] = std::array::from_fn(|_| from.float());
            let [conditions, seemsConditions] = std::array::from_fn(|_| std::array::from_fn(|_| from.next() as u32));
            let first = self.cells.len() as u32;
            self.cells.extend(from.list(|from| from.next() as u32));
            self.things.push(Thing {
                id: id as u32,
                marks: marks as u16,
                owner: owner as u8,
                look: look as u16,
                seemsLook: seemsLook as u16,
                seemsOwner: seemsOwner as u8,
                outfit: outfit as u32,
                seemsOutfit: seemsOutfit as u32,
                built: built as u8,
                level: level as u8,
                task: task as u16,
                load: load as u16,
                progress: progress as u16,
                seemsTask: seemsTask as u16,
                seemsLoad: seemsLoad as u16,
                holder: u32::try_from(holder).ok(),
                x,
                y,
                high,
                angle,
                turret,
                pitch,
                speed,
                drift,
                climb,
                health,
                conditions,
                seemsConditions,
                cells: [first, self.cells.len() as u32],
            })
        }
        self.facts = from.list(|from| from.list(Words::next));
        for _ in 0..from.next() {
            let long = from.next() as usize;
            let bytes: Vec<u8> = (0..long.div_ceil(4)).flat_map(|_| from.next().to_le_bytes()).collect();
            self.names.push(bytes[..long].to_vec())
        }
        self.events = from.events();
        self.lasting = from.list(|from| (from.next() as u32, from.events()));
        self.notes = from.list(|from| {
            let (kind, about, isOfThing) = (from.next() as u8, from.next(), from.next() != 0);
            let about = if isOfThing { About::Thing(about as u32) } else { About::Player(about as u8) };
            let (to, words, things) = (from.whom(), from.list(Words::next), from.list(|from| u32::try_from(from.next()).ok()));
            Note { kind, about, to, words, things, names: from.list(|from| from.next() as u32) }
        });
        self.see();
        Some(())
    }
}
struct Words<'a, 'b>(&'a mut &'b [i32]);
impl Words<'_, '_> {
    fn next(&mut self) -> i32 {
        let (first, rest) = self.0.split_first().expect("more words");
        *self.0 = rest;
        *first
    }
    fn float(&mut self) -> f32 {
        f32::from_bits(self.next() as u32)
    }
    fn set(&mut self) -> Players {
        [0, 32, 64, 96].iter().fold(0, |set, shift| set | (self.next() as u32 as Players) << shift)
    }
    fn list<T>(&mut self, mut one: impl FnMut(&mut Self) -> T) -> Vec<T> {
        (0..self.next()).map(|_| one(self)).collect()
    }
    fn whom(&mut self) -> For {
        let (to, player) = (self.next(), self.next() as u8);
        [For::Place, For::Thing, For::Side(player), For::One(player), For::All][to as usize]
    }
    fn place(&mut self) -> At {
        std::array::from_fn(|_| self.float())
    }
    fn events(&mut self) -> Vec<Event> {
        self.list(|from| Event {
            kind: from.next() as u8,
            number: from.next() as u16,
            at: from.place(),
            cell: u32::try_from(from.next()).ok(),
            things: from.list(|from| u32::try_from(from.next()).ok()),
            end: (from.next() != 0).then(|| from.place()),
            more: from.list(Words::next),
            to: from.whom(),
            isSure: from.next() != 0,
        })
    }
}
