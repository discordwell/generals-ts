//! Not in the original: how a computer player wages war when more than eight play (`isManyPlayers`). The original's knows one opponent. It hates the nearest one until he is crippled, sends each team off by itself as soon as the clock of its
//! scripts strikes, and sees only him when somebody stands before its base. Among many
//!
//! - it goes for whoever is near and weak, for who strikes it, and for who grows too large, and asks anew every few seconds,
//! - what its scripts train gathers at home until it is stronger than what it will meet, or has waited long enough, and then all of it sets out together,
//! - an army goes on from building to building, parts into squads when nobody can stop it any more, and then goes for the next enemy from where it stands. It comes home when the base is in danger and not strong enough alone,
//! - when those who are out are too weak for whom they fight, the next army helps them and attacks nobody else,
//! - who grows no more sets out with nearly all that he has: a war without supplies comes to its end too,
//! - planes fly where an army is, or against who stands in the base, and by themselves when there are many of them: its scripts send each team of them once, and then they would stand at home for ever,
//! - a superweapon strikes when an army is there, or when it has waited a while, and not everybody strikes the same one.
//!
//! What it knows of others: how much somebody has, which the original's scripts ask too; but where his things stand only as far as it has seen them (search.rs).

use crate::*;
use math::trig::Sqrt;
use members::members;
use weapons::ObjectWeapons as _;

/// How often it looks around: whom it fights, and who has struck it
const SECONDS_BETWEEN_LOOKS: i32 = 5;
/// What is left of an old blow at each look: after half a minute a third of it
const BLOWS_FADE: Real = 0.85;
/// So many blows lately are a war, and not a stray shell.
const MANY_BLOWS: Real = 10.0;
/// A distance that does not count, in units of the map: beside each other is beside each other
const NEAR: Real = 1000.0;
/// The square of a distance longer than any map
const FAR_AWAY: Real = 1.0e10;
/// What an army is worth that nobody needs to fear, in money
const SMALL_ARMY: Real = 3000.0;
/// Whom it has chosen it keeps unless another one is so much better.
const LOYALTY: Real = 0.65;
/// Who strikes it is so much nearer.
const REVENGE: Real = 0.6;
/// Each who is after somebody already makes him so much farther, so that not all go for the same one.
const CROWD: Real = 0.35;
/// So many times as large as the others in the middle is a giant, and everybody sees the danger.
const GIANT: Real = 2.5;
const DANGER: Real = 0.4;
/// What lies so far outside of the base as it was laid out is still at home.
const AROUND_THE_BASE: Real = 600.0;
/// So many seconds a team may be in the making before its soldiers go with an army all the same.
const WAITS_FOR_A_TEAM: i32 = 90;
/// An army has arrived when it is so near, and a superweapon helps it.
const ARRIVED: Real = 1500.0;
/// Whoever has so many times less than an army cannot stop it any more: then it goes in squads of so many.
const HELPLESS: Real = 4.0;
const SQUAD: usize = 8;
/// So far before the others somebody waits for them.
const AHEAD: Real = 400.0;
/// But not so near to where they go
const IN_SIGHT: Real = 900.0;
/// An army that has not come so far in so many seconds, and does not fight, stands.
const A_STEP: Real = 150.0;
const STANDS_AT_MOST: i32 = 60;
/// Whatever brings so many dollars a minute is worth a way that is so much longer.
const EARNS_MUCH: Real = 500.0;
const PURSE: Real = 0.6;
/// So many planes fly to one goal. Without an army that needs them they wait until there are so many goals' worth of them.
const WING: usize = 4;
const WINGS_OF_A_RAID: usize = 3;
/// So many superweapons may strike one player in a minute.
const MOST_STRIKES: usize = 3;
/// Who has not got so much stronger at home in so many seconds, in money, grows no more.
const GROWS_BY: Real = 3000.0;
const LOOKS_BACK: i32 = 60;
/// For so many soldiers at home there may be one more army out than the level says.
const MANY_AT_HOME: usize = 80;
/// An army has to be one larger for so many seconds that the war has lasted.
const SECONDS_FOR_ONE_MORE: u32 = 120;

/// What a level can do with its armies
pub struct Generalship {
    /// So many armies may be out at the same time.
    fronts: usize,
    /// So many seconds it gathers at most, if it has the smallest army then
    patience: u32,
    smallest: usize,
    /// So much stronger than the other one it wants to be before it sets out earlier
    caution: Real,
}
const EASY: Generalship = Generalship { fronts: 1, patience: 300, smallest: 6, caution: 1.5 };
const MEDIUM: Generalship = Generalship { fronts: 1, patience: 210, smallest: 12, caution: 1.3 };
const HARD: Generalship = Generalship { fronts: 2, patience: 180, smallest: 18, caution: 1.2 };
/// Seconds, more than any war has
const NEVER: u32 = 1_000_000;

