//! The host's side of one player: what he has been told, what he is told next, and in what order when not everything has room. It reads the `World` and nothing else.

use crate::bits::{Writer, freshGuesses};
use crate::kinds::{KIND, NAMED, NOTE, wordsOf};
use crate::letter::{EVENT_KIND, GUESSES, Head, Heard, Key, Letter, Listed, Memory, NOTE_KIND, WINDOW, confirmed, sayLetter};
use crate::row::{F, FIELDS, PITCH, PLACE, Row, TURN, ahead, round, rowOf};
use crate::world::{About, At, Event, For, M, Note, Players, World, has};
use std::borrow::Cow;
use std::cmp::Ordering;
use std::collections::{BTreeMap, BTreeSet};

/// What his screen shows, as he says it himself.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct View {
    pub x: f64,
    pub y: f64,
    /// Half of what is seen each way
    pub across: f64,
    pub up: f64,
}
#[derive(Clone)]
pub struct Settings {
    /// Bytes that a letter may have. More waits.
    pub most: usize,
    /// Letters are as long as one of these, or a multiple of the last.
    pub steps: &'static [usize],
    /// A secret of the host: who of two that look the same, and come into sight at the same moment and place, is named first, goes by a lot that says nothing of their numbers.
    pub secret: u32,
}
impl Settings {
    pub fn new(secret: u32) -> Settings {
        Settings { most: 1200, steps: &[64, 128, 192, 256, 384, 512, 768, 1024, 1200], secret }
    }
    fn lot(&self, id: u32) -> u32 {
        let h = (id ^ self.secret).wrapping_mul(0x85eb_ca6b);
        let h = (h ^ h >> 13).wrapping_mul(0xc2b2_ae35);
        h ^ h >> 16
    }
}

/// Units that a place may be wrong before it is said anew, and frames that anything else may wait: in his view, near it, and elsewhere.
const TOLERANCE: [f64; 3] = [1.0, 3.0, 8.0];
const WAIT: [i32; 3] = [0, 4, 12];
/// What was not confirmed is lost when so many later letters could have been, or after so many frames.
/// As many as a letter can say
const MOST_NAMES: usize = 65_000;
/// So much of what must not get lost is kept for somebody whom nobody hears: the last of it.
const MOST_SURE: usize = 1000;
const OVERTAKEN: i32 = 4;
const LOST: i32 = 24;
const UNSAID: i32 = -1;
/// He has it for sure.
const SETTLED: i32 = -2;
/// So much of a letter is given away by what rows, notes and events take on the whole: a letter that is longer than its packet costs a second one.
const FILLED: f64 = 0.9;
/// By what two events of a kind are about the same, if they have the same thing
enum Which {
    Only,
    Number,
    /// By their first words: a place on the thing
    Words,
}
/// Kinds that say how something goes on with a thing, not that something has happened: who meets the thing is told it then (`World::lasting`).
const GOES_ON: [(u8, Which); 17] = [
    (KIND::LOOP, Which::Number),
    (KIND::LASER, Which::Only),
    (KIND::ANIMATION_AT, Which::Only),
    (KIND::DEBRIS, Which::Only),
    (KIND::UPLINK, Which::Only),
    (KIND::SMOKE, Which::Words),
    (KIND::SMOKE_ENDS, Which::Words),
    (KIND::DECAL, Which::Words),
    (KIND::DECAL_MOVES, Which::Words),
    (KIND::DECAL_ENDS, Which::Words),
    (KIND::TINT, Which::Number),
    (KIND::OFFSET, Which::Only),
    (KIND::HIDDEN, Which::Only),
    (KIND::GRID, Which::Only),
    (KIND::GUNS, Which::Only),
    (KIND::WAVE, Which::Only),
    (KIND::ROPE, Which::Number),
];
/// So many notes and rows a letter has at least, when there are any, however much else is in it.
const LEAST_NOTES: f64 = 4.0;
const LEAST_ROWS: usize = 8;
/// So many of a kind in one letter say as much of their length as any number of them.
const ENOUGH: f64 = 8.0;
/// What one of a kind takes, when so many have taken that. Each letter says something of it, also one that has room for a few: where only long letters counted a guess that was too high once, behind a letter with half of the map in it, left room for so few that it never came down again.
fn learn(guess: &mut f64, took: f64, count: f64) {
    if count > 0.0 {
        let much = if count < ENOUGH { count } else { ENOUGH };
        *guess += (larger(took, count) / count - *guess) * much / ENOUGH / 8.0
    }
}
/// What is farther from the middle of his view than so many times half of it he neither sees nor hears.
const BEYOND: f64 = 2.5;
/// Of notes that anybody may read who sees the thing: what he has seen so stays so for him when he looks away.
const STAYS: [u8; 2] = [NOTE::SEEMS, NOTE::BOXES];

#[derive(Clone)]
pub(crate) struct Known {
    id: u32,
    pub(crate) name: u16,
    /// Row in the World of this frame
    pub(crate) at: Option<u32>,
    /// The last row that was sent, and when. Rows lie elsewhere, since every letter goes over all that somebody knows, and hardly ever needs one.
    pub(crate) sent: Option<Box<Row>>,
    /// By that row it does not move.
    isStill: bool,
    sentFrame: i32,
    sentLetter: i32,
    /// Which World that was: `Changes`
    sentWorld: u32,
    /// Letter of the row with which it got its name
    pub(crate) since: i32,
    /// What he was told last of a building that he does not see now, for whoever comes back
    pub(crate) memory: Option<Box<Row>>,
    /// For a building: the cells on which it stood when he saw it last
    cells: Vec<u32>,
    pub(crate) isBuilding: bool,
}
impl Known {
    fn new(id: u32, name: u16) -> Known {
        Known {
            id,
            name,
            at: None,
            sent: None,
            isStill: false,
            sentFrame: -1,
            sentLetter: -1,
            sentWorld: 0,
            since: -1,
            memory: None,
            cells: Vec::new(),
            isBuilding: false,
        }
    }
    pub(crate) fn isTold(&mut self, row: &Row) {
        match &mut self.sent {
            Some(sent) => **sent = *row,
            sent => *sent = Some(Box::new(*row)),
        }
        self.isStill = row[F::SPEED] == 0 && row[F::CLIMB] == 0
    }
}
/// An event that must not get lost, until he has it.
#[derive(Clone)]
pub(crate) struct Sure {
    pub(crate) heard: Heard,
    /// The numbers of its things: until it is told again one of them may have left his sight.
    ids: Vec<u32>,
    /// The letter that said it
    letter: i32,
}
/// A note as he was told it last.
#[derive(Clone)]
struct Kept {
    words: Option<Vec<i32>>,
    /// He has seen it so, and no letter has had room for it yet.
    seen: Option<Vec<i32>>,
    letter: i32,
    round: u32,
    /// In this World it has said just that: `Changes`.
    world: u32,
}
impl Kept {
    fn new() -> Kept {
        Kept { words: None, seen: None, letter: UNSAID, round: 0, world: 0 }
    }
}
/// The row has no name for him.
const NAMELESS: u16 = u16::MAX;

