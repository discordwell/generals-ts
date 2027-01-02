//! The running engine as a `seen::World`: what there is in this frame, as whoever sees it sees it. It reads the rows, and no rule knows of it.

use crate::deeds::{Kind, kindOf};
use crate::heard::Heard;
use crate::notes;
use crate::outfits::Outfits;
use bynumber::ByNumber;
use enums::*;
use math::basetype::Coord2D;
use object::*;
use partition::PartitionManager;
use seen::{M, MOST_PLAYERS, NOBODY, Thing};
use std::collections::BTreeMap;
use world::{Idx, W, World};

/// The number of whoever only watches: he is on every side and sees every cell.
pub const WATCHER: u8 = MOST_PLAYERS as u8 - 1;
const WATCHES: u128 = 1 << WATCHER;
/// What nobody sees is looked at each so many looks.
const RARELY: u32 = 16;
/// So many things are looked at together.
const PIECE: usize = 128;

/// What a thing is as long as it is there, and where it was a moment ago
#[derive(Clone, Default)]
pub(crate) struct Twin {
    pub id: u32,
    pub kind: Kind,
    pub look: u16,
    seemsLook: u16,
    outfit: u32,
    marks: u16,
    flies: bool,
    /// Its row in this frame
    pub row: u32,
    /// The look in which it was there last
    round: u32,
    /// It neither goes nor thinks, so it keeps its row until its sign is another.
    isStill: bool,
    sign: Sign,
    pub was: Was,
}
/// What the next look has to know of this one
#[derive(Clone, Copy, Default)]
pub(crate) struct Was {
    pub last: Option<Last>,
    /// As what it is disguised, and as whose. Who takes his disguise off forgets at once what it was, and is seen in it for half of that time yet.
    pub disguise: Option<(ThingTemplateRef, i32)>,
    /// The step of the first look at it
    since: u32,
    /// It has only just come, and hides as soon as it is asked.
    isBornHiding: bool,
}
/// All that can change of a thing that stands still and that its row says
#[derive(Clone, Default, PartialEq)]
struct Sign {
    bits: [u128; 3],
    team: Option<Idx<Team>>,
    words: [u32; 5],
    body: [u32; 2],
    progress: u16,
    isDead: bool,
    isHidden: bool,
}
#[derive(Clone, Copy)]
pub(crate) struct Last {
    pub at: [f32; 3],
    /// How far it went in each of the last two frames
    went: [[f32; 2]; 2],
}

/// Reads one game, from its beginning or from wherever it stands.
#[derive(Clone, Default)]
pub struct Door {
    pub world: seen::World,
    /// The 30th of a second behind which the game stands. `world` is that of the last look.
    pub now: i32,
    /// Of each player what those are told of him who watch, and nobody who plays: it stands behind the two words of NOTE::WHO. Whoever has the match sets it now and then.
    pub stands: Vec<(u8, Vec<i32>)>,
    /// Whether somebody reads notes. Whoever asks for arrays alone does not, and they cost the most.
    pub needsNotes: bool,
    /// By the settings of the match, and before the first look
    pub outfits: Outfits,
    /// By the places of the engine's rows
    pub(crate) twins: Vec<Twin>,
    /// By the numbers of things: 1 + the place of its row, or 0
    places: ByNumber,
    round: u32,
    /// Everybody as the engine had them in the last look, and the number of the last one
    objects: Vec<Obj>,
    newest: u32,
    /// Those that stand still, and their rows with the cells that they touch: they come first in every World.
    still: Vec<Obj>,
    stillRows: Vec<Thing>,
    stillCells: Vec<u32>,
    others: Vec<Obj>,
    /// A building that is only a front, and what it pretends to be
    fronts: BTreeMap<u16, u16>,
    /// By the number of a template: the conditions by which its picture can be another one
    pictures: Vec<u128>,
    pub(crate) heard: Heard,
    /// The houses of the map as they stood when this began, for whoever comes later
    houses: seen::World,
    /// Of each of them who has not seen its place since then
    unseen: Vec<u128>,
    isBegun: bool,
    /// Whoever wants to has read this World by the time the next one begins.
    isRead: bool,
}

/// A frame of this game in 30ths of a second
fn frameOf(w: &World) -> i32 {
    (w.frame * 30 / w.steps()) as i32
}
fn middle(a: f32, b: f32, c: f32) -> f32 {
    let (lo, hi) = if a < b { (a, b) } else { (b, a) };
    if c < lo {
        lo
    } else if c > hi {
        hi
    } else {
        c
    }
}

