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

//! Translated to Rust and changed: ScriptEngine::xfer and SidesList::xfer: what scripts have come to. The scripts themselves a saved game does not have, since the original reads them from the map again: they come in a block of our own,
//! CHUNK_Scripts, that src/rust/scripts.ts writes. Without it no script runs.

use crate::*;
use enums::*;
use object::*;
use scripts::*;
use std::collections::BTreeMap;
use text::AsciiString;
use world::{Now, World};
use xfer::{Error, Saved, State, Xfer, XferLoad, XferMode, XferSave, ofGame, xferVersion};

type Done = xfer::Result<()>;
pub(crate) const SCRIPT_ENGINE: &[u8] = b"CHUNK_ScriptEngine";
pub(crate) const SIDES_LIST: &[u8] = b"CHUNK_SidesList";

/// Before the objects, since an AI points to one of the lists of whom it likes to shoot at. The numbers of those who have names come back: they are found when all are there.
pub(crate) fn loadScripts(w: &mut World, names: &mut Names, game: &SavedGame) -> xfer::Result<Vec<ObjectID>> {
    let mut namedObjects = Vec::new();
    let Some(mut bytes) = game.block(b"CHUNK_Scripts") else { return Ok(namedObjects) };
    let mut begin = Begin::default();
    begin.take(&mut bytes)?;
    if !bytes.is_empty() {
        return Err(Error("the page writes other scripts than this engine reads"));
    }
    let (gifts, isToShare, party) = partyOf(game)?;
    w.put(ScriptEngine::new(Begin { party, ..begin }));
    let scripts = w.the_mut::<ScriptEngine>();
    (scripts.m_gifts, scripts.m_isToShare) = (gifts, isToShare);
    for (name, xferBlock) in BLOCKS {
        if let Some(block) = game.block(name) {
            let mut xfer = XferLoad::new(block);
            w.now_nobody(|w| xferBlock(w, &mut Linked { xfer: &mut xfer, names }, &mut namedObjects))?;
            if xfer.position() != block.len() {
                return Err(Error("a block of scripts of which not all was read"));
            }
        }
    }
    w.the_mut::<ScriptEngine>().knowCounters();
    w.the_mut::<ScriptEngine>().leaveToPages();
    names.attackInfos = attackInfos(w);
    Ok(namedObjects)
}
/// Not the original's: only a mission that several play has it, each with an army of his own. src/engine/party.ts writes it, and only it knows what stands behind the numbers of the players.
const PARTY: &[u8] = b"CHUNK_Party";
/// How much scripts have given to them, whether they still have to share the people with whom it begins, and who they are
fn partyOf(game: &SavedGame) -> xfer::Result<(u32, bool, Vec<u8>)> {
    let Some(block) = game.block(PARTY) else { return Ok((0, false, Vec::new())) };
    let xfer = &mut XferLoad::new(block);
    xferVersion(xfer, 1)?;
    let (mut gifts, mut isToShare, mut count) = (0u32, false, 0i32);
    gifts.xfer(xfer)?;
    isToShare.xfer(xfer)?;
    count.xfer(xfer)?;
    let most = MOST_MEMBERS as i32;
    let members = (0..count.clamp(0, most)).map(|_| {
        let mut member = 0i32;
        member.xfer(xfer).map(|()| member as u8)
    });
    let members = members.collect::<xfer::Result<Vec<u8>>>()?;
    if (2..=most).contains(&count) { Ok((gifts, isToShare, members)) } else { Err(Error("SC_INVALID_DATA")) }
}
pub(crate) fn findNamedObjects(w: &mut World, ids: Vec<ObjectID>) -> Done {
    for (at, id) in ids.into_iter().enumerate() {
        let object = w.find(id.0 as u32);
        if object.is_none() && id != ObjectID::INVALID_ID {
            return Err(Error("SC_INVALID_DATA"));
        }
        w.the_mut::<ScriptEngine>().m_namedObjects[at].1 = object
    }
    Ok(())
}
pub(crate) fn attackInfos(w: &World) -> Vec<AsciiString> {
    w.the::<ScriptEngine>().m_attackPriorityInfo.iter().map(|it| it.m_name.clone()).collect()
}
type Block = fn(&mut Now, &mut Linked, &mut Vec<ObjectID>) -> Done;
const BLOCKS: [(&[u8], Block); 2] = [(SCRIPT_ENGINE, xferScriptEngine), (SIDES_LIST, xferSidesList)];
/// Both blocks anew, if there are scripts
pub(crate) fn saveScripts(w: &mut World, names: &mut Names, game: &mut SavedGame) -> Done {
    // Behind the version
    let scripts = w.the::<ScriptEngine>();
    let (gifts, isToShare) = (scripts.m_gifts.to_le_bytes(), scripts.m_isToShare as u8);
    for (_, data) in game.blocks.iter_mut().filter(|(name, _)| text::equalNoCase(name, PARTY)) {
        data[1..5].copy_from_slice(&gifts);
        data[5] = isToShare
    }
    if game.block(b"CHUNK_Scripts").is_some() {
        for (name, xferBlock) in BLOCKS {
            let mut xfer = XferSave::default();
            w.now_nobody(|w| xferBlock(w, &mut Linked { xfer: &mut xfer, names }, &mut Vec::new()))?;
            game.blocks.iter_mut().filter(|(it, _)| text::equalNoCase(it, name)).for_each(|(_, data)| *data = xfer.data.clone())
        }
    }
    Ok(())
}