#[derive(Clone)]
pub struct Viewer {
    pub player: u8,
    pub settings: Settings,
    memory: Memory,
    /// By name, and the names by the numbers of the things
    pub(crate) known: Vec<Option<Known>>,
    pub(crate) byId: BTreeMap<u32, u16>,
    /// The names by the rows of this World, NAMELESS for whom he does not see
    byRow: Vec<u16>,
    /// The last World that he has looked at
    world: u32,
    /// Names whose end he has not confirmed, each with the letter that said it.
    pub(crate) ending: BTreeMap<u16, i32>,
    number: i32,
    base: i32,
    confirmed: BTreeSet<i32>,
    /// Letters from which nothing has come back, with their frames. When one is given up it stays lost, also when its confirmation comes after all: what was in it has been told again.
    open: BTreeMap<i32, i32>,
    lost: BTreeSet<i32>,
    pub(crate) cells: Vec<u8>,
    /// Cells whose turn he has not confirmed, each with the letter that said it.
    pub(crate) turned: BTreeMap<u32, i32>,
    /// Bits that one of each has taken lately (`Letter::took`), to know how many have room
    bitsOf: [f64; 5],
    pub(crate) waiting: Vec<Heard>,
    pub(crate) sure: Vec<Sure>,
    serial: u16,
    /// Of players by their keys, and of things by their names and kinds
    notes: BTreeMap<Key, Kept>,
    notesOf: Vec<Vec<(u8, Kept)>>,
    round: u32,
    /// His number of each name of the World, and of these numbers the texts, with the letter that has said it first and is not lost
    numbers: BTreeMap<u32, u16>,
    texts: Vec<(Vec<i32>, i32)>,
    /// Of everybody whom he sees he is told once more what goes on with him.
    isAnew: bool,
    /// Nobody hears him: `sleep`.
    isAsleep: bool,
    bytes: Vec<u8>,
}

fn stateOf(world: &World, cell: u32, player: u8) -> u8 {
    let cell = cell as usize;
    if has(world.clear[cell], player) { 2 } else { has(world.explored[cell], player) as u8 }
}

impl Viewer {
    pub fn new(player: u8, settings: Settings) -> Viewer {
        Viewer {
            player,
            settings,
            memory: Memory::default(),
            known: Vec::new(),
            byId: BTreeMap::new(),
            byRow: Vec::new(),
            world: 0,
            ending: BTreeMap::new(),
            number: 0,
            base: -1,
            confirmed: BTreeSet::new(),
            open: BTreeMap::new(),
            lost: BTreeSet::new(),
            cells: Vec::new(),
            turned: BTreeMap::new(),
            bitsOf: [8.0, 40.0, 200.0, 100.0, 60.0],
            waiting: Vec::new(),
            sure: Vec::new(),
            serial: 0,
            notes: BTreeMap::new(),
            notesOf: Vec::new(),
            round: 0,
            numbers: BTreeMap::new(),
            texts: Vec::new(),
            isAnew: false,
            isAsleep: false,
            bytes: Vec::new(),
        }
    }

