/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: ScriptConditions.cpp: what a script can ask. Which condition has which function stands in templates.rs. `c` is the condition, `p` its parameters.
//!
//! What a condition has found out is kept with it where the original does so, until somebody comes, dies or walks into an area: a thousand scripts ask each frame how many of something a player has.

use crate::buttons::*;
use crate::engine::*;
use crate::party::*;
use crate::scripts::*;
use bitflags::{KindOfMaskType, ObjectStatusMaskType};
use computer::PlayerPlayerAI;
use economy::SupplyWarehouseDockUpdate;
use enums::*;
use ground::TerrainLogic;
use math::basetype::{Coord3D, RTS};
use math::real::toInt;
use object::*;
use players::*;
use std::collections::BTreeMap;
use std::sync::Arc;
use teams::*;
use text::AsciiString;
use world::{Idx, Now, W};

// ---- Whom and what a parameter means. Actions take these too. ----

pub(crate) fn playerOf(w: &mut Now, p: &Parameter) -> Option<Idx<Player>> {
    ScriptEngine::getPlayerFromAsciiString(w, p.getString())
}
pub(crate) fn teamOf(w: &W, p: &Parameter) -> Option<Idx<Team>> {
    ScriptEngine::getTeamNamed(w, p.getString())
}
pub(crate) fn unitOf(w: &W, p: &Parameter) -> Option<Obj> {
    engine(w).getUnitNamed(p.getString())
}
pub(crate) fn areaNamed(w: &mut Now, name: &AsciiString) -> Option<PolygonTriggerRef> {
    let name = ScriptEngine::qualifiedAreaName(w, name)?;
    w.the::<TerrainLogic>().getTriggerAreaByName(&name)
}
pub(crate) fn areaOf(w: &mut Now, p: &Parameter) -> Option<PolygonTriggerRef> {
    areaNamed(w, p.getString())
}
/// Where its middle is, and how far it reaches from there
pub(crate) fn areaAround(w: &W, area: PolygonTriggerRef) -> (Coord3D, Real) {
    let ground = w.the::<TerrainLogic>();
    let area = ground.trigger(area).unwrap();
    let mut center = area.getCenterPoint();
    center.z = ground.getGroundHeight(center.x, center.y);
    (center, area.getRadius())
}
/// The kinds of things of this name: a list that a script has made, or one alone.
pub(crate) fn typesNamed(w: &W, name: &AsciiString) -> Vec<AsciiString> {
    match engine(w).getObjectTypes(name) {
        Some(list) => list.m_objectTypes.clone(),
        None if name.is_empty() => Vec::new(),
        None => vec![name.clone()],
    }
}
pub(crate) fn findTemplate(w: &W, name: &[u8]) -> Option<ThingTemplateRef> {
    let rules = rules(w);
    Some(rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name)?)).filter(|it| it.is_some())
}
/// Those of them that there are
pub(crate) fn templatesNamed(w: &W, name: &AsciiString) -> Vec<ThingTemplateRef> {
    typesNamed(w, name).iter().filter_map(|name| findTemplate(w, name)).collect()
}
/// prepForPlayerCounting
fn templatesOf(w: &W, p: &Parameter) -> Vec<ThingTemplateRef> {
    templatesNamed(w, p.getString())
}
/// The kinds of things that one parameter of a condition names
#[derive(Debug)]
pub struct KindsNamed {
    all: Vec<ThingTemplateRef>,
    /// A bit for each template that is like one of them. None where one of them flies to hit, which nobody counts beforehand
    like: Option<Box<[u64]>>,
    /// It is the name of a list, and no thing has it.
    isList: bool,
}
/// They are asked for again and again, and looked up once, until a script changes a list.
#[derive(Clone, Default, Debug)]
pub struct KindsAsked {
    /// ScriptEngine::m_listsChanged, as it was then
    since: u32,
    byCondition: Vec<Option<Arc<KindsNamed>>>,
    /// All computer players have the same scripts.
    byName: BTreeMap<AsciiString, Arc<KindsNamed>>,
    /// The same for conditions that ask for the name alone
    exactly: BTreeMap<AsciiString, Arc<KindsExactly>>,
    exactlyBy: Vec<Option<Arc<KindsExactly>>>,
}
/// A bit for each template that has one of these names
#[derive(Debug)]
struct KindsExactly {
    named: Box<[u64]>,
    /// One of them flies to hit, and nobody keeps a list of these.
    flies: bool,
}
impl KindsExactly {
    fn has(&self, template: ThingTemplateRef) -> bool {
        self.named[template.index() >> 6] >> (template.index() & 63) & 1 != 0
    }
    /// Has he one, alive or dead? Nobody goes over thousands of things for a kind of which a player has none.
    fn mayHave(&self, w: &W, player: Idx<Player>) -> bool {
        self.flies || belongings(w, player).is_none_or(|his| his.kinds.iter().any(|kind| self.has(kind.template)))
    }
}
fn kindsAsked<'a>(w: &'a mut Now<'_>) -> &'a mut KindsAsked {
    let it = w.the_mut::<ScriptEngine>();
    if it.m_kindsAsked.since != it.m_listsChanged {
        it.m_kindsAsked = KindsAsked { since: it.m_listsChanged, ..Default::default() }
    }
    &mut it.m_kindsAsked
}
/// The things that have a name which this parameter means
fn exactlyFor(w: &mut Now, c: &Condition, p: &Parameter) -> Arc<KindsExactly> {
    let at = c.number as usize;
    if let Some(Some(known)) = kindsAsked(w).exactlyBy.get(at) {
        return known.clone();
    }
    let found = kindsAsked(w).exactly.get(p.getString()).cloned().unwrap_or_else(|| {
        let (types, all) = (typesNamed(w, p.getString()), &rules(w).TheThingFactory);
        let mut kinds = KindsExactly { named: vec![0; all.room().div_ceil(64)].into(), flies: false };
        for (template, thing) in all.iter().filter(|(_, thing)| types.contains(&thing.m_nameString)) {
            kinds.named[template.index() >> 6] |= 1 << (template.index() & 63);
            kinds.flies |= thing.isKindOf(KindOfType::KINDOF_PROJECTILE)
        }
        Arc::new(kinds)
    });
    let known = kindsAsked(w);
    known.exactly.insert(p.getString().clone(), found.clone());
    if known.exactlyBy.len() <= at {
        known.exactlyBy.resize(at + 1, None)
    }
    known.exactlyBy[at] = Some(found.clone());
    found
}
fn templatesFor(w: &mut Now, c: &Condition, p: &Parameter) -> Arc<KindsNamed> {
    let at = c.number as usize;
    if let Some(Some(known)) = kindsAsked(w).byCondition.get(at) {
        return known.clone();
    }
    let it = w.the_mut::<ScriptEngine>();
    let named = it.m_kindsAsked.byName.get(p.getString()).cloned().unwrap_or_else(|| {
        let all = templatesOf(w, p);
        let flies = all.iter().any(|it| rules(w).TheThingFactory[*it].isKindOf(KindOfType::KINDOF_PROJECTILE));
        let like = (!flies).then(|| rules(w).likeAnyOf(&all));
        let isList = engine(w).getObjectTypes(p.getString()).is_some() && findTemplate(w, p.getString()).is_none();
        Arc::new(KindsNamed { all, like, isList })
    });
    let known = &mut w.the_mut::<ScriptEngine>().m_kindsAsked;
    known.byName.insert(p.getString().clone(), named.clone());
    if known.byCondition.len() <= at {
        known.byCondition.resize(at + 1, None)
    }
    known.byCondition[at] = Some(named.clone());
    named
}
/// Who is in a team, the newest first
pub(crate) fn members<'w>(w: &'w W, team: Idx<Team>) -> impl Iterator<Item = Obj> + 'w {
    Team::members(w, team)
}
/// PartitionFilterThing: one of them, or what counts as the same, such as a general's own one in another skin
pub(crate) fn isOneOf(w: &W, obj: Obj, types: &[ThingTemplateRef]) -> bool {
    types.iter().any(|it| rules(w).isEquivalentTo(*it, w[obj].m_template))
}
/// Its name alone counts.
pub(crate) fn isNamed(w: &W, obj: Obj, types: &[AsciiString]) -> bool {
    let name = templateName(w, obj);
    types.iter().any(|it| it == name)
}

