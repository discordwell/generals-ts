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

//! Translated to Rust and changed: of AIUpdate.cpp and AI.cpp whom a unit takes by itself: how far it looks in its mood, how often, and which of all that it sees.

use crate::*;
use enums::*;
use math::basetype::{REAL_TO_INT, RTS};
use members::members;
use object::*;
use weapons::{ObjectWeapons, WeaponMembers, isPossible};

fn mask(it: impl Into<i32>) -> u32 {
    it.into() as u32
}

#[members(Mood)]
impl AIUpdateInterface {
    /// Whose it is, how it feels and what moves it: MoodMatrixParameters
    pub fn getMoodMatrixValue(w: &W, this: Idx<AIUpdateInterface>) -> u32 {
        use MoodMatrixParameters as M;
        let Some(owner) = w.owner::<_, Object>(this) else { return 0 };
        let Some(player) = Object::getControllingPlayer(w, owner) else { return 0 };
        // Human units don't have a mood.
        let mood = if w[player].m_playerType == PlayerType::PLAYER_HUMAN {
            M::MM_Controller_Player.0
        } else {
            M::MM_Controller_AI.0
                | match w[this].m_attitude {
                    AttitudeType::AI_SLEEP => M::MM_Mood_Sleep.0,
                    AttitudeType::AI_PASSIVE => M::MM_Mood_Passive.0,
                    AttitudeType::AI_ALERT => M::MM_Mood_Alert.0,
                    AttitudeType::AI_AGGRESSIVE => M::MM_Mood_Aggressive.0,
                    _ => M::MM_Mood_Normal.0,
                }
        };
        // What moves it stands in the original's number too, and nobody asks for that.
        mask(mood)
    }
    /// MoodActionAdjustment: what comes of an action in this mood
    pub fn getMoodMatrixActionAdjustment(w: &W, this: Idx<AIUpdateInterface>, action: MoodMatrixAction) -> u32 {
        use MoodActionAdjustment as A;
        use MoodMatrixParameters as M;
        // Angry Mob Members (but not Nexi) are never subject to moods. In particular, they must never convert a move into an attack move, since MobMemberSlavedUpdate expects a moveto to remain a moveto. (srj)
        let isOfMob = w
            .owner::<_, Object>(this)
            .is_some_and(|me| Object::isKindOf(w, me, KindOfType::KINDOF_INFANTRY) && Object::isKindOf(w, me, KindOfType::KINDOF_IGNORED_IN_GUI));
        let mood = Self::getMoodMatrixValue(w, this);
        // Player-controlled units can always do actions (from a mood perspective, at any rate)
        if isOfMob || mood & mask(M::MM_Controller_Player) != 0 {
            return mask(A::MAA_Action_Ok);
        }
        let mood = M((mood & mask(M::MM_Mood_Bitmask)) as i32);
        let adjust = match (action, mood) {
            (MoodMatrixAction::MM_Action_Idle, M::MM_Mood_Sleep) => A::MAA_Action_Ok.0 | A::MAA_Affect_Range_IgnoreAll.0,
            (_, M::MM_Mood_Sleep) => A::MAA_Action_To_Idle.0 | A::MAA_Affect_Range_IgnoreAll.0,
            (MoodMatrixAction::MM_Action_Attack, _) => A::MAA_Action_Ok.0,
            (_, M::MM_Mood_Passive) => A::MAA_Action_Ok.0 | A::MAA_Affect_Range_WaitForAttack.0,
            (MoodMatrixAction::MM_Action_Move, M::MM_Mood_Alert) => A::MAA_Action_To_AttackMove.0 | A::MAA_Affect_Range_Alert.0,
            (MoodMatrixAction::MM_Action_Move, M::MM_Mood_Aggressive) => A::MAA_Action_To_AttackMove.0 | A::MAA_Affect_Range_Aggressive.0,
            (_, M::MM_Mood_Alert) => A::MAA_Action_Ok.0 | A::MAA_Affect_Range_Alert.0,
            (_, M::MM_Mood_Aggressive) => A::MAA_Action_Ok.0 | A::MAA_Affect_Range_Aggressive.0,
            _ => A::MAA_Action_Ok.0,
        };
        mask(adjust)
    }
    pub fn isActionOk(w: &W, this: Idx<AIUpdateInterface>, action: MoodMatrixAction) -> bool {
        Self::getMoodMatrixActionAdjustment(w, this, action) & mask(MoodActionAdjustment::MAA_Action_Ok) != 0
    }

