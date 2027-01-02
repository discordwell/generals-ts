//! What a host knows of one frame, as rows, and who may know what of it. Everything that goes to a player is read from here and nowhere else, so whoever wants to prove that nothing hidden goes out has one door to watch.
//! docs/seen-only.md says why each rule is as it is.

/// A set of players, by their numbers in the game's list: a bit for each.
pub type Players = u128;
pub const MOST_PLAYERS: usize = 128;
pub fn has(set: Players, player: u8) -> bool {
    player < 128 && set >> player & 1 != 0
}

pub const NOBODY: u8 = 255;
/// Marks of a thing.
#[allow(non_snake_case)]
pub mod M {
    /// Stands for ever: whoever has seen it remembers it as it was.
    pub const BUILDING: u16 = 1;
    /// Hidden by its art, and nobody has found it out.
    pub const HIDDEN: u16 = 2;
    /// Inside something that closes around it: only its own side knows that it is there.
    pub const INSIDE: u16 = 4;
    /// Sits on something and is seen with it.
    pub const RIDES: u16 = 8;
    /// Seen by everybody wherever it is.
    pub const ALWAYS: u16 = 16;
    pub const DEAD: u16 = 32;
    /// Hidden by its art, but found out: it glows.
    pub const FOUND: u16 = 64;
    pub const SHOT: u16 = 128;
    /// Disabled, in four ways that can be seen.
    pub const OFF: u16 = 256;
    /// For its own side: he has come out of a tunnel a short while ago.
    pub const TUNNEL: u16 = 512;
    /// For its own side: a plane has an order, also while it stands in its place.
    pub const ORDERED: u16 = 1024;
}

#[derive(Clone, Default, Debug, PartialEq)]
pub struct Thing {
    /// Number of the thing for the host. It never goes out: it says how many there were before.
    pub id: u32,
    pub marks: u16,
    pub owner: u8,
    /// What it looks like, and what and whose it seems to be for those who are not on its side: a bomb in disguise, a building that is only a front.
    pub look: u16,
    pub seemsLook: u16,
    pub seemsOwner: u8,
    /// By which it differs from others of its kind to look at, and what of that they see who are not on its side
    pub outfit: u32,
    pub seemsOutfit: u32,
    pub x: f32,
    pub y: f32,
    /// Above the ground.
    pub high: f32,
    pub angle: f32,
    /// Of its first turret: from where it looks itself, and how far up
    pub turret: f32,
    pub pitch: f32,
    /// In a 30th of a second, and from the way it looks to the way it goes.
    pub speed: f32,
    pub drift: f32,
    pub climb: f32,
    /// Of 1.
    pub health: f32,
    pub built: u8,
    /// Its rank in the two lowest bits, and above them what is seen of what it has been through: `told::OPEN` of rust/object/src/stories.rs
    pub level: u8,
    /// What of it is burning, open, firing ...: 128 bits.
    pub conditions: [u32; 4],
    /// For who is not on its side: what can be seen of it. A house in which only scouts hide looks empty, and who reloads says so only where his picture does.
    pub seemsConditions: [u32; 4],
    /// For its own side alone: what it is doing, what it has left to fire or carries, how far it is with it.
    pub task: u16,
    pub load: u16,
    /// The same as a true one would have it, for whomever a disguise gives for its owner.
    pub seemsTask: u16,
    pub seemsLoad: u16,
    pub progress: u16,
    /// On which row it rides or in which it is
    pub holder: Option<u32>,
    /// Its cells are `World::cells[from..to]`.
    pub cells: [u32; 2],
}

#[derive(Clone, Default)]
pub struct World {
    /// In 30ths of a second, whatever steps the rules take. So are speeds.
    pub frame: i32,
    pub things: Vec<Thing>,
    /// The cells of all things
    pub cells: Vec<u32>,
    /// The longer side of the map
    pub across: f32,
    pub cellsWide: u32,
    pub cellsHigh: u32,
    /// Of each cell, who looks at it now and who has ever seen it.
    pub clear: Vec<Players>,
    pub explored: Vec<Players>,
    /// The cells of which one of the two has changed for anybody since the last frame.
    pub turned: Vec<u32>,
    /// Of each thing who sees it: isSeen for everybody at once.
    pub seenBy: Vec<Players>,
    /// Of each player: who is on his side, himself too. Whoever only watches is on every side.
    pub allies: Vec<Players>,
    /// Of each player what only his side knows: money, power ...
    pub facts: Vec<Vec<i32>>,
    /// What the events and notes of this game name: effects, sounds, weapons, texts ... Each player gets numbers of his own for them, in the order in which he hears of them.
    pub names: Vec<Vec<u8>>,
    pub events: Vec<Event>,
    /// What has happened to a thing and goes on: whoever comes to see it is told it then. By row, each row once.
    pub lasting: Vec<(u32, Vec<Event>)>,
    pub notes: Vec<Note>,
    /// Against the World before: `see` works it out.
    pub changes: Changes,
}