    /// How many of each he has here, by what they are, for whoever looks for what grows: names that are given and of these who is seen now, and who is only remembered, names whose end he has not confirmed, rows of letters, notes, rows of notes, texts, cells, events.
    pub fn counts(&self) -> [(&'static str, usize); 11] {
        let all = || self.known.iter().flatten();
        let seen = all().filter(|it| it.at.is_some()).count();
        let notes = self.memory.notes.len();
        [
            ("names", self.known.len()),
            ("seen", seen),
            ("remembered", all().count() - seen),
            ("ending", self.ending.len()),
            ("rows", self.memory.versions.iter().map(Vec::len).sum()),
            ("notes", notes),
            ("their rows", self.memory.notes.values().map(Vec::len).sum()),
            ("texts", self.texts.len()),
            ("cells", self.turned.len()),
            ("events", self.waiting.len() + self.sure.len()),
            ("letters", self.memory.guesses.len() + self.open.len() + self.confirmed.len() + self.lost.len()),
        ]
    }

    /// By their kinds, how many events wait here until he has them for sure.
    pub fn sureOf(&self) -> BTreeMap<u8, usize> {
        self.sure.iter().fold(BTreeMap::new(), |mut all, it| {
            *all.entry(it.heard.kind).or_default() += 1;
            all
        })
    }
    /// What his machine says it has: the newest letter, and of the WINDOW before it which ones, the one just before it as the lowest bit.
    pub fn confirm(&mut self, newest: i32, before: u64) {
        if newest < 0 || newest >= self.number {
            return;
        }
        for back in 0..=WINDOW {
            let letter = newest - back;
            if (back == 0 || before >> (back - 1) & 1 != 0) && self.open.remove(&letter).is_some() {
                self.confirmed.insert(letter);
                self.base = self.base.max(letter)
            }
        }
        let first = self.base - 2 * WINDOW;
        self.confirmed = self.confirmed.split_off(&first);
        self.lost = self.lost.split_off(&first);
        // No letter goes on from an older one any more.
        self.memory.guesses = self.memory.guesses.split_off(&self.base);
        let confirmed = &self.confirmed;
        self.sure.retain(|it| !confirmed.contains(&it.letter))
    }
    pub(crate) fn stateOf(&self, world: &World, cell: u32) -> u8 {
        stateOf(world, cell, self.player)
    }
    fn giveUp(&mut self, now: i32) {
        let (base, lost) = (self.base, &mut self.lost);
        self.open.retain(|letter, frame| {
            let isLost = base >= letter + OVERTAKEN || now - *frame > LOST;
            if isLost {
                lost.insert(*letter);
            }
            !isLost
        })
    }

    /// He comes back, or his machine and this have parted: from the next letter on he is told everything anew, also what he only remembers.
    pub fn again(&mut self) {
        self.memory = Memory::default();
        self.base = -1;
        self.confirmed.clear();
        self.open.clear();
        self.lost.clear();
        self.number = 0;
        self.ending.clear();
        self.notes.clear();
        for (known, notes) in self.known.iter().zip(&mut self.notesOf) {
            notes.retain(|(kind, _)| STAYS.contains(kind) && known.as_ref().is_some_and(|it| it.isBuilding));
            for (_, kept) in notes {
                *kept = Kept { seen: kept.seen.take().or(kept.words.take()), ..Kept::new() }
            }
        }
        self.isAnew = true;
        self.isAsleep = false;
        self.texts.iter_mut().for_each(|it| it.1 = UNSAID);
        self.sure.iter_mut().for_each(|it| it.letter = UNSAID);
        // He may know a hundred thousand of them: made anew out of a list in their order it takes a tenth of what one after the other does.
        let cells = &self.cells;
        let others = std::mem::take(&mut self.turned).into_iter().filter(|(cell, _)| cells[*cell as usize] == 0);
        let told = cells.iter().enumerate().filter(|(_, state)| **state != 0).map(|(cell, _)| (cell as u32, UNSAID));
        self.turned = others.chain(told).collect();
        for known in self.known.iter_mut().flatten() {
            known.memory = known.sent.take().or(known.memory.take());
            known.since = -1
        }
    }

    /// Nothing has come back from him for long. Until `again` no letter is made for him, and he only keeps what he has to know then. Whatever he was told counts as not told: who comes and goes meanwhile would else take one name after the other, all of them waiting for his
    /// word that he has heard of their end.
    pub fn sleep(&mut self) {
        self.again();
        self.isAsleep = true
    }
    pub fn isAsleep(&self) -> bool {
        self.isAsleep
    }

    /// He has seen all this before, and does not see it now: for one who begins in the middle of a game, before his first look. Only buildings are remembered.
    pub fn remember(&mut self, past: &World) {
        let places = self.placesIn(past, (0..past.things.len() as u32).collect());
        for (at, name) in self.named(places.len()).into_iter().enumerate().map(|(i, name)| (places[i] as usize, name)) {
            let it = &past.things[at];
            self.byId.insert(it.id, name);
            let memory = Some(Box::new(rowOf(past, at, self.player, 0)));
            self.known[name as usize] = Some(Known { memory, cells: past.cellsOf(it).to_vec(), isBuilding: true, at: None, ..Known::new(it.id, name) })
        }
    }

    /// The World of this frame, before its letter. It has to be called for each frame, since what turns and what is heard is told once.
    pub fn look(&mut self, world: &World) {
        if self.cells.len() != world.clear.len() {
            self.cells = vec![0; world.clear.len()];
            for cell in 0..self.cells.len() as u32 {
                if stateOf(world, cell, self.player) != 0 {
                    self.turned.insert(cell, UNSAID);
                }
            }
        }
        for cell in &world.turned {
            if stateOf(world, *cell, self.player) != self.cells[*cell as usize] {
                self.turned.insert(*cell, UNSAID);
            }
        }
        let strangers = self.meet(world);
        let mut heard: Vec<(Heard, &Event)> = Vec::new();
        for event in &world.events {
            if world.isHeard(event, self.player) {
                heard.push((self.hear(world, event), event))
            }
        }
        let goingOn = heard.len();
        if !world.lasting.is_empty() {
            let everybody = self.known.iter().flatten().filter_map(|it| it.at);
            let met = if self.isAnew { everybody.collect() } else { strangers };
            for (row, events) in &world.lasting {
                if met.contains(row) {
                    heard.extend(events.iter().filter(|event| world.isHeard(event, self.player)).map(|event| (self.hear(world, event), event)))
                }
            }
        }
        self.isAnew = false;
        // The order in which the engine has them would tell who else is there.
        let mut all: Vec<(bool, (Heard, &Event))> = heard.into_iter().enumerate().map(|(i, it)| (i >= goingOn || it.1.isSure, it)).collect();
        let name = |it: &Event| if NAMED.contains(&it.kind) { &world.names[it.number as usize][..] } else { &[] };
        all.sort_by(|(_, (a, ofA)), (_, (b, ofB))| a.kind.cmp(&b.kind).then_with(|| name(ofA).cmp(name(ofB))).then_with(|| order(a, b)));
        for (isSure, (mut heard, event)) in all {
            if NAMED.contains(&heard.kind) {
                heard.number = numberOf(&mut self.numbers, &mut self.texts, world, heard.number as u32)
            }
            if isSure {
                let ids = self.thingsOf(world, event).iter().map(|row| row.map_or(0, |row| world.things[row as usize].id)).collect();
                self.sure.push(Sure { heard, ids, letter: UNSAID })
            } else {
                self.waiting.push(heard)
            }
        }
        if self.isAsleep {
            self.waiting.clear();
            self.sure.drain(..self.sure.len().saturating_sub(MOST_SURE));
        }
    }
    fn hear(&self, world: &World, event: &Event) -> Heard {
        let Event { kind, number, at, end, more, to, .. } = event;
        let onMap = |at: At| [round(at[0] as f64).max(0), round(at[1] as f64).max(0), round(at[2] as f64)];
        let heard = Heard { kind: *kind, number: *number, more: more.clone(), ..Heard::default() };
        if *to == For::All {
            return heard;
        }
        let names = self.thingsOf(world, event).into_iter().map(|row| self.nameOfRow(world, row)).collect();
        // His own side knows where its shots go. Of any other he sees them go as far as he sees.
        let end = end.map(|end| match to {
            For::One(_) | For::Side(_) => onMap(end),
            _ => {
                let [x, y, high] = self.cut(world, *at, end);
                [round(x).max(0), round(y).max(0), round(high)]
            }
        });
        Heard { things: names, at: onMap(*at), end, ..heard }
    }
    /// The things that he hears of in this event. Of those that somebody has found he hears whom he sees himself, and not how many others there are.
    fn thingsOf(&self, world: &World, event: &Event) -> Vec<Option<u32>> {
        let things = if event.to == For::All { &[][..] } else { &event.things };
        things.iter().enumerate().filter(|(i, row)| event.kind != KIND::PING || *i == 0 || self.nameOfRow(world, **row) >= 0).map(|(_, row)| *row).collect()
    }
    fn nameOfRow(&self, world: &World, row: Option<u32>) -> i32 {
        row.map_or(-1, |row| self.nameOf(world.things[row as usize].id))
    }
    /// Of a building that he only remembers a name would say that it still stands.
    fn nameOf(&self, id: u32) -> i32 {
        self.byId.get(&id).filter(|name| self.known[**name as usize].as_ref().is_some_and(|it| it.at.is_some())).map_or(-1, |name| *name as i32)
    }
    /// As far as he sees it go: to the edge of the last cell in sight. Each cell on the way counts, so that this place does not say how much farther it goes.
    fn cut(&self, world: &World, at: At, end: At) -> [f64; 3] {
        let ([x, y, high], end) = (at.map(f64::from), end.map(f64::from));
        let (size, dx, dy) = (world.cellSize(), end[0] - x, end[1] - y);
        let mut cell = [(x / size).floor(), (y / size).floor()];
        loop {
            let across = |cell: f64, from: f64, d: f64| if d == 0.0 { f64::INFINITY } else { ((cell + if d > 0.0 { 1.0 } else { 0.0 }) * size - from) / d };
            let (acrossX, acrossY) = (across(cell[0], x, dx), across(cell[1], y, dy));
            let part = if acrossX < acrossY { acrossX } else { acrossY };
            if part >= 1.0 || part.is_nan() {
                return end;
            }
            let (axis, d) = if acrossX < acrossY { (0, dx) } else { (1, dy) };
            cell[axis] += if d > 0.0 { 1.0 } else { -1.0 };
            let isOnMap = cell.iter().all(|it| *it >= 0.0) && cell[0] < world.cellsWide as f64 && cell[1] < world.cellsHigh as f64;
            if !isOnMap || !has(world.clear[cell[1] as usize * world.cellsWide as usize + cell[0] as usize], self.player) {
                return [x + dx * part, y + dy * part, high + (end[2] - high) * part];
            }
        }
    }

    /// The next letter. What it is confirmed with is its first two bytes, its number.
    pub fn letter(&mut self, world: &World, view: &View) -> Vec<u8> {
        let frame = world.frame;
        let across = bitsOfPlace(world.across);
        if self.base >= 0 && self.number - self.base > WINDOW {
            self.base = -1
        }
        self.giveUp(frame);
        let mut letter = Letter {
            number: self.number,
            frame,
            base: self.base,
            confirmed: (0..WINDOW).filter(|i| self.confirmed.contains(&(self.base - 1 - i))).fold(0, |all, i| all | 1 << i),
            names: self.known.len() as i32,
            cells: self.takeCells(world),
            facts: world.facts.get(self.player as usize).cloned().unwrap_or_default(),
            events: self.takeEvents(world, view),
            ..Letter::default()
        };
        // Before anybody asks what he has: a row that nobody has confirmed would count as his for this once, as it goes out of the window, and the one that he has would be forgotten for it.
        self.memory.settle(&Head { number: letter.number, base: letter.base, confirmed: letter.confirmed });
        self.list(world, view, &mut letter);

        let guesses = if self.base >= 0 { self.memory.guesses.get(&self.base).cloned() } else { None };
        let mut writer = Writer::new(guesses.unwrap_or_else(|| freshGuesses(GUESSES)), std::mem::take(&mut self.bytes));
        // A writer fails only at what nobody may write.
        sayLetter(&mut writer, &mut letter, &mut self.memory, self.player, across).expect("a letter that can be written");
        let mut counts = [0, 0, 0, letter.notes.len(), letter.events.len()];
        letter.listed.iter().for_each(|(_, listed)| counts[listed.kind()] += 1);
        for (i, guess) in self.bitsOf.iter_mut().enumerate() {
            learn(guess, letter.took[i] as f64 * 8.0, counts[i] as f64)
        }
        let (body, guesses) = writer.end();
        self.memory.keep(&letter, guesses);
        let long = stepOf(body.len() + 2, self.settings.steps);
        let mut bytes = Vec::with_capacity(long);
        bytes.extend([self.number as u8, (self.number >> 8) as u8, if self.base < 0 { 0 } else { (self.number - self.base) as u8 }]);
        bytes.extend(&body[1..]);
        bytes.resize(long, 0);
        self.bytes = body;
        self.open.insert(self.number, frame);
        self.number += 1;
        bytes
    }

    /// Who comes into his sight gets a name, and who has left it loses it. What stands for ever stays until its place is seen without it. It gives the rows of who has come.
    fn meet(&mut self, world: &World) -> Vec<u32> {
        let (set, changes): (Players, _) = (1 << self.player, &world.changes);
        // Whoever has looked at the World before knows everybody whom he saw there.
        let isNext = self.world + 1 == changes.world;
        self.world = changes.world;
        self.byRow.clear();
        self.byRow.resize(world.things.len(), NAMELESS);
        let seesMore = !isNext || world.turned.iter().any(|cell| world.clear[*cell as usize] & set != 0);
        for slot in &mut self.known {
            let Some(known) = slot else { continue };
            let wasSeen = known.at.is_some();
            known.at = changes.rowOf(known.id).filter(|row| world.seenBy[*row as usize] & set != 0);
            if let Some(at) = known.at {
                self.byRow[at as usize] = known.name;
                if known.isBuilding && !(wasSeen && isNext && changes.since(at) != changes.world) {
                    known.cells.clear();
                    known.cells.extend(world.cellsOf(&world.things[at as usize]))
                }
                continue;
            }
            // Out of sight it stays as it was, until he sees its place without it.
            let isRemembered = known.isBuilding
                && (known.sent.is_some() || known.memory.is_some())
                && !((wasSeen || seesMore) && known.cells.iter().any(|cell| world.clear[*cell as usize] & set != 0));
            if isRemembered {
                continue;
            }
            self.byId.remove(&known.id);
            if !self.isAsleep {
                self.ending.insert(known.name, UNSAID);
            }
            if let Some(notes) = self.notesOf.get_mut(known.name as usize) {
                notes.clear()
            }
            *slot = None
        }
        let mut strangers: Vec<u32> = if isNext {
            changes.metBy(self.player).collect()
        } else {
            (0..world.things.len() as u32).filter(|row| world.seenBy[*row as usize] & set != 0).collect()
        };
        strangers.retain(|row| self.byRow[*row as usize] == NAMELESS);
        let mut strangers = self.placesIn(world, strangers);
        let names = self.named(strangers.len());
        if names.len() < strangers.len() {
            // Whoever has got none is looked for again, and until then he is not there: what goes on with him would be kept with each look.
            self.world = 0;
            strangers.truncate(names.len())
        }
        for (at, name) in strangers.iter().zip(names) {
            let it = &world.things[*at as usize];
            self.byId.insert(it.id, name);
            self.byRow[*at as usize] = name;
            let isBuilding = it.marks & M::BUILDING != 0;
            let cells = if isBuilding { world.cellsOf(it).to_vec() } else { Vec::new() };
            self.known[name as usize] = Some(Known { at: Some(*at), sentFrame: world.frame, isBuilding, cells, ..Known::new(it.id, name) })
        }
        strangers
    }

    /// In an order that he sees himself: by their numbers they would tell who is older.
    fn placesIn(&self, world: &World, mut strangers: Vec<u32>) -> Vec<u32> {
        strangers.sort_by(|a, b| {
            let (a, b) = (&world.things[*a as usize], &world.things[*b as usize]);
            let place = compare(a.y, b.y).then(compare(a.x, b.x)).then(a.seemsLook.cmp(&b.seemsLook)).then(compare(a.angle, b.angle));
            place.then_with(|| self.settings.lot(a.id).cmp(&self.settings.lot(b.id)))
        });
        strangers
    }
    /// The lowest names that are free, and room for them. Nobody gets one of which he may still think that it is somebody else's.
    fn named(&mut self, count: usize) -> Vec<u16> {
        let isFree = |name: &usize| !self.known.get(*name).is_some_and(|known| known.is_some()) && !self.ending.contains_key(&(*name as u16));
        // Whoever finds none stays unseen until one is free.
        let names: Vec<u16> = (0..MOST_NAMES).filter(isFree).take(count).map(|name| name as u16).collect();
        let most = names.last().map_or(0, |last| *last as usize + 1);
        if self.known.len() < most {
            self.known.resize_with(most, || None)
        }
        names
    }

    fn list(&mut self, world: &World, view: &View, letter: &mut Letter) {
        let (frame, head) = (world.frame, Head { number: letter.number, base: letter.base, confirmed: letter.confirmed });
        let mut wanted: Vec<(f64, u16, Listed)> = Vec::new();
        let (confirmedOnes, lost) = (&self.confirmed, &self.lost);
        self.ending.retain(|name, letter| {
            let isOver = confirmedOnes.contains(letter);
            if !isOver && (*letter < 0 || lost.contains(letter)) {
                wanted.push((1e6, *name, Listed::Gone))
            }
            !isOver
        });
        for known in self.known.iter().flatten() {
            let isLost = !lost.is_empty() && lost.contains(&known.sentLetter);
            let Some(at) = known.at else {
                // Nothing new: he only has to have what he has seen.
                if let Some(row) = known.sent.as_ref().or(known.memory.as_ref()).filter(|_| known.sent.is_none() || isLost) {
                    let want = if zoneOf(row, view) == 0 { IN_VIEW } else { PAST * waits((frame - known.sentFrame).min(LONG)) };
                    wanted.push((want, known.name, Listed::New(**row)))
                }
                continue;
            };
            // Most things stand where they stood, and nothing of them is another than when it was told.
            let stands = known.isStill && known.sentWorld >= world.changes.since(at) && world.things[at as usize].holder.is_none();
            if stands && !isLost && known.sent.is_some() {
                continue;
            }
            let holder = world.things[at as usize].holder.map_or(0, |row| 1 + self.byId.get(&world.things[row as usize].id).map_or(-1, |name| *name as i32));
            let row = rowOf(world, at as usize, self.player, holder);
            // Of a lost row nobody knows whether he has it, so it is told again in any case.
            let want = match known.sent.as_ref().filter(|_| !isLost) {
                None => newsOf(&row, frame - known.sentFrame, view),
                Some(sent) => wantOf(&row, sent, frame - known.sentFrame, view),
            };
            let goesFirst =
                if isLost || known.sent.is_none() { want } else { smaller(SETTLES, want * NEARER[zoneOf(&row, view)] * waits(frame - known.sentFrame)) };
            if want >= 1.0 {
                let versions = self.memory.versions.get_mut(known.name as usize);
                let has = versions.and_then(|versions| confirmed(versions, &head)).and_then(|it| it.there());
                // What it wears is said of somebody new and with another look (`sayRow`). Else it has to be the same.
                let isSame = |was: &Row| was[F::OUTFIT] == row[F::OUTFIT] || was[F::LOOK] != row[F::LOOK];
                let isKnown = has.is_some_and(|(was, letter)| letter >= known.since && known.since >= 0 && isSame(was));
                wanted.push((goesFirst, known.name, if isKnown { Listed::Changed(row) } else { Listed::New(row) }))
            }
        }
        let runs = (0..letter.cells.len()).filter(|i| *i == 0 || letter.cells[*i].0 != letter.cells[i - 1].0 + 1).count();
        let bits = FILLED * (self.settings.most * 8) as f64
            - runs as f64 * 8.0
            - letter.cells.len() as f64 / 4.0
            - letter.events.len() as f64 * self.bitsOf[EVENT_KIND];
        let bitsOf = self.bitsOf;
        let mut counts = [0; 3];
        wanted.iter().for_each(|(.., listed)| counts[listed.kind()] += 1);
        let all = counts[0] as f64 * bitsOf[0] + counts[1] as f64 * bitsOf[1] + counts[2] as f64 * bitsOf[2];
        // Notes have what rows leave them, and always a quarter.
        letter.notes = self.takeNotes(world, &letter.events, larger(LEAST_NOTES, (larger(bits / 4.0, bits - all) / bitsOf[NOTE_KIND]).floor()) as usize);
        let left = bits - letter.notes.len() as f64 * bitsOf[NOTE_KIND];
        if all > left {
            wanted.sort_by(|a, b| b.0.total_cmp(&a.0).then(a.1.cmp(&b.1)));
            let (mut room, mut sum) = (0, 0.0);
            for (.., listed) in &wanted {
                sum += bitsOf[listed.kind()];
                if sum > left && room >= LEAST_ROWS {
                    break;
                }
                room += 1
            }
            // He has seen it, and is told so later, also when it is out of sight by then.
            for (_, name, listed) in wanted.drain(room..) {
                if let Some(known) = self.known[name as usize].as_mut().filter(|known| known.isBuilding && known.sent.is_none()) {
                    known.memory = listed.row().map(|row| Box::new(*row))
                }
            }
        }
        wanted.sort_by_key(|it| it.1);
        for (_, name, listed) in &wanted {
            let Some(row) = listed.row() else {
                self.ending.insert(*name, self.number);
                continue;
            };
            if let Some(known) = &mut self.known[*name as usize] {
                if known.since < 0 {
                    known.since = self.number
                }
                known.isTold(row);
                known.sentFrame = frame;
                known.sentWorld = world.changes.world;
                known.sentLetter = self.number
            }
        }
        letter.listed = wanted.into_iter().map(|(_, name, listed)| (name, listed)).collect()
    }

    /// What has changed of the notes that he may read, and what was lost of them: first what this letter names, then his own, then whoever has waited longest.
    fn takeNotes(&mut self, world: &World, events: &[Heard], room: usize) -> Vec<(Key, Option<Vec<i32>>)> {
        let mut due: Vec<(i32, Key, Option<Vec<i32>>)> = Vec::new();
        let mut names: BTreeSet<u16> = events.iter().filter(|it| NAMED.contains(&it.kind)).map(|it| it.number).collect();
        self.round += 1;
        let (round, player, now) = (self.round, self.player, world.changes.world);
        let (byRow, confirmed, lost) = (&self.byRow, &self.confirmed, &self.lost);
        let nameOf = |row: &Option<u32>| row.map_or(0, |row| (byRow[row as usize].wrapping_add(1)) as i32);
        // He has it just so. Of the things in it he may have got other names since.
        let isTold = |kept: &Kept, note: &Note, since: u32| {
            kept.letter >= 0
                && since <= kept.world
                && kept.words.as_ref().is_some_and(|words| note.things.iter().zip(&words[note.words.len()..]).all(|(row, name)| nameOf(row) == *name))
                && !(!lost.is_empty() && lost.contains(&kept.letter))
        };
        // By their keys, since in the order of the engine new names would tell who else is there.
        let mut his: Vec<(Key, &Note)> = Vec::new();
        self.notesOf.resize_with(self.known.len(), Vec::new);
        for known in self.known.iter().flatten() {
            let Some(at) = known.at else { continue };
            for (place, since) in world.changes.notesOf(at as usize) {
                let note = &world.notes[place as usize];
                if !world.mayRead(note, player) {
                    continue;
                }
                match self.notesOf[known.name as usize].iter_mut().find(|it| it.0 == note.kind) {
                    Some((_, kept)) if isTold(kept, note, since) => kept.round = round,
                    _ => his.push((Key { kind: note.kind, isOfThing: true, about: known.name }, note)),
                }
            }
        }
        for (place, since) in world.changes.notesOf(world.things.len()) {
            let note = &world.notes[place as usize];
            let About::Player(about) = note.about else { continue };
            let key = Key { kind: note.kind, isOfThing: false, about: about as u16 };
            if !world.mayRead(note, player) {
                continue;
            }
            match self.notes.get_mut(&key) {
                Some(kept) if isTold(kept, note, since) => kept.round = round,
                _ => his.push((key, note)),
            }
        }
        his.sort_by_key(|it| it.0);
        debug_assert!(his.windows(2).all(|it| it[0].0 != it[1].0), "two notes of one kind about the same: no page could tell them apart");
        for (key, note) in his {
            let first = note.words.len() + note.things.len();
            let things = note.things.iter().map(nameOf);
            let mut words: Cow<[i32]> = if note.things.is_empty() { (&note.words).into() } else { note.words.iter().copied().chain(things).collect() };
            for name in &note.names {
                let number = numberOf(&mut self.numbers, &mut self.texts, world, *name);
                words.to_mut().push(number as i32)
            }
            let kept = if key.isOfThing {
                let all = &mut self.notesOf[key.about as usize];
                let place = all.iter().position(|it| it.0 == key.kind).unwrap_or_else(|| {
                    all.push((key.kind, Kept::new()));
                    all.len() - 1
                });
                &mut all[place].1
            } else {
                self.notes.entry(key).or_insert_with(Kept::new)
            };
            kept.round = round;
            kept.seen = None;
            if kept.letter < 0 || lost.contains(&kept.letter) || kept.words.as_deref() != Some(&words) {
                names.extend(words[first..].iter().map(|number| *number as u16));
                due.push((kept.letter, key, Some(words.into_owned())))
            } else {
                kept.world = now
            }
        }
        // Whoever is not there any more, or out of his sight
        let mut stays = |key: Key, kept: &Kept, isRemembered: bool| {
            if kept.round == round {
                return true;
            }
            if isRemembered && STAYS.contains(&key.kind) {
                if let Some(words) = kept.seen.as_ref().or(kept.words.as_ref()).filter(|_| kept.seen.is_some() || lost.contains(&kept.letter)) {
                    due.push((kept.letter, key, Some(words.clone())))
                }
                return true;
            }
            let isOver = kept.words.is_none() && confirmed.contains(&kept.letter);
            if !isOver && (kept.words.is_some() || kept.letter < 0 || lost.contains(&kept.letter)) {
                due.push((kept.letter, key, None))
            }
            !isOver
        };
        self.notes.retain(|key, kept| stays(*key, kept, false));
        for (name, all) in self.notesOf.iter_mut().enumerate().filter(|(_, all)| !all.is_empty()) {
            let isRemembered = self.known[name].as_ref().is_some_and(|it| it.isBuilding && it.at.is_none());
            all.retain(|(kind, kept)| stays(Key { kind: *kind, isOfThing: true, about: name as u16 }, kept, isRemembered))
        }
        if due.len() > room {
            due.sort_by_key(|(letter, key, _)| (key.isOfThing, *letter, *key));
            for (_, key, words) in due.drain(room..).filter(|(_, key, _)| key.isOfThing && STAYS.contains(&key.kind)) {
                if let Some((_, kept)) = self.notesOf[key.about as usize].iter_mut().find(|it| it.0 == key.kind) {
                    kept.seen = words
                }
            }
        }
        for (_, key, words) in &due {
            let kept = if key.isOfThing {
                self.notesOf[key.about as usize].iter_mut().find(|it| it.0 == key.kind).map(|it| &mut it.1)
            } else {
                self.notes.get_mut(key)
            };
            if let Some(kept) = kept {
                kept.words.clone_from(words);
                kept.seen = None;
                kept.letter = self.number;
                kept.world = now
            }
        }
        // Until he has a name for sure each letter that uses it says it.
        for number in names {
            let (words, letter) = &mut self.texts[number as usize];
            if *letter >= 0 && self.confirmed.contains(letter) {
                *letter = SETTLED
            }
            if *letter == SETTLED {
                continue;
            }
            if *letter < (self.base - 2 * WINDOW).max(0) || self.lost.contains(letter) {
                *letter = self.number
            }
            due.push((0, Key { kind: NOTE::NAME, isOfThing: false, about: number }, Some(words.clone())))
        }
        due.sort_by_key(|(_, key, _)| *key);
        due.into_iter().map(|(_, key, words)| (key, words)).collect()
    }

    /// More waits for him than one letter has room for. What goes on with a thing counts as it is now: of two words about the same the older one goes, and of a thing that he sees no more all of them, since he is told anew what goes on with it when he meets it again. Without this whoever sees
    /// much of a large battle had a hundred thousand of them waiting here after some minutes, and more with each one.
    fn tidy(&self, sure: &mut Vec<Sure>) {
        let mut newer = BTreeSet::new();
        let mut stays: Vec<bool> = Vec::with_capacity(sure.len());
        for it in sure.iter().rev() {
            let Heard { kind, number, more, .. } = &it.heard;
            let id = it.ids.iter().copied().find(|id| *id != 0);
            stays.push(match (id, GOES_ON.iter().find(|(of, _)| of == kind)) {
                (Some(id), Some((_, which))) => {
                    let which = match which {
                        Which::Only => [0; 2],
                        Which::Number => [i32::from(*number), 0],
                        Which::Words => [more.first().copied().unwrap_or(0), more.get(1).filter(|_| *kind == KIND::SMOKE_ENDS).copied().unwrap_or(0)],
                    };
                    let isLast = newer.insert((*kind, which, id));
                    it.letter >= 0 && !self.lost.contains(&it.letter) || isLast && self.byId.contains_key(&id)
                }
                _ => true,
            })
        }
        sure.retain(|_| stays.pop().unwrap_or(true))
    }
    /// What must not get lost, and of the rest what is nearest to his view, as far as there is room.
    fn takeEvents(&mut self, world: &World, view: &View) -> Vec<Heard> {
        // A third of a letter, for both together: in a large battle there is more to be seen and heard than anybody takes in, and who stands there comes before it.
        let room = larger(LEAST_ROWS as f64, (self.settings.most as f64 * 8.0 / 3.0 / self.bitsOf[EVENT_KIND]).floor()) as usize;
        let mut told = Vec::new();
        let mut sure = std::mem::take(&mut self.sure);
        let waits = |it: &Sure| it.letter < 0 || self.lost.contains(&it.letter);
        if sure.iter().filter(|it| waits(it)).count() > room {
            self.tidy(&mut sure)
        }
        for it in sure.iter_mut().filter(|it| waits(it)).take(room) {
            // Only what is told has one: the other side knows by it what it has had already, and forgets it half of all numbers later.
            if it.heard.serial.is_none() {
                it.heard.serial = Some(self.serial);
                self.serial = self.serial.wrapping_add(1)
            }
            it.letter = self.number;
            for (thing, id) in it.heard.things.iter_mut().zip(&it.ids) {
                if *thing != self.nameOf(*id) {
                    *thing = -1
                }
            }
            told.push(it.heard.clone())
        }
        self.sure = sure;
        let room = room.saturating_sub(told.len()).max(LEAST_ROWS);
        let mut waiting = std::mem::take(&mut self.waiting);
        waiting.sort_by(order);
        let far = |it: &Heard| larger((it.at[0] as f64 - view.x).abs() / view.across, (it.at[1] as f64 - view.y).abs() / view.up);
        // Whoever watches would hear of all that goes on between sixty-four, and it would leave no room for where they are. Of what is alike and far from his view one is enough: the sound that carries over the whole map.
        if world.allies.get(self.player as usize) == Some(&Players::MAX) {
            let mut alike = BTreeSet::new();
            waiting.retain(|it| far(it) <= BEYOND || alike.insert((it.kind, it.number)))
        }
        if waiting.len() > room {
            let mut near: Vec<(f64, usize)> = waiting.iter().enumerate().map(|(i, it)| (far(it), i)).collect();
            near.sort_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));
            near.truncate(room);
            near.sort_by_key(|(_, i)| *i);
            told.extend(near.into_iter().map(|(_, i)| std::mem::take(&mut waiting[i])))
        } else {
            told.append(&mut waiting)
        }
        told
    }

    fn takeCells(&mut self, world: &World) -> Vec<(u32, u8)> {
        let (number, mut due) = (self.number, Vec::new());
        self.turned.retain(|cell, letter| {
            if self.confirmed.contains(letter) {
                return false;
            }
            if *letter < 0 || self.lost.contains(letter) {
                let state = stateOf(world, *cell, self.player);
                self.cells[*cell as usize] = state;
                due.push((*cell, state));
                *letter = number
            }
            true
        });
        due
    }

    /// The thing that he means by a name, when he had this letter. A name that has since gone to another means nobody.
    pub fn meant(&self, name: u16, letter: i32) -> Option<u32> {
        self.known.get(name as usize)?.as_ref().filter(|known| known.since >= 0 && known.since <= letter).map(|known| known.id)
    }
}