/// The switch over Parameter::LESS_THAN to NOT_EQUAL that eleven conditions of the C++ have.
pub(crate) fn compare<T: PartialOrd>(a: T, comparison: &Parameter, b: T) -> bool {
    compareBy(a, comparison.getInt(), b)
}
pub(crate) fn compareBy<T: PartialOrd>(a: T, comparison: i32, b: T) -> bool {
    match comparison {
        Parameter_LESS_THAN => a < b,
        Parameter_LESS_EQUAL => a <= b,
        Parameter_EQUAL => a == b,
        Parameter_GREATER_EQUAL => a >= b,
        Parameter_GREATER => a > b,
        Parameter_NOT_EQUAL => a != b,
        _ => false,
    }
}

// ---- What a condition remembers ----

/// Where it stands in `m_custom`
fn placeOf(w: &W, c: &Condition) -> usize {
    c.number as usize + engine(w).m_member as usize * engine(w).m_scripts.conditions as usize
}
/// What it has found out last, if it has: m_customData is 1 or -1.
fn known(w: &W, c: &Condition) -> Option<bool> {
    match engine(w).m_custom[placeOf(w, c)].0 {
        1 => Some(true),
        -1 => Some(false),
        _ => None,
    }
}
fn knownSince(w: &W, c: &Condition) -> u32 {
    engine(w).m_custom[placeOf(w, c)].1
}
fn keep(w: &mut Now, c: &Condition, holds: bool, since: u32) -> bool {
    let at = placeOf(w, c);
    w.the_mut::<ScriptEngine>().m_custom[at] = (if holds { 1 } else { -1 }, since);
    holds
}
fn keepUntil(w: &mut Now, c: &Condition, until: u32) {
    let at = placeOf(w, c);
    w.the_mut::<ScriptEngine>().m_custom[at].1 = until
}
/// The first game by the rules Original. Optimized asks as Zero Hour does, which has mended what follows.
fn isFirstGame(w: &W) -> bool {
    RTS::GENERALS() && !w.isOptimized()
}
/// The first game does not keep when it was that it has found something out. It asks whether somebody has come or gone in this frame or the last one, and whoever is asked more seldom misses it.
fn hasJustChanged(w: &W) -> bool {
    engine(w).m_frameObjectCountChanged + 1 >= w.getFrame()
}
/// Nobody has come or gone since.
fn ofThisCount(w: &W, c: &Condition) -> Option<bool> {
    known(w, c).filter(|_| if isFirstGame(w) { !hasJustChanged(w) } else { engine(w).m_frameObjectCountChanged == knownSince(w, c) })
}
fn keepForCount(w: &mut Now, c: &Condition, holds: bool) -> bool {
    let since = engine(w).m_frameObjectCountChanged;
    keep(w, c, holds, since)
}
/// Has somebody of these players gone into an area or out of one since the scripts looked last?
fn didEnterOrExit(w: &W, players: &Members) -> bool {
    players.iter().flatten().any(|player| Player::teams(w, *player).any(|team| w[team].m_enteredOrExited))
}
/// The player, or all with whom he plays a mission: for what counts what all have together (party.rs)
type Members = [Option<Idx<Player>>; MOST_MEMBERS];
fn alone(player: Idx<Player>) -> Members {
    let mut players = [None; MOST_MEMBERS];
    players[0] = Some(player);
    players
}
fn objectsOf<'w>(w: &'w W, players: &Members) -> impl Iterator<Item = Obj> + use<'w> {
    (*players).into_iter().flatten().flat_map(move |player| Player::objects(w, player))
}

// ---- Counters, flags, timers: ScriptEngine.cpp has these ----

pub(crate) fn evaluateCounter(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let value = w.the_mut::<ScriptEngine>().counter(&p[0]).value;
    compare(value, &p[1], p[2].getInt())
}
pub(crate) fn evaluateFlag(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    // `ScriptEngine::isShut` asks the same, and so do the next ones.
    let it = w.the_mut::<ScriptEngine>();
    it.flag(&p[0]).value == p[1].getBool() || it.m_uiInteractions.contains(p[0].getString())
}
/// Timers decrement down to -1. One that hasn't been started yet has not run out.
pub(crate) fn evaluateTimer(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let counter = w.the_mut::<ScriptEngine>().counter(&p[0]);
    counter.isCountdownTimer && counter.value < 1
}

// ---- Players ----

