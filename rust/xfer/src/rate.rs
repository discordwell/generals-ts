//! A running game goes on with another number of steps a second: 30 in place of 60 when the machine of somebody in a room is too slow for 60, and 60 again when it can. Everything in it lasts as long as before and is as fast: what the
//! rules say is read anew for the other number (crate `ini`, rate.rs), and what the game has counted so far is turned over here. All machines do it in the same step, so they stay the same to the bit.
//!
//! **Whoever gives a class a new field that counts steps, or that is so much in a step, writes it into this table.** `judge/rates.ts` names the fields that look like one and stand in no list, and `line late` those that it finds
//! in a battle whose frames begin with a high number.

/// What a number of the state is
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Unit {
    /// No time is in it.
    Nothing,
    /// A step of the game: when something was, or when it will be. 0 stands for none.
    At,
    /// So many steps are left. None ends before its time.
    Left,
    /// So many steps have passed.
    Gone,
    /// Way, angle or health for each step
    Speed,
    /// For each step, and step
    Acceleration,
    /// What is lost of a speed in each step
    Friction,
}

/// From so many steps a second to so many
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Retime {
    from: u32,
    to: u32,
    /// The frame that comes next, in the steps that there were
    now: u32,
    /// For a test
    later: u32,
}
/// What stands for "for ever", "at once" and "as fast as it can" is no number: as in the crate `ini`.
const ENDLESS: u32 = 0x3fff_ffff;
const AT_ONCE: f32 = 99999.0;

impl Retime {
    pub fn new(from: u32, to: u32, now: u32) -> Retime {
        Retime { from, to, now, later: 0 }
    }
    /// For a test: nothing is another, but all frames have a number so much higher.
    pub fn later(by: u32, now: u32) -> Retime {
        Retime { from: 1, to: 1, now, later: by }
    }
    /// What has been stays before the next frame, and what is to come does not.
    fn step(self, unit: Unit, steps: u32) -> u32 {
        if steps >= ENDLESS {
            return steps;
        }
        if self.later > 0 {
            return if unit == Unit::At && steps > 0 { steps + self.later } else { steps };
        }
        let isPast = unit == Unit::Gone || unit == Unit::At && steps < self.now;
        let steps = steps as u64 * self.to as u64;
        (if isPast { steps / self.from as u64 } else { steps.div_ceil(self.from as u64) }) as u32
    }
    /// The same for what is counted outside of a field
    pub fn at(self, frame: u32) -> u32 {
        self.step(Unit::At, frame)
    }
    pub fn number(self, unit: Unit, steps: u32) -> u32 {
        if matches!(unit, Unit::At | Unit::Left | Unit::Gone) { self.step(unit, steps) } else { steps }
    }
    pub fn real(self, unit: Unit, it: f32) -> f32 {
        if it == -1.0 || it >= AT_ONCE {
            return it;
        }
        // 2 or a half, so no bit is lost.
        let times = self.from as f32 / self.to as f32;
        match unit {
            Unit::Speed => it * times,
            Unit::Acceleration => it * times * times,
            Unit::Friction if it < 1.0 && times == 0.5 => 1.0 - (1.0 - it).sqrt(),
            Unit::Friction if it < 1.0 && times == 2.0 => 1.0 - (1.0 - it) * (1.0 - it),
            _ => it,
        }
    }
}

