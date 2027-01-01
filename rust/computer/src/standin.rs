//! Ours and not the original's: a computer player in the place of somebody who has gone in the middle of a game. What it does and why stands in docs/multiplayer.md, "A computer in somebody's place". The same in TypeScript:
//! src/engine/takeover.ts. Here is how he plays; how he comes and goes, with the scripts and teams of his side, is in the crate `scripts` (standin.rs).

use crate::*;
use bitflags::KindOfMaskType;
use economy::{BuildAssistant, ProductionUpdate, RebuildHoleBehavior, buttonsOf};
use fields::fields;
use text::AsciiString;
use weapons::ObjectWeapons as _;

const NO_MAX_SHOTS_LIMIT: i32 = 0x7fffffff;
/// Who is no fighter who stands about
const STAYS: [KindOfType; 5] =
    [KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_DOZER, KindOfType::KINDOF_HARVESTER, KindOfType::KINDOF_DRONE, KindOfType::KINDOF_IGNORED_IN_GUI];
/// So many seconds he only holds the place. Most who are gone are back by then, and find their money and their army as they have left them: whoever has an order goes on with it.
const HOLDING: i32 = 15;
/// So many seconds he sees to his income first, at the most.
const SETTLING: i32 = 90;
/// What belongs to a base lies so near to its middle.
const BASE: Real = 1000.0;

fields! {
    /// He knows what is there already, and counts it as built when his scripts ask for it.
    #[derive(Clone)]
    pub struct StandInPlayer : AISkirmishPlayer, state {
        /// Whether the player could build before.
        m_couldBuildUnits: bool = true, state;
        m_couldBuildBase: bool = true, state;
        /// Until then he only holds the place. 0: he has begun.
        m_begins: u32, state;
        /// Until then at the latest he sees to his income first. 0: he has done so.
        m_settles: u32, state;
        /// While he has hardly enough for that he makes nobody, and the clock of the scripts stands at 0, as when a game begins. Then it is put to the time of the game: what a computer would have by now comes all at once.
        m_isPoor: bool = true, state;
        /// What he has begun before the scripts have asked for it.
        m_ahead: Vec<AsciiString>, state;
        /// The frames in which those whom no team wants may be sent again: to help, and against the enemy.
        m_nextHelp: u32, state;
        m_nextStrike: u32, state;
        /// What he had half a minute ago, and whether it is more now and he does nothing with it.
        m_money: u32, state;
        m_nextCount: u32, state;
        m_isStuck: bool, state;
    }
}
class!(StandInPlayer = classes::STAND_IN_PLAYER, shared, is AISkirmishPlayer AIPlayer);

fn worthOf(w: &W, obj: Obj) -> i32 {
    ThingTemplate::calcCostToBuild(w, w[obj].m_template, Object::getControllingPlayer(w, obj))
}
fn bringsSupplies(thing: &ThingTemplate) -> bool {
    thing.isKindOf(KindOfType::KINDOF_CASH_GENERATOR) && thing.m_behaviorModuleInfo.iter().any(|it| it.class == classes::SUPPLY_CENTER_DOCK_UPDATE)
}
/// Aircraft, and whoever blows himself up: he would take his neighbours along.
fn goesAlone(w: &W, obj: Obj) -> bool {
    let isBomb = |one: Obj| {
        let weapon = w[one].m_weaponSet.getWeaponInWeaponSlot(WeaponSlotType::PRIMARY_WEAPON);
        weapon.is_some_and(|it| rules(w).TheWeaponStore[w[it].m_template].m_affectsMask & WeaponAffectsMaskType::WEAPON_KILLS_SELF.0 as u32 != 0)
    };
    Object::isKindOf(w, obj, KindOfType::KINDOF_AIRCRAFT)
        || isBomb(obj)
        || w[obj].m_contain.is_some_and(|contain| ContainModuleInterface::getContainedItemsList(w, contain).into_iter().any(isBomb))
}
/// Of a hole the building that rises from it again
fn thingOf(w: &W, obj: Obj) -> ThingTemplateRef {
    if !Object::isKindOf(w, obj, KindOfType::KINDOF_REBUILD_HOLE) {
        return w[obj].m_template;
    }
    Object::findModule::<RebuildHoleBehavior>(w, obj).map_or(ThingTemplateRef::NONE, |hole| w[hole].m_rebuildTemplate)
}
fn isMissing(w: &W, info: &BuildListInfo) -> bool {
    w.findObjectByID(info.m_objectID).is_none()
}
fn isFighter(w: &W, obj: Obj) -> bool {
    Object::isAbleToAttack(w, obj) && !Object::isKindOf(w, obj, KindOfType::KINDOF_PROJECTILE)
}
/// All of them, the newest first, as the original has them
fn allNewestFirst(w: &W) -> Vec<Obj> {
    let mut all: Vec<Obj> = allObjects(w).collect();
    all.reverse();
    all
}