pub(crate) fn evaluateAllDestroyed(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    playerOf(w, &p[0]).is_none_or(|player| !Player::hasAnyObjects(w, player))
}
pub(crate) fn evaluateAllBuildFacilitiesDestroyed(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    playerOf(w, &p[0]).is_none_or(|player| !Player::hasAnyBuildFacility(w, player))
}
pub(crate) fn evaluatePlayerHasCredits(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    playerOf(w, &p[2]).is_some_and(|player| {
        let has = together(w, player).iter().flatten().fold(0u32, |sum, player| sum.saturating_add(w[*player].m_money.countMoney()));
        compare(p[0].getInt() as u32, &p[1], has)
    })
}
pub(crate) fn evaluatePlayerHasPower(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    playerOf(w, &p[0]).is_some_and(|player| Energy::isEnough(w, player))
}
pub(crate) fn evaluatePlayerHasNoPower(w: &mut Now, c: &Condition, p: &[Parameter]) -> bool {
    !evaluatePlayerHasPower(w, c, p)
}
pub(crate) fn evaluatePlayerHasComparisonPercentPower(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    playerOf(w, &p[0]).is_some_and(|player| compare(Energy::supplyRatio(w, player), &p[1], p[2].getInt() as Real / 100.0))
}
pub(crate) fn evaluatePlayerHasComparisonValueExcessPower(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    playerOf(w, &p[0]).is_some_and(|player| {
        let energy = &w[player].m_energy;
        compare(energy.getProduction(w.getFrame()).wrapping_sub(energy.getConsumption()), &p[1], p[2].getInt())
    })
}
fn countTogether(w: &W, player: Idx<Player>, kinds: KindOfMaskType) -> i32 {
    together(w, player).iter().flatten().map(|player| Player::countObjects(w, *player, kinds, KindOfMaskType::NONE)).sum()
}
pub(crate) fn evaluatePlayerHasNOrFewerBuildings(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let structure = KindOfMaskType::of([KindOfType::KINDOF_STRUCTURE]);
    playerOf(w, &p[0]).is_some_and(|player| p[1].getInt() >= countTogether(w, player, structure))
}
pub(crate) fn evaluatePlayerHasNOrFewerFactionBuildings(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let factionBuilding = KindOfMaskType::of([KindOfType::KINDOF_MP_COUNT_FOR_VICTORY, KindOfType::KINDOF_STRUCTURE]);
    playerOf(w, &p[0]).is_some_and(|player| p[1].getInt() >= countTogether(w, player, factionBuilding))
}
/// How many a player has of these kinds, without what is still being built
fn countOf(w: &mut Now, player: Idx<Player>, named: &KindsNamed) -> i32 {
    Player::countKinds(w, player);
    match &named.like {
        Some(like) => Player::countLike(w, player, like),
        None => Player::countObjectsByThingTemplate(w, player, &named.all, false, true).into_iter().fold(0, i32::wrapping_add),
    }
}
pub(crate) fn evaluatePlayerUnitCondition(w: &mut Now, c: &Condition, p: &[Parameter]) -> bool {
    if let Some(holds) = ofThisCount(w, c) {
        return holds;
    }
    let Some(player) = playerOf(w, &p[0]) else { return false };
    let templates = templatesFor(w, c, &p[3]);
    let members = together(w, player).into_iter().flatten().filter(|member| !isAskedForSide(w, player, *member, &templates.all)).collect::<Vec<_>>();
    let count = members.into_iter().fold(0i32, |sum, player| sum.wrapping_add(countOf(w, player, &templates)));
    let holds = compare(count, &p[1], p[2].getInt());
    keepForCount(w, c, holds)
}
pub(crate) fn evaluateBuiltByPlayer(w: &mut Now, c: &Condition, p: &[Parameter]) -> bool {
    if let Some(holds) = ofThisCount(w, c) {
        return holds;
    }
    let Some(player) = playerOf(w, &p[1]) else { return false };
    let templates = templatesFor(w, c, &p[0]);
    // A fault of the original: the name of a list is no thing, so that is never true.
    if templates.isList || templates.all.is_empty() {
        return false;
    }
    let holds = countOf(w, player, &templates) != 0;
    keepForCount(w, c, holds)
}
pub(crate) fn evaluatePlayerLostObjectType(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let Some(player) = playerOf(w, &p[0]) else { return false };
    let templates = templatesOf(w, &p[1]);
    if templates.is_empty() {
        return false;
    }
    // Of several who play a mission each with his own army: what goes from one to another is not lost.
    let members = together(w, player).into_iter().flatten();
    let count = members.flat_map(|player| Player::countObjectsByThingTemplate(w, player, &templates, true, true)).fold(0, i32::wrapping_add);
    let key = (w[player].m_playerIndex, p[1].getString().clone());
    // Inactive players should always pretend they have 0 objects.
    let isActive = together(w, player).into_iter().flatten().any(|player| w[player].isPlayerActive());
    let before = w.the_mut::<ScriptEngine>().m_objectCounts.insert(key, count);
    count < before.filter(|_| isActive).unwrap_or(0)
}
/// Of each of them this is asked: has somebody of this player gone in or out, or has somebody come or died?
fn inArea(w: &mut Now, c: &Condition, players: &Members, isOld: bool, count: impl FnOnce(&Now) -> bool) -> bool {
    if let Some(holds) = known(w, c).filter(|_| !isOld && !didEnterOrExit(w, players)) {
        return holds;
    }
    let holds = count(w);
    keepForCount(w, c, holds)
}
fn hasChanged(w: &W, c: &Condition) -> bool {
    if isFirstGame(w) { hasJustChanged(w) } else { engine(w).m_frameObjectCountChanged > knownSince(w, c) }
}
/// Is this a question about my enemy before my own base? When more than eight play that is anybody who is no friend of mine, and not only the one whom I have chosen: then here are all who fight there. Looked up once a second.
fn besiegers(w: &mut Now, c: &Condition, who: &Parameter, area: &Parameter, holds: impl FnOnce(&Now, &[Obj]) -> bool) -> Option<bool> {
    let isMine = [MY_INNER_PERIMETER, MY_OUTER_PERIMETER].iter().any(|name| *area.getString() == **name);
    if !isMine || *who.getString() != *THIS_PLAYER_ENEMY || !isManyPlayers(w) {
        return None;
    }
    let now = w.getFrame();
    if let Some(holds) = known(w, c).filter(|_| now < knownSince(w, c) + stepsPerSecond(w)) {
        return Some(holds);
    }
    let (area, me) = (areaOf(w, area)?, engine(w).m_currentPlayer?);
    let ((middle, radius), all) = (areaAround(w, area), w.the::<PlayerList>().enemiesOf(w[me].m_playerIndex));
    let isThere = |obj: Obj| computer::isInvader(w, me, obj) && Object::isInside(w, obj, area);
    let found = iterateObjectsInRangeOf(w, all, Around::Pos(middle), radius, DistanceCalculationType::FROM_CENTER_2D, isThere);
    let found: Vec<Obj> = found.into_iter().map(|(obj, _)| obj).collect();
    let holds = holds(w, &found);
    Some(keep(w, c, holds, now))
}
pub(crate) fn evaluatePlayerHasUnitTypeInArea(w: &mut Now, c: &Condition, p: &[Parameter]) -> bool {
    let ofType = |w: &Now, all: &[Obj]| {
        let types = typesNamed(w, p[3].getString());
        compare(all.iter().filter(|obj| isNamed(w, **obj, &types)).count() as i32, &p[1], p[2].getInt())
    };
    if let Some(holds) = besiegers(w, c, &p[0], &p[4], ofType) {
        return holds;
    }
    let (Some(area), Some(player)) = (areaOf(w, &p[4]), playerOf(w, &p[0])) else { return false };
    let (isOld, players, types) = (hasChanged(w, c), together(w, player), exactlyFor(w, c, &p[3]));
    inArea(w, c, &players, isOld, |w| {
        // dead objects will not be considered, except crates ... they are "dead" cause they have no body and health, but are a class of object we want to trigger this stuff
        let counts = |obj: &Obj| {
            let isGone = || w[*obj].isEffectivelyDead() || Object::isKindOf(w, *obj, KindOfType::KINDOF_INERT);
            types.has(w[*obj].m_template) && (!isGone() || Object::isKindOf(w, *obj, KindOfType::KINDOF_CRATE)) && Object::isInside(w, *obj, area)
        };
        let has = players.iter().flatten().any(|player| types.mayHave(w, *player));
        compare(if has { objectsOf(w, &players).filter(counts).count() as i32 } else { 0 }, &p[1], p[2].getInt())
    })
}
/// Here the original forgets what it has found out: it counts anew each time.
pub(crate) fn evaluatePlayerHasUnitKindInArea(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(area), Some(player)) = (areaOf(w, &p[4]), playerOf(w, &p[0])) else { return false };
    let kind = KindOfType(p[3].getInt());
    let counts = |obj: &Obj| {
        let isGone = w[*obj].isEffectivelyDead() || Object::isKindOf(w, *obj, KindOfType::KINDOF_INERT);
        !isGone && Object::isKindOf(w, *obj, kind) && Object::isInside(w, *obj, area)
    };
    compare(objectsOf(w, &together(w, player)).filter(counts).count() as i32, &p[1], p[2].getInt())
}
pub(crate) fn evaluateSkirmishValueInArea(w: &mut Now, c: &Condition, p: &[Parameter]) -> bool {
    let ofValue = |w: &Now, all: &[Obj]| compare(all.iter().map(|obj| Object::getTemplate(w, *obj).m_buildCost as i32).sum(), &p[1], p[2].getInt());
    if let Some(holds) = besiegers(w, c, &p[0], &p[3], ofValue) {
        return holds;
    }
    let (Some(player), Some(area)) = (playerOf(w, &p[0]), areaOf(w, &p[3])) else { return false };
    let isOld = if isFirstGame(w) { hasJustChanged(w) } else { engine(w).m_frameObjectCountChanged != knownSince(w, c) };
    let players = together(w, player);
    inArea(w, c, &players, isOld, |w| {
        let counts = |obj: &Obj| !Object::isKindOf(w, *obj, KindOfType::KINDOF_INERT) && Object::isInside(w, *obj, area) && !w[*obj].isEffectivelyDead();
        let cost = objectsOf(w, &players).filter(counts).fold(0i32, |sum, obj| sum.wrapping_add(Object::getTemplate(w, obj).m_buildCost as i32));
        compare(cost, &p[1], p[2].getInt())
    })
}
pub(crate) fn evaluateSkirmishPlayerHasUnitsInArea(w: &mut Now, c: &Condition, p: &[Parameter]) -> bool {
    let (Some(area), Some(player)) = (areaOf(w, &p[1]), playerOf(w, &p[0])) else { return false };
    let isOld = hasChanged(w, c);
    inArea(w, c, &alone(player), isOld, |w| {
        if isFirstGame(w) {
            // The first game takes whoever lies there too.
            let (middle, radius) = areaAround(w, area);
            let isThere = |it: Obj| {
                Object::getControllingPlayer(w, it) == Some(player) && !isOffMap(w, it) && PolygonTrigger_pointInTrigger(w, area, w[it].getPosition())
            };
            return !iterateObjectsInRange(w, Around::Pos(middle), radius, DistanceCalculationType::FROM_CENTER_2D, isThere).is_empty();
        }
        let none = KindOfMaskType::of([KindOfType::KINDOF_INERT, KindOfType::KINDOF_PROJECTILE]);
        Player::objects(w, player).any(|obj| Object::isInside(w, obj, area) && !w[obj].isEffectivelyDead() && !Object::isAnyKindOf(w, obj, none))
    })
}
pub(crate) fn evaluateSkirmishPlayerIsOutsideArea(w: &mut Now, c: &Condition, p: &[Parameter]) -> bool {
    playerOf(w, &p[0]).is_some() && areaOf(w, &p[1]).is_some() && !evaluateSkirmishPlayerHasUnitsInArea(w, c, p)
}
pub(crate) fn evaluateSkirmishNamedAreaExists(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    areaOf(w, &p[1]).is_some()
}
pub(crate) fn evaluateSkirmishPlayerIsFaction(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    playerOf(w, &p[0]).is_some_and(|player| w[player].m_side == *p[1].getString())
}
pub(crate) fn evaluateSkirmishStartPosition(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    // externally 1, 2, 3, internally 0, 1, 2.
    playerOf(w, &p[0]).is_some_and(|player| w[player].m_mpStartIndex == p[1].getInt().wrapping_sub(1))
}
pub(crate) fn evaluateSkirmishPlayerHasBeenAttackedByPlayer(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(player), Some(by)) = (playerOf(w, &p[0]), playerOf(w, &p[1])) else { return false };
    w[player].m_attackedBy.has(w[by].m_playerIndex)
}
fn isSeenBy(w: &W, obj: Obj, player: Idx<Player>) -> bool {
    matches!(Object_getShroudedStatus(w, obj, w[player].m_playerIndex), ObjectShroudStatus::OBJECTSHROUD_CLEAR | ObjectShroudStatus::OBJECTSHROUD_PARTIAL_CLEAR)
}
pub(crate) fn evaluateSkirmishPlayerHasDiscoveredPlayer(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(player), Some(by)) = (playerOf(w, &p[0]), playerOf(w, &p[1])) else { return false };
    Player::objects(w, player).any(|obj| isSeenBy(w, obj, by))
}
pub(crate) fn evaluateSkirmishUnownedFactionUnitComparison(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let neutral = w.the::<PlayerList>().getNthPlayer(0);
    let count = Player::objects(w, neutral).filter(|obj| w[*obj].isDisabledByType(DisabledType::DISABLED_UNMANNED)).count();
    compare(count as i32, &p[1], p[2].getInt())
}
pub(crate) fn evaluateSkirmishPlayerHasPrereqsToBuild(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    playerOf(w, &p[0]).is_some_and(|player| templatesOf(w, &p[1]).iter().any(|thing| Player::canBuild(w, player, *thing)))
}
pub(crate) fn evaluateSkirmishPlayerHasComparisonGarrisoned(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    playerOf(w, &p[0]).is_some_and(|player| {
        let isFull = |obj: &Obj| {
            w[*obj]
                .m_contain
                .is_some_and(|contain| ContainModuleInterface::isGarrisonable(w, contain) && ContainModuleInterface::getContainCount(w, contain) > 0)
        };
        compare(objectsOf(w, &together(w, player)).filter(isFull).count() as i32, &p[1], p[2].getInt())
    })
}
pub(crate) fn evaluateSkirmishPlayerHasComparisonCapturedUnits(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    playerOf(w, &p[0]).is_some_and(|player| {
        let isCaptured = |obj: &Obj| w[*obj].m_privateStatus as i32 & Object_ObjectPrivateStatusBits::CAPTURED.0 != 0;
        compare(objectsOf(w, &together(w, player)).filter(isCaptured).count() as i32, &p[1], p[2].getInt())
    })
}
/// does any unit have this special power ready to use?
pub(crate) fn evaluateSkirmishSpecialPowerIsReady(w: &mut Now, c: &Condition, p: &[Parameter]) -> bool {
    // Nobody can have it before this frame. The original keeps that in the parameter.
    let (never, notBefore) = (u32::MAX, knownSince(w, c));
    if notBefore == never || notBefore > w.getFrame() {
        return false;
    }
    let Some(power) = findSpecialPowerTemplate(w, p[1].getString()) else {
        keepUntil(w, c, never);
        return false;
    };
    let Some(player) = playerOf(w, &p[0]) else { return false };
    let (mut nextFrame, kind) = (w.getFrame() + 10 * w.steps(), rules(w).specialPower(power).m_type);
    for obj in Player::withPower(w, player).filter(|obj| w[*obj].m_specialPowerBits.test(kind)) {
        // can't fire if under construction or disabled.
        if w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) || w[obj].isDisabled() {
            continue;
        }
        let Some(module) = getSpecialPowerModule(w, obj, power).filter(|_| canUseSpecialPower(w, obj, power)) else { continue };
        if SpecialPowerModule::isReady(w, module) {
            return true;
        }
        nextFrame = nextFrame.min(SpecialPowerModule::getReadyFrame(w, module))
    }
    keepUntil(w, c, nextFrame);
    false
}
pub(crate) fn evaluateSkirmishSupplySourceSafe(w: &mut Now, c: &Condition, p: &[Parameter]) -> bool {
    // Trigger every 2*LOGICFRAMES_PER_SECOND. jba.
    let isDue = if isFirstGame(w) { w.getFrame() & 0x1f == 0x1f } else { w.getFrame() > knownSince(w, c) };
    if let Some(holds) = known(w, c).filter(|_| !isDue) {
        return holds;
    }
    let until = w.getFrame() + 2 * w.steps();
    keepUntil(w, c, until);
    let Some(player) = playerOf(w, &p[0]) else { return false };
    let holds = Player::isSupplySourceSafe(w, player, p[1].getInt());
    keep(w, c, holds, until)
}
pub(crate) fn evaluateSkirmishSupplySourceAttacked(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    playerOf(w, &p[0]).is_some_and(|player| Player::isSupplySourceAttacked(w, player))
}
pub(crate) fn evaluateSkirmishSuppliesWithinDistancePerimeter(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(player), Some(area)) = (playerOf(w, &p[0]), areaOf(w, &p[2])) else { return false };
    let (center, radius) = areaAround(w, area);
    let isNeutral =
        |obj: Obj| Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE) && isOfThese(w, player, obj, &[Relationship::NEUTRAL]) && !isOffMap(w, obj);
    let near = iterateObjectsInRange(w, Around::Pos(center), radius + p[1].getReal(), DistanceCalculationType::FROM_CENTER_2D, isNeutral);
    let each = rules(w).TheGlobalData.m_baseValuePerSupplyBox;
    let boxes = near.iter().filter_map(|(obj, _)| Object::findModule::<SupplyWarehouseDockUpdate>(w, *obj)).map(|warehouse| w[warehouse].m_boxesStored);
    let value = boxes.map(|boxes| each.wrapping_mul(boxes) as u32 as Real).fold(0.0, |a: Real, b| if b > a { b } else { a });
    value > p[3].getReal()
}
pub(crate) fn evaluateSkirmishPlayerTechBuildingWithinDistancePerimeter(w: &mut Now, c: &Condition, p: &[Parameter]) -> bool {
    let Some(player) = playerOf(w, &p[0]) else { return false };
    // If we have a cached value, return it. [8/8/2003]
    if let Some(holds) = known(w, c) {
        return holds;
    }
    let Some(area) = areaOf(w, &p[2]) else { return false };
    let (center, radius) = areaAround(w, area);
    // Don't find your own units, as our affiliation to self is neutral.
    let counts = |obj: Obj| {
        let isNoAlly = relationTo(w, player, obj) != Relationship::ALLIES && Object::getControllingPlayer(w, obj) != Some(player);
        Object::isKindOf(w, obj, KindOfType::KINDOF_TECH_BUILDING) && isNoAlly && !isOffMap(w, obj)
    };
    let holds = getClosestObject(w, Around::Pos(center), radius + p[1].getReal(), DistanceCalculationType::FROM_CENTER_2D, counts).is_some();
    keep(w, c, holds, 0)
}
/// What is ready of what a button does, with each who can do it
pub(crate) fn isCommandButtonReady(w: &mut Now, team: &Parameter, button: &Parameter, allReady: bool) -> bool {
    let (Some(team), Some(button)) = (teamOf(w, team), findCommandButton(w, button.getString())) else { return false };
    for obj in members(w, team).collect::<Vec<_>>() {
        match isReadyFor(w, button, obj) {
            Some(isReady) if isReady != allReady => return isReady,
            _ => {}
        }
    }
    allReady
}
pub(crate) fn evaluateSkirmishCommandButtonIsReadyAll(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    isCommandButtonReady(w, &p[1], &p[2], true)
}
pub(crate) fn evaluateSkirmishCommandButtonIsReadyPartial(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    isCommandButtonReady(w, &p[1], &p[2], false)
}

