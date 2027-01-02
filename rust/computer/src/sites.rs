//! Not in the original: where a computer player of the level Brutal builds, who works there, and what becomes of its workers when an enemy comes.

use crate::aiskirmishplayer::{Approach, approachTo};
use crate::brutal::{isGathering_, within};
use crate::many::holdsMen;
use crate::troops::{healthOf, within2D};
use crate::worth::{Fighter, fighter, isSoldierKind};
use crate::*;
use economy::{BuildAssistant, workOf};
use math::basetype::PI;
use math::trig::{Cos, Sin, Sqrt};
use members::members;

/// Supplies that are worth a supply center
const WORTH_A_BASE: i32 = 6000;

/// Whoever stands near it heals, and shoots faster.
fn helpsOthers(w: &W, thing: ThingTemplateRef) -> bool {
    rules(w).thing(thing).m_behaviorModuleInfo.iter().any(|module| rules(w).moduleDatas.find::<PropagandaTowerBehaviorModuleData>(module.data).is_some())
}

#[members(Builds)]
impl AISkirmishPlayer {
    /// What stands and belongs to it, also what is being built
    pub(crate) fn buildings(w: &W, player: Idx<Player>) -> Vec<Obj> {
        let isOne = |it: &Obj| {
            !Object::isKindOf(w, *it, KindOfType::KINDOF_REBUILD_HOLE)
                && !w[*it].isEffectivelyDead()
                && !hasStatus(w, *it, ObjectStatusTypes::OBJECT_STATUS_SOLD)
        };
        Player::structures(w, player).filter(isOne).collect()
    }
    /// What of this kind one of its dozers has a button for, and may be built, and what it costs
    fn buildable(w: &Now, this: Idx<AISkirmishPlayer>, kind: KindOfType) -> Option<ThingTemplateRef> {
        let player = w[this].m_player;
        let dozer = Player::workers(w, player).find(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_DOZER))?;
        let can = |thing: &ThingTemplateRef| {
            let template = rules(w).thing(*thing);
            template.isKindOf(kind)
                && !template.isKindOf(KindOfType::KINDOF_FS_FAKE)
                && BuildAssistant::isPossibleToMakeUnit(w, dozer, *thing)
                && Player::canBuildMoreOfType(w, player, *thing)
        };
        let all: Vec<ThingTemplateRef> =
            economy::buttonsOf(w, dozer).map(|button| button.m_thingTemplate).filter(|thing| thing.is_some()).filter(can).collect();
        if kind == KindOfType::KINDOF_FS_BASE_DEFENSE { Self::bestGuard(w, this, &all) } else { all.first().copied() }
    }
    /// Of what defends a base: the best against those whom it knows
    fn bestGuard(w: &Now, this: Idx<AISkirmishPlayer>, all: &[ThingTemplateRef]) -> Option<ThingTemplateRef> {
        let others = Self::opponents(w, this, &[]);
        let place = Self::lessGuarded(w, this);
        let (guns, towers) = Self::buildings(w, w[this].m_player)
            .into_iter()
            .filter(|it| within2D(w[*it].getPosition(), &place, 300.0) && Object::isKindOf(w, *it, KindOfType::KINDOF_FS_BASE_DEFENSE))
            .fold((0, 0), |(guns, towers), it| if helpsOthers(w, w[it].m_template) { (guns, towers + 1) } else { (guns + 1, towers) });
        let houses = if isManyPlayers(w) { ways::MANY_HOUSES() } else { 0.0 };
        let riders = if houses > 0.0 { Self::whoSitsInHouses(w, this) } else { Vec::new() };
        let worth = |thing: &ThingTemplateRef| {
            let holdsMen = holdsMen(w, *thing);
            // A house out of which soldiers shoot is as good as these, and they live ten times as long in there.
            if holdsMen && !riders.is_empty() {
                let inside = |it: &Fighter| others.iter().map(|(other, cost)| it.against(w, other) * cost).sum::<Real>();
                return houses * riders.iter().map(inside).fold(0.0, |most: Real, it| if it > most { it } else { most });
            }
            if helpsOthers(w, *thing) {
                return if guns > 0 && towers == 0 { ways::TOWER() * others.iter().map(|(_, cost)| cost).sum::<Real>() } else { 0.0 };
            }
            let it = fighter(w, *thing);
            let fight = others.iter().map(|(other, cost)| it.against(w, other) * cost).sum::<Real>();
            // Once it has been hit by somebody whom nobody saw, one that finds the hidden is worth more.
            let finds = rules(w).thing(*thing).m_behaviorModuleInfo.iter().any(|module| module.first == "StealthDetectorUpdate");
            let fight = if finds && w[this].m_brutal.m_isHitByHidden { fight * 2.0 } else { fight };
            // A house out of which men shoot holds what no man on foot holds, and men who shoot far are what it has.
            let fight = if holdsMen && ways::HOUSES() > 0.0 { fight * ways::HOUSES() } else { fight };
            // What shoots by somebody who comes out of it has no weapon of its own.
            if it.isArmed() { fight } else { 0.5 * others.iter().map(|(_, cost)| cost).sum::<Real>() }
        };
        let scores: Vec<(ThingTemplateRef, Real)> = all.iter().map(|thing| (*thing, worth(thing))).collect();
        scores.into_iter().fold(None::<(ThingTemplateRef, Real)>, |best, it| if best.is_none_or(|best| it.1 > best.1) { Some(it) } else { best }).map(|it| it.0)
    }
    /// One of its dozers begins it now. False: none has time, or there is no room.
    fn build(w: &mut Now, this: Idx<AISkirmishPlayer>, thing: ThingTemplateRef, kind: KindOfType) -> bool {
        let (ai, player) = (this.up::<AIPlayer>(), w[this].m_player);
        let name = rules(w).thing(thing).m_nameString.clone();
        if kind == KindOfType::KINDOF_FS_SUPPLY_CENTER {
            let Some(at) = Self::placeForSupplies(w, this, thing) else { return false };
            let angle = rules(w).thing(thing).m_placementViewAngle;
            AIPlayer::addToPriorityBuildList(w, ai, &name, &at, angle);
            return Self::beginFirst(w, this, thing);
        }
        // Where its files mean it to stand, or else somewhere around
        let isFree = |info: &BuildListInfo| info.m_templateName == name && info.m_objectID == ObjectID::INVALID_ID && !info.m_priorityBuild;
        let angle = rules(w).thing(thing).m_placementViewAngle;
        if let Some(i) = w[player].m_pBuildList.iter().position(isFree) {
            let info = w[player].m_pBuildList[i].clone();
            if Self::isQuiet(w, this, &info.m_location) && isLegal(w, player, thing, &info.m_location, info.m_angle, FREE_AND_REACHABLE) {
                return AIPlayer::buildStructureWithDozer(w, ai, thing, i).is_some();
            }
        }
        let Some(at) = Self::placeFor(w, this, thing, kind, angle) else { return false };
        AIPlayer::addToPriorityBuildList(w, ai, &name, &at, angle);
        Self::beginFirst(w, this, thing)
    }
    /// Beside the nearest supplies that nobody has taken and that lie nearer to it than to any enemy. Where they lie a map shows to everybody.
    fn placeForSupplies(w: &Now, this: Idx<AISkirmishPlayer>, thing: ThingTemplateRef) -> Option<Coord3D> {
        let (player, base) = (w[this].m_player, w[this].m_baseCenter);
        let isMine = |it| Object::getControllingPlayer(w, it) == Some(player);
        let isOne = |it: &Obj| {
            Self::suppliesAt(w, this, *it).is_some_and(|cash| cash >= WORTH_A_BASE)
                && findCloseBy(w, *it, KindOfType::KINDOF_FS_SUPPLY_CENTER, isMine).is_none()
        };
        let mut all: Vec<(Real, Coord3D)> =
            allLike(w, isWarehouse).into_iter().filter(isOne).map(|it| *w[it].getPosition()).map(|at| (distSqr(&at, &base), at)).collect();
        all.sort_by(|a, b| a.0.total_cmp(&b.0));
        let angle = rules(w).thing(thing).m_placementViewAngle;
        for (far, at) in all {
            let isTheirs = |enemy: Coord3D| distSqr(&enemy, &at) * ways::FAR_FIELD() * ways::FAR_FIELD() < far || within2D(&enemy, &at, 400.0);
            if Self::nearestEnemy(w, this, &at).is_some_and(isTheirs) || Self::mightAround(w, this, &at, 400.0) > 0.0 {
                continue;
            }
            let location = towards(&at, &base, 30.0);
            let isGood = |w: &W, pos: &Coord3D| isLegal(w, player, thing, pos, angle, FREE_AND_REACHABLE);
            let place = if isGood(w, &location) { Some(location) } else { wiggle(w, &location, 2.0 * SUPPLY_CENTER_CLOSE_DIST, false, true, isGood) };
            if place.is_some() {
                return place.map(|at| Coord3D { z: 0.0, ..at });
            }
        }
        None
    }
    /// What has just been put in front of the list. If no dozer takes it, it goes again.
    fn beginFirst(w: &mut Now, this: Idx<AISkirmishPlayer>, thing: ThingTemplateRef) -> bool {
        let player = w[this].m_player;
        let hasBegun = AIPlayer::buildStructureWithDozer(w, this.up(), thing, 0).is_some();
        if !hasBegun {
            w[player].m_pBuildList.remove(0);
        }
        hasBegun
    }
    /// What defends stands where enemies come from, all else around the middle.
    fn placeFor(w: &mut Now, this: Idx<AISkirmishPlayer>, thing: ThingTemplateRef, kind: KindOfType, angle: Real) -> Option<Coord3D> {
        const TRIES: i32 = 24;
        let (player, base, radius) = (w[this].m_player, w[this].m_baseCenter, w[this].m_baseRadius);
        let radius = if radius > 200.0 { radius } else { 200.0 };
        let front = (kind == KindOfType::KINDOF_FS_BASE_DEFENSE).then(|| Self::lessGuarded(w, this));
        for i in 0..TRIES {
            let share = i as Real / TRIES as Real;
            let (middle, far) = match front {
                Some(front) => (front, 10.0 + 220.0 * share),
                None => (base, 60.0 + 1.5 * radius * share),
            };
            let direction = w.real(0.0, 2.0 * PI);
            let at = Coord3D { x: middle.x + far * Cos(direction), y: middle.y + far * Sin(direction), z: 0.0 };
            if isLegal(w, player, thing, &at, angle, FREE_AND_REACHABLE) && Self::isQuiet(w, this, &at) {
                return Some(at);
            }
        }
        None
    }
    /// One of its dozers has nothing to do, or something that can wait.
    pub(crate) fn hasFreeDozer(w: &W, this: Idx<AISkirmishPlayer>) -> bool {
        let isFree = |it: Obj| workOf(w, it).is_some_and(|work| !work.isTaskPending(DozerTask::DOZER_TASK_BUILD)) && !isGathering_(w, it);
        Player::workers(w, w[this].m_player).any(|it| Object::isKindOf(w, it, KindOfType::KINDOF_DOZER) && !w[it].isEffectivelyDead() && isFree(it))
    }
    /// Nobody who fights is known to be near.
    fn isQuiet(w: &W, this: Idx<AISkirmishPlayer>, at: &Coord3D) -> bool {
        Self::mightAround(w, this, at, 450.0) == 0.0
    }
    /// Who builds or gathers and sees an enemy near goes where none is, and comes back when it is quiet there.
    fn saveWorkers(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let player = w[this].m_player;
        let works = bitflags::KindOfMaskType::of([KindOfType::KINDOF_DOZER, KindOfType::KINDOF_HARVESTER]);
        let workers: Vec<Obj> = Player::objects(w, player)
            .filter(|it| Object::isAnyKindOf(w, *it, works) && !w[*it].isEffectivelyDead() && w[*it].m_containedBy.is_none())
            .collect();
        let mut hidden = std::mem::take(&mut w[this].m_brutal.m_hidden);
        // The building that is farthest from everybody whom it knows
        let fighters: Vec<Coord3D> = {
            let (now, long) = (w.getFrame(), seconds(w, 10) as u32);
            w[this].m_brutal.m_known.iter().filter(|it| isSoldierKind(rules(w).thing(it.m_thing)) && it.m_frame + long > now).map(|it| it.m_pos).collect()
        };
        let nearest = |at: &Coord3D| fighters.iter().map(|it| distSqr(it, at)).fold(1.0e12, |least: Real, it| if it < least { it } else { least });
        let places = Self::buildings(w, player).into_iter().map(|it| *w[it].getPosition()).map(|at| (nearest(&at), at));
        let refuge = places.fold(None::<(Real, Coord3D)>, |best, it| if best.is_none_or(|best| it.0 > best.0) { Some(it) } else { best });
        for it in workers {
            let (id, at) = (w.getID(it), *w[it].getPosition());
            let near = nearest(&at);
            let isHidden = hidden.contains(&id);
            if !isHidden && near < ways::FLEE() * ways::FLEE() {
                if let Some((far, to)) = refuge.filter(|(far, _)| *far > near) {
                    let _ = far;
                    hidden.push(id);
                    moveTo(w, it, &to)
                }
            } else if isHidden && near > 500.0 * 500.0 {
                hidden.retain(|other| *other != id);
                // Who gathers looks for supplies again by himself. A dozer is sent by who looks after the sites.
                if let Some(truck) = Object::getSupplyTruckAI(w, it)
                    .filter(|truck| SupplyTruckInterface::isForcedIntoWantingState(w, *truck) || !Object::isKindOf(w, it, KindOfType::KINDOF_DOZER))
                {
                    SupplyTruckInterface::setForceWantingState(w, truck, true)
                }
            }
        }
        hidden.retain(|id| w.findObjectByID(*id).is_some());
        w[this].m_brutal.m_hidden = hidden
    }
    /// Where its guns stand: on the ways by which one comes to its base, so near to each other that they help each other, and at each place with supplies outside of it. The place with the fewest
    fn lessGuarded(w: &W, this: Idx<AISkirmishPlayer>) -> Coord3D {
        let (base, radius) = (w[this].m_baseCenter, within(w[this].m_baseRadius, 150.0, 400.0));
        let standing = Self::buildings(w, w[this].m_player);
        let guns = |at: &Coord3D| {
            standing
                .iter()
                .filter(|it| Object::isKindOf(w, **it, KindOfType::KINDOF_FS_BASE_DEFENSE) && distSqr(w[**it].getPosition(), at) < 220.0 * 220.0)
                .count()
        };
        let mut ways: Vec<Coord3D> = vec![Self::frontOf(w, this)];
        for approach in [Approach::Center, Approach::Flank, Approach::Backdoor] {
            if let Some(there) = approachTo(w, this.up(), approach) {
                let far = Sqrt(distSqr(&there, &base));
                let at = towards(&base, &there, ways::RING() * radius);
                if far > 1.0 && !ways.iter().any(|other| distSqr(other, &at) < 150.0 * 150.0) {
                    ways.push(Coord3D { z: 0.0, ..at })
                }
            }
        }
        let centers = standing.iter().filter(|it| Object::isKindOf(w, **it, KindOfType::KINDOF_FS_SUPPLY_CENTER)).map(|it| *w[*it].getPosition());
        let outside = centers.filter(|at| distSqr(at, &base) > radius * radius);
        // The first of equals: the front before the others.
        let all = ways.iter().map(|at| (2 * guns(at), *at)).chain(outside.map(|at| (3 * guns(&at) + 1, at)));
        all.fold((usize::MAX, base), |best, it| if it.0 < best.0 { it } else { best }).1
    }
    /// A building that is begun and that nobody works at gets a dozer again. What has gone leaves its place on the list.
    fn lookAfterSites(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let (ai, player) = (this.up::<AIPlayer>(), w[this].m_player);
        for i in (0..w[player].m_pBuildList.len()).rev() {
            let bldg = AIPlayer::lookAfter(w, ai, i);
            if let Some(bldg) = bldg.filter(|it| hasStatus(w, *it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)) {
                let builder =
                    w.findObjectByID(w[bldg].m_builderID).filter(|it| workOf(w, *it).is_some_and(|work| work.isTaskPending(DozerTask::DOZER_TASK_BUILD)));
                let at = *w[bldg].getPosition();
                if builder.is_none() && Self::isQuiet(w, this, &at) {
                    if let Some(dozer) = AIPlayer::findDozer(w, ai, &at) {
                        orderTo(w, dozer, AICommandType::AICMD_RESUME_CONSTRUCTION, bldg, CommandSourceType::CMD_FROM_AI)
                    }
                }
            }
            // What growth.rs wants finds a dozer by itself.
            let isLeft = w[player].m_pBuildList[i].m_priorityBuild && w[player].m_pBuildList[i].m_objectID == ObjectID::INVALID_ID;
            if isLeft && !Self::buildsOn(w) {
                w[player].m_pBuildList.remove(i);
            }
        }
        Self::mendBuildings(w, this)
    }
    /// A dozer who has nothing to do makes whole what is hurt: its guns first, and the others by what they have lost. It costs nothing but his time.
    fn mendBuildings(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let player = w[this].m_player;
        let isFree = |it: &Obj| {
            Object::isKindOf(w, *it, KindOfType::KINDOF_DOZER)
                && !w[*it].isEffectivelyDead()
                && isIdle(w, *it)
                && !isGathering_(w, *it)
                && !w[this].m_brutal.m_hidden.contains(&w.getID(*it))
        };
        let dozers: Vec<Obj> = Player::objects(w, player).filter(isFree).collect();
        for dozer in dozers {
            let from = *w[dozer].getPosition();
            let worth = |it: Obj| {
                let lost = 1.0 - healthOf(w, it);
                let isGun = Object::isKindOf(w, it, KindOfType::KINDOF_FS_BASE_DEFENSE);
                let isHurt = lost > 0.1 && !hasStatus(w, it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
                let isSafe = Self::mightAround(w, this, w[it].getPosition(), 300.0) == 0.0;
                (isHurt && isSafe).then(|| lost * if isGun { 3.0 } else { 1.0 } / (500.0 + Sqrt(distSqr(w[it].getPosition(), &from))))
            };
            let all = Self::buildings(w, player).into_iter().filter_map(|it| Some((worth(it)?, it)));
            let most = all.fold(None::<(Real, Obj)>, |best, it| if best.is_none_or(|best| it.0 > best.0) { Some(it) } else { best });
            if let Some((_, building)) = most {
                orderTo(w, dozer, AICommandType::AICMD_REPAIR, building, CommandSourceType::CMD_FROM_AI)
            }
        }
    }
}
