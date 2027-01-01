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

//! Translated to Rust and changed: RailroadGuideAIUpdate.cpp: trains. A locomotive follows waypoints from one to the next, brakes and waits at its stations, and pulls one carriage after the other behind it. Whatever stands in its way is run over.
//!
//! A train has its turn as a whole, in one deed: each of its parts moves the next one. The track itself (TrainTrack) is the map's.

use ai::AIStateMachine;
use damage::ObjectDamage;
use enums::*;
use fields::fields;
use ground::{TerrainLogic, TrainTrack};
use math::basetype::{Coord3D, RTS};
use math::matrix3d::Matrix3D;
use math::trig::stdAngleDiff;
use math::wwmath::WWMath;
use object::*;
use rules::RailroadBehaviorModuleData;
use std::sync::Arc;
use xfer::{Saved, Snapshot, Xfer, ofGame, xferVersion};

use RailroadBehavior_ConductorState as Conductor;

const FRAMES_UNPULLED_LONG_ENOUGH_TO_UNHITCH: i32 = 2;

/// A place on a round track, which goes on behind its end. Not in the C++, which goes round for ever: one of no length, or a train that is farther than it gets in a step, is at the beginning.
fn aroundTrack(mut distance: Real, length: Real) -> Real {
    if distance.is_nan() || distance.abs() >= 1000.0 * length {
        return 0.0;
    }
    while distance > length {
        distance -= length
    }
    while distance < 0.0 {
        distance += length
    }
    distance
}
#[test]
fn a_train_goes_round_a_track_and_is_somewhere_on_one_of_no_length() {
    assert_eq!((aroundTrack(250.0, 100.0), aroundTrack(-30.0, 100.0), aroundTrack(100.0, 100.0)), (50.0, 70.0, 100.0));
    for (distance, length) in [(5.0, 0.0), (-5.0, 0.0), (0.0, 0.0), (1e30, 100.0), (f32::INFINITY, 100.0), (f32::NAN, 100.0)] {
        assert_eq!(aroundTrack(distance, length), 0.0)
    }
}

fields! {
    #[derive(Clone)]
    pub struct RailroadBehavior_PullInfo, version 1 {
        /// 1 = forward, -1 = backward
        m_direction: Real, save;
        speed: Real, save;
        trackDistance: Real, save;
        towHitchPosition: Coord3D, save;
        m_mostRecentSpecialPointHandle: i32, save;
        previousWaypoint: u32, save;
        currentWaypoint: u32, save;
    }
}

fields! {
    /// It has all of a PhysicsBehavior and is not one for the table of classes: nobody finds it as its object's m_physics, in the C++ neither.
    #[derive(Clone)]
    pub struct RailroadBehavior : PhysicsBehavior, state {
        m_nextStationTask: RailroadBehavior_StationTask, state;
        /// the ID of the object I am directly pulling
        m_trailerID: ObjectID, state;
        m_currentPointHandle: i32, state;
        m_waitAtStationTimer: i32, state;
        /// true once we have made all the cars in the train
        m_carriagesCreated: bool, state;
        /// has somebody ever hitched me? Remains true, even after puller dies.
        m_hasEverBeenHitched: bool, state;
        /// I have not entered the real track yet, so leave me alone
        m_waitingInWings: bool, state;
        /// I have reached the end of a non looping track
        m_endOfLine: bool, state;
        m_isLocomotive: bool, state;
        /// Am the carriage in front, i.e. do I provide the movement and scheduling AI for m_trailerID, and therefore for his and his and his...
        m_isLeadCarraige: bool, state;
        /// updates since I was pulled last
        m_wantsToBeLeadCarraige: i32, state;
        /// If I wait at a station, I should also evacuate everybody when I get there
        m_disembark: bool, state;
        /// Am I in a tunnel, so I will not snap to ground height, until the next waypoint
        m_inTunnel: bool, state;
        m_conductorState: RailroadBehavior_ConductorState, state;
        m_anchorWaypointID: WaypointID = WaypointID::INVALID_WAYPOINT_ID, state;
        /// This will prevent a loco from departing a station
        m_held: bool, state;
        conductorPullInfo: RailroadBehavior_PullInfo, state;
        m_pullInfo: RailroadBehavior_PullInfo, state;
        /// m_track: the waypoint at which the track begins that it has with its locomotive. After loading it gets it anew.
        m_trackFrom: WaypointID = WaypointID::INVALID_WAYPOINT_ID, state;
        /// have I TRIED to load track data, yet? I only try once!
        m_trackDataLoaded: bool, state;
        /// The sound of its wheels goes on.
        m_isHeard: bool, state;
        /// Its picture is hidden: it waits outside, or has gone.
        m_isHidden: bool, state;
    }
}
impl Snapshot for RailroadBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersion(xfer, ofGame(3, 2))?;
        if version >= 2 {
            self.base.xfer(xfer)?;
            self.m_nextStationTask.xfer(xfer)?;
            self.m_trailerID.xfer(xfer)?;
            self.m_currentPointHandle.xfer(xfer)?;
            self.m_waitAtStationTimer.xfer(xfer)?;
            self.m_carriagesCreated.xfer(xfer)?;
            self.m_hasEverBeenHitched.xfer(xfer)?;
            self.m_waitingInWings.xfer(xfer)?;
            self.m_endOfLine.xfer(xfer)?;
            self.m_isLocomotive.xfer(xfer)?;
            self.m_isLeadCarraige.xfer(xfer)?;
            self.m_wantsToBeLeadCarraige.xfer(xfer)?;
            self.m_disembark.xfer(xfer)?;
            self.m_inTunnel.xfer(xfer)?;
            self.m_conductorState.xfer(xfer)?;
            self.m_anchorWaypointID.xfer(xfer)?;
            self.m_pullInfo.xfer(xfer)?;
            self.conductorPullInfo.xfer(xfer)?;
        }
        if version >= 3 { self.m_held.xfer(xfer) } else { Ok(()) }
    }
}
class!(RailroadBehavior = classes::RAILROAD_BEHAVIOR, shared, is UpdateModule BehaviorModule);

