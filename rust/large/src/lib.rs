//! Large battles: how thousands of units find their ways and keep clear of each other. It is ours and no translation: docs/large-battles.md says how it works and why, and src/engine/large*.ts is the same in TypeScript.
//!
//! - **The ground** (`ground.rs`, `tile.rs`, `gates.rs`): for each kind of mover what a step onto each cell costs, cut into tiles with gates between them. **The way** (`trace.rs`, `taut.rs`, `way.rs`) is read off it, and followed (`follow.rs`).
//! - **Groups** (`group.rs`): a place for each, and who attacks from where. `flow.rs` counts who goes through which gate.
//! - **The crowd** (`crowd.rs`): who stands where, and how somebody gets past him.
//!
//! In a turn all of it is only read, by all threads at once. The ground is made anew between the batches, where the path finder's cells have changed: before all think, and before those who wait get their ways.
//! Nothing of it has any effect in a game by the original's rules.

mod crowd;
mod flow;
mod follow;
mod gates;
mod ground;
mod group;
mod paged;
mod taut;
#[cfg(test)]
mod tests;
mod tile;
mod trace;
mod way;

use crowd::Crowd;
use enums::*;
use flow::{AllWaits, Flow};
use ground::{Asked, Kind, LargeMap, News};
use math::basetype::Coord3D;
use object::*;
use partition::PartitionManager;
use paths::{Footprint, Found, Pathfinder, Viewer, Who, isHiding};
use std::collections::BTreeSet;
use std::sync::Arc;
use threads::Threads;
use way::Attack;
use world::{One, World};
use xfer::State;

/// What there is once of large battles
#[derive(Default)]
pub struct Large {
    /// It goes up when the ground changes: what a ground or a path was made with.
    stamp: u32,
    flows: Vec<Flow>,
    lastFlow: u32,
    /// Debris that has come lately and not been forgotten yet, in halves of a piece
    debris: u32,
    /// The grounds that there are, with their versions. They say all that `map` is made of, beside the cells.
    kinds: Vec<(Kind, u32)>,
    /// The same for players who go by what they see
    asked: Vec<Asked>,
    // What can be worked out again
    map: LargeMap,
    /// Of each flow, for this frame
    waits: Vec<AllWaits>,
    /// Kinds of movers whose ground somebody has asked for, and there was none
    wanted: Vec<Kind>,
    crowd: Crowd,
    threads: Option<Arc<Threads>>,
}
impl One for Large {
    const NUMBER: usize = ones::LARGE;
}
impl State for Large {
    fn put(&self, to: &mut Vec<u8>) {
        (self.stamp, self.lastFlow).put(to);
        self.debris.put(to);
        self.flows.put(to);
        self.kinds.put(to);
        self.asked.put(to);
        self.wanted.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        *self = Large { threads: self.threads.take(), ..Default::default() };
        let mut numbers = (0u32, 0u32);
        numbers.take(from)?;
        (self.stamp, self.lastFlow) = numbers;
        self.debris.take(from)?;
        self.flows.take(from)?;
        self.kinds.take(from)?;
        self.asked.take(from)?;
        self.wanted.take(from)
    }
    fn retime(&mut self, _: xfer::Unit, to: xfer::Retime) {
        self.flows.retime(xfer::Unit::Nothing, to);
        self.crowd.forget();
        self.forgetWaits()
    }
}

