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

//! Translated to Rust and changed: AISkirmishPlayer.cpp: the opponent of a skirmish. Its base comes out of the build list of its side, turned to where it starts, and scripts of its side say what it builds first.

use crate::*;
use economy::BuildAssistant;
use enums::BuildAssistant_LocalLegalToBuildOptions as Options;
use math::basetype::{PI, RTS, sqr};
use math::wwmath::WWMath;
use members::members;
use text::AsciiString;

/// So much at least lies between two defences of a base, or there is room for one alone.
const LEAST_ANGLE: Real = 0.001;
const HUGE_DIST_SQR: Real = 1000000.0 * 1000000.0;

/// Of which approach to the base a waypoint path tells: "Center1" is the way to the base of the first starting place.
#[derive(Clone, Copy)]
pub(crate) enum Approach {
    Center,
    Flank,
    Backdoor,
}
/// The nearest point to the base of the path that comes this way, or none when the map has no such path.
pub(crate) fn approachTo(w: &W, this: Idx<AIPlayer>, approach: Approach) -> Option<Coord3D> {
    let name = match approach {
        Approach::Center => "Center",
        Approach::Flank => "Flank",
        Approach::Backdoor => "Backdoor",
    };
    let label = format!("{name}{}", w[w[this].m_player].m_mpStartIndex + 1);
    TerrainLogic_getClosestWaypointOnPath(w, &w[this].m_baseCenter, label.as_bytes())
}