// ---- Science, powers and upgrades: what somebody has told the engine ----

pub(crate) fn scienceOf(w: &W, p: &Parameter) -> Option<ScienceType> {
    let key = rules(w).TheNameKeyGenerator.findKey(p.getString())?;
    let science = ScienceType(key.0);
    rules(w).TheScienceStore.findScienceInfo(science).is_some().then_some(science)
}
pub(crate) fn evaluateScienceAcquired(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(player), Some(science)) = (playerOf(w, &p[0]), scienceOf(w, &p[1])) else { return false };
    let player = w[player].m_playerIndex as usize;
    let list = w.the_mut::<ScriptEngine>().m_acquiredSciences.get_mut(player);
    list.is_some_and(|list| list.iter().position(|it| *it == science).map(|at| list.remove(at)).is_some())
}
pub(crate) fn evaluateCanPurchaseScience(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(player), Some(science)) = (playerOf(w, &p[0]), scienceOf(w, &p[1])) else { return false };
    Player::isCapableOfPurchasingScience(w, player, science)
}
pub(crate) fn evaluateSciencePurchasePoints(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    playerOf(w, &p[0]).is_some_and(|player| w[player].m_sciencePurchasePoints >= p[1].getInt())
}
/// The player, and the number of the unit of the third parameter, if there is one: that has to live.
fn fromUnit(w: &mut Now, p: &[Parameter]) -> Option<(u8, ObjectID)> {
    let player = playerOf(w, &p[0])?;
    // we cared about the source object, but it is dead.  No sense checking anymore, since we don't know it's objectID anymore. :P
    let source = match p.get(2) {
        Some(unit) => w.getID(unitOf(w, unit)?),
        None => ObjectID::INVALID_ID,
    };
    Some((w[player].m_playerIndex, source))
}
pub(crate) fn evaluateSpecialPowerTriggered(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    fromUnit(w, p).is_some_and(|(player, source)| takeFrom(&mut w.the_mut::<ScriptEngine>().m_triggeredSpecialPowers, player, p[1].getString(), source))
}
pub(crate) fn evaluateSpecialPowerMidway(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    fromUnit(w, p).is_some_and(|(player, source)| takeFrom(&mut w.the_mut::<ScriptEngine>().m_midwaySpecialPowers, player, p[1].getString(), source))
}
pub(crate) fn evaluateSpecialPowerComplete(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    fromUnit(w, p).is_some_and(|(player, source)| takeFrom(&mut w.the_mut::<ScriptEngine>().m_finishedSpecialPowers, player, p[1].getString(), source))
}
pub(crate) fn evaluateUpgradeComplete(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    fromUnit(w, p).is_some_and(|(player, source)| takeFrom(&mut w.the_mut::<ScriptEngine>().m_completedUpgrades, player, p[1].getString(), source))
}