/// What one knows of another player
#[derive(Clone, Copy, Default)]
struct Strength {
    /// What his fighters and his guns have cost
    army: Real,
    /// What his buildings have cost
    worth: Real,
    /// How far the nearest building is that is known of him, or the place where he has begun, as long as nobody has been there. None: nobody knows where he is.
    far: Option<Real>,
}
impl Strength {
    fn size(&self) -> Real {
        self.army + self.worth
    }
}
fn within(x: Real, lo: Real, hi: Real) -> Real {
    if x < lo {
        lo
    } else if x > hi {
        hi
    } else {
        x
    }
}
/// He fights, and is neither a building nor somebody who only works.
pub fn isFighter(w: &W, obj: Obj) -> bool {
    w[obj].m_ai.is_some() && !w[obj].isEffectivelyDead() && fights(Object::getTemplate(w, obj))
}
fn fights(thing: &ThingTemplate) -> bool {
    let works = [
        KindOfType::KINDOF_STRUCTURE,
        KindOfType::KINDOF_DOZER,
        KindOfType::KINDOF_HARVESTER,
        KindOfType::KINDOF_MONEY_HACKER,
        KindOfType::KINDOF_PROJECTILE,
        KindOfType::KINDOF_DRONE,
    ];
    thing.isKindOf(KindOfType::KINDOF_CAN_ATTACK) && !works.into_iter().any(|kind| thing.isKindOf(kind))
}
/// A fighter on the ground who goes where he is told: nobody in a bunker or a transport, and no slave of a building or a mob
fn isSoldier(w: &W, obj: Obj) -> bool {
    isFighter(w, obj)
        && w[obj].m_containedBy.is_none()
        && !Object::isKindOf(w, obj, KindOfType::KINDOF_AIRCRAFT)
        && !Object::isKindOf(w, obj, KindOfType::KINDOF_IMMOBILE)
        && SlavedUpdate_getSlaverID(w, obj) == ObjectID::INVALID_ID
}
/// Somebody who fights against this player and is nearer to his base than to his own: neighbours have their bases so close to each other that guards of one stand at the edge of the other.
pub fn isInvader(w: &W, me: Idx<Player>, obj: Obj) -> bool {
    let baseOf = |player: Idx<Player>| w[player].m_ai.map(|ai| w[ai].m_baseCenter);
    let at = w[obj].getPosition();
    let farFrom = |player: Option<Idx<Player>>| player.and_then(baseOf).map_or(FAR_AWAY, |base| distSqr(at, &base));
    isFighter(w, obj) && getRelationship(w, me, obj) == Relationship::ENEMIES && farFrom(Some(me)) < farFrom(Object::getControllingPlayer(w, obj))
}
/// The nearest one that `me` knows of and to which these soldiers, or the first of them, can go: some stand on islands. What earns much is worth a longer way. As long as he knows of none it is the place where that one has begun.
fn nearestBuilding(w: &W, me: Idx<Player>, player: Idx<Player>, soldiers: &[Obj]) -> Option<Coord3D> {
    let (first, middle) = (*soldiers.first()?, middleOf(w, soldiers));
    let weigh = |obj: Obj| {
        let (at, earns) = (*w[obj].getPosition(), worthOf(w, obj) >= EARNS_MUCH);
        (at, distSqr(&at, &middle) * if earns { PURSE * PURSE } else { 1.0 })
    };
    let mut all: Vec<(Coord3D, Real)> = knownBuildings(w, me, player).map(weigh).collect();
    if all.is_empty() {
        all.extend(unseenStart(w, me, player).map(|at| (at, 0.0)))
    }
    all.sort_by(|a, b| a.1.total_cmp(&b.1));
    all.into_iter().map(|(at, _)| at).find(|at| Pathfinder_isQuickPathAvailable(w, first, at))
}
fn costOf(w: &W, obj: Obj) -> Real {
    Object::getTemplate(w, obj).m_buildCost as Real
}
fn strengthOf(w: &W, me: Idx<Player>, player: Idx<Player>, from: &Coord3D) -> Strength {
    let (mut it, mut nearest) = (Strength::default(), None::<Real>);
    let mut count = |template: ThingTemplateRef, hasAI: bool, many: i32| {
        let thing = &rules(w).TheThingFactory[template];
        let cost = thing.m_buildCost as Real * many as Real;
        if thing.isKindOf(KindOfType::KINDOF_STRUCTURE) {
            *if thing.isKindOf(KindOfType::KINDOF_FS_BASE_DEFENSE) { &mut it.army } else { &mut it.worth } += cost
        } else if hasAI && fights(thing) {
            it.army += cost
        }
    };
    // All computers ask it of all players, again and again.
    match belongingsNow(w, player) {
        Some(his) => his.kinds.iter().for_each(|kind| count(kind.template, kind.hasAI, kind.live)),
        None => Player::objects(w, player).filter(|obj| !w[*obj].isEffectivelyDead()).for_each(|obj| count(w[obj].m_template, w[obj].m_ai.is_some(), 1)),
    }
    for obj in Player::structures(w, player) {
        let far = distSqr(w[obj].getPosition(), from);
        if nearest.is_none_or(|nearest| far < nearest) && !w[obj].isEffectivelyDead() && knows(w, me, obj) {
            nearest = Some(far)
        }
    }
    it.far = nearest.or_else(|| unseenStart(w, me, player).map(|at| distSqr(&at, from))).map(Sqrt);
    it
}
/// Whoever still plays and is an enemy of this one
pub fn enemies(w: &W, me: Idx<Player>) -> Vec<Idx<Player>> {
    let isEnemy = |player: &Idx<Player>| {
        w[*player].m_isPlayableSide && w[*player].m_defaultTeam.is_some_and(|team| Player::getRelationship(w, me, Some(team)) == Relationship::ENEMIES)
    };
    let all = w.the::<PlayerList>().m_players.iter().copied();
    all.filter(isEnemy).filter(|player| Player::hasAnyObjects(w, *player)).collect()
}
pub fn skirmishAI(w: &W, player: Idx<Player>) -> Option<Idx<AISkirmishPlayer>> {
    w.down(w[player].m_ai?)
}
fn enemyOf(w: &W, player: Idx<Player>) -> Option<Idx<Player>> {
    w[skirmishAI(w, player)?].m_currentEnemy
}