/// By class, and in each the fields with a word between them
type Table = &'static [(&'static str, &'static str)];
const AT: Table = &[
    ("AIAttackApproachTargetState", "m_approachTimestamp"),
    ("AIAttackMoveToState", "m_frameToSleepUntil"),
    ("AIAttackState", "m_beganIn"),
    ("AIDockState", "m_enterFrame m_nextDockActionFrame"),
    ("AIGuardMachine", "m_nextEnemyScanTime m_nextReturnScanTime"),
    ("AIInternalMoveToState", "m_pathTimestamp m_blockedRepathTimestamp"),
    ("AIPlayer", "m_frameLastBuildingBuilt m_supplySourceAttackCheckFrame"),
    ("AISkirmishPlayer", "m_frameToCheckEnemy"),
    ("AIStates", "m_temporaryStateFramEnd m_nextEnemyScanTime"),
    ("AIUpdateInterface", "m_nextEnemyScanTime m_pathTimestamp m_ignoreCollisionsUntil m_queueForPathFrame m_nextMoodCheckTime m_glidedIn"),
    ("AcademyStats", "m_lastUnitBuiltFrame m_oldestPowerOutFrame m_lastIncomeFrame"),
    ("ActiveBody", "m_nextDamageFXTime m_lastDamageTimestamp m_lastHealingTimestamp"),
    ("AnimationSteeringUpdate", "m_nextTransitionFrame"),
    ("Army", "m_foughtLast m_stoodSince"),
    ("Brutal", "m_lastScouted m_lastAttack"),
    ("AutoDepositUpdate", "m_depositOnFrame"),
    ("AutoHealBehavior", "m_soonestHealFrame"),
    ("BattleBusSlowDeathBehavior", "m_groundCheckFrame m_penaltyDeathFrame"),
    ("BattlePlanUpdate", "m_nextReadyFrame"),
    ("BoneFXUpdate", "m_nextFXFrame m_nextOCLFrame m_nextParticleSystemFrame"),
    ("BridgeBehavior", "m_deathFrame"),
    ("BuildListInfo", "m_objectTimestamp"),
    ("Captor", "m_until"),
    ("CountermeasuresBehavior", "m_reactionFrame m_nextVolleyFrame m_reloadFrame"),
    ("DeletionUpdate", "m_dieFrame"),
    ("DeliverPayloadStateMachine", "m_reEntryFrame"),
    ("DeployStyleAIUpdate", "m_frameToWaitForDeploy"),
    ("DozerPrimaryIdleState", "m_idleTooLongTimestamp"),
    ("DozerPrimaryStateMachine", "m_enterFrame"),
    ("DozerTaskInfo", "m_taskOrderFrame"),
    ("DumbProjectileBehavior", "m_lifespanFrame"),
    ("DynamicShroudClearingRangeUpdate", "m_doneForeverFrame"),
    ("EMPUpdate", "m_dieFrame m_tintEnvPlayFrame"),
    ("Energy", "m_powerSabotagedTillFrame"),
    ("ExitConditions", "m_attackGiveUpFrame"),
    ("FireOCLAfterWeaponCooldownUpdate", "m_startFrame"),
    ("FireWeaponUpdate", "m_initialDelayFrame"),
    ("FirestormDynamicGeometryInfoUpdate", "m_lastDamageFrame"),
    ("FiringTracker", "m_frameToStartCooldown m_frameToForceReload m_frameToStopLoopingSound"),
    ("FlammableUpdate", "m_aflameEndFrame m_burnedEndFrame m_damageEndFrame m_lastFlameDamageDealt"),
    (
        "FlightDeckBehavior",
        "m_nextHealFrame m_nextCleanupFrame m_startedProductionFrame m_nextAllowedProductionFrame m_nextLaunchWaveFrame m_rampUpFrame m_catapultSystemFrame m_lowerRampFrame",
    ),
    ("GarrisonPointData", "placeFrame lastEffectFrame"),
    ("HeightDieUpdate", "m_earliestDeathFrame"),
    ("HelicopterSlowDeathBehavior", "m_lastSelfSpinUpdateFrame m_hitGroundFrame"),
    ("HordeUpdate", "m_lastHordeRefreshFrame"),
    ("Income", "m_lookedIn m_trainedIn"),
    ("InCrowd", "onWay nearestIn through past aimUntil askedIn"),
    ("JetAIUpdate", "m_attackLocoExpireFrame m_attackersMissExpireFrame m_returnToBaseFrame m_untargetableExpireFrame"),
    ("JetOrHeliReloadAmmoState", "m_reloadDoneFrame"),
    ("JetPauseBeforeTakeoffState", "m_when m_whenTransfer"),
    ("JetSlowDeathBehavior", "m_timerDeathFrame m_timerOnGroundFrame"),
    ("LaserRadiusUpdate", "m_widenStartFrame m_widenFinishFrame m_decayStartFrame m_decayFinishFrame"),
    ("LeafletDropBehavior", "m_startFrame"),
    ("LifetimeUpdate", "m_dieFrame"),
    ("Load", "began"),
    ("Locomotor", "m_donutTimer"),
    ("MinefieldBehavior", "m_nextDeathCheckFrame"),
    ("MinefieldBehavior_ImmuneInfo", "collideTime"),
    ("MissileAIUpdate", "m_stateTimestamp m_nextTargetTrackTime m_fuelExpirationDate m_framesTillDecoyed"),
    ("MissileLauncherBuildingUpdate", "m_timeoutFrame"),
    ("NeutronMissileSlowDeathBehavior", "m_activationFrame"),
    ("NeutronMissileUpdate", "m_stateTimestamp m_frameAtLaunch"),
    ("OCLUpdate", "m_nextCreationFrame m_timerStartedFrame"),
    ("Object", "m_disabledTillFrame m_smcUntil m_containedByFrame m_soleHealingBenefactorExpirationFrame m_safeOcclusionFrame"),
    ("ObjectDefectionHelper", "m_defectionDetectionStart m_defectionDetectionEnd"),
    ("ObjectMore", "m_enteredOrExitedFrame"),
    ("OpenContain", "m_lastUnloadSoundFrame m_lastLoadSoundFrame"),
    ("ParkingPlaceBehavior", "m_nextHealFrame"),
    ("ParkingPlaceBehavior_HealingInfo", "m_healStartFrame"),
    (
        "ParticleUplinkCannonUpdate",
        "m_nextScorchMarkFrame m_nextLaunchFXFrame m_nextDamagePulseFrame m_startAttackFrame m_startDecayFrame m_lastDrivingClickFrame m_2ndLastDrivingClickFrame",
    ),
    ("Path", "m_renewedIn"),
    ("PathfindZoneManager", "m_nextFrameToCalculateZones"),
    ("PhysicsBehavior", "m_motiveForceExpires"),
    ("Player", "m_attackedFrame"),
    ("PoisonedBehavior", "m_poisonDamageFrame m_poisonOverallStopFrame"),
    ("ProductionUpdate", "m_constructionCompleteFrame"),
    ("ProductionUpdate_DoorInfo", "m_doorOpenedFrame m_doorWaitOpenFrame m_doorClosedFrame"),
    ("PropagandaTowerBehavior", "m_lastScanFrame"),
    ("RadarUpdate", "m_extendDoneFrame"),
    ("RiderChangeContain", "m_frameExitNotBusy_RiderChangeContain m_scuttledOnFrame"),
    ("RopeInfo", "nextDropTime"),
    ("ScriptEngine", "m_frameToEvaluateAt m_custom m_frameObjectCountChanged m_testingSpeech m_testingAudio m_transportStatuses"),
    ("Sighting", "m_frame"),
    ("SlowDeathBehavior", "m_sinkFrame m_midpointFrame m_destructionFrame"),
    ("SpawnBehavior", "m_replacementTimes"),
    ("SpecialPowerModule", "m_availableOnFrame m_pausedOnFrame"),
    ("SpecialPowerReadyTimerType", "m_readyFrame"),
    ("SpectreGunshipUpdate", "m_orbitEscapeFrame"),
    ("Spot", "m_since"),
    ("SpyVisionUpdate", "m_deactivateFrame m_disabledUntilFrame"),
    ("StandInPlayer", "m_begins m_settles m_nextHelp m_nextStrike m_nextCount"),
    ("StateMachine", "m_sleepTill"),
    ("StatusDamageHelper", "m_frameToHeal"),
    ("StealthUpdate", "m_stealthAllowedFrame m_detectionExpiresFrame m_nextBlackMarketCheckFrame"),
    ("StickyBombUpdate", "m_dieFrame m_nextPingFrame"),
    ("StructureCollapseUpdate", "m_collapseFrame m_burstFrame"),
    ("StructureToppleUpdate", "m_toppleFrame m_nextBurstFrame"),
    ("SupplyWarehouseCripplingBehavior", "m_healingSupressedUntilFrame m_nextHealingFrame"),
    ("TeamInQueue", "m_frameStarted"),
    ("TeamPrototype", "m_frameToEvaluateAt"),
    ("TempWeaponBonusHelper", "m_frameToRemove"),
    ("TransportContain", "m_frameExitNotBusy"),
    ("Troop", "m_since"),
    ("TunnelTracker", "m_nemesisTimestamp"),
    ("TurretAI", "m_enableSweepUntil m_continuousFireExpirationFrame m_sleepUntil m_aimsSince m_nextIdleScan m_timestamp"),
    ("Vain", "m_until"),
    ("Visited", "m_until"),
    ("War", "m_gathersSince m_hadSince m_struckFrame"),
    ("WaveGuideUpdate", "m_activeFrame m_splashSoundFrame"),
    ("Weapon", "m_whenWeCanFireAgain m_whenPreAttackFinished m_whenLastReloadStarted m_lastFireFrame m_suspendFXFrame"),
    ("WeaponDelayedDamageInfo", "m_delayDamageFrame"),
];
const LEFT: Table = &[
    ("AIFollowWaypointPathState", "m_framesSleeping"),
    ("AIIdleState", "m_initialSleepOffset"),
    ("AIPlayer", "m_teamTimer m_structureTimer m_buildDelay m_teamDelay m_bridgeTimer"),
    ("AIStates", "m_framesRemaining m_checkAirfield"),
    ("AIWanderTimes", "m_waitFrames m_timer"),
    ("AssaultTransportAIUpdate", "m_framesRemaining"),
    ("AutoFindHealingUpdate", "m_nextScanFrames"),
    ("CheckpointUpdate", "m_enemyScanDelay"),
    ("CleanupHazardUpdate", "m_nextScanFrames m_nextShotAvailableInFrames"),
    ("DeliverPayloadData", "m_dropDelay"),
    ("DeliverPayloadStateMachine", "m_dropDelayLeft"),
    ("DemoTrapUpdate", "m_nextScanFrames"),
    ("DumbProjectileBehavior", "m_flightPathSegments"),
    ("DynamicGeometryInfoUpdate", "m_startingDelayCountdown"),
    (
        "DynamicShroudClearingRangeUpdate",
        "m_stateCountDown m_totalFrames m_growStartDeadline m_sustainDeadline m_shrinkStartDeadline m_changeIntervalCountdown",
    ),
    ("EMPUpdate", "m_tintEnvFadeFrames"),
    ("EnemyNearUpdate", "m_enemyScanDelay"),
    ("HelicopterSlowDeathBehavior", "m_bladeFlyOffFrame"),
    ("JetOrHeliReloadAmmoState", "m_reloadTime"),
    ("MinefieldBehavior", "m_scootFramesLeft"),
    ("MobMemberSlavedUpdate", "m_framesToWait"),
    ("OpenContain", "m_doorCloseCountdown"),
    ("PointDefenseLaserUpdate", "m_nextScanFrames m_nextShotAvailableInFrames"),
    ("ProneUpdate", "m_proneFrames"),
    ("QueueProductionExitUpdate", "m_currentDelay"),
    ("RadiusDecalTemplate", "m_opacityThrobTime"),
    ("RailroadBehavior", "m_waitAtStationTimer"),
    ("RebuildHoleBehavior", "m_workerWaitCounter"),
    ("SlavedUpdate", "m_framesToWait"),
    ("SpawnBehavior", "m_framesToWait"),
    ("SpecialAbilityUpdate", "m_prepFrames m_animFrames"),
    ("StealthUpdate", "m_disguiseTransitionFrames m_framesGranted"),
    ("SubdualDamageHelper", "m_healingStepCountdown"),
    ("ToppleUpdate", "m_numAngleDeltaX"),
];
const GONE: Table = &[
    ("AIUpdateInterface", "m_blockedFrames m_wedgedFrames"),
    ("AcademyStats", "m_idleBuildingUnitsMaxFrames m_powerOutMaxFrames m_maxFramesBetweenIncome"),
    ("DynamicGeometryInfoUpdate", "m_timeActive"),
    ("ParticleUplinkCannonUpdate", "m_frames"),
    ("ProductionEntry", "m_framesUnderConstruction"),
    ("RailroadBehavior", "m_wantsToBeLeadCarraige"),
    ("SpectreGunshipUpdate", "m_okToFireHowitzerCounter"),
    ("TensileFormationUpdate", "m_life"),
];
const SPEED: Table = &[
    ("AIRappelState", "m_rappelRate"),
    ("AIUpdateInterface", "m_desiredSpeed m_curMaxBlockedSpeed m_bumpSpeedLimit"),
    ("DeliverPayloadData", "m_exitPitchRate"),
    ("DumbProjectileBehavior", "m_flightPathSpeed"),
    ("DynamicWaterEntry", "changePerFrame"),
    ("HelicopterSlowDeathBehavior", "m_selfSpin m_forwardSpeed"),
    ("JetSlowDeathBehavior", "m_rollRate"),
    ("JetTakeoffOrLandingState", "m_maxSpeed"),
    ("Locomotor", "m_maxSpeed m_maxTurnRate"),
    ("MinefieldBehavior", "m_scootVel"),
    ("NeutronMissileUpdate", "m_vel"),
    ("ParachuteContain", "m_pitchRate m_rollRate"),
    ("PhysicsBehavior", "m_yawRate m_rollRate m_pitchRate m_vel m_velMag"),
    ("RailedTransportDockUpdate", "m_pullInsideDistancePerFrame m_pushOutsideDistancePerFrame"),
    ("RailroadBehavior_PullInfo", "speed"),
    ("RepairDockUpdate", "m_healthToAddPerFrame"),
    ("RopeInfo", "ropeSpeed"),
    ("StructureCollapseUpdate", "m_collapseVelocity"),
    ("StructureToppleUpdate", "m_toppleVelocity"),
    ("TensileFormationUpdate", "m_inertia"),
    ("ToppleUpdate", "m_angularVelocity m_angleDeltaX"),
];
const ACCELERATION: Table = &[
    ("JetTakeoffOrLandingState", "m_maxLift"),
    ("Locomotor", "m_maxLift m_maxAccel m_maxBraking"),
    ("MinefieldBehavior", "m_scootAccel"),
    ("MissileAIUpdate", "m_maxAccel"),
    ("NeutronMissileUpdate", "m_accel"),
    ("PhysicsBehavior", "m_accel m_prevAccel"),
    ("ToppleUpdate", "m_angularAcceleration"),
];
const FRICTION: Table = &[("PhysicsBehavior", "m_extraFriction")];

