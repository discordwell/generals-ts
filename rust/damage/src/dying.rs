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

//! What all ways to die have in common.

use crate::*;
use enums::*;
use object::*;
use world::{Class, Is};

/// AIUpdateInterface::markAsDead
pub(crate) fn markAsDead(w: &mut Now, obj: Obj, ai: Idx<AIUpdateInterface>) {
    let mut him = w.be(obj);
    let ai = him.mine(ai);
    AIUpdateInterface_markAsDead(&mut him, ai)
}
/// setWakeFrame of a module of somebody, from a deed
pub(crate) fn sleepOf<T: Class + Is<UpdateModule>>(w: &mut Now, obj: Obj, module: Idx<T>, sleep: SleepTime) {
    let mut him = w.be(obj);
    let module = him.mine(module);
    setWakeFrame(&mut him, module, sleep)
}
/// The effect that he makes now, and what he throws about
pub(crate) fn burst(w: &mut Now, obj: Obj, fx: FXListRef, ocl: ObjectCreationListRef) {
    effectOn(&mut w.be(obj), fx, obj);
    createForObject(w, ocl, obj, None, 0);
}
/// The same from his own turn
pub(crate) fn burstLater(w: &mut W, fx: FXListRef, ocl: ObjectCreationListRef) {
    let me = w.me().idx();
    effectOn(w, fx, me);
    if ocl.is_some() {
        w.then(rank::MAKE, me, move |w| {
            createForObject(w, ocl, me, None, 0);
        })
    }
}
/// setDisabled( DISABLED_HELD ) of whose turn it is
pub(crate) fn hold(w: &mut W) {
    let me = w.me().idx();
    if !w[me].isDisabledByType(DisabledType::DISABLED_HELD) {
        w.then(rank::ORDER, me, move |w| Object_setDisabledUntil(w, me, DisabledType::DISABLED_HELD, UPDATE_SLEEP_FOREVER))
    }
}
/// The object of whose turn it is goes at the end of the frame.
pub fn destroyMyself(w: &mut W) {
    let me = w.me().idx();
    w.then(rank::MAKE, me, move |w| TheGameLogic_destroyObject(w, me))
}
/// One of a list by chance. Nothing is drawn for an empty one, and what is drawn may be nothing.
pub(crate) fn oneOf<T>(w: &mut Now, all: &[Ref<T>]) -> Option<Ref<T>> {
    if all.is_empty() {
        return None;
    }
    let i = w.int(0, all.len() as i32 - 1);
    Some(all[i as usize]).filter(|it| it.is_some())
}
/// ThingFactory::findTemplate: a template by its name, or none
pub(crate) fn thingNamed(w: &W, name: &AsciiString) -> ThingTemplateRef {
    let rules = rules(w);
    rules.TheNameKeyGenerator.findKey(name).map_or(ThingTemplateRef::NONE, |key| rules.TheThingFactory.find(key))
}
pub(crate) fn weaponNamed(w: &W, name: &AsciiString) -> WeaponTemplateRef {
    let rules = rules(w);
    rules.TheNameKeyGenerator.findKey(name).map_or(WeaponTemplateRef::NONE, |key| rules.TheWeaponStore.find(key))
}

/// Of setCorrectDamageState, when a building has no health left: it is only as high as its rubble, and the path finder has to know, as rubble pathfinds differently. Who is found where does not change with that.
pub(crate) fn becomeRubble(w: &mut Now, obj: Obj) {
    let height = Object::getTemplate(w, obj).m_structureRubbleHeight as Real;
    let height = if height <= 0.0 { rules(w).TheGlobalData.m_defaultStructureRubbleHeight } else { height };
    w[obj].m_geometryInfo.setMaxHeightAbovePosition(height);
    Pathfinder_removeObjectFromPathfindMap(w, obj);
    Pathfinder_addObjectToPathfindMap(w, obj)
}
/// What his own player hears when somebody has killed him.
pub(crate) fn tellOwner(w: &mut Now, obj: Obj, damageInfo: &DamageInfo) {
    let is = |w: &W, kind| Object::isKindOf(w, obj, kind);
    if damageInfo.in_.m_sourceID == w.getID(obj) {
        return;
    }
    if is(w, KindOfType::KINDOF_STRUCTURE) && is(w, KindOfType::KINDOF_MP_COUNT_FOR_VICTORY) {
        evaTo(&mut w.be(obj), obj, EvaMessage::EVA_BuldingLost)
    } else if is(w, KindOfType::KINDOF_INFANTRY) || is(w, KindOfType::KINDOF_VEHICLE) {
        evaTo(&mut w.be(obj), obj, EvaMessage::EVA_UnitLost);
        // Create a fake radar event so the user can use the spacebar to quickly jump to this!
        if let Some(player) = Object::getPlayerIndex(w, obj) {
            let (who, pos) = (w.getID(obj), *w[obj].getPosition());
            show(&mut w.be(obj), Audience::Player(player), Seen::Radar { event: RadarEventType::RADAR_EVENT_FAKE.0, who, pos })
        }
    }
}
/// The first game has the cries of the dying in the things themselves, and not in effects.
pub(crate) fn playSoundOfDeath(w: &mut Now, obj: Obj, deathType: DeathType) {
    let sounds = &Object::getTemplate(w, obj).m_audioarray;
    // If we were killed by fire, or by poison, we should play those die sounds instead of the usual sound
    let special = match deathType {
        DeathType::DEATH_BURNED => &sounds[TTAUDIO_soundDieFire as usize],
        DeathType::DEATH_POISONED | DeathType::DEATH_POISONED_BETA => &sounds[TTAUDIO_soundDieToxin as usize],
        _ => &sounds[TTAUDIO_soundDie as usize],
    };
    // Use the position. Next frame, when this unit is gone, this sound would be clipped. - jkmcd
    let (sound, pos) = (if special.is_empty() { &sounds[TTAUDIO_soundDie as usize] } else { special }, *w[obj].getPosition());
    soundOfMineAt(&mut w.be(obj), sound, &pos)
}
/// After how many steps something comes again that is due when more than `delay` is over, or as much. The original counts whole frames, and what comes again and again would come more often in steps of half a frame.
pub(crate) fn wholeFrames(w: &W, delay: Real, isMore: bool) -> u32 {
    let (each, frames) = (stepsPerFrame(w), delay / stepsPerFrame(w));
    ((if isMore { frames.floor() + 1.0 } else { frames.ceil() }) * each) as u32
}
