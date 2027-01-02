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

//! Translated to Rust and changed: DozerAIUpdate.cpp: who builds and repairs, a dozer as well as a worker. The original has it twice, here a class says where it keeps what it remembers (`Dozer`).

use crate::*;
use ai::AIUpdateInterfaceMembers;
use bitflags::{KindOfMaskType, ModelConditionFlags, ObjectStatusMaskType};
use damage::ActiveBodyMembers;
use enums::*;
use fields::fields;
use math::basetype::{Coord2D, Coord3D, RTS};
use math::vector3::Vector3;
use object::*;
use object::{CONSTRUCTION_COMPLETE, EXIT_MACHINE_WITH_FAILURE, EXIT_MACHINE_WITH_SUCCESS, INVALID_STATE_ID};
use players::*;
use world::{Idx, Is, Mine, Now, W};
use xfer::{Saved, Snapshot, Xfer, XferMode, saved_fields, xferVersion};

const DOZER_NUM_TASKS: usize = DozerTask::DOZER_NUM_TASKS.0 as usize;
const DOZER_NUM_DOCK_POINTS: usize = DozerDockPoint::DOZER_NUM_DOCK_POINTS.0 as usize;

fields! {
    #[derive(Clone)]
    pub struct DozerDockPointInfo, state {
        /// this point has been set and is valid
        valid: bool, state;
        /// WORLD location
        location: Coord3D, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct DozerTaskInfo, state {
        /// target object ID of task
        m_targetObjectID: ObjectID = ObjectID::INVALID_ID, state;
        /// logic frame we decided we wanted to do this task
        m_taskOrderFrame: u32, state;
    }
}

saved_fields! {
    DozerTaskInfo { m_targetObjectID m_taskOrderFrame }
    DozerDockPointInfo { valid location }
}
/// Available primary Dozer states
pub mod dozerPrimary {
    /// dozer is idle
    pub const IDLE: u32 = 0;
    /// dozer is building a structure for the player
    pub const BUILD: u32 = 1;
    /// dozer is repairing something
    pub const REPAIR: u32 = 2;
    /// dozer is fortifying a civilian building, making it stronger
    pub const FORTIFY: u32 = 3;
    /// dozer has nothing else to do so it will return a command center
    pub const GO_HOME: u32 = 4;
}
fields! {
    /// The states of the C++'s DozerPrimaryStateMachine have what stands here, and DozerActionState has a machine of its own.
    #[derive(Clone)]
    pub struct DozerPrimaryStateMachine : StateMachine, state {
        m_idle: DozerPrimaryIdleState, state;
        /// DozerActionStateMachine. The original saves only its task, so after loading it begins from the start.
        m_actionMachine: StateMachine, state;
        /// DozerActionPickActionPosState's: counter for successive unsuccessful attempts to pick and move to an action position
        m_failedAttempts: i32, state;
        /// DozerActionDoActionState's: frame we entered this state on
        m_enterFrame: u32, state;
    }
}
fields! {
    #[derive(Clone)]
    pub struct DozerPrimaryIdleState, version 1 {
        /// when this is more than our idle too long time we try to do something about it
        m_idleTooLongTimestamp: u32, save;
        /// Remember what list we were added to.
        m_idlePlayerNumber: i32, save;
        m_isMarkedAsIdle: bool, save;
    }
}
impl Snapshot for DozerPrimaryStateMachine {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        if xfer.getXferMode() == XferMode::XFER_LOAD {
            // As new, and that is: looking for a place to work from.
            self.m_actionMachine = StateMachine { m_currentState: PICK_ACTION_POS, m_defaultStateInited: true, ..Default::default() }
        }
        let idle = &mut self.m_idle;
        self.base.xferWith(xfer, |state, xfer| match state {
            dozerPrimary::IDLE => Snapshot::xfer(idle, xfer),
            dozerPrimary::BUILD | dozerPrimary::REPAIR | dozerPrimary::FORTIFY => {
                // Each has the task that it was made for, and so has its machine.
                let mut task = state as i32 - 1;
                xferVersion(xfer, 1)?;
                task.xfer(xfer)?;
                xferVersion(xfer, 1)?;
                task.xfer(xfer)
            }
            dozerPrimary::GO_HOME => Ok(()),
            _ => Err(xfer::Error("a state that this machine does not have")),
        })
    }
}
fields! {
    /// What DozerAIUpdate and WorkerAIUpdate both have, in the order of the saved game
    #[derive(Clone)]
    pub struct DozerWork, state {
        /// tasks we want to do indexed by DozerTask
        m_task: [DozerTaskInfo; DOZER_NUM_TASKS], state;
        /// the custom state machine for Dozer behavior
        m_dozerMachine: DozerPrimaryStateMachine, state;
        /// current task the dozer is attending to (if any)
        m_currentTask: DozerTask = DozerTask::DOZER_TASK_INVALID, state;
        /// the following info array can be used if we want to have more complicated approaches to our target depending on our task
        m_dockPoint: [[DozerDockPointInfo; DOZER_NUM_DOCK_POINTS]; DOZER_NUM_TASKS], state;
        /// for building and actually docking for the build
        m_buildSubTask: DozerBuildSubTask = DozerBuildSubTask::DOZER_SELECT_BUILD_DOCK_LOCATION, state;
        /// is this a rebuild of a previous building?
        m_isRebuild: bool, state;
        /// A closed fault: what he was at when he was disabled, and at whom
        m_brokenOff: DozerTask = DozerTask::DOZER_TASK_INVALID, state;
        m_brokenOffTarget: ObjectID, state;
    }
}
impl Snapshot for DozerWork {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xfer::fixed::<i32, _, _>(&mut self.m_task, xfer)?;
        Snapshot::xfer(&mut self.m_dozerMachine, xfer)?;
        self.m_currentTask.xfer(xfer)?;
        let mut dockPoints = DozerDockPoint::DOZER_NUM_DOCK_POINTS.0;
        dockPoints.xfer(xfer)?;
        if dockPoints != DozerDockPoint::DOZER_NUM_DOCK_POINTS.0 {
            return Err(xfer::Error("SC_INVALID_DATA"));
        }
        self.m_dockPoint.as_flattened_mut().iter_mut().try_for_each(|point| point.xfer(xfer))?;
        self.m_buildSubTask.xfer(xfer)
    }
}
impl DozerWork {
    /// The second version of a saved dozer and of a worker has this too, at its end. In a game by the original's rules there is never anything in it.
    pub fn version(&self) -> u8 {
        if self.m_brokenOff == DozerTask::DOZER_TASK_INVALID { 1 } else { 2 }
    }
    pub fn xferBrokenOff(&mut self, version: u8, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        if version < 2 {
            return Ok(());
        }
        self.m_brokenOff.xfer(xfer)?;
        self.m_brokenOffTarget.xfer(xfer)
    }
    /// Is there a given task waiting to be done
    pub fn isTaskPending(&self, task: DozerTask) -> bool {
        self.getTaskTarget(task) != ObjectID::INVALID_ID
    }
    pub fn isAnyTaskPending(&self) -> bool {
        self.m_task.iter().any(|task| task.m_targetObjectID != ObjectID::INVALID_ID)
    }
    pub fn getTaskTarget(&self, task: DozerTask) -> ObjectID {
        self.m_task.get(task.0 as usize).map_or(ObjectID::INVALID_ID, |task| task.m_targetObjectID)
    }
    /// Get the most recently issued task. A closed fault: one of frame 0 counts too. In the original whoever is told to build in the first frame has the task and stands there for ever.
    fn getMostRecentCommand(&self, isOptimized: bool) -> DozerTask {
        let mut most = (!isOptimized).then_some((DozerTask::DOZER_TASK_INVALID, 0));
        for (i, task) in self.m_task.iter().enumerate() {
            if task.m_targetObjectID != ObjectID::INVALID_ID && most.is_none_or(|(_, when)| task.m_taskOrderFrame > when) {
                most = Some((DozerTask(i as i32), task.m_taskOrderFrame))
            }
        }
        most.map_or(DozerTask::DOZER_TASK_INVALID, |it| it.0)
    }
    pub fn getDockPoint(&self, task: DozerTask, point: DozerDockPoint) -> Option<Coord3D> {
        let point = self.m_dockPoint.get(task.0 as usize)?.get(point.0 as usize)?;
        point.valid.then_some(point.location)
    }
}