// ---- Teams ----

pub(crate) fn evaluateIsDestroyed(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    teamOf(w, &p[0]).is_some_and(|team| !Team::hasAnyObjects(w, team))
}
pub(crate) fn evaluateHasUnits(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let name = p[0].getString();
    let this = ScriptEngine::getTeamNamed(w, THIS_TEAM.as_bytes());
    // If they are calling a <this team> condition, do it.
    if *name == *THIS_TEAM {
        return this.is_some_and(|team| Team::hasAnyUnits(w, team));
    }
    if let Some(team) = this.filter(|team| *Team::getName(w, *team) == *name) {
        return Team::hasAnyUnits(w, team);
    }
    // It isn't THIS_TEAM, and doesn't match the THIS_TEAM, so check if any team with this name has units.
    TeamFactory::findTeamPrototype(w, name).is_some_and(|proto| w[proto].m_teamInstances.iter().any(|team| Team::hasAnyUnits(w, *team)))
}
pub(crate) fn evaluateTeamStateIs(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    teamOf(w, &p[0]).is_some_and(|team| w[team].m_state == *p[1].getString())
}
pub(crate) fn evaluateTeamStateIsNot(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    teamOf(w, &p[0]).is_some_and(|team| w[team].m_state != *p[1].getString())
}
pub(crate) fn evaluateTeamCreated(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    teamOf(w, &p[0]).is_some_and(|team| w[team].m_created)
}
pub(crate) fn evaluateTeamOwnedByPlayer(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(player), Some(team)) = (playerOf(w, &p[1]), teamOf(w, &p[0])) else { return false };
    Team::getControllingPlayer(w, team) == player
}
type OfArea = fn(&Now, Idx<Team>, PolygonTriggerRef, u32) -> bool;
fn teamAndArea(w: &mut Now, p: &[Parameter], is: OfArea) -> bool {
    let (Some(team), Some(area)) = (teamOf(w, &p[0]), areaOf(w, &p[1])) else { return false };
    is(w, team, area, p[2].getInt() as u32)
}
pub(crate) fn evaluateTeamInsideAreaPartially(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    teamAndArea(w, p, |w, team, area, which| Team::someInsideSomeOutside(w, team, area, which) || Team::allInside(w, team, area, which))
}
pub(crate) fn evaluateTeamInsideAreaEntirely(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    teamAndArea(w, p, Team::allInside)
}
pub(crate) fn evaluateTeamOutsideAreaEntirely(w: &mut Now, c: &Condition, p: &[Parameter]) -> bool {
    !(evaluateTeamInsideAreaEntirely(w, c, p) || evaluateTeamInsideAreaPartially(w, c, p))
}
pub(crate) fn evaluateTeamEnteredAreaEntirely(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    teamAndArea(w, p, Team::didAllEnter)
}
pub(crate) fn evaluateTeamEnteredAreaPartially(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    teamAndArea(w, p, Team::didPartialEnter)
}
pub(crate) fn evaluateTeamExitedAreaEntirely(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    teamAndArea(w, p, Team::didAllExit)
}
pub(crate) fn evaluateTeamExitedAreaPartially(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    teamAndArea(w, p, Team::didPartialExit)
}
/// A fault of the original: who is on his way out counts as outside.
pub(crate) fn isTeamContained(w: &W, team: &Parameter, allContained: bool) -> bool {
    let Some(team) = teamOf(w, team) else { return false };
    let mut all = members(w, team).map(|obj| w[obj].m_containedBy.is_some()).peekable();
    all.peek().is_some() && if allContained { all.all(|is| is) } else { all.any(|is| is) }
}
fn teamHasObjectStatus(w: &W, p: &[Parameter], entireTeam: bool) -> bool {
    let Some(team) = teamOf(w, &p[0]) else { return false };
    let mut all = members(w, team).map(|obj| w[obj].m_status.testForAny(p[1].getStatus()));
    if entireTeam { all.all(|has| has) } else { all.any(|has| has) }
}
pub(crate) fn evaluateTeamAllHasObjectStatus(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    teamHasObjectStatus(w, p, true)
}
pub(crate) fn evaluateTeamSomeHaveObjectStatus(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    teamHasObjectStatus(w, p, false)
}
pub(crate) fn evaluateTeamAttackedByType(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let types = typesNamed(w, p[1].getString());
    teamOf(w, &p[0]).is_some_and(|team| members(w, team).any(|obj| isAttackedByType(w, obj, &types)))
}
pub(crate) fn evaluateTeamAttackedByPlayer(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let Some(team) = teamOf(w, &p[0]) else { return false };
    let player = playerOf(w, &p[1]);
    members(w, team)
        .any(|obj| lastAttack(w, obj).and_then(|(id, ..)| w.findObjectByID(id)).is_some_and(|attacker| Object::getControllingPlayer(w, attacker) == player))
}
pub(crate) fn evaluateTeamDiscovered(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(team), Some(player)) = (teamOf(w, &p[0]), playerOf(w, &p[1])) else { return false };
    members(w, team).any(|obj| isDiscovered(w, obj, player))
}
/// Any of the team has done it: groups find their way together, so the leader counts.
pub(crate) fn evaluateTeamReachedWaypointsEnd(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    teamOf(w, &p[0]).is_some_and(|team| members(w, team).any(|obj| reachedEndOf(w, obj, p[1].getString())))
}