#[members(War)]
impl AISkirmishPlayer {
    pub(crate) fn isTimeForWar(w: &W, this: Idx<AISkirmishPlayer>) -> bool {
        isTimeFor(w, 7 * w[this].m_playerIndex as u32, 2 * stepsPerSecond(w))
    }
    /// Everything of its war that is not asked by scripts. They do not all think in the same step.
    pub fn wageWar(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        if Self::isTimeForWar(w, this) {
            w.timed("leadArmies", |w| Self::leadArmies(w, this));
            w.timed("search", |w| Self::search(w, this));
            w.timed("callStrays", |w| Self::callStrays(w, this));
            w.timed("setOut", |w| Self::setOut(w, this));
            w.timed("flyOut", |w| Self::flyOut(w, this))
        }
    }

    // ---- whom

    /// Whom it fights from now on, and when it thinks of that again
    pub fn chooseEnemy(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let (every, turn) = (seconds(w, SECONDS_BETWEEN_LOOKS) as u32, w[this].m_playerIndex as u32);
        w[this].m_frameToCheckEnemy = (w.getFrame() / every + 1) * every + turn * 7 % every;
        Self::countBlows(w, this, every);
        let base = w[this].m_baseCenter;
        let current = w[this].m_currentEnemy;
        // When nobody knows where anybody is its scripts still want a name.
        let anybody = || enemies(w, w[this].m_player).first().copied();
        w[this].m_currentEnemy = Self::bestEnemy(w, this, &base, current, &[]).or_else(anybody)
    }
    /// Of those of whom it knows where they are: who is the best to fight for whoever stands `from` there: near, weak, somebody who strikes me or who has grown too large, and not one whom all the others fight already
    fn bestEnemy(w: &Now, this: Idx<AISkirmishPlayer>, from: &Coord3D, current: Option<Idx<Player>>, but: &[u8]) -> Option<Idx<Player>> {
        Self::enemiesByWorth(w, this, from, current, but).first().copied()
    }
    /// All of them, the best one first
    fn enemiesByWorth(w: &Now, this: Idx<AISkirmishPlayer>, from: &Coord3D, current: Option<Idx<Player>>, but: &[u8]) -> Vec<Idx<Player>> {
        let me = w[this].m_player;
        let all = enemies(w, me);
        // With sixty-four who play that is to look at thousands of things.
        let strengths = askEach(w, all.len(), |w, i| strengthOf(w, me, all[i], from));
        let mine = strengthOf(w, me, me, from);
        let whole = strengths.iter().map(Strength::size).sum::<Real>() + mine.size();
        let after: Vec<Option<Idx<Player>>> = all.iter().map(|other| enemyOf(w, *other)).collect();
        let mut scores = Vec::new();
        for (&enemy, his) in all.iter().zip(&strengths).filter(|(enemy, _)| !but.contains(&w[**enemy].m_playerIndex)) {
            let Some(far) = his.far else { continue };
            let middle = (whole - his.size()) / all.len() as Real;
            // Whom it fights already stays one until he is much smaller, or it would change its mind with each of his buildings.
            let giant = if current == Some(enemy) { GIANT * 0.7 } else { GIANT };
            let isGiant = all.len() > 1 && his.size() > giant * middle && his.size() > giant * 0.5 * mine.size();
            // Who is after him already, and how strong he is beside me: both count for nothing with a giant, since all stand against him.
            let many = all.iter().zip(&after).filter(|(other, whom)| **other != enemy && **whom == Some(enemy)).count();
            let strength = within((his.army + SMALL_ARMY) / (mine.army + SMALL_ARMY), 0.25, 3.0);
            let mut score = (far + NEAR) * if isGiant { DANGER } else { strength * (1.0 + CROWD * many as Real) };
            let blows = w[this].m_war.m_blows.get(&w[enemy].m_playerIndex).copied().unwrap_or(0.0);
            score *= 1.0 - (1.0 - REVENGE) * within(blows / MANY_BLOWS, 0.0, 1.0);
            if current == Some(enemy) {
                score *= LOYALTY
            }
            scores.push((enemy, score))
        }
        scores.sort_by(|a, b| a.1.total_cmp(&b.1));
        scores.into_iter().map(|(enemy, _)| enemy).collect()
    }
    /// Whose shots have hit something of mine since the last look, and how many of my things
    fn countBlows(w: &mut Now, this: Idx<AISkirmishPlayer>, every: u32) {
        let (me, since) = (w[this].m_player, w.getFrame().saturating_sub(every));
        let hitter = |w: &Now, obj: Obj| {
            let body = Object::getActiveBody(w, obj)?;
            let at = w[body].m_lastDamageTimestamp;
            let source = w.findObjectByID(w[body].m_lastDamageInfo.in_.m_sourceID).filter(|_| at != u32::MAX && at >= since)?;
            Object::getPlayerIndex(w, source)
        };
        let hits: Vec<u8> = Player::objects(w, me).filter_map(|obj| hitter(w, obj)).collect();
        let blows = &mut w[this].m_war.m_blows;
        blows.values_mut().for_each(|it| *it *= BLOWS_FADE);
        blows.retain(|_, it| *it > 0.1);
        for player in hits {
            *blows.entry(player).or_default() += 1.0
        }
    }

