//! Not in the original: who rides in what. A soldier who shoots out of a vehicle is as fast as it, and nobody runs over him, gasses or burns him as long as it drives. So a computer player of the level Brutal fills each vehicle out of which one can
//! shoot before it sets out, trains for the seats that are empty and builds vehicles for those who walk, and lets everybody out of one that is nearly gone. It asks each thing for its seats, so it holds for every army that has such a vehicle.

use crate::brutal::costOf;
use crate::troops::healthOf;
use crate::troops::within2D;
use crate::worth::fighter;
use crate::*;
use members::members;

/// Whoever is farther away does not run after it.
const NEAR_ENOUGH: Real = 600.0;

/// The seats of this kind from which one shoots, 0 for whoever has none or flies
pub(crate) fn seatsOfKind(w: &W, thing: ThingTemplateRef) -> i32 {
    let thing = rules(w).thing(thing);
    if !thing.isKindOf(KindOfType::KINDOF_VEHICLE) || thing.isKindOf(KindOfType::KINDOF_AIRCRAFT) {
        return 0;
    }
    let datas = &rules(w).moduleDatas;
    let seats = |module: &ModuleInfo| {
        let fires = datas.find::<OpenContainModuleData>(module.data).is_some_and(|it| it.m_passengersAllowedToFire);
        datas.find::<TransportContainModuleData>(module.data).filter(|_| fires).map(|it| it.m_slotCapacity)
    };
    thing.m_behaviorModuleInfo.iter().find_map(seats).unwrap_or(0)
}
/// On foot, and with a weapon that reaches out of a vehicle
pub(crate) fn isRiderKind(w: &W, thing: ThingTemplateRef) -> bool {
    let it = rules(w).thing(thing);
    it.isKindOf(KindOfType::KINDOF_INFANTRY) && it.m_transportSlotCount == 1 && fighter(w, thing).reach() >= ways::RIDERS_REACH()
}
pub(crate) fn crewOf(w: &W, it: Obj) -> Vec<Obj> {
    let holds = |contain: &Idx<OpenContain>| ContainModuleInterface::isPassengerAllowedToFire(w, *contain, None);
    w[it].m_contain.filter(holds).map_or(Vec::new(), |contain| ContainModuleInterface::getContainedItemsList(w, contain))
}

/// Its seats from which one shoots. One that is nearly gone has none.
fn seatsOf(w: &W, it: Obj) -> i32 {
    if healthOf(w, it) > ways::LAST() { seatsOfKind(w, w[it].m_template) } else { 0 }
}

