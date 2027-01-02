//! Not in the original: how a computer player of the level Brutal leads its soldiers. They gather in front of the base until they are stronger than what is known to stand on their way, and set out together; the first wait for the last. Who meets a
//! stronger one comes home, and who has won goes on to the next building. What is badly hurt and dear goes home to be repaired. One soldier goes out to look.

use crate::brutal::{costOf, within};
use crate::known::{isKnownAs, isSeen};
use crate::many::seatsIn;
use crate::worth::{fighter, isSoldierKind};
use crate::*;
use math::trig::Sqrt;
use members::members;
use text::AsciiString;

/// Who stands so near to each other fights together.
const TOGETHER: Real = 350.0;
const CAPTURE: SpecialPowerType = SpecialPowerType::SPECIAL_INFANTRY_CAPTURE_BUILDING;
/// So many seconds somebody may take to capture something, and one more for each so far that he has to go
const CAPTOR_NEEDS: Real = 90.0;
const CAPTOR_COMES: Real = 10.0;
/// Who has been seen so many seconds ago is still there.
pub(crate) const STILL_THERE: i32 = 8;

pub(crate) fn within2D(a: &Coord3D, b: &Coord3D, far: Real) -> bool {
    distSqr(a, b) < far * far
}
pub(crate) fn healthOf(w: &W, obj: Obj) -> Real {
    Object::getActiveBody(w, obj).map_or(1.0, |body| w[body].m_currentHealth / w[body].m_maxHealth)
}
/// What a soldier counts in a fight: who is hurt still shoots.
pub(crate) fn mightOf(w: &W, obj: Obj) -> Real {
    let cost = if ways::RIDE() > 0.0 { AISkirmishPlayer::costWithCrew(w, obj) } else { costOf(w, obj) };
    cost * (0.3 + 0.7 * healthOf(w, obj))
}
pub(crate) fn attackMove(w: &mut Now, soldiers: &[Obj], to: &Coord3D) {
    if !soldiers.is_empty() {
        AIGroup_groupAttackMoveToPosition(w, soldiers, to, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI)
    }
}
/// Told by a computer to go while he is at something, somebody goes for twenty seconds at most and then goes on with what he was at, as in the original. So who is to go home has to leave that first.
pub(crate) fn goTo(w: &mut Now, soldiers: &[Obj], to: &Coord3D) {
    if ways::LEAVES() > 0.0 {
        leaveFor(w, soldiers, to)
    } else if !soldiers.is_empty() {
        AIGroup_groupMoveToPosition(w, soldiers, to, false, CommandSourceType::CMD_FROM_AI)
    }
}
/// They leave what they are at, and go.
pub(crate) fn leaveFor(w: &mut Now, soldiers: &[Obj], to: &Coord3D) {
    if !soldiers.is_empty() {
        AIGroup_groupIdle(w, soldiers, CommandSourceType::CMD_FROM_AI);
        AIGroup_groupMoveToPosition(w, soldiers, to, false, CommandSourceType::CMD_FROM_AI)
    }
}

#[members(Leads)]
impl AISkirmishPlayer {
    /// Who fights on the ground and goes where he is told. Not who sits in a house or a transport, and nobody's slave
    pub(crate) fn soldiers(w: &W, player: Idx<Player>) -> Vec<Obj> {
        let isOne = |obj: &Obj| {
            isSoldierKind(Object::getTemplate(w, *obj))
                && w[*obj].m_ai.is_some()
                && !w[*obj].isEffectivelyDead()
                && w[*obj].m_containedBy.is_none()
                && !Object::isKindOf(w, *obj, KindOfType::KINDOF_AIRCRAFT)
                && SlavedUpdate_getSlaverID(w, *obj) == ObjectID::INVALID_ID
        };
        Player::objects(w, player).filter(isOne).collect()
    }
    /// What is known to fight around there: soldiers whom it has just seen, and guns that do not go away
    pub(crate) fn mightAround(w: &W, this: Idx<AISkirmishPlayer>, at: &Coord3D, far: Real) -> Real {
        let (now, long) = (w.getFrame(), seconds(w, STILL_THERE) as u32);
        let might = |it: &Sighting| {
            // Most of whom it knows stand elsewhere.
            if !within2D(&it.m_pos, at, far) {
                return 0.0;
            }
            let cost = rules(w).thing(it.m_thing).m_buildCost as Real * (0.3 + 0.7 * it.m_health);
            if isKnownAs(w, it, KindOfType::KINDOF_FS_BASE_DEFENSE) {
                cost * 1.5
            } else if isSoldierKind(rules(w).thing(it.m_thing)) && it.m_frame + long > now {
                cost
            } else {
                0.0
            }
        };
        w[this].m_brutal.m_known.iter().map(might).sum()
    }
    /// Where enemies come from: the nearest building of theirs that it knows, or the nearest place at which one may begin
    pub(crate) fn nearestEnemy(w: &W, this: Idx<AISkirmishPlayer>, from: &Coord3D) -> Option<Coord3D> {
        let brutal = &w[this].m_brutal;
        let nearest = |all: &mut dyn Iterator<Item = Coord3D>| {
            all.fold(None::<Coord3D>, |best, at| if best.is_none_or(|best| distSqr(&at, from) < distSqr(&best, from)) { Some(at) } else { best })
        };
        // It knows hundreds: most are farther away than one that has been found already, and nobody has to ask what they are.
        let mut building = None::<(Coord3D, Real)>;
        for it in &brutal.m_known {
            let far = distSqr(&it.m_pos, from);
            if building.is_none_or(|(_, least)| far < least) && isKnownAs(w, it, KindOfType::KINDOF_STRUCTURE) {
                building = Some((it.m_pos, far))
            }
        }
        building
            .map(|(at, _)| at)
            .or_else(|| nearest(&mut brutal.m_unseenPlaces.iter().copied()))
            .or_else(|| nearest(&mut Self::placesOfOthers(w, this).into_iter()))
    }
    /// In front of the base
    pub(crate) fn frontOf(w: &W, this: Idx<AISkirmishPlayer>) -> Coord3D {
        let (base, radius) = (w[this].m_baseCenter, within(w[this].m_baseRadius, 150.0, 400.0));
        let Some(there) = Self::nearestEnemy(w, this, &base) else { return base };
        let far = Sqrt(distSqr(&there, &base));
        let share = if far > radius { ways::RALLY() * radius / far } else { 1.0 };
        Coord3D { x: base.x + (there.x - base.x) * share, y: base.y + (there.y - base.y) * share, z: 0.0 }
    }