/// His number of this name of the World
fn numberOf(numbers: &mut BTreeMap<u32, u16>, texts: &mut Vec<(Vec<i32>, i32)>, world: &World, name: u32) -> u16 {
    *numbers.entry(name).or_insert_with(|| {
        texts.push((wordsOf(&world.names[name as usize]), UNSAID));
        texts.len() as u16 - 1
    })
}
/// So many bits has a place on a map of this size.
pub(crate) fn bitsOfPlace(across: f32) -> u32 {
    32 - ((larger(across as f64, 1.0) * PLACE as f64) as u32).leading_zeros()
}
fn larger(a: f64, b: f64) -> f64 {
    if a > b { a } else { b }
}
fn smaller(a: f64, b: f64) -> f64 {
    if a < b { a } else { b }
}
fn compare(a: f32, b: f32) -> Ordering {
    a.partial_cmp(&b).unwrap_or(Ordering::Equal)
}
/// An order of events that says nothing but what is in them.
fn order(a: &Heard, b: &Heard) -> Ordering {
    let place = |it: &Heard| [it.at[1], it.at[0], it.at[2]];
    let end = |it: &Heard| it.end.map_or(Vec::new(), |end| end.to_vec());
    let first = (a.kind, a.number).cmp(&(b.kind, b.number)).then_with(|| a.things.cmp(&b.things)).then_with(|| place(a).cmp(&place(b)));
    first.then_with(|| a.more.cmp(&b.more)).then_with(|| end(a).cmp(&end(b)))
}
fn stepOf(length: usize, steps: &[usize]) -> usize {
    let last = steps[steps.len() - 1];
    steps.iter().copied().find(|step| *step >= length).unwrap_or(length.div_ceil(last) * last)
}