/// What the INI file says of him
pub struct DozerNumbers {
    /// how many health points per second the dozer repairs at, as a part of all
    pub repairPerSecond: Real,
    /// after this many frames, a dozer will try to find something to do on its own
    pub boredTime: Real,
    /// range the dozers try to auto repair when they're bored
    pub boredRange: Real,
}
pub trait Dozer: world::Shared + Is<AIUpdateInterface> + Is<UpdateModule> + Is<BehaviorModule> {
    const PRIMARY: Machine<Self>;
    const ACTION: Machine<Self>;
    type Numbers: ModuleData;
    fn work(&self) -> &DozerWork;
    fn work_mut(&mut self) -> &mut DozerWork;
    fn numbers(data: &Self::Numbers) -> DozerNumbers;
    /// He goes back to being a dozer, if he is something else too.
    fn exitingSupplyTruckState(_: &mut W, _: Mine<Self>) {}
    /// He has work now, and nowhere to bring supplies.
    fn forgetDock(&mut self) {}
    /// Nobody pushes him aside while he works, but another dozer.
    const STANDS_FAST: bool = true;
    /// When a building is finished he goes some steps away from it.
    const STEPS_AWAY: bool = true;
    /// In each frame without a task he has what clears mines. Others take it up where a task ends, and in the first game whoever is made begins without it.
    const ALWAYS_CLEARS_MINES: bool = true;
    /// Those of a computer player go and look for something to do farther away.
    const COMPUTERS_LOOK_FARTHER: bool = true;
    /// Also a computer's builds only where there is room. Else the computer itself has looked, or cheats.
    const COMPUTERS_NEED_ROOM: bool = false;
    /// What he was at is broken off: he stands still.
    fn stopMoving(w: &mut W, this: Mine<Self>) {
        AIUpdateInterface::aiIdle(w, this.up(), CommandSourceType::CMD_FROM_AI)
    }
}
/// getDozerAIInterface, for who only looks
pub fn workOf<'a>(w: &'a W, object: Obj) -> Option<&'a DozerWork> {
    if let Some(dozer) = DozerAIUpdate::of(w, object) {
        return Some(&w[dozer].m_work);
    }
    WorkerAIUpdate::of(w, object).map(|worker| &w[worker].m_work)
}
/// Whether he is one of those whom the button of the idle workers goes through. The original takes him off its list as he dies (Object::onDie), while his work may still say that he waits.
pub fn waitsForWork(w: &W, object: Obj) -> bool {
    !w[object].isEffectivelyDead() && workOf(w, object).is_some_and(|work| work.m_dozerMachine.m_idle.m_isMarkedAsIdle)
}
/// construct: whoever can build begins to build.
pub fn construct(w: &mut Now, dozer: Obj, what: ThingTemplateRef, pos: &Coord3D, angle: Real, owningPlayer: Idx<Player>, isRebuild: bool) -> Option<Obj> {
    if let Some(this) = DozerAIUpdate::of(w, dozer) {
        return constructBy(w, this, dozer, what, pos, angle, owningPlayer, isRebuild);
    }
    let this = WorkerAIUpdate::of(w, dozer)?;
    constructBy(w, this, dozer, what, pos, angle, owningPlayer, isRebuild)
}

/// Dozer actions: DozerActionType
const PICK_ACTION_POS: u32 = 0;
const MOVE_TO_ACTION_POS: u32 = 1;
const DO_ACTION: u32 = 2;

/// DozerActionStateMachine: goes to where the work is, and does it. Its task is the dozer's current one.
pub const fn actionStates<T: Dozer>() -> [State<T>; 3] {
    [
        State { update: pickActionPos, ..State::waits(PICK_ACTION_POS, MOVE_TO_ACTION_POS, EXIT_MACHINE_WITH_FAILURE) },
        State { update: moveToActionPos, ..State::waits(MOVE_TO_ACTION_POS, DO_ACTION, PICK_ACTION_POS) },
        State { onEnter: beginAction, update: doAction, ..State::waits(DO_ACTION, EXIT_MACHINE_WITH_SUCCESS, EXIT_MACHINE_WITH_FAILURE) },
    ]
}
/// In the original each task has a machine of its own. Here it is one for all: when its turn has ended one task and begun another, the end belongs to the old one, and the new one stands at its beginning.
fn act<T: Dozer>(w: &mut W, this: Mine<T>) -> StateReturn {
    let task = w[this].work().m_currentTask;
    let result = T::ACTION.updateStateMachine(w, this);
    let now = w[this].work().m_currentTask;
    if now != task && now != DozerTask::DOZER_TASK_INVALID {
        T::ACTION.resetToDefaultState(w, this);
    }
    result
}
/// DozerPrimaryStateMachine: idle until somebody wants something of him.
pub const fn primaryStates<T: Dozer>() -> [State<T>; 4] {
    const fn work<T: Dozer>(id: u32, onEnter: fn(&mut W, Mine<T>) -> StateReturn) -> State<T> {
        State {
            onEnter,
            // Note that we DON'T use CONVERT_SLEEP_TO_CONTINUE; since we're not doing anything else interesting in update, we can sleep when this machine sleeps
            update: |w, this| if isShutIn(w) { Failure } else { act(w, this) },
            onExit: |w, this, _| w[this].work_mut().m_currentTask = DozerTask::DOZER_TASK_INVALID,
            ..State::waits(id, dozerPrimary::IDLE, dozerPrimary::IDLE)
        }
    }
    struct Of<T>(T);
    impl<T: Dozer> Of<T> {
        const IDLE: &'static [(fn(&W, Mine<T>) -> bool, u32)] = &[
            (|w, this| isMostImportant(w, this, DozerTask::DOZER_TASK_BUILD), dozerPrimary::BUILD),
            (|w, this| isMostImportant(w, this, DozerTask::DOZER_TASK_REPAIR), dozerPrimary::REPAIR),
            (|w, this| isMostImportant(w, this, DozerTask::DOZER_TASK_FORTIFY), dozerPrimary::FORTIFY),
        ];
    }
    [
        State {
            onEnter: |w, this| {
                // upon entering this state we begin tracking how long we're idle for to try to do something about it every once in a while
                let now = w.getFrame();
                let idle = &mut w[this].work_mut().m_dozerMachine.m_idle;
                (idle.m_idleTooLongTimestamp, idle.m_isMarkedAsIdle) = (now, false);
                clearMinesPerhaps(w, true);
                Continue
            },
            update: idle,
            onExit: |w, this, _| markAsIdle(w, this, false),
            conditions: Of::<T>::IDLE,
            ..State::waits(dozerPrimary::IDLE, INVALID_STATE_ID, INVALID_STATE_ID)
        },
        work(dozerPrimary::BUILD, |w, this| enterTask(w, this, DozerTask::DOZER_TASK_BUILD)),
        work(dozerPrimary::REPAIR, |w, this| enterTask(w, this, DozerTask::DOZER_TASK_REPAIR)),
        work(dozerPrimary::FORTIFY, |w, this| enterTask(w, this, DozerTask::DOZER_TASK_FORTIFY)),
    ]
}