impl StandInPlayer {
    /// Whoever plays for this player, if he only stands in for somebody
    pub fn of(w: &W, player: Idx<Player>) -> Option<Idx<StandInPlayer>> {
        w.down(w[player].m_ai?)
    }
    fn find(w: &W, this: Idx<Self>, is: impl Fn(&BuildListInfo) -> bool) -> Option<usize> {
        w[w[this].m_player].m_pBuildList.iter().position(is)
    }
    /// His turn among those who are no soldiers: once in two seconds.
    fn isTurn(w: &W, this: Idx<Self>) -> bool {
        let every = seconds(w, 2) as u32;
        isTimeFor(w, every - w[w[this].m_player].m_playerIndex as u32 % every, every)
    }

    /// He takes the player's place.
    pub fn install(w: &mut Now, player: Idx<Player>, level: GameDifficulty) -> Idx<Self> {
        let (m_couldBuildUnits, m_couldBuildBase) = (w[player].m_canBuildUnits, w[player].m_canBuildBase);
        let base = AIPlayer { m_difficulty: level, ..freshAIPlayer(w, player) };
        let (m_begins, base) = (w.getFrame() + seconds(w, HOLDING) as u32, AISkirmishPlayer { base, ..Default::default() });
        let this = w.add_free(StandInPlayer { base, m_couldBuildUnits, m_couldBuildBase, m_begins, ..Default::default() });
        let row = &mut w[player];
        (row.m_ai, row.m_playerType, row.m_isSkirmishAI, row.m_canBuildUnits) = (Some(this.up()), PlayerType::PLAYER_COMPUTER, true, true);
        this
    }
    /// And gives it back. What he was about to train is no matter of the player's.
    pub fn leave(w: &mut Now, this: Idx<Self>) {
        let (ai, player) = (this.up::<AIPlayer>(), w[this].m_player);
        AIPlayer::dropQueues(w, ai);
        let (units, base) = (w[this].m_couldBuildUnits, w[this].m_couldBuildBase);
        let row = &mut w[player];
        (row.m_ai, row.m_playerType, row.m_isSkirmishAI) = (None, PlayerType::PLAYER_HUMAN, false);
        (row.m_canBuildUnits, row.m_canBuildBase) = (units, base);
        row.m_pBuildList.clear();
        w.give_back(this)
    }

    /// The army of a computer that has played from the beginning on is somebody's now who comes late.
    pub fn leaveForGood(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let (ai, player) = (this.up::<AIPlayer>(), w[this].m_player);
        AIPlayer::dropQueues(w, ai);
        let row = &mut w[player];
        (row.m_ai, row.m_playerType, row.m_isSkirmishAI) = (None, PlayerType::PLAYER_HUMAN, false);
        (row.m_canBuildUnits, row.m_canBuildBase) = (true, true);
        row.m_pBuildList.clear();
        w.give_back(this)
    }

