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

//! Translated to Rust and changed: of SpawnBehavior.cpp and SpawnBehavior.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct SpawnBehavior : UpdateModule, state {
        m_initialBurstTimesInited: bool, state;
        /// What it is I spawn
        m_spawnTemplate: ThingTemplateRef, state;
        /// and if so, this is what "once" entails
        m_oneShotCountdown: i32, state;
        m_framesToWait: i32, state;
        /// how many to start off with on the first Update();
        m_firstBatchCount: i32, state;
        /// A list of frame times that I need to create new spawns
        m_replacementTimes: Vec<i32>, state;
        /// My darling little spawns.  I need to keep track of them explicitly for the Slave type stuff
        m_spawnIDs: Vec<ObjectID>, state;
        /// Am I currently turned on
        m_active: bool = true, state;
        /// should I calc an offset for the healthbox, averaging all my spawn
        m_aggregateHealth: bool, state;
        /// so I can track for zero = kill; (aggregate)
        m_spawnCount: i32 = -1, state;
        /// How many of my spawn have I authorized to do their own thing?
        m_selfTaskingSpawnCount: u32, state;
        m_initialBurstCountdown: u32, state;
        /// A place in m_spawnTemplateNameData. Each new spawn moves it on, and from the end back to the beginning.
        m_templateNameIterator: u32, state;
    }
}
impl Snapshot for SpawnBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersion(xfer, 2)?;
        // Past UpdateModule, in the C++ too
        self.base.base.xfer(xfer)?;
        if version >= 2 {
            self.m_initialBurstTimesInited.xfer(xfer)?
        }
        self.m_spawnTemplate.xfer(xfer)?;
        self.m_oneShotCountdown.xfer(xfer)?;
        self.m_framesToWait.xfer(xfer)?;
        self.m_firstBatchCount.xfer(xfer)?;
        if xfer.getXferMode() == xfer::XferMode::XFER_LOAD {
            self.m_replacementTimes.clear()
        }
        self.m_replacementTimes.xfer(xfer)?;
        self.m_spawnIDs.xfer(xfer)?;
        self.m_active.xfer(xfer)?;
        self.m_aggregateHealth.xfer(xfer)?;
        self.m_spawnCount.xfer(xfer)?;
        self.m_selfTaskingSpawnCount.xfer(xfer)
    }
}
class!(SpawnBehavior = classes::SPAWN_BEHAVIOR, shared, is UpdateModule BehaviorModule);

impl SpawnBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<SpawnBehaviorModuleData>(w, this);
            let me = own::<Self>(this);
            let names = &rules(w).TheNameKeyGenerator;
            let key = data.m_spawnTemplateNameData.first().and_then(|name| names.findKey(name));
            let spawn = &mut w[me];
            spawn.m_oneShotCountdown = if data.m_isOneShotData { data.m_spawnNumberData } else { -1 };
            spawn.m_initialBurstCountdown = data.m_initialBurst as u32;
            spawn.m_aggregateHealth = data.m_aggregateHealth;
            w[me].m_spawnTemplate = key.map_or(ThingTemplateRef::NONE, |key| rules(w).TheThingFactory.find(key))
        }),
        update: Some(|_, _| later("SpawnBehavior.update")),
        onDelete: Some(|_, _| notYet("SpawnBehavior.onDelete")),
        onDie: Some(|_, _, _| notYet("SpawnBehavior.onDie")),
        onDamage: Some(|_, _, _| notYet("SpawnBehavior.onDamage")),
        ..ModuleClass::of::<Self>()
    };

    pub fn slaves(w: &W, this: Obj) -> Vec<Obj> {
        let module = w[this].m_behaviors.iter().find_map(|module| w.down::<_, SpawnBehavior>(*module));
        module.map_or(Vec::new(), |module| w[module].m_spawnIDs.iter().filter_map(|id| w.findObjectByID(*id)).collect())
    }
    pub fn orderSlavesDisabledUntil(w: &mut Now, this: Obj, kind: DisabledType, frame: u32) {
        for slave in Self::slaves(w, this) {
            AIGroup_groupIdle(w, &[slave], CommandSourceType::CMD_FROM_AI);
            Object_setDisabledUntil(w, slave, kind, frame)
        }
    }
    pub fn orderSlavesToClearDisabled(w: &mut Now, this: Obj, kind: DisabledType) {
        for slave in Self::slaves(w, this) {
            Object_clearDisabled(w, slave, kind);
        }
    }
}