/// Stands for no point of the track.
const NO_POINT: u32 = 0xfacade;

impl RailroadBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let (physics, data) = (data(w, this), data::<RailroadBehaviorModuleData>(w, this));
            let me = &mut w[own::<Self>(this)];
            me.base.construct(physics);
            let begin = RailroadBehavior_PullInfo {
                m_direction: 1.0,
                m_mostRecentSpecialPointHandle: NO_POINT as i32,
                previousWaypoint: NO_POINT,
                currentWaypoint: NO_POINT,
                ..Default::default()
            };
            (me.conductorPullInfo, me.m_pullInfo, me.m_currentPointHandle) = (begin.clone(), begin, NO_POINT as i32);
            (me.m_waitingInWings, me.m_isLocomotive, me.m_isLeadCarraige) = (true, data.m_isLocomotive, data.m_isLocomotive);
            me.m_conductorState = if data.m_isLocomotive { RailroadBehavior_ConductorState::ACCELERATE } else { RailroadBehavior_ConductorState::COAST };
            // As PhysicsBehavior: not in the frame in which it is made.
            constructAsleep(w, this, UPDATE_SLEEP_NONE)
        }),
        phase: Some(world::PHASE_PHYSICS),
        // As PhysicsBehavior, whose class it is in the original: a train without a driver rolls on.
        disabledTypesToProcess: Some(|_, _| bitflags::DisabledMaskType::ALL),
        update: Some(|w, this| {
            let (me, this) = (w.me().idx(), this.cast::<Self>().idx());
            w.then(rank::PLACE, me, move |w| Self::go(w, this, me));
            UPDATE_SLEEP_NONE
        }),
        onCollide: Some(|w, this, other, _, _| {
            let (me, this) = (w.me().idx(), this.cast::<Self>().idx());
            if let Some(other) = other.filter(|_| !w[this].m_waitingInWings && !w[this].m_endOfLine) {
                w.then(rank::DAMAGE, me, move |w| Self::runInto(w, this, me, other))
            }
        }),
        loadPostProcess: Some(|w, this| {
            let me = &mut w[own::<Self>(this)];
            (me.m_trackDataLoaded, me.m_trackFrom) = (false, WaypointID::INVALID_WAYPOINT_ID)
        }),
        ..ModuleClass::of::<Self>()
    };

    fn of(w: &W, carriage: Obj) -> Option<Idx<Self>> {
        Object::findModule::<Self>(w, carriage)
    }
    fn track(w: &W, this: Idx<Self>) -> Option<Arc<TrainTrack>> {
        w.the::<TerrainLogic>().trackFrom(w[this].m_trackFrom.0)
    }
    /// The one behind it, if there is one
    fn trailer(w: &W, this: Idx<Self>) -> Option<Obj> {
        w.findObjectByID(w[this].m_trailerID)
    }
    /// Whether this object hangs on me, by way of others. Not in the C++, for a crash: the last carriage of a saved game looks for one more behind it, finds its own locomotive while the train still stands close together,
    /// and the train then pulls itself without end.
    fn pulls(w: &W, this: Idx<Self>, obj: Obj) -> bool {
        let mut at = this;
        while let Some(trailer) = Self::trailer(w, at) {
            if trailer == obj {
                return true;
            }
            let Some(next) = Self::of(w, trailer) else { return false };
            at = next
        }
        false
    }
    /// I return that I am a railroad only if I am at one of the ends, otherwise I refuse to cooperate
    fn isRailroad(w: &W, this: Idx<Self>) -> bool {
        let it = &w[this];
        it.m_trackFrom != WaypointID::INVALID_WAYPOINT_ID
            && !it.m_waitingInWings
            && !it.m_endOfLine
            && (it.m_isLeadCarraige || it.m_trailerID == ObjectID::INVALID_ID)
    }

    // ---- the track, and who belongs to the train

    /// First we scan the map for the nearest waypoint. It could have been recorded in a saved game: then it is that one again.
    fn loadTrackData(w: &mut Now, this: Idx<Self>, me: Obj) {
        if w[this].m_anchorWaypointID == WaypointID::INVALID_WAYPOINT_ID {
            let (myPos, mut closestDistance) = (*w[me].getPosition(), 99999.9);
            let mut anchor = None;
            for way in &w.the::<TerrainLogic>().m_waypoints.0 {
                let distance = (myPos - way.m_location).length();
                if closestDistance > distance {
                    (closestDistance, anchor) = (distance, Some(way.m_id))
                }
            }
            let Some(anchor) = anchor else { return };
            w[this].m_anchorWaypointID = WaypointID(anchor)
        }
        if w.the::<TerrainLogic>().m_waypoints.getWaypointByID(w[this].m_anchorWaypointID.0).is_some() {
            w[this].m_trackFrom = w[this].m_anchorWaypointID
        }
    }
    /// A carriage that stands close behind me and hangs on nobody yet: the map artist may have put some cars down on the track for us to find. Or the one that a saved game says.
    fn findCarriage(w: &Now, this: Idx<Self>, me: Obj) -> Option<Obj> {
        if let Some(trailer) = Self::trailer(w, this) {
            return Some(trailer);
        }
        let maxRadius = w[me].m_geometryInfo.m_majorRadius * 2.0;
        let (at, dir) = (*w[me].getPosition(), w[me].getUnitDirectionVector2D());
        // negative, since I want the back, not the front
        let myHitchLoc = Coord3D { x: at.x + dir.x * -maxRadius, y: at.y + dir.y * -maxRadius, z: at.z + dir.z * -maxRadius };
        let isValidCarriage = |other: Obj| {
            let Some(it) = Self::of(w, other).filter(|_| other != me) else { return false };
            // two of us can't pull you
            !w[it].m_hasEverBeenHitched && !Self::pulls(w, it, me) && Object::getRelationship(w, me, other) == Relationship::ALLIES
        };
        getClosestObject(w, Around::Pos(myHitchLoc), maxRadius, DistanceCalculationType::FROM_CENTER_2D, isValidCarriage).map(|(it, _)| it)
    }
    /// What stands behind me, and behind that, hangs on me from now on. Where there is nothing the files say what a locomotive pulls.
    fn createCarriages(w: &mut Now, this: Idx<Self>, me: Obj) {
        let list = &data::<RailroadBehaviorModuleData>(w, this).m_carriageTemplateNameData;
        let first = list.first().map(|name| rules(w).thingNamed(name)).filter(|it| it.is_some());
        if let Some(first) = first {
            if let Some(close) = Self::findCarriage(w, this, me) {
                Self::hitch(w, this, me, close);
                Self::hitchNewCarriagebyProximity(w, this, close)
            } else {
                let mut last = this;
                for name in list {
                    let template = if last == this { first } else { rules(w).thingNamed(name) };
                    if template.is_none() {
                        break;
                    }
                    let team = w[me].m_team;
                    let carriage = TheThingFactory_newObject(w, template, team);
                    Self::hitch(w, last, me, carriage);
                    let Some(it) = Self::of(w, carriage).filter(|it| !w[*it].m_isLocomotive) else { break };
                    Self::join(w, it, this);
                    last = it
                }
            }
        }
        w[this].m_carriagesCreated = true
    }
    fn hitch(w: &mut Now, this: Idx<Self>, maker: Obj, trailer: Obj) {
        w[trailer].m_producerID = w.getID(maker);
        w[this].m_trailerID = w.getID(trailer)
    }
    /// so no other trains try to hitch me onto them
    fn join(w: &mut Now, this: Idx<Self>, puller: Idx<Self>) {
        w[this].m_trackFrom = w[puller].m_trackFrom;
        w[this].m_hasEverBeenHitched = true
    }
    fn hitchNewCarriagebyProximity(w: &mut Now, puller: Idx<Self>, me: Obj) {
        let Some(this) = Self::of(w, me).filter(|it| !w[*it].m_isLocomotive) else { return };
        Self::join(w, this, puller);
        if let Some(close) = Self::findCarriage(w, this, me) {
            Self::hitch(w, this, me, close);
            Self::hitchNewCarriagebyProximity(w, this, close)
        }
    }

    // ---- its turn

    fn go(w: &mut Now, this: Idx<Self>, me: Obj) {
        if !w[this].m_trackDataLoaded && w[this].m_isLocomotive {
            Self::loadTrackData(w, this, me);
            if Self::track(w, this).is_some() {
                Self::createCarriages(w, this, me)
            }
            w[this].m_trackDataLoaded = true
        }
        let Some(track) = Self::track(w, this) else { return };
        let d = data::<RailroadBehaviorModuleData>(w, this);
        if w[this].m_isLocomotive {
            Self::conduct(w, this, me, d)
        }
        // if this flag survived until now, I have lost my puller
        let isForgotten = w[this].m_wantsToBeLeadCarraige > frames(w, FRAMES_UNPULLED_LONG_ENOUGH_TO_UNHITCH) as i32;
        if isForgotten {
            w[this].m_isLeadCarraige = true
        }
        if w[this].m_isLeadCarraige {
            let friction = eachStep(w, d.m_friction);
            if w[this].m_conductorState == Conductor::COAST {
                w[this].conductorPullInfo.speed *= friction;
                Self::run(w, this, me, d, false)
            }
            let conductor = &mut w[this].conductorPullInfo;
            conductor.trackDistance += conductor.speed;
            // only normalize track position for a looping track, otherwise, let train exit by exceeding tracklength
            if track.m_isLooping {
                conductor.trackDistance = aroundTrack(conductor.trackDistance, track.m_length)
            }
            let distance = conductor.trackDistance;
            w[this].conductorPullInfo.towHitchPosition = Self::FindPosByPathDistance(w, this, me, &track, distance, false);
            // let the conductor pull "me" while resetting my info, then...
            let conductor = w[this].conductorPullInfo.clone();
            Self::pull(w, this, me, &track, &conductor)
        } else if !isForgotten {
            // like every young carriage, I aspire to be the lead carriage some day
            w[this].m_wantsToBeLeadCarraige += 1
        }
        Self::beSeen(w, this, me, &track)
    }
    /// The engine driver: he speeds up, brakes before a station, and waits there.
    fn conduct(w: &mut Now, this: Idx<Self>, me: Obj, d: &RailroadBehaviorModuleData) {
        let direction = w[this].conductorPullInfo.m_direction;
        match w[this].m_conductorState {
            Conductor::APPLY_BRAKES => {
                let speed = w[this].conductorPullInfo.speed * eachStep(w, d.m_braking);
                w[this].conductorPullInfo.speed = speed;
                if speed.abs() < perStep(w, if RTS::GENERALS() { 0.01 } else { 0.1 }) {
                    w[this].conductorPullInfo.speed = 0.0;
                    w[this].m_waitAtStationTimer = d.m_waitAtStationTime as i32;
                    w[this].m_conductorState = Conductor::WAIT_AT_STATION;
                    Self::makeAWallOutOfThisTrain(w, this, me, true);
                    if std::mem::take(&mut w[this].m_disembark) {
                        Self::disembark(w, this, me)
                    }
                }
            }
            Conductor::WAIT_AT_STATION => {
                w[this].m_waitAtStationTimer = w[this].m_waitAtStationTimer.wrapping_sub(1);
                let left = w[this].m_waitAtStationTimer;
                if left <= 0 && !w[this].m_held {
                    w[this].m_conductorState = Conductor::ACCELERATE;
                    w[this].conductorPullInfo.speed = perStep(w, 0.05) * direction;
                    Self::run(w, this, me, d, true);
                    Self::makeAWallOutOfThisTrain(w, this, me, false)
                } else if left as u32 == d.m_waitAtStationTime / 4 {
                    sound(&mut w.be(me), &d.m_whistleSound)
                }
            }
            Conductor::ACCELERATE => {
                // push start multiplier: so much in a frame and a frame
                let push = perStep(w, perStep(w, 0.02)) * direction;
                let speed = (w[this].conductorPullInfo.speed + push) * eachStep(w, d.m_acceleration);
                let most = d.m_speedMax;
                w[this].conductorPullInfo.speed = if speed > most {
                    most
                } else if speed < -most {
                    -most
                } else {
                    speed
                };
                Self::run(w, this, me, d, true)
            }
            _ => {}
        }
    }
    /// Its wheels are heard, or no more.
    fn run(w: &mut Now, this: Idx<Self>, me: Obj, d: &RailroadBehaviorModuleData, isOn: bool) {
        if w[this].m_isHeard != isOn {
            w[this].m_isHeard = isOn;
            soundKept(&mut w.be(me), &d.m_runningSound, isOn)
        }
    }
    fn beSeen(w: &mut Now, this: Idx<Self>, me: Obj, track: &TrainTrack) {
        let isHidden = !track.m_isLooping && (w[this].m_waitingInWings || w[this].m_endOfLine);
        if w[this].m_isHidden != isHidden {
            w[this].m_isHidden = isHidden;
            let who = w.getID(me);
            show(&mut w.be(me), Audience::Thing, Seen::Hidden { who, isHidden })
        }
        // turn off smoke effects if we are in a tunnel
        let pos = w[me].getPosition();
        let isInTunnel = pos.z < w.the::<TerrainLogic>().getGroundHeight(pos.x, pos.y) - 3.0;
        w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_OVER_WATER, isInTunnel)
    }
    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(
            w,
            |it: &Self| it.m_isHidden || it.m_isHeard,
            |w, this| {
                let (who, it) = (w.getID(w.me().idx()), &w[this]);
                let (isHidden, isHeard) = (it.m_isHidden, it.m_isHeard);
                if isHidden {
                    show(w, Audience::Thing, Seen::Hidden { who, isHidden })
                }
                if isHeard {
                    soundKept(w, &data::<RailroadBehaviorModuleData>(w, this.idx()).m_runningSound, true)
                }
            },
        )
    }
    /// The train from here on
    fn eachBehind(w: &mut Now, this: Idx<Self>, me: Obj, mut does: impl FnMut(&mut Now, Obj)) {
        let (mut at, mut who) = (this, me);
        loop {
            does(w, who);
            let Some(trailer) = Self::trailer(w, at) else { return };
            let Some(next) = Self::of(w, trailer) else { return };
            (at, who) = (next, trailer)
        }
    }
    /// Temporarily treat the whole train as an obstacle, while it stands.
    fn makeAWallOutOfThisTrain(w: &mut Now, this: Idx<Self>, me: Obj, on: bool) {
        if !RTS::GENERALS() {
            let wall = if on { Pathfinder_createAWallFromMyFootprint } else { Pathfinder_removeWallFromMyFootprint };
            Self::eachBehind(w, this, me, wall)
        }
    }
    fn disembark(w: &mut Now, this: Idx<Self>, me: Obj) {
        Self::eachBehind(w, this, me, |w, it| {
            if w[it].m_contain.is_some() {
                Object_orderAllPassengersToExit(w, it, CommandSourceType::CMD_FROM_AI, false)
            }
        })
    }

    // ---- who pulls whom, and where to

    /// It goes as far behind its puller as it is long, and pulls the one behind it. Whoever has nobody behind him is the caboose, and goes for good where the track ends.
    fn pull(w: &mut Now, this: Idx<Self>, me: Obj, track: &TrainTrack, puller: &RailroadBehavior_PullInfo) {
        Self::updatePositionTrackDistance(w, this, me, track, puller);
        let Some(trailer) = Self::trailer(w, this) else {
            w[this].m_trailerID = ObjectID::INVALID_ID;
            if w[this].m_endOfLine {
                TheGameLogic_destroyObject(w, me)
            }
            return;
        };
        let Some(next) = Self::of(w, trailer) else { return };
        w[next].m_wantsToBeLeadCarraige = 0;
        let Some(track) = Self::track(w, next) else { return };
        // copy my puller to my conductor, so that if I ever get detached (meaning that if this function stops getting called), I will take over as the lead carriage!
        let mut mine = w[this].m_pullInfo.clone();
        w[next].conductorPullInfo = mine.clone();
        mine.previousWaypoint = mine.currentWaypoint;
        w[this].m_pullInfo = mine.clone();
        Self::pull(w, next, trailer, &track, &mine)
    }
    fn updatePositionTrackDistance(w: &mut Now, this: Idx<Self>, me: Obj, track: &TrainTrack, puller: &RailroadBehavior_PullInfo) {
        let hitchRadius = w[me].m_geometryInfo.m_majorRadius;
        let trackDistance = puller.trackDistance - hitchRadius * 2.0;
        let myInfo = &mut w[this].m_pullInfo;
        (myInfo.trackDistance, myInfo.speed, myInfo.m_direction) = (trackDistance, puller.speed, puller.m_direction);
        w[this].m_pullInfo.towHitchPosition = Self::FindPosByPathDistance(w, this, me, track, trackDistance, false);
        let carPosition = Self::FindPosByPathDistance(w, this, me, track, trackDistance, true);

        let (pos, dir, before) = (*w[me].getPosition(), w[me].getUnitDirectionVector2D(), *w[me].getTransformMatrix());
        let turnPos = (pos.x + dir.x * -hitchRadius, pos.y + dir.y * -hitchRadius);
        let desiredAngle = WWMath::Atan2(puller.towHitchPosition.y - turnPos.1, puller.towHitchPosition.x - turnPos.0);
        let relAngle = stdAngleDiff(desiredAngle, before.Get_Z_Rotation());
        let mut tmp = Matrix3D::Identity;
        tmp.Translate(turnPos.0, turnPos.1, 0.0);
        tmp.Translate(carPosition.x - turnPos.0, carPosition.y - turnPos.1, 0.0);
        tmp.In_Place_Pre_Rotate_Z(relAngle);
        tmp.Translate(-turnPos.0, -turnPos.1, 0.0);
        let mut mtx = Matrix3D::Multiply(&tmp, &before);
        if !w[this].m_inTunnel {
            // enforce ground elevation
            mtx.Set_Z_Translation(w.the::<TerrainLogic>().getGroundHeight(turnPos.0, turnPos.1))
        }
        setTransformMatrix(&mut w.be(me), &mtx);
        Object_handlePartitionCellMaintenance(w, me)
    }
    /// Where on the track it is so far from its beginning. With `setState` the locomotive sniffs the track to smell for the next station and tunnel.
    fn FindPosByPathDistance(w: &mut Now, this: Idx<Self>, me: Obj, track: &TrainTrack, dist: Real, setState: bool) -> Coord3D {
        w[this].m_waitingInWings = false;
        let (mut actualDistance, length) = (dist, track.m_length);
        if track.m_isLooping {
            actualDistance = aroundTrack(actualDistance, length)
        } else {
            if dist < 0.0 {
                w[this].m_waitingInWings = true
            } else if dist >= length {
                w[this].m_endOfLine = true
            }
            let least = if length < dist { length } else { dist };
            actualDistance = if least > 0.0 { least } else { 0.0 }
        }
        let mut pos = Coord3D::default();
        for (i, thisPoint) in track.m_pointList.iter().enumerate() {
            if thisPoint.m_distanceFromFirst >= actualDistance {
                continue;
            }
            // I am after this point, and
            pos = thisPoint.m_position;
            let Some(nextPoint) = track.m_pointList.get(i + 1).filter(|next| next.m_distanceFromFirst > actualDistance) else { continue };
            // I am between this point and the next
            if setState {
                Self::pass(w, this, me, thisPoint)
            }
            let difference = actualDistance - thisPoint.m_distanceFromFirst;
            let mut delta = nextPoint.m_position - pos;
            delta.normalize();
            return Coord3D { x: pos.x + delta.x * difference, y: pos.y + delta.y * difference, z: pos.z + delta.z * difference };
        }
        pos
    }
    fn pass(w: &mut Now, this: Idx<Self>, me: Obj, point: &ground::TrackPoint) {
        let edge = w[this].m_currentPointHandle != point.m_handle;
        w[this].m_inTunnel = point.m_isTunnelOrBridge;
        if !edge {
            return;
        }
        let d = data::<RailroadBehaviorModuleData>(w, this);
        if w[this].m_isLocomotive {
            w[this].m_currentPointHandle = point.m_handle;
            let turnsAround = point.m_isPingPong && w[this].conductorPullInfo.m_mostRecentSpecialPointHandle != point.m_handle;
            if point.m_isStation || point.m_isDisembark || turnsAround {
                w[this].m_conductorState = Conductor::APPLY_BRAKES;
                w[this].m_disembark = !point.m_isStation && point.m_isDisembark;
                Self::run(w, this, me, d, false)
            }
            if !point.m_isStation && !point.m_isDisembark && turnsAround {
                let conductor = &mut w[this].conductorPullInfo;
                conductor.m_mostRecentSpecialPointHandle = point.m_handle;
                conductor.m_direction = -conductor.m_direction
            }
        }
        if !point.m_isTunnelOrBridge {
            // play my clickety clack sound, `cause I just rode over a join IN the tracks
            sound(&mut w.be(me), &d.m_clicketyClackSound)
        }
    }

    // ---- who stands in its way

    fn runInto(w: &mut Now, this: Idx<Self>, me: Obj, other: Obj) {
        if Self::of(w, other).is_some_and(|it| Self::isRailroad(w, it)) {
            if w[this].m_isLocomotive {
                // yikes! I just rear ended a stranded train! Oh well...
                Object::kill(w, other)
            } else if w[this].m_isLeadCarraige {
                // yikes! I just coasted into some other carriage, and I am dead, too
                Object::kill(w, other);
                Object::kill(w, me)
            }
            return;
        }
        let d = data::<RailroadBehaviorModuleData>(w, this);
        let isKindOf = |w: &W, kinds: &[KindOfType]| kinds.iter().any(|kind| Object::isKindOf(w, other, *kind));
        if isKindOf(w, &[KindOfType::KINDOF_STRUCTURE]) {
            // we ignore buildings, except for hostile, nasty ones that can blow us up. If it is a civilian building like a tunnel or a train station, let it be, but if it is a faction building, kill it!
            use KindOfType as K;
            // A known fault, repaired: a supply center, an internet center and some others are none of these.
            if isKindOf(w, &[K::KINDOF_FS_POWER, K::KINDOF_FS_FACTORY, K::KINDOF_FS_BASE_DEFENSE, K::KINDOF_FS_TECHNOLOGY, K::KINDOF_REBUILD_HOLE])
                || w.isOptimized() && Object::isFactionStructure(w, other)
            {
                playImpactSound(w, d, other);
                return Object::kill(w, other);
            }
            if w[other].m_behaviors.iter().any(|module| module.class() == classes::DEMO_TRAP_UPDATE) {
                // it can only detonate on me if it is ready
                if !w[other].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
                    Object::kill(w, me)
                }
                playImpactSound(w, d, other);
                return Object::kill(w, other);
            }
        }
        let Some(theirPhys) = w[other].m_physics else { return };
        // maybe we don't want to trample this unit? They can grab on safely.
        let speed = w[this].m_pullInfo.speed;
        let (state, isSlow) = (w[this].m_conductorState, speed < d.m_runningGarrisonSpeedMax);
        if state == Conductor::WAIT_AT_STATION && isSlow && w[other].m_ai.is_some_and(|ai| getEnterTarget(w, ai) == Some(me)) {
            return;
        }
        // I dont mash my own sweet passengers
        if w[other].m_containedBy == Some(me) {
            return;
        }
        let victimIsInfantry = isKindOf(w, &[KindOfType::KINDOF_INFANTRY]);
        let (myDir, myLoc, mut theirLoc) = (w[me].getUnitDirectionVector2D(), *w[me].getPosition(), *w[other].getPosition());

        // if we made it this far, it is something we dont want to share space with
        let mut dlt = theirLoc - myLoc;
        // Alert all the players of recent disaster
        let who = w.getID(me);
        show(&mut w.be(me), Audience::Thing, Seen::Once { name: d.m_whistleSound.clone(), who });
        let dist = WWMath::Sqrtf(dlt.x * dlt.x + dlt.y * dlt.y + dlt.z * dlt.z);
        let (usRadius, themRadius) = (w[me].m_geometryInfo.m_majorRadius, w[other].m_geometryInfo.m_majorRadius);
        let mut overlap = usRadius + themRadius - dist + 1.0; // the plus 1 makes them go just outside of me.
        dlt.normalize();
        if !victimIsInfantry || RTS::GENERALS() {
            if !victimIsInfantry {
                overlap *= 1.0 - eachStep(w, 0.75)
            }
            theirLoc = Coord3D { x: theirLoc.x + dlt.x * overlap, y: theirLoc.y + dlt.y * overlap, z: theirLoc.z + dlt.z * overlap };
            setPosition(&mut w.be(other), &theirLoc)
        }
        let boarding = state == Conductor::WAIT_AT_STATION || state == Conductor::COAST && isSlow;
        if RTS::GENERALS() {
            AIUpdateInterface_aiIdle(w, other, CommandSourceType::CMD_FROM_AI); // this eliminates yadda by telling them to stop driving into me
            let isPassenger = w[me].m_contain.map_or(victimIsInfantry, |contain| ContainModuleInterface::isValidContainerFor(w, contain, other, false));
            if boarding && isPassenger {
                return; // let them out, and those trying to board pass through
            }
        } else if boarding || !w[this].m_isLocomotive {
            return; // let those trying to board pass through unhindered
        }

        // figure out the relative slope between them and me. theirLoc is where they are now, after the push above.
        let mut delta = theirLoc - myLoc;
        delta.normalize();
        let dot = delta.x * myDir.x + delta.y * myDir.y + delta.z * myDir.z;
        // we just run over debris, instead of shoving it around. Else, the faster I go, the harder I slam!
        let isDead = w[other].isEffectivelyDead();
        let most = perStep(w, if isDead { 0.3 } else { 1.4 });
        let slam = speed * 0.66;
        let slam = if most < slam { most } else { slam };
        delta = Coord3D { x: delta.x * slam, y: delta.y * slam, z: delta.z * slam };
        if !isDead {
            if speed >= d.m_killSpeedMin {
                // Absolute death to be hit by a train, no survival
                Object::kill(w, other);
                let turn = perStep(w, 0.03);
                let (pitch, roll) = (w.real(-turn, turn), w.real(-turn, turn));
                let physics = &mut w[theirPhys];
                (physics.m_pitchRate, physics.m_rollRate) = (pitch, roll);
                physics.setFlag(PhysicsBehavior_PhysicsFlagsType::HAS_PITCHROLLYAW, pitch != 0.0 || roll != 0.0 || physics.m_yawRate != 0.0)
            } else {
                let mut damageInfo = DamageInfo::default();
                damageInfo.in_.m_damageType = DamageType::DAMAGE_CRUSH;
                damageInfo.in_.m_deathType = DeathType::DEATH_CRUSHED;
                damageInfo.in_.m_sourceID = w.getID(me);
                damageInfo.in_.m_amount = speed * 10.0; // hurt!
                Object::attemptDamage(w, other, &mut damageInfo)
            }
        }
        // lift them off the ground
        let lifted = w.the::<TerrainLogic>().getGroundHeight(theirLoc.x, theirLoc.y) + 2.0;
        setPosition(&mut w.be(other), &Coord3D { z: if theirLoc.z > lifted { theirLoc.z } else { lifted }, ..theirLoc });
        // for some fake heft
        let least = perStep(w, 0.05);
        delta.z = w.real(least, speed / 10.0);
        delta = Coord3D { x: delta.x * dot, y: delta.y * dot, z: delta.z * dot };
        let (tooFast, isExact) = (perStep(w, 5.0), w.isExact());
        let physics = &mut w[theirPhys];
        // This is a special check so that it wont hurl infantry clear across the map!
        if !(victimIsInfantry && physics.getVelocityMagnitude() > tooFast) {
            physics.m_vel += delta;
            // A fault of the original, kept by its rules: the question above has made him remember how fast he was, and the push does not change that. Whoever dies of it is slowed down from there.
            if !isExact {
                physics.m_velMag = INVALID_VEL_MAG
            }
        }
        for flag in [
            PhysicsBehavior_PhysicsFlagsType::ALLOW_TO_FALL,
            PhysicsBehavior_PhysicsFlagsType::ALLOW_BOUNCE,
            PhysicsBehavior_PhysicsFlagsType::APPLY_FRICTION2D_WHEN_AIRBORNE,
        ] {
            physics.setFlag(flag, true)
        }
        // crossProduct(myDir, up)
        delta.normalize();
        let deviationCOG = myDir.y * delta.x + -myDir.x * delta.y + 0.0 * delta.z;
        if dot > 0.0 {
            physics.m_yawRate = deviationCOG * -0.06 * speed;
            let turns = physics.m_yawRate != 0.0 || physics.m_pitchRate != 0.0 || physics.m_rollRate != 0.0;
            physics.setFlag(PhysicsBehavior_PhysicsFlagsType::HAS_PITCHROLLYAW, turns)
        }
    }
}
/// AIUpdateInterface::getEnterTarget: where he wants in
fn getEnterTarget(w: &W, ai: Idx<AIUpdateInterface>) -> Option<Obj> {
    let states = [AIStateType::AI_ENTER, AIStateType::AI_GUARD_TUNNEL_NETWORK, AIStateType::AI_GET_REPAIRED];
    if states.iter().any(|state| w[ai].isInState(*state)) { AIStateMachine::getGoalObject(w, ai) } else { None }
}
/// What a building sounds like that it goes over. Whoever has physics has a sound of his own for it, which in the original is silence.
fn playImpactSound(w: &mut Now, d: &RailroadBehaviorModuleData, victim: Obj) {
    if w[victim].m_physics.is_none() {
        let pos = *w[victim].getPosition();
        soundAt(w, &d.m_bigMetalImpactDefaultSound, &pos)
    }
}