impl Large {
    /// For whoever measures: where the memory is
    pub fn room(&self) -> Vec<(&'static str, usize)> {
        self.map.room()
    }
    /// The kinds of these units that have no ground yet. And it is noted which of them their players have.
    fn missing(&mut self, w: &Now, units: impl Iterator<Item = Obj>) -> Vec<Kind> {
        let hasOutside = way::hasOutside(w.the::<Pathfinder>());
        let mut all: Vec<Kind> = Vec::new();
        for unit in units {
            let who = group::whoOf(w, unit);
            let kind = Kind::of(&who, hasOutside);
            if !isOnGround(kind) {
                continue;
            }
            if !self.kinds.iter().any(|(other, _)| *other == kind) && !all.contains(&kind) {
                all.push(kind)
            }
            if let Viewer::Player(player) = who.viewer
                && !self.asked.iter().any(|(asked, _)| *asked == (player, kind))
            {
                self.asked.push(((player, kind), 0))
            }
        }
        all
    }
    /// Makes the grounds anew where the cells are others, and those that are wanted and not there yet.
    fn renew(&mut self, w: &mut Now, wanted: &[Kind]) {
        let Some(threads) = self.threads.clone() else { return };
        let pf = w.the_mut::<Pathfinder>();
        let (mut touched, known) = (pf.m_cells.takeChanged(), pf.m_known.takeChanged());
        // Whoever has taken over a state has none, and makes those that there were.
        let isFirst = self.map.count() == 0;
        let isAfterLoading = isFirst && !self.kinds.is_empty();
        let before = std::mem::take(&mut self.kinds);
        let mut all: Vec<Kind> = before.iter().map(|(kind, _)| *kind).chain(self.wanted.drain(..)).collect();
        all.extend(wanted);
        let isSite = |id| w.findObjectByID(id).is_some_and(|it| w[it].m_constructionPercent == 0.0);
        let news = News { touched: &mut touched, wanted: &all, asked: &self.asked, known };
        let hasChanged = self.map.renew(w.the::<Pathfinder>(), &threads, news, self.stamp + 1, isSite);
        if isAfterLoading {
            self.map.setVersions(&before)
        } else {
            self.stamp += hasChanged as u32
        }
        (self.kinds, self.asked) = (self.map.kinds(), self.map.asked());
        if isFirst {
            // While somebody waits for the game to begin anyway. Else the first orders across the map would wait for all tiles on their way: fifty milliseconds and more.
            self.map.prepare(&threads, usize::MAX)
        }
        w.the_mut::<Pathfinder>().m_cells.giveBack(touched);
        if hasChanged {
            self.forgetWaits()
        }
    }
    /// Once in ten seconds: of whom nobody is left, and who has come to know all that stands, needs no ground of his own.
    fn forgetAsked(&mut self, w: &Now) {
        let hasOutside = way::hasOutside(w.the::<Pathfinder>());
        let mut are: BTreeSet<(u8, Kind)> = BTreeSet::new();
        for unit in w.all::<Object>().filter(|it| w[*it].m_ai.is_some()) {
            let who = group::whoOf(w, unit);
            if let Viewer::Player(player) = who.viewer {
                are.insert((player, Kind::of(&who, hasOutside)));
            }
        }
        let known = &w.the::<Pathfinder>().m_known;
        self.map.keepViews(|player, kind| are.contains(&(player, kind)), |player| known.hasOwn(player));
        self.asked = self.map.asked()
    }
    fn forgetWaits(&mut self) {
        self.waits = self.flows.iter().map(|_| AllWaits::new(self.map.count())).collect()
    }
}
/// Who flies has no ground that could be made for him.
fn isOnGround(kind: Kind) -> bool {
    kind.surfaces & !(LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 as u32) != 0
}
/// Who knows of what has come and gone, and of what his units see or have walked into now. Whoever comes to know of a building asks for another way where his leads through it.
fn settle(w: &mut Now, looks: bool) {
    let pf = w.the::<Pathfinder>();
    if !pf.m_known.isOn() || !pf.m_isMapReady {
        return;
    }
    let list = w.the::<PlayerList>();
    let sees = |player: &u8| {
        let it = list.getNthPlayer(*player);
        goesByWhatItSees(w, it) && !w[it].isPlayerObserver()
    };
    let everybody = (0..list.getPlayerCount() as u8).filter(sees).fold(Players::NONE, |all, player| all | Players::of(player));
    let frame = w.getFrame();
    let found =
        w.with(|pf: &mut Pathfinder, w| pf.m_known.settle(&pf.m_cells, looks.then_some(frame), everybody, |id, place, isBegin| whoSees(w, id, place, isBegin)));
    for Found { id, players } in found.into_iter().filter(|_| frame > 0) {
        if let Some(building) = w.findObjectByID(id) {
            paths::lookForOtherWays(w, building, |player| player.is_some_and(|player| players.has(player)))
        }
    }
}
/// Who sees that this stands there, or that it does not any more. `isBegin`: a game has just begun or has been loaded, and then also who has known of it all along.
fn whoSees(w: &W, id: ObjectID, place: &Footprint, isBegin: bool) -> Players {
    let (list, p) = (w.the::<PlayerList>(), w.the::<PartitionManager>());
    let Some(it) = w.findObjectByID(id).filter(|it| p.isRegistered(*it)) else {
        return p.whoSeesPlace(&place.pos, place.isBox, (place.halfX, place.halfY), place.angle);
    };
    let Some(owner) = Object::getPlayerIndex(w, it) else { return list.everybody() };
    let mut all = list.m_allies[owner as usize] | Players::of(owner);
    if isBegin {
        // What stands on the map from the beginning everybody knows.
        let isNobodys = |player: &u8| list.getRelationship(*player, owner) == Relationship::NEUTRAL;
        all = list.everybody().iter().filter(isNobodys).fold(all, |all, player| all | Players::of(player))
    }
    if isHiding(&w[it]) {
        return all;
    }
    let (now, ever) = p.whoHasSeen(it, &w[it]);
    all | now | if isBegin { ever } else { Players::NONE }
}
/// While nobody else is at work: the ground as it is now, for these units
fn renewNow(w: &mut Now, units: &[Obj]) {
    settle(w, false);
    w.with(|large: &mut Large, w| {
        let wanted = large.missing(w, units.iter().copied());
        large.renew(w, &wanted)
    })
}
/// Before those who wait get their ways
fn renewBetween(w: &mut World) {
    renewAll(w, false)
}
/// Between two batches. `isBegin`: before all think, and nobody gets a way yet
fn renewAll(w: &mut World, isBegin: bool) {
    let pf = w.the::<Pathfinder>();
    if w.isExact() || !pf.m_isMapReady {
        return;
    }
    // Macro mode: once a second, and when somebody waits for a ground that is not there.
    if w.isMacro() && !w.frame.is_multiple_of(w.steps()) && pf.m_queuedPathfindRequests.is_empty() && w.the::<Large>().map.count() > 0 {
        return;
    }
    let threads = w.threads.clone();
    w.now_nobody(|w| {
        settle(w, isBegin);
        w.with(|large: &mut Large, w| {
            large.threads = Some(threads);
            // In macro mode only those on which somebody goes.
            let isFirst = large.map.count() == 0 && large.kinds.is_empty() && !w.isMacro();
            let mut wanted = if isFirst { kindsOfTemplates(w) } else { Vec::new() };
            let pf = w.the::<Pathfinder>();
            let next = if isBegin { 0 } else { pf.waysInStep(w.steps()) as usize };
            let waiting = pf.m_queuedPathfindRequests.iter().take(next).filter_map(|id| w.findObjectByID(*id));
            wanted.extend(large.missing(w, waiting));
            large.renew(w, &wanted)
        })
    })
}
/// On each thread, some half a millisecond. When which tile is worked out makes no difference to anybody.
const TILES_PER_FRAME: usize = 8;
/// Before all think
fn beginFrame(w: &mut World) {
    if w.isExact() {
        return;
    }
    renewAll(w, true);
    let (frame, steps) = (w.frame, w.steps());
    if frame % (10 * steps) == 0 && !w.the::<Large>().asked.is_empty() {
        w.now_nobody(|w| w.with(|large: &mut Large, w| large.forgetAsked(w)))
    }
    // Once in ten seconds: an order that nobody has any more counts nothing.
    if frame % (10 * steps) == 0 && !w.the::<Large>().flows.is_empty() {
        let mut used: Vec<u32> = w.all::<Object>().filter_map(|it| w[w[it].m_ai?].m_largeOrder.as_ref().map(|order| order.flow)).collect();
        used.sort_unstable();
        w.the_mut::<Large>().flows.retain(|flow| used.binary_search(&flow.number).is_ok())
    }
    let threads = w.threads.clone();
    w.with(|large: &mut Large, w| {
        large.forgetWaits();
        large.map.forget();
        // Ahead, so that no order has to wait. In macro mode nobody minds.
        if !w.isMacro() {
            large.map.prepare(&threads, TILES_PER_FRAME * threads.count())
        }
        large.crowd.fill(w, &threads);
        large.debris = if large.crowd.count() > NO_DEBRIS_FROM { 2 * DEBRIS_AT_ONCE } else { large.debris.saturating_sub(2 * DEBRIS_IN_A_SECOND / steps) }
    })
}
/// Hundreds can die in a second, and each leaves several pieces that fly and roll. So many may come at once, and so many more in each second.
const DEBRIS_AT_ONCE: u32 = 200;
const DEBRIS_IN_A_SECOND: u32 = 90;
/// Where more units than this are on the ground there is none at all.
const NO_DEBRIS_FROM: usize = 2000;
fn hasRoomForDebris(w: &mut Now) -> bool {
    if w.isMacro() {
        return false;
    }
    if w.repairs() < 6 {
        return true;
    }
    let large = w.the_mut::<Large>();
    let has = large.debris + 2 <= 2 * DEBRIS_AT_ONCE;
    large.debris += if has { 2 } else { 0 };
    has
}
/// The grounds of all that can be built and moves on the ground are made at the start of a game, so that no order has to wait for them.
fn kindsOfTemplates(w: &W) -> Vec<Kind> {
    let rules = rules(w);
    let mut all = Vec::new();
    for (_, template) in rules.TheThingFactory.iter() {
        let is = |kind| template.m_kindof.test(kind);
        if !template.isBuildableItem() || is(KindOfType::KINDOF_AIRCRAFT) || !is(KindOfType::KINDOF_VEHICLE) && !is(KindOfType::KINDOF_INFANTRY) {
            continue;
        }
        let surfaces = surfacesOf(rules, template);
        let isAirborne = surfaces & LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 as u32 != 0;
        let radius = paths::Room::of(template.m_geometryInfo.m_boundingCircleRadius).radius;
        let kind = Kind { surfaces, isCrusher: template.m_crusherLevel > 0, radius, isInside: false };
        if surfaces != 0 && !isAirborne && !all.contains(&kind) {
            all.push(kind)
        }
    }
    all
}

