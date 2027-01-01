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

//! Translated to Rust and changed: StructureCollapseUpdate.cpp: a building whose health is gone stands for a moment, and then sinks into itself, with bursts on the way.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct StructureCollapseUpdate : UpdateModule, version 1 {
        m_collapseFrame: u32, save;
        m_burstFrame: u32, save;
        m_collapseState: StructureCollapseUpdate_StructureCollapseStateType = StructureCollapseUpdate_StructureCollapseStateType::COLLAPSESTATE_STANDING, save;
        m_collapseVelocity: Real, save;
        m_currentHeight: Real, save;
    }
}
class!(StructureCollapseUpdate = classes::STRUCTURE_COLLAPSE_UPDATE, private, is UpdateModule BehaviorModule);

impl StructureCollapseUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|w, this| Self::update(w, this.cast())),
        onDie: Some(|w, this, damageInfo| Self::onDie(w, own(this), damageInfo)),
        ..ModuleClass::of::<Self>()
    };

    fn onDie(w: &mut Now, this: Idx<Self>, damageInfo: &DamageInfo) {
        let (d, now) = (data::<StructureCollapseUpdateModuleData>(w, this), w.getFrame());
        let Some(obj) = w.owner::<_, Object>(this).filter(|obj| isDieApplicable(w, &d.m_dieMuxData, *obj, damageInfo)) else { return };
        if let Some(ai) = w[obj].m_ai {
            markAsDead(w, obj, ai)
        }
        // deselect this object for all players.
        GameLogic_deselectObject(w, obj);
        // beginStructureCollapse
        let delay = w.int(d.m_minCollapseDelay, d.m_maxCollapseDelay);
        w[this].m_collapseFrame = now.wrapping_add(delay as u32);
        Self::doPhaseStuff(w, obj, d, StructureCollapsePhaseType::SCPHASE_INITIAL);
        (w[this].m_collapseState, w[this].m_currentHeight) = (Collapse::COLLAPSESTATE_WAITINGFORCOLLAPSESTART, 0.0);
        let mut me = w.be(obj);
        let mine = me.mine(this);
        me.awaken(mine, now + UPDATE_SLEEP_NONE)
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (d, now, me) = (data::<StructureCollapseUpdateModuleData>(w, this.idx()), w.getFrame(), w.me());
        if w[this].m_collapseState == Collapse::COLLAPSESTATE_STANDING {
            return UPDATE_SLEEP_FOREVER;
        }
        // We are in the dramatic pause between when the building has lost all its hit points and when it starts toppling over.
        if w[this].m_collapseState == Collapse::COLLAPSESTATE_WAITINGFORCOLLAPSESTART {
            seen::shudder(w, d.m_maxShudder, 0.0);
            if now >= w[this].m_collapseFrame {
                w[this].m_collapseState = Collapse::COLLAPSESTATE_COLLAPSING;
                Self::phase(w, this, StructureCollapsePhaseType::SCPHASE_BURST);
                let delay = w.int(d.m_minBurstDelay, d.m_maxBurstDelay);
                w[this].m_burstFrame = now.wrapping_add(delay as u32)
            }
        }
        // The building is in the process of falling over.
        if w[this].m_collapseState == Collapse::COLLAPSESTATE_COLLAPSING {
            let gravity = rules(w).TheGlobalData.m_gravity;
            let it = &mut w[this];
            it.m_currentHeight -= it.m_collapseVelocity;
            // The last product is a double in the C++.
            it.m_collapseVelocity = (it.m_collapseVelocity as f64 - gravity as f64 * (1.0 - d.m_collapseDamping as f64)) as Real;
            let (height, isBurst) = (it.m_currentHeight, now >= it.m_burstFrame);
            seen::shudder(w, d.m_maxShudder, height);
            if isBurst {
                let isBig = w.int(1, d.m_bigBurstFrequency) == 1;
                Self::phase(w, this, if isBig { StructureCollapsePhaseType::SCPHASE_BURST } else { StructureCollapsePhaseType::SCPHASE_DELAY });
                let delay = w.int(d.m_minBurstDelay, d.m_maxBurstDelay);
                w[this].m_burstFrame = w[this].m_burstFrame.wrapping_add(delay as u32)
            }
            if w[this].m_currentHeight + Object::getTemplate(w, me.idx()).m_geometryInfo.getMaxHeightAbovePosition() <= 0.0 {
                w[this].m_collapseState = Collapse::COLLAPSESTATE_DONE;
                Self::phase(w, this, StructureCollapsePhaseType::SCPHASE_FINAL);
                let seen = &mut w[me].m_modelCondition;
                seen.set(ModelConditionFlagType::MODELCONDITION_RUBBLE, false);
                seen.set(ModelConditionFlagType::MODELCONDITION_POST_COLLAPSE, true);
                // doCollapseDoneStuff
                let me = me.idx();
                w.then(rank::MAKE, me, move |w| BoneFXUpdate::stopAllBoneFX(w, me));
                let angle = w[me].getOrientation();
                setOrientation(w, angle);
                seen::shudder(w, 0.0, 0.0);
                return UPDATE_SLEEP_FOREVER;
            }
        }
        UPDATE_SLEEP_NONE
    }
    fn phase(w: &mut W, this: Mine<Self>, scphase: StructureCollapsePhaseType) {
        let (me, this) = (w.me().idx(), this.idx());
        w.then(rank::MAKE, me, move |w| Self::doPhaseStuff(w, me, data::<StructureCollapseUpdateModuleData>(w, this), scphase))
    }

    /// So many of its effects and of its wrecks for this part of the collapse, none of them twice
    fn doPhaseStuff(w: &mut Now, obj: Obj, d: &StructureCollapseUpdateModuleData, scphase: StructureCollapsePhaseType) {
        let (phase, pos) = (scphase.0 as usize, *w[obj].getPosition());
        for i in buildNonDupRandomIndexList(w, d.m_fxs[phase].len(), d.m_fxCount[phase]) {
            effectAt(&mut w.be(obj), d.m_fxs[phase][i], &pos)
        }
        // At its place and not by it: nothing is turned with the building but what is made.
        let angle = if RTS::GENERALS() { INVALID_ANGLE } else { w[obj].getOrientation() };
        for i in buildNonDupRandomIndexList(w, d.m_ocls[phase].len(), d.m_oclCount[phase]) {
            createAtPosition(w, d.m_ocls[phase][i], Some(obj), &pos, None, angle, 0);
        }
    }
}
type Collapse = StructureCollapseUpdate_StructureCollapseStateType;

pub(crate) fn buildNonDupRandomIndexList(w: &mut Now, range: usize, count: u32) -> Vec<usize> {
    let mut idxList = Vec::new();
    // Of fewer than are wanted the original would look for one for ever.
    while range > 0 && idxList.len() < (count as usize).min(range) {
        let idx = w.int(0, range as i32 - 1) as usize;
        if !idxList.contains(&idx) {
            idxList.push(idx)
        }
    }
    idxList
}
