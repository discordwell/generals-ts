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

//! Translated to Rust and changed: of ScriptActions.cpp and ScriptConditions.cpp what has to do with who sits at the screen: camera, films, speeches, sounds, texts, windows, what is selected.
//!
//! **To the page** goes an action as it stands, by its place among the scripts of the game: the page has the same scripts and does with it what the original's client does. **From the page** comes what scripts wait for: that a film or a
//! way of the camera has come to its end, and that somebody has pressed a button of which a script knows. Such an answer is an order like any other, so in a room all get it in the same frame.

use crate::conditions::playerOf;
use crate::engine::*;
use crate::scripts::*;
use crate::templates::actionTemplate;
use enums::*;
use ground::TerrainLogic;
use object::*;
use players::VictoryConditions;
use text::{AsciiString, equalNoCase};
use world::{Idx, Now, W};

/// Which action: of this script, among its actions or its false ones
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct ActionRef {
    pub script: ScriptRef,
    pub isFalse: bool,
    pub place: u16,
}
pub(crate) fn showAction(w: &mut Now, ActionRef { script, isFalse, place }: ActionRef) {
    let it = w.the_mut::<ScriptEngine>();
    let all = it.m_scripts.clone();
    let of = &all.scripts[script as usize];
    let action = &(if isFalse { &of.m_actionFalse } else { &of.m_action })[place as usize];
    if it.m_hasPage && movesCamera(action.m_actionType) {
        it.m_cameraMoves = true;
        it.m_cameraSent += 1
    }
    // One who plays alone has a page that stands still.
    if it.m_isCrew
        && action.m_actionType == ScriptAction_ScriptActionType::INGAME_POPUP_MESSAGE
        && action.m_parms.get(4).is_some_and(|isPaused| isPaused.getInt() != 0)
    {
        it.m_popups += 1;
        it.m_popup = it.m_popups
    }
    it.m_freezeForCamera |= action.m_actionType == ScriptAction_ScriptActionType::CAMERA_MOD_FREEZE_TIME;
    let it = engine(w);
    let number = |team: Option<Idx<Team>>| team.map_or(0, |team| w[team].m_id);
    let whom = Whom {
        callingTeam: number(it.m_callingTeam),
        conditionTeam: number(it.m_conditionTeam),
        object: it.m_callingObject.map_or(ObjectID::INVALID_ID, |object| w.getID(object)),
        player: it.m_currentPlayer.map_or(-1, |player| w[player].m_playerIndex as i32),
    };
    if it.m_isCrew {
        let done = [script as i32, isFalse as i32, place as i32, whom.callingTeam as i32, whom.conditionTeam as i32, whom.object.0, whom.player];
        let shown = &mut w.the_mut::<ScriptEngine>().m_shown;
        shown.retain(|it| it[..3] != done[..3]);
        shown.push(done)
    }
    let (audience, numbers) = ownWords(w, action);
    w.the_mut::<Shown>().0.push((audience, Seen::Script { script, isFalse, place, whom, numbers }))
}
/// What a label of an event of a pack says behind its name, as `PACK:Event7 to=2 wave=Pack.c.wave` (`ownWords` in src/engine/events.ts): for whom alone it is, and which counters stand in it
fn ownWords(w: &W, action: &ScriptAction) -> (Audience, Vec<i32>) {
    let it = engine(w);
    let (mut audience, mut numbers) = (Audience::All, Vec::new());
    let words = action.m_parms.iter().find(|it| it.m_string.starts_with(b"PACK:Event")).map_or(&[][..], |it| &it.m_string[..]);
    for (name, its) in words.split(|c| *c == b' ').filter_map(|pair| pair.iter().position(|c| *c == b'=').map(|at| (&pair[..at], &pair[at + 1..]))) {
        match name {
            b"to" => {
                let name = [b"player", its].concat();
                audience = Audience::Player(it.m_playerNames.iter().position(|it| it[..] == name[..]).map_or(u8::MAX, |at| at as u8))
            }
            b"player" | b"killer" => {}
            _ => numbers.push(it.getCounter(its).map_or(0, |it| it.value)),
        }
    }
    (audience, numbers)
}
fn movesCamera(action: ScriptAction_ScriptActionType) -> bool {
    use ScriptAction_ScriptActionType as T;
    let moves = [
        T::MOVE_CAMERA_TO,
        T::ZOOM_CAMERA,
        T::PITCH_CAMERA,
        T::SETUP_CAMERA,
        T::MOVE_CAMERA_ALONG_WAYPOINT_PATH,
        T::ROTATE_CAMERA,
        T::RESET_CAMERA,
        T::CAMERA_LOOK_TOWARD_OBJECT,
        T::CAMERA_LOOK_TOWARD_WAYPOINT,
    ];
    moves.contains(&action)
}