/// Of all the locomotors with which it begins
fn surfacesOf(rules: &Rules, template: &ThingTemplate) -> u32 {
    let Some(ai) = template.friend_getAIModuleInfo(rules) else { return 0 };
    let locomotors = rules.moduleDatas.get::<AIUpdateModuleData>(ai).getLocomotorSet(LocomotorSetType::LOCOMOTORSET_NORMAL);
    locomotors.into_iter().flatten().filter(|it| it.is_some()).fold(0, |all, it| all | rules.TheLocomotorStore[*it].m_surfaces)
}

/// A new order to many counts who goes where.
fn newFlow(w: &mut Now) -> u32 {
    let large = w.the_mut::<Large>();
    large.lastFlow += 1;
    large.flows.push(Flow { number: large.lastFlow, ..Default::default() });
    large.waits.push(AllWaits::new(large.map.count()));
    large.lastFlow
}

// ---- what others call

/// Pathfinder::findPath and findClosestPath. None: it is a way for the original's search.
fn findPath(w: &mut W, set: Mine<LocomotorSet>, from: &Coord3D, to: &Coord3D, lazy: Real) -> Option<Option<Path>> {
    let me = w.me();
    let ai = w[me].m_ai.map(|ai| w.mine(ai))?;
    let who = Who::of(w, me.idx()).with(&w[set]);
    let order = w[ai].m_largeOrder.clone();
    let found = match way::Mover::of(w, &who) {
        Some(mover) => mover.findPath(from, to, order.as_ref(), lazy as f64),
        None => {
            wantGround(w, set);
            return None;
        }
    };
    let found = found?;
    if let Some((gates, version)) = found.counted
        && let Some(order) = &mut w[ai].m_largeOrder
    {
        order.countedIn = version;
        let (flow, kind, viewer) = (order.flow, way::kindOf(w, &who), who.viewer);
        if flow != 0 && !gates.is_empty() {
            w.then(rank::COUNT, me.idx(), move |w| count(w, flow, (kind, viewer), version, &gates))
        }
    }
    Some(Some(found.path))
}
fn count(w: &mut Now, flow: u32, (kind, viewer): (Kind, Viewer), version: u32, gates: &[u32]) {
    let frame = w.getFrame();
    let large = w.the_mut::<Large>();
    let Some(at) = large.map.find(kind, viewer).filter(|(_, now)| *now == version).map(|(at, _)| at) else { return };
    if let Some(i) = large.flows.iter().position(|it| it.number == flow) {
        large.flows[i].add(large.map.at(at).crowd.kind, version, gates, frame)
    }
}
/// Nobody like him was there before. He goes the original's way, and the next one will find his ground.
fn wantGround(w: &mut W, set: Mine<LocomotorSet>) {
    let me = w.me().idx();
    let kind = way::kindOf(w, &Who::of(w, me).with(&w[set]));
    w.then(rank::COUNT, me, move |w| {
        let large = w.the_mut::<Large>();
        if isOnGround(kind) && large.map.find(kind, Viewer::Nobody).is_none() && !large.wanted.contains(&kind) {
            large.wanted.push(kind)
        }
    })
}
fn findAttackPath(w: &mut W, set: Mine<LocomotorSet>, from: &Coord3D, victim: Option<Obj>, victimPos: &Coord3D, weapon: Idx<Weapon>) -> Option<LargeAttackWay> {
    let me = w.me();
    let who = Who::of(w, me.idx()).with(&w[set]);
    let order = w[me].m_ai.and_then(|ai| w[w.mine(ai)].m_largeOrder.clone());
    let Some(mover) = way::Mover::of(w, &who) else {
        wantGround(w, set);
        return None;
    };
    Some(match mover.findAttackPath(from, victim, victimPos, weapon, order.as_ref()) {
        Some(Attack::Way(path)) => LargeAttackWay::Way(path),
        Some(Attack::Stays) => LargeAttackWay::Stays,
        None => LargeAttackWay::NoWay,
    })
}