/// Which scripts and groups are active
fn xferSidesList(w: &mut Now, xfer: &mut Linked, _: &mut Vec<ObjectID>) -> Done {
    let it = w.the_mut::<ScriptEngine>();
    let all = it.m_scripts.clone();
    let known = |has: usize, count: usize| if has == count { Ok(()) } else { Err(Error("SC_INVALID_DATA")) };
    xferVersion(xfer, 1)?;
    let mut count = all.lists.len() as i32;
    count.xfer(xfer)?;
    known(count as usize, all.lists.len())?;
    let scripts = |isActive: &mut Vec<bool>, scripts: std::ops::Range<ScriptRef>, xfer: &mut Linked| {
        let mut count = scripts.len() as u16;
        count.xfer(xfer)?;
        known(count as usize, scripts.len())?;
        for script in scripts {
            xferVersion(xfer, 1)?;
            isActive[script as usize].xfer(xfer)?
        }
        Ok(())
    };
    for list in &all.lists {
        let mut isPresent = list.is_some();
        isPresent.xfer(xfer)?;
        known(isPresent as usize, list.is_some() as usize)?;
        let Some(list) = list else { continue };
        xferVersion(xfer, 1)?;
        scripts(&mut it.m_isActive, list.scripts.clone(), xfer)?;
        let mut count = list.groups.len() as u16;
        count.xfer(xfer)?;
        known(count as usize, list.groups.len())?;
        for group in list.groups.clone() {
            if xferVersion(xfer, ofGame(2, 1))? >= 2 {
                it.m_isGroupActive[group as usize].xfer(xfer)?
            }
            scripts(&mut it.m_isActive, all.groups[group as usize].scripts.clone(), xfer)?
        }
    }
    Ok(())
}