/// A closed fault: whoever is inside of something does not work outside. His task waits until he is out.
fn isShutIn(w: &W) -> bool {
    w.isOptimized() && w[w.me()].m_containedBy.is_some()
}
fn isMostImportant<T: Dozer>(w: &W, this: Mine<T>, task: DozerTask) -> bool {
    AIInterface::isIdle(w, this.idx().up()) && !isShutIn(w) && w[this].work().getMostRecentCommand(w.isOptimized()) == task
}
fn enterTask<T: Dozer>(w: &mut W, this: Mine<T>, task: DozerTask) -> StateReturn {
    w[this].work_mut().m_currentTask = task;
    // we have a machine within this state all it's own ... note that during an onEnter, since the action machine is persistent, anytime we transition into doing an action, we need to reset our state machine to do that action
    // as it may have been left in any state from the previous time we ran it
    w[this].work_mut().m_dozerMachine.m_actionMachine.m_defaultStateInited = true;
    T::ACTION.resetToDefaultState(w, this);
    Continue
}
/// maybe go clear some mines, if I feel like it, and not while I'm on the job
pub fn clearMinesPerhaps(w: &mut W, set: bool) {
    let me = w.me();
    if w[me].m_curWeaponSetFlags.test(WeaponSetType::WEAPONSET_MINE_CLEARING_DETAIL) != set {
        w[me].m_curWeaponSetFlags.set(WeaponSetType::WEAPONSET_MINE_CLEARING_DETAIL, set);
        w.then(rank::ORDER, me.idx(), move |w| Object_updateWeaponSet(w, me.idx()))
    }
}
fn showWork(w: &mut W, set: bool) {
    let me = w.me();
    w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_ACTIVELY_CONSTRUCTING, set)
}

/// For the button that finds an idle worker: he waits, and for which player
fn markAsIdle<T: Dozer>(w: &mut W, this: Mine<T>, isIdle: bool) {
    let player = Object::getPlayerIndex(w, w.me().idx()).map_or(0, |player| player as i32);
    let idle = &mut w[this].work_mut().m_dozerMachine.m_idle;
    if idle.m_isMarkedAsIdle != isIdle {
        (idle.m_isMarkedAsIdle, idle.m_idlePlayerNumber) = (isIdle, if isIdle { player } else { -1 });
        if isIdle {
            clearMinesPerhaps(w, true)
        }
    }
}

/// DozerPrimaryIdleState::update
fn idle<T: Dozer>(w: &mut W, this: Mine<T>) -> StateReturn {
    let (now, me, ai) = (w.getFrame(), w.me(), this.idx().up());
    let isIdle = AIInterface::isIdle(w, ai);
    let isDead = w[me].isEffectivelyDead();
    markAsIdle(w, this, isIdle && !isDead);
    // if our actual real AI state machine is not idle we're doing something so let's reset our idle too long timestamp
    if !isIdle {
        w[this].work_mut().m_dozerMachine.m_idle.m_idleTooLongTimestamp = now
    }
    // if we're just sitting here in idle, and there is no task pending ... after so long we'll look for something to do
    let mut d = T::numbers(data::<T::Numbers>(w, this.idx()));
    if T::COMPUTERS_LOOK_FARTHER && Object::getControllingPlayer(w, me.idx()).is_some_and(|player| w[player].m_playerType == PlayerType::PLAYER_COMPUTER) {
        d.boredRange *= rules(w).TheAIData.m_aiDozerBoredRadiusModifier
    }
    if (now - w[this].work().m_dozerMachine.m_idle.m_idleTooLongTimestamp) as Real > d.boredTime && !w[this].work().isAnyTaskPending() {
        // to prevent us from doing this potentially expensive logic to find objects every frame
        w[this].work_mut().m_dozerMachine.m_idle.m_idleTooLongTimestamp = now;
        match findObjectToRepair(w, me.idx(), d.boredRange) {
            Some(target) => aiRepair(w, this, target, CommandSourceType::CMD_FROM_AI),
            None => {
                clearMinesPerhaps(w, true);
                if let Some(mine) = findMine(w, me.idx(), d.boredRange) {
                    AIUpdateInterface::aiAttackObject(w, this.up(), mine, 1, CommandSourceType::CMD_FROM_DOZER)
                }
            }
        }
    }
    Continue
}
/// srj sez: only clear enemy or neutal mines. clearing allied mines (ie, OURS) is really dumb. (and no, PossibleToAttack won't necessarily filter these out.)
fn findMine(w: &W, me: Obj, range: Real) -> Option<Obj> {
    let isOne = |it: Obj| {
        let may = || Object_getAbleToAttackSpecificObject(w, me, AbleToAttackType::ATTACK_NEW_TARGET, Some(it), CommandSourceType::CMD_FROM_DOZER);
        Object::getRelationship(w, me, it) != Relationship::ALLIES
            && [CanAttackResult::ATTACKRESULT_POSSIBLE, CanAttackResult::ATTACKRESULT_POSSIBLE_AFTER_MOVING].contains(&may())
    };
    getClosestObject(w, Around::Thing(me), range, DistanceCalculationType::FROM_CENTER_2D, isOne).map(|(it, _)| it)
}
fn findObjectToRepair(w: &W, me: Obj, range: Real) -> Option<Obj> {
    let mine = Object::getPlayerIndex(w, me);
    let isOne = |it: &Obj| {
        Object::getPlayerIndex(w, *it) == mine
            && Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE)
            && canRepairObject(w, me, *it, CommandSourceType::CMD_FROM_AI)
    };
    // The nearest. Of equals the first that the search finds.
    let all = PartitionManager_objectsInRange(w, w[me].getPosition(), range);
    let nearest = |best: Option<(Obj, Real)>, it: (Obj, Real)| if best.is_none_or(|best| it.1 < best.1) { Some(it) } else { best };
    all.into_iter().filter(|(it, _)| isOne(it)).fold(None, nearest).map(|(it, _)| it)
}