    /// AI::getAdjustedVisionRangeForObject. Note: Does not work for things that do not have AI.
    pub fn getAdjustedVisionRange(w: &W, this: Idx<AIUpdateInterface>, factorsToConsider: i32) -> Real {
        let Some(object) = w.owner::<_, Object>(this) else { return 0.0 };
        let (mut originalRange, aiData) = (w[object].m_visionRange, &rules(w).TheAIData);
        let mood = Self::getMoodMatrixValue(w, this);
        let isHuman = mood & mask(MoodMatrixParameters::MM_Controller_Player) != 0;
        if factorsToConsider & AI_VISIONFACTOR_OWNERTYPE != 0 {
            let isInner = factorsToConsider & AI_VISIONFACTOR_GUARDINNER != 0;
            originalRange *= match (isHuman, isInner) {
                (true, true) => aiData.m_guardInnerModifierHuman,
                (true, false) => aiData.m_guardOuterModifierHuman,
                (false, true) => aiData.m_guardInnerModifierAI,
                (false, false) => aiData.m_guardOuterModifierAI,
            }
        }
        if w[object].m_containedBy.is_some() {
            return Object::getLargestWeaponRange(w, object);
        }
        if factorsToConsider & AI_VISIONFACTOR_MOOD != 0 && !isHuman {
            match MoodMatrixParameters((mood & mask(MoodMatrixParameters::MM_Mood_Bitmask)) as i32) {
                MoodMatrixParameters::MM_Mood_Sleep => return 0.0,
                MoodMatrixParameters::MM_Mood_Alert => originalRange *= aiData.m_alertRangeModifier,
                MoodMatrixParameters::MM_Mood_Aggressive => originalRange *= aiData.m_aggressiveRangeModifier,
                _ => {}
            }
        }
        originalRange
    }