impl Door {
    /// Call it before the first frame that somebody is to see. In the first one everybody is told the houses of the map, which are in its file.
    pub fn new(w: &mut World) -> Door {
        let rules = w.rules::<Rules>();
        let mut door = Door { fronts: frontsOf(rules), pictures: picturesOf(rules), needsNotes: true, ..Door::default() };
        // What has been seen until now nobody has asked for, but what it has left behind holds.
        w.the_mut::<Shown>().0.clear();
        logic::showAgain(w);
        door.world.frame = frameOf(w) - 1;
        door
    }

    /// Behind a step for which nobody looks: what has happened is kept for the next `look`, with who has seen it. That costs next to nothing.
    pub fn listen(&mut self, w: &mut World) {
        self.now = frameOf(w);
        self.sight(w.the_mut::<PartitionManager>());
        self.hear(w, true)
    }

    /// Reads the engine behind a step: for each 30th of a second for which somebody gets a letter, in order. What is heard gathers in the engine until then.
    pub fn look(&mut self, w: &mut World) {
        self.read(w);
        self.see()
    }
    /// The first half of it, for which the engine has to stand still. Who sees what, and what is another than the last time, says `see`.
    pub fn read(&mut self, w: &mut World) {
        let passed = (frameOf(w) - self.world.frame).max(1);
        self.world.turn();
        self.now = frameOf(w);
        self.world.frame = self.now;
        self.sides(w);
        self.sight(w.the_mut::<PartitionManager>());
        self.things(w, passed);
        self.hear(w, false);
        self.tell();
        if self.needsNotes {
            notes::read(w, self)
        }
    }
    /// The second half, out of what has been read
    pub fn see(&mut self) {
        self.world.see();
        self.isRead = true;
        if !self.isBegun {
            self.isBegun = true;
            for (it, row) in self.still.iter().zip(&mut self.stillRows) {
                row.marks = row.marks & !M::ALWAYS | self.twins[it.place()].marks & M::ALWAYS
            }
            self.houses = self.only(|it| it.marks & M::ALWAYS != 0 && it.marks & M::BUILDING != 0);
            self.unseen = vec![u128::MAX; self.houses.things.len()]
        }
        if !self.world.turned.is_empty() {
            for (it, unseen) in self.houses.things.iter().zip(&mut self.unseen).filter(|(_, unseen)| **unseen != 0) {
                *unseen &= !self.houses.cellsOf(it).iter().fold(0, |all, cell| all | self.world.clear[*cell as usize])
            }
        }
    }
    fn only(&self, which: impl Fn(&Thing) -> bool) -> seen::World {
        let mut some = seen::World { allies: self.world.allies.clone(), ..Default::default() };
        for it in self.world.things.iter().filter(|it| which(it)) {
            some.add(it.clone(), self.world.cellsOf(it))
        }
        some
    }

    /// From now on the engine keeps what each player has seen of a building as it last was, so that somebody can begin in the middle of the game (`memories`). Call it before the first frame, on each machine of the game alike.
    pub fn keepMemories(w: &mut World) {
        w.the_mut::<PartitionManager>().sight.asksWhoSees = true
    }
    /// The same in the middle of a game, before its next step.
    pub fn keepMemoriesFromNowOn(w: &mut World) {
        PartitionManager::beginsToRemember(w)
    }
    /// What this player remembers and does not see: for `Viewer::remember`, when his viewer begins later than the game. Behind a `look`
    pub fn memories(&self, w: &World, player: u8) -> seen::World {
        let (rules, partition, ground) = (w.rules::<Rules>(), w.the::<PartitionManager>(), w.the::<ground::TerrainLogic>());
        let mut past = seen::World { allies: self.world.allies.clone(), ..Default::default() };
        for it in partition.rememberedBy(player) {
            let template = rules.thing(it.template);
            let (look, seemsLook) = (template.m_templateID, self.frontOf(template.m_templateID));
            let outfit = self.outfits.outfit(it.thing);
            let high = it.place.z - ground.getGroundHeight(it.place.x, it.place.y);
            let isBuilt = it.constructionPercent == object::CONSTRUCTION_COMPLETE;
            let row = Thing {
                id: it.thing.0 as u32,
                marks: M::BUILDING | if it.health <= 0.0 { M::DEAD } else { 0 },
                owner: it.owner,
                seemsOwner: it.owner,
                look,
                seemsLook,
                outfit,
                seemsOutfit: outfit,
                x: it.place.x,
                y: it.place.y,
                high: heightOf(high, false),
                angle: it.angle,
                health: it.health,
                built: if isBuilt { 101 } else { (it.constructionPercent as i32).clamp(0, 100) as u8 },
                conditions: halves(it.condition.0),
                seemsConditions: halves(it.condition.0 & self.pictures[seemsLook as usize]),
                ..Thing::default()
            };
            past.add(row, &it.cells)
        }
        // A house where he has never been stands for him as it stood at the start.
        for (it, _) in self.houses.things.iter().zip(&self.unseen).filter(|(_, unseen)| seen::has(**unseen, player)) {
            past.add(it.clone(), self.houses.cellsOf(it))
        }
        past
    }

