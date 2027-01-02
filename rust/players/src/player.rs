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

//! Translated to Rust and changed: of Player.cpp what a player may build, what he learns, and what becomes of him.
//!
//! Open: plans of battle, shared timers of special powers, squads by number keys, lists of what a computer builds, and what ThePlayerList's local player sees and hears.

use crate::*;
use bitflags::KindOfMaskType;
use enums::*;
use math::basetype::{REAL_TO_INT_CEIL, RTS};
use object::*;
use world::{Idx, Now, W, World};

#[members::members]
impl Player {
    // ---- what he has

    /// For each of the things how many he has. One that is like several of them counts for the first.
    pub fn countObjectsByThingTemplate(w: &W, this: Idx<Player>, things: &[ThingTemplateRef], ignoreDead: bool, ignoreUnderConstruction: bool) -> Vec<i32> {
        let mut counts = vec![0; things.len()];
        let whichOf = |template| things.iter().position(|thing| rules(w).isEquivalentTo(template, *thing));
        if !ignoreDead
            && ignoreUnderConstruction
            && let Some(Some(all)) = w.the::<GameLogic>().m_counted.get(w[this].m_playerIndex as usize)
            && !things.iter().any(|thing| rules(w).TheThingFactory[*thing].isKindOf(KindOfType::KINDOF_PROJECTILE))
        {
            for (template, count) in all {
                whichOf(*template).into_iter().for_each(|which| counts[which] += count)
            }
            return counts;
        }
        // Of the object before: things of a kind mostly stand together.
        let (mut last, mut which) = (ThingTemplateRef::NONE, None);
        for obj in Player::objects(w, this) {
            let row = &w[obj];
            if row.m_template != last {
                last = row.m_template;
                which = whichOf(last)
            }
            let Some(which) = which else { continue };
            if ignoreDead && row.isEffectivelyDead() || ignoreUnderConstruction && row.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
                continue;
            }
            counts[which] += 1
        }
        counts
    }
    /// How many he has of the templates with a bit in `like`, out of what `countKinds` has counted: nothing that flies to hit, and nothing that is still being built.
    pub fn countLike(w: &W, this: Idx<Player>, like: &[u64]) -> i32 {
        let all = w.the::<GameLogic>().m_counted.get(w[this].m_playerIndex as usize).and_then(Option::as_ref);
        let isLike = |it: ThingTemplateRef| like[it.index() >> 6] >> (it.index() & 63) & 1 != 0;
        all.into_iter().flatten().filter(|(template, _)| isLike(*template)).fold(0, |sum, (_, count)| sum.wrapping_add(*count))
    }
    /// Whether anybody has one of these at all, finished or not. When one of them flies to hit, which nobody counts, it says yes.
    pub fn isAnywhere(w: &mut Now, things: &[ThingTemplateRef]) -> bool {
        if things.iter().any(|thing| rules(w).TheThingFactory[*thing].isKindOf(KindOfType::KINDOF_PROJECTILE)) {
            return true;
        }
        w.the::<PlayerList>().m_players.clone().into_iter().any(|player| {
            Player::countKinds(w, player);
            let all = w.the::<GameLogic>().m_counted.get(w[player].m_playerIndex as usize).and_then(Option::as_ref);
            all.into_iter().flatten().any(|(template, _)| things.iter().any(|thing| rules(w).isEquivalentTo(*thing, *template)))
        })
    }
    /// Before somebody asks several times: see `GameLogic::m_counted`.
    pub fn countKinds(w: &mut Now, this: Idx<Player>) {
        let at = w[this].m_playerIndex as usize;
        if matches!(w.the::<GameLogic>().m_counted.get(at), Some(Some(_))) {
            return;
        }
        let kinds = kindsOf(rules(w), Player::objects(w, this).map(|it| &w[it]));
        let counted = &mut w.the_mut::<GameLogic>().m_counted;
        if counted.len() <= at {
            counted.resize(at + 1, None)
        }
        counted[at] = Some(kinds)
    }
    pub fn countObjects(w: &W, this: Idx<Player>, setMask: KindOfMaskType, clearMask: KindOfMaskType) -> i32 {
        Player::objects(w, this).filter(|obj| Object::getTemplate(w, *obj).m_kindof.testSetAndClear(setMask, clearMask)).count() as i32
    }
    /// The nearest that has all these kinds, seen from above
    pub fn findClosestByKindOf(w: &W, this: Idx<Player>, from: Obj, setMask: KindOfMaskType) -> Option<Obj> {
        let all = Player::objects(w, this).filter(|obj| Object::getTemplate(w, *obj).m_kindof.testForAll(setMask));
        let nearest = |best: Option<(Obj, Real)>, obj: Obj| {
            let distSq = getDistanceSquared(w, from, obj, DistanceCalculationType::FROM_CENTER_2D);
            if best.is_none_or(|best| distSq < best.1) { Some((obj, distSq)) } else { best }
        };
        all.fold(None, nearest).map(|(obj, _)| obj)
    }
    pub fn hasAnyBuildings(w: &W, this: Idx<Player>, kindOf: KindOfMaskType) -> bool {
        Self::findBuilding(w, this, kindOf).is_some()
    }
    /// Whoever is asked first the next time
    pub fn rememberBuilding(w: &mut Now, this: Idx<Player>, kindOf: KindOfMaskType) {
        let found = Self::findBuilding(w, this, kindOf).map_or(ObjectID::INVALID_ID, |it| w.getID(it));
        if w[this].m_foundBuilding != found {
            w[this].m_foundBuilding = found
        }
    }
    fn findBuilding(w: &W, this: Idx<Player>, kindOf: KindOfMaskType) -> Option<Obj> {
        let isOne = |obj: Obj| {
            let kinds = Object::getTemplate(w, obj).m_kindof;
            isStanding(w, obj) && kinds.test(KindOfType::KINDOF_STRUCTURE) && kinds.testForAll(kindOf)
        };
        let last = w.findObjectByID(w[this].m_foundBuilding).filter(|obj| Object::getControllingPlayer(w, *obj) == Some(this) && isOne(*obj));
        last.or_else(|| Player::objects(w, this).find(|obj| isOne(*obj)))
    }
    pub fn hasAnyUnits(w: &W, this: Idx<Player>) -> bool {
        Player::objects(w, this).any(|obj| Team::isUnit(w, obj))
    }
    pub fn hasAnyObjects(w: &W, this: Idx<Player>) -> bool {
        Player::objects(w, this).any(|obj| Team::countsAsObject(w, obj))
    }
    pub fn hasAnyBuildFacility(w: &W, this: Idx<Player>) -> bool {
        Player::objects(w, this).any(|obj| Object::getTemplate(w, obj).m_isBuildFacility)
    }

    // ---- what he may build

    pub fn getProductionCostChangeBasedOnKindOf(this: &Player, kindOf: KindOfMaskType) -> Real {
        let all = this.m_kindOfPercentProductionChangeList.iter().filter(|it| kindOf.testForAll(it.m_kindOf));
        all.fold(1.0, |start, it| start * (1.0 + it.m_percent))
    }
    pub fn addKindOfProductionCostChange(w: &mut Now, this: Idx<Player>, kindOf: KindOfMaskType, percent: Real) {
        let list = &mut w[this].m_kindOfPercentProductionChangeList;
        match list.iter_mut().find(|it| it.m_percent == percent && it.m_kindOf == kindOf) {
            Some(it) => it.m_ref += 1,
            None => list.push(KindOfPercentProductionChange { m_kindOf: kindOf, m_percent: percent, m_ref: 1 }),
        }
    }
    pub fn removeKindOfProductionCostChange(w: &mut Now, this: Idx<Player>, kindOf: KindOfMaskType, percent: Real) {
        let list = &mut w[this].m_kindOfPercentProductionChangeList;
        if let Some(it) = list.iter_mut().find(|it| it.m_percent == percent && it.m_kindOf == kindOf) {
            it.m_ref -= 1;
            list.retain(|it| it.m_ref != 0)
        }
    }
    pub fn allowedToBuild(w: &W, this: Idx<Player>, thing: ThingTemplateRef) -> bool {
        let isStructure = rules(w).TheThingFactory[thing].m_kindof.test(KindOfType::KINDOF_STRUCTURE);
        if isStructure { w[this].m_canBuildBase } else { w[this].m_canBuildUnits }
    }
    /// Make sure that building another of this unit/structure/object won't exceed MaxSimultaneousOfType()
    pub fn canBuildMoreOfType(w: &W, this: Idx<Player>, whatToBuild: ThingTemplateRef) -> bool {
        if hasEnough(w, this, whatToBuild) {
            return false;
        }
        let template = &rules(w).TheThingFactory[whatToBuild];
        let most = w.the::<GameLogic>().getMaxSimultaneousOfType(template);
        if most == 0 {
            return true;
        }
        let linkKey = template.m_maxSimultaneousLinkKey;
        // Assumption: Things with a KINDOF_STRUCTURE flag can never be built from a factory, because the building can't move out of the factory.
        let isMadeInFactories = !template.m_kindof.test(KindOfType::KINDOF_STRUCTURE);
        let mut count = 0;
        for obj in Player::objects(w, this).filter(|obj| !w[*obj].isEffectivelyDead()) {
            let is = w[obj].m_template;
            let isLinked = linkKey != text::NAMEKEY_INVALID && linkKey == rules(w).TheThingFactory[is].m_maxSimultaneousLinkKey;
            count += (rules(w).isEquivalentTo(whatToBuild, is) || isLinked) as u32;
            if isMadeInFactories {
                count += ProductionUpdate_countUnitTypeInQueue(w, obj, whatToBuild)
            }
        }
        count < most
    }
    pub fn canBuild(w: &W, this: Idx<Player>, thing: ThingTemplateRef) -> bool {
        if !Self::allowedToBuild(w, this, thing) || isForbidden(w, this, thing) {
            return false;
        }
        let template = &rules(w).TheThingFactory[thing];
        match w.the::<GameLogic>().getBuildable(template) {
            BuildableStatus::BSTATUS_NO => return false,
            BuildableStatus::BSTATUS_IGNORE_PREREQUISITES => return true,
            BuildableStatus::BSTATUS_ONLY_BY_AI if w[this].m_playerType != PlayerType::PLAYER_COMPUTER => return false,
            _ => {}
        }
        template.m_prereqInfo.iter().all(|it| isSatisfied(w, it, this)) && (RTS::GENERALS() || Self::canBuildMoreOfType(w, this, thing))
    }
    pub fn canAffordBuild(w: &W, this: Idx<Player>, whatToBuild: ThingTemplateRef) -> bool {
        // An Int beside an UnsignedInt is compared as one.
        ThingTemplate::calcCostToBuild(w, whatToBuild, Some(this)) as u32 <= w[this].m_money.countMoney()
    }

    // ---- what comes out of it

    pub fn onUnitCreated(w: &mut Now, this: Idx<Player>, factory: Option<Obj>, unit: Obj) {
        // When a a unit is completed, it becomes "real" as far as scripting is concerned. jba.
        ScriptEngine_notifyOfObjectCreationOrDestruction(w);
        ScoreKeeper::addObjectBuilt(w, this, unit);
        if w[this].m_ai.is_some() {
            AIPlayer_onUnitProduced(w, this, factory, unit)
        }
    }
    pub fn onStructureConstructionComplete(w: &mut Now, this: Idx<Player>, _builder: Option<Obj>, structure: Obj, isRebuild: bool) {
        ScriptEngine_notifyOfObjectCreationOrDestruction(w);
        // Update the pathfind footprint.  Sometimes when rubble has to be removed to build, the initial footprint while building is goofy.  jba.
        Pathfinder_removeObjectFromPathfindMap(w, structure);
        Pathfinder_addObjectToPathfindMap(w, structure);
        if !isRebuild {
            ScoreKeeper::addObjectBuilt(w, this, structure);
            let cost = ThingTemplate::calcCostToBuild(w, w[structure].m_template, Some(this));
            ScoreKeeper::addMoneySpent(w, this, cost)
        }
        Object::friend_adjustPowerForPlayer(w, structure, true);
        showDone(w, Done::Stands, structure, None, 0);
        if w[this].m_ai.is_some() {
            AIPlayer_onStructureProduced(w, this, structure)
        }
    }
    pub fn onStructureUndone(w: &mut Now, this: Idx<Player>, structure: Obj) {
        ScoreKeeper::removeObjectBuilt(w, this, structure)
    }

    /// addRadar and removeRadar. Disable proof is also in the normal refcount.
    pub fn addRadar(w: &mut Now, this: Idx<Player>, disableProof: bool, count: i32) {
        w[this].m_radarCount += count;
        w[this].m_disableProofRadarCount += if disableProof { count } else { 0 }
    }

    // ---- merit: rank and sciences

    /// Of Object::scoreTheKill: whether it counts for experience too
    pub fn scoreTheKill(w: &mut Now, killer: Obj, victim: Obj) -> bool {
        let Some(his) = Object::getControllingPlayer(w, victim) else { return false };
        // if the other player is not a playable side (i.e. they are civilian, observer, whatever) we shouldn't count the kill.
        if !w[his].m_isPlayableSide || Object::isKindOf(w, victim, KindOfType::KINDOF_IGNORED_IN_GUI) {
            return false;
        }
        ScoreKeeper::addObjectLost(w, his, victim);
        // Don't count kills that I do on my own buildings or units, cause thats just silly.
        let mine = Object::getControllingPlayer(w, killer).filter(|mine| *mine != his);
        if let (Some(mine), Relationship::ENEMIES) = (mine, Object::getRelationship(w, killer, victim)) {
            ScoreKeeper::addObjectDestroyed(w, mine, victim);
            Self::addSkillPointsForKill(w, mine, victim);
            Self::doBountyForKill(w, mine, killer, victim)
        }
        true
    }
    pub fn doBountyForKill(w: &mut Now, this: Idx<Player>, killer: Obj, victim: Obj) {
        // srj sez: per dustin, no experience (et al) for killing things under construction.
        if w[victim].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            return;
        }
        let costToBuild = ThingTemplate::calcCostToBuild(w, w[victim].m_template, Object::getControllingPlayer(w, victim));
        // A closed fault: the share of a price that is a whole number became one more by rounding up.
        let bounty = REAL_TO_INT_CEIL(costToBuild as Real * w[this].m_cashBountyPercent - if w.isOptimized() { 0.0001 } else { 0.0 });
        if bounty != 0 {
            Money::deposit(w, this, bounty as u32);
            ScoreKeeper::addMoneyEarned(w, this, bounty);
            showDone(w, Done::Bounty, killer, None, bounty)
        }
    }
    /// returns TRUE if the player gained/lost levels as a result.
    pub fn addSkillPointsForKill(w: &mut Now, this: Idx<Player>, victim: Obj) -> bool {
        // srj sez: per dustin, no experience (et al) for killing things under construction.
        if w[victim].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            return false;
        }
        let level = w[victim].m_experienceTracker.m_currentLevel;
        let skillValue = Object::getTemplate(w, victim).getSkillPointValue(level);
        Self::addSkillPoints(w, this, skillValue)
    }
    /// returns TRUE if the player gained/lost levels as a result.
    pub fn addSkillPoints(w: &mut Now, this: Idx<Player>, delta: i32) -> bool {
        let delta = REAL_TO_INT_CEIL(w[this].m_skillPointsModifier * delta as Real);
        let ranks = &rules(w).TheRankInfoStore;
        let levelCap = w.the::<GameLogic>().m_rankLevelLimit.min(ranks.getRankLevelCount());
        // Cap at lowest point of cap level, not highest.
        let Some(pointCap) = ranks.getRankInfo(levelCap).map(|last| last.m_skillPointsNeeded).filter(|_| delta != 0) else { return false };
        w[this].m_skillPoints = (w[this].m_skillPoints + delta).min(pointCap);
        let before = w[this].m_rankLevel;
        // LevelUp gets increased as a side effect of setRankLevel.
        while w[this].m_skillPoints >= w[this].m_levelUp && Self::setRankLevel(w, this, w[this].m_rankLevel + 1) {}
        w[this].m_rankLevel != before
    }
    pub fn resetRank(w: &mut Now, this: Idx<Player>) {
        let (ranks, side) = (&rules(w).TheRankInfoStore, w[this].m_playerTemplate);
        let side = side.is_some().then(|| &rules(w).ThePlayerTemplateStore[side]);
        let (points, mut sciences) = side.map_or((0, Vec::new()), |side| (side.m_intrinsicSPP, side.m_intrinsicSciences.clone()));
        if w.isOptimized() {
            sciences.extend(sciencesOfOwnUnits(w, &w[this].m_side))
        }
        let player = &mut w[this];
        (player.m_rankLevel, player.m_skillPoints, player.m_levelDown) = (1, 0, 0);
        player.m_levelUp = ranks.getRankInfo(2).map_or(i32::MAX, |next| next.m_skillPointsNeeded);
        player.m_sciencePurchasePoints = points + ranks.getRankInfo(1).map_or(0, |rank| rank.m_sciencePurchasePointsGranted);
        player.m_sciences = sciences;
        for science in ranks.getRankInfo(1).map_or(&[][..], |rank| &rank.m_sciencesGranted) {
            Self::addScience(w, this, *science);
        }
    }
    /// returns TRUE if rank level really changed.
    pub fn setRankLevel(w: &mut Now, this: Idx<Player>, newLevel: i32) -> bool {
        let ranks = &rules(w).TheRankInfoStore;
        let newLevel = newLevel.min(w.the::<GameLogic>().m_rankLevelLimit).min(ranks.getRankLevelCount()).max(1);
        if newLevel == w[this].m_rankLevel {
            return false;
        }
        // when downgrading in rank, you lose everything. oh well...
        if newLevel < w[this].m_rankLevel {
            Self::resetRank(w, this)
        }
        for rank in (w[this].m_rankLevel + 1..=newLevel).filter_map(|level| ranks.getRankInfo(level)) {
            let player = &mut w[this];
            player.m_sciencePurchasePoints = (player.m_sciencePurchasePoints + rank.m_sciencePurchasePointsGranted).max(0);
            player.m_skillPoints = player.m_skillPoints.max(rank.m_skillPointsNeeded);
            player.m_levelDown = rank.m_skillPointsNeeded;
            for science in &rank.m_sciencesGranted {
                Self::addScience(w, this, *science);
            }
        }
        let player = &mut w[this];
        player.m_levelUp = ranks.getRankInfo(newLevel + 1).map_or(i32::MAX, |next| next.m_skillPointsNeeded);
        player.m_rankLevel = newLevel;
        let number = player.m_playerIndex as i32;
        // A script promotes him too, when it is nobody's turn.
        w.the_mut::<Shown>().0.push((Audience::All, Seen::Done { what: Done::Promoted, who: ObjectID::INVALID_ID, by: ObjectID::INVALID_ID, number }));
        true
    }

    /// returns TRUE if sciences were gained/lost.
    pub fn addScience(w: &mut Now, this: Idx<Player>, science: ScienceType) -> bool {
        if w[this].hasScience(science) {
            return false;
        }
        w[this].m_sciences.push(science);
        // 'wake up' any special powers controlled by, well, stuff
        let all: Vec<Obj> = Player::objects(w, this).filter(|obj| w[*obj].m_specialPowerBits.any()).collect();
        for obj in all {
            SpecialPowerModule_onScience(w, obj, science)
        }
        let index = w[this].m_playerIndex;
        ScriptEngine_notifyOfAcquiredScience(w, index, science);
        true
    }
    pub fn grantScience(w: &mut Now, this: Idx<Player>, science: ScienceType) -> bool {
        // it's not grantable, so tough, can't have it, even via this method.
        isScienceGrantable(w, science) && Self::addScience(w, this, science)
    }
    pub fn isCapableOfPurchasingScience(w: &W, this: Idx<Player>, science: ScienceType) -> bool {
        let player = &w[this];
        if science == ScienceType::SCIENCE_INVALID
            || player.hasScience(science)
            || player.m_sciencesDisabled.contains(&science)
            || player.m_sciencesHidden.contains(&science)
        {
            return false;
        }
        // purchase cost of zero means "not purchasable!"
        let cost = getSciencePurchaseCost(w, science);
        !isScienceTooEarly(w, this, science) && playerHasPrereqsForScience(w, player, science) && cost != 0 && cost <= player.m_sciencePurchasePoints
    }
    pub fn attemptToPurchaseScience(w: &mut Now, this: Idx<Player>, science: ScienceType) -> bool {
        if !Self::isCapableOfPurchasingScience(w, this, science) {
            return false;
        }
        let cost = getSciencePurchaseCost(w, science);
        w[this].m_sciencePurchasePoints = (w[this].m_sciencePurchasePoints - cost).max(0);
        w[this].m_academyStats.m_generalsPointsSpent += cost.max(0) as u32;
        Self::addScience(w, this, science)
    }

    // ---- his end

    pub fn killPlayer(w: &mut Now, this: Idx<Player>) {
        let teams: Vec<_> = Player::teams(w, this).collect();
        for team in &teams {
            Team::evacuateTeam(w, *team) // force containers on team to dump contents
        }
        w[this].m_isPlayerDead = true; // this is so OCLs don't ever again spawn useful units for us.
        for team in &teams {
            Team::killTeam(w, *team)
        }
        if ScriptEngine_isInSinglePlayerGame(w) && w[this].m_playerType == PlayerType::PLAYER_COMPUTER {
            // This is an AI player in a solo mission - leave him alive so he can be used later. jba.
            w[this].m_isPlayerDead = false;
            return;
        }
        w[this].m_money.m_money = 0 // force $$$ to 0 on death
    }
}

