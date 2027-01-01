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

//! Translated to Rust and changed: of GameLogic.cpp its xfer, the table of contents and loadPostProcess.
//!
//! The original makes one object after the other as it reads them, and looks up who points to whom when all are there. Here all are made first, each with its ID, since a pointer is a number that is given when somebody
//! comes: so it finds him at once.

use crate::*;
use economy::BuildAssistant;
use enums::{KindOfType, ObjectID, ObjectStatusTypes};
use ground::TerrainLogic;
use math::basetype::ICoord2D;
use math::basetype::RTS;
use object::*;
use rules::Rules;
use std::collections::BTreeMap;
use std::sync::Arc;
use text::{AsciiString, shown};
use thing::ObjectMembers;
use world::World;
use xfer::{Error, Result, Saved, Snapshot, Xfer, XferLoad, XferMode, XferSave, counted, ofGame, xferVersion};

/// Where an object's block lies, and what has to be known of it before it can be made
struct Head<'a> {
    template: AsciiString,
    block: &'a [u8],
    id: u32,
    team: u32,
}
/// xferObjectTOC, and then over the blocks of all objects
fn heads<'a>(bytes: &'a [u8], xfer: &mut XferLoad<'a>) -> Result<Vec<Head<'a>>> {
    let mut toc = BTreeMap::new();
    xferVersion(xfer, 1)?;
    let mut tocCount = 0u32;
    tocCount.xfer(xfer)?;
    for _ in 0..tocCount {
        let (mut name, mut id) = (AsciiString::default(), 0u16);
        name.xfer(xfer)?;
        id.xfer(xfer)?;
        toc.insert(id, name);
    }
    let mut objectCount = 0u32;
    objectCount.xfer(xfer)?;
    let mut all = Vec::new();
    for _ in 0..objectCount {
        let mut tocID = 0u16;
        tocID.xfer(xfer)?;
        let size = xfer.beginBlock()?;
        let block = usize::try_from(size).ok().and_then(|size| bytes.get(xfer.position()..xfer.position() + size)).ok_or(Error("XFER_READ_ERROR"))?;
        xfer.skip(size)?;
        // The first four of Object::xfer
        let mut head = XferLoad::new(block);
        let (mut id, mut mtx, mut team) = (0u32, math::matrix3d::Matrix3D::default(), 0u32);
        xferVersion(&mut head, ofGame(9, 7))?;
        id.xfer(&mut head)?;
        mtx.xfer(&mut head)?;
        team.xfer(&mut head)?;
        // Not in the C++: a table gets a row for each number up to this one. A war with two thousand shots a second, each of them a thing, comes this far in nine hours.
        if id > 1 << 26 {
            return Err(Error("SC_INVALID_DATA"));
        }
        all.push(Head { template: toc.get(&tocID).ok_or(Error("SC_INVALID_DATA"))?.clone(), block, id, team })
    }
    Ok(all)
}

