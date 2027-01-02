//! Not in the original: what a computer among many knows of the others, and how it finds somebody of whom it knows nothing any more.
//!
//! It knows what a person in its place knows: where everybody has begun, the buildings that it sees or has seen, and whoever stands in its sight now. So it is the same against people.
//! Of an enemy who has nothing left there and nothing that anybody has seen elsewhere nobody can say where he is. Then the map is divided into pieces, and squads go through them, those first that nobody has seen for longest,
//! again and again until he is gone. The armies go on against the others meanwhile. Whoever builds again is hunted first.

use crate::*;
use ground::TerrainLogic;
use math::trig::Sqrt;
use members::members;

/// The side of a piece of the map. Somebody who walks through its middle sees nearly all of it.
const PIECE: Real = 400.0;
/// So many go together, and so many of those who stand at home may be squads, if there is still somebody to make war on.
const SEEKERS: usize = 3;
const MOST_SQUADS: usize = 8;
/// An enemy of whom nobody knows more buildings than so many is hunted by the squads, and not only by armies.
const FEW_BUILDINGS: usize = 3;
/// What a squad sees in such a distance it goes for, before it looks any further.
const IN_REACH: Real = 1500.0;
/// It looks each second second: so many looks are four minutes.
const LOOKS_THAT_COUNT: u32 = 120;
/// A dozer is worth so much longer a way than a building: it builds the next one.
const DOZER_FIRST: Real = 0.25;

/// A building that it sees or has seen; of all else only what it sees now
pub fn knows(w: &W, me: Idx<Player>, obj: Obj) -> bool {
    let isHiding = hasStatus(w, obj, ObjectStatusTypes::OBJECT_STATUS_STEALTHED) && !hasStatus(w, obj, ObjectStatusTypes::OBJECT_STATUS_DETECTED);
    !isHiding
        && match Object_getShroudedStatus(w, obj, w[me].m_playerIndex) {
            ObjectShroudStatus::OBJECTSHROUD_CLEAR | ObjectShroudStatus::OBJECTSHROUD_PARTIAL_CLEAR => true,
            ObjectShroudStatus::OBJECTSHROUD_FOGGED => Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE),
            _ => false,
        }
}
/// His buildings that it knows of
pub fn knownBuildings<'w>(w: &'w W, me: Idx<Player>, him: Idx<Player>) -> impl Iterator<Item = Obj> + 'w {
    Player::structures(w, him).filter(move |obj| !w[*obj].isEffectivelyDead() && knows(w, me, *obj))
}
/// Where he has begun: that stands on the map for everybody.
pub(crate) fn startOf(w: &W, him: Idx<Player>) -> Option<Coord3D> {
    let name = format!("Player_{}_Start", w[him].m_mpStartIndex + 1);
    let ways = &w.the::<TerrainLogic>().m_waypoints;
    ways.getWaypointByName(name.as_bytes()).map(|way| ways.0[way].m_location)
}
/// The same, as long as nobody of this player has looked around there. (Not whether the map is black there: a match begins with a map that everybody knows and only the fog on it.)
pub fn unseenStart(w: &W, me: Idx<Player>, him: Idx<Player>) -> Option<Coord3D> {
    match &w[skirmishAI(w, me)?].m_war.m_starts {
        Some(starts) => starts.get(&w[him].m_playerIndex).copied(),
        None => startOf(w, him),
    }
}
/// The enemies of whom it does not know where they are
pub fn hiddenFrom(w: &W, me: Idx<Player>) -> Vec<Idx<Player>> {
    let isPlace = |him: &Idx<Player>| unseenStart(w, me, *him).is_some() || knownBuildings(w, me, *him).next().is_some();
    enemies(w, me).into_iter().filter(|him| !isPlace(him)).collect()
}

/// The pieces of the map: all of them of one size, and none goes beyond its edge.
struct Grid {
    lo: Coord3D,
    wide: usize,
    high: usize,
    /// How wide and how high each of them is
    each: (Real, Real),
}
impl Grid {
    fn of(w: &W) -> Grid {
        let all = TerrainLogic_getExtent(w);
        let (x, y) = (all.hi.x - all.lo.x, all.hi.y - all.lo.y);
        let (wide, high) = (((x / PIECE) as usize).max(1), ((y / PIECE) as usize).max(1));
        Grid { lo: all.lo, wide, high, each: (x / wide as Real, y / high as Real) }
    }
    fn middle(&self, i: usize) -> Coord3D {
        let (x, y) = ((i % self.wide) as Real + 0.5, (i / self.wide) as Real + 0.5);
        Coord3D { x: self.lo.x + x * self.each.0, y: self.lo.y + y * self.each.1, z: 0.0 }
    }
    fn pieceOf(&self, at: &Coord3D) -> usize {
        let along = |x: Real, each: Real, many: usize| ((if x > 0.0 { x / each } else { 0.0 }) as usize).min(many - 1);
        along(at.y - self.lo.y, self.each.1, self.high) * self.wide + along(at.x - self.lo.x, self.each.0, self.wide)
    }
}

