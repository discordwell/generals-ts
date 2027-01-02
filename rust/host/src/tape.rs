//! What the door has read, kept for a while: for those who watch later. Who watches sees everything, so one reading is enough for all of them, whenever they look, and nobody works the match out a second time. Every so often there is a whole one, and between two of these each says what is
//! another than in the one before. Of a whole one and all behind it comes the same `seen::World`, as far as a watcher may read it.

use crate::bytes::*;
use door::{Door, WATCHER};
use seen::{About, Event, For, Note, Thing, World, has};
use std::collections::{BTreeMap, HashMap};

/// Numbers of a thing that stand in one word each, without who carries it and its cells
const WORDS: usize = 25;
const HOLDER: u32 = 1 << WORDS;
const CELLS: u32 = 1 << (WORDS + 1);

/// What both who writes and who reads have of the last reading
#[derive(Default)]
struct Known {
    things: Vec<Thing>,
    cells: Vec<u32>,
    /// By the number of the thing, with the numbers of things in the place of rows
    lasting: BTreeMap<u32, Vec<Event>>,
    notes: BTreeMap<Key, Note>,
    names: usize,
}
/// What a note is about, 0 and the number of a thing or 1 and that of a player, and its kind
type Key = (u8, u32, u8);

fn wordsOf(it: &Thing) -> [u32; WORDS] {
    let two = |low: u16, high: u16| u32::from(low) | u32::from(high) << 16;
    let [c, s] = [it.conditions, it.seemsConditions];
    [
        two(it.marks, u16::from_le_bytes([it.owner, it.seemsOwner])),
        two(it.look, it.seemsLook),
        it.x.to_bits(),
        it.y.to_bits(),
        it.high.to_bits(),
        it.angle.to_bits(),
        it.turret.to_bits(),
        it.pitch.to_bits(),
        it.speed.to_bits(),
        it.drift.to_bits(),
        it.climb.to_bits(),
        it.health.to_bits(),
        two(u16::from_le_bytes([it.built, it.level]), it.progress),
        c[0],
        c[1],
        c[2],
        c[3],
        s[0],
        s[1],
        s[2],
        s[3],
        two(it.task, it.load),
        two(it.seemsTask, it.seemsLoad),
        it.outfit,
        it.seemsOutfit,
    ]
}
fn thingOf(id: u32, w: &[u32; WORDS]) -> Thing {
    let (low, high) = (|i: usize| w[i] as u16, |i: usize| (w[i] >> 16) as u16);
    let ([owner, seemsOwner], [built, level]) = (high(0).to_le_bytes(), low(12).to_le_bytes());
    let real = |i: usize| f32::from_bits(w[i]);
    Thing {
        id,
        marks: low(0),
        owner,
        seemsOwner,
        look: low(1),
        seemsLook: high(1),
        x: real(2),
        y: real(3),
        high: real(4),
        angle: real(5),
        turret: real(6),
        pitch: real(7),
        speed: real(8),
        drift: real(9),
        climb: real(10),
        health: real(11),
        built,
        level,
        progress: high(12),
        conditions: [w[13], w[14], w[15], w[16]],
        seemsConditions: [w[17], w[18], w[19], w[20]],
        task: low(21),
        load: high(21),
        seemsTask: low(22),
        seemsLoad: high(22),
        outfit: w[23],
        seemsOutfit: w[24],
        holder: None,
        cells: [0; 2],
    }
}
fn cellsOf<'a>(cells: &'a [u32], it: &Thing) -> &'a [u32] {
    &cells[it.cells[0] as usize..it.cells[1] as usize]
}
fn holderOf(things: &[Thing], it: &Thing) -> Option<u32> {
    it.holder.map(|row| things[row as usize].id)
}
fn rowsOf(things: &[Thing]) -> HashMap<u32, u32> {
    things.iter().enumerate().map(|(row, it)| (it.id, row as u32)).collect()
}
/// The same with what `to` says in the place of each row, or number
fn with(event: &Event, to: impl Fn(u32) -> Option<u32>) -> Event {
    Event { things: event.things.iter().map(|it| it.and_then(&to)).collect(), ..event.clone() }
}