/// Is it this word?
const fn isSame(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut i = 0;
    while i < a.len() {
        if a[i] != b[i] {
            return false;
        }
        i += 1
    }
    true
}
const fn hasWord(mut words: &[u8], word: &[u8]) -> bool {
    loop {
        let mut end = 0;
        while end < words.len() && words[end] != b' ' {
            end += 1
        }
        let (first, rest) = words.split_at(end);
        if isSame(first, word) {
            return true;
        }
        let Some((_, rest)) = rest.split_first() else { return false };
        words = rest
    }
}
const fn has(table: Table, class: &str, field: &str) -> bool {
    let mut i = 0;
    while i < table.len() {
        if isSame(table[i].0.as_bytes(), class.as_bytes()) {
            return hasWord(table[i].1.as_bytes(), field.as_bytes());
        }
        i += 1
    }
    false
}
/// What `fields!` asks of each field, when it is compiled.
pub const fn unitOf(class: &str, field: &str) -> Unit {
    if has(AT, class, field) {
        Unit::At
    } else if has(LEFT, class, field) {
        Unit::Left
    } else if has(GONE, class, field) {
        Unit::Gone
    } else if has(SPEED, class, field) {
        Unit::Speed
    } else if has(ACCELERATION, class, field) {
        Unit::Acceleration
    } else if has(FRICTION, class, field) {
        Unit::Friction
    } else {
        Unit::Nothing
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_has_been_stays_before_what_is_to_come() {
        let slower = Retime::new(60, 30, 600);
        assert_eq!([0, 1, 598, 599, 600, 601, 602].map(|it| slower.at(it)), [0, 0, 299, 299, 300, 301, 301]);
        assert_eq!([0, 1, 2, 3].map(|it| slower.number(Unit::Left, it)), [0, 1, 1, 2]);
        assert_eq!([0, 1, 2, 3].map(|it| slower.number(Unit::Gone, it)), [0, 0, 1, 1]);
        assert_eq!([ENDLESS, u32::MAX].map(|it| slower.at(it)), [ENDLESS, u32::MAX]);
        let quicker = Retime::new(30, 60, 300);
        assert_eq!([0, 299, 300, 301].map(|it| quicker.at(it)), [0, 598, 600, 602]);
    }
    #[test]
    fn a_second_later_a_speed_has_brought_as_much() {
        let (slower, quicker) = (Retime::new(60, 30, 0), Retime::new(30, 60, 0));
        for it in [0.1f32, -3.7, 12345.678] {
            for unit in [Unit::Speed, Unit::Acceleration] {
                assert_eq!(quicker.real(unit, slower.real(unit, it)), it)
            }
        }
        assert_eq!(slower.real(Unit::Speed, 1.5), 3.0);
        assert_eq!(slower.real(Unit::Acceleration, 1.5), 6.0);
        assert_eq!((slower.real(Unit::Speed, 999999.0), slower.real(Unit::Nothing, 1.5)), (999999.0, 1.5));
        // Two steps leave as much as one.
        let half = quicker.real(Unit::Friction, 0.3);
        assert!(((1.0 - half) * (1.0 - half) - 0.7).abs() < 1e-6);
    }
    #[test]
    fn whatever_holds_numbers_hands_it_on() {
        use crate::State;
        use std::collections::{BTreeMap, VecDeque};
        let to = Retime::new(60, 30, 100);
        fn turned<T: State>(mut it: T, to: Retime) -> Vec<u8> {
            it.retime(Unit::At, to);
            let mut bytes = Vec::new();
            it.put(&mut bytes);
            bytes
        }
        fn bytes<T: State>(it: T) -> Vec<u8> {
            let mut bytes = Vec::new();
            it.put(&mut bytes);
            bytes
        }
        assert_eq!(turned([40u32, 200], to), bytes([20u32, 100]));
        assert_eq!(turned(vec![vec![(7u32, 40u32)], vec![(9, 200)]], to), bytes(vec![vec![(7u32, 20u32)], vec![(9, 100)]]));
        assert_eq!(turned(VecDeque::from([40u32]), to), bytes(VecDeque::from([20u32])));
        assert_eq!(turned(BTreeMap::from([(40u32, 40u32)]), to), bytes(BTreeMap::from([(40u32, 20u32)])));
        assert_eq!(turned((Some(Box::new(40u32)), Some(Box::new(40i32))), to), bytes((Some(Box::new(40u32)), Some(Box::new(20i32)))));
    }
    #[test]
    fn a_field_is_found_by_its_class() {
        assert_eq!(unitOf("Weapon", "m_whenWeCanFireAgain"), Unit::At);
        assert_eq!(unitOf("Weapon", "m_suspendFXFrame"), Unit::At);
        assert_eq!(unitOf("Weapon", "m_when"), Unit::Nothing);
        assert_eq!(unitOf("PhysicsBehavior", "m_vel"), Unit::Speed);
        assert_eq!(unitOf("AIStates", "m_framesRemaining"), Unit::Left);
    }
}