/// DozerActionPickActionPosState::update: Dozer picks a position around the target to do the action
fn pickActionPos<T: Dozer>(w: &mut W, this: Mine<T>) -> StateReturn {
    let (me, ai) = (w.me(), this.up::<AIUpdateInterface>());
    let task = w[this].work().m_currentTask;
    // if there is no goal, get out of this machine with a failure code (success is done in the action state )
    let Some(goalObject) = w.findObjectByID(w[this].work().getTaskTarget(task)) else {
        T::ACTION.setGoalObject(w, this, None);
        cancelTask(w, this, task);
        return Failure;
    };
    let goalPos = w[this].work().getDockPoint(task, DozerDockPoint::DOZER_DOCK_POINT_START).unwrap_or_else(|| {
        // find the vector from goal object to us ... we will start our search on this angle so that we "approach" a closer point rather than a point on a random side
        let (from, to) = (*w[me].getPosition(), *w[goalObject].getPosition());
        let radius = w[goalObject].m_geometryInfo.m_boundingSphereRadius;
        let options = FindPositionOptions {
            minRadius: radius,
            maxRadius: radius,
            startAngle: Some(Coord2D { x: from.x - to.x, y: from.y - to.y }.toAngle()),
            ..Default::default()
        };
        // no failure, we don't ever want dozers to fail, particularly if ai.
        PartitionManager_findPositionAround(w, &to, &options).unwrap_or(to)
    });
    T::ACTION.setGoalObject(w, this, Some(goalObject));
    T::ACTION.setGoalPosition(w, this, &goalPos);
    w[ai].m_ignoreObstacleID = w.getID(goalObject);
    AIUpdateInterface::aiMoveToPosition(w, ai, &goalPos, CommandSourceType::CMD_FROM_AI);
    Success
}

/// DozerActionMoveToActionPosState::update: we are supposed to be on route to our action position now, see when we get there or detect that we have encountered a problem that's going to cause it to give up
fn moveToActionPos<T: Dozer>(w: &mut W, this: Mine<T>) -> StateReturn {
    const MIN_ACTION_TOLERANCE: Real = 70.0;
    const SLOP: Real = 15.0;
    let (me, task) = (w.me(), w[this].work().m_currentTask);
    let Some(goalObject) = T::ACTION.getGoalObject(w, this) else { return Failure };
    let myID = w.getID(me.idx());
    let repairer = getSoleHealingBenefactor(w, goalObject);
    // oops I guess someone beat me to it! Or someone else has taken over the build responsibility for this building.  We can't double up.
    // This can happen because a guy who is moving to build who is told to build will idle for a frame after registering.
    let isTaken = match task {
        DozerTask::DOZER_TASK_REPAIR => repairer != ObjectID::INVALID_ID && repairer != myID,
        DozerTask::DOZER_TASK_BUILD => w[goalObject].m_builderID != myID,
        _ => false,
    };
    if isTaken {
        // Geebus.  Returning failure is ignored, so you have to explicitly make the ai stop trying to restart the machine
        internalTaskComplete(w, this, task);
        T::ACTION.setGoalObject(w, this, None);
        return Failure;
    }

    // if distance between us and our goal position is close enough
    let goalPos = w[this].work().m_dozerMachine.m_actionMachine.m_goalPosition;
    let radius = w[me].m_geometryInfo.m_boundingSphereRadius;
    let distSqr = getDistanceSquaredToPos(w, me.idx(), &goalPos, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D);
    let allowable = if radius + SLOP > MIN_ACTION_TOLERANCE { radius + SLOP } else { MIN_ACTION_TOLERANCE };
    if distSqr <= allowable * allowable {
        if task == DozerTask::DOZER_TASK_BUILD {
            // the object is now no longer awaiting construction, it is being constructed ... note that we might possibly be here multiple times for a single object being built but the setting of the same model condition
            // doesn't have any adverse effects
            w.then(rank::ORDER, goalObject, move |w| w[goalObject].m_modelCondition.clearAndSet(awaiting(), beingBuilt()))
        }
        return Success;
    }
    // if we're in the idle state fail our move. Failure transition is back to DOZER_ACTION_PICK_ACTION_POS, so it is ok to fail. jba.
    if AIInterface::isIdle(w, this.idx().up()) { Failure } else { Continue }
}

/// DozerActionDoActionState::onEnter
fn beginAction<T: Dozer>(w: &mut W, this: Mine<T>) -> StateReturn {
    w[this].work_mut().m_dozerMachine.m_enterFrame = w.getFrame();
    // when building, we have additional movement that we will for docking
    if w[this].work().m_currentTask == DozerTask::DOZER_TASK_BUILD {
        w[this].work_mut().m_buildSubTask = DozerBuildSubTask::DOZER_SELECT_BUILD_DOCK_LOCATION
    }
    Continue
}
/// DozerActionDoActionState::update: Dozer does the "action"
fn doAction<T: Dozer>(w: &mut W, this: Mine<T>) -> StateReturn {
    let me = w.me();
    let (task, Some(goalObject)) = (w[this].work().m_currentTask, T::ACTION.getGoalObject(w, this)) else { return Failure };
    // Yipes, I've been sniped!
    if w[me].isDisabledByType(DisabledType::DISABLED_UNMANNED) {
        return Failure;
    }
    let done = match task {
        DozerTask::DOZER_TASK_BUILD => build(w, this, goalObject),
        DozerTask::DOZER_TASK_REPAIR => repair(w, this, goalObject),
        // The original has nothing here yet.
        DozerTask::DOZER_TASK_FORTIFY => Continue,
        _ => Failure,
    };
    match done {
        Failure => return Failure,
        Success => {
            internalTaskComplete(w, this, task);
            T::ACTION.setGoalObject(w, this, None)
        }
        _ => {}
    }
    clearMinesPerhaps(w, done == Success);
    done
}