    /// Whom it would attack by itself now. `calledByAI`: only every so often, so that not all look in each frame.
    pub fn getNextMoodTarget(w: &mut W, this: Ai, calledByAI: bool, calledDuringIdle: bool) -> Option<Obj> {
        let (me, now) = (w.me().idx(), w.getFrame());
        // if we're dead, we can't attack. we are doing a special ability.  Shouldn't auto-acquire a target at this time.  jba.
        if w[me].isEffectivelyDead() || w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_USING_ABILITY) {
            return None;
        }
        let d = data::<AIUpdateModuleData>(w, this.idx());
        let takes = |state: AutoAcquireStates| d.m_autoAcquireEnemiesWhenIdle & mask(state) != 0;
        if calledDuringIdle && !takes(AutoAcquireStates::AAS_Idle) {
            return None;
        }
        // srj sez: this should ignore calledDuringIdle, despite what the name of the bit implies.
        if takes(AutoAcquireStates::AAS_Idle_Not_While_Attacking) && Self::isAttacking(w, this) {
            return None;
        }
        // Check if unit is stealthed... is so we won't acquire targets unless he has AutoAcquireWhenIdle = Yes Stealthed. Being in a firing container is an exception to this veto.
        let container = w[me].m_containedBy;
        if calledDuringIdle
            && w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED)
            && !takes(AutoAcquireStates::AAS_Idle_Stealthed)
            && !StealthUpdate_isGrantedBySpecialPower(w, me)
        {
            let mayFire = |contain: Idx<OpenContain>| ContainModuleInterface::isPassengerAllowedToFire(w, contain, None);
            if !container.and_then(|it| w[it].m_contain).is_some_and(mayFire) {
                return None;
            }
        }

        if calledByAI {
            // Check if team auto targets same victim.
            if let Some(team) = w[me].m_team
                && Team::getTemplateInfo(w, team).m_attackCommonTarget
                && let Some(teamVictim) = crate::aihunt::teamTarget(w, team)
            {
                // Make sure we can attack the team victim.  Mixed teams can acquire aircraft, and units like toxin tractors shouldn't acquire aircraft.
                let result =
                    Object::getAbleToAttackSpecificObject(w, me, AbleToAttackType::ATTACK_NEW_TARGET, Some(teamVictim), CommandSourceType::CMD_FROM_AI);
                if (RTS::GENERALS() || isPossible(result)) && w[this].m_attitude >= AttitudeType::AI_NORMAL {
                    return Some(teamVictim);
                }
            }
            // make sure it's time to check again.
            if now < w[this].m_nextMoodCheckTime {
                return None;
            }
            // In macro mode nobody looks more often than once a second.
            let checkRate = if w.isMacro() && d.m_moodAttackCheckRate < w.steps() { w.steps() } else { d.m_moodAttackCheckRate } as i32;
            let mut next = now.wrapping_add(checkRate as u32);
            if w[this].m_randomlyOffsetMoodCheck {
                let halfRate = checkRate >> 1;
                next = next.wrapping_add(w.int(-halfRate, halfRate) as u32);
                w[this].m_randomlyOffsetMoodCheck = false
            }
            w[this].m_nextMoodCheckTime = next
        }

        // Use Guard Outer, which typically corresponds to the total range
        let mut rangeToFindWithin = Self::getAdjustedVisionRange(w, this.idx(), AI_VISIONFACTOR_OWNERTYPE | AI_VISIONFACTOR_MOOD);
        if rangeToFindWithin <= 0.0 {
            return None;
        }
        // If we are contained by an object, add it's bounding radius so that large buildings can auto acquire everything in outer ranges.
        if let Some(container) = container {
            rangeToFindWithin += w[container].m_geometryInfo.getBoundingCircleRadius()
        }
        let mood = Self::getMoodMatrixValue(w, this.idx());
        let isHuman = mood & mask(MoodMatrixParameters::MM_Controller_Player) != 0;
        if !isHuman && mood & mask(MoodMatrixParameters::MM_Mood_Passive) != 0 {
            let last = w[Object::getActiveBody(w, me)?].m_lastDamageInfo.in_;
            // Do not allow units that healed me to get acquired! They are our friends!!!
            if RTS::GENERALS() || last.m_damageType != DamageType::DAMAGE_HEALING {
                return w.findObjectByID(last.m_sourceID);
            }
        }
        let aiData = &rules(w).TheAIData;
        let mut flags = AI_CAN_ATTACK;
        if aiData.m_attackUsesLineOfSight && Object::isKindOf(w, me, KindOfType::KINDOF_ATTACK_NEEDS_LINE_OF_SIGHT) {
            flags |= AI_CAN_SEE
        }
        if aiData.m_attackIgnoreInsignificantBuildings {
            flags |= AI_IGNORE_INSIGNIFICANT_BUILDINGS
        }
        if takes(AutoAcquireStates::AAS_Idle_Attack_Buildings) {
            flags |= AI_ATTACK_BUILDINGS
        }
        // if we're called by AI, and are human controlled, then our AI will not allow us to pursue the target. therefore, we should ensure that we only look for targets that are already within attack range (as opposed to vision range).
        // Instead of shroud affecting the ability to attack, it affects the ability to target.
        if calledByAI && isHuman {
            flags |= AI_WITHIN_ATTACK_RANGE | AI_UNFOGGED
        }
        findClosestEnemy(w, me, rangeToFindWithin, flags, w[this].m_attackInfo, |_| true)
    }
    pub fn isAttacking(w: &W, this: Ai) -> bool {
        if RTS::GENERALS() {
            // Only the attack itself says so there, and not who has one inside.
            use AIStateType as S;
            let attacks = [S::AI_ATTACK_OBJECT, S::AI_FORCE_ATTACK_OBJECT, S::AI_ATTACK_POSITION, S::AI_ATTACK_AND_FOLLOW_OBJECT];
            return w[this].getCurrentStateID() == object::INVALID_STATE_ID || attacks.into_iter().any(|state| w[this].isInState(state));
        }
        // AIStateMachine::isInAttackState: the attack itself, or a state with one inside
        !w[this].hidesItsAttack() && w[this].m_attackState.is_some_and(|attack| w[w.mine(attack)].m_isActive)
    }
    /// getCurrentVictim and getCurrentVictimPos: whom, or what place, an attack is at
    pub fn getCurrentTarget(w: &W, this: Ai) -> Option<Target> {
        let (ai, me) = (&w[this], w.me());
        let isAtPlace = ai.m_currentVictimID == ObjectID::INVALID_ID && w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING);
        let victim = w.findObjectByID(ai.m_currentVictimID).map(Target::Object);
        victim.or_else(|| isAtPlace.then_some(Target::Pos(ai.m_stateMachine.m_goalPosition)))
    }
}