    fn sides(&mut self, w: &World) {
        let (list, world) = (w.the::<PlayerList>(), &mut self.world);
        world.allies.clear();
        world.allies.resize(MOST_PLAYERS, 0);
        world.allies[WATCHER as usize] = u128::MAX;
        world.facts.clear();
        for (i, player) in list.m_players.iter().map(|player| &w[*player]).enumerate() {
            world.allies[i] = if player.isPlayerObserver() { u128::MAX } else { list.m_allies[i].0 | 1 << i };
            let energy = &player.m_energy;
            let money = player.m_money.countMoney() as i32;
            world.facts.push(vec![
                money,
                energy.getProduction(w.frame),
                energy.getConsumption(),
                player.m_skillPoints,
                player.m_sciencePurchasePoints,
                player.m_rankLevel,
            ])
        }
    }

    fn sight(&mut self, partition: &mut PartitionManager) {
        let (world, cells) = (&mut self.world, &partition.cells);
        (world.cellsWide, world.cellsHigh) = (cells.m_cellCountX as u32, cells.m_cellCountY as u32);
        world.across = world.cellsWide.max(world.cellsHigh) as f32 * cells.m_cellSize;
        world.clear.resize(partition.sight.clear.len(), 0);
        world.explored.resize(partition.sight.clear.len(), 0);
        if std::mem::take(&mut self.isRead) {
            world.turned.clear()
        }
        partition.sight.takeChanged(|cell, clear, explored| {
            let now = (clear.0 | WATCHES, explored.0 | WATCHES);
            if (world.clear[cell], world.explored[cell]) != now {
                (world.clear[cell], world.explored[cell]) = now;
                world.turned.push(cell as u32)
            }
        })
    }