    // ---- armies

    fn generalship(w: &W, this: Idx<AISkirmishPlayer>) -> Generalship {
        match w[this].m_difficulty {
            GameDifficulty::DIFFICULTY_EASY => EASY,
            GameDifficulty::DIFFICULTY_NORMAL => MEDIUM,
            // It has no money from nowhere that makes good what an army loses that goes too early. So it sets out when it is the stronger one, and never by the clock.
            GameDifficulty::DIFFICULTY_BRUTAL => Generalship { patience: NEVER, caution: ways::CAUTION(), ..HARD },
            _ => HARD,
        }
    }
    fn isAtHome(w: &W, this: Idx<AISkirmishPlayer>, at: &Coord3D) -> bool {
        let far = w[this].m_baseRadius + AROUND_THE_BASE;
        distSqr(at, &w[this].m_baseCenter) < far * far
    }
    /// A team that is still being made is waited for, but not for ever: what it lacks may never come.
    fn isReady(w: &W, this: Idx<AISkirmishPlayer>, obj: Obj) -> bool {
        let hasWaited = |team: Idx<Team>| {
            let began = w[this].m_teamBuildQueue.iter().find(|queued| queued.m_team == Some(team)).map_or(0, |queued| queued.m_frameStarted);
            began + seconds(w, WAITS_FOR_A_TEAM) as u32 <= w.getFrame()
        };
        w[obj].m_team.is_some_and(|team| w[team].m_active || hasWaited(team))
    }
    /// Who stands at home and belongs to no army
    fn atHome(w: &W, this: Idx<AISkirmishPlayer>) -> Vec<Obj> {
        Player::objects(w, w[this].m_player)
            .filter(|obj| isSoldier(w, *obj) && Self::isReady(w, this, *obj) && Self::isAtHome(w, this, w[*obj].getPosition()) && !Self::isOut(w, this, *obj))
            .collect()
    }
    /// The fighters of others who stand in its base
    fn invaders(w: &W, this: Idx<AISkirmishPlayer>) -> Vec<Obj> {
        let all = w.the::<PlayerList>().enemiesOf(w[this].m_playerIndex);
        let far = w[this].m_baseRadius + AROUND_THE_BASE;
        let isOne = |obj: Obj| isInvader(w, w[this].m_player, obj) && knows(w, w[this].m_player, obj);
        let found = iterateObjectsInRangeOf(w, all, Around::Pos(w[this].m_baseCenter), far, DistanceCalculationType::FROM_CENTER_2D, isOne);
        found.into_iter().map(|(obj, _)| obj).collect()
    }
    /// What they are worth
    fn dangerAtHome(w: &W, this: Idx<AISkirmishPlayer>) -> Real {
        Self::invaders(w, this).into_iter().map(|obj| costOf(w, obj)).sum()
    }
    /// A new army, when one may be out and it is strong enough
    fn setOut(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let (general, now) = (Self::generalship(w, this), w.getFrame());
        let mut soldiers = Self::atHome(w, this);
        let all: Real = soldiers.iter().map(|obj| costOf(w, *obj)).sum();
        // When the supplies of the map are gone nobody gets stronger by waiting. Then whoever has something goes, with nearly all of it, and the war comes to an end.
        let isOver = |since: u32| now - since > seconds(w, LOOKS_BACK) as u32;
        let growsNoMore = isOver(w[this].m_war.m_hadSince) && all < w[this].m_war.m_hadAtHome + GROWS_BY && now > seconds(w, 600) as u32;
        let smallest = if growsNoMore { general.smallest / 2 } else { general.smallest };
        if isOver(w[this].m_war.m_hadSince) && !growsNoMore {
            (w[this].m_war.m_hadAtHome, w[this].m_war.m_hadSince) = (all, now)
        }
        if soldiers.len() < smallest || Self::dangerAtHome(w, this) > all * 0.5 {
            return;
        }
        // Small beside what stands at home is no front any more, and who has very many can bear another one.
        let (me, base) = (w[this].m_player, w[this].m_baseCenter);
        let armies = &w[this].m_war.m_armies;
        let mut fronts: Vec<u8> = armies.iter().filter(|army| army.m_soldiers.len() * 3 > soldiers.len()).map(|army| army.m_whom).collect();
        fronts.sort();
        fronts.dedup();
        let mayOpen = fronts.len() < general.fronts + soldiers.len() / MANY_AT_HOME;
        let sent = |whom: u8| -> Real {
            let ids = armies.iter().filter(|army| army.m_whom == whom).flat_map(|army| &army.m_soldiers);
            ids.filter_map(|id| w.findObjectByID(*id)).map(|obj| costOf(w, obj)).sum()
        };
        // Those who are out already and too weak for whom they fight get help before anybody else is attacked, or it would fight everybody and finish nobody. Else it is another one.
        let list = w.the::<PlayerList>();
        let isWeak = |whom: &u8| {
            let his = strengthOf(w, me, list.getNthPlayer(*whom), &base);
            his.size() > 0.0 && sent(*whom) < his.army * general.caution
        };
        let weak = fronts.iter().copied().find(isWeak).map(|whom| list.getNthPlayer(whom));
        let current = w[this].m_currentEnemy;
        // Some can be reached by nobody who walks: then it is the next best.
        let other = || {
            let all = if mayOpen { Self::enemiesByWorth(w, this, &base, current, &fronts) } else { Vec::new() };
            all.into_iter().find(|enemy| nearestBuilding(w, me, *enemy, &soldiers).is_some())
        };
        let isAlone = enemies(w, me).len() == 1;
        let Some(enemy) = weak.or_else(other).or(current.filter(|_| isAlone || fronts.is_empty())) else { return };
        let Some(m_goal) = nearestBuilding(w, me, enemy, &soldiers) else { return };
        let his = strengthOf(w, me, enemy, &base);
        let waited = now.wrapping_sub(w[this].m_war.m_gathersSince) / stepsPerSecond(w);
        // Who is clearly the stronger one, with those who are there already, goes at once. Else it waits, and the longer the war the larger the army has to be; but not for ever, since the other one grows too.
        let large = general.smallest + (w.getFrame() / stepsPerSecond(w) / SECONDS_FOR_ONE_MORE) as usize;
        let isTime = waited > general.patience && soldiers.len() >= large || waited > general.patience * 3 / 2;
        let isStronger = all + sent(w[enemy].m_playerIndex) > his.army * general.caution && (weak.is_none() || soldiers.len() >= large);
        if !isStronger && !isTime && !growsNoMore {
            return;
        }
        // A fifth stays: those who stand nearest to the middle of the base. Against the last enemy fewer will do: there is nobody else who could come.
        soldiers.sort_by_key(|obj| (distSqr(w[*obj].getPosition(), &base) as i64, w.getID(*obj)));
        let mut stays = all * if growsNoMore || isAlone { 0.1 } else { 0.2 };
        soldiers.retain(|obj| {
            let isGuard = stays > 0.0;
            stays -= costOf(w, *obj);
            !isGuard
        });
        enlist(w, me, &soldiers);
        let army = Army {
            m_soldiers: soldiers.iter().map(|obj| w.getID(*obj)).collect(),
            m_whom: w[enemy].m_playerIndex,
            m_goal,
            m_stoodAt: base,
            m_stoodSince: now,
            m_foughtLast: now,
            ..Default::default()
        };
        AIGroup_groupAttackMoveToPosition(w, &soldiers, &army.m_goal, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI);
        let war = &mut w[this].m_war;
        war.m_armies.push(army);
        war.m_gathersSince = now;
        (war.m_hadAtHome, war.m_hadSince) = (0.0, now)
    }
    /// Where its armies go next
    fn leadArmies(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let armies = std::mem::take(&mut w[this].m_war.m_armies);
        if armies.is_empty() {
            return;
        }
        let me = w[this].m_player;
        let atHome: Real = Self::atHome(w, this).iter().map(|obj| costOf(w, *obj)).sum();
        // The guns of the base count too, but the original's computers never have many: an army is called when the others are the stronger ones.
        let danger = Self::dangerAtHome(w, this);
        let isInDanger = danger > SMALL_ARMY && danger > atHome * 1.5;
        let mut stays = Vec::new();
        for mut army in armies {
            let isMine = |obj: &Obj| Object::getControllingPlayer(w, *obj) == Some(me) && isSoldier(w, *obj);
            let soldiers: Vec<Obj> = army.m_soldiers.iter().filter_map(|id| w.findObjectByID(*id)).filter(isMine).collect();
            // The rest of a beaten army is none any more: it comes home and goes with the next one.
            let base = w[this].m_baseCenter;
            if soldiers.len() * 3 < Self::generalship(w, this).smallest {
                if !soldiers.is_empty() {
                    setRecruitable(w, &soldiers, true);
                    AIGroup_groupMoveToPosition(w, &soldiers, &base, false, CommandSourceType::CMD_FROM_AI)
                }
                continue;
            }
            army.m_soldiers = soldiers.iter().map(|obj| w.getID(*obj)).collect();
            let middle = middleOf(w, &soldiers);
            if army.m_isHome && !isInDanger && Self::isAtHome(w, this, &middle) {
                setRecruitable(w, &soldiers, true);
                continue; // It is at home again, and the next army begins with it.
            }
            // It comes back only if that is shorter than to go on.
            let isNearHome = distSqr(&middle, &base) < distSqr(&middle, &army.m_goal) * 2.0;
            if isInDanger && !army.m_isHome && isNearHome && !Self::isAtHome(w, this, &middle) {
                (army.m_isHome, army.m_goal) = (true, base);
                AIGroup_groupAttackMoveToPosition(w, &soldiers, &base, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI)
            } else if !army.m_isHome && !Self::goOn(w, this, &mut army, &soldiers, &middle) {
                Self::sendToSearch(w, this, &soldiers, SQUAD);
                continue;
            }
            stays.push(army)
        }
        w[this].m_war.m_armies = stays
    }
    /// Who stands somewhere and belongs to nobody, neither to a team nor to an army, comes home: what his scripts have forgotten, and after loading all whose army nobody knows any more.
    fn callStrays(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let (me, base) = (w[this].m_player, w[this].m_baseCenter);
        let isStray = |obj: &Obj| {
            isSoldier(w, *obj)
                && w[*obj].m_team == w[me].m_defaultTeam
                && isIdle(w, *obj)
                && !Self::isAtHome(w, this, w[*obj].getPosition())
                && !Self::isOut(w, this, *obj)
        };
        let strays: Vec<Obj> = Player::objects(w, me).filter(isStray).collect();
        if !strays.is_empty() {
            setRecruitable(w, &strays, true);
            AIGroup_groupAttackMoveToPosition(w, &strays, &base, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI)
        }
    }
    /// The nearest building of the one against whom it fights, as seen from the army. When nobody knows of any, the next enemy from there. false: nobody knows where anybody is.
    fn goOn(w: &mut Now, this: Idx<AISkirmishPlayer>, army: &mut Army, soldiers: &[Obj], middle: &Coord3D) -> bool {
        let (me, now) = (w[this].m_player, w.getFrame());
        if distSqr(middle, &army.m_stoodAt) > A_STEP * A_STEP {
            (army.m_stoodAt, army.m_stoodSince) = (*middle, now)
        }
        if soldiers.iter().any(|obj| isAttacking(w, *obj)) {
            army.m_foughtLast = now
        }
        // It stands there and fights with nobody, or for very long whatever it does: there is no way to him, and it goes for somebody else. A siege is neither.
        let isLonger = |since: u32, most: i32| now - since > seconds(w, most) as u32;
        let isStuck =
            isLonger(army.m_stoodSince, STANDS_AT_MOST) && isLonger(army.m_foughtLast, STANDS_AT_MOST / 2) || isLonger(army.m_stoodSince, 4 * STANDS_AT_MOST);
        let whom = w.the::<PlayerList>().getNthPlayer(army.m_whom);
        let goal = nearestBuilding(w, me, whom, soldiers);
        let (whom, goal) = match goal.filter(|_| !isStuck) {
            Some(goal) => (whom, goal),
            None => {
                army.m_stoodSince = now;
                let others = Self::enemiesByWorth(w, this, middle, None, &[army.m_whom]);
                let next = others.into_iter().find_map(|next| Some((next, nearestBuilding(w, me, next, soldiers)?)));
                match next {
                    Some(next) => next,
                    None if goal.is_none() => return false,
                    // There is nobody else: each squad tries another way.
                    None => {
                        Self::sweep(w, me, soldiers, whom);
                        return true;
                    }
                }
            }
        };
        let his = strengthOf(w, me, whom, middle);
        let hasGoal = distSqr(&goal, &army.m_goal) < NEAR;
        (army.m_whom, army.m_goal) = (w[whom].m_playerIndex, goal);
        // Who can hardly fight any more is not besieged house by house: the army parts, and each squad goes for another building, or he builds faster than they fall.
        let all: Real = soldiers.iter().map(|obj| costOf(w, *obj)).sum();
        if !isStuck && his.army * HELPLESS < all {
            Self::sweep(w, me, soldiers, whom);
            return true;
        }
        // Who is faster than the others waits for them on the way, so that an army arrives as one and not man by man.
        let ahead = if isStuck { Vec::new() } else { aheadOf(w, soldiers, &army.m_goal) };
        let halted: Vec<Obj> = ahead.iter().copied().filter(|obj| !isIdle(w, *obj) && !isAttacking(w, *obj)).collect();
        AIGroup_groupIdle(w, &halted, CommandSourceType::CMD_FROM_AI);
        // Whoever is at work is left alone.
        let idle: Vec<Obj> = soldiers.iter().copied().filter(|obj| (isStuck || isIdle(w, *obj)) && !ahead.contains(obj)).collect();
        if !idle.is_empty() && (!hasGoal || idle.len() * 4 > soldiers.len()) {
            AIGroup_groupAttackMoveToPosition(w, &idle, &army.m_goal, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI)
        }
        true
    }
    /// Each squad goes for the building that is nearest to it, and not two for the same one as long as there are others. Who is at work is left alone.
    fn sweep(w: &mut Now, me: Idx<Player>, soldiers: &[Obj], whom: Idx<Player>) {
        let all: Vec<Coord3D> = knownBuildings(w, me, whom).map(|obj| *w[obj].getPosition()).collect();
        let mut left = Vec::new();
        for squad in soldiers.chunks(SQUAD) {
            if left.is_empty() {
                left = all.clone()
            }
            let at = middleOf(w, squad);
            // From the nearest on: whether a way leads there is the long question.
            let mut near: Vec<(usize, Real)> = left.iter().enumerate().map(|(i, goal)| (i, distSqr(goal, &at))).collect();
            near.sort_by(|a, b| a.1.total_cmp(&b.1));
            let Some((i, _)) = near.into_iter().find(|(i, _)| Pathfinder_isQuickPathAvailable(w, squad[0], &left[*i])) else { continue };
            let goal = left.swap_remove(i);
            let idle: Vec<Obj> = squad.iter().copied().filter(|obj| isIdle(w, *obj)).collect();
            if !idle.is_empty() {
                AIGroup_groupAttackMoveToPosition(w, &idle, &goal, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI)
            }
        }
    }
    /// By the clock of its scripts it is time for an attack. What its teams are to do then its armies do here; but superweapons and generals' powers wait for the same word, and strike when an army is there, or when they have waited too long.
    pub fn mayLaunch(w: &Now, this: Idx<AISkirmishPlayer>) -> bool {
        w[this].m_war.m_armies.iter().any(|army| hasArrived(w, army)) || hasWaited(w, w[this].m_player)
    }
    pub fn idlePlanes(w: &W, this: Idx<AISkirmishPlayer>) -> Vec<Obj> {
        let isOne = |obj: &Obj| {
            let isPlane = isFighter(w, *obj) && Object::isKindOf(w, *obj, KindOfType::KINDOF_AIRCRAFT) && w[*obj].m_containedBy.is_none();
            isPlane && isIdle(w, *obj) && Self::isReady(w, this, *obj)
        };
        Player::objects(w, w[this].m_player).filter(isOne).collect()
    }
    /// Planes that stand idle: first against whoever is in the base, then with an army that is where it goes, each wing against something else. When no army needs them, many of them go for what earns most for the enemy, or what he has paid most for.
    fn flyOut(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let (me, planes) = (w[this].m_player, Self::idlePlanes(w, this));
        if planes.len() < WING {
            return;
        }
        let current = Self::getAiEnemy(w, this);
        let mut goals = Self::invaders(w, this);
        let armies = &w[this].m_war.m_armies;
        if goals.is_empty()
            && let Some(army) = armies.iter().find(|army| hasArrived(w, army))
        {
            // What shoots at the army comes first.
            let isGoal = |obj: &Obj| !w[*obj].isEffectivelyDead() && distSqr(w[*obj].getPosition(), &army.m_goal) < ARRIVED * ARRIVED && knows(w, me, *obj);
            goals = Player::objects(w, w.the::<PlayerList>().getNthPlayer(army.m_whom)).filter(isGoal).collect();
            goals.sort_by_key(|obj| {
                let isGun = isFighter(w, *obj) || Object::isKindOf(w, *obj, KindOfType::KINDOF_FS_BASE_DEFENSE);
                (!isGun, distSqr(w[*obj].getPosition(), &army.m_goal) as i64, w.getID(*obj))
            })
        } else if goals.is_empty()
            && planes.len() >= WING * WINGS_OF_A_RAID
            && let Some(enemy) = current
        {
            goals = knownBuildings(w, me, enemy).collect();
            goals.sort_by_key(|obj| (-worthOf(w, *obj) as i64, -costOf(w, *obj) as i64, w.getID(*obj)))
        }
        let mut orders = Vec::new();
        for wing in planes.chunks(WING) {
            let can = |goal: &Obj| {
                let how = AbleToAttackType::ATTACK_NEW_TARGET;
                weapons::isPossible(Object::getAbleToAttackSpecificObject(w, wing[0], how, Some(*goal), CommandSourceType::CMD_FROM_AI))
            };
            let Some(i) = goals.iter().position(can) else { continue };
            orders.push((wing, goals.remove(i)))
        }
        for (wing, goal) in orders {
            AIGroup_groupAttackObject(w, wing, goal, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI)
        }
    }