/// PartitionFilterRejectBuildings: never target buildings (unless they can attack).
pub(crate) fn isRejectedBuilding(w: &W, me: Obj, it: Obj) -> bool {
    if !Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) {
        return false;
    }
    let Some(myPlayer) = Object::getPlayerIndex(w, me) else { return true };
    // Get the controlling team of other.
    let contain = w[it].m_contain;
    let apparent = contain.and_then(|contain| ContainModuleInterface::getApparentControllingPlayer(w, contain, myPlayer)).or(Object::getPlayerIndex(w, it));
    let list = w.the::<PlayerList>();
    if !apparent.is_some_and(|player| list.getRelationship(myPlayer, player) == Relationship::ENEMIES) {
        return true;
    }
    // if I am a computer-controlled opponent, auto-aquire enemy buildings (if we can see them!) Don't reject base defenses, and garrisoned buildings that can attack
    let isComputer = w[list.getNthPlayer(myPlayer)].m_playerType == PlayerType::PLAYER_COMPUTER;
    !isComputer && !Object::isKindOf(w, it, KindOfType::KINDOF_FS_BASE_DEFENSE) && !(contain.is_some() && Object::isAbleToAttack(w, it))
}

/// AI::findClosestEnemy: the closest enemy, according to the qualifiers.
pub fn findClosestEnemy(w: &W, me: Obj, range: Real, qualifiers: i32, info: AttackPriorityInfoRef, optional: impl Fn(Obj) -> bool) -> Option<Obj> {
    // PartitionFilterPossibleToAttack would filter out everything anyway, so just punt here.
    let wants = |what: i32| qualifiers & what != 0;
    if wants(AI_CAN_ATTACK) && !Object::isAbleToAttack(w, me) {
        return None;
    }
    let myPlayer = Object::getPlayerIndex(w, me)?;
    // The filters are called in order, and once one rejects an object, the remaining ones are not called.
    let allow = |it: Obj| {
        let him = &w[it];
        // only consider live, on-map enemies.
        if him.isEffectivelyDead()
            || (him.m_privateStatus ^ w[me].m_privateStatus) & OFF_MAP != 0
            || Object::getRelationship(w, me, it) != Relationship::ENEMIES
        {
            return false;
        }
        if !wants(AI_ATTACK_BUILDINGS) && isRejectedBuilding(w, me, it) {
            return false;
        }
        // PartitionFilterWithinAttackRange: ignore empty slots.
        if wants(AI_WITHIN_ATTACK_RANGE) && !w[me].m_weaponSet.m_weapons.iter().flatten().any(|weapon| Weapon::isWithinAttackRange(w, *weapon, me, it)) {
            return false;
        }
        // (optional) only stuff we can see.
        if wants(AI_CAN_SEE) && (!isClearLineOfSightTerrain(w, me, it) || Pathfinder_isViewBlockedByObstacle(w, me, it)) {
            return false;
        }
        // (optional) only stuff we can attack
        if wants(AI_CAN_ATTACK)
            && !isPossible(Object::getAbleToAttackSpecificObject(w, me, AbleToAttackType::ATTACK_NEW_TARGET, Some(it), CommandSourceType::CMD_FROM_AI))
        {
            return false;
        }
        // (optional) only stuff clear of fog
        if wants(AI_UNFOGGED) && Object_getShroudedStatus(w, it, myPlayer) != ObjectShroudStatus::OBJECTSHROUD_CLEAR {
            return false;
        }
        // (optional) only stuff that is significant
        if wants(AI_IGNORE_INSIGNIFICANT_BUILDINGS)
            && Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE)
            && !Object::isFactionStructure(w, it)
            && him
                .m_contain
                .is_some_and(|contain| !ContainModuleInterface::isGarrisonable(w, contain) || ContainModuleInterface::getContainCount(w, contain) == 0)
        {
            return false;
        }
        // and only stuff that isn't stealthed (and not detected). A bomb truck disguised as one of the enemy's own is still a target.
        !isStealthedAndUndetected(w, me, it) && optional(it)
    };
    let enemies = w.the::<PlayerList>().enemiesOf(myPlayer);
    const DISTANCE: DistanceCalculationType = DistanceCalculationType::FROM_BOUNDINGSPHERE_2D;
    // The first list of a map is the usual one, and whoever has that has none of his own.
    if info.is_none() || info.index() == 0 {
        // No additional attack info, so just return the closest one.
        return getClosestObjectOf(w, enemies, Around::Thing(me), range, DISTANCE, allow).map(|it| it.0);
    }
    let modifier = |distSqr: Real| REAL_TO_INT(distSqr.sqrt() / rules(w).TheAIData.m_attackPriorityDistanceModifier);
    // Of all that are so far away that they are alike the original takes the one that it would like best, wherever he stands. On a map for more than eight that is most of them: there near stays better than far.
    let far = if isManyPlayers(w) { 100_000 } else { 0 };
    let worthOf = |priority: i32, distSqr: Real| ((far + priority - modifier(distSqr)).max(1), priority);
    let worth = |theEnemy: Obj, distSqr: Real| {
        let curPriority = AttackPriorityInfo_getPriority(w, info, theEnemy);
        if curPriority == 0 {
            return None; // don't attack 0 priority targets.
        }
        // check for garrisoned buildings/vehicles & see if a higher priority unit is inside.
        let inside = w[theEnemy].m_contain.map_or(curPriority, |contain| {
            let riders = ContainModuleInterface::getContainedItemsList(w, contain);
            riders.iter().map(|it| AttackPriorityInfo_getPriority(w, info, *it)).fold(curPriority, i32::max)
        });
        Some(worthOf(inside, distSqr))
    };
    if w.isExact() {
        // The original asks its filters while it searches, and one of them can begin a search of its own: whoever that one has met is passed by then. So they are asked inside of the search here too, and not behind it.
        let mut all = iterateObjectsInRangeOf(w, enemies, Around::Thing(me), range, DISTANCE, allow);
        all.sort_by(|a, b| a.1.total_cmp(&b.1));
        let (mut best, mut bestWorth) = (None, (0, 0));
        for (it, distSqr) in all {
            if let Some(worth) = worth(it, distSqr).filter(|worth| *worth > bestWorth) {
                (best, bestWorth) = (Some(it), worth)
            }
        }
        return best;
    }
    let highest = AttackPriorityInfo_getHighest(w, info);
    getWorthiestObject(w, enemies, Around::Thing(me), range, DISTANCE, worth, |distSqr| worthOf(highest, distSqr), allow)
}