    /// The rows of all things: first those that stand still, which keep their rows from one look to the next, and behind them all others, anew each time.
    fn things(&mut self, w: &mut World, passed: i32) {
        self.heard.gone.clear();
        // Whoever is new has a higher number than all others and is the last, so nobody has come or gone when the last one is the same and the list too.
        let objects = &w.the::<GameLogic>().objects;
        let newest = objects.last().map_or(0, |it| w.number(*it));
        if newest != self.newest || self.objects != *objects {
            self.newest = newest;
            self.objects.clone_from(objects);
            w.ask(|w| self.comeAndGo(w))
        }
        self.round += 1;
        let others = std::mem::take(&mut self.others);
        let (door, count) = (&*self, self.still.len().div_ceil(PIECE));
        let pieces = w.look_each(count + others.len().div_ceil(PIECE), |world, w, piece| match piece.checked_sub(count) {
            None => Looked::Still((piece * PIECE..door.still.len().min((piece + 1) * PIECE)).filter(|row| door.isAnother(w, *row)).collect()),
            Some(piece) => {
                let (mut rows, mut cells) = (Vec::with_capacity(PIECE), Vec::new());
                others[piece * PIECE..others.len().min((piece + 1) * PIECE)].iter().for_each(|it| rows.push(door.row(world, w, *it, passed, &mut cells)));
                Looked::Others(rows, cells)
            }
        });
        let mut holders = Vec::new();
        for piece in pieces {
            match piece {
                Looked::Still(all) => w.ask(|w| all.into_iter().for_each(|row| self.lookAgain(w, row))),
                Looked::Others(rows, cells) => {
                    if self.world.things.is_empty() {
                        self.world.things.extend_from_slice(&self.stillRows);
                        self.world.cells.extend_from_slice(&self.stillCells)
                    }
                    let first = self.world.cells.len() as u32;
                    self.world.cells.extend(cells);
                    for (place, row) in rows {
                        let twin = &mut self.twins[place as usize];
                        twin.row = u32::MAX;
                        let Some((mut thing, was, holder)) = row else { continue };
                        (twin.row, twin.was) = (self.world.things.len() as u32, was);
                        holders.extend(holder.map(|holder| (twin.row, holder)));
                        thing.cells = thing.cells.map(|cell| first + cell);
                        self.world.things.push(thing)
                    }
                }
            }
        }
        if others.is_empty() {
            self.world.things.extend_from_slice(&self.stillRows);
            self.world.cells.extend_from_slice(&self.stillCells)
        }
        // Whoever carries somebody may come behind him.
        for (row, holder) in holders {
            let holder = self.twins[holder.place()].row;
            self.world.things[row as usize].holder = (holder != u32::MAX).then_some(holder)
        }
        self.others = others
    }
    /// Whether one that stands still has to be looked at again
    fn isAnother(&self, w: &W, row: usize) -> bool {
        // What nobody sees nobody is told of, and it is looked at now and then, should it have got another owner.
        let [first, last] = self.stillRows[row].cells;
        let isSeen = self.stillCells[first as usize..last as usize].iter().any(|cell| self.world.clear[*cell as usize] & !WATCHES != 0);
        if !isSeen && !(row as u32 + self.round).is_multiple_of(RARELY) && self.isBegun {
            return false;
        }
        // Who sits in a house is seen by some and not by others, and that may change without it.
        let it = self.still[row];
        self.stillRows[row].load >> 8 != 0 || !self.isBegun || insideOf(w, it) != 0 || self.twins[it.place()].sign != self.signOf(w, it)
    }
    /// Somebody has come or gone.
    fn comeAndGo(&mut self, w: &W) {
        self.round += 1;
        self.others.clear();
        let mut new = Vec::new();
        for it in &self.objects {
            let (place, id) = (it.place(), w.number(*it));
            if self.twins.len() <= place {
                self.twins.resize(place + 1, Twin::default())
            }
            if self.twins[place].id == id {
                self.twins[place].round = self.round;
                if !self.twins[place].isStill {
                    self.others.push(*it)
                }
            } else {
                new.push(*it)
            }
        }
        for place in 0..self.twins.len() {
            let twin = &self.twins[place];
            if twin.id == 0 || twin.round == self.round {
                continue;
            }
            if let Some(last) = twin.was.last {
                self.heard.gone.insert(twin.id, last.at);
            }
            self.places.set(twin.id, 0);
            if twin.isStill {
                // The last one takes its row.
                let row = twin.row as usize;
                self.still.swap_remove(row);
                self.stillRows.swap_remove(row);
                if let Some(moved) = self.still.get(row) {
                    self.twins[moved.place()].row = row as u32
                }
            }
            self.twins[place] = Twin::default()
        }
        for it in new {
            let (place, id) = (it.place(), w.number(it));
            self.twins[place] = Twin { id, round: self.round, ..self.meet(w, it) };
            self.places.set(id, 1 + place as u32);
            if self.twins[place].isStill {
                let twin = &mut self.twins[place];
                twin.row = self.still.len() as u32;
                self.stillRows.push(Thing { id, ..Thing::default() });
                self.still.push(it);
                self.lookAgain(w, self.still.len() - 1)
            } else {
                self.twins[place].isStill = false;
                self.others.push(it)
            }
        }
        // What the cells of those who have gone take is given back when it is as much as all others'.
        let used: usize = self.stillRows.iter().map(|it| (it.cells[1] - it.cells[0]) as usize).sum();
        if self.stillCells.len() > 2 * used + 1024 {
            let old = std::mem::take(&mut self.stillCells);
            for it in &mut self.stillRows {
                let first = self.stillCells.len() as u32;
                self.stillCells.extend(&old[it.cells[0] as usize..it.cells[1] as usize]);
                it.cells = [first, self.stillCells.len() as u32]
            }
        }
    }
    /// The place of one that does not stand still, and its row, what the next look has to know and who carries it, if it is there
    fn row(&self, world: &World, w: &W, it: Obj, passed: i32, cells: &mut Vec<u32>) -> (u32, Option<(Thing, Was, Option<Obj>)>) {
        let (me, place) = (&w[it], it.place());
        if me.isDestroyed() {
            return (place as u32, None);
        }
        let (twin, mut was) = (&self.twins[place], self.twins[place].was);
        let row = rowOf(w, it, twin, &mut was, self, passed);
        let first = cells.len() as u32;
        w.the::<PartitionManager>().cellsTouched(it, me, cells);
        let cells = [first, cells.len() as u32];
        // Where a turret looks is its own affair in the middle of a frame.
        let (turret, pitch) = turretOf(world, it, was.disguise, 0).unwrap_or_default();
        (place as u32, Some((Thing { marks: self.marksOf(w, it, &row), cells, turret, pitch, ..row }, was, me.m_containedBy)))
    }
    /// Hidden by its art, or nothing that a person could see there: his own side alone knows of it. And in the first frame all see the houses of the map, as in the original, which shows them beneath the fog from the start. From then on each remembers them.
    fn marksOf(&self, w: &W, it: Obj, row: &Thing) -> u16 {
        let isHouse = !self.isBegun && row.marks & M::BUILDING != 0 && isOfTheMap(w, it);
        row.marks | if self.isUnseen(rules(w), row.id, w[it].m_template) { M::INSIDE } else { 0 } | if isHouse { M::ALWAYS } else { 0 }
    }
    /// Its picture is hidden, or it has none that anybody else would see.
    pub(crate) fn isUnseen(&self, rules: &Rules, id: u32, template: ThingTemplateRef) -> bool {
        let template = rules.thing(template);
        // Where somebody wants to meet his friends is theirs to know: nobody else's page shows it.
        let isBeacon = || rules.ThePlayerTemplateStore.iter().any(|(_, side)| side.m_beaconTemplate == *template.getName());
        self.heard.hidden.contains(&id) || template.drawsNothing() || template.isKindOf(KindOfType::KINDOF_ALWAYS_VISIBLE) && isBeacon()
    }
    fn signOf(&self, w: &W, it: Obj) -> Sign {
        let (me, twin) = (&w[it], &self.twins[it.place()]);
        let body = Object::getActiveBody(w, it).map_or([0; 2], |body| [w[body].m_currentHealth, w[body].m_maxHealth].map(f32::to_bits));
        let at = me.getPosition();
        Sign {
            bits: [me.m_status.0, me.m_modelCondition.0, me.m_disabledMask.0],
            team: me.m_team,
            words: [at.x, at.y, at.z, me.getOrientation(), me.m_constructionPercent].map(f32::to_bits),
            body,
            progress: progressOf(w, &twin.kind),
            isDead: me.isEffectivelyDead(),
            isHidden: self.heard.hidden.contains(&twin.id),
        }
    }
    /// One that stands still may have been hit, captured, entered, or have begun to burn.
    fn lookAgain(&mut self, w: &W, row: usize) {
        let it = self.still[row];
        let (me, sign, place) = (&w[it], self.signOf(w, it), it.place());
        let mut cells = self.stillRows[row].cells;
        let hasMoved = self.twins[place].sign.words[..4] != sign.words[..4] || cells[0] == cells[1];
        let mut was = self.twins[place].was;
        let new = rowOf(w, it, &self.twins[place], &mut was, self, 1);
        (self.twins[place].sign, self.twins[place].was) = (sign, was);
        if hasMoved {
            cells[0] = self.stillCells.len() as u32;
            w.the::<PartitionManager>().cellsTouched(it, me, &mut self.stillCells);
            cells[1] = self.stillCells.len() as u32
        }
        self.stillRows[row] = Thing { marks: self.marksOf(w, it, &new), speed: 0.0, drift: 0.0, climb: 0.0, cells, ..new }
    }
    fn meet(&self, w: &W, it: Obj) -> Twin {
        let template = Object::getTemplate(w, it);
        let is = |kind: KindOfType| template.m_kindof.test(kind);
        let mark = |kind: KindOfType, mark: u16| if is(kind) { mark } else { 0 };
        let look = template.m_templateID;
        // A wreck is that of the one that it was.
        let maker = Some(w[it].m_producerID).filter(|maker| is(KindOfType::KINDOF_HULK) && *maker != ObjectID::INVALID_ID);
        // A mine in the fog is not remembered.
        let fixed = if is(KindOfType::KINDOF_MINE) { 0 } else { mark(KindOfType::KINDOF_IMMOBILE, M::BUILDING) };
        Twin {
            kind: kindOf(w, it),
            look,
            seemsLook: self.frontOf(look),
            outfit: self.outfits.outfit(maker.unwrap_or(w.getID(it))),
            marks: fixed | mark(KindOfType::KINDOF_PROJECTILE, M::SHOT) | mark(KindOfType::KINDOF_ALWAYS_VISIBLE, M::ALWAYS),
            flies: is(KindOfType::KINDOF_PROJECTILE) || is(KindOfType::KINDOF_AIRCRAFT),
            row: u32::MAX,
            isStill: fixed != 0
                && w[it].m_ai.is_none()
                && w[it].m_stealth.is_none()
                && w[it].m_containedBy.is_none()
                && !Object::isKindOf(w, it, KindOfType::KINDOF_BRIDGE_TOWER),
            ..Twin::default()
        }
    }
    /// Whose the thing in this row is, if it is in disguise
    pub(crate) fn ownerInDisguise(&self, row: u32) -> Option<u8> {
        let it = &self.world.things[row as usize];
        let twin = &self.twins[self.places.get(it.id) as usize - 1];
        (it.seemsLook != twin.seemsLook).then_some(it.owner)
    }
    fn frontOf(&self, look: u16) -> u16 {
        self.fronts.get(&look).copied().unwrap_or(look)
    }