/// What has changed since the World before, worked out once for all players, so that each of them only looks at that. Most of what is on a map stands still, and of the rest most is out of sight for most.
#[derive(Clone, Default)]
pub struct Changes {
    /// Counts the Worlds from 1 on.
    pub(crate) world: u32,
    rows: Rows,
    /// Of each row since which World nothing of it is another: what it says, its cells, and what carries it
    since: Vec<u32>,
    /// Rows that somebody sees now who did not in the World before
    met: Vec<(u32, Players)>,
    /// The notes by what they are about: those of row i are `notes[notesFrom[i]..notesFrom[i + 1]]`, and behind the last row come those of players.
    notes: Vec<u32>,
    notesFrom: Vec<u32>,
    /// Of each note since which World it is the same. Who carries what name with whom is another matter.
    noteSince: Vec<u32>,
    before: Before,
    /// `before` is the World of the last `see`.
    isTurned: bool,
}
/// The rows of things by their numbers, as large as there are things. A list with a place for each number would grow for as long as a match lasts: in hours there are millions of them, and some thousand things.
#[derive(Clone, Default)]
struct Rows(Vec<[u32; 2]>);
impl Rows {
    /// Where the search for this number begins. What lies there has 1 + its number in front, and 0 is nobody.
    fn place(&self, id: u32) -> usize {
        (id.wrapping_mul(0x9e37_79b1) >> 7) as usize & (self.0.len() - 1)
    }
    fn fill(&mut self, things: &[Thing]) {
        self.0.clear();
        self.0.resize((2 * things.len()).next_power_of_two(), [0; 2]);
        for (row, it) in things.iter().enumerate() {
            let mut at = self.place(it.id);
            while self.0[at][0] != 0 && self.0[at][0] != it.id + 1 {
                at = (at + 1) & (self.0.len() - 1)
            }
            self.0[at] = [it.id + 1, row as u32]
        }
    }
    fn get(&self, id: u32) -> Option<u32> {
        let mut at = if self.0.is_empty() { return None } else { self.place(id) };
        loop {
            match self.0[at] {
                [0, _] => return None,
                [number, row] if number == id + 1 => return Some(row),
                _ => at = (at + 1) & (self.0.len() - 1),
            }
        }
    }
}
/// The World before
#[derive(Clone, Default)]
struct Before {
    things: Vec<Thing>,
    cells: Vec<u32>,
    seenBy: Vec<Players>,
    allies: Vec<Players>,
    notes: Vec<Note>,
    notesOf: Vec<u32>,
    notesFrom: Vec<u32>,
    noteSince: Vec<u32>,
    since: Vec<u32>,
}
impl Changes {
    /// The row of the thing with this number
    pub(crate) fn rowOf(&self, id: u32) -> Option<u32> {
        self.rows.get(id)
    }
    pub(crate) fn since(&self, row: u32) -> u32 {
        self.since[row as usize]
    }
    /// The rows that this player has not seen in the World before
    pub(crate) fn metBy(&self, player: u8) -> impl Iterator<Item = u32> {
        self.met.iter().filter(move |(_, who)| has(*who, player)).map(|(row, _)| *row)
    }
    /// The places of the notes about this row, or behind the last one of those about players, each with the World since which it is the same
    pub(crate) fn notesOf(&self, row: usize) -> impl ExactSizeIterator<Item = (u32, u32)> {
        let all = self.notesFrom.get(row..row + 2).map_or(&[][..], |it| &self.notes[it[0] as usize..it[1] as usize]);
        all.iter().map(|note| (*note, self.noteSince[*note as usize]))
    }
}

/// For whom something is that can be seen or heard and is no thing.
#[derive(Clone, Copy, PartialEq, Debug, Default)]
pub enum For {
    /// Who sees the place
    #[default]
    Place,
    /// Who sees the thing it comes from
    Thing,
    /// Who is on the side of this player
    Side(u8),
    /// This player alone
    One(u8),
    /// Everybody, by the rules of the game: then it goes without place and thing.
    All,
    /// These have seen or heard it when it happened, some frames before this World was read.
    Of(Players),
}

/// A place and how high above the ground.
pub type At = [f32; 3];