/// PartitionFilterStealthedAndUndetected
pub fn isStealthedAndUndetected(w: &W, me: Obj, it: Obj) -> bool {
    let him = &w[it];
    let isDetected = |it: Obj| w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED);
    let myPlayer = Object::getPlayerIndex(w, me);
    let isEnemy = |player: u8| myPlayer.is_some_and(|mine| w.the::<PlayerList>().getRelationship(mine, player) == Relationship::ENEMIES);
    if him.testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED) && !isDetected(it) {
        if !Object::isKindOf(w, it, KindOfType::KINDOF_DISGUISER) {
            return true;
        }
        // Exception case -- bomb trucks can't be considered stealthed units when they are disguised as the enemy. Our bomb truck is not disguised therefore it's not stealthed.
        let isDisguised = him.testStatus(ObjectStatusTypes::OBJECT_STATUS_DISGUISED) || RTS::GENERALS();
        return isDisguised && StealthUpdate_getDisguisedPlayerIndex(w, it).is_some_and(|player| !isEnemy(player));
    }
    // This handles neutral containers that hold stealth units: units would acquire the building Jarmen Kell occupied even though it was not stealth detected.
    him.m_contain.is_some_and(|contain| {
        let (hidden, mine) = (w[contain].m_stealthUnitsContained, myPlayer.unwrap_or(0));
        // Check if it's stealthed! Check if the first object inside is detected (if one is detected, all are detected). Finally check the relationship!
        hidden > 0
            && hidden == ContainModuleInterface::getContainCount(w, contain)
            && ContainModuleInterface::getContainedItemsList(w, contain).first().is_some_and(|first| !isDetected(*first))
            && ContainModuleInterface::getApparentControllingPlayer(w, contain, mine).is_some_and(isEnemy)
    })
}

/// ObjectPrivateStatusBits
const OFF_MAP: u8 = 8;