/// What the page tells the scripts
#[derive(Clone, PartialEq, Debug)]
pub enum Answer {
    /// View::isCameraMovementFinished, and View::isTimeFrozen behind it: a turn or a way of the camera lets time go on when it ends, and a zoom alone leaves that to the next one.
    /// `number`: where several lead the army, how many times it had been sent somewhere. The first of them who says it counts, and a late one does not end the next way.
    CameraMovementFinished { isTimeFrozen: bool, number: Option<u32> },
    /// notifyOfCompletedVideo
    VideoCompleted(AsciiString),
    /// signalUIInteract: a button was pressed, and the flag of this name is true for one turn.
    UIInteract(AsciiString),
    /// The piece of music that is heard, and how many times it has come to its end
    MusicTrack(AsciiString, i32),
    /// Where several lead the army: how long the sounds of `m_audioLengths` are, since each may have them in another language. Whoever says it first counts.
    SoundLengths(Vec<i32>),
    /// The window with this number has been read, for which time stands still.
    PopupRead(u32),
}
impl ScriptEngine {
    pub fn hear(w: &mut Now, answer: Answer) {
        let it = w.the_mut::<ScriptEngine>();
        match answer {
            Answer::CameraMovementFinished { isTimeFrozen, number } => {
                if number.is_none_or(|number| number == it.m_cameraSent) {
                    (it.m_cameraMoves, it.m_freezeForCamera) = (false, isTimeFrozen)
                }
            }
            Answer::VideoCompleted(name) => it.m_completedVideo.push(name),
            Answer::UIInteract(name) => it.m_uiInteractions.insert(0, name),
            Answer::MusicTrack(name, times) => it.m_musicTrack = (name, times),
            Answer::SoundLengths(all) => {
                it.m_audioLengths.values_mut().zip(all).filter(|(of, _)| **of < 0.0).for_each(|(of, length)| *of = length.max(0) as f32)
            }
            Answer::PopupRead(number) => {
                if number == it.m_popup {
                    it.m_popup = 0
                }
            }
        }
    }
    /// Of the script `script` its action: for whoever shows it
    /// Of which side a script is, and its place among all of that side. None: it is a stand-in's.
    pub fn sideOf(&self, script: ScriptRef) -> Option<(usize, ScriptRef)> {
        self.m_scripts.sideOf(script)
    }
    pub fn actionName(&self, script: ScriptRef, isFalse: bool, place: u16) -> &'static str {
        let script = &self.m_scripts.scripts[script as usize];
        let actions = if isFalse { &script.m_actionFalse } else { &script.m_action };
        actionTemplate(actions[place as usize].m_actionType).m_internalName
    }
}

pub(crate) fn isCameraMovementFinished(w: &mut Now, _: &Condition, _: &[Parameter]) -> bool {
    !engine(w).m_cameraMoves
}
/// Nobody waits for a film that nobody shows.
pub(crate) fn hasFinishedVideo(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let it = w.the_mut::<ScriptEngine>();
    let at = it.m_completedVideo.iter().position(|name| name == p[0].getString());
    !it.m_hasPage || at.map(|at| it.m_completedVideo.remove(at)).is_some()
}
/// isSpeechComplete and isAudioComplete: as long as it takes, from when somebody asks first
fn hasFinished(w: &mut Now, name: &AsciiString, of: fn(&mut ScriptEngine) -> &mut Vec<(AsciiString, u32)>) -> bool {
    let (now, steps) = (w.getFrame(), w.steps());
    let it = w.the_mut::<ScriptEngine>();
    let length = it.m_audioLengths.get(name).copied().unwrap_or(0.0);
    if length < 0.0 {
        return false;
    }
    let all = of(it);
    let at = all.iter().position(|it| it.0 == *name).unwrap_or_else(|| {
        let turns = math::real::toInt(length / (1000.0 / 30.0)) as u32;
        all.insert(0, (name.clone(), now + turns * steps / 30));
        0
    });
    now >= all[at].1 && {
        all.remove(at);
        true
    }
}
pub(crate) fn hasFinishedSpeech(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    hasFinished(w, p[0].getString(), |it| &mut it.m_testingSpeech)
}
pub(crate) fn hasFinishedAudio(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    hasFinished(w, p[0].getString(), |it| &mut it.m_testingAudio)
}
/// It is heard now, and has been through so many times.
pub(crate) fn hasMusicTrackCompleted(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let (name, times) = &engine(w).m_musicTrack;
    !name.is_empty() && name == p[0].getString() && *times >= p[1].getInt()
}
pub(crate) fn isNamedSelected(w: &mut Now, _: &Condition, p: &[Parameter]) -> bool {
    let Some(player) = ScriptEngine::getLocalPlayer(w) else { return false };
    let Some(unit) = engine(w).getUnitNamed(p[0].getString()) else { return false };
    crate::party::together(w, player).iter().flatten().any(|player| InGameUI_isSelected(w, w[*player].m_playerIndex, unit))
}