    /// He leaves the army and the money of whoever has gone alone: he may be back in a moment.
    pub fn onlyHolds(&self) -> bool {
        self.m_begins != 0
    }
    /// Whether he only holds the place yet. When that is over his scripts come, and he looks around.
    pub fn holds(w: &mut Now, this: Idx<Self>) -> bool {
        let begins = w[this].m_begins;
        if w.getFrame() < begins {
            return true;
        }
        if begins != 0 {
            w[this].m_begins = 0;
            let player = w[this].m_player;
            ScriptEngine_beginStandIn(w, player)
        }
        false
    }
    /// Before all that a computer player does
    pub fn beforeTurn(w: &mut Now, this: Idx<Self>) {
        let (now, settles) = (w.getFrame(), w[this].m_settles);
        // Not yet in the first frame: the scripts begin in the next one, and set their clock to 0.
        if settles == 0 || now as i32 <= settles as i32 - seconds(w, SETTLING) || !Self::isTurn(w, this) {
            return;
        }
        let wasPoor = w[this].m_isPoor;
        if Self::seeToSupplies(w, this) || now > settles {
            (w[this].m_settles, w[this].m_isPoor) = (0, false)
        }
        if wasPoor && !w[this].m_isPoor {
            let player = w[this].m_player;
            ScriptEngine_windClock(w, player)
        }
    }
    /// Without supplies nothing lasts. Whoever takes over where there is no building for them, or nobody who brings them, sees to that before all else. Says whether it is there, or cannot be.
    fn seeToSupplies(w: &mut Now, this: Idx<Self>) -> bool {
        let (ai, player) = (this.up::<AIPlayer>(), w[this].m_player);
        let (mut center, mut gatherers) = (None, 0);
        for obj in Self::standing(w, player) {
            if Object::isKindOf(w, obj, KindOfType::KINDOF_HARVESTER) {
                gatherers += Object::getSupplyTruckAI(w, obj).is_some_and(|truck| isGathering(w, truck)) as u32
            } else if bringsSupplies(Object::getTemplate(w, obj)) {
                center = Some(obj)
            }
        }
        if let Some(center) = center {
            // The first one comes with it.
            return gatherers > 0 || hasStatus(w, center, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
        }
        let side = w[player].m_side.clone();
        let isIt = |it: &ThingTemplate| it.m_defaultOwningSide == side && it.isKindOf(KindOfType::KINDOF_STRUCTURE) && bringsSupplies(it);
        let all = AIPlayer::findSupplyCenter(w, ai, 1000).map(|_| &rules(w).TheThingFactory);
        let Some(thing) = all.and_then(|all| all.iter().filter(|(_, it)| isIt(it)).map(|(at, _)| at).last()) else { return true };
        if w[player].m_money.countMoney() as i32 >= ThingTemplate::calcCostToBuild(w, thing, Some(player)) + 2000 {
            w[this].m_isPoor = false
        }
        let name = rules(w).thing(thing).getName().clone();
        let first = if Player::canBuild(w, player, thing) {
            let first = Self::find(w, this, |info| info.m_templateName == name && info.m_priorityBuild && isMissing(w, info));
            if first.is_none() {
                AIPlayer::buildBySupplies(w, ai, 10000, &name); // It comes to the head of the list.
                w[this].m_ahead.push(name)
            }
            first
        } else {
            // Power is the only thing that a building for supplies asks for.
            let isPower =
                |info: &BuildListInfo| findTemplate(w, &info.m_templateName).is_some_and(|it| rules(w).thing(it).isKindOf(KindOfType::KINDOF_FS_POWER));
            let list = &w[player].m_pBuildList;
            let powers: Vec<usize> = (0..list.len()).filter(|i| isPower(&list[*i])).collect();
            let isBuilt = powers.iter().any(|i| !isMissing(w, &list[*i]));
            let first = powers.iter().copied().find(|i| list[*i].m_priorityBuild).or(powers.first().copied()).filter(|_| !isBuilt);
            if let Some(i) = first.filter(|i| !list[*i].m_priorityBuild) {
                let info = &mut w[player].m_pBuildList[i];
                info.m_priorityBuild = true;
                let name = info.m_templateName.clone();
                w[this].m_ahead.push(name)
            }
            first
        };
        if let Some(i) = first {
            let info = w[player].m_pBuildList.remove(i);
            w[player].m_pBuildList.insert(0, info)
        }
        false
    }
    /// In the place of doTeamBuilding as long as he is poor. Whether he is.
    pub fn makesNobody(w: &mut Now, this: Idx<Self>) -> bool {
        if w[this].m_isPoor && w.getFrame().is_multiple_of(seconds(w, 1) as u32) {
            AIPlayer::queueSupplyTruck(w, this.up())
        }
        w[this].m_isPoor
    }

    /// The teams of the scripts take what a computer of this side would have made. A player has others too, and more of them. So whoever stands about helps where a building of his own or of his allies is shot at, and from time to
    /// time all of them together go for the nearest building of the enemy, when they are enough.
    pub fn leadRest(w: &mut Now, this: Idx<Self>) {
        if !Self::isTurn(w, this) {
            return;
        }
        let (now, player) = (w.getFrame(), w[this].m_player);
        let (mut rest, mut alone, mut middle, mut strength) = (Vec::new(), Vec::new(), Coord3D::default(), 0);
        let members: Vec<Obj> = w[player].m_defaultTeam.map_or(Vec::new(), |team| Team::members(w, team).collect());
        for obj in members {
            let Some(ai) = w[obj].m_ai else { continue };
            let stays = Object::isAnyKindOf(w, obj, KindOfMaskType::of(STAYS)) || w[obj].m_containedBy.is_some() || !Object::isMobile(w, obj);
            if stays || w[obj].isEffectivelyDead() || !AIInterface::isIdle(w, ai) {
                continue;
            }
            w[ai].m_isRecruitable = true; // He is back from where this has sent him.
            if ai.class() == classes::HACK_INTERNET_AI_UPDATE {
                order(w, obj, AICommandParms::new(AICommandType::AICMD_HACK_INTERNET, CommandSourceType::CMD_FROM_AI))
            } else if !Object::isAbleToAttack(w, obj) {
            } else if goesAlone(w, obj) {
                alone.push(obj)
            } else {
                rest.push(obj);
                strength += worthOf(w, obj);
                let pos = w[obj].getPosition();
                (middle.x, middle.y) = (middle.x + pos.x, middle.y + pos.y)
            }
        }
        let count = rest.len().max(1) as Real;
        (middle.x, middle.y) = (middle.x / count, middle.y / count);

        let enemy = AIPlayer::getAiEnemy(w, this.up());
        let (mut own, mut against, mut target, mut attacker, mut isOwn) = (0, 0, None::<Obj>, None::<Obj>, false);
        for obj in allNewestFirst(w) {
            if w[obj].isEffectivelyDead() {
                continue;
            }
            let (owner, isStructure) = (Object::getControllingPlayer(w, obj), Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE));
            let fights = isFighter(w, obj);
            if fights && owner == enemy {
                // A tower is worth twice its price to whoever has to come to it.
                against += worthOf(w, obj) * if isStructure { 2 } else { 1 }
            }
            if isStructure && owner == enemy {
                let counts = Object::isKindOf(w, obj, KindOfType::KINDOF_MP_COUNT_FOR_VICTORY);
                if counts && target.is_none_or(|it| distSqr(w[obj].getPosition(), &middle) < distSqr(w[it].getPosition(), &middle)) {
                    target = Some(obj)
                }
            } else if isStructure {
                if !isOwn && (owner == Some(player) || getRelationship(w, player, obj) == Relationship::ALLIES) {
                    let body = Object::getActiveBody(w, obj).map(|body| (w[body].m_lastDamageTimestamp, w[body].m_lastDamageInfo.in_.m_sourceID));
                    let isRecent = |(last, _): &(u32, ObjectID)| *last <= now && last + seconds(w, 3) as u32 > now;
                    let by = body.filter(isRecent).and_then(|(_, by)| w.findObjectByID(by));
                    if let Some(by) = by.filter(|by| getRelationship(w, player, *by) == Relationship::ENEMIES) {
                        (attacker, isOwn) = (Some(by), owner == Some(player))
                    }
                }
            } else if fights {
                if owner == Some(player) {
                    own += worthOf(w, obj)
                }
                if !isOwn && Self::isIntruder(w, this, obj) {
                    (attacker, isOwn) = (Some(obj), true)
                }
            }
        }
        // The scripts know teams for the factories that a computer has by now. When some are missing his money only grows.
        if now >= w[this].m_nextCount {
            let (money, poor) = (w[player].m_money.countMoney(), rules(w).TheAIData.m_resourcesPoor as u32);
            let next = now + seconds(w, 30) as u32;
            let it = &mut w[this];
            (it.m_isStuck, it.m_money, it.m_nextCount) = (money > it.m_money && money >= poor, money, next)
        }
        if w[this].m_isStuck && own < against {
            Self::trainAnybody(w, this)
        }
        if let Some(attacker) = attacker {
            if now < w[this].m_nextHelp {
                return;
            }
            w[this].m_nextHelp = now + seconds(w, 10) as u32;
            let at = *w[attacker].getPosition();
            let helpers = Self::enoughAgainst(w, this, &at, &rest, isOwn);
            return Self::send(w, &helpers, &at);
        }
        if let Some(target) = target.filter(|_| now >= w[this].m_nextStrike && strength >= against.max(2000)) {
            let pause = match w[this].m_difficulty {
                GameDifficulty::DIFFICULTY_EASY => 240,
                GameDifficulty::DIFFICULTY_NORMAL => 120,
                _ => 60,
            };
            w[this].m_nextStrike = now + seconds(w, pause) as u32;
            let at = *w[target].getPosition();
            Self::send(w, &rest, &at);
            for obj in &alone {
                order(w, *obj, AICommandParms::new(AICommandType::AICMD_HUNT, CommandSourceType::CMD_FROM_SCRIPT))
            }
            for obj in rest.into_iter().chain(alone) {
                if let Some(ai) = w[obj].m_ai {
                    w[ai].m_isRecruitable = false
                }
            }
        }
    }
    /// All in one group, so that the slow ones are not left behind.
    fn send(w: &mut Now, who: &[Obj], to: &Coord3D) {
        if let Some(first) = who.first() {
            AIGroup_groupAttackMoveToPosition(&mut w.be(*first), who, to, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_SCRIPT)
        }
    }
    /// The nearest ones, twice as strong as those whom they go against. For an ally nobody goes when they are too few.
    fn enoughAgainst(w: &Now, this: Idx<Self>, at: &Coord3D, rest: &[Obj], isOwn: bool) -> Vec<Obj> {
        let player = w[this].m_player;
        let isThreat =
            |obj: &Obj| distSqr(w[*obj].getPosition(), at) < 350.0 * 350.0 && isFighter(w, *obj) && getRelationship(w, player, *obj) == Relationship::ENEMIES;
        let threat: i32 = allObjects(w).filter(isThreat).map(|obj| worthOf(w, obj)).sum();
        let mut near: Vec<(Real, Obj)> = rest.iter().map(|obj| (distSqr(w[*obj].getPosition(), at), *obj)).collect();
        near.sort_by(|a, b| a.0.total_cmp(&b.0).then(w.number(a.1).cmp(&w.number(b.1))));
        let (mut helpers, mut strength) = (Vec::new(), 0);
        for (far, obj) in near {
            if strength > 2 * threat + 500 {
                break;
            }
            strength += worthOf(w, obj);
            if far > 200.0 * 200.0 {
                helpers.push(obj)
            }
        }
        if isOwn || strength > threat { helpers } else { Vec::new() }
    }
    fn isInBase(w: &W, this: Idx<Self>, pos: &Coord3D) -> bool {
        let base = w[this].m_baseRadius + 300.0;
        distSqr(pos, &w[this].m_baseCenter) < base * base
    }
    /// The scripts build nothing where such a one stands about.
    fn isIntruder(w: &W, this: Idx<Self>, obj: Obj) -> bool {
        Self::isInBase(w, this, w[obj].getPosition())
            && getRelationship(w, w[this].m_player, obj) == Relationship::ENEMIES
            && !Object::isKindOf(w, obj, KindOfType::KINDOF_AIRCRAFT)
            && (!hasStatus(w, obj, ObjectStatusTypes::OBJECT_STATUS_STEALTHED) || hasStatus(w, obj, ObjectStatusTypes::OBJECT_STATUS_DETECTED))
    }
    /// With an enemy anywhere near a computer waits, for the rest of the game if need be. When his money only grows he builds in his base all the same.
    pub fn buildsAllTheSame(w: &W, this: Idx<AIPlayer>, pos: &Coord3D) -> bool {
        w.down::<_, Self>(this).is_some_and(|this| w[this].m_isStuck && Self::isInBase(w, this, pos))
    }
    /// Each free factory makes somebody who fights.
    fn trainAnybody(w: &mut Now, this: Idx<Self>) {
        let player = w[this].m_player;
        if w[player].m_money.countMoney() < rules(w).TheAIData.m_resourcesPoor as u32 || !w[player].m_canBuildUnits {
            return;
        }
        for i in 0..w[player].m_pBuildList.len() {
            let Some(factory) = w.findObjectByID(w[player].m_pBuildList[i].m_objectID) else { continue };
            let Some(production) = ProductionUpdate::of(w, factory) else { continue };
            if Object::getControllingPlayer(w, factory) != Some(player) || w[production].m_productionCount > 0 || w.int(1, 5) > 1 {
                continue; // The scripts come first.
            }
            let isWanted = |it: &ThingTemplateRef| {
                let thing = rules(w).thing(*it);
                thing.canPossiblyHaveAnyWeapon()
                    && !thing.isKindOf(KindOfType::KINDOF_DOZER)
                    && !thing.isKindOf(KindOfType::KINDOF_HARVESTER)
                    && BuildAssistant::canMakeUnit(w, Some(factory), *it) == CanMakeType::CANMAKE_OK
            };
            let units = buttonsOf(w, factory).filter(|button| button.m_command == GUICommandType::GUI_COMMAND_UNIT_BUILD && button.m_thingTemplate.is_some());
            let things: Vec<ThingTemplateRef> = units.map(|button| button.m_thingTemplate).filter(isWanted).collect();
            if !things.is_empty() {
                let thing = things[w.int(0, things.len() as i32 - 1) as usize];
                let productionID = ProductionUpdate::requestUniqueUnitID(w, production);
                ProductionUpdate::queueCreateUnit(w, production, thing, productionID);
            }
        }
    }

