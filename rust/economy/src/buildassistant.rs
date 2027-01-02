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

//! Translated to Rust and changed: BuildAssistant.cpp: whether one may build something here, what has to make room for it, and how something is sold. Of GameLogicDispatch.cpp how a building that is not finished is given up.
//!
//! Open: tiles that forbid to build, trees and bibs, which are the picture's, and lines of walls that end where one may not build.

use crate::*;
use bitflags::{KindOfMaskType, ObjectStatusMaskType};
use enums::BuildAssistant_LocalLegalToBuildOptions as Options;
use enums::*;
use math::basetype::{Coord2D, Coord3D, PI, REAL_TO_INT, REAL_TO_UNSIGNEDINT, RTS};
use math::matrix3d::Matrix3D;
use math::vector3::Vector3;
use math::wwmath::WWMath;
use object::*;
use players::*;
use world::{Idx, Now, One, W, World};

/// Frames of the original's 30 a second: when the scaffold begins to sink, and how long it takes
const FRAMES_TO_ALLOW_SCAFFOLD: Real = 45.0;
const TOTAL_FRAMES_TO_SELL_OBJECT: Real = 90.0;

#[derive(Default)]
pub struct BuildAssistant {
    /// What is being sold: whom, and since when. The newest first
    pub m_sellList: Vec<(ObjectID, u32)>,
    /// Ours: what has been begun, and when. Whoever asks for a place finds it from the next frame on only.
    m_begun: Vec<(ObjectID, u32)>,
}
impl One for BuildAssistant {
    const NUMBER: usize = ones::BUILD_ASSISTANT;
}
impl xfer::State for BuildAssistant {
    fn put(&self, to: &mut Vec<u8>) {
        self.m_sellList.put(to);
        self.m_begun.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.m_sellList.take(from)?;
        self.m_begun.take(from)
    }
    fn retime(&mut self, _: xfer::Unit, to: xfer::Retime) {
        self.m_sellList.retime(xfer::Unit::At, to);
        self.m_begun.retime(xfer::Unit::At, to)
    }
}

impl BuildAssistant {
    // ---- selling

