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
use enums::{KindOfType, ObjectID, ObjectStatusTypes};
use logic::GameLogic;
use math::basetype::ICoord2D;
use object::*;
use rules::Rules;
use std::collections::BTreeMap;
use std::sync::Arc;
use text::{AsciiString, shown};
use thing::ObjectMembers;
use world::World;
use xfer::{Error, Result, Saved, Xfer, XferLoad, XferSave, xferVersion};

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
        xferVersion(&mut head, 9)?;
        id.xfer(&mut head)?;
        mtx.xfer(&mut head)?;
        team.xfer(&mut head)?;
        all.push(Head { template: toc.get(&tocID).ok_or(Error("SC_INVALID_DATA"))?.clone(), block, id, team })
    }
    Ok(all)
}

/// The block of GameLogic. What stands behind the objects comes back as it is.
pub(crate) fn loadGameLogic(w: &mut World, names: &mut Names, bytes: &[u8]) -> Result<Vec<u8>> {
    let mut xfer = XferLoad::new(bytes);
    xferVersion(&mut xfer, 10)?;
    let mut frame = 0u32;
    frame.xfer(&mut xfer)?;
    let heads = heads(bytes, &mut xfer)?;
    w.frame = frame;

    // Teams, until the block of TeamFactory brings them
    let teams: BTreeMap<u32, ()> = heads.iter().map(|head| (head.team, ())).collect();
    for id in teams.into_keys().filter(|id| *id != 0) {
        let team = w.now(Obj::default(), |w| w.add_free(Team { m_id: id, ..Default::default() }));
        names.addTeam(team, id)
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
        let object = w.now(Obj::default(), |w| logic::construct(w, template, None, Default::default()));
        names.addObject(object, ObjectID(head.id as i32));
        objects.push(object)
    }
    w.the_mut::<GameLogic>().objects = objects;

    for head in &heads {
        let Some(object) = w.find::<Object>(head.id) else { return Err(Error("two objects with one ID")) };
        let mut from = XferLoad::new(head.block);
        w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut from, names })).map_err(|error| whose(w, object, error))?;
        if from.position() != head.block.len() {
            return Err(whose(w, object, Error("not all of it was read")));
        }
    }
    let list: Vec<Obj> = heads.iter().filter_map(|head| w.find(head.id)).collect();
    layOutMap(w, &list);
    // loadPostProcess, in the order of the original's list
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
        let turns: Vec<_> = list.iter().flat_map(|object| logic::updateModules(w, *object)).collect();
        w.restoreTurns(&turns)
    });
    players::settleTeams(w);
    logic::settle(w);
    Ok(bytes[xfer.position()..].to_vec())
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
/// The words of an Error stay as long as the program, so who it was goes to the console.
fn whose(w: &mut World, object: Obj, error: Error) -> Error {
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
    w.the::<GameLogic>().objects.iter().for_each(|object| names.addObject(*object, ObjectID(w.number(*object) as i32)));
    w.all::<Team>().for_each(|team| names.addTeam(team, w[team].m_id));
    names
}
/// The objects as the original has them in its list: who came last is the first.
pub(crate) fn saveGameLogic(w: &mut World, names: &mut Names, behindObjects: &[u8]) -> Result<Vec<u8>> {
    let list: Vec<Obj> = w.the::<GameLogic>().objects.iter().rev().copied().collect();
    let mut xfer = XferSave::default();
    xferVersion(&mut xfer, 10)?;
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
        xfer.endBlock()?
    }
    if !behindObjects.is_empty() {
        xfer.xferImplementation(&mut behindObjects.to_vec())?
    }
    Ok(xfer.data)
}