/// Does a way lead this unit from the one place to the other, as far as its player knows, or as near to it as a step or two? Whoever stands where it is closed, as in the house that he leaves, comes out first: `Mover::startCell`. None: there is no such ground.
fn areTogether(w: &W, unit: Obj, surfaces: u32, from: &Coord3D, to: &Coord3D) -> Option<bool> {
    const NEAR: i32 = 2;
    let who = Who::of(w, unit).on(surfaces);
    let mover = way::Mover::of(w, &who)?;
    let cellAt = |pos: &Coord3D| mover.cellAt(if *pos == mover.pos { mover.layer } else { TerrainLogic_getLayerForDestination(w, pos) }, pos);
    Some(mover.search(|search| {
        // Where no way leads out of a tile it is the tile itself.
        let partOf = |cell: u32| (search.partOf(cell), search.partOf(cell).is_none().then(|| mover.shape.tileOf(cell).0));
        let (begin, end) = (cellAt(from), search.nearestWhere(cellAt(to), NEAR, |cell, _| search.isOpen(cell)).map(partOf));
        let isOfEnd = |cell| end == Some(partOf(cell));
        if search.isOpen(begin) {
            isOfEnd(begin)
        } else {
            end.is_some() && search.nearestWhere(begin, way::OUT, |cell, _| search.isOpen(cell) && isOfEnd(cell)).is_some()
        }
    }))
}

