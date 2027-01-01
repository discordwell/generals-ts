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

//! Translated to Rust and changed: SpyVisionUpdate.cpp and SpyVisionUpdate.h: its player sees what all enemies see, or some kinds of their units: for a while, or as long as it stands.

use crate::*;
use fields::fields;
use math::basetype::RTS;
use object::*;
use world::BehaviorModule;

fields! {
    #[derive(Clone)]
    pub struct SpyVisionUpdate : UpdateModule, version 2 (generals 1) {
        m_deactivateFrame: u32, save;
        /// The first game goes by the frame above when it is loaded.
        m_currentlyActive: bool, save(zero hour);
        m_resetTimersNextUpdate: bool, save(since 2);
        /// sabotaged, emp'd, etc.
        m_disabledUntilFrame: u32, save(since 2);
        m_upgradeMux: UpgradeMux, state;
    }
}
class!(SpyVisionUpdate = classes::SPY_VISION_UPDATE, private, is UpdateModule BehaviorModule);

impl SpyVisionUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|w, this| Self::update(w, this.cast())),
        upgradeMux: Some(upgradeMux!(SpyVisionUpdate, SpyVisionUpdateModuleData)),
        upgradeImplementation: Some(|w, this| {
            let data = data::<SpyVisionUpdateModuleData>(w, this);
            if data.m_needsUpgrade && !w[own::<Self>(this)].m_upgradeMux.m_upgradeExecuted {
                // If zero, will turn on permanently.  And it does the wake up setting
                Self::activateSpyVision(w, own(this), data.m_selfPoweredDuration)
            }
        }),
        // If on, flick the switch real fast to get everything to update for the new owner
        onCapture: Some(|w, this, old, new| {
            if w[own::<Self>(this)].m_currentlyActive && !RTS::GENERALS() {
                Self::doActivationWork(w, own(this), old, false);
                Self::doActivationWork(w, own(this), new, true)
            }
        }),
        // In the first game nobody hears of it.
        onDisabledEdge: Some(|w, this, nowDisabled| {
            if !RTS::GENERALS() {
                Self::setDisabledUntilFrame(w, own(this), if nowDisabled { u32::MAX } else { 0 })
            }
        }),
        loadPostProcess: Some(|w, this| {
            let this = own::<Self>(this);
            if RTS::GENERALS() {
                w[this].m_currentlyActive = w[this].m_deactivateFrame != 0
            } else if w.isOptimized()
                && w[this].m_currentlyActive
                && let Some(byWhom) = w.owner::<_, Object>(this).and_then(|me| Object::getPlayerIndex(w, me))
            {
                let spy = Self::spyFor(w, this, byWhom);
                for enemy in w.the::<PlayerList>().m_enemies[byWhom as usize].iter() {
                    let enemy = w.the::<PlayerList>().getNthPlayer(enemy);
                    w[enemy].m_spies.push(spy.clone())
                }
            }
        }),
        // If I was left on at the time of death, then turn me off.
        onDelete: Some(|w, this| Self::turn(w, own(this), false)),
        ..ModuleClass::of::<Self>()
    };

    /// For so many frames, or for ever with 0
    pub fn activateSpyVision(w: &mut Now, this: Idx<Self>, duration: u32) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        w[this].m_deactivateFrame = if duration == 0 { u32::MAX } else { w.getFrame().wrapping_add(duration) };
        if let Some(player) = Object::getPlayerIndex(w, me) {
            Self::doActivationWork(w, this, player, true)
        }
        wake(w, me, this, if duration == 0 { UPDATE_SLEEP_FOREVER } else { duration })
    }
    pub fn setDisabledUntilFrame(w: &mut Now, this: Idx<Self>, frame: u32) {
        let (Some(me), now) = (w.owner::<_, Object>(this), w.getFrame()) else { return };
        // Mark it so we can turn it on again on next update.
        w[this].m_resetTimersNextUpdate = true;
        if frame > now {
            // Turn off the spy vision now since we are disabled, and sleep until the disabled has expired.
            Self::turn(w, this, false);
            w[this].m_disabledUntilFrame = frame;
            wake(w, me, this, (frame - now).min(UPDATE_SLEEP_FOREVER))
        } else {
            // Else it is a wakeup message.  Update does the turning on.
            w[this].m_disabledUntilFrame = now;
            wake(w, me, this, UPDATE_SLEEP_NONE)
        }
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let data = data::<SpyVisionUpdateModuleData>(w, this.idx());
        let (me, it, now) = (w.me().idx(), this.idx(), w.getFrame());
        // Once disable has complete and we are waking up from it, then reset the interval so it has to wait before going on again. If it doesn't have an interval, we turn it on immediately, but only for self powered objects.
        if std::mem::take(&mut w[this].m_resetTimersNextUpdate) && data.m_selfPowered {
            if data.m_selfPoweredInterval != 0 {
                return data.m_selfPoweredInterval;
            }
            w[this].m_currentlyActive = true;
            w.then(rank::COUNT, me, move |w| Self::spy(w, it, true));
            return UPDATE_SLEEP_FOREVER;
        }
        let wasActive = w[this].m_currentlyActive;
        if wasActive && w[this].m_deactivateFrame <= now {
            (w[this].m_currentlyActive, w[this].m_deactivateFrame) = (false, 0);
            w.then(rank::COUNT, me, move |w| Self::spy(w, it, false))
        } else if !wasActive && data.m_selfPowered {
            w[this].m_currentlyActive = true;
            w[this].m_deactivateFrame = if data.m_selfPoweredDuration == 0 { u32::MAX } else { now.wrapping_add(data.m_selfPoweredDuration) };
            w.then(rank::COUNT, me, move |w| Self::spy(w, it, true))
        }
        match (data.m_selfPowered, w[this].m_currentlyActive) {
            (false, _) => UPDATE_SLEEP_FOREVER,
            (true, true) => data.m_selfPoweredDuration,
            (true, false) => data.m_selfPoweredInterval,
        }
    }

    /// On or off, unless it is that already
    fn turn(w: &mut Now, this: Idx<Self>, setting: bool) {
        if w[this].m_currentlyActive != setting {
            w[this].m_currentlyActive = setting;
            Self::spy(w, this, setting)
        }
    }
    fn spy(w: &mut Now, this: Idx<Self>, setting: bool) {
        if let Some(player) = w.owner::<_, Object>(this).and_then(|me| Object::getPlayerIndex(w, me)) {
            Self::doActivationWork(w, this, player, setting)
        }
    }
    fn spyFor(w: &W, this: Idx<Self>, m_byWhom: u8) -> Spy {
        Spy { m_whichUnits: data::<SpyVisionUpdateModuleData>(w, this).m_spyOnKindof, m_byWhom }
    }
    fn doActivationWork(w: &mut Now, this: Idx<Self>, playerToSetFor: u8, setting: bool) {
        let spy = Self::spyFor(w, this, playerToSetFor);
        // A closed fault: who is spied upon is noted with him, so whoever comes to him later counts too, and ends with it although he is no enemy any more.
        let isNoted = w.isOptimized() && !RTS::GENERALS();
        let list = w.the::<PlayerList>();
        let enemies = list.m_enemies[playerToSetFor as usize];
        let players: Vec<Idx<Player>> =
            (0..list.getPlayerCount() as u8).filter(|player| enemies.has(*player) || isNoted && !setting).map(|player| list.getNthPlayer(player)).collect();
        // All that they have looks anew.
        PartitionManager_manyLooks(w, &mut |w| {
            for enemy in players.iter().copied() {
                if RTS::GENERALS() {
                    let it = &mut w[enemy];
                    if spies(&mut it.m_visionSpiedBy, &mut it.m_visionSpiedMask, setting, playerToSetFor) {
                        Player::objects(w, enemy).collect::<Vec<_>>().into_iter().for_each(|it| Object_handlePartitionCellMaintenance(w, it))
                    }
                    continue;
                }
                if isNoted {
                    let spies = &mut w[enemy].m_spies;
                    match spies.iter().position(|it| *it == spy) {
                        _ if setting => spies.push(spy.clone()),
                        Some(at) => _ = spies.remove(at),
                        None => continue,
                    }
                }
                let spied: Vec<Obj> = Player::objects(w, enemy).filter(|it| Object::isAnyKindOf(w, *it, spy.m_whichUnits)).collect();
                spied.into_iter().for_each(|it| setVisionSpied(w, it, setting, playerToSetFor))
            }
        });
        w[this].m_currentlyActive = setting
    }
}

/// Object::setVisionSpied: what it sees that player sees too, as long as anybody does this for him.
pub fn setVisionSpied(w: &mut Now, this: Obj, setting: bool, byWhom: u8) {
    let Some(more) = w[this].m_more else { return };
    let it = &mut w[more];
    if spies(&mut it.m_visionSpiedBy, &mut it.m_visionSpiedMask, setting, byWhom) {
        Object_handlePartitionCellMaintenance(w, this)
    }
}
/// Whether this is the first one or the last
fn spies(counts: &mut PerPlayer, mask: &mut Players, setting: bool, byWhom: u8) -> bool {
    let count = counts.of(byWhom);
    *count += if setting { 1 } else { -1 };
    let isEdge = *count == setting as i32;
    if isEdge {
        mask.set(byWhom, setting)
    }
    isEdge
}
