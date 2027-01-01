//! Not in the original: what each player takes the ground to be. A building that he has never seen does not stand on his, and one that has fallen behind his back still does, so the ways of his units tell him nothing that he cannot know
//! (docs/seen-only.md). Since the repairs of number 9.
//!
//! Most of the map is for all as it is. Where it is not, a player has tiles of his own. A building is put onto them, and taken away, by the same function that does it with the true cells, when he comes to know of it. So they are to the last
//! cell those of a game in which what he does not know had never happened.

use crate::cells::*;
use crate::footprint::{Footprint, Plane};
use crate::*;
use fields::fields;
use math::basetype::IRegion2D;
use std::collections::{BTreeMap, BTreeSet};
use std::sync::Arc;
use xfer::State;

const SHIFT: i32 = 4;
const TILE_CELLS: usize = 1 << (2 * SHIFT);
/// More than the largest map has
const MOST_TILES: u32 = 1 << 18;
/// So many steps pass until each place has been looked at of which somebody does not know something.
const LOOKS: u32 = 6;

fields! {
    /// A tile of the ground as somebody takes it to be: each cell at x << 4 | y
    #[derive(Clone, PartialEq)]
    pub struct Form, state {
        kind: [u8; TILE_CELLS] = [CELL_CLEAR; _], state;
        pinched: [bool; TILE_CELLS] = [false; _], state;
        isFence: [bool; TILE_CELLS] = [false; _], state;
        isTransparent: [bool; TILE_CELLS] = [false; _], state;
        obstacle: [ObjectID; TILE_CELLS] = [ObjectID::INVALID_ID; _], state;
    }
}
impl Form {
    fn of(cells: &Cells, tile: u32) -> Form {
        let mut form = Form::default();
        let (high, column) = (high(cells), cells.column());
        let (x, y) = ((tile as i32 / high) << SHIFT, (tile as i32 % high) << SHIFT);
        for i in x..(x + 16).min(cells.m_extent.hi.x + 1) {
            for j in y..(y + 16).min(column) {
                let (cell, at) = (cells.ground(i, j), placeOf(i, j));
                form.kind[at] = cells.getType(cell);
                form.pinched[at] = cells.getPinched(cell);
                form.isFence[at] = cells.isObstacleFence(cell);
                form.isTransparent[at] = cells.isObstacleTransparent(cell);
                form.obstacle[at] = cells.getObstacleID(cell)
            }
        }
        form
    }
}
fn placeOf(x: i32, y: i32) -> usize {
    ((x & 15) << SHIFT | y & 15) as usize
}
/// So many tiles lie one above the other.
fn high(cells: &Cells) -> i32 {
    (cells.column() + 15) >> SHIFT
}
fn tileAt(cells: &Cells, x: i32, y: i32) -> u32 {
    ((x >> SHIFT) * high(cells) + (y >> SHIFT)) as u32
}
/// Those on which something may write
fn tilesOf(cells: &Cells, it: &Footprint) -> Vec<u32> {
    let mut reach = it.reach();
    reach.intersectWith(&cells.m_extent);
    let along = |lo: i32, hi: i32| (lo >> SHIFT)..=(hi >> SHIFT);
    along(reach.lo.x, reach.hi.x).flat_map(|x| along(reach.lo.y, reach.hi.y).map(move |y| (x, y))).map(|(x, y)| (x * high(cells) + y) as u32).collect()
}

fields! {
    /// Something has come or gone, and it has not been asked yet who knows of it.
    #[derive(Clone)]
    struct Event, state {
        it: Footprint, state;
        insert: bool, state;
        isForAll: bool, state;
    }
}
fields! {
    /// Some take something else to stand there than what does.
    #[derive(Clone)]
    struct Site, state {
        now: Option<Footprint>, state;
        others: Vec<(Option<Footprint>, Players)>, state;
        /// Those who have walked into it since
        met: Players, state;
    }
}
impl Site {
    /// What he takes to stand there
    fn of(&self, player: u8) -> &Option<Footprint> {
        self.others.iter().find(|(_, players)| players.has(player)).map_or(&self.now, |(it, _)| it)
    }
    fn set(&mut self, player: u8, it: Option<Footprint>) {
        self.others.iter_mut().for_each(|(_, players)| players.set(player, false));
        if it != self.now {
            match self.others.iter_mut().find(|(other, _)| *other == it) {
                Some((_, players)) => players.set(player, true),
                None => self.others.push((it, Players::of(player))),
            }
        }
        self.others.retain(|(_, players)| !players.isEmpty())
    }
}