fn build<T: Dozer>(w: &mut W, this: Mine<T>, goalObject: Obj) -> StateReturn {
    let (me, ai) = (w.me().idx(), this.up::<AIUpdateInterface>());
    let task = DozerTask::DOZER_TASK_BUILD;
    // Moved this inside Build, since you are allowed to Repair things that are not your player (canRepairObject handles it)
    let (Some(player), true) = (Object::getControllingPlayer(w, me), Object::getPlayerIndex(w, me) == Object::getPlayerIndex(w, goalObject)) else {
        return Failure;
    };

    // if we need to select the dock location and move there do so
    if w[this].work().m_buildSubTask == DozerBuildSubTask::DOZER_SELECT_BUILD_DOCK_LOCATION {
        if let Some(dockLocation) = w[this].work().getDockPoint(task, DozerDockPoint::DOZER_DOCK_POINT_ACTION) {
            AIUpdateInterface::aiMoveToPosition(w, ai, &dockLocation, CommandSourceType::CMD_FROM_AI)
        }
        w[this].work_mut().m_buildSubTask = DozerBuildSubTask::DOZER_MOVING_TO_BUILD_DOCK_LOCATION
    }
    // if we're moving to the build dock location, when we become idle we are there
    if w[this].work().m_buildSubTask == DozerBuildSubTask::DOZER_MOVING_TO_BUILD_DOCK_LOCATION && AIInterface::isIdle(w, ai.idx()) {
        w[this].work_mut().m_buildSubTask = DozerBuildSubTask::DOZER_DO_BUILD_AT_DOCK;
        showDone(w, Done::WorkBegins, goalObject, Some(me), 0)
    }
    // only do the build if we've moved into the dock position
    if w[this].work().m_buildSubTask != DozerBuildSubTask::DOZER_DO_BUILD_AT_DOCK {
        return Continue;
    }
    showWork(w, true);
    let framesToBuild = ThingTemplate::calcTimeToBuild(w, w[goalObject].m_template, player) as Real;
    let progress = if framesToBuild == 0.0 { 1.0 } else { 100.0 / framesToBuild };
    let isRebuild = w[this].work().m_isRebuild;
    // One builds here alone, so he knows himself whether it is finished now.
    let isFinished = w[goalObject].m_constructionPercent + progress >= 100.0;
    w.then(rank::MAKE, goalObject, move |w| buildAPiece(w, me, goalObject, progress, framesToBuild, isRebuild));
    if !isFinished {
        return Continue;
    }
    // move off to the end dock position if present
    let mut pos = w[this].work().getDockPoint(task, DozerDockPoint::DOZER_DOCK_POINT_END).unwrap_or(*w[me].getPosition());
    // Our goal may be inside a building, if we are packing them in tight, so try adjusting. jba.
    let set = AIUpdateInterface::getLocomotorSet(w, ai);
    Pathfinder_adjustToPossibleDestination(w, set, &mut pos);
    AIUpdateInterface::aiMoveToPosition(w, ai, &pos, CommandSourceType::CMD_FROM_AI);
    Success
}
fn awaiting() -> ModelConditionFlags {
    ModelConditionFlags::of([ModelConditionFlagType::MODELCONDITION_AWAITING_CONSTRUCTION])
}

/// The building grows by what a dozer does in one frame, and is finished when all is there.
fn buildAPiece(w: &mut Now, dozer: Obj, goalObject: Obj, progress: Real, framesToBuild: Real, isRebuild: bool) {
    // The original goes on with one that has just been shot and is gone at the end of the frame.
    if w[goalObject].isDestroyed() && w.isOptimized() || !w[goalObject].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
        return;
    }
    // Here he finds out that somebody hides in this place. The site goes, and the money comes back: once, also when what is left of it lies there for a while.
    if w[goalObject].m_constructionPercent == 0.0 && !isRebuild && BuildAssistant::isSomebodyHidden(w, goalObject) {
        if !w[goalObject].isEffectivelyDead() {
            BuildAssistant::cancelConstruct(w, goalObject)
        }
        return;
    }
    let id = w.getID(dozer);
    let goal = &mut w[goalObject];
    goal.m_constructionPercent += progress;
    // since we've just actually contributed a "piece" to this building, we'll say that we are now the producer and the builder
    (goal.m_producerID, goal.m_builderID) = (id, id);
    // every time we construct a piece of the goal object, the goal object gets a little bit o health, note that we're bypassing the regular healing/damage methods here and going straight for the change of the health
    if let Some(body) = Object::getActiveBody(w, goalObject) {
        let piece = w[body].m_maxHealth / framesToBuild;
        ActiveBody::internalChangeHealth(w, goalObject, body, piece)
    }
    if w[goalObject].m_constructionPercent < 100.0 {
        return;
    }
    Object::endConstruction(w, goalObject);
    let goal = &mut w[goalObject];
    // object will now be idle instead of in one of the construction actions
    goal.m_modelCondition.clear_BitFlags(awaiting());
    goal.m_modelCondition.clear_BitFlags(beingBuilt());
    goal.m_constructionPercent = CONSTRUCTION_COMPLETE;
    Stories::mark(w, dozer, told::BUILT);
    // it may have been shot at, and that is seen from now on
    if let Some(body) = Object::getActiveBody(w, goalObject) {
        ActiveBody::evaluateVisualCondition(w, goalObject, body)
    }
    if let Some(player) = Object::getControllingPlayer(w, goalObject) {
        Player::onStructureConstructionComplete(w, player, Some(dozer), goalObject, isRebuild);
        AcademyStats::recordProduction(w, player, goalObject);
        // Now onCreates were called at construction start.  Now at finish is when we want the Game side of OnCreate
        onBuildComplete(w, goalObject)
    }
    // Creation is another valid and essential time to call this.  This building now Looks.
    Object_handlePartitionCellMaintenance(w, goalObject);
    // UnderConstruction just cleared, so update our upgrades
    if !RTS::GENERALS() {
        Object::updateUpgradeModules(w, goalObject)
    }
    showDone(w, Done::WorkEnds, goalObject, Some(dozer), 0);
    showDone(w, Done::Built, goalObject, Some(dozer), 0)
}