    /// Where a thing was when somebody looked last, if it was there
    pub(crate) fn wasAt(&self, id: u32) -> Option<[f32; 3]> {
        let place = self.places.get(id).checked_sub(1)?;
        self.twins[place as usize].was.last.map(|last| last.at)
    }
    /// For a test: nobody sees it, though it is there.
    pub fn isHidden(&self, id: u32) -> bool {
        let place = self.places.get(id).checked_sub(1);
        self.heard.hidden.contains(&id) || place.is_some_and(|place| self.twins[place as usize].was.isBornHiding)
    }
    /// The row of a thing by its number, if it is there
    pub(crate) fn rowOfID(&self, id: ObjectID) -> Option<u32> {
        let place = self.places.get(u32::try_from(id.0).ok()?).checked_sub(1)?;
        Some(self.twins[place as usize].row).filter(|row| *row != u32::MAX)
    }
}

/// A front has the name on the screen of what it pretends to be, and is of the same side. All that have these two get one number for others, or the rarer one of two real ones would tell.
fn frontsOf(rules: &Rules) -> BTreeMap<u16, u16> {
    let seems = |it: &ThingTemplate| (it.m_defaultOwningSide.clone(), it.m_displayName.clone());
    let buildings = || rules.TheThingFactory.iter().map(|(_, it)| it).filter(|it| it.m_kindof.test(KindOfType::KINDOF_STRUCTURE));
    let isFront = |it: &ThingTemplate| it.m_kindof.test(KindOfType::KINDOF_FS_FAKE);
    let mut real: BTreeMap<_, Option<u16>> = buildings().filter(|it| isFront(it)).map(|it| (seems(it), None)).collect();
    for it in buildings().filter(|it| !isFront(it)) {
        if let Some(first) = real.get_mut(&seems(it)) {
            *first = Some(first.map_or(it.m_templateID, |first| first.min(it.m_templateID)))
        }
    }
    buildings().filter_map(|it| Some((it.m_templateID, (*real.get(&seems(it))?)?))).collect()
}
/// What a page asks of anybody's thing beside the conditions that its model names: how well it is, whether it has burnt down, hangs from its parachute, and what light there is on the map.
const ASKED: [ModelConditionFlagType; 8] = [
    ModelConditionFlagType::MODELCONDITION_DAMAGED,
    ModelConditionFlagType::MODELCONDITION_REALLY_DAMAGED,
    ModelConditionFlagType::MODELCONDITION_RUBBLE,
    ModelConditionFlagType::MODELCONDITION_BURNED,
    ModelConditionFlagType::MODELCONDITION_PARACHUTING,
    ModelConditionFlagType::MODELCONDITION_POST_COLLAPSE,
    ModelConditionFlagType::MODELCONDITION_NIGHT,
    ModelConditionFlagType::MODELCONDITION_SNOW,
];
/// Of an enemy only what can be seen goes out. The other conditions say who reloads, which weapons he has got by an upgrade, whom he has noticed, and that a tank is none. A model looks for the state that names the most of them, so what none of its states names
/// changes nothing on it (`findBestInfo`).
fn picturesOf(rules: &Rules) -> Vec<u128> {
    let asked = ASKED.iter().fold(0, |bits, it| bits | 1 << it.0);
    let mut all = Vec::new();
    for (_, it) in rules.TheThingFactory.iter() {
        let models = it.m_drawModuleInfo.iter().filter_map(|module| rules.moduleDatas.find::<W3DModelDrawModuleData>(module.data));
        let named = models.flat_map(|model| &model.m_conditionStates).flat_map(|state| &state.m_conditionsYesVec).fold(asked, |bits, yes| bits | yes.0);
        let look = it.m_templateID as usize;
        if all.len() <= look {
            all.resize(look + 1, asked)
        }
        all[look] |= named & !(1 << ModelConditionFlagType::MODELCONDITION_DISGUISED.0)
    }
    all
}
/// Where its first or its second turret looks, and how far up. In disguise it has those of what it pretends to be, at rest.
pub(crate) fn turretOf(w: &World, it: Obj, disguise: Option<(ThingTemplateRef, i32)>, which: usize) -> Option<(f32, f32)> {
    let rules = w.rules::<Rules>();
    if let Some(template) = disguise.map(|(template, _)| rules.thing(template)) {
        let ai = rules.moduleDatas.get::<AIUpdateModuleData>(template.friend_getAIModuleInfo(rules)?);
        return ai.m_turretData[which].as_ref().map(|turret| (turret.m_naturalTurretAngle, turret.m_naturalTurretPitch));
    }
    w[it].m_ai.and_then(|ai| w[ai].m_turretAI[which]).map(|turret| (w[turret].m_angle, w[turret].m_pitch))
}
/// What a new one of these has in the clip of its first weapon, as `load` says it
fn loadOf(rules: &Rules, template: &ThingTemplate) -> u16 {
    let weapon = template.m_weaponTemplateSets.first().map(|set| set.m_template[0]).filter(|weapon| weapon.is_some());
    // One without a clip has more than it can ever shoot.
    weapon.map_or(0, |weapon| match rules.TheWeaponStore[weapon].m_clipSize {
        ..=0 => 0xff,
        size => size as u16 & 0xff,
    })
}
fn isOfTheMap(w: &W, it: Obj) -> bool {
    let list = w.the::<PlayerList>();
    let all =
        (0..list.getPlayerCount() as u8).filter(|player| w[list.getNthPlayer(*player)].m_isPlayableSide && !w[list.getNthPlayer(*player)].isPlayerObserver());
    Object::getPlayerIndex(w, it).is_none_or(|owner| all.into_iter().all(|player| list.getRelationship(player, owner) == Relationship::NEUTRAL))
}
/// What stands or drives on the ground has the ground for its height, though it hops on a slope.
pub(crate) fn heightOf(high: f32, flies: bool) -> f32 {
    if high.abs() < 2.0 || high < 15.0 && !flies { 0.0 } else { high }
}
pub(crate) fn halves(bits: u128) -> [u32; 4] {
    [0, 32, 64, 96].map(|shift| (bits >> shift) as u32)
}