/// The tiles that somebody takes to be otherwise than they are, by their numbers. Empty if there is none
type Tiles = Vec<Option<Arc<Form>>>;
#[derive(Clone, Default, Debug)]
pub struct Knowledge {
    isOn: bool,
    /// All who go by what they see. The units of all others go by the truth.
    everybody: Players,
    tiles: Vec<Tiles>,
    sites: BTreeMap<ObjectID, Site>,
    /// The game has just begun, or has been loaded: what comes now has been there for long.
    isNew: bool,
    events: Vec<Event>,
    /// As the tiles were on which these events have written
    before: BTreeMap<u32, Arc<Form>>,
    /// Since somebody has taken it
    changed: Changed,
}
/// What has come to be otherwise than `Cells::m_changed` says, which is for all
#[derive(Clone, Default, Debug)]
pub struct Changed {
    /// Of each player the tiles that have become another for him, where he comes to know of something
    pub forThem: BTreeMap<u8, BTreeSet<u32>>,
    /// Tiles of which cells have changed and are again as they were
    pub same: BTreeSet<u32>,
}

/// The ground as somebody takes it to be: `Viewer` says who. Bridges are for all as they are.
#[derive(Clone, Copy)]
pub struct Seen<'a> {
    cells: &'a Cells,
    tiles: &'a [Option<Arc<Form>>],
    high: i32,
}
impl<'a> Seen<'a> {
    /// As it is
    pub fn truth(cells: &'a Cells) -> Seen<'a> {
        Seen { cells, tiles: &[], high: 0 }
    }
    #[inline(always)]
    fn form(&self, cell: Cell) -> Option<(&'a Form, usize)> {
        if self.tiles.is_empty() || self.cells.getLayer(cell) != LAYER_GROUND {
            return None;
        }
        let column = self.cells.column();
        let (x, y) = (cell.0 as i32 / column, cell.0 as i32 % column);
        self.tiles.get(((x >> SHIFT) * self.high + (y >> SHIFT)) as usize)?.as_deref().map(|form| (form, placeOf(x, y)))
    }
    #[inline(always)]
    pub fn getType(&self, cell: Cell) -> u8 {
        self.form(cell).map_or_else(|| self.cells.getType(cell), |(form, at)| form.kind[at])
    }
    #[inline(always)]
    pub fn getPinched(&self, cell: Cell) -> bool {
        self.form(cell).map_or_else(|| self.cells.getPinched(cell), |(form, at)| form.pinched[at])
    }
    #[inline(always)]
    pub fn getObstacleID(&self, cell: Cell) -> ObjectID {
        self.form(cell).map_or_else(|| self.cells.getObstacleID(cell), |(form, at)| form.obstacle[at])
    }
    #[inline(always)]
    pub fn isObstacleFence(&self, cell: Cell) -> bool {
        self.form(cell).map_or_else(|| self.cells.isObstacleFence(cell), |(form, at)| form.isFence[at])
    }
    #[inline(always)]
    pub fn isObstacleTransparent(&self, cell: Cell) -> bool {
        self.form(cell).map_or_else(|| self.cells.isObstacleTransparent(cell), |(form, at)| form.isTransparent[at])
    }
    #[inline]
    pub fn isObstaclePresent(&self, cell: Cell, objID: ObjectID) -> bool {
        objID != ObjectID::INVALID_ID && self.getType(cell) == CELL_OBSTACLE && self.getObstacleID(cell) == objID
    }
    /// Pathfinder::validMovementPosition
    pub fn validMovementPosition(&self, isCrusher: bool, acceptableSurfaces: u32, toCell: Option<Cell>, ignore: ObjectID) -> bool {
        let Some(toCell) = toCell else { return false };
        let form = self.form(toCell);
        let kind = form.map_or_else(|| self.cells.getType(toCell), |(form, at)| form.kind[at]);
        // check if the destination cell is classified as an obstacle, and we happen to be ignoring it
        let isIgnored = || {
            ignore != ObjectID::INVALID_ID
                && kind == CELL_OBSTACLE
                && form.map_or_else(|| self.cells.getObstacleID(toCell), |(form, at)| form.obstacle[at]) == ignore
        };
        let isFence = || form.map_or_else(|| self.cells.isObstacleFence(toCell), |(form, at)| form.isFence[at]);
        validLocomotorSurfacesForCellType(kind) & acceptableSurfaces != 0 || isCrusher && isFence() || isIgnored()
    }
    pub fn isOwnAt(&self, x: i32, y: i32) -> bool {
        self.isOwn(tileAt(self.cells, x, y))
    }
    /// Has he a tile of his own here?
    pub fn isOwn(&self, tile: u32) -> bool {
        self.tiles.get(tile as usize).is_some_and(Option::is_some)
    }
}

/// A player's ground while something is written onto it
struct Own<'a> {
    cells: &'a Cells,
    tiles: &'a mut Tiles,
}
impl Own<'_> {
    fn at(&self, x: i32, y: i32) -> Option<&Form> {
        self.tiles[tileAt(self.cells, x, y) as usize].as_deref()
    }
    /// All tiles on which something writes are his own by then.
    fn at_mut(&mut self, x: i32, y: i32) -> Option<&mut Form> {
        self.tiles[tileAt(self.cells, x, y) as usize].as_mut().map(Arc::make_mut)
    }
}
impl Plane for Own<'_> {
    fn extent(&self) -> IRegion2D {
        self.cells.m_extent
    }
    fn kindAt(&self, x: i32, y: i32) -> u8 {
        self.at(x, y).map_or_else(|| self.cells.getType(self.cells.ground(x, y)), |form| form.kind[placeOf(x, y)])
    }
    fn setKind(&mut self, x: i32, y: i32, kind: u8) {
        let at = placeOf(x, y);
        if let Some(form) = self.at_mut(x, y) {
            form.kind[at] = if form.obstacle[at] != ObjectID::INVALID_ID { CELL_OBSTACLE } else { kind }
        }
    }
    fn setObstacle(&mut self, x: i32, y: i32, who: &Footprint) -> bool {
        let at = placeOf(x, y);
        let Some(form) = self.at_mut(x, y).filter(|form| matches!(form.kind[at], CELL_CLEAR | CELL_IMPASSABLE)) else { return false };
        form.kind[at] = if who.isRubble { CELL_RUBBLE } else { CELL_OBSTACLE };
        form.obstacle[at] = if who.isRubble { ObjectID::INVALID_ID } else { who.id };
        (form.isFence[at], form.isTransparent[at]) = (who.isFence && !who.isRubble, who.isTransparent && !who.isRubble);
        true
    }
    fn removeObstacle(&mut self, x: i32, y: i32, who: ObjectID) -> bool {
        let at = placeOf(x, y);
        let Some(form) = self.at_mut(x, y) else { return false };
        if form.kind[at] == CELL_RUBBLE {
            form.kind[at] = CELL_CLEAR
        }
        if form.obstacle[at] != who {
            return false;
        }
        (form.kind[at], form.obstacle[at]) = (CELL_CLEAR, ObjectID::INVALID_ID);
        (form.isFence[at], form.isTransparent[at]) = (false, false);
        true
    }
    fn isPinched(&self, x: i32, y: i32) -> bool {
        self.at(x, y).map_or_else(|| self.cells.getPinched(self.cells.ground(x, y)), |form| form.pinched[placeOf(x, y)])
    }
    fn setPinched(&mut self, x: i32, y: i32, pinched: bool) {
        if let Some(form) = self.at_mut(x, y) {
            form.pinched[placeOf(x, y)] = pinched
        }
    }
}