#[members(Search)]
impl AISkirmishPlayer {
    /// In an army or in a squad
    pub fn isOut(w: &W, this: Idx<AISkirmishPlayer>, obj: Obj) -> bool {
        let (id, war) = (w.getID(obj), &w[this].m_war);
        war.m_armies.iter().any(|army| army.m_soldiers.contains(&id)) || war.m_search.iter().any(|squad| squad.m_soldiers.contains(&id))
    }
    /// Those go and look for somebody from now on.
    pub fn sendToSearch(w: &mut Now, this: Idx<AISkirmishPlayer>, soldiers: &[Obj], each: usize) {
        enlist(w, w[this].m_player, soldiers);
        for squad in soldiers.chunks(each) {
            let at = *w[squad[0]].getPosition();
            let m_soldiers = squad.iter().map(|obj| w.getID(*obj)).collect();
            w[this].m_war.m_search.push(Seekers { m_soldiers, m_goal: at })
        }
    }
    /// Who has nobody left to march against goes through the map with all that he has.
    pub fn search(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let me = w[this].m_player;
        // To find a name among all those of a large map is dear: that is done once.
        let mut starts = w[this].m_war.m_starts.take().unwrap_or_else(|| {
            let others = w.the::<PlayerList>().m_players.iter().copied().filter(|him| *him != me);
            others.filter_map(|him| Some((w[him].m_playerIndex, startOf(w, him)?))).collect()
        });
        starts.retain(|_, at| PartitionManager_getShroudStatusForPlayer(w, w[me].m_playerIndex, at) != CellShroudStatus::CELLSHROUD_CLEAR);
        w[this].m_war.m_starts = Some(starts);
        // Of each enemy whose start it has seen: how many of his buildings it knows of, and more than a few are as good as many. That is asked of all sixty-four side by side.
        let all = enemies(w, me);
        let few = |w: &Now, him| unseenStart(w, me, him).is_none().then(|| knownBuildings(w, me, him).take(FEW_BUILDINGS + 1).count());
        let known = w.ask_each(all.len(), |w, i| few(w, all[i]));
        let hidden = known.iter().filter(|known| **known == Some(0)).count();
        if hidden == 0 && w[this].m_war.m_search.is_empty() {
            w[this].m_war.m_seen = Vec::new();
            return;
        }
        // Who hides, or is nearly gone: what is seen of him now, and of his buildings what has ever been seen.
        let hunted: Vec<Idx<Player>> =
            all.iter().zip(&known).filter(|(_, known)| known.is_some_and(|known| known <= FEW_BUILDINGS)).map(|(him, _)| *him).collect();
        let isPrey = |obj: &Obj| {
            let counts = Object::isKindOf(w, *obj, KindOfType::KINDOF_STRUCTURE) || Object::isKindOf(w, *obj, KindOfType::KINDOF_DOZER);
            counts && !w[*obj].isEffectivelyDead() && knows(w, me, *obj)
        };
        let prey: Vec<Obj> = hunted.iter().flat_map(|him| Player::objects(w, *him)).filter(isPrey).collect();
        let isMine = |obj: &Obj| Object::getControllingPlayer(w, *obj) == Some(me) && !w[*obj].isEffectivelyDead();
        let living = |squad: &Seekers| -> Vec<Obj> { squad.m_soldiers.iter().filter_map(|id| w.findObjectByID(*id)).filter(isMine).collect() };
        let squads: Vec<(Vec<Obj>, Coord3D)> =
            w[this].m_war.m_search.iter().map(|squad| (living(squad), squad.m_goal)).filter(|squad| !squad.0.is_empty()).collect();
        if hunted.is_empty() {
            // Found and beaten: they come home, and go with the next army.
            let soldiers: Vec<Obj> = squads.into_iter().flat_map(|squad| squad.0).collect();
            let base = w[this].m_baseCenter;
            (w[this].m_war.m_search, w[this].m_war.m_seen) = (Vec::new(), Vec::new());
            setRecruitable(w, &soldiers, true);
            return AIGroup_groupAttackMoveToPosition(w, &soldiers, &base, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI);
        }
        // What is in sight now has been seen in this look. They are counted from 1, so that 0 is never.
        let (grid, index) = (Grid::of(w), w[me].m_playerIndex);
        let isSeen = |i: &usize| PartitionManager_getShroudStatusForPlayer(w, index, &grid.middle(*i)) == CellShroudStatus::CELLSHROUD_CLEAR;
        let seen: Vec<usize> = (0..grid.wide * grid.high).filter(isSeen).collect();
        let war = &mut w[this].m_war;
        war.m_looks += 1;
        war.m_seen.resize(grid.wide * grid.high, 0);
        seen.iter().for_each(|i| war.m_seen[*i] = war.m_looks);

        // Whoever builds again does it mostly near to where he was.
        let starts: Vec<Coord3D> = hunted.iter().filter_map(|him| startOf(w, *him)).collect();
        let mut goals: Vec<Coord3D> = squads.iter().map(|squad| squad.1).collect();
        let mut orders: Vec<(Vec<Obj>, Coord3D, Option<Obj>)> = Vec::new();
        let mut stay = Vec::new();
        for (i, (soldiers, goal)) in squads.iter().enumerate() {
            let (first, at) = (soldiers[0], middleOf(w, soldiers));
            let isWaiting = soldiers.iter().all(|obj| isIdle(w, *obj));
            let far = |obj: &Obj| {
                distSqr(w[*obj].getPosition(), &at) * if Object::isKindOf(w, *obj, KindOfType::KINDOF_DOZER) { DOZER_FIRST * DOZER_FIRST } else { 1.0 }
            };
            let reach = if hidden > 0 { IN_REACH * IN_REACH } else { Real::MAX };
            // From the nearest on: whether a way leads there is the long question.
            let mut near: Vec<(Obj, Real)> = prey.iter().map(|obj| (*obj, far(obj))).filter(|(_, far)| *far < reach).collect();
            near.sort_by(|a, b| a.1.total_cmp(&b.1));
            let found = near.into_iter().map(|(obj, _)| obj).find(|obj| Pathfinder_isQuickPathAvailable(w, first, w[*obj].getPosition()));
            // Who stands is there, or cannot come any nearer: both is as good as seen, or he would be sent there for ever.
            let (piece, looks) = (grid.pieceOf(goal), w[this].m_war.m_looks);
            if isWaiting {
                w[this].m_war.m_seen[piece] = looks
            }
            let isOver = w[this].m_war.m_seen[piece] == looks;
            if let Some(found) = found {
                let to = *w[found].getPosition();
                let isDozer = Object::isKindOf(w, found, KindOfType::KINDOF_DOZER);
                if isWaiting || distSqr(&to, goal) > PIECE * PIECE {
                    orders.push((soldiers.clone(), to, isDozer.then_some(found)));
                    goals[i] = to
                }
            } else if isOver && let Some(next) = nextPiece(w, this, &grid, &at, Some(first), &starts, &goals) {
                orders.push((soldiers.clone(), next, None));
                goals[i] = next
            }
            stay.push(Seekers { m_soldiers: soldiers.iter().map(|obj| w.getID(*obj)).collect(), m_goal: goals[i] })
        }
        w[this].m_war.m_search = stay;
        for (soldiers, to, dozer) in orders {
            match dozer {
                Some(dozer) => AIGroup_groupAttackObject(w, &soldiers, dozer, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI),
                None => AIGroup_groupAttackMoveToPosition(w, &soldiers, &to, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI),
            }
        }
        // Planes see much on their way. Each goes by itself, and comes home alone.
        let planes = Self::idlePlanes(w, this);
        let base = w[this].m_baseCenter;
        for plane in planes.into_iter().filter(|_| hidden > 0) {
            let Some(next) = nextPiece(w, this, &grid, &base, None, &starts, &goals) else { break };
            goals.push(next);
            AIGroup_groupMoveToPosition(w, &[plane], &next, false, CommandSourceType::CMD_FROM_AI)
        }
        // More squads, out of those who stand at home: the fast ones first
        let mut soldiers = Self::atHome(w, this);
        let most = if hidden == all.len() { usize::MAX } else { MOST_SQUADS.min(1 + soldiers.len() / (4 * SEEKERS)) };
        let many = most.saturating_sub(w[this].m_war.m_search.len());
        soldiers.sort_by_key(|obj| (!Object::isKindOf(w, *obj, KindOfType::KINDOF_VEHICLE), w.getID(*obj)));
        soldiers.truncate(many.saturating_mul(SEEKERS));
        Self::sendToSearch(w, this, &soldiers, SEEKERS)
    }
}
/// The piece that nobody has seen for longest, and of those the nearest one, to the squad and to where one of those has begun whom it looks for, but none beside the goal of another squad. Who walks goes only where a way leads.
fn nextPiece(w: &Now, this: Idx<AISkirmishPlayer>, grid: &Grid, from: &Coord3D, walker: Option<Obj>, starts: &[Coord3D], goals: &[Coord3D]) -> Option<Coord3D> {
    let war = &w[this].m_war;
    let mut all: Vec<(u32, i64, usize)> = Vec::new();
    for (i, seen) in war.m_seen.iter().enumerate().filter(|(_, seen)| **seen < war.m_looks) {
        let at = grid.middle(i);
        if goals.iter().all(|goal| distSqr(goal, &at) > 4.0 * PIECE * PIECE) {
            // Some minutes more or less are the same, and then it is the way that counts.
            let age = if *seen == 0 { u32::MAX } else { (war.m_looks - seen) / LOOKS_THAT_COUNT };
            let start = starts.iter().map(|start| Sqrt(distSqr(start, &at))).min_by(Real::total_cmp).unwrap_or(0.0);
            all.push((u32::MAX - age, (Sqrt(distSqr(&at, from)) + start) as i64, i))
        }
    }
    all.sort();
    let canGo = |at: &Coord3D| walker.is_none_or(|walker| Pathfinder_isQuickPathAvailable(w, walker, at));
    all.into_iter().map(|(_, _, i)| grid.middle(i)).find(canGo)
}