/// How far the middles of two such units have to be from each other, side by side or one behind the other
fn roomFor(w: &W, it: Obj) -> Real {
    let long = 2.0 * w[it].m_geometryInfo.m_majorRadius;
    if Object::isKindOf(w, it, KindOfType::KINDOF_INFANTRY) { SHOULDER * long } else { long + 2.0 * MARGIN }
}
/// So much of their size keeps two soldiers apart. In the original they walk through each other, and thousands would stand in one place.
const SHOULDER: Real = 0.6;
/// What a unit keeps between itself and the others
const MARGIN: Real = 1.5;

/// Puts the functions that other areas call into their slots.
pub fn fill() {
    use slots::*;
    Large_beginFrame.fill(beginFrame);
    Large_beforeWays.fill(renewBetween);
    Large_findPath.fill(findPath);
    Large_isWay.fill(way::isLargeWay);
    Large_findAttackPath.fill(findAttackPath);
    Large_pointOnPath.fill(follow::pointOnPath);
    Large_areTogether.fill(areTogether);
    Large_hasRoomForDebris.fill(hasRoomForDebris);
    Large_groupPlaces.fill(group::groupPlaces);
    Large_placeAttackers.fill(group::placeAttackers);
    Large_takeCellsExamined.fill(|| trace::withDesk(|desk| std::mem::take(&mut desk.work)));
    Crowd_steer.fill(crowd::steer);
    Crowd_placeAside.fill(crowd::placeAside);
    Crowd_isAside.fill(crowd::isAside);
    Crowd_isBarred.fill(crowd::isBarred);
    Crowd_isPlaceFull.fill(crowd::isPlaceFull);
    Crowd_settleDown.fill(crowd::settleDown)
}