/// How much he wants what is new to him, and a building that he only remembers and does not look at: that comes between things that move.
const NEW: f64 = 1e5;
const IN_VIEW: f64 = 1e4;
/// The same outside of his view, and when it is a shell, debris or somebody dead: in a war of sixty-four there are more of these in each moment than a letter has room for, and whoever he looks at would wait for them all.
const NEW_THERE: f64 = 5.0;
const SHOT_THERE: f64 = 1.0;
const PAST: f64 = 3.0;
/// That one does not count more for ever, since in a long match there are many of them for whoever comes back.
const LONG: i32 = 300;
/// What he has already never counts more than this.
const SETTLES: f64 = 9e3;
/// When not everything has room: how much more it counts in his view and near it. What he looks at is right first, however much goes on elsewhere.
const NEARER: [f64; 3] = [20.0, 3.0, 1.0];
/// And how much more when nothing has been said of it for so many frames. Or what has changed a little and stays so, as a building that is finished, would wait for ever behind those that move.
fn waits(frames: i32) -> f64 {
    1.0 + frames.max(0) as f64 / 30.0
}
/// Whoever is farther from his place than so many times what may be off is no worse than that. Or there would always be somebody who is worse than whoever waits.
const FAR: f64 = 10.0;
/// How much he wants what he does not have, or of which nobody knows whether he has it, when he could have had it for so many frames.
fn newsOf(row: &Row, frames: i32, view: &View) -> f64 {
    let (zone, isShot) = (zoneOf(row, view), row[F::MARKS] & (M::SHOT | M::DEAD) as i32 != 0);
    if zone == 0 { NEW } else { smaller(SETTLES, if isShot { SHOT_THERE } else { NEW_THERE } * NEARER[zone] * waits(frames)) }
}
/// 0: in his view, 1: near it, 2: elsewhere
fn zoneOf(row: &Row, view: &View) -> usize {
    let place = PLACE as f64;
    let far = larger((row[F::X] as f64 / place - view.x).abs() / view.across, (row[F::Y] as f64 / place - view.y).abs() / view.up);
    (far > 1.1) as usize + (far > 2.5) as usize
}
/// 1 and more: it has to be told. It asks what he has on his screen now, which goes on from the last row that was sent.
fn wantOf(row: &Row, sent: &Row, frames: i32, view: &View) -> f64 {
    let (place, zone) = (PLACE as f64, zoneOf(row, view));
    let isShot = row[F::MARKS] & M::SHOT as i32 != 0;
    let goes = ahead(sent, frames);
    let off = larger(larger((row[F::X] as f64 - goes[0]).abs(), (row[F::Y] as f64 - goes[1]).abs()), place * (row[F::HIGH] as f64 - goes[2]).abs()) / place;
    // Nobody sees where exactly a shell is.
    let off = if isShot { off / 4.0 } else { off };
    let degrees = |field: usize| (((row[field] - sent[field] + TURN + TURN / 2) % TURN) - TURN / 2).abs() as f64;
    let pitch = (((row[F::PITCH] - sent[F::PITCH] + PITCH + PITCH / 2) % PITCH) - PITCH / 2).abs() as f64;
    let turn = degrees(F::ANGLE) / (256.0 / 180.0) + degrees(F::TURRET) / (256.0 / 90.0) + pitch / (PITCH as f64 / 90.0);
    let mut want = smaller(FAR, off / TOLERANCE[zone]) + turn / if zone == 0 && !isShot { 3.0 } else { 20.0 };
    if frames >= WAIT[zone] {
        want += (F::HEALTH..FIELDS).filter(|field| row[*field] != sent[*field]).count() as f64;
        // Whoever has stopped must not go on there.
        if (row[F::SPEED] == 0) != (sent[F::SPEED] == 0) {
            want += 1.0
        }
    }
    want
}