    /// Somebody has him already: he is out with a troop, looks around, captures something or is being repaired. Whoever wants soldiers asks here first, and puts those whom he takes into a troop with his duty.
    pub(crate) fn isTaken(w: &W, this: Idx<AISkirmishPlayer>, id: ObjectID) -> bool {
        let brutal = &w[this].m_brutal;
        id == brutal.m_scout
            || Self::isLed(w, this, id)
            || brutal.m_boards.iter().any(|(who, _)| *who == id)
            || brutal.m_captures.iter().any(|it| it.m_id == id)
            || brutal.m_patients.contains(&id)
            || brutal.m_troops.iter().any(|troop| troop.m_soldiers.contains(&id))
    }
    /// Those of them whom nobody has: they are at home, or on their way there.
    pub(crate) fn free(w: &W, this: Idx<AISkirmishPlayer>, all: &[Obj]) -> Vec<Obj> {
        all.iter().copied().filter(|it| !Self::isTaken(w, this, w.getID(*it))).collect()
    }
    pub(crate) fn leadTroops(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let (player, now) = (w[this].m_player, w.getFrame());
        let front = Self::frontOf(w, this);
        let (mut all, finders) = (Self::soldiers(w, player), Self::finders(w, this));
        all.retain(|it| !finders.contains(it));
        let mut troops = std::mem::take(&mut w[this].m_brutal.m_troops);
        for troop in &mut troops {
            troop.m_soldiers.retain(|id| w.findObjectByID(*id).is_some_and(|it| all.contains(&it)))
        }
        troops.retain(|troop| !troop.m_soldiers.is_empty());
        w[this].m_brutal.m_troops = troops;
        Self::leadUnseen(w, this);
        // Who is out with a raid, or works unseen, is not called away from it.
        let others: Vec<Obj> = all.iter().copied().filter(|it| !Self::isRaider(w, this, w.getID(*it))).collect();
        Self::mend(w, this, &others);
        if ways::RIDE() > 0.0 {
            let free = Self::free(w, this, &all);
            Self::joinThoseOut(w, this, &free, &front);
            let free = Self::free(w, this, &all);
            Self::board(w, this, &free)
        }
        let reserve = Self::free(w, this, &all);
        // Among more than eight war.rs leads the armies of every computer. Two who lead them would send them to and fro. Who belongs to none stands at home, and defends it.
        if isManyPlayers(w) {
            let home: Vec<Obj> = reserve.iter().copied().filter(|it| !Self::isOut(w, this, *it)).collect();
            if !Self::defend(w, this, &home) {
                // Who has driven somebody off comes back.
                let base = w[this].m_baseCenter;
                let far: Vec<Obj> = home.iter().copied().filter(|it| isIdle(w, *it) && !within2D(w[*it].getPosition(), &base, 600.0)).collect();
                attackMove(w, &far, &front)
            }
        } else if !Self::defend(w, this, &reserve) {
            // Who comes out of a factory goes to the front and waits there.
            let late: Vec<Obj> = reserve
                .iter()
                .copied()
                .filter(|it| isIdle(w, *it) && !within2D(w[*it].getPosition(), &front, 200.0) && !Self::isBoarding(w, this, w.getID(*it)))
                .collect();
            attackMove(w, &late, &front);
            Self::beginAttack(w, this, &reserve);
            Self::beginRaid(w, this, &reserve, &front)
        }
        for i in 0..w[this].m_brutal.m_troops.len() {
            Self::leadOne(w, this, i, &front)
        }
        Self::leadRaids(w, this, &front);
        // At home again they are soldiers like all others.
        let isBack = |w: &Now, troop: &Troop| {
            let soldiers: Vec<Obj> = troop.m_soldiers.iter().filter_map(|id| w.findObjectByID(*id)).collect();
            troop.m_isComingHome && within2D(&middleOf(w, &soldiers), &front, 300.0)
        };
        let troops = std::mem::take(&mut w[this].m_brutal.m_troops);
        w[this].m_brutal.m_troops = troops.into_iter().filter(|troop| !isBack(w, troop)).collect();
        Self::leadFinders(w, this, &finders, &front);
        Self::scout(w, this, &reserve, now);
        // Nobody gets two orders: who has just set out or looks around is not free any more.
        let reserve = Self::free(w, this, &reserve);
        Self::capture(w, this, &reserve);
        let reserve = Self::free(w, this, &reserve);
        Self::man(w, this, &reserve)
    }
    /// Soldiers who shoot far go into what was built for that.
    fn man(w: &mut Now, this: Idx<AISkirmishPlayer>, reserve: &[Obj]) {
        let player = w[this].m_player;
        let isOne = |it: &Obj| {
            Object::isKindOf(w, *it, KindOfType::KINDOF_FS_BASE_DEFENSE)
                && !hasStatus(w, *it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
                && w[*it].m_contain.is_some_and(|contain| {
                    // One that is full holds up nobody: the next house gets him.
                    ContainModuleInterface::isGarrisonable(w, contain) && (ContainModuleInterface::getContainCount(w, contain) as i32) < seatsIn(w, contain)
                })
        };
        let Some(bunker) = Player::objects(w, player).find(isOne) else { return };
        let at = *w[bunker].getPosition();
        let isShooter = |it: &&Obj| {
            let thing = Object::getTemplate(w, **it);
            thing.isKindOf(KindOfType::KINDOF_INFANTRY)
                && !thing.isKindOf(KindOfType::KINDOF_NO_GARRISON)
                && fighter(w, w[**it].m_template).reach() > 140.0
                && isIdle(w, **it)
        };
        let nearest = reserve
            .iter()
            .filter(isShooter)
            .map(|it| (distSqr(w[*it].getPosition(), &at), *it))
            .fold(None::<(Real, Obj)>, |best, it| if best.is_none_or(|best| it.0 < best.0) { Some(it) } else { best });
        if let Some((_, soldier)) = nearest {
            AIGroup_groupEnter(w, &[soldier], bunker, CommandSourceType::CMD_FROM_AI)
        }
    }

    /// Soldiers who can take the buildings of the map that belong to nobody and make money, the nearest first, each his own. First their general has to learn how: they go there meanwhile and wait beside it.
    fn capture(w: &mut Now, this: Idx<AISkirmishPlayer>, reserve: &[Obj]) {
        let (player, base, now) = (w[this].m_player, w[this].m_baseCenter, w.getFrame());
        let isMany = isManyPlayers(w);
        let (most, reach) = (ways::CAPTORS(), ways::OIL());
        w[this].m_brutal.m_learns = AsciiString::new();
        w[this].m_brutal.m_needsCapturer = false;
        let mut captures = std::mem::take(&mut w[this].m_brutal.m_captures);
        let isMine = |w: &Now, it: Obj| Object::getControllingPlayer(w, it) == Some(player);
        captures.retain(|it| {
            let (who, what) = (w.findObjectByID(it.m_id), w.findObjectByID(it.m_target));
            who.is_some_and(|who| !w[who].isEffectivelyDead())
                && what.is_some_and(|what| !isMine(w, what) && Self::seemsNobodys(w, this, what))
                && it.m_until > now
        });
        for it in &captures {
            let (Some(who), Some(what)) = (w.findObjectByID(it.m_id), w.findObjectByID(it.m_target)) else { continue };
            // While he raises his flag the ability works by itself and his AI has nothing to do.
            let isBusy = !isIdle(w, who) || Object_isUsingAbility(w, who, CAPTURE);
            Self::sendToCapture(w, this, who, what, isBusy)
        }
        if captures.len() as Real >= most {
            w[this].m_brutal.m_captures = captures;
            return;
        }
        let makesMoney = |it: &ThingTemplate| {
            it.isKindOf(KindOfType::KINDOF_TECH_BUILDING)
                && it.isKindOf(KindOfType::KINDOF_CAPTURABLE)
                && it.m_behaviorModuleInfo.iter().any(|module| rules(w).moduleDatas.find::<AutoDepositUpdateModuleData>(module.data).is_some())
        };
        let isFree = |it: &Obj| {
            let at = w[*it].getPosition();
            Self::seemsNobodys(w, this, *it)
                && !captures.iter().any(|capture| capture.m_target == w.getID(*it))
                && Self::mightAround(w, this, at, 400.0) == 0.0
                && Self::nearestEnemy(w, this, at).is_none_or(|enemy| distSqr(&enemy, at) * reach > distSqr(&base, at))
        };
        let mut targets: Vec<Obj> = allLike(w, makesMoney).into_iter().filter(isFree).collect();
        targets.sort_by(|a, b| distSqr(w[*a].getPosition(), &base).total_cmp(&distSqr(w[*b].getPosition(), &base)).then(w.getID(*a).cmp(&w.getID(*b))));
        let can = |w: &Now, it: Obj| w[it].m_specialPowerBits.test(CAPTURE) && w[it].m_containedBy.is_none() && !w[it].isEffectivelyDead();
        let mut free: Vec<Obj> = reserve.iter().copied().filter(|it| can(w, *it)).collect();
        for target in targets {
            if captures.len() as Real >= most {
                break;
            }
            let at = *w[target].getPosition();
            let far = |it: Obj| distSqr(w[it].getPosition(), &at);
            let Some(i) = (0..free.len()).min_by(|a, b| far(free[*a]).total_cmp(&far(free[*b])).then(a.cmp(b))) else {
                // Who is out with others or looks around captures nothing. Who is still in line will.
                w[this].m_brutal.m_needsCapturer = isMany || !Player::objects(w, player).any(|it| Self::trainsCapturer(w, it));
                break;
            };
            let soldier = free.remove(i);
            let m_until = now + ((CAPTOR_NEEDS + Sqrt(far(soldier)) / CAPTOR_COMES) * stepsPerSecond(w) as Real) as u32;
            captures.push(Captor { m_id: w.getID(soldier), m_target: w.getID(target), m_until });
            Self::sendToCapture(w, this, soldier, target, false)
        }
        w[this].m_brutal.m_captures = captures
    }
    /// The power by which one of this kind takes a building, or what his general has to learn for it first
    fn toLearn(w: &W, this: Idx<AISkirmishPlayer>, thing: ThingTemplateRef) -> std::result::Result<Option<SpecialPowerTemplateRef>, AsciiString> {
        let (player, datas) = (w[this].m_player, &rules(w).moduleDatas);
        let modules = rules(w).thing(thing).m_behaviorModuleInfo.iter().filter_map(|module| datas.find::<UnpauseSpecialPowerUpgradeModuleData>(module.data));
        let mut power = None;
        for data in modules.filter(|data| rules(w).specialPower(data.m_specialPower).m_type == CAPTURE) {
            let isMissing = |name: &&AsciiString| findUpgrade(w, name).is_some_and(|(_, upgrade)| !w[player].hasUpgradeComplete(upgrade.m_upgradeMask));
            if let Some(missing) = data.m_upgradeMuxData.m_activationUpgradeNames.iter().find(isMissing) {
                return Err(missing.clone());
            }
            power = Some(data.m_specialPower)
        }
        Ok(power)
    }
    /// He takes it, or as long as his general has not learned how he goes there and waits beside it.
    fn sendToCapture(w: &mut Now, this: Idx<AISkirmishPlayer>, soldier: Obj, target: Obj, isBusy: bool) {
        match Self::toLearn(w, this, w[soldier].m_template) {
            Err(missing) => {
                w[this].m_brutal.m_learns = missing;
                let (at, from) = (*w[target].getPosition(), *w[soldier].getPosition());
                let beside = w[target].m_geometryInfo.getBoundingCircleRadius() + 30.0;
                if !isBusy && !within2D(&at, &from, beside + 40.0) {
                    // Who is on his way to somewhere else would go on with that after twenty seconds.
                    order(w, soldier, AICommandParms::new(AICommandType::AICMD_IDLE, CommandSourceType::CMD_FROM_AI));
                    moveTo(w, soldier, &towards(&at, &from, beside))
                }
            }
            Ok(power) => {
                // Its button stays grey for some seconds after that.
                if let Some(power) = power.filter(|power| !isBusy && SpecialPowerModule_isReady(w, soldier, *power)) {
                    let id = rules(w).specialPower(power).m_id;
                    AIGroup_groupDoSpecialPowerAtObject(w, &[soldier], id, target, 0)
                }
            }
        }
    }

    /// Somebody has been seen near one of its buildings: all who are at home go there, if they are not too few. False: nobody is there.
    fn defend(w: &mut Now, this: Idx<AISkirmishPlayer>, reserve: &[Obj]) -> bool {
        let (player, now, long) = (w[this].m_player, w.getFrame(), seconds(w, STILL_THERE) as u32);
        let buildings: Vec<Coord3D> = Player::structures(w, player).map(|it| *w[it].getPosition()).collect();
        // Among many the next base is so near that who stands in it is seen from here. Whoever goes there runs into its guns.
        let isComing = |it: &Sighting| !isManyPlayers(w) || Self::isNearerToMe(w, this, it);
        let isThreat = |it: &&Sighting| {
            isSoldierKind(rules(w).thing(it.m_thing)) && it.m_frame + long > now && buildings.iter().any(|at| within2D(at, &it.m_pos, 400.0)) && isComing(it)
        };
        let base = w[this].m_baseCenter;
        let nearest = w[this]
            .m_brutal
            .m_known
            .iter()
            .filter(isThreat)
            .map(|it| it.m_pos)
            .fold(None::<Coord3D>, |best, at| if best.is_none_or(|best| distSqr(&at, &base) < distSqr(&best, &base)) { Some(at) } else { best });
        let Some(there) = nearest else { return false };
        let (theirs, ours) = (Self::mightAround(w, this, &there, 500.0), reserve.iter().map(|it| mightOf(w, *it)).sum::<Real>());
        // An army that is out comes back when those at home are too few and it has not much farther than to where it goes.
        if theirs > ours * 1.2 && theirs > 1500.0 {
            for i in 0..w[this].m_brutal.m_troops.len() {
                let soldiers: Vec<Obj> = w[this].m_brutal.m_troops[i].m_soldiers.iter().filter_map(|id| w.findObjectByID(*id)).collect();
                let at = middleOf(w, &soldiers);
                let troop = &mut w[this].m_brutal.m_troops[i];
                // One who works unseen is no help there.
                if troop.m_duty != Duty::Unseen && !troop.m_isComingHome && distSqr(&at, &there) < distSqr(&at, &troop.m_goal) {
                    (troop.m_isComingHome, troop.m_isGathering) = (true, false);
                    // By where a raid wanted to go out it does not come home.
                    troop.m_way.clear();
                    attackMove(w, &soldiers, &there)
                }
            }
        }
        // They fight beside a gun of their own, unless there are so many of them that they need none.
        let isGun =
            |it: &Obj| Object::isKindOf(w, *it, KindOfType::KINDOF_FS_BASE_DEFENSE) && !hasStatus(w, *it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
        let gun = Player::objects(w, player)
            .filter(isGun)
            .map(|it| *w[it].getPosition())
            .fold(None::<Coord3D>, |best, at| if best.is_none_or(|best| distSqr(&at, &there) < distSqr(&best, &there)) { Some(at) } else { best });
        let place = if ours > theirs * ways::BOLD() || gun.is_some_and(|gun| within2D(&gun, &there, 250.0)) {
            there
        } else {
            gun.filter(|gun| within2D(gun, &there, 800.0)).unwrap_or(base)
        };
        let late: Vec<Obj> = reserve.iter().copied().filter(|it| isIdle(w, *it) && !within2D(w[*it].getPosition(), &place, 120.0)).collect();
        attackMove(w, &late, &place);
        true
    }

    /// Those who are at home set out when they are strong enough, or have waited long.
    fn beginAttack(w: &mut Now, this: Idx<AISkirmishPlayer>, reserve: &[Obj]) {
        let (now, front) = (w.getFrame(), Self::frontOf(w, this));
        let waits = |it: Obj| ways::RIDE() > 0.0 && Self::waitsForCrew(w, this, it);
        let kept = Self::keptForRaids(w, reserve);
        let ready: Vec<Obj> = reserve.iter().copied().filter(|it| within2D(w[*it].getPosition(), &front, 400.0) && !waits(*it) && !kept.contains(it)).collect();
        let ours: Real = ready.iter().map(|it| mightOf(w, *it)).sum();
        let ids: Vec<ObjectID> = ready.iter().map(|it| w.getID(*it)).collect();
        // More for those who are out already
        let out = w[this]
            .m_brutal
            .m_troops
            .iter()
            .find(|troop| !troop.m_isComingHome && !troop.m_isOnItsWay && troop.m_duty == Duty::Strike)
            .map(|troop| troop.m_goal);
        if let Some(goal) = out {
            if ours > ways::SMALLEST_ATTACK() * 0.4 {
                attackMove(w, &ready, &goal);
                w[this].m_brutal.m_troops.push(Troop { m_soldiers: ids, m_goal: goal, m_isOnItsWay: true, m_since: now, ..Default::default() })
            }
            return;
        }
        if now < seconds(w, (60.0 * ways::HOLD()) as i32) as u32 {
            return;
        }
        let Some((goal, target)) = Self::weakSpot(w, this, &front) else { return };
        // All their soldiers whom it knows, wherever they are, and the guns that stand there
        let soldiers: Real = w[this]
            .m_brutal
            .m_known
            .iter()
            .filter(|it| isSoldierKind(rules(w).thing(it.m_thing)))
            .map(|it| rules(w).thing(it.m_thing).m_buildCost as Real)
            .sum();
        let guns = w[this].m_brutal.m_known.iter().filter(|it| isKnownAs(w, it, KindOfType::KINDOF_FS_BASE_DEFENSE) && within2D(&it.m_pos, &goal, 500.0));
        let theirs = soldiers + 1.5 * guns.map(|it| rules(w).thing(it.m_thing).m_buildCost as Real).sum::<Real>();
        let hasWaited = now > w[this].m_brutal.m_lastAttack + seconds(w, (60.0 * ways::PATIENCE()) as i32) as u32;
        // Who is beaten and hides is looked for by however many there are.
        if !Self::isLost(w, this) && (ours < ways::SMALLEST_ATTACK() || ours < theirs * ways::CAUTION() && !hasWaited) {
            return;
        }
        attackMove(w, &ready, &goal);
        let brutal = &mut w[this].m_brutal;
        brutal.m_lastAttack = now;
        brutal.m_troops.push(Troop { m_soldiers: ids, m_goal: goal, m_target: target, m_since: now, ..Default::default() })
    }
    /// What hurts an enemy most where the fewest guns stand, and is not too far away. When it knows no building, a place that it has not seen yet
    fn weakSpot(w: &W, this: Idx<AISkirmishPlayer>, from: &Coord3D) -> Option<(Coord3D, ObjectID)> {
        use KindOfType as K;
        const DEAR: [(K, Real); 8] = [
            (K::KINDOF_FS_WARFACTORY, 3000.0),
            (K::KINDOF_FS_SUPPLY_CENTER, 3000.0),
            (K::KINDOF_FS_SUPERWEAPON, 4000.0),
            (K::KINDOF_COMMANDCENTER, 2500.0),
            (K::KINDOF_FS_BARRACKS, 2000.0),
            (K::KINDOF_FS_POWER, 1800.0),
            (K::KINDOF_FS_AIRFIELD, 2000.0),
            (K::KINDOF_CASH_GENERATOR, 2000.0),
        ];
        let mut best = None::<(Coord3D, ObjectID, Real)>;
        for it in w[this].m_brutal.m_known.iter().filter(|it| isKnownAs(w, it, K::KINDOF_STRUCTURE)) {
            let dear = DEAR.iter().filter(|(kind, _)| isKnownAs(w, it, *kind)).fold(600.0, |most: Real, (_, dear)| if *dear > most { *dear } else { most });
            let score = dear / (ways::FEAR() + Self::mightAround(w, this, &it.m_pos, 400.0)) / (ways::NEAR() + Sqrt(distSqr(&it.m_pos, from)));
            if best.is_none_or(|(_, _, most)| score > most) {
                best = Some((it.m_pos, it.m_id, score))
            }
        }
        best.map(|(at, id, _)| (at, id)).or_else(|| Self::nearestEnemy(w, this, from).map(|at| (at, ObjectID::INVALID_ID)))
    }

    /// It knows no building of an enemy, and has seen every place at which one may begin: whoever is left stands somewhere else.
    pub(crate) fn isLost(w: &W, this: Idx<AISkirmishPlayer>) -> bool {
        let brutal = &w[this].m_brutal;
        brutal.m_unseenPlaces.is_empty() && !brutal.m_known.iter().any(|it| isKnownAs(w, it, KindOfType::KINDOF_STRUCTURE))
    }
    /// Each who has nothing to do looks at the nearest piece of the map at which nobody has looked yet. Nobody else goes there: who cannot get there, or falls on the way, holds up nobody.
    fn searchMap(w: &mut Now, this: Idx<AISkirmishPlayer>, soldiers: &[Obj]) {
        for &it in soldiers {
            if !isIdle(w, it) {
                continue;
            }
            let at = *w[it].getPosition();
            let pieces = &mut w[this].m_brutal.m_unsearched;
            let nearest = (0..pieces.len()).min_by(|a, b| distSqr(&pieces[*a], &at).total_cmp(&distSqr(&pieces[*b], &at)));
            let Some(nearest) = nearest else { return };
            let there = pieces.remove(nearest);
            attackMove(w, &[it], &there)
        }
    }

    /// One troop's next second
    fn leadOne(w: &mut Now, this: Idx<AISkirmishPlayer>, i: usize, front: &Coord3D) {
        let mut troop = w[this].m_brutal.m_troops[i].clone();
        // Guards and crews are led by whoever has called them.
        if troop.m_duty != Duty::Strike {
            return;
        }
        // Who keeps his distance from somebody just now has his orders (crews.rs).
        let soldiers: Vec<Obj> = troop.m_soldiers.iter().filter(|id| !Self::isLed(w, this, **id)).filter_map(|id| w.findObjectByID(*id)).collect();
        if soldiers.is_empty() {
            return;
        }
        let at = middleOf(w, &soldiers);
        let (ours, theirs) = (soldiers.iter().map(|it| mightOf(w, *it)).sum::<Real>(), Self::mightAround(w, this, &at, TOGETHER * 1.3));
        if troop.m_isComingHome {
            let idle: Vec<Obj> = soldiers.iter().copied().filter(|it| isIdle(w, *it)).collect();
            goTo(w, &idle, front);
            return;
        }
        // Another troop that fights beside it counts too.
        let friends: Real = (0..w[this].m_brutal.m_troops.len())
            .filter(|j| *j != i)
            .map(|j| {
                let others: Vec<Obj> = w[this].m_brutal.m_troops[j].m_soldiers.iter().filter_map(|id| w.findObjectByID(*id)).collect();
                others.iter().filter(|it| within2D(w[**it].getPosition(), &at, TOGETHER * 1.3)).map(|it| mightOf(w, *it)).sum::<Real>()
            })
            .sum();
        if theirs > 1000.0 && ours + friends < theirs * ways::COURAGE() {
            troop.m_isComingHome = true;
            goTo(w, &soldiers, front);
            w[this].m_brutal.m_troops[i] = troop;
            return;
        }
        if troop.m_isOnItsWay {
            // Has it found the one that it follows? Then it is one with it.
            let first = (0..w[this].m_brutal.m_troops.len()).find(|j| {
                let troop = &w[this].m_brutal.m_troops[*j];
                !troop.m_isOnItsWay && !troop.m_isComingHome && troop.m_duty == Duty::Strike
            });
            let Some(j) = first else {
                troop.m_isOnItsWay = false;
                w[this].m_brutal.m_troops[i] = troop;
                return;
            };
            let others: Vec<Obj> = w[this].m_brutal.m_troops[j].m_soldiers.iter().filter_map(|id| w.findObjectByID(*id)).collect();
            let there = middleOf(w, &others);
            if within2D(&there, &at, TOGETHER) {
                w[this].m_brutal.m_troops[j].m_soldiers.append(&mut troop.m_soldiers);
                w[this].m_brutal.m_troops[i].m_soldiers.clear();
                return;
            }
            let idle: Vec<Obj> = soldiers.iter().copied().filter(|it| isIdle(w, *it)).collect();
            if !within2D(&troop.m_goal, &there, TOGETHER) && theirs < 300.0 {
                troop.m_goal = there;
                attackMove(w, &soldiers, &there)
            } else {
                attackMove(w, &idle, &there)
            }
            w[this].m_brutal.m_troops[i] = troop;
            return;
        }
        // The goal is reached when it has been seen that nobody stands there any more.
        let isGone = match troop.m_target {
            ObjectID::INVALID_ID => {
                within2D(&at, &troop.m_goal, 250.0) || w[this].m_brutal.m_known.iter().any(|it| isKnownAs(w, it, KindOfType::KINDOF_STRUCTURE))
            }
            target => w[this].m_brutal.m_known.binary_search_by_key(&target, |it| it.m_id).is_err(),
        };
        if Self::isLost(w, this) {
            (troop.m_target, troop.m_isGathering) = (ObjectID::INVALID_ID, false);
            let isTogether = Self::lookTogether(w, this, &mut troop, &soldiers);
            w[this].m_brutal.m_troops[i] = troop;
            if !isTogether {
                Self::searchMap(w, this, &soldiers)
            }
            return;
        }
        if isGone {
            match Self::weakSpot(w, this, &at) {
                Some((goal, target)) => {
                    (troop.m_goal, troop.m_target) = (goal, target);
                    attackMove(w, &soldiers, &goal)
                }
                None => troop.m_isComingHome = true,
            }
            w[this].m_brutal.m_troops[i] = troop;
            return;
        }
        // On the way the first wait for the last, as long as nobody shoots at them.
        let far = |w: &Now, it: &Obj| Sqrt(distSqr(w[*it].getPosition(), &at));
        let spread = soldiers.iter().map(|it| far(w, it)).sum::<Real>() / soldiers.len() as Real;
        let isQuiet = theirs < 200.0;
        if isQuiet && spread > TOGETHER * 0.8 && !troop.m_isGathering {
            troop.m_isGathering = true;
            goTo(w, &soldiers, &at)
        } else if troop.m_isGathering && (!isQuiet || spread < TOGETHER * 0.45 || soldiers.iter().all(|it| isIdle(w, *it))) {
            troop.m_isGathering = false;
            attackMove(w, &soldiers, &troop.m_goal)
        } else if !troop.m_isGathering {
            // Who has nothing to do goes on, and at the goal shoots at it.
            let idle: Vec<Obj> = soldiers.iter().copied().filter(|it| isIdle(w, *it)).collect();
            let (near, distant): (Vec<Obj>, Vec<Obj>) = idle.into_iter().partition(|it| within2D(w[*it].getPosition(), &troop.m_goal, 300.0));
            attackMove(w, &distant, &troop.m_goal);
            if let Some(target) = w.findObjectByID(troop.m_target).filter(|it| !w[*it].isEffectivelyDead())
                && !near.is_empty()
            {
                // Nobody can aim at a house that hides, but at the place where it stood.
                if ways::FINDERS() > 0.0 && !isSeen(w, w[this].m_playerIndex, target) {
                    AIGroup_groupAttackPosition(w, &near, Some(troop.m_goal), NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI)
                } else {
                    AIGroup_groupAttackObject(w, &near, target, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI)
                }
            }
        }
        w[this].m_brutal.m_troops[i] = troop
    }

    // ---- who is hurt

    /// Who is badly hurt goes where he is made whole again, and comes back: vehicles where there is a place to repair them, soldiers into a barracks that is near.
    fn mend(w: &mut Now, this: Idx<AISkirmishPlayer>, soldiers: &[Obj]) {
        let player = w[this].m_player;
        let isWhole = |w: &Now, id: ObjectID| w.findObjectByID(id).is_none_or(|it| w[it].isEffectivelyDead() || healthOf(w, it) > 0.95);
        let patients = std::mem::take(&mut w[this].m_brutal.m_patients);
        w[this].m_brutal.m_patients = patients.into_iter().filter(|id| !isWhole(w, *id)).collect();
        let places = |w: &Now, kind: KindOfType| -> Vec<Obj> {
            let isOne = |it: &Obj| {
                Object::isKindOf(w, *it, kind) && !hasStatus(w, *it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) && !w[*it].isEffectivelyDead()
            };
            Player::objects(w, player).filter(isOne).collect()
        };
        let (pads, beds) = (places(w, KindOfType::KINDOF_REPAIR_PAD), places(w, KindOfType::KINDOF_HEAL_PAD));
        for &it in soldiers {
            let isVehicle = Object::isKindOf(w, it, KindOfType::KINDOF_VEHICLE);
            let id = w.getID(it);
            let isPatient = w[this].m_brutal.m_patients.contains(&id);
            if Self::isLed(w, this, id) || isVehicle && ways::RIDE() > 0.0 && !isPatient && Self::letOut(w, it) {
                continue;
            }
            if !isPatient && healthOf(w, it) > if isVehicle { ways::HURT() } else { ways::HURT_MEN() } || isPatient && !isIdle(w, it) {
                continue;
            }
            let at = *w[it].getPosition();
            let place = if isVehicle { &pads } else { &beds }.iter().copied().fold(None::<Obj>, |best, place| {
                if best.is_none_or(|best| distSqr(w[place].getPosition(), &at) < distSqr(w[best].getPosition(), &at)) { Some(place) } else { best }
            });
            let Some(place) = place.filter(|place| isVehicle || within2D(w[*place].getPosition(), &at, 500.0)) else {
                w[this].m_brutal.m_patients.retain(|other| *other != id);
                continue;
            };
            if isVehicle {
                AIGroup_groupGetRepaired(w, &[it], place, CommandSourceType::CMD_FROM_AI)
            } else {
                AIGroup_groupGetHealed(w, &[it], place, CommandSourceType::CMD_FROM_AI)
            }
            if !isPatient {
                let brutal = &mut w[this].m_brutal;
                brutal.m_patients.push(id);
                brutal.m_troops.iter_mut().for_each(|troop| troop.m_soldiers.retain(|it| *it != id))
            }
        }
    }

    // ---- who looks

    /// One soldier goes and looks: where somebody may begin, or where it has known a building longest.
    fn scout(w: &mut Now, this: Idx<AISkirmishPlayer>, reserve: &[Obj], now: u32) {
        let scout = w.findObjectByID(w[this].m_brutal.m_scout).filter(|it| !w[*it].isEffectivelyDead());
        let oldest = w[this]
            .m_brutal
            .m_known
            .iter()
            .filter(|it| isKnownAs(w, it, KindOfType::KINDOF_STRUCTURE))
            .min_by_key(|it| (it.m_frame, it.m_id))
            .map(|it| (it.m_pos, it.m_frame));
        let every = seconds(w, 90) as u32;
        let goal = match w[this].m_brutal.m_unseenPlaces.first() {
            Some(place) => Some(*place),
            None => oldest.filter(|(_, frame)| frame + every < now).map(|(at, _)| at),
        };
        match (scout, goal) {
            (Some(scout), Some(goal)) => {
                if isIdle(w, scout) {
                    goTo(w, &[scout], &goal)
                }
            }
            // It has seen all that there is to be seen.
            (Some(_), None) => w[this].m_brutal.m_scout = ObjectID::INVALID_ID,
            (None, Some(goal)) if w[this].m_brutal.m_lastScouted + every < now || w[this].m_brutal.m_lastScouted == 0 => {
                // The cheapest one will do.
                if let Some(&it) = reserve.iter().min_by_key(|it| (costOf(w, **it) as i32, w.getID(**it))) {
                    let id = w.getID(it);
                    (w[this].m_brutal.m_scout, w[this].m_brutal.m_lastScouted) = (id, now);
                    goTo(w, &[it], &goal)
                }
            }
            _ => w[this].m_brutal.m_scout = scout.map_or(ObjectID::INVALID_ID, |it| w.getID(it)),
        }
    }
}