// ---- values

fn signed(to: &mut Writer, value: i32) {
    to.uint((value << 1 ^ value >> 31) as u32)
}
fn readSigned(from: &mut &[u8]) -> Read<i32> {
    uint(from).map(|it| (it >> 1) as i32 ^ -((it & 1) as i32))
}
fn option(to: &mut Writer, value: Option<u32>) {
    to.uint(value.map_or(0, |it| it + 1))
}
fn readOption(from: &mut &[u8]) -> Read<Option<u32>> {
    uint(from).map(|it| it.checked_sub(1))
}
fn list<T>(from: &mut &[u8], one: impl Fn(&mut &[u8]) -> Read<T>) -> Read<Vec<T>> {
    let count = upTo(from, 1 << 20)?;
    (0..count).map(|_| one(from)).collect()
}
fn forWhom(to: &mut Writer, whom: &For) {
    match whom {
        For::Place => to.byte(0),
        For::Thing => to.byte(1),
        For::Side(who) => to.put(&[2, *who]),
        For::One(who) => to.put(&[3, *who]),
        For::All => to.byte(4),
        For::Of(who) => {
            to.byte(5);
            to.put(&who.to_le_bytes())
        }
    }
}
fn readForWhom(from: &mut &[u8]) -> Read<For> {
    Ok(match byte(from)? {
        0 => For::Place,
        1 => For::Thing,
        2 => For::Side(byte(from)?),
        3 => For::One(byte(from)?),
        4 => For::All,
        5 => For::Of(u128::from_le_bytes(exactly(from)?)),
        _ => return Err(Malformed),
    })
}
fn writeEvent(to: &mut Writer, it: &Event) {
    to.byte(it.kind);
    to.uint(u32::from(it.number));
    to.byte(u8::from(it.isSure) | u8::from(it.end.is_some()) << 1);
    it.at.iter().chain(it.end.iter().flatten()).for_each(|at| to.word(at.to_bits()));
    option(to, it.cell);
    to.uint(it.things.len() as u32);
    it.things.iter().for_each(|row| option(to, *row));
    to.uint(it.more.len() as u32);
    it.more.iter().for_each(|word| signed(to, *word));
    forWhom(to, &it.to)
}
fn readEvent(from: &mut &[u8]) -> Read<Event> {
    let (kind, number, flags) = (byte(from)?, upTo(from, 0xffff)? as u16, byte(from)?);
    let place = |from: &mut &[u8]| Ok([f32::from_bits(word(from)?), f32::from_bits(word(from)?), f32::from_bits(word(from)?)]);
    let at = place(from)?;
    let end = if flags & 2 != 0 { Some(place(from)?) } else { None };
    Ok(Event {
        kind,
        number,
        at,
        end,
        cell: readOption(from)?,
        things: list(from, readOption)?,
        more: list(from, readSigned)?,
        to: readForWhom(from)?,
        isSure: flags & 1 != 0,
    })
}
fn writeNote(to: &mut Writer, it: &Note) {
    forWhom(to, &it.to);
    to.uint(it.words.len() as u32);
    it.words.iter().for_each(|word| signed(to, *word));
    to.uint(it.things.len() as u32);
    it.things.iter().for_each(|id| option(to, *id));
    to.uint(it.names.len() as u32);
    it.names.iter().for_each(|name| to.uint(*name))
}