/// Something of which these players have come to know where it stands
pub struct Found {
    pub id: ObjectID,
    pub players: Players,
}

impl Knowledge {
    /// A new map: all take it for what it is.
    pub fn begin(&mut self, isOn: bool) {
        *self = Knowledge { isOn, isNew: true, ..Default::default() }
    }
    pub fn isOn(&self) -> bool {
        self.isOn
    }
    pub fn whoSees(&self) -> Players {
        self.everybody
    }
    pub fn viewerOf(&self, player: Option<u8>) -> Viewer {
        player.filter(|player| self.everybody.has(*player)).map_or(Viewer::Nobody, Viewer::Player)
    }
    /// Before something writes into the cells
    pub fn note(&mut self, cells: &Cells, it: &Footprint, insert: bool, isForAll: bool) {
        if !self.isOn {
            return;
        }
        for tile in tilesOf(cells, it) {
            self.before.entry(tile).or_insert_with(|| Arc::new(Form::of(cells, tile)));
        }
        self.events.push(Event { it: it.clone(), insert, isForAll })
    }
    /// The ground as this player takes it to be
    pub fn of<'a>(&'a self, cells: &'a Cells, viewer: Viewer) -> Seen<'a> {
        let tiles = match viewer {
            Viewer::Player(player) => self.tiles.get(player as usize).map_or(&[][..], |tiles| tiles),
            Viewer::Nobody => &[],
        };
        Seen { cells, tiles, high: high(cells) }
    }
    /// The tiles that are his own
    pub fn ownTiles(&self, player: u8) -> impl Iterator<Item = u32> + '_ {
        self.tiles.get(player as usize).into_iter().flatten().enumerate().filter(|(_, form)| form.is_some()).map(|(tile, _)| tile as u32)
    }
    pub fn hasOwn(&self, player: u8) -> bool {
        self.tiles.get(player as usize).is_some_and(|tiles| !tiles.is_empty())
    }
    /// The tiles that are not the same for these two
    pub fn apart(&self, player: u8, other: Viewer) -> Vec<u32> {
        let none = Vec::new();
        let of = |player: u8| self.tiles.get(player as usize).unwrap_or(&none);
        let (his, others) = (of(player), if let Viewer::Player(other) = other { of(other) } else { &none });
        let isSame = |a: Option<&Arc<Form>>, b: Option<&Arc<Form>>| match (a, b) {
            (Some(a), Some(b)) => Arc::ptr_eq(a, b) || a == b,
            (a, b) => a.is_none() && b.is_none(),
        };
        let at = |tiles: &Tiles, tile: usize| tiles.get(tile).and_then(Option::as_ref).cloned();
        (0..his.len().max(others.len())).filter(|tile| !isSame(at(his, *tile).as_ref(), at(others, *tile).as_ref())).map(|tile| tile as u32).collect()
    }
    /// For whoever makes something out of the cells, when he makes it anew
    pub fn takeChanged(&mut self) -> Changed {
        std::mem::take(&mut self.changed)
    }
    /// Does he know that this stands there?
    pub fn knows(&self, player: u8, id: ObjectID) -> bool {
        let isNews = || self.events.iter().any(|event| event.insert && event.it.id == id);
        match self.sites.get(&id) {
            Some(site) => site.of(player).is_some(),
            None => !isNews(),
        }
    }
    /// One of his has walked into something of which he did not know.
    pub fn meet(&mut self, players: Players, id: ObjectID) {
        if let Some(site) = self.sites.get_mut(&id) {
            site.met = site.met | players
        }
    }
    /// Is there anything of which somebody does not know?
    pub fn isSettled(&self) -> bool {
        self.sites.is_empty() && self.events.is_empty()
    }

    /// While nobody is at work: who knows what. `everybody`: all who go by what they see. `whoSees` says who sees such a place, and where a game begins (the third is true) who has known of it all along. Without a frame only of what is new, and where somebody has
    /// walked into something.
    pub fn settle(&mut self, cells: &Cells, frame: Option<u32>, everybody: Players, whoSees: impl Fn(ObjectID, &Footprint, bool) -> Players) -> Vec<Found> {
        let mut found = Vec::new();
        let count = tileAt(cells, cells.m_extent.hi.x, cells.m_extent.hi.y) as usize + 1;
        if self.tiles.iter().any(|tiles| !tiles.is_empty() && tiles.len() != count) {
            self.begin(self.isOn)
        }
        let gone = Players(self.everybody.0 & !everybody.0);
        self.everybody = everybody;
        gone.iter().for_each(|player| self.forgetPlayer(player));
        if self.isSettled() {
            return found;
        }
        let events = std::mem::take(&mut self.events);
        if !events.is_empty() {
            self.spread(cells, events, everybody, &whoSees, &mut found)
        }
        let due = |(id, site): &(&ObjectID, &Site)| !site.met.isEmpty() || frame.is_some_and(|frame| (id.0 as u32).wrapping_add(frame).is_multiple_of(LOOKS));
        let due: Vec<ObjectID> = self.sites.iter().filter(due).map(|(id, _)| *id).collect();
        for id in due {
            let Some(site) = self.sites.get(&id) else { continue };
            let Some(place) = site.now.as_ref().or_else(|| site.others.iter().find_map(|(it, _)| it.as_ref())) else { continue };
            let knows = whoSees(id, place, false) | site.met;
            let players = site.others.iter().fold(Players::NONE, |all, (_, players)| all | *players) & knows & everybody;
            for player in players.iter() {
                self.learn(cells, player, id)
            }
            if let Some(site) = self.sites.get_mut(&id) {
                site.met = Players::NONE
            }
            if !players.isEmpty() {
                found.push(Found { id, players })
            }
        }
        self.sites.retain(|_, site| !site.others.is_empty());
        found
    }
    /// A computer plays for him now, and goes by the truth.
    fn forgetPlayer(&mut self, player: u8) {
        let own: BTreeSet<u32> = self.ownTiles(player).collect();
        if let Some(tiles) = self.tiles.get_mut(player as usize) {
            *tiles = Vec::new()
        }
        self.sites.values_mut().for_each(|site| site.set(player, site.now.clone()));
        self.sites.retain(|_, site| !site.others.is_empty());
        self.changed.forThem.entry(player).or_default().extend(own)
    }
    /// What has happened since the last time, for each player
    fn spread(
        &mut self,
        cells: &Cells,
        events: Vec<Event>,
        everybody: Players,
        whoSees: &impl Fn(ObjectID, &Footprint, bool) -> Players,
        found: &mut Vec<Found>,
    ) {
        let before = std::mem::take(&mut self.before);
        let isNew = std::mem::take(&mut self.isNew);
        let know: Vec<Players> = events.iter().map(|event| if event.isForAll { everybody } else { whoSees(event.it.id, &event.it, isNew) }).collect();
        let reach: Vec<Vec<u32>> = events.iter().map(|event| tilesOf(cells, &event.it)).collect();
        let all: Vec<Vec<u32>> = everybody.iter().map(|player| self.othersThanTrue(cells, player, &know, &reach)).collect();
        for (player, his) in everybody.iter().zip(&all) {
            for tile in his {
                if let Some(form) = before.get(tile) {
                    self.take(cells, player, *tile, || form.clone())
                }
            }
        }
        for ((event, know), reach) in events.into_iter().zip(know).zip(&reach) {
            let id = event.it.id;
            let mut site = self.sites.remove(&id).unwrap_or_else(|| Site { now: (!event.insert).then(|| event.it.clone()), ..Default::default() });
            let was: Vec<Option<Footprint>> = everybody.iter().map(|player| site.of(player).clone()).collect();
            site.now = event.insert.then_some(event.it);
            site.others.clear();
            for ((player, was), his) in everybody.iter().zip(was).zip(&all) {
                if !know.has(player) {
                    site.set(player, was)
                } else if reach.iter().any(|tile| his.binary_search(tile).is_ok()) {
                    self.write(cells, player, was, site.now.as_ref())
                }
            }
            if event.insert && !event.isForAll {
                found.push(Found { id, players: know })
            }
            if !site.others.is_empty() {
                self.sites.insert(id, site);
            }
        }
        let mut truth = BTreeMap::new();
        for (player, his) in everybody.iter().zip(&all) {
            self.forgetSame(cells, player, his, &mut truth)
        }
        let isSame = |(tile, form): &(&u32, &Arc<Form>)| ***form == *truth.entry(**tile).or_insert_with(|| Form::of(cells, **tile));
        self.changed.same = before.iter().filter(isSame).map(|(tile, _)| *tile).collect()
    }
    /// The tiles on which something has written of which this player does not know, or that are his own already, and whatever else has written onto one of them, in their order
    fn othersThanTrue(&self, cells: &Cells, player: u8, know: &[Players], reach: &[Vec<u32>]) -> Vec<u32> {
        let seen = self.of(cells, Viewer::Player(player));
        let mut is = vec![false; tileAt(cells, cells.m_extent.hi.x, cells.m_extent.hi.y) as usize + 1];
        let mut left: Vec<&Vec<u32>> = Vec::new();
        for (know, reach) in know.iter().zip(reach) {
            if !know.has(player) || reach.iter().any(|tile| seen.isOwn(*tile)) {
                reach.iter().for_each(|tile| is[*tile as usize] = true)
            } else {
                left.push(reach)
            }
        }
        loop {
            let count = left.len();
            left.retain(|reach| {
                let touches = reach.iter().any(|tile| is[*tile as usize]);
                if touches {
                    reach.iter().for_each(|tile| is[*tile as usize] = true)
                }
                !touches
            });
            if left.len() == count {
                break;
            }
        }
        (0..is.len() as u32).filter(|tile| is[*tile as usize]).collect()
    }
    /// One tile becomes his own, if it is not.
    fn take(&mut self, cells: &Cells, player: u8, tile: u32, form: impl FnOnce() -> Arc<Form>) {
        if self.tiles.len() <= player as usize {
            self.tiles.resize(player as usize + 1, Vec::new())
        }
        let tiles = &mut self.tiles[player as usize];
        if tiles.is_empty() {
            tiles.resize(tileAt(cells, cells.m_extent.hi.x, cells.m_extent.hi.y) as usize + 1, None)
        }
        tiles[tile as usize].get_or_insert_with(form);
    }
    /// For him this stands there now, and not that.
    fn write(&mut self, cells: &Cells, player: u8, was: Option<Footprint>, now: Option<&Footprint>) {
        if was.as_ref() == now {
            return;
        }
        for (it, insert) in was.iter().map(|it| (it, false)).chain(now.map(|it| (it, true))) {
            let on = tilesOf(cells, it);
            on.iter().for_each(|tile| self.take(cells, player, *tile, || Arc::new(Form::of(cells, *tile))));
            it.put(&mut Own { cells, tiles: &mut self.tiles[player as usize] }, insert);
            self.changed.forThem.entry(player).or_default().extend(on)
        }
    }
    /// He comes to know of it.
    fn learn(&mut self, cells: &Cells, player: u8, id: ObjectID) {
        let Some(mut site) = self.sites.remove(&id) else { return };
        let (was, now) = (site.of(player).clone(), site.now.clone());
        let mut on: Vec<u32> = was.iter().chain(&now).flat_map(|it| tilesOf(cells, it)).collect();
        on.sort_unstable();
        on.dedup();
        self.write(cells, player, was, now.as_ref());
        site.set(player, now);
        self.sites.insert(id, site);
        self.forgetSame(cells, player, &on, &mut BTreeMap::new())
    }
    /// Those of these tiles that are for him what they are for all
    fn forgetSame(&mut self, cells: &Cells, player: u8, on: &[u32], truth: &mut BTreeMap<u32, Form>) {
        let Some(tiles) = self.tiles.get_mut(player as usize).filter(|tiles| !tiles.is_empty()) else { return };
        for tile in on {
            if tiles[*tile as usize].as_ref().is_some_and(|form| **form == *truth.entry(*tile).or_insert_with(|| Form::of(cells, *tile))) {
                tiles[*tile as usize] = None
            }
        }
        if tiles.iter().all(Option::is_none) {
            *tiles = Vec::new()
        }
    }
}