fn repair<T: Dozer>(w: &mut W, this: Mine<T>, goalObject: Obj) -> StateReturn {
    let me = w.me().idx();
    let Some(body) = Object::getActiveBody(w, goalObject) else { return Failure };
    // check for fully "repaired"
    if w[body].m_currentHealth == w[body].m_maxHealth {
        showDone(w, Done::Repaired, goalObject, Some(me), 0);
        return Success;
    }
    showWork(w, true);
    // Several dozers/workers can target the same sick building for repair, but the beneficiary of the healing remembers who has been healing it, and rejects everybody else. So I must stop.
    let benefactor = getSoleHealingBenefactor(w, goalObject);
    if benefactor != ObjectID::INVALID_ID && benefactor != w.getID(me) {
        internalTaskComplete(w, this, DozerTask::DOZER_TASK_REPAIR);
        T::ACTION.setGoalObject(w, this, None);
        return Failure;
    }
    // try to give it a little bit-o-health
    let perSecond = T::numbers(data::<T::Numbers>(w, this.idx())).repairPerSecond;
    let health = w[body].m_maxHealth * perSecond / stepsPerSecond(w) as Real;
    let forThisFrameAndTheNext = 2;
    w.then(rank::CLAIM, goalObject, move |w| {
        attemptHealingFromSoleBenefactor(w, goalObject, health, me, forThisFrameAndTheNext);
    });
    Continue
}
/// Object::getSoleHealingBenefactor
pub fn getSoleHealingBenefactor(w: &W, this: Obj) -> ObjectID {
    if w.getFrame() > w[this].m_soleHealingBenefactorExpirationFrame { ObjectID::INVALID_ID } else { w[this].m_soleHealingBenefactorID }
}
/// Object::attemptHealingFromSoleBenefactor: for the non-stacking healers like ambulance and propaganda. Whether it has taken it
pub fn attemptHealingFromSoleBenefactor(w: &mut Now, this: Obj, amount: Real, source: Obj, duration: u32) -> bool {
    let (now, id) = (w.getFrame(), w.getID(source));
    // Either it is ok to accept healing from any who offer or this is my guy, calling again
    if now <= w[this].m_soleHealingBenefactorExpirationFrame && w[this].m_soleHealingBenefactorID != id {
        return false;
    }
    w[this].m_soleHealingBenefactorID = id;
    w[this].m_soleHealingBenefactorExpirationFrame = now + duration;
    if let Some(body) = Object::getActiveBody(w, this) {
        let in_ = DamageInfoInput {
            m_damageType: DamageType::DAMAGE_HEALING,
            m_deathType: DeathType::DEATH_NONE,
            m_sourceID: id,
            m_amount: amount,
            ..Default::default()
        };
        ActiveBody::attemptHealing(w, this, body, &mut DamageInfo { in_, ..Default::default() })
    }
    true
}

/// ActionManager::canRepairObject
pub fn canRepairObject(w: &W, obj: Obj, objectToRepair: Obj, source: CommandSourceType) -> bool {
    let isBroken = Object::getActiveBody(w, objectToRepair).is_some_and(|body| w[body].m_currentHealth != w[body].m_maxHealth);
    let never = [KindOfType::KINDOF_BRIDGE, KindOfType::KINDOF_BRIDGE_TOWER, KindOfType::KINDOF_REBUILD_HOLE];
    let isFinished = |it: Obj| !w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
    isBroken
        && Object::getRelationship(w, obj, objectToRepair) != Relationship::ENEMIES
        && !w[objectToRepair].isEffectivelyDead()
        && !Object::isAnyKindOf(w, objectToRepair, KindOfMaskType::of(never))
        && isFinished(obj)
        && isFinished(objectToRepair)
        && Object::isKindOf(w, obj, KindOfType::KINDOF_DOZER)
        && Object::isKindOf(w, objectToRepair, KindOfType::KINDOF_STRUCTURE)
        && w[obj].m_containedBy.is_none()
        && !isObjectShroudedForAction(w, obj, objectToRepair, source)
}
/// ActionManager::canResumeConstructionOf
pub fn canResumeConstructionOf(w: &W, obj: Obj, site: Obj, source: CommandSourceType) -> bool {
    // Somebody is at work there. A closed fault: nobody can go on with it until the dead builder has sunk into the ground.
    let builder = w.findObjectByID(w[site].m_builderID).filter(|builder| !(w.isOptimized() && w[*builder].isEffectivelyDead()));
    let builder = builder.and_then(|builder| workOf(w, builder));
    let isTaken =
        builder.is_some_and(|work| work.m_currentTask == DozerTask::DOZER_TASK_BUILD && work.getTaskTarget(DozerTask::DOZER_TASK_BUILD) == w.getID(site));
    Object::isKindOf(w, obj, KindOfType::KINDOF_DOZER)
        && Object::getRelationship(w, obj, site) == Relationship::ALLIES
        && w[site].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
        && !w[obj].isEffectivelyDead()
        && !isTaken
        && !isObjectShroudedForAction(w, obj, site, source)
}

/// Of DozerAIUpdate::update what comes behind AIUpdateInterface's: whether his task still makes sense, and the next step of it
pub fn updateWork<T: Dozer>(w: &mut W, this: Mine<T>) {
    let me = w.me().idx();
    let currentTask = w[this].work().m_currentTask;
    if currentTask == DozerTask::DOZER_TASK_INVALID {
        if T::ALWAYS_CLEARS_MINES {
            clearMinesPerhaps(w, true)
        }
    } else if currentTask == DozerTask::DOZER_TASK_REPAIR {
        let target = w.findObjectByID(w[this].work().getTaskTarget(currentTask));
        let source = w[this.up::<AIUpdateInterface>()].m_lastCommandSource;
        if !target.is_some_and(|target| canRepairObject(w, me, target, source)) {
            cancelTask(w, this, currentTask)
        }
    } else if w.isOptimized() && w.findObjectByID(w[this].work().getTaskTarget(currentTask)).is_none() {
        // A closed fault: he drives on to a building that is gone.
        cancelTask(w, this, currentTask)
    }
    T::PRIMARY.updateStateMachine(w, this);
}

// ---- orders