#[members]
impl AISkirmishPlayer {
    /// Build our base.
    pub fn processBaseBuilding(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let ai = this.up::<AIPlayer>();
        StandInPlayer::bringAllHome(w, ai);
        let player = w[this].m_player;
        let isUnderPowered = !w[player].m_energy.hasSufficientPower(w.getFrame());
        let mut powerUnderConstruction = false;
        let (mut next, mut power, mut isPriority) = (None, None::<(ThingTemplateRef, usize)>, false);
        for i in 0..w[player].m_pBuildList.len() {
            let Some(curPlan) = findTemplate(w, &w[player].m_pBuildList[i].m_templateName) else { continue };
            // A fault of the C++: a building that was captured counts as there this once, and where one has left a hole it looks for another place.
            let isThere = w.findObjectByID(w[player].m_pBuildList[i].m_objectID).is_some();
            // Check for built or dozer missing.
            if let Some(bldg) = AIPlayer::lookAfter(w, ai, i)
                && hasStatus(w, bldg, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
            {
                powerUnderConstruction |= isPowerPlant(w, w[bldg].m_template);
                if !Self::keepBuilding(w, ai, bldg) {
                    continue;
                }
            }
            if AIPlayer::isRecentlyLost(w, ai, i) || isThere || isOutOfReach(w, player, curPlan) {
                continue; // or already built.
            }
            let info = w[player].m_pBuildList[i].clone();
            // Whether it is safe there is a long question, and nothing comes of it where it is the turn of nobody.
            let isNext = info.m_priorityBuild && !isPriority;
            let isPower = power.is_none() && isPowerPlant(w, curPlan) && (isUnderPowered || info.m_automaticallyBuild);
            if !isNext && !isPower && !info.m_automaticallyBuild {
                continue;
            }
            // Make sure it is safe to build here.
            if !AIPlayer::isLocationSafe(w, ai, &info.m_location, curPlan) {
                continue;
            }
            // Always take priority build, unless we already have priority build.
            if isNext {
                next = Some((curPlan, i));
                isPriority = true
            }
            if isPower {
                power = Some((curPlan, i))
            }
            // marked to not build automatically.
            if !info.m_automaticallyBuild {
                continue;
            }
            if AIPlayer::findDozer(w, ai, &info.m_location).is_none() && isUnderPowered {
                AIPlayer::queueDozer(w, ai)
            }
            // A fault of the C++: here it would take this one, when it has none yet. But it asks whether the plan that it has can be built and not this one, and without a plan the answer is no. So only priority builds and
            // power plants are ever chosen.
        }
        if let Some((plan, _)) = power
            && !powerUnderConstruction
            && !next.is_some_and(|(next, _)| rules(w).isEquivalentTo(plan, next))
        {
            next = power
        }
        // dozer-construct the building. only build one building per delay loop
        if let Some((plan, i)) = next
            && AIPlayer::buildStructureWithDozer(w, ai, plan, i).is_none()
        {
            StandInPlayer::buildLater(w, ai, plan, i)
        }
    }
    /// make sure dozer is working on him. False: there is none.
    fn keepBuilding(w: &mut Now, ai: Idx<AIPlayer>, bldg: Obj) -> bool {
        let player = w[ai].m_player;
        let mut builder = w.findObjectByID(w[bldg].m_builderID);
        if let Some(dozer) = builder.filter(|_| !RTS::GENERALS())
            && (Object::getControllingPlayer(w, dozer) != Some(player) || w[dozer].isDisabledByType(DisabledType::DISABLED_UNMANNED))
        {
            // I don't expect this dozer to work well with me.
            builder = None;
            w[bldg].m_builderID = ObjectID::INVALID_ID
        }
        if builder.is_none() {
            AIPlayer::queueDozer(w, ai);
            let pos = *w[bldg].getPosition();
            builder = AIPlayer::findDozer(w, ai, &pos)
        }
        let Some(dozer) = builder.filter(|dozer| w[*dozer].m_ai.is_some()) else { return false };
        orderTo(w, dozer, AICommandType::AICMD_RESUME_CONSTRUCTION, bldg, CommandSourceType::CMD_FROM_AI);
        true
    }
    /// Build a specific building: the first one of this name that the list still has to offer comes next.
    pub fn buildSpecificAIBuilding(w: &mut Now, this: Idx<AISkirmishPlayer>, thingName: &AsciiString) {
        if findTemplate(w, thingName).is_none() {
            return;
        }
        let player = w[this].m_player;
        // already built, or already marked for priority build.
        let isUnbuilt = |info: &BuildListInfo| info.m_templateName == *thingName && w.findObjectByID(info.m_objectID).is_none() && !info.m_priorityBuild;
        if let Some(i) = w[player].m_pBuildList.iter().position(isUnbuilt) {
            w[player].m_pBuildList[i].m_priorityBuild = true;
            w[this].m_buildDelay = 0
        }
    }

    // ---- whom it hates

    /// Gets the player index of my enemy. For now, return first human player, as there should only be one. jba
    pub fn getMyEnemy(w: &W, this: Idx<AISkirmishPlayer>) -> Option<Idx<Player>> {
        let isHuman = |player: &Idx<Player>| w[*player].m_playerType == PlayerType::PLAYER_HUMAN;
        w[this].m_currentEnemy.or_else(|| w.the::<PlayerList>().m_players.iter().copied().find(isHuman))
    }
    /// Get the AI's enemy.  Recalc if it has been a while (5 seconds.)
    pub fn getAiEnemy(w: &mut Now, this: Idx<AISkirmishPlayer>) -> Option<Idx<Player>> {
        let now = w.getFrame();
        if now >= w[this].m_frameToCheckEnemy && isManyPlayers(w) {
            w.timed("chooseEnemy", |w| Self::chooseEnemy(w, this))
        } else if now >= w[this].m_frameToCheckEnemy {
            w[this].m_frameToCheckEnemy = now + seconds(w, 5) as u32;
            Self::acquireEnemy(w, this)
        }
        w[this].m_currentEnemy
    }
    /// If a player is out of units, or out of build facilities, we can lower his priority.
    fn isInBadShape(w: &W, player: Idx<Player>) -> bool {
        !Player::hasAnyUnits(w, player) || !Player::hasAnyBuildFacility(w, player)
    }
    pub fn acquireEnemy(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        if w[this].m_currentEnemy.is_some_and(|enemy| !Self::isInBadShape(w, enemy)) {
            return;
        }
        let (me, base) = (w[this].m_player, w[this].m_baseCenter);
        let all = w.the::<PlayerList>().m_players.clone();
        // look for the closest enemy.
        let mut best = None::<(Idx<Player>, Real)>;
        for &curPlayer in &all {
            let isEnemy = w[curPlayer].m_defaultTeam.is_some_and(|team| Player::getRelationship(w, me, Some(team)) == Relationship::ENEMIES);
            if !isEnemy || !Player::hasAnyObjects(w, curPlayer) {
                continue; // not much of an enemy.
            }
            let bounds = getPlayerStructureBounds(w, curPlayer);
            let (x, y) = (bounds.lo.x + bounds.width() / 2.0, bounds.lo.y + bounds.height() / 2.0);
            let mut curDistSqr = sqr(x - base.x) + sqr(y - base.y);
            // Fudge for in bad shape.	 If an enemy is crippled, concentrate on the other ones.
            if Self::isInBadShape(w, curPlayer) {
                curDistSqr = HUGE_DIST_SQR * 0.5
            }
            // See if other ai's are attacking this target. We don't want the ai's to gang up on one enemy.
            for &somePlayer in all.iter().filter(|it| **it != curPlayer) {
                let Some(other) = w[somePlayer].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)) else { continue };
                // The C++ asks him twice, and the second time he may have thought again.
                if Self::getAiEnemy(w, other) == Some(curPlayer) {
                    curDistSqr += 500.0 * 500.0 // Some ai is already targeting this guy.  Add a distance penalty.
                }
                if Self::getAiEnemy(w, other) == Some(me) {
                    // he is attacking me.  So I will (gently) prefer to attack him.
                    curDistSqr -= 25.0 * 25.0;
                    if curDistSqr < 0.0 {
                        curDistSqr = 0.0
                    }
                }
            }
            // Ai enemy - will take if we don't get a better offer.
            if curDistSqr < best.map_or(HUGE_DIST_SQR, |(_, dist)| dist) {
                best = Some((curPlayer, curDistSqr))
            }
        }
        if let Some((enemy, _)) = best {
            w[this].m_currentEnemy = Some(enemy)
        }
    }

    // ---- what defends the base

    /// Build base defense structures on the front or flank of the base.
    pub fn buildAIBaseDefense(w: &mut Now, this: Idx<AISkirmishPlayer>, flank: bool) {
        let side = &w[w[this].m_player].m_side;
        if let Some(info) = rules(w).TheAIData.m_sideInfo.iter().find(|it| it.m_side == *side) {
            Self::buildAIBaseDefenseStructure(w, this, &info.m_baseDefenseStructure1, flank)
        }
    }
    /// Build base defense structures on the front or flank of the base.
    /// Base defenses are placed as follows:
    /// m_baseCenter and m_baseRadius are calculated on map load.
    /// Defenses are placed along the this circle.
    /// Front defenses (!flank) are placed starting at the "Center" approach path.
    /// The first front defense is placed towards th Center path.  Number 2 is placed
    /// to the left of #1, #3 is placed to the right of #1, #4 is placed to the left of
    /// #2 and so on.  So it looks like:
    ///
    /// ```text
    ///                 #1
    ///             #2      #3
    ///        #6 #4          #5 #7
    ///      #8                    #9
    /// ```
    ///
    /// The flank base defenses cover the "Flank" approach, and the "Backdoor" approach.
    /// They alternate between these two, so the first flank defense covers flank, and the second
    /// covers backdoor, and continue to alternate.  They cover the approach using the same
    /// pattern as front above.
    /// John A.
    pub fn buildAIBaseDefenseStructure(w: &mut Now, this: Idx<AISkirmishPlayer>, thingName: &AsciiString, flank: bool) {
        if StandInPlayer::hasMore(w, this.up(), thingName) {
            return;
        }
        let Some(thing) = findTemplate(w, thingName) else { return };
        let (ai, template) = (this.up::<AIPlayer>(), rules(w).thing(thing));
        let (player, base) = (w[this].m_player, w[this].m_baseCenter);
        loop {
            let number = if flank { w[this].m_curFlankBaseDefense } else { w[this].m_curFrontBaseDefense };
            let isOdd = number & 1 != 0;
            let approach = if !flank {
                Approach::Center
            } else if isOdd {
                Approach::Flank
            } else {
                Approach::Backdoor
            };
            let goalPos = match approachTo(w, ai, approach) {
                Some(way) => way,
                None if flank => return,
                None => {
                    let bounds = Self::getMyEnemy(w, this).map(|enemy| getPlayerStructureBounds(w, enemy)).unwrap_or_default();
                    Coord3D { x: bounds.lo.x + bounds.width() / 2.0, y: bounds.lo.y + bounds.height() / 2.0, z: base.z }
                }
            };
            let mut offset = math::basetype::Coord2D::new(goalPos.x - base.x, goalPos.y - base.y);
            offset.normalize();
            let defenseDistance = w[this].m_baseRadius + rules(w).TheAIData.m_skirmishBaseDefenseExtraDistance;
            (offset.x, offset.y) = (offset.x * defenseDistance, offset.y * defenseDistance);

            let baseCircumference = 2.0 * PI * defenseDistance;
            let angleOffset = 2.0 * PI * (template.m_geometryInfo.getBoundingCircleRadius() * 4.0 / baseCircumference);
            let it = &mut w[this];
            let (left, right) = match (flank, isOdd) {
                (false, _) => (&mut it.m_curFrontLeftDefenseAngle, &mut it.m_curFrontRightDefenseAngle),
                (true, true) => (&mut it.m_curLeftFlankLeftDefenseAngle, &mut it.m_curLeftFlankRightDefenseAngle),
                (true, false) => (&mut it.m_curRightFlankLeftDefenseAngle, &mut it.m_curRightFlankRightDefenseAngle),
            };
            let selector = if flank { number >> 1 } else { number };
            let angle = if selector & 1 != 0 {
                *right -= angleOffset;
                *right
            } else {
                let angle = *left;
                *left += angleOffset;
                angle
            };
            if angle > PI / 3.0 {
                return;
            }
            let (s, c) = (WWMath::Sin(angle), WWMath::Cos(angle));
            let buildPos = Coord3D { x: base.x + (offset.x * c - offset.y * s), y: base.y + (offset.y * c + offset.x * s), z: base.z };
            // See if we can build there.
            let placeAngle = template.m_placementViewAngle;
            let options = Options::TERRAIN_RESTRICTIONS.0 | Options::NO_OBJECT_OVERLAP.0;
            let canBuild = BuildAssistant::isLocationLegalToBuild(w, &buildPos, thing, placeAngle, options, None, Some(player)) == LegalBuildCode::LBC_OK;
            if flank {
                w[this].m_curFlankBaseDefense += 1
            } else {
                w[this].m_curFrontBaseDefense += 1
            }
            if canBuild {
                return AIPlayer::addToPriorityBuildList(w, ai, thingName, &buildPos, placeAngle);
            }
            // Not in the C++: the next place would be the same again, for ever.
            if angleOffset.is_nan() || angleOffset <= LEAST_ANGLE {
                return;
            }
        }
    }

    /// Checks bridges along a waypoint path.  If any are destroyed, sends a dozer to fix, and returns true.
    /// If there is no bridge problem, returns false.
    pub fn checkBridges(w: &mut Now, this: Idx<AISkirmishPlayer>, unit: Obj, way: &[Coord3D]) -> bool {
        let Some(surfaces) = w[unit].m_ai.map(|ai| AIUpdateInterface::getValidSurfaces(w, ai)) else { return false }; // no ai
        let from = *w[unit].getPosition();
        let broken = way.iter().filter(|to| !Pathfinder_canReach(w, unit, &from, to)).find_map(|to| Pathfinder_findBrokenBridge(w, surfaces, &from, to));
        if let Some(bridge) = broken {
            AIPlayer::repairStructure(w, this.up(), bridge)
        }
        broken.is_some()
    }

    // ---- where the base lies

    /// Adjusts the build list to match the starting position.
    fn adjustBuildList(w: &mut Now, this: Idx<AISkirmishPlayer>, list: &mut [BuildListInfo]) {
        let player = w[this].m_player;
        // Find our command center location.
        let isCenter = |obj: &Obj| Object::isKindOf(w, *obj, KindOfType::KINDOF_COMMANDCENTER);
        let Some(center) = AIPlayer::allOwn(w, player).into_iter().find(isCenter) else { return };
        let startPos = *w[center].getPosition();
        Player::onStructureUndone(w, player, center);
        Pathfinder_removeObjectFromPathfindMap(w, center);
        TheGameLogic_destroyObject(w, center);
        Self::layOut(w, list, &startPos)
    }
    /// The rest of adjustBuildList, for a computer that takes over from a player, where the command center stays.
    pub fn layOut(w: &Now, list: &mut [BuildListInfo], startPos: &Coord3D) {
        // Find the location of the command center in the build list. Without one it stays 0.
        let mut buildPos = Coord3D::default();
        let isCenter =
            |info: &BuildListInfo| findTemplate(w, &info.m_templateName).is_some_and(|plan| rules(w).thing(plan).isKindOf(KindOfType::KINDOF_COMMANDCENTER));
        for info in list.iter_mut().filter(|info| isCenter(info)) {
            buildPos = info.m_location;
            info.m_isInitiallyBuilt = true
        }
        let bounds = TerrainLogic_getMaximumPathfindExtent(w);
        // calculate section of 3x3 grid:
        // 6 7 8
        // 3 4 5
        // 0 1 2
        let third = |at: Real, lo: Real, size: Real| (at > lo + size / 3.0) as usize + (at > lo + 2.0 * size / 3.0) as usize;
        let gridIndex = third(startPos.x, bounds.lo.x, bounds.width()) + 3 * third(startPos.y, bounds.lo.y, bounds.height());
        const ANGLES: [Real; 9] = [0.0, PI / 4.0, PI / 2.0, -PI / 4.0, 0.0, 3.0 * PI / 4.0, -PI / 2.0, -3.0 * PI / 4.0, PI];
        let angle = if rules(w).TheAIData.m_rotateSkirmishBases { ANGLES[gridIndex] } else { 0.0 } + 3.0 * PI / 4.0;
        let (s, c) = (WWMath::Sin(angle), WWMath::Cos(angle));
        // A fault of the C++: it asks for the list's first building each time and not for the one that it moves. So all of them move when that is a command center, and none otherwise.
        if !list.first().is_some_and(isCenter) {
            return;
        }
        for info in list {
            // Transform to new coords.
            let (x, y) = (info.m_location.x - buildPos.x, info.m_location.y - buildPos.y);
            (info.m_location.x, info.m_location.y) = (x * c - y * s + startPos.x, y * c + x * s + startPos.y)
        }
    }
    /// Get our proper build list, and build what stands there from the start.
    pub fn newMap(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let (player, ai) = (w[this].m_player, this.up::<AIPlayer>());
        if let Some(build) = rules(w).TheAIData.m_sideBuildLists.iter().find(|it| it.m_side == w[player].m_side) {
            let mut list: Vec<BuildListInfo> = build.m_buildList.iter().map(ofRules).collect();
            Self::adjustBuildList(w, this, &mut list); // adjust to  our start position.
            w[player].m_pBuildList = list;
            AIPlayer::computeCenterAndRadiusOfBase(w, ai)
        }
        AIPlayer::buildInitially(w, ai, 0)
    }
}
fn isPowerPlant(w: &W, thing: ThingTemplateRef) -> bool {
    let thing = rules(w).thing(thing);
    thing.isKindOf(KindOfType::KINDOF_FS_POWER) && !thing.isKindOf(KindOfType::KINDOF_CASH_GENERATOR)
}
/// A building of the list that the files have for a side
pub(crate) fn ofRules(info: &AIBuildInfo) -> BuildListInfo {
    BuildListInfo {
        m_templateName: info.m_templateName.clone(),
        m_buildingName: info.m_buildingName.clone(),
        m_location: info.m_location,
        m_numRebuilds: info.m_numRebuilds,
        m_angle: info.m_angle,
        m_isInitiallyBuilt: info.m_isInitiallyBuilt,
        m_rallyPointOffset: info.m_rallyPointOffset,
        m_automaticallyBuild: info.m_automaticallyBuild,
        ..Default::default()
    }
}
