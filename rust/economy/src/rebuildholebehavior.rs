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

//! Translated to Rust and changed: RebuildHoleBehavior.cpp: the hole that a building of the GLA leaves. A worker comes out of it after a while and builds it again.

use crate::*;
use damage::*;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;
use world::{Idx, Now, W};

fields! {
    #[derive(Clone)]
    pub struct RebuildHoleBehavior : UpdateModule, version 2 {
        /// id of the worker that will rebuild us
        m_workerID: ObjectID = ObjectID::INVALID_ID, save;
        /// ID of the object we're reconstructing
        m_reconstructingID: ObjectID = ObjectID::INVALID_ID, save;
        /// Object that was killed and therefore the object that created this hole
        m_spawnerObjectID: ObjectID = ObjectID::INVALID_ID, save(since 2);
        /// when this reaches zero we spawn a worker after death
        m_workerWaitCounter: u32, save;
        /// template of the worker to make
        m_workerTemplate: ThingTemplateRef, save;
        /// what we are rebuilding
        m_rebuildTemplate: ThingTemplateRef, save;
    }
}
class!(RebuildHoleBehavior = classes::REBUILD_HOLE_BEHAVIOR, shared, is UpdateModule BehaviorModule);

impl RebuildHoleBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        // What it does concerns others too, his worker and his building, so it is one deed.
        update: Some(|w, this| {
            w.then(rank::MAKE, w.me().idx(), move |w| Self::work(w, this.idx().cast(), w.me().idx()));
            UPDATE_SLEEP_NONE
        }),
        onDie: Some(Self::onDie),
        // ensure that our generated worker is destroyed, just in case someone decides to destroy (not kill) us...
        onDelete: Some(|w, this| Self::destroyWorker(w, own(this))),
        ..ModuleClass::of::<Self>()
    };
    pub fn of(w: &W, hole: Obj) -> Option<Idx<RebuildHoleBehavior>> {
        Object::findModule(w, hole)
    }
    /// What this hole builds again. Who it was that has died here, is likely gone already.
    pub fn startRebuildProcess(w: &mut Now, hole: Obj, rebuild: ThingTemplateRef, spawnerID: ObjectID) {
        let Some(this) = Self::of(w, hole) else { return };
        (w[this].m_rebuildTemplate, w[this].m_spawnerObjectID) = (rebuild, spawnerID);
        Self::newWorkerRespawnProcess(w, this, hole)
    }
    /// we need to start all the timers and ID ties to make a new worker at the correct time
    fn newWorkerRespawnProcess(w: &mut Now, this: Idx<Self>, hole: Obj) {
        // if we have an existing worker, get rid of it
        Self::destroyWorker(w, this);
        w[this].m_workerWaitCounter = data::<RebuildHoleBehaviorModuleData>(w, this).m_workerRespawnDelay as u32;
        // this method is called when a worker needs to be respawned from the hole.  One of those situations is where the building was killed.  Since during building reconstruction we made the hole "effectively not here" we
        // will always want to make the hole "here again" (able to be selected, targeted by the AI etc) because it's the "focus" of this small area again
        w[hole].setStatus(ObjectStatusTypes::OBJECT_STATUS_MASKED, false)
    }
    fn destroyWorker(w: &mut Now, this: Idx<Self>) {
        let worker = std::mem::take(&mut w[this].m_workerID);
        if let Some(worker) = w.findObjectByID(worker) {
            TheGameLogic_destroyObject(w, worker)
        }
    }
    /// RebuildHoleBehavior::update
    fn work(w: &mut Now, this: Idx<Self>, hole: Obj) {
        // if the worker is no longer there, start the respawning process for a worker again
        let worker = w.findObjectByID(w[this].m_workerID);
        if w[this].m_workerID != ObjectID::INVALID_ID && worker.is_none() {
            Self::newWorkerRespawnProcess(w, this, hole)
        }
        // if what we build again does not exist anymore, we need to kill a worker if we have one and start the spawning process over again
        if w[this].m_reconstructingID != ObjectID::INVALID_ID && w.findObjectByID(w[this].m_reconstructingID).is_none() {
            Self::newWorkerRespawnProcess(w, this, hole);
            w[this].m_reconstructingID = ObjectID::INVALID_ID
        }
        // see if it's time for us to spawn a worker. decrement counter and respawn if it's time
        if worker.is_none() && w[this].m_workerWaitCounter > 0 {
            w[this].m_workerWaitCounter -= 1;
            if w[this].m_workerWaitCounter == 0 {
                Self::sendWorker(w, this, hole)
            }
        }
        // holes get auto-healed when they're sitting around
        if let Some(body) = Object::getActiveBody(w, hole)
            && w[body].m_currentHealth < w[body].m_maxHealth
        {
            let perSecond = data::<RebuildHoleBehaviorModuleData>(w, this).m_holeHealthRegenPercentPerSecond;
            let amount = perSecond / stepsPerSecond(w) as Real * w[body].m_maxHealth;
            Object::attemptHealing(w, hole, amount, Some(hole))
        }
        // when re-construction is complete, we remove this hole and worker
        if let Some(building) = w.findObjectByID(w[this].m_reconstructingID)
            && !w[building].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
        {
            ScriptEngine_transferObjectName(w, hole, building);
            Self::destroyWorker(w, this);
            TheGameLogic_destroyObject(w, hole)
        }
    }
    /// A worker comes out of the hole and begins to build, or goes on with what stands there.
    fn sendWorker(w: &mut Now, this: Idx<Self>, hole: Obj) {
        let name = &data::<RebuildHoleBehaviorModuleData>(w, this).m_workerTemplateName;
        let Some(key) = rules(w).TheNameKeyGenerator.findKey(name) else { return };
        let (template, team, rebuild) = (rules(w).TheThingFactory.find(key), w[hole].m_team, w[this].m_rebuildTemplate);
        w[this].m_workerTemplate = template;
        let worker = TheThingFactory_newObject(w, template, team);
        let (at, angle) = (*w[hole].getPosition(), w[hole].getOrientation());
        setPosition(&mut w.be(worker), &at);
        w[this].m_workerID = w.getID(worker);
        let building = match w.findObjectByID(w[this].m_reconstructingID) {
            Some(building) => {
                AIGroup_groupResumeConstruction(w, &[worker], building, CommandSourceType::CMD_FROM_AI);
                Some(building)
            }
            None => Object::getControllingPlayer(w, hole).and_then(|player| construct(w, worker, rebuild, &at, angle, player, true)),
        };
        let Some(building) = building else { return };
        // Just like the building transfers attackers to the hole when it creates us, we need to transfer attackers to our replacement building before we mask ourselves.
        let id = w.getID(hole);
        AIUpdateInterface_transferAttacks(w, id, building);
        w[this].m_reconstructingID = w.getID(building);
        // the hole is the producer, so that the attack goes back to the hole if the site dies. The object has OBJECT_STATUS_RECONSTRUCTING which we check when the object dies.
        if !RTS::GENERALS() {
            w[building].m_producerID = id
        }
        // we want to prevent the player from selecting and doing things with this worker
        w[worker].setStatus(ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE, true);
        // and him and the AI from selecting or targeting the hole cause the focus in this area (while reconstruction is happening) is the actual reconstructing building
        w[hole].setStatus(ObjectStatusTypes::OBJECT_STATUS_MASKED, true);
        GameLogic_deselectObject(w, hole);
        StickyBombUpdate_transferBombs(w, id, building)
    }
    /// Our rebuilding building and us the hole can be killed in the same frame, which means we may not have deleted our generated worker since we do that in our update.
    fn onDie(w: &mut Now, this: Idx<BehaviorModule>, _: &DamageInfo) {
        Self::destroyWorker(w, own(this));
        if let Some(hole) = w.owner::<_, Object>(this) {
            TheGameLogic_destroyObject(w, hole)
        }
    }
}