    // ---- what he builds

    /// One more of these is there than the scripts have asked for, so this time they get that one.
    pub fn hasMore(w: &mut Now, this: Idx<AIPlayer>, thingName: &AsciiString) -> bool {
        let Some(this) = w.down::<_, Self>(this) else { return false };
        if let Some(at) = w[this].m_ahead.iter().position(|name| name == thingName) {
            w[this].m_ahead.remove(at);
            return true;
        }
        let player = w[this].m_player;
        let isPower = findTemplate(w, thingName).is_some_and(|plan| rules(w).thing(plan).isKindOf(KindOfType::KINDOF_FS_POWER));
        if isPower && !w[player].m_energy.hasSufficientPower(w.getFrame()) {
            return false;
        }
        let more = Self::find(w, this, |info| info.m_templateName == *thingName && !info.m_priorityBuild && !isMissing(w, info));
        if let Some(i) = more {
            w[player].m_pBuildList[i].m_priorityBuild = true
        }
        more.is_some()
    }
    /// What brings money or guards it stays where it was meant to be.
    fn bringHome(w: &mut Now, this: Idx<Self>, plan: ThingTemplateRef, i: usize) {
        let (plan, home) = (rules(w).thing(plan), w[this].m_baseCenter);
        if !plan.isKindOf(KindOfType::KINDOF_CASH_GENERATOR) && !plan.isKindOf(KindOfType::KINDOF_FS_BASE_DEFENSE) {
            let player = w[this].m_player;
            w[player].m_pBuildList[i].m_location = Coord3D { z: 0.0, ..home }
        }
    }
    /// What a player has built far away, at the enemy's gate perhaps, is not built there again.
    pub fn bringAllHome(w: &mut Now, this: Idx<AIPlayer>) {
        let Some(this) = w.down::<_, Self>(this) else { return };
        let (player, far) = (w[this].m_player, w[this].m_baseRadius + 500.0);
        for i in 0..w[player].m_pBuildList.len() {
            let info = &w[player].m_pBuildList[i];
            if distSqr(&info.m_location, &w[this].m_baseCenter) < far * far || !isMissing(w, info) {
                continue;
            }
            if let Some(plan) = findTemplate(w, &info.m_templateName) {
                Self::bringHome(w, this, plan, i)
            }
        }
    }
    /// It could not be built at its place. If he has the money and somebody who builds, the next one in the list has its turn, and this one looks for a place at home then.
    pub fn buildLater(w: &mut Now, this: Idx<AIPlayer>, plan: ThingTemplateRef, i: usize) {
        let Some(this) = w.down::<_, Self>(this) else { return };
        let (player, place) = (w[this].m_player, w[w[this].m_player].m_pBuildList[i].m_location);
        let cost = ThingTemplate::calcCostToBuild(w, plan, Some(player));
        if w[player].m_money.countMoney() < cost as u32 || AIPlayer::findDozer(w, this.up(), &place).is_none() {
            return;
        }
        Self::bringHome(w, this, plan, i);
        let info = w[player].m_pBuildList.remove(i);
        w[player].m_pBuildList.push(info)
    }