/// The block of GameLogic. The areas of the map come back as they are.
pub(crate) fn loadGameLogic(w: &mut World, names: &mut Names, game: &SavedGame, bytes: &[u8]) -> Result<Vec<u8>> {
    let mut xfer = XferLoad::new(bytes);
    xferVersion(&mut xfer, ofGame(10, 9))?;
    let mut frame = 0u32;
    frame.xfer(&mut xfer)?;
    let heads = heads(bytes, &mut xfer)?;
    w.frame = frame;
    w.the_mut::<GameLogic>().isInLoadGame = true;

    // Without the block of our own that says which teams there are they are nobody's, each with its number.
    for id in heads.iter().map(|head| head.team) {
        if id != 0 && !names.hasTeam(id) {
            let team = w.now_nobody(|w| players::addTeam(w, Some(id), Default::default(), 0));
            names.addTeam(team, id)
        }
    }
    // In the order of their IDs, since the numbers of who comes only go up
    let mut order: Vec<&Head> = heads.iter().collect();
    order.sort_by_key(|head| head.id);
    let mut objects = Vec::new();
    for head in order {
        let key = names.rules.TheNameKeyGenerator.findKey(&head.template).ok_or(Error("a template that the rules do not have"))?;
        let template = names.rules.TheThingFactory.find(key);
        if template.is_none() {
            return Err(Error("a template that the rules do not have"));
        }
        w.nextNumber(head.id);
        let object = w.now(Obj::default(), |w| {
            let object = logic::construct(w, template, None, Default::default());
            // What its modules learn when they are made and no file has: whose missile it is, which upgrade a tower waits for.
            for module in w[object].m_behaviors.clone().iter() {
                if let Some(onObjectCreated) = moduleClass(w, *module).onObjectCreated {
                    onObjectCreated(&mut w.be(object), *module)
                }
            }
            w[object].m_modulesReady = true;
            object
        });
        names.addObject(object, ObjectID(head.id as i32));
        objects.push(object)
    }
    // In the original each is made, as the neutral player's, just before its block is read: that is the order of who is in a team.
    let nobodys = w[w.the::<PlayerList>().getNthPlayer(0)].m_defaultTeam;
    w.now_nobody(|w| objects.iter().rev().for_each(|object| Object_restoreTeam(w, *object, None)));
    w.the_mut::<GameLogic>().objects = objects;

    for head in &heads {
        let Some(object) = w.find::<Object>(head.id) else { return Err(Error("two objects with one ID")) };
        w.now(object, |w| Object_restoreTeam(w, object, nobodys));
        let mut from = XferLoad::new(head.block);
        w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut from, names })).map_err(|error| whose(w, object, error))?;
        if from.position() != head.block.len() {
            return Err(whose(w, object, Error("not all of it was read")));
        }
        // An area without a name, such as water, is an area too: here the original looks for it by no name. Elsewhere no name is no area.
        if let (Some(more), Some(area)) = (w[object].m_more, names.areas.iter().position(|name| name.is_empty())) {
            let nameless = w[more].m_triggerInfo.iter_mut().filter(|info| info.isInside != 0 || info.exited != 0);
            nameless.filter(|info| info.pTrigger.is_none()).for_each(|info| info.pTrigger = PolygonTriggerRef::new(area))
        }
    }
    // in the order of the original's list
    let list: Vec<Obj> = heads.iter().filter_map(|head| w.find(head.id)).collect();
    if !w.isExact() {
        // Who had died at the end of the frame, of a shot that arrived late, goes at the end of the next one. The original forgets him, and he lies there for ever.
        list.iter().filter(|it| w[**it].isDestroyed()).copied().collect::<Vec<_>>().into_iter().for_each(|it| w.now(it, |w| w.go()))
    }
    w.now_nobody(|w| {
        let turns: Vec<_> = list.iter().flat_map(|object| logic::updateModules(w, *object)).collect();
        w.restoreTurns(&turns)
    });
    let mut areas = Vec::new();
    xferBehindObjects(w, campaign(game), &mut areas, &mut Linked { xfer: &mut xfer, names })?;
    if xfer.position() == bytes.len() { Ok(areas) } else { Err(Error("a block of GameLogic of which not all was read")) }
}
/// GameState::gameStatePostProcessLoad: what the modules make of what they have read, in the order of the original's list. Behind it comes what each player sees, and then `logic::settle`.
pub(crate) fn loadPostProcess(w: &mut World) {
    let list: Vec<Obj> = w.the::<GameLogic>().objects.iter().rev().copied().collect();
    // The original has put each before the one that it has read before him, so its list goes the other way from now on.
    if w.isExact() {
        w.the_mut::<GameLogic>().objects.reverse()
    }
    layOutMap(w, &list);
    w.now(Obj::default(), |w| {
        for object in &list {
            for module in w[*object].m_behaviors.clone().iter() {
                if let Some(loadPostProcess) = moduleClass(w, *module).loadPostProcess {
                    loadPostProcess(&mut w.be(*object), *module)
                }
            }
        }
        // Whoever sits inside somebody is not on the map.
        for object in &list {
            if !w[*object].testStatus(ObjectStatusTypes::OBJECT_STATUS_MASKED) {
                PartitionManager_registerObject(w, *object)
            }
        }
        // The heap is made by the list as it lies now.
        if w.isExact() {
            let turns: Vec<_> = list.iter().rev().flat_map(|object| logic::updateModules(w, *object)).collect();
            w.restoreTurns(&turns)
        }
    });
}
/// The path finder knows what stands on the map, and who is where, before anybody asks it for the cells to which he goes.
fn layOutMap(w: &mut World, list: &[Obj]) {
    // special case for wall pieces, need to add them to the pathfinder
    for object in list {
        if w.now(*object, |w| Object::isKindOf(w, *object, KindOfType::KINDOF_WALK_ON_TOP_OF_WALL)) {
            w.now(*object, |w| Pathfinder_addWallPiece(w, *object))
        }
    }
    Pathfinder_newMap(w);
    for object in list {
        w.now(*object, |w| {
            if let Some(ai) = w[*object].m_ai {
                w[ai].m_pathfindCurCell = ICoord2D { x: -1, y: -1 };
                let pos = *w[*object].getPosition();
                Pathfinder_updatePos(w, &pos)
            }
        })
    }
}
/// CampaignManager has a block of its own, and here it stands once more.
fn campaign(game: &SavedGame) -> &[u8] {
    game.block(b"CHUNK_Campaign").unwrap_or_default()
}
fn xferBehindObjects(w: &mut World, campaign: &[u8], areas: &mut Vec<u8>, xfer: &mut Linked) -> Result<()> {
    let isLoading = xfer.getXferMode() == XferMode::XFER_LOAD;
    let mut again = campaign.to_vec();
    if !again.is_empty() {
        xfer.xferImplementation(&mut again)?
    }
    if again != campaign {
        return Err(Error("another campaign than that of its own block"));
    }
    // CaveSystem
    xferVersion(xfer, 1)?;
    let logic = w.the_mut::<GameLogic>();
    let mut caves = logic.m_tunnelTrackerVector.len() as u16;
    caves.xfer(xfer)?;
    logic.m_tunnelTrackerVector.resize(caves as usize, TunnelTracker::default());
    logic.m_tunnelTrackerVector.iter_mut().try_for_each(|it| Snapshot::xfer(it, xfer))?;
    logic.m_isScoringEnabled.xfer(xfer)?;
    if isLoading {
        *areas = readAreas(xfer)?;
        moveWater(w, areas, true)
    } else {
        moveWater(w, areas, false);
        xfer.xferImplementation(areas)?
    }
    let logic = w.the_mut::<GameLogic>();
    logic.m_rankLevelLimit.xfer(xfer)?;
    counted::<i32, _>(&mut w.the_mut::<BuildAssistant>().m_sellList, xfer)?;
    let logic = w.the_mut::<GameLogic>();
    endedByNoName(&mut logic.m_thingTemplateBuildableOverrides, xfer)?;
    logic.m_showBehindBuildingMarkers.xfer(xfer)?;
    logic.m_drawIconUI.xfer(xfer)?;
    logic.m_showDynamicLOD.xfer(xfer)?;
    logic.m_scriptHulkMaxLifetimeOverride.xfer(xfer)?;
    endedByNoName(&mut logic.m_controlBarOverrides, xfer)?;
    logic.m_rankPointsToAddAtGameStart.xfer(xfer)?;
    if RTS::GENERALS() { Ok(()) } else { logic.m_superweaponRestriction.xfer(xfer) }
}
/// The points of each area out of these bytes onto the map, or back
fn moveWater(w: &mut World, areas: &mut [u8], isLoading: bool) {
    let triggers = &mut w.the_mut::<TerrainLogic>().m_triggers;
    let word = |areas: &[u8], at: usize| i32::from_le_bytes([areas[at], areas[at + 1], areas[at + 2], areas[at + 3]]);
    let mut at = 4;
    while at < areas.len() {
        let (id, count) = (word(areas, at), word(areas, at + 5) as usize);
        at += 9;
        if let Some(area) = triggers.iter_mut().find(|it| it.m_triggerID == id && it.m_points.len() == count) {
            for (i, point) in area.m_points.iter_mut().enumerate() {
                let z = at + 12 * i + 8;
                if isLoading { point.z = word(areas, z) } else { areas[z..z + 4].copy_from_slice(&point.z.to_le_bytes()) }
            }
        }
        at += count * 12 + 16 + 4 + 1
    }
}
/// What a saved game says of the areas of a map before anybody has asked one how large it is
pub(crate) fn areasOfMap(w: &World) -> Vec<u8> {
    let triggers = &w.the::<TerrainLogic>().m_triggers;
    let mut to = (triggers.len() as i32).to_le_bytes().to_vec();
    for area in triggers {
        to.extend(area.m_triggerID.to_le_bytes());
        to.push(1);
        to.extend((area.m_points.len() as i32).to_le_bytes());
        area.m_points.iter().for_each(|point| [point.x, point.y, point.z].iter().for_each(|it| to.extend(it.to_le_bytes())));
        // Its bounds and its radius, and that they are to be worked out
        to.extend([0; 20]);
        to.push(1)
    }
    to
}
/// The names of the areas, in their order
pub(crate) fn areasOf(w: &World) -> Vec<AsciiString> {
    w.the::<TerrainLogic>().m_triggers.iter().map(|it| it.m_triggerName.clone()).collect()
}
/// Pairs by name, the last one behind an empty name
fn endedByNoName<T: Saved + Default>(all: &mut BTreeMap<AsciiString, T>, xfer: &mut dyn Xfer) -> Result<()> {
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        all.clear();
        loop {
            let (mut name, mut value) = (AsciiString::default(), T::default());
            name.xfer(xfer)?;
            if name.is_empty() {
                return Ok(());
            }
            value.xfer(xfer)?;
            all.insert(name, value);
        }
    }
    for (name, value) in all {
        name.clone().xfer(xfer)?;
        value.xfer(xfer)?
    }
    AsciiString::default().xfer(xfer)
}
/// The polygon triggers as they are: how many, and of each its number, its points, where it lies and how far it goes
fn readAreas(xfer: &mut dyn Xfer) -> Result<Vec<u8>> {
    let mut all = Vec::new();
    let mut read = |size: usize| -> Result<u32> {
        let from = all.len();
        if size > xfer.bytesLeft() {
            return Err(Error("XFER_READ_ERROR"));
        }
        all.resize(from + size, 0);
        if size > 0 {
            xfer.xferImplementation(&mut all[from..])?
        }
        Ok(all[from..].iter().take(4).rev().fold(0, |number, byte| number << 8 | *byte as u32))
    };
    for _ in 0..read(4)? {
        read(4 + 1)?;
        let points = read(4)?;
        read(points as usize * 12 + 16 + 4 + 1)?;
    }
    Ok(all)
}