/// Who writes
#[derive(Default)]
pub struct Tape(Known);
impl Tape {
    /// A reading, behind `World::see`. `isWhole`: with everything, for whoever begins with it
    pub fn write(&mut self, world: &World, isWhole: bool) -> Vec<u8> {
        if isWhole {
            self.0 = Known::default()
        }
        let (known, to) = (&mut self.0, &mut Writer::default());
        to.flag(isWhole);
        to.word(world.frame as u32);
        if isWhole {
            [world.across.to_bits(), world.cellsWide, world.cellsHigh].into_iter().for_each(|it| to.word(it))
        }
        to.uint((world.names.len() - known.names) as u32);
        world.names[known.names..].iter().for_each(|name| to.blob(name));
        known.names = world.names.len();
        let before = rowsOf(&known.things);
        // Which of them are there, in their order: so many of those before from a row on, or so many new ones
        let mut runs: Vec<(Option<u32>, u32)> = Vec::new();
        for it in &world.things {
            let was = before.get(&it.id).copied();
            match runs.last_mut() {
                Some((Some(first), count)) if was == Some(*first + *count) => *count += 1,
                Some((None, count)) if was.is_none() => *count += 1,
                _ => runs.push((was, 1)),
            }
        }
        to.uint(runs.len() as u32);
        for (first, count) in &runs {
            option(to, *first);
            to.uint(*count)
        }
        let mut last = 0;
        for (row, it) in world.things.iter().enumerate() {
            let was = before.get(&it.id).map(|row| &known.things[*row as usize]);
            let (now, then) = (wordsOf(it), was.map_or([0; WORDS], wordsOf));
            let mut mask = (0..WORDS).filter(|i| now[*i] != then[*i]).fold(0, |mask, i| mask | 1 << i);
            let holder = holderOf(&world.things, it);
            if holder != was.and_then(|was| holderOf(&known.things, was)) {
                mask |= HOLDER
            }
            let cells = cellsOf(&world.cells, it);
            if was.is_none_or(|was| cellsOf(&known.cells, was) != cells) {
                mask |= CELLS
            }
            if mask == 0 && was.is_some() {
                continue;
            }
            to.uint(1 + (row - last) as u32);
            last = row;
            if was.is_none() {
                to.uint(it.id)
            }
            to.uint(mask);
            (0..WORDS).filter(|i| mask >> i & 1 != 0).for_each(|i| to.word(now[i]));
            if mask & HOLDER != 0 {
                option(to, holder)
            }
            if mask & CELLS != 0 {
                to.uint(cells.len() as u32);
                cells.iter().fold(0, |last, cell| {
                    signed(to, *cell as i32 - last);
                    *cell as i32
                });
            }
        }
        to.uint(0);
        known.things.clone_from(&world.things);
        known.cells.clone_from(&world.cells);

        let idOf = |row: u32| world.things.get(row as usize).map(|it| it.id);
        let heard = |it: &&Event| world.isHeard(it, WATCHER);
        let lasting: BTreeMap<u32, Vec<Event>> = world
            .lasting
            .iter()
            .filter_map(|(row, events)| Some((idOf(*row)?, events.iter().filter(heard).map(|it| with(it, idOf)).collect::<Vec<_>>())))
            .filter(|(_, events)| !events.is_empty())
            .collect();
        let gone = known.lasting.keys().filter(|id| !lasting.contains_key(id)).map(|id| (*id, &[][..]));
        let other = lasting.iter().filter(|(id, events)| known.lasting.get(id) != Some(events)).map(|(id, events)| (*id, &events[..]));
        let all: Vec<(u32, &[Event])> = gone.chain(other).collect();
        to.uint(all.len() as u32);
        for (id, events) in all {
            to.uint(id);
            to.uint(events.len() as u32);
            events.iter().for_each(|it| writeEvent(to, it))
        }
        known.lasting = lasting;

        let note = |it: &Note| {
            let (about, number) = match it.about {
                About::Thing(row) => (0, idOf(row)?),
                About::Player(player) => (1, u32::from(player)),
            };
            Some(((about, number, it.kind), Note { about: About::default(), things: it.things.iter().map(|row| row.and_then(idOf)).collect(), ..it.clone() }))
        };
        let notes: BTreeMap<Key, Note> = world.notes.iter().filter(|it| world.mayRead(it, WATCHER)).filter_map(note).collect();
        let gone = known.notes.keys().filter(|key| !notes.contains_key(key)).map(|key| (*key, None));
        let other = notes.iter().filter(|(key, note)| known.notes.get(key) != Some(note)).map(|(key, note)| (*key, Some(note)));
        let all: Vec<(Key, Option<&Note>)> = gone.chain(other).collect();
        to.uint(all.len() as u32);
        for ((about, number, kind), note) in all {
            to.put(&[about, kind, u8::from(note.is_some())]);
            to.uint(number);
            note.into_iter().for_each(|it| writeNote(to, it))
        }
        known.notes = notes;

        let events: Vec<&Event> = world.events.iter().filter(heard).collect();
        to.uint(events.len() as u32);
        events.into_iter().for_each(|it| writeEvent(to, it));
        std::mem::take(&mut to.0)
    }
}