    /// BuildAssistant::update: once a frame, behind the turns of all things. What is sold sinks into its scaffold, and then the money comes.
    pub fn update(w: &mut World) {
        for (id, since) in w.the::<BuildAssistant>().m_sellList.clone() {
            // the object maybe was destroyed by other means during the sell process
            let obj = w.find::<Object>(id.0 as u32);
            if !obj.is_some_and(|obj| w.now(obj, |w| Self::sellAPiece(w, obj, since))) {
                w.the_mut::<BuildAssistant>().m_sellList.retain(|it| it.0 != id)
            }
        }
    }
    /// A building has been begun here.
    pub fn begins(w: &mut Now, site: Obj) {
        let (now, id) = (w.getFrame(), w.getID(site));
        let begun = &mut w.the_mut::<BuildAssistant>().m_begun;
        begun.retain(|(_, since)| *since == now);
        begun.push((id, now))
    }
    /// A closed fault: two buildings that are begun in one frame come to stand in the same place.
    fn hasJustBegun(w: &W, worldPos: &Coord3D, build: &ThingTemplate, angle: Real) -> bool {
        let isHere = |it: &Object| {
            PartitionManager_geomCollidesWithGeom(w, worldPos, &build.m_geometryInfo, angle, it.getPosition(), &it.m_geometryInfo, it.getOrientation())
        };
        let now = w.getFrame();
        w.isOptimized()
            && w.the::<BuildAssistant>().m_begun.iter().any(|(site, since)| *since == now && w.findObjectByID(*site).is_some_and(|site| isHere(&w[site])))
    }
    /// Whether there is more to sell
    fn sellAPiece(w: &mut Now, obj: Obj, since: u32) -> bool {
        let rate = stepsPerSecond(w) as Real / LOGICFRAMES_PER_SECOND as Real;
        if (w.getFrame() - since) as Real >= FRAMES_TO_ALLOW_SCAFFOLD * rate {
            let before = w[obj].m_constructionPercent;
            let after = before - 100.0 / (TOTAL_FRAMES_TO_SELL_OBJECT * rate);
            w[obj].m_constructionPercent = after;
            // did we cross the threshold from positive to negative ... if so, we will clear visual construction indicators
            if before > 0.0 && after <= 0.0 {
                w[obj].m_modelCondition.clearAndSet(beingBuilt(), ModelConditionFlags::of([ModelConditionFlagType::MODELCONDITION_SOLD]))
            }
        }
        // after we've reached zero ... the object has "sunk" back down into the ground ... but we need to keep the object around for a little while longer so that the scaffold animation can finish up and sink itself back into
        // the ground
        if w[obj].m_constructionPercent > -50.0 {
            return true;
        }
        if let Some(player) = Object::getControllingPlayer(w, obj) {
            // refund the money to the controlling player. 0 is the init, and means you have no override.
            let refund = Object::getTemplate(w, obj).m_refundValue as u32;
            let cost = ThingTemplate::calcCostToBuild(w, w[obj].m_template, Some(player)) as Real;
            let sellValue = if refund != 0 { refund } else { REAL_TO_UNSIGNEDINT(cost * rules(w).TheGlobalData.m_sellPercentage) };
            Money::deposit(w, player, sellValue)
        }
        if let Some(production) = ProductionUpdate::of(w, obj) {
            ProductionUpdate::cancelAndRefundAllProduction(w, production)
        }
        TheGameLogic_destroyObject(w, obj);
        false
    }
    /// Start the process for selling the object in question
    pub fn sellObject(w: &mut Now, obj: Obj) {
        let (id, now) = (w.getID(obj), w.getFrame());
        // we can only sell structures, and only once
        if !Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE) || w.the::<BuildAssistant>().m_sellList.iter().any(|it| it.0 == id) {
            return;
        }
        w.the_mut::<BuildAssistant>().m_sellList.insert(0, (id, now));
        // set the construction percent of this object just below 100.0% so we can start counting down
        let it = &mut w[obj];
        it.m_constructionPercent = 99.9;
        // set the model condition that will show the buildup scaffold and adjust the model height by construction percent
        it.m_modelCondition.set_BitFlags(beingBuilt());
        // set this object as under de-construction (sold).  It is still a legal target, since you get the money at the completion of sale.
        it.setStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD, true);
        it.setStatus(ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE, true);
        GameLogic_deselectObject(w, obj);
        // We also need to refund all production for the object at start-of-sell time
        if let Some(production) = ProductionUpdate::of(w, obj) {
            ProductionUpdate::cancelAndRefundAllProduction(w, production)
        }
        if let Some(contain) = w[obj].m_contain {
            ContainModuleInterface::onSelling(w, contain)
        }
        AIUpdateInterface_aiIdle(w, obj, CommandSourceType::CMD_FROM_AI);
        if let Some(pp) = Object::getParkingPlaceBehaviorInterface(w, obj) {
            ParkingPlaceBehaviorInterface::killAllParkedUnits(w, pp)
        }
        // destroy any mines that are owned by this structure, right now. After a capture they are still somebody else's.
        for mine in Vec::from_iter(allObjects(w).filter(|mine| w[*mine].m_producerID == id && Object::isKindOf(w, *mine, KindOfType::KINDOF_MINE))) {
            TheGameLogic_destroyObject(w, mine)
        }
    }
    /// MSG_DOZER_CANCEL_CONSTRUCT
    pub fn cancelConstruct(w: &mut Now, building: Obj) {
        // Check to make sure it is actually under construction
        if !w[building].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            return;
        }
        // OK, refund the money to the player, unless it is a rebuilding Hole.
        if let Some(player) = Object::getControllingPlayer(w, building)
            && !w[building].testStatus(ObjectStatusTypes::OBJECT_STATUS_RECONSTRUCTING)
        {
            let cost = ThingTemplate::calcCostToBuild(w, w[building].m_template, Some(player));
            Money::deposit(w, player, cost as u32)
        }
        // Killing the building will automatically cause the dozer also cancel its own building behavior and it will go on its merry way doing other assigned tasks
        Object_kill(w, building)
    }

    // ---- building

    /// create object from a build and put it in the world now. Without a constructor it is a script that builds.
    pub fn buildObjectNow(
        w: &mut Now,
        constructorObject: Option<Obj>,
        what: ThingTemplateRef,
        pos: &Coord3D,
        angle: Real,
        owningPlayer: Idx<Player>,
    ) -> Option<Obj> {
        if isForbidden(w, owningPlayer, what) || isPlaceFull(w, owningPlayer, what, pos) {
            return None;
        }
        // Need to validate that we can make this in case someone fakes their CommandSet
        if constructorObject.is_some_and(|constructor| !Self::isPossibleToMakeUnit(w, constructor, what)) {
            return None;
        }
        // clear out any objects from the building area that are "auto-clearable" when building
        Self::clearRemovableForConstruction(w, what, pos, angle);
        // totally bogus. We tried to move our units out of the way, but they wouldn't. ai gets to cheat.  jba.
        if !Self::moveObjectsForConstruction(w, what, pos, angle, owningPlayer) && w[owningPlayer].m_playerType == PlayerType::PLAYER_HUMAN {
            return None;
        }
        let template = &rules(w).TheThingFactory[what];
        let isDozer = constructorObject.filter(|constructor| Object::isKindOf(w, *constructor, KindOfType::KINDOF_DOZER));
        if let Some(dozer) = isDozer
            && !template.m_kindof.test(KindOfType::KINDOF_LINEBUILD)
        {
            AIUpdateInterface_aiIdle(w, dozer, CommandSourceType::CMD_FROM_AI); // stop any current behavior.
            return construct(w, dozer, what, pos, angle, owningPlayer, false);
        }
        // create the new object.  We need to construct it with UnderConstruction set, since we are going to insta build it, but we don't want to send double construction type events like power creation.
        // onStructureConstructionComplete is called below, so we need to simulate the proper object creation flow from the start.  Be like Dozer.
        let isStructure = template.m_kindof.test(KindOfType::KINDOF_STRUCTURE);
        let mut startingStatus = ObjectStatusMaskType::default();
        startingStatus.set(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION, isStructure);
        let team = w[owningPlayer].m_defaultTeam;
        let obj = TheThingFactory_newObjectWithStatus(w, what, team, startingStatus);
        w[obj].m_producerID = constructorObject.map_or(ObjectID::INVALID_ID, |it| w.getID(it));
        let at = Coord3D { z: getGroundHeight(w, pos.x, pos.y), ..*pos };
        putInto(w, obj, &at, angle);
        if isStructure {
            Player::onStructureConstructionComplete(w, owningPlayer, constructorObject, obj, false)
        } else {
            Player::onUnitCreated(w, owningPlayer, constructorObject, obj)
        }
        // Now onCreates were called at the constructor.  This magically created thing needs to be considered as Built for Game specific stuff.
        onBuildComplete(w, obj);
        // Creation is another valid and essential time to call this. This building now Looks.
        Object_handlePartitionCellMaintenance(w, obj);
        Some(obj)
    }

    /// Some objects will be automatically removed when something is built on them so they aren't considered as obstacles when placing them
    pub fn isRemovableForConstruction(w: &W, obj: Obj) -> bool {
        if w.isOptimized() && isPrize(w, obj) {
            return false;
        }
        let kinds = [KindOfType::KINDOF_SHRUBBERY, KindOfType::KINDOF_CLEARED_BY_BUILD];
        !Object::isKindOf(w, obj, KindOfType::KINDOF_INERT) && (Object::isAnyKindOf(w, obj, KindOfMaskType::of(kinds)) || w[obj].isEffectivelyDead())
    }
    /// Given that we are about to build 'whatToBuild' remove all the objects that are in the 'footprint' of where the build will take place that can be auto-removed for construction
    fn clearRemovableForConstruction(w: &mut Now, whatToBuild: ThingTemplateRef, pos: &Coord3D, angle: Real) {
        let geometry = &rules(w).TheThingFactory[whatToBuild].m_geometryInfo;
        for them in PartitionManager_iteratePotentialCollisions(w, pos, geometry, angle, false) {
            // UI feedback objects (always selectable) never get destroyed by construction
            if Self::isRemovableForConstruction(w, them) && !Object::isKindOf(w, them, KindOfType::KINDOF_ALWAYS_SELECTABLE) {
                TheGameLogic_destroyObject(w, them)
            }
        }
    }
    /// He hides, and whoever wants to build here has not found him.
    fn isUnknown(w: &W, them: Obj, relation: Relationship) -> bool {
        let is = |status| w[them].testStatus(status);
        relation != Relationship::ALLIES
            && is(ObjectStatusTypes::OBJECT_STATUS_STEALTHED)
            && !is(ObjectStatusTypes::OBJECT_STATUS_DETECTED)
            && !is(ObjectStatusTypes::OBJECT_STATUS_DISGUISED)
    }
    /// Where a player is told only what he can see (Rules::known), a person who builds is not told at once that somebody hides in that place: whoever asked for one place after the other would find them all. The site stands there as anywhere else, and his builder finds out when he begins (`isSomebodyHidden`).
    fn asksByWhatHeKnows(w: &W, player: Idx<Player>) -> bool {
        rules(w).known && w[player].m_playerType == PlayerType::PLAYER_HUMAN
    }
    /// For a person's question whether he may build
    pub(crate) fn hiddenOnes(w: &W, player: Idx<Player>) -> i32 {
        if Self::asksByWhatHeKnows(w, player) { Options::IGNORE_STEALTHED.0 } else { 0 }
    }
    /// On this site, on which work begins now, and in its way
    pub(crate) fn isSomebodyHidden(w: &Now, site: Obj) -> bool {
        let Some(player) = Object::getControllingPlayer(w, site).filter(|player| Self::asksByWhatHeKnows(w, *player)) else { return false };
        let (me, it) = (w[player].m_playerIndex, &w[site]);
        PartitionManager_iteratePotentialCollisions(w, it.getPosition(), &it.m_geometryInfo, it.getOrientation(), false).into_iter().any(|them| {
            let relation = Object::getPlayerIndex(w, them).map_or(Relationship::NEUTRAL, |his| w.the::<PlayerList>().getRelationship(me, his));
            let stays = relation == Relationship::ENEMIES || w[them].isDisabled() || Object::isKindOf(w, them, KindOfType::KINDOF_IMMOBILE);
            let ignored = [KindOfType::KINDOF_MINE, KindOfType::KINDOF_INERT];
            them != site && stays && Self::isUnknown(w, them, relation) && !Object::isAnyKindOf(w, them, KindOfMaskType::of(ignored))
        })
    }
    /// moveObjects will move objects that are owned by the player. It will also return false if the association with the object is enemy. (We can move neutral things)
    fn moveObjectsForConstruction(w: &mut Now, whatToBuild: ThingTemplateRef, pos: &Coord3D, angle: Real, playerToBuild: Idx<Player>) -> bool {
        let geometry = &rules(w).TheThingFactory[whatToBuild].m_geometryInfo;
        let gi = if geometry.m_type == GeometryType::GEOMETRY_BOX {
            geometry.clone()
        } else {
            GeometryInfo::new(GeometryType::GEOMETRY_BOX, false, 10.0, geometry.m_majorRadius, geometry.m_majorRadius)
        };
        let radius = WWMath::Sqrt(gi.m_majorRadius * gi.m_majorRadius + gi.m_minorRadius * gi.m_minorRadius) * 1.4; // Fudge the distance,
        let me = w[playerToBuild].m_playerIndex;
        let mut anyUnmovables = false;
        for them in PartitionManager_iteratePotentialCollisions(w, pos, &gi, angle, false) {
            // Whoever is removable just got destroyed, and won't actually be gone until the end of the frame.  jba.
            let others = [KindOfType::KINDOF_MINE, KindOfType::KINDOF_INERT, KindOfType::KINDOF_ALWAYS_SELECTABLE];
            if Object::isAnyKindOf(w, them, KindOfMaskType::of(others)) || Self::isRemovableForConstruction(w, them) {
                continue;
            }
            let relation = Object::getPlayerIndex(w, them).map_or(Relationship::NEUTRAL, |his| w.the::<PlayerList>().getRelationship(me, his));
            if Self::isUnknown(w, them, relation) && Self::asksByWhatHeKnows(w, playerToBuild) {
                continue;
            }
            let isEnemy = relation == Relationship::ENEMIES;
            let (false, Some(ai)) = (isEnemy, w[them].m_ai) else {
                anyUnmovables = true;
                continue;
            };
            // Pick a point outside of the construction and tell those fools to move there: an arbitrary direction, and between one half the diameter of the building (roughly) and 1.5 times the diameter of the building
            let variedRadius = w.real(0.5, 1.5) * radius;
            let dir = w.real(-PI, PI);
            let mut vec = Vector3 { X: variedRadius, Y: 0.0, Z: 0.0 };
            vec.Rotate_Z(dir);
            let destPos = Coord3D { x: pos.x + vec.X, y: pos.y + vec.Y, z: pos.z + vec.Z };
            // note that this is an extra-special case... even if the unit's mood is "sleep" it still needs to move here.
            let mut him = w.be(them);
            let ai = him.mine(ai);
            let order = AICommandParms::new(AICommandType::AICMD_MOVE_TO_POSITION_EVEN_IF_SLEEPING, CommandSourceType::CMD_FROM_AI);
            AIInterface::aiDoCommand(&mut him, ai, &AICommandParms { m_pos: destPos, ..order })
        }
        !anyUnmovables
    }

    // ---- may one?

    /// This method will check to make sure it is possible to build the requested unit.  The player must have satisfied the prereqs for 'whatToBuild'. This does NOT check available money (see canMakeUnit)
    pub fn isPossibleToMakeUnit(w: &Now, builder: Obj, whatToBuild: ThingTemplateRef) -> bool {
        // scan the command set, we must find whatToBuild as one of the "build" commands available in the command set.  We want to have all players run this logic on all their machines so that nobody can hack one game and
        // cheat to make stuff that they can't usually make
        let isIt = |button: &&CommandButton| {
            [GUICommandType::GUI_COMMAND_UNIT_BUILD, GUICommandType::GUI_COMMAND_DOZER_CONSTRUCT].contains(&button.m_command)
                && button.m_thingTemplate.is_some()
                && rules(w).isEquivalentTo(button.m_thingTemplate, whatToBuild)
        };
        // CommandButton::getThingTemplate: as the map has it
        let thing = buttonsOf(w, builder).filter(isIt).last().map(|button| rules(w).TheThingFactory.getFinalOverride(button.m_thingTemplate));
        thing.zip(Object::getControllingPlayer(w, builder)).is_some_and(|(thing, player)| Player::canBuild(w, player, thing))
    }
    /// This method will check to make sure it is possible to build the requested unit. and that the player has enough money for 'whatToBuild'
    pub fn canMakeUnit(w: &Now, builder: Option<Obj>, whatToBuild: ThingTemplateRef) -> CanMakeType {
        let Some((builder, player)) = builder.and_then(|builder| Some((builder, Object::getControllingPlayer(w, builder)?))) else {
            return CanMakeType::CANMAKE_NO_PREREQ;
        };
        let off = ObjectScriptStatusBit::OBJECT_STATUS_SCRIPT_DISABLED.0 | ObjectScriptStatusBit::OBJECT_STATUS_SCRIPT_UNPOWERED.0;
        if w[builder].m_scriptStatus as i32 & off != 0 {
            return CanMakeType::CANMAKE_FACTORY_IS_DISABLED;
        }
        // make sure we're not maxed out for this type of unit. isPossibleToMakeUnit() implicitly asks the same, so do this check first
        let isMaxedOut = !Player::canBuildMoreOfType(w, player, whatToBuild);
        if isMaxedOut && !RTS::GENERALS() {
            return CanMakeType::CANMAKE_MAXED_OUT_FOR_PLAYER;
        }
        if !Self::isPossibleToMakeUnit(w, builder, whatToBuild) {
            return CanMakeType::CANMAKE_NO_PREREQ;
        }
        if let Some(production) = ProductionUpdate::of(w, builder) {
            let can = ProductionUpdate::canQueueCreateUnit(w, production, whatToBuild);
            if can != CanMakeType::CANMAKE_OK {
                return can;
            }
        }
        match (Player::canAffordBuild(w, player, whatToBuild), isMaxedOut) {
            (false, _) => CanMakeType::CANMAKE_NO_MONEY,
            (_, true) => CanMakeType::CANMAKE_MAXED_OUT_FOR_PLAYER,
            _ => CanMakeType::CANMAKE_OK,
        }
    }

    /// Query if we can build at this location.  'builderObject' is used for queries that require a pathfind check and should be null if not required
    pub fn isLocationLegalToBuild(
        w: &W,
        worldPos: &Coord3D,
        build: ThingTemplateRef,
        angle: Real,
        options: i32,
        builderObject: Option<Obj>,
        player: Option<Idx<Player>>,
    ) -> LegalBuildCode {
        let has = |option: Options| options & option.0 != 0;
        let (template, global) = (&rules(w).TheThingFactory[build], &rules(w).TheGlobalData);
        // You just can't never build off the map, regardless of options.  jba.
        let extent = TerrainLogic_getMaximumPathfindExtent(w);
        if !extent.isInRegionNoZ(worldPos) {
            return LegalBuildCode::LBC_RESTRICTED_TERRAIN;
        }
        // This should be the first check, since returning other errors for shrouded areas could be used to game the system
        let whose = builderObject.and_then(|builder| Object::getPlayerIndex(w, builder));
        if has(Options::SHROUD_REVEALED)
            && whose.is_none_or(|player| PartitionManager_getShroudStatusForPlayer(w, player, worldPos) != CellShroudStatus::CELLSHROUD_CLEAR)
        {
            return LegalBuildCode::LBC_SHROUD;
        }
        // Ours. Who asks for enemies alone hears of nothing else.
        let owner = builderObject.and_then(|builder| Object::getControllingPlayer(w, builder)).or(player);
        if options != Options::NO_ENEMY_OBJECT_OVERLAP.0 && owner.is_some_and(|owner| isPlaceFull(w, owner, build, worldPos)) {
            return LegalBuildCode::LBC_PLACE_IS_FULL;
        }
        // Friendly objects should politely "move out of the way" when you build something where they're standing
        if has(Options::NO_OBJECT_OVERLAP) || has(Options::NO_ENEMY_OBJECT_OVERLAP) {
            // The first game asks for one thing after the other, and never for who is hidden.
            let options = match (RTS::GENERALS(), has(Options::NO_OBJECT_OVERLAP)) {
                (false, _) => options,
                (_, true) => Options::NO_OBJECT_OVERLAP.0,
                _ => Options::NO_ENEMY_OBJECT_OVERLAP.0,
            };
            let code = Self::isLocationClearOfObjects(w, worldPos, template, angle, builderObject, options, player);
            if code != LegalBuildCode::LBC_OK {
                return code;
            }
        }
        // special case for supply centers: can't build too close to supply sources
        let border = global.m_SupplyBuildBorder;
        if template.m_kindof.test(KindOfType::KINDOF_CANNOT_BUILD_NEAR_SUPPLIES) && border > 0.0 {
            let range = template.m_geometryInfo.m_boundingCircleRadius + border * 2.0;
            let isSource = |it: Obj| Object::isKindOf(w, it, KindOfType::KINDOF_SUPPLY_SOURCE);
            let near = iterateObjectsInRange(w, Around::Pos(*worldPos), range, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D, isSource);
            // The nearest one alone, as in the original
            let nearest = near.into_iter().fold(None, |best: Option<(Obj, Real)>, it| if best.is_none_or(|best| it.1 < best.1) { Some(it) } else { best });
            if let Some((source, _)) = nearest {
                let its = &w[source].m_geometryInfo;
                let its = GeometryInfo::new(its.m_type, its.m_isSmall, its.m_height, its.m_majorRadius + border, its.m_minorRadius + border);
                if PartitionManager_geomCollidesWithGeom(
                    w,
                    worldPos,
                    &template.m_geometryInfo,
                    angle,
                    w[source].getPosition(),
                    &its,
                    w[source].getOrientation(),
                ) {
                    return LegalBuildCode::LBC_TOO_CLOSE_TO_SUPPLIES;
                }
            }
        }
        // if clear path is requested check to see if the builder object can get there (unless it's a structure)
        if has(Options::CLEAR_PATH)
            && let Some(builder) = builderObject.filter(|builder| RTS::GENERALS() || !Object::isKindOf(w, *builder, KindOfType::KINDOF_IMMOBILE))
        {
            // if there is no AI interface for this object, it cannot possible pass a clear path check since it will never be able to move there
            if w[builder].m_ai.is_none() || !Pathfinder_isQuickPathAvailable(w, builder, worldPos) {
                return LegalBuildCode::LBC_NO_CLEAR_PATH;
            }
            // Closed faults: whoever stands there himself must be able to come out from under the building, and whoever stands below another one that has just been begun could build in any place, also in one that he cannot reach.
            if w.isOptimized()
                && (Pathfinder_isCutOff(w, builder, worldPos) || matches!(wayOutOfSite(w, builder, worldPos, &template.m_geometryInfo, angle), WayOut::BoxedIn))
            {
                return LegalBuildCode::LBC_NO_CLEAR_PATH;
            }
        }
        if has(Options::TERRAIN_RESTRICTIONS) {
            // we're on a bridge.   This is somewhat restricted.
            if TerrainLogic_getLayerForDestination(w, worldPos) != PathfindLayerEnum::LAYER_GROUND {
                return LegalBuildCode::LBC_RESTRICTED_TERRAIN;
            }
            // check the footprint of where the structure would go to be clear of any non-buildable tiles and to make sure it's "flat" enough: quick check at triple res., then careful check at full res.
            for resolution in [3.0 * MAP_XY_FACTOR, MAP_XY_FACTOR] {
                match Self::heightsOfFootprint(w, template, angle, worldPos, resolution) {
                    None => return LegalBuildCode::LBC_RESTRICTED_TERRAIN,
                    Some((lo, hi)) if hi - lo > global.m_allowedHeightVariationForBuilding => return LegalBuildCode::LBC_NOT_FLAT_ENOUGH,
                    _ => {}
                }
            }
        }
        LegalBuildCode::LBC_OK
    }

    /// iterateFootprint with checkSampleBuildLocation: the lowest and the highest place below it, or nothing when one of them forbids to build.
    fn heightsOfFootprint(w: &W, build: &ThingTemplate, angle: Real, worldPos: &Coord3D, resolution: Real) -> Option<(Real, Real)> {
        let geometry = &build.m_geometryInfo;
        let extent = TerrainLogic_getExtent(w);
        // The original begins with the ends of the map's extent.
        let (mut lo, mut hi) = (extent.hi.z, extent.lo.z);
        let mut transform = Matrix3D::default();
        transform.Make_Identity();
        transform.Adjust_Translation(&vector(worldPos));
        transform.Rotate_Z(angle);
        let isBox = geometry.m_type == GeometryType::GEOMETRY_BOX;
        let (halfHeight, halfWidth) =
            if isBox { (geometry.m_minorRadius, geometry.m_majorRadius) } else { (geometry.m_boundingCircleRadius, geometry.m_boundingCircleRadius) };
        let edge = rules(w).TheGlobalData.m_MinDistFromEdgeOfMapForBuild;
        // The walk goes one sample resolution over the edge and is snapped back to it, so that the edge itself is sampled too
        let along = |half: Real| {
            let mut at = -half;
            std::iter::from_fn(move || {
                let is = (at < half + resolution).then_some(if at > half { half } else { at });
                at = is.unwrap_or(at) + resolution;
                is
            })
        };
        for y in along(halfHeight) {
            for x in along(halfWidth) {
                let v = Matrix3D::Transform_Vector(&transform, &Vector3 { X: x, Y: y, Z: 0.0 });
                // for circular geometries we must actually be within the circle
                if !isBox && (Coord2D { x: v.X - worldPos.x, y: v.Y - worldPos.y }).length() > halfWidth {
                    continue;
                }
                let sample = Coord3D { x: v.X, y: v.Y, z: getGroundHeight(w, v.X, v.Y) };
                let forbidden = [PathfindCell_CellType::CELL_WATER, PathfindCell_CellType::CELL_CLIFF, PathfindCell_CellType::CELL_IMPASSABLE];
                if Pathfinder_getCellType(w, PathfindLayerEnum::LAYER_GROUND, &sample).is_none_or(|cell| forbidden.contains(&cell)) {
                    return None;
                }
                lo = if sample.z < lo { sample.z } else { lo };
                hi = if sample.z > hi { sample.z } else { hi };
                // too close to edge of map?
                if edge > 0.0
                    && (sample.x < extent.lo.x + edge || sample.x > extent.hi.x - edge || sample.y < extent.lo.y + edge || sample.y > extent.hi.y - edge)
                {
                    return None;
                }
            }
        }
        Some((lo, hi))
    }

    /// Check for objects preventing building at this location.
    fn isLocationClearOfObjects(
        w: &W,
        worldPos: &Coord3D,
        build: &ThingTemplate,
        angle: Real,
        builderObject: Option<Obj>,
        options: i32,
        player: Option<Idx<Player>>,
    ) -> LegalBuildCode {
        const IN_THE_WAY: LegalBuildCode = LegalBuildCode::LBC_OBJECTS_IN_THE_WAY;
        let has = |option: Options| options & option.0 != 0;
        let onlyCheckEnemies = options == Options::NO_ENEMY_OBJECT_OVERLAP.0;
        let relationTo = |them: Obj| builderObject.map_or(Relationship::NEUTRAL, |builder| Object::getRelationship(w, builder, them));
        // Kris: If the object is stealthed and we can't see it, pretend we can build there.
        let isHidden = |them: Obj, rel: Relationship| has(Options::IGNORE_STEALTHED) && Self::isUnknown(w, them, rel);

        if Self::hasJustBegun(w, worldPos, build, angle) {
            return IN_THE_WAY;
        }
        for them in PartitionManager_iteratePotentialCollisions(w, worldPos, &build.m_geometryInfo, angle, false) {
            let rel = relationTo(them);
            let mut failure = IN_THE_WAY;
            if isHidden(them, rel) {
                if !has(Options::FAIL_STEALTHED_WITHOUT_FEEDBACK) {
                    continue;
                }
                failure = LegalBuildCode::LBC_GENERIC_FAILURE // We want to fail now but without feedback
            }
            // Prevent busy units (black lotus hacking from being moved by trying to place a building -- exploit).
            let isBusy = || w[them].m_ai.is_some_and(|ai| w[ai].isInState(AIStateType::AI_BUSY));
            if !RTS::GENERALS() && rel == Relationship::ALLIES && (w[them].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_USING_ABILITY) || isBusy()) {
                return IN_THE_WAY;
            }
            // ignore any kind of class of objects that we will "remove" for building, mines, since you can build on them, and inert things: ie, radiation fields, pings, and projectile streams (!)...
            let ignored = [KindOfType::KINDOF_MINE, KindOfType::KINDOF_INERT];
            // Repaired: a building that is begun and cancelled takes a crate away from whoever is on his way to it.
            if w.isOptimized() && isPrize(w, them) {
                return IN_THE_WAY;
            }
            if Self::isRemovableForConstruction(w, them) || Object::isAnyKindOf(w, them, KindOfMaskType::of(ignored)) {
                continue;
            }
            // an immobile object may obstruct our building depending on flags.
            if Object::isKindOf(w, them, KindOfType::KINDOF_IMMOBILE) {
                if onlyCheckEnemies && builderObject.is_some() && rel != Relationship::ENEMIES {
                    continue;
                }
                return failure;
            }
            // Kris: If object is disabled, it can't move out of the way, thus you can't build there. And we can't build on an enemy of the builder object
            if !RTS::GENERALS() && w[them].isDisabled() || rel == Relationship::ENEMIES {
                return failure;
            }
        }
        if onlyCheckEnemies {
            return LegalBuildCode::LBC_OK;
        }

        // Check for overlapping exit areas.
        let mine = &build.m_geometryInfo;
        let range = 2.0 * (mine.m_majorRadius + mine.m_minorRadius);
        let (mut myExitWidth, mut myExtraWidth) = (build.m_factoryExitWidth, build.m_factoryExtraBibWidth);
        // Skirmish ai adds a little extra around the edges so it doesn't build itself into a corner.
        if player.is_some_and(|player| w[player].m_isSkirmishAI) && myExtraWidth < 3.0 * PATHFIND_CELL_SIZE_F {
            myExtraWidth = 3.0 * PATHFIND_CELL_SIZE_F;
            myExitWidth = if myExitWidth > myExtraWidth { myExitWidth - myExtraWidth } else { 0.0 }
        }
        let bounds = |shape: &GeometryInfo, extra: Real, extraOfMinor: Real| {
            if shape.m_type == GeometryType::GEOMETRY_BOX {
                GeometryInfo::new(GeometryType::GEOMETRY_BOX, shape.m_isSmall, shape.m_height, shape.m_majorRadius + extra, shape.m_minorRadius + extraOfMinor)
            } else {
                let radius = shape.m_majorRadius + extra;
                GeometryInfo::new(GeometryType::GEOMETRY_BOX, false, 40.0, radius, radius)
            }
        };
        // The place in front of a factory's door
        let exit = |shape: &GeometryInfo, width: Real| {
            let minor = if shape.m_type == GeometryType::GEOMETRY_BOX { shape.m_minorRadius } else { shape.m_majorRadius };
            GeometryInfo::new(shape.m_type, shape.m_isSmall, shape.m_height, width / 2.0, minor)
        };
        let exitAt = |pos: &Coord3D, angle: Real, shape: &GeometryInfo, width: Real| {
            let offset = shape.m_majorRadius + width / 2.0;
            Coord3D { x: pos.x + WWMath::Cos(angle) * offset, y: pos.y + WWMath::Sin(angle) * offset, z: pos.z }
        };
        let (myBounds, myGeom, myExitPos) = (bounds(mine, myExtraWidth, myExtraWidth), exit(mine, myExitWidth), exitAt(worldPos, angle, mine, myExitWidth));
        let isStructure = |it: Obj| Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE);
        for (them, _) in iterateObjectsInRange(w, Around::Pos(*worldPos), range, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D, isStructure) {
            if isHidden(them, relationTo(them)) || Self::isRemovableForConstruction(w, them) {
                continue;
            }
            let (his, at, turn) = (&w[them].m_geometryInfo, w[them].getPosition(), w[them].getOrientation());
            let template = Object::getTemplate(w, them);
            let (hisExitWidth, hisExtraWidth) = (template.m_factoryExitWidth, template.m_factoryExtraBibWidth);
            // a fault of the C++: myExtraWidth, and not hisExtraWidth
            let hisBounds = bounds(his, hisExtraWidth, myExtraWidth);
            let collides = |pos: &Coord3D, geom: &GeometryInfo, mine: &Coord3D, myGeom: &GeometryInfo| {
                PartitionManager_geomCollidesWithGeom(w, pos, geom, turn, mine, myGeom, angle)
            };
            if collides(at, &hisBounds, worldPos, &myBounds) {
                return IN_THE_WAY;
            }
            let (checkMyExit, checkHisExit) = (myExitWidth > 0.0, hisExitWidth > 0.0);
            // an immobile object will obstruct our building no matter what team it's on
            if !(checkMyExit || checkHisExit) || !Object::isKindOf(w, them, KindOfType::KINDOF_IMMOBILE) {
                continue;
            }
            let (hisGeom, hisExitPos) = (exit(his, hisExitWidth), exitAt(at, turn, his, hisExitWidth));
            // my exit rectangle and his geom info, his exit rectangle with my geom info, both exit rectangles together
            if checkMyExit && collides(at, &hisBounds, &myExitPos, &myGeom)
                || checkHisExit && collides(&hisExitPos, &hisGeom, worldPos, &myBounds)
                || checkMyExit && checkHisExit && collides(&hisExitPos, &hisGeom, &myExitPos, &myGeom)
            {
                return IN_THE_WAY;
            }
        }
        LegalBuildCode::LBC_OK
    }

    /// Places for walls and the like from 'start' to 'end', one beside the other: the first one always, and then as long as one may build.
    pub fn buildObjectLineNow(w: &mut Now, constructor: Obj, what: ThingTemplateRef, start: &Coord3D, end: &Coord3D, angle: Real, owningPlayer: Idx<Player>) {
        let size = rules(w).TheThingFactory[what].m_geometryInfo.m_majorRadius * 2.0;
        let mut v = Coord3D { x: end.x - start.x, y: end.y - start.y, z: 0.0 };
        let needed = REAL_TO_INT(v.length() / size) + 1;
        v.normalize();
        let options =
            Options::USE_QUICK_PATHFIND.0 | Options::TERRAIN_RESTRICTIONS.0 | Options::CLEAR_PATH.0 | Options::NO_OBJECT_OVERLAP.0 | Options::SHROUD_REVEALED.0;
        let options = options | Self::hiddenOnes(w, owningPlayer);
        let mut places = vec![*start];
        for i in 1..needed.min(rules(w).TheGlobalData.m_maxLineBuildObjects) {
            let far = size * i as Real;
            let (x, y) = (v.x * far + start.x, v.y * far + start.y);
            let pos = Coord3D { x, y, z: getGroundHeight(w, x, y) };
            // check for a legal position to be at and stop the tiling process if that becomes broken
            if Self::isLocationLegalToBuild(w, &pos, what, angle, options, Some(constructor), None) != LegalBuildCode::LBC_OK {
                break;
            }
            places.push(pos)
        }
        for pos in places {
            Self::buildObjectNow(w, Some(constructor), what, &pos, angle, owningPlayer);
        }
    }
}
/// Object::getCommandSetString: what an upgrade has made of it, or else what it has from its template
pub fn getCommandSetString<'a>(w: &'a Now, object: Obj) -> &'a AsciiString {
    let own = w[object].m_more.map(|more| &w[more].m_commandSetStringOverride);
    own.filter(|set| !set.is_empty()).unwrap_or(&rules(w).TheThingFactory[w[object].m_template].m_commandSetString)
}
/// The buttons that a player sees when he has selected it
pub fn buttonsOf<'a>(w: &Now<'a>, object: Obj) -> impl Iterator<Item = &'a CommandButton> {
    let rules = rules(w);
    commandsOf(w, getCommandSetString(w, object)).into_iter().filter(|button| button.is_some()).map(|button| rules.commandButton(button))
}
/// Object::canProduceUpgrade: We need to have the button to make the upgrade. In the first game one that only needs the upgrade, as that for another weapon, is none.
pub fn canProduceUpgrade(w: &Now, object: Obj, upgrade: UpgradeTemplateRef) -> bool {
    let makes = [GUICommandType::GUI_COMMAND_PLAYER_UPGRADE, GUICommandType::GUI_COMMAND_OBJECT_UPGRADE];
    let isIt = |button: &CommandButton| button.m_upgradeTemplate == upgrade && (!RTS::GENERALS() || makes.contains(&button.m_command));
    !isUpgradeForbidden(w, object, upgrade) && buttonsOf(w, object).any(isIt)
}
/// The width of a square of the map
const MAP_XY_FACTOR: Real = 10.0;
/// A scaffold around it, and somebody is at work
pub fn beingBuilt() -> ModelConditionFlags {
    ModelConditionFlags::of([ModelConditionFlagType::MODELCONDITION_PARTIALLY_CONSTRUCTED, ModelConditionFlagType::MODELCONDITION_ACTIVELY_BEING_CONSTRUCTED])
}

use bitflags::ModelConditionFlags;