/// A list behind its number of 16 bits
fn list<T: Default>(all: &mut Vec<T>, xfer: &mut Linked, mut each: impl FnMut(&mut T, &mut Linked) -> Done) -> Done {
    let mut count = all.len() as u16;
    count.xfer(xfer)?;
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        *all = (0..count).map(|_| T::default()).collect()
    }
    all.iter_mut().try_for_each(|it| each(it, xfer))
}
/// The same with a version before it
fn versioned<T: Default>(all: &mut Vec<T>, xfer: &mut Linked, each: impl FnMut(&mut T, &mut Linked) -> Done) -> Done {
    xferVersion(xfer, 1)?;
    list(all, xfer, each)
}
fn pair<A: Saved, B: Saved>(it: &mut (A, B), xfer: &mut Linked) -> Done {
    it.0.xfer(xfer)?;
    it.1.xfer(xfer)
}
/// A list for each player for whom the file has room
fn players<T: Default + Clone>(all: &mut Vec<Vec<T>>, xfer: &mut Linked, mut each: impl FnMut(&mut Vec<T>, &mut Linked) -> Done) -> Done {
    let most = xfer.getPlayerCount() as u16;
    let mut count = most;
    count.xfer(xfer)?;
    if count != most {
        return Err(Error("SC_INVALID_DATA"));
    }
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        all.resize(all.len().max(count as usize), Vec::new())
    }
    (0..count as usize).try_for_each(|player| each(all.get_mut(player).unwrap_or(&mut Vec::new()), xfer))
}
/// How many of a list there are, once more, as the original says it
fn again(count: usize, xfer: &mut Linked) -> Done {
    (count as i32).xfer(xfer)
}

