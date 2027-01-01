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

//! Translated to Rust and changed: SpawnBehavior.cpp: creates and monitors a group of spawned units and replaces them as needed: the truck that comes with a supply center, the soldiers of a Stinger Site, a mob.

use damage::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, REAL_TO_INT};
use object::*;
use players::*;
use weapons::{ObjectWeapons, isPossible};
use world::{Idx, Mine, Now, W};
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

/// Frames of the original's 30 a second between two looks whether somebody is missing
const SPAWN_UPDATE_RATE: i32 = 15;
/// 0xffffffff, in an Int.
const NONE_SPAWNED_YET: i32 = -1;

impl SpawnBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<SpawnBehaviorModuleData>(w, this);
            let first = data.m_spawnTemplateNameData.first().map_or(ThingTemplateRef::NONE, |name| templateOf(w, name));
            let it = &mut w[own::<SpawnBehavior>(this)];
            it.m_spawnTemplate = first;
            it.m_oneShotCountdown = if data.m_isOneShotData { data.m_spawnNumberData } else { -1 };
            // The initializing of the initial bursters is handled in the first update
            it.m_initialBurstCountdown = data.m_initialBurst as u32;
            it.m_aggregateHealth = data.m_aggregateHealth
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        onDelete: Some(Self::onDelete),
        onDie: Some(Self::onDie),
        onDamage: Some(|w, this, info| {
            for slave in Self::spawned(w, own(this)) {
                if let Some(slaved) = Object::getSlavedUpdate(w, slave) {
                    SlavedUpdateInterface::onSlaverDamage(w, slaved, info)
                }
            }
        }),
        ..ModuleClass::of::<Self>()
    };
    pub fn of(w: &W, object: Obj) -> Option<Idx<SpawnBehavior>> {
        Object::findModule(w, object)
    }
    /// Those who are there, in the order in which they came
    fn spawned(w: &W, this: Idx<SpawnBehavior>) -> Vec<Obj> {
        w[this].m_spawnIDs.iter().filter_map(|id| w.findObjectByID(*id)).collect()
    }

    /// And by whose they are: nobody where it is not that kind of building
    pub fn slaves(w: &W, spawner: Obj) -> Vec<Obj> {
        Self::of(w, spawner).map_or(Vec::new(), |this| Self::spawned(w, this))
    }
    pub fn giveSlavesStealthUpgrade(w: &mut Now, spawner: Obj, grantStealth: bool) {
        for slave in Self::slaves(w, spawner) {
            w[slave].setStatus(ObjectStatusTypes::OBJECT_STATUS_CAN_STEALTH, grantStealth)
        }
    }
    pub fn whoObey(w: &W, spawner: Obj, evenFree: bool) -> Vec<Obj> {
        let isFree = |this| data::<SpawnBehaviorModuleData>(w, this).m_slavesHaveFreeWill;
        Self::of(w, spawner).filter(|this| evenFree || !isFree(*this)).map_or(Vec::new(), |this| Self::spawned(w, this))
    }
    pub fn orderSlavesDisabledUntil(w: &mut Now, parent: Obj, kind: DisabledType, frame: u32) {
        for slave in Self::slaves(w, parent) {
            AIUpdateInterface_aiIdle(w, slave, CommandSourceType::CMD_FROM_AI);
            Object_setDisabledUntil(w, slave, kind, frame)
        }
    }
    pub fn orderSlavesToClearDisabled(w: &mut Now, parent: Obj, kind: DisabledType) {
        for slave in Self::slaves(w, parent) {
            Object_clearDisabled(w, slave, kind);
        }
    }

    // ---- making them

    fn update(w: &mut W, this: Mine<SpawnBehavior>) -> SleepTime {
        let (me, data) = (w.me(), data::<SpawnBehaviorModuleData>(w, this.idx()));
        if w[this].m_aggregateHealth {
            w.then(rank::ORDER, me.idx(), move |w| Self::computeAggregateStates(w, this.idx(), me.idx()))
        }
        if !w[this].m_initialBurstTimesInited {
            // this was produced by a production module, rather than a script or worldbuilder
            let runtimeProduced = w[me].m_producerID != ObjectID::INVALID_ID;
            let it = &mut w[this];
            it.m_initialBurstTimesInited = true;
            // The C++ works out a frame of birth for each of the burst, 16 frames apart, and then puts the flag into the list instead: all come at once.
            // Set all spawns to be created as soon as possible
            it.m_replacementTimes.extend((0..data.m_spawnNumberData).map(|i| if data.m_initialBurst > 0 { runtimeProduced as i32 } else { i }))
        }
        // SPARSELY SOLVED
        w[this].m_framesToWait -= 1;
        if w[this].m_framesToWait > 0 {
            return UPDATE_SLEEP_NONE;
        }
        w[this].m_framesToWait = frames(w, SPAWN_UPDATE_RATE) as i32;
        if Self::shouldTryToSpawn(w, this) {
            w.then(rank::MAKE, me.idx(), move |w| Self::makeAll(w, this.idx(), me.idx()))
        }
        UPDATE_SLEEP_NONE
    }
    /// For my own use, should I even think of spawning
    fn shouldTryToSpawn(w: &mut W, this: Mine<SpawnBehavior>) -> bool {
        let me = w.me();
        // Not if we are turned off
        if !w[this].m_active {
            return false;
        }
        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_RECONSTRUCTING) && data::<SpawnBehaviorModuleData>(w, this.idx()).m_isOneShotData {
            // If we are a Hole rebuild, not only should we not, but we should never ask again.
            w[this].m_active = false;
            return false;
        }
        // Not if we are under construction or being sold, or if we are civilian controlled
        !w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
            && !w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD)
            && Object::getPlayerIndex(w, me.idx()).is_none_or(|player| player != 0)
    }
    /// Go through the list and make a spawn for each number that is less than now's frame. If you create one, you pop the number off the list
    fn makeAll(w: &mut Now, this: Idx<SpawnBehavior>, parent: Obj) {
        let mut i = 0;
        while let Some(time) = w[this].m_replacementTimes.get(i) {
            if w.getFrame() > *time as u32 && Self::createSpawn(w, this, parent) {
                w[this].m_replacementTimes.remove(i);
            } else {
                i += 1
            }
        }
        if data::<SpawnBehaviorModuleData>(w, this).m_isOneShotData && w[this].m_oneShotCountdown <= 0 {
            w[this].m_active = false // I only trigger one batch.  ie on Creation.
        }
    }
    fn createSpawn(w: &mut Now, this: Idx<SpawnBehavior>, parent: Obj) -> bool {
        let data = data::<SpawnBehaviorModuleData>(w, this);
        let Some(exit) = Object::getObjectExitInterface(w, parent) else { return false };
        let exitDoor = ExitInterface::reserveDoorForExit(w, exit, ThingTemplateRef::NONE, None);
        let Some(name) = data.m_spawnTemplateNameData.get(w[this].m_templateNameIterator as usize).filter(|_| exitDoor != ExitDoorType::DOOR_NONE_AVAILABLE)
        else {
            return false;
        };
        // CanReclaimOrphans does nothing: Electronic Arts' search for spawns without a parent passes over every name but an empty one, in both games.
        let (template, team, parentID) = (templateOf(w, name), w[parent].m_team, w.getID(parent));
        w[this].m_spawnTemplate = template;
        let newSpawn = TheThingFactory_newObject(w, template, team);
        // Count this unit towards our score.
        if let Some(player) = Object::getControllingPlayer(w, newSpawn) {
            Player::onUnitCreated(w, player, Some(parent), newSpawn)
        }
        w[this].m_templateNameIterator = (w[this].m_templateNameIterator + 1) % data.m_spawnTemplateNameData.len() as u32;
        w[newSpawn].m_producerID = parentID;
        // If they have a SlavedUpdate, then I have to tell them who their daddy is from now on.
        if let Some(slaved) = Object::getSlavedUpdate(w, newSpawn) {
            SlavedUpdateInterface::onEnslave(w, slaved, parent)
        }
        let id = w.getID(newSpawn);
        w[this].m_spawnIDs.push(id);
        if !data.m_exitByBudding {
            ExitInterface::exitObjectViaDoor(w, exit, newSpawn, exitDoor)
        } else if !Self::leaveByBarracks(w, this, parent, newSpawn) {
            // find the closest spawn to the nexus... there is probably a more elegant way to choose the budHost, but oh well
            let others = Self::spawned(w, this).into_iter().filter(|other| *other != newSpawn);
            let withDistance = others.map(|other| (other, getDistanceSquared(w, other, parent, DistanceCalculationType::FROM_CENTER_2D)));
            let budHost =
                withDistance.fold((None, 999999.9), |best: (Option<Obj>, Real), (other, dist)| if dist < best.1 { (Some(other), dist) } else { best }).0;
            ExitInterface::exitObjectByBudding(w, exit, newSpawn, budHost)
        }
        let it = &mut w[this];
        it.m_oneShotCountdown -= data.m_isOneShotData as i32;
        it.m_spawnCount = if it.m_spawnCount == NONE_SPAWNED_YET { 1 } else { it.m_spawnCount + 1 };
        true
    }
    /// The first ones of a mob come out of the building that has made it. let parents producer exit him, but he thinks it was me
    fn leaveByBarracks(w: &mut Now, this: Idx<SpawnBehavior>, parent: Obj, newSpawn: Obj) -> bool {
        let barracks =
            w.findObjectByID(w[parent].m_producerID).filter(|it| w[this].m_initialBurstCountdown > 0 && Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE));
        let Some(exit) = barracks.and_then(|barracks| Object::getObjectExitInterface(w, barracks)) else { return false };
        let door = ExitInterface::reserveDoorForExit(w, exit, ThingTemplateRef::NONE, None);
        ExitInterface::exitObjectViaDoor(w, exit, newSpawn, door);
        w[newSpawn].m_producerID = w.getID(parent);
        w[this].m_initialBurstCountdown -= 1;
        true
    }

    // ---- their end and mine

    /// Something we spawned and set up to tell us it died just died.
    pub fn onSpawnDeath(w: &mut Now, parent: Obj, deadSpawn: ObjectID, damageInfo: &DamageInfo) {
        let Some(this) = Self::of(w, parent) else { return };
        let Some(at) = w[this].m_spawnIDs.iter().position(|id| *id == deadSpawn) else { return };
        // When one dies, you push (now + delay) as the time a new one should be made
        let time = data::<SpawnBehaviorModuleData>(w, this).m_spawnReplaceDelayData + w.getFrame() as i32;
        let it = &mut w[this];
        it.m_replacementTimes.push(time);
        it.m_spawnIDs.remove(at);
        it.m_spawnCount -= 1;
        // I'm dead without my spawn
        if it.m_spawnCount == 0 && it.m_aggregateHealth {
            if let Some(killer) = w.findObjectByID(damageInfo.in_.m_sourceID) {
                Object_scoreTheKill(w, killer, parent)
            }
            TheGameLogic_destroyObject(w, parent)
        }
    }
    fn onDie(w: &mut Now, this: Idx<BehaviorModule>, damageInfo: &DamageInfo) {
        let (this, data) = (own::<SpawnBehavior>(this), data::<SpawnBehaviorModuleData>(w, this));
        if !w.owner::<_, Object>(this).is_some_and(|me| isDieApplicable(w, &data.m_dieMuxData, me, damageInfo)) {
            return;
        }
        let slaves = Self::spawned(w, this);
        for &slave in &slaves {
            if let Some(slaved) = Object::getSlavedUpdate(w, slave) {
                SlavedUpdateInterface::onSlaverDie(w, slaved, damageInfo)
            }
            // our spawner has died, we must invalidate the ID now in the spawned object
            w[slave].m_producerID = ObjectID::INVALID_ID
        }
        // kill anything that we have spawned if our module data directs us to do so
        for slave in slaves.into_iter().filter(|_| data.m_spawnedRequireSpawner) {
            if !w[slave].isEffectivelyDead() {
                Object_kill(w, slave)
            }
        }
    }
    /// in the usual case this object "dies" and is not "destroyed".  on *death* we *KILL* our spawned things, but this is here and will *DESTROY* our spawned things if we ourselves are destroyed and they are still alive
    fn onDelete(w: &mut Now, this: Idx<BehaviorModule>) {
        if data::<SpawnBehaviorModuleData>(w, this).m_spawnedRequireSpawner {
            for slave in Self::spawned(w, own(this)) {
                if !w[slave].isEffectivelyDead() {
                    TheGameLogic_destroyObject(w, slave)
                }
            }
        }
    }

    // ---- a mob is one

    /// Health for the spawner is calc'd by aggregating the sum of all spawn health, and dividing by optimal health of full population at full health, its box is drawn in the middle of them, and whoever has the higher rank gives
    /// it to the others. That all are selected when one of them is does the page: keepMobsTogether in src/rust/small.ts.
    fn computeAggregateStates(w: &mut Now, this: Idx<SpawnBehavior>, me: Obj) {
        let slaves = Self::spawned(w, this);
        let vetLevel = w[me].m_experienceTracker.m_currentLevel;
        let (mut middle, mut health, mut healthMax, mut selfTasking) = (Coord3D::default(), 0.0, 0.0, 0);
        for &slave in &slaves {
            selfTasking += Object::getSlavedUpdate(w, slave).is_some_and(|slaved| SlavedUpdateInterface::isSelfTasking(w, slaved)) as u32;
            // whoever has more, set the other guy
            let level = w[slave].m_experienceTracker.m_currentLevel;
            if level.0 > vetLevel.0 {
                ExperienceTracker::setVeterancyLevel(w, me, level)
            } else if level.0 < vetLevel.0 {
                ExperienceTracker::setVeterancyLevel(w, slave, vetLevel)
            }
            middle += *w[slave].getPosition();
            if let Some(body) = Object::getActiveBody(w, slave) {
                (health, healthMax) = (health + w[body].m_currentHealth, healthMax + w[body].m_maxHealth)
            }
        }
        w[this].m_selfTaskingSpawnCount = selfTasking;
        let count = slaves.len() as Real;
        // pick a centered, average spot to draw the health box
        let scale = 1.0 / count;
        let offset = Coord3D { x: middle.x * scale, y: middle.y * scale, z: middle.z * scale } - *w[me].getPosition();
        if let Some(more) = w[me].m_more {
            w[more].m_healthBoxOffset = offset
        }
        // make my health an aggregate of all my spawns' healths
        let percent = if slaves.is_empty() {
            0 // I been sick <
        } else {
            let perfectTotalHealth = healthMax / count * data::<SpawnBehaviorModuleData>(w, this).m_spawnNumberData as Real;
            REAL_TO_INT(100.0 * (health / perfectTotalHealth))
        };
        if let Some(body) = Object::getActiveBody(w, me) {
            ActiveBody::setInitialHealth(w, me, body, percent)
        }
        // make sure no enemies are shooting at the nexus, since it doesn't 'exist'
        w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_MASKED, true)
    }

    // ---- what others ask

    /// if my last attack command was from player or script, I need to forbid my spawn from disobeying that command otherwise (since my attack state was autoacquired my ny own ai), let them deviate by the ratio specified.
    pub fn maySpawnSelfTaskAI(w: &W, me: Obj, maxSelfTaskersRatio: Real) -> bool {
        let (Some(this), Some(ai)) = (Self::of(w, me), w[me].m_ai) else { return false };
        w[this].m_spawnCount != 0
            && maxSelfTaskersRatio != 0.0
            && w[ai].m_lastCommandSource == CommandSourceType::CMD_FROM_AI
            && (w[this].m_selfTaskingSpawnCount as Real / w[this].m_spawnCount as Real) < maxSelfTaskersRatio
    }
    pub fn getCanAnySlavesUseWeaponAgainstTarget(
        w: &W,
        spawner: Obj,
        attackType: AbleToAttackType,
        victim: Option<Obj>,
        pos: &Coord3D,
        cmdSource: CommandSourceType,
    ) -> CanAttackResult {
        let target = victim.map_or(Target::Pos(*pos), Target::Object);
        let mut all = CanAttackResult::ATTACKRESULT_NOT_POSSIBLE;
        for slave in Self::slaves(w, spawner) {
            match Object::getAbleToUseWeaponAgainstTarget(w, slave, attackType, target, cmdSource, None) {
                result if isPossible(result) => return result,
                CanAttackResult::ATTACKRESULT_INVALID_SHOT => all = CanAttackResult::ATTACKRESULT_INVALID_SHOT,
                _ => {}
            }
        }
        all
    }
    /// None: it has no slaves at all. Some(None): they are all dead.
    pub fn getClosestSlave(w: &W, me: Obj, pos: &Coord3D) -> Option<Option<Obj>> {
        let slaves = Self::spawned(w, Self::of(w, me)?).into_iter();
        let withDistance = slaves.map(|it| (it, getDistanceSquaredToPos(w, it, pos, DistanceCalculationType::FROM_CENTER_2D)));
        Some(withDistance.reduce(|best, it| if best.1 > it.1 { it } else { best }).map(|(it, _)| it))
    }
}
fn templateOf(w: &W, name: &[u8]) -> ThingTemplateRef {
    rules(w).TheNameKeyGenerator.findKey(name).map_or(ThingTemplateRef::NONE, |key| rules(w).TheThingFactory.find(key))
}