/// 0: it makes nothing. Or 1 and how far in percent the first one is.
fn progressOf(w: &W, kind: &Kind) -> u16 {
    let first = kind.production.and_then(|production| w[production].m_productionQueue.first());
    first.map_or(0, |entry| 1 + entry.m_percentComplete as u16)
}
/// Nothing keeps it from hiding when it is asked next, as far as can be said without asking.
fn hidesNext(w: &W, it: Obj) -> bool {
    w[it].m_stealth.map(|stealth| &w[stealth]).is_some_and(|stealth| stealth.m_enabled && stealth.m_stealthAllowedFrame <= w.getFrame().wrapping_add(1))
        && StealthUpdate_allowedToStealth(w, it)
}
/// How many sit in it
fn insideOf(w: &W, it: Obj) -> u32 {
    w[it].m_contain.map_or(0, |contain| ContainModuleInterface::getContainCount(w, contain))
}
/// What a piece of all things has come to
enum Looked {
    /// The rows of those that stand still of which something is another
    Still(Vec<usize>),
    /// And all others, with the cells that they touch
    Others(Vec<(u32, Option<(Thing, Was, Option<Obj>)>)>, Vec<u32>),
}
fn rowOf(w: &W, it: Obj, twin: &Twin, was: &mut Was, door: &Door, passed: i32) -> Thing {
    let me = &w[it];
    let is = |status: ObjectStatusTypes| me.testStatus(status);
    let owner = Object::getPlayerIndex(w, it).unwrap_or(NOBODY);
    was.disguise = me.m_stealth.map(|stealth| &w[stealth]).filter(|stealth| stealth.m_disguised).and_then(|stealth| match stealth.m_disguiseAsTemplate {
        template if template.is_some() => Some((template, stealth.m_disguiseAsPlayerIndex)),
        _ => was.disguise,
    });
    let disguise = was.disguise;
    let isDead = me.isEffectivelyDead();
    // A mine stands open in the step in which it is laid. Of that a person sees one picture at most, and a letter would tell its place for the whole match.
    if was.last.is_none() {
        was.since = w.getFrame()
    }
    was.isBornHiding = w.getFrame() <= was.since + 1 && hidesNext(w, it);
    let mark = |is: bool, mark: u16| if is { mark } else { 0 };
    let hides = (is(ObjectStatusTypes::OBJECT_STATUS_STEALTHED) || was.isBornHiding) && !isDead && disguise.is_none();
    let isFound = is(ObjectStatusTypes::OBJECT_STATUS_DETECTED);
    let carried = me
        .m_containedBy
        .and_then(|holder| w[holder].m_contain)
        .map_or(0, |contain| if ContainModuleInterface::isEnclosingContainerFor(w, contain, it) { M::INSIDE } else { M::RIDES });
    let marks = twin.marks | mark(hides, if isFound { M::FOUND } else { M::HIDDEN }) | mark(isDead, M::DEAD) | mark(me.isDisabled(), M::OFF) | carried;

    let at = me.getPosition();
    let high = Object::getHeightAboveTerrain(w, it);
    let high = heightOf(high, twin.flies);
    let angle = me.getOrientation();
    let (mut speed, mut drift, mut climb) = (0.0, 0.0, 0.0);
    let mut went = [[0.0; 2]; 2];
    if let Some(last) = was.last {
        let now = [(at.x - last.at[0]) / passed as f32, (at.y - last.at[1]) / passed as f32];
        // The middle one of three frames each way, or one push would send it off.
        let goes = [0, 1].map(|axis| middle(now[axis], last.went[0][axis], last.went[1][axis]));
        went = [now, last.went[0]];
        speed = (goes[0] * goes[0] + goes[1] * goes[1]).sqrt();
        drift = Coord2D { x: goes[0], y: goes[1] }.toAngle() - angle;
        climb = if high != 0.0 { (high - last.at[2]) / passed as f32 } else { 0.0 }
    }
    was.last = Some(Last { at: [at.x, at.y, high], went });
    if speed < 1.0 / 64.0 {
        speed = 0.0
    }

    let body = Object::getActiveBody(w, it).map(|body| &w[body]).filter(|body| body.m_maxHealth > 0.0);
    let health = body.map_or(0.0, |body| {
        let part = body.m_currentHealth / body.m_maxHealth;
        if part < 0.0 {
            0.0
        } else if part > 1.0 {
            1.0
        } else {
            part
        }
    });
    let seems = me.m_modelCondition.0;
    let garrison = me.m_contain.filter(|contain| disguise.is_none() && ContainModuleInterface::isGarrisonable(w, *contain));
    let inside = insideOf(w, it);
    // A house in which only hidden soldiers sit is nobody's for whoever does not know of them, and the condition of its model says that it is empty.
    let garrison = garrison.filter(|_| inside > 0);
    let apparent = garrison.and_then(|contain| {
        let players = &w.the::<PlayerList>().m_allies;
        let stranger = (0..players.len() as u8).find(|player| owner != NOBODY && !players[*player as usize].has(owner) && *player != owner)?;
        ContainModuleInterface::getApparentControllingPlayer(w, contain, stranger)
    });
    let knows = if garrison.is_some() { seems | 1 << ModelConditionFlagType::MODELCONDITION_GARRISONED.0 } else { seems };
    let weapon = me.getCurrentWeapon().map_or(0, |weapon| w[weapon].m_ammoInClip & 0xff);
    let percent = if is(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) { me.m_constructionPercent as i32 } else { 101 };
    let pretends = disguise.map(|(template, _)| rules(w).thing(template));
    let seemsLook = pretends.map_or(twin.seemsLook, |it| it.m_templateID);
    Thing {
        id: twin.id,
        marks,
        owner,
        look: twin.look,
        seemsLook,
        outfit: twin.outfit,
        seemsOutfit: pretends.map_or(twin.outfit, |it| door.outfits.disguise(ObjectID(twin.id as i32), it.m_templateID)),
        seemsOwner: disguise.map(|(_, player)| u8::try_from(player).unwrap_or(NOBODY)).or(apparent).unwrap_or(owner),
        x: at.x,
        y: at.y,
        high,
        angle,
        turret: 0.0,
        pitch: 0.0,
        speed,
        drift,
        climb,
        health,
        built: percent.clamp(0, 101) as u8,
        level: me.m_experienceTracker.m_currentLevel.0 as u8,
        conditions: halves(knows),
        seemsConditions: halves(seems & door.pictures[seemsLook as usize]),
        task: me.m_ai.map_or(0, |ai| w[ai].m_stateMachine.m_currentState as u16),
        load: weapon as u16 | (inside as u16) << 8,
        progress: progressOf(w, &twin.kind),
        seemsTask: if speed == 0.0 { AIStateType::AI_IDLE.0 } else { AIStateType::AI_MOVE_TO.0 } as u16,
        seemsLoad: pretends.map_or(0, |it| loadOf(rules(w), it)),
        holder: None,
        cells: [0; 2],
    }
}