#[derive(Clone, Default, Debug, PartialEq)]
pub struct Event {
    /// One of `KIND`, and which of this kind: for the kinds in `NAMED` its place in `World::names`
    pub kind: u8,
    pub number: u16,
    pub at: At,
    /// Where it is, as a cell
    pub cell: Option<u32>,
    /// The rows of the things that it is about. It comes from the first one.
    pub things: Vec<Option<u32>>,
    /// Where a beam or a shot goes. Whoever does not see this place is told how far he sees it go.
    pub end: Option<At>,
    /// Anything else that whoever gets it may know.
    pub more: Vec<i32>,
    pub to: For,
    /// It must not get lost: it is told until he has it, and comes once.
    pub isSure: bool,
}

/// What does not change with each frame and has no place in a row: a list of numbers about a thing or a player. Of each there is one for each kind, and what is gone is no longer in the World.
#[derive(Clone, Default, Debug, PartialEq)]
pub struct Note {
    /// One of `NOTE`
    pub kind: u8,
    pub about: About,
    /// `Thing` is for all who see the thing that it is about.
    pub to: For,
    pub words: Vec<i32>,
    /// Rows of things. Behind the words he gets 1 + his name of each, or 0 for whom he does not see.
    pub things: Vec<Option<u32>>,
    /// Places in `World::names`: behind these he gets his numbers for them.
    pub names: Vec<u32>,
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum About {
    /// Its row
    Thing(u32),
    Player(u8),
}
impl Default for About {
    fn default() -> About {
        About::Player(NOBODY)
    }
}

impl World {
    pub fn isAlly(&self, player: u8, other: u8) -> bool {
        other != NOBODY && self.allies.get(player as usize).is_some_and(|allies| has(*allies, other))
    }
    pub fn cellsOf(&self, it: &Thing) -> &[u32] {
        &self.cells[it.cells[0] as usize..it.cells[1] as usize]
    }

    /// One more thing, with the cells that it touches
    pub fn add(&mut self, it: Thing, cells: &[u32]) {
        let first = self.cells.len() as u32;
        self.cells.extend(cells);
        self.things.push(Thing { cells: [first, self.cells.len() as u32], ..it })
    }

    /// Who sees each thing, for all players at once: the one place where that is decided. A thing asks its few cells once, however many players there are. The first line that fits counts:
    /// his own side's things; what is inside something or hidden is not seen; what everybody sees; what rides as what carries it; else who looks at one of its cells. One is enough, as in the original.
    pub fn see(&mut self) {
        // Of each player on whose side he is counted, the other way round than `allies`.
        let mut sides = [0; 256];
        for (player, allies) in self.allies.iter().enumerate() {
            let mut left = *allies;
            while left != 0 {
                sides[left.trailing_zeros() as usize] |= 1 << player;
                left &= left - 1
            }
        }
        self.seenBy.clear();
        for it in &self.things {
            let seen = if it.marks & (M::INSIDE | M::HIDDEN) != 0 {
                0
            } else if it.marks & M::ALWAYS != 0 {
                Players::MAX
            } else {
                self.cellsOf(it).iter().fold(0, |all, cell| all | self.clear[*cell as usize])
            };
            self.seenBy.push(seen | sides[it.owner as usize])
        }
        for (i, it) in self.things.iter().enumerate().filter(|(_, it)| it.marks & (M::RIDES | M::INSIDE | M::HIDDEN | M::ALWAYS) == M::RIDES) {
            let mut on = it.holder;
            while let Some(next) = on.and_then(|on| Some(&self.things[on as usize]).filter(|it| it.marks & M::RIDES != 0)?.holder) {
                on = Some(next)
            }
            if let Some(on) = on {
                self.seenBy[i] = self.seenBy[on as usize] | sides[it.owner as usize]
            }
        }
        self.compare()
    }