/// Who reads: the World as it was then, for a viewer who watches
#[derive(Default)]
pub struct Player {
    known: Known,
    /// What a viewer looks behind. Only its World is filled.
    pub door: Door,
}
impl Player {
    /// The next reading. A whole one can come at any time, and the first has to be one.
    pub fn read(&mut self, mut bytes: &[u8]) -> Read<()> {
        let (from, known, world) = (&mut bytes, &mut self.known, &mut self.door.world);
        let isWhole = flag(from)?;
        if !isWhole && world.allies.is_empty() {
            return Err(Malformed);
        }
        world.turn();
        world.turned.clear();
        world.frame = word(from)? as i32;
        if isWhole {
            let isFirst = world.allies.is_empty();
            *known = Known::default();
            (world.across, world.cellsWide, world.cellsHigh) = (f32::from_bits(word(from)?), word(from)?, word(from)?);
            world.names.clear();
            if isFirst {
                // He is on every side and sees every cell.
                world.allies = vec![0; usize::from(WATCHER) + 1];
                world.allies[usize::from(WATCHER)] = u128::MAX;
                let cells = (world.cellsWide * world.cellsHigh) as usize;
                (world.clear, world.explored) = (vec![1 << WATCHER; cells], vec![1 << WATCHER; cells]);
                world.turned = (0..cells as u32).collect()
            }
        }
        for _ in 0..uint(from)? {
            world.names.push(blob(from, 1 << 16)?.into())
        }
        // Each row as it was, or a new one
        let (mut rows, runs) = (Vec::new(), uint(from)?);
        for _ in 0..runs {
            let (first, count) = (readOption(from)?, upTo(from, 1 << 24)?);
            rows.extend((0..count).map(|i| first.map(|first| (first + i) as usize)))
        }
        let (mut holders, mut row, mut next) = (Vec::with_capacity(rows.len()), 0, uint(from)?);
        let mut isAnother = if next > 0 { Some(next as usize - 1) } else { None };
        for was in rows {
            let old = was.map(|was| known.things.get(was).ok_or(Malformed)).transpose()?;
            let mut holder = old.and_then(|old| holderOf(&known.things, old));
            let first = world.cells.len() as u32;
            let mut thing = old.cloned().unwrap_or_default();
            let mut hasCells = false;
            if isAnother == Some(row) {
                let id = if old.is_some() { thing.id } else { uint(from)? };
                let (mut words, mask) = (if old.is_some() { wordsOf(&thing) } else { [0; WORDS] }, uint(from)?);
                for (_, it) in words.iter_mut().enumerate().filter(|(i, _)| mask >> i & 1 != 0) {
                    *it = word(from)?
                }
                thing = Thing { cells: thing.cells, ..thingOf(id, &words) };
                if mask & HOLDER != 0 {
                    holder = readOption(from)?
                }
                if mask & CELLS != 0 {
                    hasCells = true;
                    let (count, mut last) = (upTo(from, 1 << 20)?, 0);
                    for _ in 0..count {
                        last += readSigned(from)?;
                        world.cells.push(last as u32)
                    }
                }
                next = uint(from)?;
                isAnother = if next > 0 { Some(row + next as usize - 1) } else { None }
            }
            if !hasCells && old.is_some() {
                world.cells.extend_from_slice(cellsOf(&known.cells, &thing))
            }
            thing.cells = [first, world.cells.len() as u32];
            holders.push(holder);
            world.things.push(thing);
            row += 1
        }
        let rowOf = rowsOf(&world.things);
        for (it, holder) in world.things.iter_mut().zip(holders) {
            it.holder = holder.and_then(|id| rowOf.get(&id).copied())
        }
        known.things.clone_from(&world.things);
        known.cells.clone_from(&world.cells);

        for _ in 0..uint(from)? {
            let (id, events) = (uint(from)?, list(from, readEvent)?);
            if events.is_empty() {
                known.lasting.remove(&id)
            } else {
                known.lasting.insert(id, events)
            };
        }
        let rowOfId = |id: u32| rowOf.get(&id).copied();
        world.lasting = known.lasting.iter().filter_map(|(id, all)| Some((rowOfId(*id)?, all.iter().map(|it| with(it, rowOfId)).collect()))).collect();
        for _ in 0..uint(from)? {
            let (about, kind, isThere, number) = (byte(from)?, byte(from)?, flag(from)?, uint(from)?);
            let key = (about, number, kind);
            if isThere {
                let note = Note {
                    kind,
                    about: About::default(),
                    to: readForWhom(from)?,
                    words: list(from, readSigned)?,
                    things: list(from, readOption)?,
                    names: list(from, uint)?,
                };
                known.notes.insert(key, note);
            } else {
                known.notes.remove(&key);
            }
        }
        for ((about, number, _), note) in &known.notes {
            let about = match about {
                0 => About::Thing(rowOfId(*number).ok_or(Malformed)?),
                _ => About::Player(*number as u8),
            };
            world.notes.push(Note { about, things: note.things.iter().map(|id| id.and_then(rowOfId)).collect(), ..note.clone() })
        }
        world.events = list(from, readEvent)?;
        world.see();
        debug_assert!(world.events.iter().all(|it| !matches!(it.to, For::Of(who) if !has(who, WATCHER))));
        if from.is_empty() { Ok(()) } else { Err(Malformed) }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use door::{Viewer, Who};
    use seen::{M, NAMED, View};

    struct Dice(u32);
    impl Dice {
        fn next(&mut self, of: u32) -> u32 {
            self.0 = self.0.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            (self.0 >> 8) % of
        }
    }
    const CELLS: u32 = 20;
    /// A world that a reading leaves as another one: some go, some come, most stand, and the rows of those behind the first ones are never the same.
    fn goOn(world: &mut World, dice: &mut Dice, newest: &mut u32) {
        let mut all = world.things.clone();
        all.retain(|_| dice.next(12) > 0);
        (0..3 + dice.next(6)).for_each(|_| {
            *newest += 1;
            all.push(Thing {
                id: *newest,
                look: dice.next(40) as u16,
                seemsLook: dice.next(40) as u16,
                outfit: dice.next(1 << 20),
                owner: dice.next(4) as u8,
                health: 1.0,
                built: 101,
                ..Thing::default()
            })
        });
        if dice.next(3) == 0 {
            let len = all.len();
            all.swap(dice.next(len as u32) as usize, len - 1)
        }
        world.turn();
        world.turned.clear();
        world.frame += 2;
        for mut it in all {
            if dice.next(3) == 0 {
                (it.x, it.y, it.speed) = (dice.next(200) as f32 / 1.5, dice.next(200) as f32 / 1.7, dice.next(3) as f32);
                (it.angle, it.conditions[2], it.marks) = (dice.next(6) as f32, dice.next(5), if dice.next(4) == 0 { M::BUILDING } else { 0 })
            }
            let first = world.cells.len() as u32;
            world.cells.push(dice.next(CELLS * CELLS));
            it.cells = [first, first + 1];
            it.holder = None;
            world.things.push(it)
        }
        let count = world.things.len() as u32;
        for row in 1..count {
            if dice.next(9) == 0 {
                (world.things[row as usize].holder, world.things[row as usize].marks) = (Some(dice.next(row)), M::RIDES)
            }
        }
        if dice.next(4) == 0 {
            world.names.push(vec![65 + dice.next(20) as u8; 1 + dice.next(9) as usize])
        }
        let event = |dice: &mut Dice, names: u32, isSure| Event {
            kind: NAMED[dice.next(NAMED.len() as u32) as usize],
            number: dice.next(names) as u16,
            at: [dice.next(100) as f32, dice.next(100) as f32, 0.5],
            cell: Some(dice.next(CELLS * CELLS)),
            things: vec![Some(dice.next(count)), None],
            end: (dice.next(2) == 0).then_some([3.0, 4.0, 5.0]),
            more: vec![-(dice.next(9) as i32), i32::MAX, i32::MIN],
            to: [For::Place, For::Thing, For::Side(1), For::One(2), For::All, For::Of(1 << WATCHER | 2)][dice.next(6) as usize],
            isSure,
        };
        let names = world.names.len() as u32;
        world.events = (0..dice.next(7)).map(|i| event(dice, names, i % 2 == 0)).collect();
        world.lasting = (0..count).filter(|row| row % 5 == 0).map(|row| (row, vec![event(dice, names, true)])).collect();
        for row in (0..count).filter(|row| row % 3 == 0) {
            let to = [For::Thing, For::One(1), For::Side(2)][dice.next(3) as usize];
            world.notes.push(Note {
                kind: seen::NOTE::SEEMS,
                about: About::Thing(row),
                to,
                words: vec![dice.next(4) as i32, -7],
                things: vec![Some(dice.next(count)), None],
                names: vec![dice.next(names)],
            })
        }
        world.notes.push(Note { kind: seen::NOTE::CLOCKS, about: About::Player(3), to: For::All, words: vec![dice.next(99) as i32], ..Note::default() });
        world.see()
    }
    #[test]
    fn whoever_watches_gets_the_same_letters_out_of_what_was_kept_from_any_whole_one_on() {
        let (mut dice, mut newest) = (Dice(7), 0);
        let mut door = Door::default();
        let world = &mut door.world;
        (world.across, world.cellsWide, world.cellsHigh, world.frame) = (200.0, CELLS, CELLS, 5);
        world.clear = vec![1 << WATCHER | 3; (CELLS * CELLS) as usize];
        world.explored = world.clear.clone();
        world.allies = vec![0; 128];
        world.allies[usize::from(WATCHER)] = u128::MAX;
        world.names = vec![b"first".to_vec()];
        let (mut tape, mut players) = (Tape::default(), [Player::default(), Player::default()]);
        let viewer = || Viewer::new(Who::Watcher, 9, Default::default());
        let mut viewers: Vec<[Viewer; 2]> = Vec::new();
        let mut told = 0;
        for beat in 0..120 {
            goOn(&mut door.world, &mut dice, &mut newest);
            let isWhole = beat % 40 == 0;
            let bytes = tape.write(&door.world, isWhole);
            // The second one begins with the second whole one, as another machine does.
            for (player, begins) in players.iter_mut().zip([0, 40]).filter(|(_, begins)| beat >= *begins) {
                assert_eq!(player.read(&bytes), Ok(()), "beat {beat}");
                if beat == begins {
                    viewers.push([viewer(), viewer()])
                }
            }
            for ([own, his], (player, begins)) in viewers.iter_mut().zip(players.iter().zip([0, 40])) {
                let view = View { x: 60.0, y: 50.0, across: 30.0, up: 20.0 };
                let letter = |viewer: &mut Viewer, door: &Door| {
                    viewer.look(door);
                    viewer.confirm(beat - begins - 2, u64::MAX);
                    viewer.letter(door, &view, 700)
                };
                let (one, other) = (letter(own, &door), letter(his, &player.door));
                told += one.len();
                assert_eq!(one, other, "beat {beat}")
            }
        }
        assert!(told > 20_000, "{told}")
    }
    #[test]
    fn nobody_begins_in_the_middle_and_what_is_cut_off_is_not_taken_for_whole() {
        let (mut dice, mut newest, mut world) = (Dice(3), 0, World::default());
        (world.across, world.cellsWide, world.cellsHigh) = (200.0, CELLS, CELLS);
        world.clear = vec![1 << WATCHER; (CELLS * CELLS) as usize];
        world.allies = vec![u128::MAX; 128];
        world.names = vec![b"first".to_vec()];
        let mut tape = Tape::default();
        goOn(&mut world, &mut dice, &mut newest);
        let whole = tape.write(&world, true);
        goOn(&mut world, &mut dice, &mut newest);
        let next = tape.write(&world, false);
        assert_eq!(Player::default().read(&next), Err(Malformed));
        (0..whole.len()).for_each(|size| assert_eq!(Player::default().read(&whole[..size]), Err(Malformed), "{size}"))
    }
}