/// Each form once, by what it is: so the bytes do not say who has one together with whom.
#[derive(Default)]
struct Forms<'a> {
    all: Vec<&'a Form>,
    bySum: BTreeMap<u64, Vec<u32>>,
    /// Those that have been met before, by where they are
    met: BTreeMap<*const Form, u32>,
}
impl<'a> Forms<'a> {
    fn number(&mut self, form: &'a Arc<Form>) -> u32 {
        if let Some(number) = self.met.get(&Arc::as_ptr(form)) {
            return *number;
        }
        let mut bytes = Vec::new();
        form.put(&mut bytes);
        let same = self.bySum.entry(xfer::sum(&bytes)).or_default();
        let number = same.iter().copied().find(|at| self.all[*at as usize] == &**form).unwrap_or_else(|| {
            same.push(self.all.len() as u32);
            self.all.push(form);
            self.all.len() as u32 - 1
        });
        self.met.insert(Arc::as_ptr(form), number);
        number
    }
}
impl State for Knowledge {
    fn put(&self, to: &mut Vec<u8>) {
        let mut forms = Forms::default();
        let before: Vec<(u32, u32)> = self.before.iter().map(|(tile, form)| (*tile, forms.number(form))).collect();
        let mut tiles: Vec<(u32, Vec<(u32, u32)>)> = Vec::new();
        for his in &self.tiles {
            let own = his.iter().enumerate().filter_map(|(tile, form)| Some((tile as u32, forms.number(form.as_ref()?))));
            tiles.push((his.len() as u32, own.collect()))
        }
        self.isOn.put(to);
        self.everybody.put(to);
        self.sites.put(to);
        self.isNew.put(to);
        self.events.put(to);
        (forms.all.len() as u32).put(to);
        forms.all.iter().for_each(|form| form.put(to));
        before.put(to);
        tiles.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        *self = Knowledge::default();
        self.isOn.take(from)?;
        self.everybody.take(from)?;
        self.sites.take(from)?;
        self.isNew.take(from)?;
        self.events.take(from)?;
        let (mut forms, mut before, mut tiles) = (Vec::<Form>::new(), Vec::<(u32, u32)>::new(), Vec::<(u32, Vec<(u32, u32)>)>::new());
        forms.take(from)?;
        before.take(from)?;
        tiles.take(from)?;
        let forms: Vec<Arc<Form>> = forms.into_iter().map(Arc::new).collect();
        // It may come from anybody. What does not fit the map goes with the next `settle`.
        let all = self
            .sites
            .values()
            .flat_map(|site| site.others.iter().map(|(it, _)| it).chain([&site.now]))
            .flatten()
            .chain(self.events.iter().map(|event| &event.it));
        if !all.into_iter().all(Footprint::isOne) || tiles.iter().any(|(count, _)| *count > MOST_TILES) {
            return Err(xfer::Error("no building is like this"));
        }
        let form = |number: u32| forms.get(number as usize).cloned().ok_or(xfer::Error("a form that is not there"));
        for (tile, number) in before {
            self.before.insert(tile, form(number)?);
        }
        for (count, own) in tiles {
            let mut his: Tiles = vec![None; count as usize];
            for (tile, number) in own {
                *his.get_mut(tile as usize).ok_or(xfer::Error("a tile that is not there"))? = Some(form(number)?)
            }
            self.tiles.push(his)
        }
        Ok(())
    }
}