// ---- Things with a name ----

pub(crate) fn evaluateNamedUnitDestroyed(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    unitOf(w, &p[0]).map_or_else(|| engine(w).didUnitExist(p[0].getString()), |unit| w[unit].isEffectivelyDead())
}
pub(crate) fn evaluateNamedUnitExists(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    unitOf(w, &p[0]).is_some_and(|unit| !w[unit].isEffectivelyDead())
}
pub(crate) fn evaluateNamedUnitDying(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    unitOf(w, &p[0]).is_some_and(|unit| w[unit].isEffectivelyDead())
}
/// Did exist, now it doesn't.  So it is really, really dead.
pub(crate) fn evaluateNamedUnitTotallyDead(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    unitOf(w, &p[0]).is_none() && engine(w).didUnitExist(p[0].getString())
}
/// This is actually evaluateNamedExists(...)
pub(crate) fn evaluateNamedCreated(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    unitOf(w, &p[0]).is_some()
}
pub(crate) fn evaluateNamedOwnedByPlayer(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(player), Some(unit)) = (playerOf(w, &p[1]), unitOf(w, &p[0])) else { return false };
    Object::getControllingPlayer(w, unit) == Some(player)
}
pub(crate) fn evaluateNamedInsideArea(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(unit), Some(area)) = (unitOf(w, &p[0]), areaOf(w, &p[1])) else { return false };
    w.the::<TerrainLogic>().pointInTrigger(area, w[unit].getPosition())
}
pub(crate) fn evaluateNamedOutsideArea(w: &mut Now, c: &Condition, p: &[Parameter]) -> bool {
    !evaluateNamedInsideArea(w, c, p)
}
pub(crate) fn evaluateNamedEnteredArea(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(unit), Some(area)) = (unitOf(w, &p[0]), areaOf(w, &p[1])) else { return false };
    !Object::isKindOf(w, unit, KindOfType::KINDOF_INERT) && Object::didEnter(w, unit, area)
}
pub(crate) fn evaluateNamedExitedArea(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(unit), Some(area)) = (unitOf(w, &p[0]), areaOf(w, &p[1])) else { return false };
    Object::didExit(w, unit, area)
}
pub(crate) fn evaluateUnitHealth(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let Some(unit) = unitOf(w, &p[0]) else { return false };
    let Some(body) = Object::getActiveBody(w, unit) else { return false };
    let (now, first) = (w[body].m_currentHealth, w[body].m_initialHealth);
    compare(toInt((now * 100.0 + first / 2.0) / first), &p[1], p[2].getInt())
}
/// Who has hurt it last: the number, the template if it was noted, and the players
fn lastAttack(w: &W, obj: Obj) -> Option<(ObjectID, ThingTemplateRef, Players)> {
    let body = Object::getActiveBody(w, obj)?;
    let hit = &w[body].m_lastDamageInfo.in_;
    Some((hit.m_sourceID, hit.m_sourceTemplate, hit.m_sourcePlayerMask))
}
fn isAttackedByType(w: &W, obj: Obj, types: &[AsciiString]) -> bool {
    let Some((id, template, _)) = lastAttack(w, obj) else { return false };
    if template.is_some() && !isFirstGame(w) {
        // New system... we don't care if the attacker is alive or dead... we just want the type right?
        return types.contains(&rules(w).thing(template).m_nameString);
    }
    w.findObjectByID(id).is_some_and(|attacker| isNamed(w, attacker, types))
}
pub(crate) fn evaluateNamedAttackedByType(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    unitOf(w, &p[0]).is_some_and(|unit| isAttackedByType(w, unit, &typesNamed(w, p[1].getString())))
}
pub(crate) fn evaluateNamedAttackedByPlayer(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let Some((id, _, by)) = unitOf(w, &p[0]).and_then(|unit| lastAttack(w, unit)) else { return false };
    let attacker = w.findObjectByID(id);
    let player = by.iter().next().map(|player| w.the::<PlayerList>().getNthPlayer(player));
    if player.is_none() && attacker.is_none() {
        return false;
    }
    let victimPlayer = playerOf(w, &p[1]);
    player == victimPlayer || attacker.is_some_and(|attacker| Object::getControllingPlayer(w, attacker) == victimPlayer)
}
fn isDiscovered(w: &W, obj: Obj, player: Idx<Player>) -> bool {
    use ObjectStatusTypes as S;
    // If we are held, or stealthed, we are not visible.
    let status = w[obj].m_status;
    let isStealthed =
        status.test(S::OBJECT_STATUS_STEALTHED) && status.testForNone(ObjectStatusMaskType::of([S::OBJECT_STATUS_DETECTED, S::OBJECT_STATUS_DISGUISED]));
    !w[obj].isDisabledByType(DisabledType::DISABLED_HELD) && !isStealthed && isSeenBy(w, obj, player)
}
pub(crate) fn evaluateNamedDiscovered(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(unit), Some(player)) = (unitOf(w, &p[0]), playerOf(w, &p[1])) else { return false };
    isDiscovered(w, unit, player)
}
/// Somebody of this player whom a unit sees: alive, not stealthed, on the same side of the edge of the map
fn sees(w: &W, unit: Obj, player: Idx<Player>, is: impl Fn(Obj) -> bool) -> bool {
    use ObjectStatusTypes as S;
    let isSeen = |it: Obj| {
        let status = w[it].m_status;
        let isStealthed =
            status.test(S::OBJECT_STATUS_STEALTHED) && status.testForNone(ObjectStatusMaskType::of([S::OBJECT_STATUS_DETECTED, S::OBJECT_STATUS_DISGUISED]));
        Object::getControllingPlayer(w, it) == Some(player) && !w[it].isEffectivelyDead() && !isStealthed && isOffMap(w, it) == isOffMap(w, unit) && is(it)
    };
    getClosestObject(w, Around::Thing(unit), w[unit].m_visionRange, DistanceCalculationType::FROM_CENTER_2D, isSeen).is_some()
}
pub(crate) fn evaluateEnemySighted(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(unit), Some(player)) = (unitOf(w, &p[0]), playerOf(w, &p[2])) else { return false };
    let wanted = match p[1].getInt() {
        Parameter_REL_NEUTRAL => Relationship::NEUTRAL,
        Parameter_REL_FRIEND => Relationship::ALLIES,
        Parameter_REL_ENEMY => Relationship::ENEMIES,
        _ => return false,
    };
    sees(w, unit, player, |it| Object::getRelationship(w, unit, it) == wanted)
}
pub(crate) fn evaluateTypeSighted(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (Some(unit), Some(player)) = (unitOf(w, &p[0]), playerOf(w, &p[2])) else { return false };
    let types = typesNamed(w, p[1].getString());
    sees(w, unit, player, |it| isNamed(w, it, &types))
}
pub(crate) fn evaluateUnitHasObjectStatus(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    unitOf(w, &p[0]).is_some_and(|unit| w[unit].m_status.testForAny(p[1].getStatus()))
}
fn reachedEndOf(w: &W, obj: Obj, path: &AsciiString) -> bool {
    let Some(ai) = w[obj].m_ai else { return false };
    let ways = &w.the::<TerrainLogic>().m_waypoints;
    ways.getWaypointByID(w[ai].m_completedWaypoint.0).is_some_and(|way| ways.0[way].m_pathLabels.contains(path))
}
pub(crate) fn evaluateNamedReachedWaypointsEnd(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    unitOf(w, &p[0]).is_some_and(|unit| reachedEndOf(w, unit, p[1].getString()))
}
pub(crate) fn evaluateIsBuildingEmpty(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    unitOf(w, &p[0]).and_then(|unit| w[unit].m_contain).is_some_and(|contain| ContainModuleInterface::getContainCount(w, contain) == 0)
}
pub(crate) fn evaluateBuildingEntered(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let Some(contain) = unitOf(w, &p[1]).and_then(|unit| w[unit].m_contain) else { return false };
    let Some(player) = playerOf(w, &p[0]) else { return false };
    w[contain].m_playerEnteredMask == Players::of(w[player].m_playerIndex)
}
pub(crate) fn evaluateNamedHasFreeContainerSlots(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let Some(contain) = unitOf(w, &p[0]).and_then(|unit| w[unit].m_contain) else { return false };
    // -1, "I don't care", is more than any count
    ContainModuleInterface::getContainCount(w, contain) < ContainModuleInterface::getContainMax(w, contain) as u32
}
/// The first look only notes how many are in it.
pub(crate) fn evaluateUnitHasEmptied(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let Some(unit) = unitOf(w, &p[0]) else { return false };
    let now = (w[unit].m_contain.map_or(0, |contain| ContainModuleInterface::getContainCount(w, contain)), w.getFrame());
    let (id, turn) = (w.getID(unit), frames(w, 1));
    let all = &mut w.the_mut::<ScriptEngine>().m_transportStatuses;
    let Some(before) = all.iter_mut().find(|it| it.0 == id) else {
        all.push((id, now));
        return false;
    };
    // don't actually update the info on this round, because we want to make sure that multiple calls to this in the same frame actually work.
    if before.1.1 + turn == now.1 && before.1.0 > 0 && now.0 == 0 {
        return true;
    }
    before.1 = now;
    false
}
pub(crate) fn evaluateBridgeBroken(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let ground = w.the::<TerrainLogic>();
    // Don't bother checking if no bridges changed damage states.
    ground.m_bridgeDamageStatesChanged && unitOf(w, &p[0]).is_some_and(|bridge| ground.isBridgeBroken(w.getID(bridge)))
}
pub(crate) fn evaluateBridgeRepaired(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let ground = w.the::<TerrainLogic>();
    ground.m_bridgeDamageStatesChanged && unitOf(w, &p[0]).is_some_and(|bridge| ground.isBridgeRepaired(w.getID(bridge)))
}