    // ---- what he finds when he comes

    /// All that he has and that stands, in the order in which it lies in the logic
    pub fn standing(w: &W, player: Idx<Player>) -> Vec<Obj> {
        AIPlayer::allOwn(w, player).into_iter().filter(|obj| isStanding(w, *obj)).collect()
    }
    /// He has just come: what his clocks begin with, and what of the base is there already.
    /// `start`: where the map has the place of this player
    pub fn begin(w: &mut Now, this: Idx<Self>, start: Option<Coord3D>) {
        let (now, money) = (w.getFrame(), w[w[this].m_player].m_money.countMoney());
        let [strike, settles, count] = [90, SETTLING, 30].map(|it| now + seconds(w, it) as u32);
        let it = &mut w[this];
        (it.m_nextStrike, it.m_settles, it.m_money, it.m_nextCount) = (strike, settles, money, count);
        // What he finds has not waited at home for an army since the game began.
        it.m_war.m_gathersSince = now;
        Self::learnBase(w, this, start)
    }
    /// Where he looks for his base: at the command center, else where he began, else in the middle of what he has.
    fn homeOf(w: &W, structures: &[Obj], start: Option<Coord3D>) -> Coord3D {
        if let Some(center) = structures.iter().find(|obj| Object::isKindOf(w, **obj, KindOfType::KINDOF_COMMANDCENTER)) {
            return *w[*center].getPosition();
        }
        let isThere = |start: &Coord3D| structures.is_empty() || structures.iter().any(|obj| distSqr(w[*obj].getPosition(), start) < BASE * BASE);
        start.filter(isThere).unwrap_or_else(|| {
            let count = structures.len() as Real;
            let add = |home: Coord3D, pos: &Coord3D| Coord3D { x: home.x + pos.x / count, y: home.y + pos.y / count, z: 0.0 };
            structures.iter().fold(Coord3D::default(), |home, obj| add(home, w[*obj].getPosition()))
        })
    }
    /// The list of what his side builds, laid around his base, with what is there in its places, and behind it all else that he has.
    fn learnBase(w: &mut Now, this: Idx<Self>, start: Option<Coord3D>) {
        let (ai, player) = (this.up::<AIPlayer>(), w[this].m_player);
        let isOfBase = |obj: &Obj| {
            let is = |kind| Object::isKindOf(w, *obj, kind);
            is(KindOfType::KINDOF_STRUCTURE)
                && !is(KindOfType::KINDOF_MINE)
                && !hasStatus(w, *obj, ObjectStatusTypes::OBJECT_STATUS_RECONSTRUCTING)
                && (Object::isFactionStructure(w, *obj) || is(KindOfType::KINDOF_REBUILD_HOLE) || ProductionUpdate::of(w, *obj).is_some())
        };
        let structures: Vec<Obj> = Self::standing(w, player).into_iter().filter(isOfBase).collect();
        let home = Self::homeOf(w, &structures, start);
        let build = rules(w).TheAIData.m_sideBuildLists.iter().rfind(|it| it.m_side == w[player].m_side);
        let mut list: Vec<BuildListInfo> = build.map_or(Vec::new(), |build| build.m_buildList.iter().map(ofRules).collect());
        AISkirmishPlayer::layOut(w, &mut list, &home);

        let mut others = Vec::new();
        for obj in structures {
            let (thing, pos) = (thingOf(w, obj), *w[obj].getPosition());
            let isFree = |info: &BuildListInfo| {
                let plan = findTemplate(w, &info.m_templateName).filter(|_| info.m_objectID == ObjectID::INVALID_ID && thing.is_some());
                plan.is_some_and(|plan| rules(w).isEquivalentTo(plan, thing))
            };
            let mut best = None::<(usize, Real)>;
            // What stands far away is none of the base, whose size follows from the list.
            for (i, info) in list.iter().enumerate().filter(|(_, info)| distSqr(&pos, &home) < BASE * BASE && isFree(info)) {
                let distance = distSqr(&info.m_location, &pos);
                if best.is_none_or(|(_, nearest)| distance < nearest) {
                    best = Some((i, distance))
                }
            }
            match best {
                Some((i, _)) => settle(w, &mut list[i], obj),
                None => others.push(obj),
            }
        }
        // as in newMap: the first time counts too
        list.iter_mut().filter(|info| info.m_objectID == ObjectID::INVALID_ID).for_each(BuildListInfo::incrementNumRebuilds);
        w[player].m_pBuildList = list;
        AIPlayer::computeCenterAndRadiusOfBase(w, ai);
        for obj in others {
            let thing = thingOf(w, obj);
            let name = if thing.is_some() { rules(w).thing(thing).getName().clone() } else { AsciiString::default() };
            let mut info = BuildListInfo { m_templateName: name, ..Default::default() };
            settle(w, &mut info, obj);
            w[player].m_pBuildList.insert(0, info)
        }

        let mut centers = Vec::new();
        for i in 0..w[player].m_pBuildList.len() {
            let Some(obj) = w.findObjectByID(w[player].m_pBuildList[i].m_objectID) else { continue };
            if hasStatus(w, obj, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
                continue;
            }
            AIPlayer::checkForSupplyCenter(w, ai, i, obj);
            if w[player].m_pBuildList[i].m_isSupplyBuilding {
                w[player].m_pBuildList[i].m_currentGatherers = 0;
                centers.push((i, obj))
            }
        }
        Self::assignGatherers(w, player, &centers)
    }
    /// Whoever brings supplies belongs to the nearest center from now on. Who stands about and can do nothing else begins with it.
    fn assignGatherers(w: &mut Now, player: Idx<Player>, centers: &[(usize, Obj)]) {
        for obj in Self::standing(w, player) {
            let truck = Object::getSupplyTruckAI(w, obj).filter(|_| Object::isKindOf(w, obj, KindOfType::KINDOF_HARVESTER) && w[obj].m_containedBy.is_none());
            let Some(truck) = truck else { continue };
            if !isGathering(w, truck) {
                let isFull = w[obj].m_contain.is_some_and(|contain| ContainModuleInterface::getContainCount(w, contain) > 0);
                if Object::isKindOf(w, obj, KindOfType::KINDOF_DOZER) || !AIInterface::isIdle(w, truck) || isFull {
                    continue;
                }
                SupplyTruckInterface::setForceWantingState(w, truck, true)
            }
            let (preferred, pos) = (SupplyTruckInterface::getPreferredDockID(w, truck), *w[obj].getPosition());
            let mut best = centers.iter().copied().find(|(_, center)| w.getID(*center) == preferred);
            if best.is_none() {
                let far = |i: usize| distSqr(&w[player].m_pBuildList[i].m_location, &pos);
                best = centers.iter().copied().reduce(|best, it| if far(it.0) < far(best.0) { it } else { best });
                if let Some((_, center)) = best {
                    sendTo(w, obj, center)
                }
            }
            if let Some((i, _)) = best {
                w[player].m_pBuildList[i].m_currentGatherers += 1
            }
        }
    }
}
/// This building stands at this place of the list.
fn settle(w: &Now, info: &mut BuildListInfo, obj: Obj) {
    info.m_location = Coord3D { z: 0.0, ..*w[obj].getPosition() }; // All build list locations are ground relative.
    (info.m_angle, info.m_objectID, info.m_objectTimestamp) = (w[obj].getOrientation(), w.getID(obj), w.getFrame() + 1);
    info.m_underConstruction = hasStatus(w, obj, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
}