/// The entry point of a construct command to the Dozer
pub fn constructBy<T: Dozer>(
    w: &mut Now,
    this: Idx<T>,
    dozer: Obj,
    what: ThingTemplateRef,
    pos: &Coord3D,
    angle: Real,
    owningPlayer: Idx<Player>,
    isRebuild: bool,
) -> Option<Obj> {
    w[this].work_mut().m_isRebuild = isRebuild;
    // if we're not rebuilding, we have a few checks to pass first for sanity. AI has weaker restriction on building: Just build it.  The ai will validate, or cheat.  jba.
    let isComputer = w[owningPlayer].m_playerType == PlayerType::PLAYER_COMPUTER;
    if !isRebuild && (!isComputer || T::COMPUTERS_NEED_ROOM) {
        if !isComputer && BuildAssistant::canMakeUnit(w, Some(dozer), what) != CanMakeType::CANMAKE_OK {
            return None;
        }
        use BuildAssistant_LocalLegalToBuildOptions as Options;
        let options = Options::CLEAR_PATH.0 | Options::NO_OBJECT_OVERLAP.0;
        let options = if isComputer { options } else { options | Options::TERRAIN_RESTRICTIONS.0 | Options::SHROUD_REVEALED.0 };
        let options = options | BuildAssistant::hiddenOnes(w, owningPlayer);
        if BuildAssistant::isLocationLegalToBuild(w, pos, what, angle, options, Some(dozer), None) != LegalBuildCode::LBC_OK {
            return None;
        }
    }
    let wayOut = if w.isOptimized() { wayOutOfSite(w, dozer, pos, &rules(w).TheThingFactory[what].m_geometryInfo, angle) } else { WayOut::StandsElsewhere };
    if !isRebuild {
        let cost = ThingTemplate::calcCostToBuild(w, what, Some(owningPlayer));
        Money::withdraw(w, owningPlayer, cost as u32);
    }
    // It is important to say this early, before the hooks add/subtract power from a player are executed
    let mut statusBits = ObjectStatusMaskType::of([ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION]);
    statusBits.set(ObjectStatusTypes::OBJECT_STATUS_RECONSTRUCTING, isRebuild);
    let team = w[owningPlayer].m_defaultTeam;
    let obj = TheThingFactory_newObjectWithStatus(w, what, team, statusBits);
    // even though we haven't actually built anything yet, this keeps things tidy
    let id = w.getID(dozer);
    (w[obj].m_producerID, w[obj].m_builderID) = (id, id);
    // leave the supply truck state and now behave like a dozer.
    let mut he = w.be(dozer);
    let mine = he.mine(this);
    T::exitingSupplyTruckState(&mut he, mine);
    // Flatten the terrain underneath the object, then adjust to the flattened height. jba.
    let mut it = w.be(obj);
    setPosition(&mut it, pos);
    setOrientation(&mut it, angle);
    TerrainLogic_flattenTerrain(&mut it, obj);
    let z = getGroundHeight(&it, pos.x, pos.y);
    setPosition(&mut it, &Coord3D { z, ..*pos });
    // Note - very important that we add to map AFTER we flatten terrain. jba.
    Pathfinder_addObjectToPathfindMap(w, obj);
    BuildAssistant::begins(w, obj);

    // set a construction percent for the new object to zero, and newly constructed objects start at one hit point
    w[obj].m_constructionPercent = 0.0;
    if let Some(body) = Object::getActiveBody(w, obj) {
        let down = 1.0 - w[body].m_currentHealth;
        ActiveBody::internalChangeHealth(w, obj, body, down)
    }
    w[obj].m_modelCondition.clearAndSet(beingBuilt(), awaiting());
    newTask(w, this, dozer, DozerTask::DOZER_TASK_BUILD, obj);
    // A closed fault: he builds from outside and not from under the building.
    if let WayOut::To(place) = wayOut {
        w[this].work_mut().m_dockPoint[DozerTask::DOZER_TASK_BUILD.0 as usize].iter_mut().for_each(|point| point.location = place)
    }
    Some(obj)
}

/// aiRepair, for himself
pub fn aiRepair<T: Dozer>(w: &mut W, this: Mine<T>, target: Obj, source: CommandSourceType) {
    let parms = AICommandParms { m_obj: Some(target), ..AICommandParms::new(AICommandType::AICMD_REPAIR, source) };
    AIInterface::aiDoCommand(w, this.up(), &parms)
}
/// This is overridden so that if a player issues a command the dozer can exit the internal state machine and do whatever the player says
pub fn dozerDoCommand<T: Dozer>(w: &mut W, this: Mine<T>, parms: &AICommandParms) {
    // anytime we get a command, just remove any model condition that has us actively building; if we need to show that, that bit will be set anyway again during the build process
    showWork(w, false);
    let ai = this.up::<AIUpdateInterface>();
    if !AIInterface::isAllowedToRespondToAiCommands(w, ai.idx(), parms) {
        return;
    }
    if parms.m_cmdSource == CommandSourceType::CMD_FROM_PLAYER {
        w[this].work_mut().m_brokenOff = DozerTask::DOZER_TASK_INVALID
    }
    let task = w[this].work().m_currentTask;
    let isFree = task == DozerTask::DOZER_TASK_INVALID;
    match parms.m_cmd {
        AICommandType::AICMD_MOVE_AWAY_FROM_UNIT if T::STANDS_FAST => {
            // We only want to do this if we aren't busy doing dozer things. jba. Or if the other guy is a dozer too.
            let otherIsDozer = parms.m_obj.is_some_and(|other| Object::isKindOf(w, other, KindOfType::KINDOF_DOZER));
            if RTS::GENERALS() && isFree {
                // Without a break in the C++: it goes on as if it had to repair the other, and goes idle there, once.
                return dozerDoCommand(w, this, &AICommandParms { m_cmd: AICommandType::AICMD_REPAIR, ..parms.clone() });
            }
            if !RTS::GENERALS() && (otherIsDozer || isFree) {
                AIUpdateInterface::aiDoCommand(w, ai, parms)
            }
        }
        AICommandType::AICMD_REPAIR | AICommandType::AICMD_RESUME_CONSTRUCTION => {
            // if we have no task right now, go idle so we can immediately respond to this
            if isFree {
                AIUpdateInterface::aiIdle(w, ai, CommandSourceType::CMD_FROM_AI)
            }
            let source = parms.m_cmdSource;
            let (this, me, Some(target), isRepair) = (this.idx(), w.me().idx(), parms.m_obj, parms.m_cmd == AICommandType::AICMD_REPAIR) else { return };
            w.then(
                rank::ORDER,
                me,
                move |w| if isRepair { privateRepair(w, this, me, target, source) } else { privateResumeConstruction(w, this, me, target, source) },
            )
        }
        _ => {
            // if this is from the player, cancel our current task
            let isPlayers = parms.m_cmdSource == CommandSourceType::CMD_FROM_PLAYER;
            if isPlayers && !isFree {
                cancelTask(w, this, task)
            }
            AIUpdateInterface::aiDoCommand(w, ai, parms);
            // when a player issues commands, this will cause the dozer to re-evaluate what it's doing
            if isPlayers {
                T::PRIMARY.resetToDefaultState(w, this);
            }
        }
    }
}
/// Issue an order for the Dozer to go repair the target 'obj'
pub fn privateRepair<T: Dozer>(w: &mut Now, this: Idx<T>, dozer: Obj, target: Obj, source: CommandSourceType) {
    // canAcceptNewRepair: not if it is what we are repairing right now
    if w[this].work().m_currentTask == DozerTask::DOZER_TASK_REPAIR && w[this].work().getTaskTarget(DozerTask::DOZER_TASK_REPAIR) == w.getID(target) {
        return;
    }
    // if this object is already actively being repaired by another dozertype we won't also try to go repair it
    let repairer = getSoleHealingBenefactor(w, target);
    if canRepairObject(w, dozer, target, source) && (repairer == ObjectID::INVALID_ID || repairer == w.getID(dozer)) {
        newTask(w, this, dozer, DozerTask::DOZER_TASK_REPAIR, target)
    }
}
/// Resume construction on a building
pub fn privateResumeConstruction<T: Dozer>(w: &mut Now, this: Idx<T>, dozer: Obj, site: Obj, source: CommandSourceType) {
    if canResumeConstructionOf(w, dozer, site, source) {
        newTask(w, this, dozer, DozerTask::DOZER_TASK_BUILD, site)
    }
}