    // ---- superweapons

    /// Whom a superweapon strikes: the one against whom an army is out, or else the one whom it fights. But not the same one all at once: who has just been struck so often that little can be left is left to those who have fired, and the
    /// richest of the others nearby gets it.
    pub fn whomToStrike(w: &mut Now, this: Idx<AISkirmishPlayer>) -> Option<Idx<Player>> {
        let current = Self::getAiEnemy(w, this);
        let (me, base) = (w[this].m_player, w[this].m_baseCenter);
        let list = w.the::<PlayerList>();
        let fought = w[this].m_war.m_armies.iter().filter(|army| !army.m_isHome).map(|army| list.getNthPlayer(army.m_whom));
        let isThere = |enemy: Idx<Player>| knownBuildings(w, me, enemy).next().is_some() || unseenStart(w, me, enemy).is_some();
        let isFree = |enemy: &Idx<Player>| isThere(*enemy) && strikesOn(w, *enemy) < MOST_STRIKES;
        if let Some(enemy) = fought.chain(current).find(isFree) {
            return Some(enemy);
        }
        let all = enemies(w, me).into_iter().filter(isFree);
        let others =
            all.map(|player| (player, strengthOf(w, me, player, &base))).map(|(player, his)| (player, his.worth / (his.far.unwrap_or(FAR_AWAY) + NEAR)));
        others.fold(None::<(Idx<Player>, Real)>, |best, it| if best.is_none_or(|best| it.1 > best.1) { Some(it) } else { best }).map(|it| it.0).or(current)
    }
    /// It has fired there.
    pub fn hasStruck(w: &mut Now, this: Idx<AISkirmishPlayer>, whom: Idx<Player>, at: &Coord3D) {
        let (now, whom) = (w.getFrame(), w[whom].m_playerIndex);
        let war = &mut w[this].m_war;
        (war.m_struckAt, war.m_struckWhom, war.m_struckFrame) = (*at, whom, now)
    }
}
/// Where its land ends towards each enemy against whom it has an army out: of its own buildings the nearest one to where that army fights. A factory there is half the way.
pub fn frontsOf(w: &W, this: Idx<AISkirmishPlayer>) -> Vec<Coord3D> {
    let mine: Vec<Coord3D> = knownBuildings(w, w[this].m_player, w[this].m_player).map(|obj| *w[obj].getPosition()).collect();
    let armies = w[this].m_war.m_armies.iter().filter(|army| !army.m_isHome);
    armies.filter_map(|army| mine.iter().copied().min_by(|a, b| distSqr(a, &army.m_goal).total_cmp(&distSqr(b, &army.m_goal)))).collect()
}
/// It is so near to where it goes that planes and superweapons help it.
fn hasArrived(w: &W, army: &Army) -> bool {
    let first = army.m_soldiers.iter().find_map(|id| w.findObjectByID(*id));
    !army.m_isHome && first.is_some_and(|obj| distSqr(w[obj].getPosition(), &army.m_goal) < ARRIVED * ARRIVED)
}
/// One of his superweapons has been ready for so many seconds.
const WAITS_FOR_ARMY: i32 = 30;
fn hasWaited(w: &W, player: Idx<Player>) -> bool {
    let long = seconds(w, WAITS_FOR_ARMY) as u32;
    let isOld = |obj: Obj| {
        let module = w[obj].m_behaviors.iter().find_map(|module| w.down::<BehaviorModule, SpecialPowerModule>(*module));
        module.is_some_and(|module| SpecialPowerModule::isReady(w, module) && SpecialPowerModule::getReadyFrame(w, module) + long < w.getFrame())
    };
    Player::withPower(w, player).any(|obj| Object::isKindOf(w, obj, KindOfType::KINDOF_FS_SUPERWEAPON) && isOld(obj))
}
/// How many computers have fired a superweapon at him in the last minute. Everybody hears that one is on its way.
fn strikesOn(w: &W, player: Idx<Player>) -> usize {
    let (whom, now) = (w[player].m_playerIndex, w.getFrame());
    let isOn = |war: &War| war.m_struckFrame != 0 && war.m_struckWhom == whom && war.m_struckFrame + seconds(w, 60) as u32 > now;
    w.the::<PlayerList>().m_players.iter().filter(|other| skirmishAI(w, **other).is_some_and(|ai| isOn(&w[ai].m_war))).count()
}
/// Those of an army who are so far before the last quarter of it that they should wait, and who waits already until the others are nearly there. In sight of the enemy nobody waits.
fn aheadOf(w: &Now, soldiers: &[Obj], goal: &Coord3D) -> Vec<Obj> {
    let far: Vec<(Obj, Real)> = soldiers.iter().map(|obj| (*obj, Sqrt(distSqr(w[*obj].getPosition(), goal)))).collect();
    let mut sorted: Vec<Real> = far.iter().map(|(_, far)| *far).collect();
    sorted.sort_by(Real::total_cmp);
    let last = sorted[sorted.len() * 3 / 4];
    let isAhead = |(obj, far): &(Obj, Real)| *far > IN_SIGHT && *far + if isIdle(w, *obj) { AHEAD * 0.4 } else { AHEAD } < last;
    far.into_iter().filter(isAhead).map(|(obj, _)| obj).collect()
}
fn isAttacking(w: &Now, obj: Obj) -> bool {
    w[obj].m_ai.and_then(|ai| w[ai].m_attackState).is_some_and(|attack| w[attack].m_isActive)
}
/// They leave their teams, whose scripts would call them back, and which the factories make anew only when nobody is in them any more.
pub fn enlist(w: &mut Now, me: Idx<Player>, soldiers: &[Obj]) {
    let home = w[me].m_defaultTeam;
    for &obj in soldiers {
        if w[obj].m_team != home {
            Object_setTeam(w, obj, home)
        }
    }
    setRecruitable(w, soldiers, false)
}
/// May new teams take them?
pub fn setRecruitable(w: &mut Now, soldiers: &[Obj], may: bool) {
    for ai in soldiers.iter().filter_map(|obj| w[*obj].m_ai).collect::<Vec<_>>() {
        w[ai].m_isRecruitable = may
    }
}
pub fn middleOf(w: &W, soldiers: &[Obj]) -> Coord3D {
    let sum = soldiers.iter().map(|obj| w[*obj].getPosition()).fold((0.0, 0.0), |(x, y), at| (x + at.x, y + at.y));
    let many = soldiers.len() as Real;
    Coord3D { x: sum.0 / many, y: sum.1 / many, z: 0.0 }
}
/// The word of its scripts for an attack: does it count now?
pub fn mayLaunch(w: &Now, player: Idx<Player>) -> bool {
    skirmishAI(w, player).is_none_or(|ai| AISkirmishPlayer::mayLaunch(w, ai))
}
/// A team that is told by its scripts to attack somebody far away: soldiers at home wait for the army instead. Aircraft go by themselves, and so does who is out already.
pub fn waitsForArmy(w: &W, player: Idx<Player>, team: Idx<Team>) -> bool {
    isManyPlayers(w)
        && skirmishAI(w, player).is_some_and(|ai| {
            let isWaiting = |obj: Obj| isSoldier(w, obj) && AISkirmishPlayer::isAtHome(w, ai, w[obj].getPosition());
            Team::members(w, team).any(isWaiting) && AISkirmishPlayer::dangerAtHome(w, ai) == 0.0
        })
}