/// The words of an Error stay as long as the program, so who it was goes to the console.
pub(crate) fn whose(w: &mut World, object: Obj, error: Error) -> Error {
    let name = w.now(object, |w| shown(&Object::getTemplate(w, object).m_nameString));
    eprintln!("object {} of the kind {name}: {}", w.number(object), error.0);
    error
}

/// Everybody who can be pointed at now
pub(crate) fn namesOf(w: &World, rules: Arc<Rules>) -> Names {
    let kept = w.the::<Kept>();
    let mut names = Names::new(rules);
    names.unknown = kept.unknown.clone();
    names.isLargeBattle = kept.game.isLargeBattle();
    names.isExact = w.isExact();
    names.players = w.the::<PlayerList>().getPlayerCount();
    names.areas = areasOf(w);
    names.waypoints = w.the::<TerrainLogic>().m_waypoints.0.iter().map(|way| (way.m_id, way.m_name.clone())).collect();
    w.the::<GameLogic>().objects.iter().for_each(|object| names.addObject(*object, ObjectID(w.number(*object) as i32)));
    w.all::<Team>().for_each(|team| names.addTeam(team, w[team].m_id));
    names.attackInfos = crate::scriptengine::attackInfos(w);
    names
}
/// The objects as the original has them in its list: who came last is the first, and behind them those who were loaded.
pub(crate) fn saveGameLogic(w: &mut World, names: &mut Names, game: &SavedGame, mut areas: Vec<u8>) -> Result<Vec<u8>> {
    let list: Vec<Obj> = w.the::<GameLogic>().objects.iter().rev().copied().collect();
    let mut xfer = XferSave::default();
    xferVersion(&mut xfer, ofGame(10, 9))?;
    w.frame.xfer(&mut xfer)?;

    let mut toc: Vec<AsciiString> = Vec::new();
    let places: Vec<u16> = list
        .iter()
        .map(|object| {
            let name = &names.rules.TheThingFactory[w[*object].m_template].m_nameString;
            let known = toc.iter().position(|it| it == name).unwrap_or_else(|| {
                toc.push(name.clone());
                toc.len() - 1
            });
            known as u16 + 1
        })
        .collect();
    xferVersion(&mut xfer, 1)?;
    (toc.len() as u32).xfer(&mut xfer)?;
    for (i, name) in toc.iter_mut().enumerate() {
        name.xfer(&mut xfer)?;
        (i as u16 + 1).xfer(&mut xfer)?
    }
    (list.len() as u32).xfer(&mut xfer)?;
    for (object, mut tocID) in list.into_iter().zip(places) {
        tocID.xfer(&mut xfer)?;
        xfer.beginBlock()?;
        w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut xfer, names })).map_err(|error| whose(w, object, error))?;
        if w.isExact() {
            // The original's Object::xfer sets the transform also when it saves, and from then on the angle is the one of the matrix and no longer the one that somebody has set: a game that is saved goes on a little differently.
            let mtx = *w[object].getTransformMatrix();
            w.now(object, |w| setTransformMatrix(w, &mtx))
        }
        xfer.endBlock()?
    }
    xferBehindObjects(w, campaign(game), &mut areas, &mut Linked { xfer: &mut xfer, names })?;
    Ok(xfer.data)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A table gets a row for each number up to that of a thing, so a made-up one asked for all the memory there is.
    #[test]
    fn a_thing_gets_only_a_number_for_which_there_is_room() {
        let isTaken = |id: u32| {
            let mut block = vec![ofGame(9, 7)];
            block.extend(id.to_le_bytes());
            // Where it is, with a version of its own, and its team
            block.extend([0; 1 + 48 + 4]);
            // One name with the number 1, and one thing of it
            let mut bytes = vec![1, 1, 0, 0, 0, 1, b'A', 1, 0, 1, 0, 0, 0, 1, 0];
            bytes.extend((block.len() as i32).to_le_bytes());
            bytes.extend(block);
            match heads(&bytes, &mut XferLoad::new(&bytes)) {
                Ok(all) => all[0].id == id,
                Err(error) => {
                    assert_eq!(error.0, "SC_INVALID_DATA");
                    false
                }
            }
        };
        assert!(isTaken(7) && isTaken(20_000_000));
        assert!(!isTaken(0x7fc0_0000) && !isTaken(u32::MAX))
    }
}