    /// Before it is filled anew: what stands in it is from now on the World before, and there are no things and no notes. Without that everything counts as another, which is no fault and takes longer.
    pub fn turn(&mut self) {
        let Changes { since, notes, notesFrom, noteSince, before, isTurned, .. } = &mut self.changes;
        std::mem::swap(&mut self.things, &mut before.things);
        std::mem::swap(&mut self.cells, &mut before.cells);
        std::mem::swap(&mut self.seenBy, &mut before.seenBy);
        std::mem::swap(&mut self.notes, &mut before.notes);
        before.allies.clone_from(&self.allies);
        std::mem::swap(since, &mut before.since);
        std::mem::swap(notes, &mut before.notesOf);
        std::mem::swap(notesFrom, &mut before.notesFrom);
        std::mem::swap(noteSince, &mut before.noteSince);
        self.things.clear();
        self.cells.clear();
        self.notes.clear();
        *isTurned = true
    }
    /// What is another than in the World before: once for all players
    fn compare(&mut self) {
        let World { things, cells, seenBy, allies, notes, changes, .. } = self;
        let Changes { world, rows, since, met, notes: list, notesFrom, noteSince, before, isTurned } = changes;
        *world += 1;
        if !std::mem::take(isTurned) {
            *before = Before::default();
            rows.0.clear()
        }
        // Another side sees another owner and another health.
        let isSameSides = before.allies == *allies;
        since.clear();
        met.clear();
        let old = |rows: &Rows, id: u32| rows.get(id).map(|row| row as usize);
        let idOf = |things: &[Thing], row: Option<u32>| row.map(|row| things[row as usize].id);
        for (i, it) in things.iter().enumerate() {
            let was = old(rows, it.id);
            let isSame = was.is_some_and(|was| {
                let then = &before.things[was];
                let (ofNow, ofThen) = (&cells[it.cells[0] as usize..it.cells[1] as usize], &before.cells[then.cells[0] as usize..then.cells[1] as usize]);
                isSameSides
                    && idOf(things, it.holder) == idOf(&before.things, then.holder)
                    && ofNow == ofThen
                    && Thing { holder: None, cells: [0; 2], ..then.clone() } == Thing { holder: None, cells: [0; 2], ..it.clone() }
            });
            since.push(if isSame { was.map_or(*world, |was| before.since[was]) } else { *world });
            let new = seenBy[i] & !was.map_or(0, |was| before.seenBy[was]);
            if new != 0 {
                met.push((i as u32, new))
            }
        }

        // The notes by their rows, in the order in which they lie.
        let placeOf = |note: &Note| match note.about {
            About::Thing(row) => row as usize,
            About::Player(_) => things.len(),
        };
        notesFrom.clear();
        notesFrom.resize(things.len() + 2, 0);
        notes.iter().for_each(|note| notesFrom[placeOf(note) + 1] += 1);
        for i in 1..notesFrom.len() {
            notesFrom[i] += notesFrom[i - 1]
        }
        let mut next = notesFrom.clone();
        list.clear();
        list.resize(notes.len(), 0);
        for (i, note) in notes.iter().enumerate() {
            let place = &mut next[placeOf(note)];
            list[*place as usize] = i as u32;
            *place += 1
        }
        noteSince.clear();
        for note in notes.iter() {
            let was = match note.about {
                About::Thing(row) => old(rows, things[row as usize].id),
                About::Player(_) => Some(before.things.len()),
            };
            let places = was.and_then(|was| before.notesFrom.get(was..was + 2)).map_or(0..0, |it| it[0] as usize..it[1] as usize);
            let isSame = |then: &Note| {
                let isSamePlayer = matches!(note.about, About::Thing(_)) || note.about == then.about;
                (note.kind, note.to) == (then.kind, then.to)
                    && isSamePlayer
                    && (&note.words, &note.names) == (&then.words, &then.names)
                    && note.things.len() == then.things.len()
                    && note.things.iter().zip(&then.things).all(|(now, then)| idOf(things, *now) == idOf(&before.things, *then))
            };
            let then = before.notesOf[places].iter().find(|then| isSame(&before.notes[**then as usize]));
            noteSince.push(then.map_or(*world, |then| before.noteSince[*then as usize]))
        }

        rows.fill(things);
        // Nobody asks for them any more. To give back the memory of some thousand lists takes a while, and who reads the next World should not have to.
        before.notes.clear()
    }

    /// The longest side of a cell
    pub fn cellSize(&self) -> f64 {
        self.across as f64 / self.cellsWide.max(self.cellsHigh) as f64
    }
    pub fn cellOf(&self, x: f64, y: f64, size: f64) -> Option<u32> {
        let (x, y) = ((x / size).floor(), (y / size).floor());
        (x >= 0.0 && y >= 0.0 && x < self.cellsWide as f64 && y < self.cellsHigh as f64).then(|| y as u32 * self.cellsWide + x as u32)
    }

    pub fn isHeard(&self, event: &Event, player: u8) -> bool {
        match event.to {
            For::All => true,
            For::One(who) => who == player,
            For::Of(who) => has(who, player),
            For::Side(who) => self.isAlly(player, who),
            For::Thing if event.things.first().is_some_and(|it| it.is_some()) => has(self.seenBy[event.things[0].unwrap_or(0) as usize], player),
            // Whoever is gone was somewhere.
            _ => event.cell.is_some_and(|cell| has(self.clear[cell as usize], player)),
        }
    }
    /// A note about a thing goes only to who sees the thing.
    pub fn mayRead(&self, note: &Note, player: u8) -> bool {
        let seesIt = match note.about {
            About::Thing(row) => has(self.seenBy[row as usize], player),
            About::Player(_) => true,
        };
        seesIt
            && match note.to {
                For::All | For::Thing => true,
                For::Side(who) => self.isAlly(player, who),
                For::One(who) => who == player,
                For::Of(who) => has(who, player),
                For::Place => false,
            }
    }
}