/// The place we go to build or repair is the closest spot from us to them
pub fn findGoodBuildOrRepairPosition(w: &mut Now, me: Obj, target: Obj) -> Coord3D {
    let (ours, theirs) = (*w[me].getPosition(), *w[target].getPosition());
    let mut offset = Vector3 { X: ours.x - theirs.x, Y: ours.y - theirs.y, Z: ours.z - theirs.z };
    offset.Normalize();
    // This scaler makes FindPositionAround bias towards our side
    let half = w[target].m_geometryInfo.m_majorRadius / 2.0;
    // if findPositionAround fails, we need to say something.
    let workingPosition = Coord3D { x: theirs.x + offset.X * half, y: theirs.y + offset.Y * half, z: theirs.z + offset.Z * half };
    // this is a little cheesy... the idea is that we can only choose a location that is pretty close in z to the desired one. this prevents us from choosing a space at the bottom of a cliff when the space we want is at the
    // top of the cliff. ideally we should do a funky terrain-zone compare but that isn't well-exposed... (srj)
    const MAX_Z_DELTA: Real = 10.0;
    let flies = isUsingAirborneLocomotor(&w.be(me));
    let mut options = FindPositionOptions { minRadius: 0.0, maxRadius: 100.0, sourceToPathToDest: Some(me), ..Default::default() };
    if flies {
        options.ignoreObject = Some(target) // Flyers can ignore stuff, so they can approach right over the target if they want.
    } else {
        options.maxZDelta = MAX_Z_DELTA
    }
    PartitionManager_findPositionAround(&mut w.be(me), &workingPosition, &options).unwrap_or(workingPosition)
}

pub fn newTask<T: Dozer>(w: &mut Now, this: Idx<T>, dozer: Obj, task: DozerTask, target: Obj) {
    let id = w.getID(dozer);
    w[this].work_mut().m_brokenOff = DozerTask::DOZER_TASK_INVALID;
    w[this].forgetDock();
    // special check for the build task, we should never be given more than one of them ... for the other tasks we just forget what we were doing and the new target takes precedence for the task
    if task == DozerTask::DOZER_TASK_BUILD || task == DozerTask::DOZER_TASK_REPAIR {
        if w[this].work().isTaskPending(task) {
            let mut w = w.be(dozer);
            let mine = w.mine(this);
            cancelTask(&mut w, mine, task)
        }
        let start = findGoodBuildOrRepairPosition(w, dozer, target);
        // for building, we say that even "thinking" about building or rebuilding an object sets us as the current builder of that object.  this allows any dozers that are ordered later to resume construction on something to
        // see that somebody is already taking care of it and then they won't be even try to resume a build since we don't allow multiple dozers/workers to double up on construction efforts
        if task == DozerTask::DOZER_TASK_BUILD {
            w[target].m_builderID = id
        }
        // move away from the dock point at the end of build.
        let at = *w[target].getPosition();
        let mut away = Coord3D { x: start.x - at.x, y: start.y - at.y, z: 0.0 };
        away.normalize();
        away.scale(5.0 * PATHFIND_CELL_SIZE_F);
        let end = if T::STEPS_AWAY { start + away } else { start };
        for (point, location) in w[this].work_mut().m_dockPoint[task.0 as usize].iter_mut().zip([start, start, end]) {
            (point.valid, point.location) = (true, location)
        }
    }
    w[this].work_mut().m_task[task.0 as usize] = DozerTaskInfo { m_targetObjectID: w.getID(target), m_taskOrderFrame: w.getFrame() };
    // reset the dozer behavior so that it can re-evaluate which task to continue working on
    let mut w = w.be(dozer);
    let mine = w.mine(this);
    T::PRIMARY.resetToDefaultState(&mut w, mine);
    T::exitingSupplyTruckState(&mut w, mine)
}

/// Cancel a task and reset the dozer behavior state machine so that it can re-evaluate what it wants to do if it was working on the task being cancelled
pub fn cancelTask<T: Dozer>(w: &mut W, this: Mine<T>, task: DozerTask) {
    if task != DozerTask::DOZER_TASK_INVALID {
        internalTaskComplete(w, this, task);
        // stop the dozer from moving
        T::stopMoving(w, this)
    }
    T::PRIMARY.resetToDefaultState(w, this);
}
/// Set a task as successfully completed, or clear it, since its goal is gone
pub fn internalTaskComplete<T: Dozer>(w: &mut W, this: Mine<T>, task: DozerTask) {
    // the builder is no longer actively building or repairing something
    if task == DozerTask::DOZER_TASK_BUILD || task == DozerTask::DOZER_TASK_REPAIR {
        showWork(w, false)
    }
    let row = w[this].work_mut();
    row.m_task[task.0 as usize] = DozerTaskInfo::default();
    row.m_dockPoint[task.0 as usize].iter_mut().for_each(|point| point.valid = false)
}
/// Have to say goodbye to the thing we might be building or repairing so someone else can do it. A closed fault: he takes it up again when he can.
pub fn dropWork<T: Dozer>(w: &mut Now, this: Idx<T>, becomingDisabled: bool) {
    if RTS::GENERALS() {
        return;
    }
    let me = buildingOf(w, this.up());
    if becomingDisabled {
        let task = w[this].work().m_currentTask;
        if task != DozerTask::DOZER_TASK_INVALID {
            let target = w[this].work().getTaskTarget(task);
            let mut w = w.be(me);
            let mine = w.mine(this);
            cancelTask(&mut w, mine, task);
            if w.isOptimized() {
                let work = w[this].work_mut();
                (work.m_brokenOff, work.m_brokenOffTarget) = (task, target)
            }
        }
        return;
    }
    let task = std::mem::replace(&mut w[this].work_mut().m_brokenOff, DozerTask::DOZER_TASK_INVALID);
    let Some(building) = w.findObjectByID(w[this].work().m_brokenOffTarget) else { return };
    if task == DozerTask::DOZER_TASK_BUILD {
        privateResumeConstruction(w, this, me, building, CommandSourceType::CMD_FROM_AI)
    } else if task == DozerTask::DOZER_TASK_REPAIR {
        privateRepair(w, this, me, building, CommandSourceType::CMD_FROM_AI)
    }
}
/// If we were building something, kill the active-construction flag on it: the original has forgotten by then what it was.
pub fn forgetWork<T: Dozer>(w: &mut Now, this: Idx<T>) {
    let mine = w.mine(this);
    for task in 0..DOZER_NUM_TASKS as i32 {
        if w[this].work().isTaskPending(DozerTask(task)) {
            cancelTask(w, mine, DozerTask(task))
        }
    }
}