fn xferScriptEngine(w: &mut Now, xfer: &mut Linked, namedObjects: &mut Vec<ObjectID>) -> Done {
    let isLoading = xfer.getXferMode() == XferMode::XFER_LOAD;
    let rules = rules(w);
    w.with(|it: &mut ScriptEngine, w| {
        let version = xferVersion(xfer, 5)?;
        // Of each of them the original saves only who is at it, not who comes after him.
        let all = it.m_scripts.clone();
        let mut first: Vec<SequentialScript> = it.m_sequentialScripts.iter().map(|it| it[0].clone()).collect();
        list(&mut first, xfer, |it, xfer| {
            xferVersion(xfer, 1)?;
            it.m_teamToExecOn.xfer(xfer)?;
            it.m_objectID.xfer(xfer)?;
            let mut name = it.m_scriptToExecuteSequentially.map_or(AsciiString::new(), |script| all.scripts[script as usize].m_scriptName.clone());
            name.xfer(xfer)?;
            it.m_scriptToExecuteSequentially = all.findScript(&name);
            it.m_currentInstruction.xfer(xfer)?;
            it.m_timesToLoop.xfer(xfer)?;
            it.m_framesToWait.xfer(xfer)?;
            it.m_dontAdvanceInstruction.xfer(xfer)
        })?;
        if isLoading {
            it.m_sequentialScripts = first.into_iter().map(|it| vec![it]).collect()
        }
        list(&mut it.m_counters, xfer, |it, xfer| {
            it.value.xfer(xfer)?;
            it.name.xfer(xfer)?;
            it.isCountdownTimer.xfer(xfer)
        })?;
        again(it.m_counters.len(), xfer)?;
        list(&mut it.m_flags, xfer, |it, xfer| {
            it.value.xfer(xfer)?;
            it.name.xfer(xfer)
        })?;
        again(it.m_flags.len(), xfer)?;
        list(&mut it.m_attackPriorityInfo, xfer, |it, xfer| {
            xferVersion(xfer, 1)?;
            it.m_name.xfer(xfer)?;
            it.m_defaultPriority.xfer(xfer)?;
            let store = &rules.TheThingFactory;
            // By the names, and by the numbers where a map has changed a template
            let mut byName: Vec<(AsciiString, i32)> =
                it.m_priorityMap.iter().map(|(thing, value)| (store[ThingTemplateRef::new(*thing as usize)].m_nameString.clone(), *value)).collect();
            byName.sort();
            list(&mut byName, xfer, pair)?;
            if isLoading {
                let find = |name: &AsciiString| rules.TheNameKeyGenerator.findKey(name).map(|key| store.find(key)).filter(|thing| thing.is_some());
                let thing = |(name, value): (AsciiString, i32)| {
                    find(&name).map(|thing| (store.getFinalOverride(thing).index() as u32, value)).ok_or(Error("SC_INVALID_DATA"))
                };
                it.m_priorityMap = byName.into_iter().map(thing).collect::<xfer::Result<BTreeMap<_, _>>>()?
            }
            Ok(())
        })?;
        again(it.m_attackPriorityInfo.len(), xfer)?;
        it.m_endGameTimer.xfer(xfer)?;
        it.m_closeWindowTimer.xfer(xfer)?;
        list(&mut it.m_namedObjects, xfer, |(name, object), xfer| {
            name.xfer(xfer)?;
            let mut id = object.map_or(ObjectID::INVALID_ID, |object| w.getID(object));
            namedObjects.push(id);
            id.xfer(xfer)?;
            *namedObjects.last_mut().unwrap() = id;
            Ok(())
        })?;
        it.m_firstUpdate.xfer(xfer)?;
        it.m_fade.xfer(xfer)?;
        for value in [&mut it.m_minFade, &mut it.m_maxFade, &mut it.m_curFadeValue] {
            value.xfer(xfer)?
        }
        for value in [&mut it.m_curFadeFrame, &mut it.m_fadeFramesIncrease, &mut it.m_fadeFramesHold, &mut it.m_fadeFramesDecrease] {
            value.xfer(xfer)?
        }
        versioned(&mut it.m_completedVideo, xfer, |it, xfer| it.xfer(xfer))?;
        versioned(&mut it.m_testingSpeech, xfer, pair)?;
        versioned(&mut it.m_testingAudio, xfer, pair)?;
        versioned(&mut it.m_uiInteractions, xfer, |it, xfer| it.xfer(xfer))?;
        for lists in [&mut it.m_triggeredSpecialPowers, &mut it.m_midwaySpecialPowers, &mut it.m_finishedSpecialPowers, &mut it.m_completedUpgrades] {
            players(lists, xfer, |it, xfer| versioned(it, xfer, pair))?
        }
        players(&mut it.m_acquiredSciences, xfer, |it, xfer| {
            versioned(it, xfer, |it, xfer| {
                let store = &rules.TheNameKeyGenerator;
                let mut name = if isLoading { AsciiString::new() } else { store.keyToName(text::NameKeyType(it.0)).clone() };
                name.xfer(xfer)?;
                it.0 = store.findKey(&name).ok_or(Error("XFER_UNKNOWN_STRING"))?.0;
                Ok(())
            })
        })?;
        versioned(&mut it.m_toppleDirections, xfer, pair)?;
        let breeze = &mut it.m_breezeInfo;
        breeze.m_direction.xfer(xfer)?;
        breeze.m_directionVec.iter_mut().try_for_each(|it| it.xfer(xfer))?;
        for value in [&mut breeze.m_intensity, &mut breeze.m_lean, &mut breeze.m_randomness] {
            value.xfer(xfer)?
        }
        breeze.m_breezePeriod.xfer(xfer)?;
        breeze.m_breezeVersion.xfer(xfer)?;
        it.m_gameDifficulty.xfer(xfer)?;
        it.m_freezeByScript.xfer(xfer)?;
        if version >= 2 {
            list(&mut it.m_namedReveals, xfer, |it, xfer| {
                it.m_revealName.xfer(xfer)?;
                it.m_waypointName.xfer(xfer)?;
                it.m_radiusToReveal.xfer(xfer)?;
                it.m_playerName.xfer(xfer)
            })?;
            list(&mut it.m_allObjectTypeLists, xfer, |it, xfer| {
                xferVersion(xfer, 1)?;
                it.m_listName.xfer(xfer)?;
                list(&mut it.m_objectTypes, xfer, |it, xfer| it.xfer(xfer))
            })?
        }
        if version >= 3 {
            it.m_objectsShouldReceiveDifficultyBonus.xfer(xfer)?
        }
        if version >= 4 {
            it.m_currentTrackName.xfer(xfer)?
        }
        if version >= 5 {
            it.m_ChooseVictimAlwaysUsesNormal.xfer(xfer)?
        }
        // We are doing a load.  If there is no fade active, do a black fade in to start.
        if isLoading && it.m_fade == ScriptEngine_TFade::FADE_NONE {
            it.fadeIn()
        }
        Ok(())
    })
}