/// Which file of a sound is heard the page says for itself. The original draws it from the logic's random numbers when a script plays it, and so does this engine where it goes by the original's.
fn playSound(w: &mut Now, name: &AsciiString) {
    if w.isOptimized() || equalNoCase(name, b"NoSound") {
        return;
    }
    if let Some(info) = rules(w).TheAudio.get(name) {
        info.drawn().for_each(|count| _ = w.int(0, count - 1))
    }
}
pub(crate) fn playSoundEffect(w: &mut Now, p: &[Parameter]) {
    playSound(w, p[0].getString())
}
pub(crate) fn playSoundEffectAt(w: &mut Now, p: &[Parameter]) {
    if w.the::<TerrainLogic>().m_waypoints.getWaypointByName(p[1].getString()).is_some() {
        playSound(w, p[0].getString())
    }
}
pub(crate) fn soundPlayFromNamed(w: &mut Now, p: &[Parameter]) {
    if engine(w).getUnitNamed(p[1].getString()).is_some() {
        playSound(w, p[0].getString())
    }
}

/// Who sits at the screen, and whether he only watches
fn local(w: &W) -> Option<(u8, bool)> {
    let player = engine(w).m_localPlayer?;
    Some((player, w[w.the::<PlayerList>().getNthPlayer(player)].m_observer))
}
fn isLocal(w: &W, is: impl Fn(&W, u8) -> bool) -> bool {
    local(w).is_some_and(|(player, isWatching)| !isWatching && is(w, player))
}
pub(crate) fn isLocalAlliedVictory(w: &mut Now, _: &Condition, _: &[Parameter]) -> bool {
    isLocal(w, VictoryConditions::hasAchievedVictory)
}
pub(crate) fn isLocalAlliedDefeat(w: &mut Now, _: &Condition, _: &[Parameter]) -> bool {
    // For whoever watches, the battle is over as soon as one side is left.
    match local(w) {
        Some((_, true)) => w.the::<VictoryConditions>().m_singleAllianceRemaining,
        _ => isLocal(w, VictoryConditions::hasBeenDefeated),
    }
}
pub(crate) fn isLocalDefeat(w: &mut Now, _: &Condition, _: &[Parameter]) -> bool {
    isLocal(w, |w, player| VictoryConditions::hasSinglePlayerBeenDefeated(w, player) && !VictoryConditions::hasBeenDefeated(w, player))
}
/// Who is meant when the people's units stop or go on
pub(crate) fn idleAllUnits(w: &mut Now, _: &[Parameter]) {
    for player in w.the::<PlayerList>().m_players.clone() {
        if w[player].m_playerType == PlayerType::PLAYER_HUMAN {
            for obj in Player::objects(w, player).filter(|obj| !Object::isKindOf(w, *obj, KindOfType::KINDOF_STRUCTURE)).collect::<Vec<_>>() {
                // force it to move to its position to make it stop.
                let pos = *w[obj].getPosition();
                crate::actions::order(w, obj, AICommandParms { m_pos: pos, ..crate::actions::command(AICommandType::AICMD_MOVE_TO_POSITION) })
            }
        }
    }
}
pub(crate) fn doPlayerExitAllBuildings(w: &mut Now, p: &[Parameter]) {
    let Some(player) = playerOf(w, &p[0]) else { return };
    // Tell everything that has stuff in it to kick them all out. And check for building so you don't unload transports in the ungarrison command
    for obj in Player::objects(w, player).filter(|obj| Object::isKindOf(w, *obj, KindOfType::KINDOF_STRUCTURE)).collect::<Vec<_>>() {
        crate::actions::order(w, obj, crate::actions::command(AICommandType::AICMD_EVACUATE))
    }
}