#[members(Rides)]
impl AISkirmishPlayer {
    /// Its vehicles with seats, wherever they are
    fn rides(w: &W, this: Idx<AISkirmishPlayer>) -> Vec<Obj> {
        Self::soldiers(w, w[this].m_player).into_iter().filter(|it| seatsOf(w, *it) > 0).collect()
    }
    /// One of its factories makes such vehicles, or it has one.
    pub(crate) fn hasRides(w: &Now, this: Idx<AISkirmishPlayer>) -> bool {
        let isMaker = |it: &Obj| {
            !hasStatus(w, *it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
                && economy::buttonsOf(w, *it).any(|button| {
                    button.m_command == GUICommandType::GUI_COMMAND_UNIT_BUILD && button.m_thingTemplate.is_some() && seatsOfKind(w, button.m_thingTemplate) > 0
                })
        };
        Self::buildings(w, w[this].m_player).iter().any(isMaker) || !Self::rides(w, this).is_empty()
    }
    /// Somebody is on his way to it.
    pub(crate) fn isBoarding(w: &W, this: Idx<AISkirmishPlayer>, id: ObjectID) -> bool {
        w[this].m_brutal.m_boards.iter().any(|(who, what)| *who == id || *what == id)
    }
    /// It waits at home for more of its crew.
    pub(crate) fn waitsForCrew(w: &W, this: Idx<AISkirmishPlayer>, it: Obj) -> bool {
        let seats = seatsOf(w, it);
        seats > 0 && ways::RIDE() > 0.0 && (Self::isBoarding(w, this, w.getID(it)) || (crewOf(w, it).len() as Real) < ways::FULL() * seats as Real)
    }
    /// Who waits at home goes into the vehicles that wait there, the fullest first.
    pub(crate) fn board(w: &mut Now, this: Idx<AISkirmishPlayer>, reserve: &[Obj]) {
        let isGoing = |(who, what): &(ObjectID, ObjectID)| {
            let (who, what) = (w.findObjectByID(*who), w.findObjectByID(*what));
            let hasRoom = |what: Obj, who: Obj| {
                seatsOf(w, what) > 0 && w[what].m_contain.is_some_and(|contain| ContainModuleInterface::isValidContainerFor(w, contain, who, true))
            };
            matches!((who, what), (Some(who), Some(what))
                if !w[who].isEffectivelyDead() && !w[what].isEffectivelyDead() && w[who].m_containedBy.is_none() && !isIdle(w, who) && hasRoom(what, who))
        };
        let mut boards: Vec<(ObjectID, ObjectID)> = w[this].m_brutal.m_boards.iter().copied().filter(isGoing).collect();
        let mut walkers: Vec<Obj> =
            reserve.iter().copied().filter(|it| isRiderKind(w, w[*it].m_template) && !boards.iter().any(|(who, _)| *who == w.getID(*it))).collect();
        let mut rides: Vec<(i32, Obj)> = Vec::new();
        for &it in reserve {
            let seats = seatsOf(w, it);
            let coming = boards.iter().filter(|(_, what)| *what == w.getID(it)).count();
            let left = seats - (crewOf(w, it).len() + coming) as i32;
            if left > 0 {
                rides.push((left, it))
            }
        }
        rides.sort_by_key(|(left, it)| (*left, w.getID(*it)));
        let mut orders: Vec<(Obj, Obj)> = Vec::new();
        for (left, ride) in rides {
            let (at, id) = (*w[ride].getPosition(), w.getID(ride));
            for _ in 0..left {
                let nearest = walkers
                    .iter()
                    .enumerate()
                    .map(|(i, it)| (distSqr(w[*it].getPosition(), &at), i))
                    .fold(None::<(Real, usize)>, |best, it| if best.is_none_or(|best| it.0 < best.0) { Some(it) } else { best });
                let Some((_, i)) = nearest.filter(|(far, _)| *far < NEAR_ENOUGH * NEAR_ENOUGH) else { break };
                let who = walkers.remove(i);
                boards.push((w.getID(who), id));
                orders.push((who, ride))
            }
        }
        for (who, ride) in orders {
            AIGroup_groupEnter(w, &[who], ride, CommandSourceType::CMD_FROM_AI)
        }
        w[this].m_brutal.m_boards = boards
    }
    /// So many seats are empty, and so many walk who could sit on one
    pub(crate) fn seatsAndWalkers(w: &W, this: Idx<AISkirmishPlayer>) -> (i32, i32) {
        let seats = Self::rides(w, this).into_iter().map(|it| seatsOf(w, it) - crewOf(w, it).len() as i32).sum();
        let walkers = Self::soldiers(w, w[this].m_player).into_iter().filter(|it| isRiderKind(w, w[*it].m_template)).count();
        (seats, walkers as i32)
    }
    /// How much more or less it wants one of this kind for the sake of seats: whom a seat waits for, and a vehicle for those who walk
    pub(crate) fn wishForCrew(w: &W, kind: ThingTemplateRef, crews: (i32, i32), hasRides: bool) -> Real {
        let (seats, walkers) = crews;
        if ways::RIDE() <= 0.0 || !hasRides {
            return 1.0;
        }
        let own = seatsOfKind(w, kind);
        if own > 0 {
            if walkers - seats >= (own + 1) / 2 { ways::CREW() } else { 1.0 }
        } else if isRiderKind(w, kind) {
            if seats > walkers {
                ways::CREW()
            } else if walkers - seats >= ways::WALKERS() as i32 {
                0.0
            } else {
                1.0
            }
        } else if rules(w).thing(kind).isKindOf(KindOfType::KINDOF_INFANTRY) {
            ways::RIFLES()
        } else {
            1.0
        }
    }
    /// A vehicle that is nearly gone takes nobody with it. True: somebody is still inside, and it has to wait for him.
    pub(crate) fn letOut(w: &mut Now, it: Obj) -> bool {
        let crew = crewOf(w, it);
        if crew.is_empty() || healthOf(w, it) > ways::LAST() || seatsOfKind(w, w[it].m_template) == 0 {
            return false;
        }
        AIGroup_groupEvacuate(w, &[it], CommandSourceType::CMD_FROM_AI);
        true
    }
    /// Who has got out of his vehicle far from home goes on with whoever is near.
    pub(crate) fn joinThoseOut(w: &mut Now, this: Idx<AISkirmishPlayer>, reserve: &[Obj], front: &Coord3D) {
        let isOut = |it: &Obj| isRiderKind(w, w[*it].m_template) && !within2D(w[*it].getPosition(), front, 900.0);
        let out: Vec<Obj> = reserve.iter().copied().filter(isOut).collect();
        for it in out {
            let at = *w[it].getPosition();
            let troop = (0..w[this].m_brutal.m_troops.len()).find(|i| {
                let troop = &w[this].m_brutal.m_troops[*i];
                let soldiers: Vec<Obj> = troop.m_soldiers.iter().filter_map(|id| w.findObjectByID(*id)).collect();
                troop.m_duty != Duty::Unseen && !soldiers.is_empty() && within2D(&middleOf(w, &soldiers), &at, 500.0)
            });
            if let Some(i) = troop {
                let id = w.getID(it);
                w[this].m_brutal.m_troops[i].m_soldiers.push(id)
            }
        }
    }
    pub(crate) fn costWithCrew(w: &W, it: Obj) -> Real {
        costOf(w, it) + crewOf(w, it).into_iter().map(|it| costOf(w, it)).sum::<Real>()
    }
}