fn kindsOf<'a>(rules: &Rules, all: impl Iterator<Item = &'a Object>) -> Kinds {
    let mut kinds = Kinds::new();
    for it in all {
        let counts = i32::from(!it.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION));
        match kinds.iter_mut().find(|kind| kind.0 == it.m_template) {
            Some(kind) => kind.1 += counts,
            None if rules.TheThingFactory[it.m_template].isKindOf(KindOfType::KINDOF_PROJECTILE) => {}
            None => kinds.push((it.m_template, counts)),
        }
    }
    kinds
}
/// Before a batch in which many ask: what has changed is counted again, of all players at once.
pub fn countAll(w: &mut World) {
    let players = w.the::<PlayerList>().m_players.clone();
    let mut all = std::mem::take(&mut w.the_mut::<GameLogic>().m_counted);
    all.resize(players.len(), None);
    let world = &*w;
    world.threads.each(&mut all[..], 1, |i, kinds| {
        let (ofTeams, factory) = (&world[players[i]].m_playerTeamPrototypes, world.the::<TeamFactory>());
        let teams = ofTeams.iter().filter(|kind| !factory.isKnownEmpty(**kind)).flat_map(|kind| &world[*kind].m_teamInstances);
        let count = || kindsOf(world.rules::<Rules>(), teams.flat_map(|team| &world[*team].m_members).map(|it| &world[*it]));
        match &kinds[0] {
            // Whoever changes something of a player without `forgetCounts` is found here.
            Some(known) => debug_assert!(
                {
                    let inOrder = |mut kinds: Kinds| {
                        kinds.sort_by_key(|kind| kind.0.index());
                        kinds
                    };
                    inOrder(known.clone()) == inOrder(count())
                },
                "player {i} has other things than were counted"
            ),
            None => kinds[0] = Some(count()),
        }
    });
    w.the_mut::<GameLogic>().m_counted = all
}
