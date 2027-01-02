//! Not in the original: at whom the soldiers of a computer player of the level Brutal shoot. Left alone everybody takes the nearest one. Here each takes, among those whom he can reach from where he stands, the one of whom he takes away the most
//! in a second: rockets go to tanks and not to riflemen, and several shoot at one until he falls, and then at the next. It says so once a second at most to each, as somebody with a mouse could.

use crate::brutal::{costOf, within};
use crate::worth::{Fighter, fighter, isSoldierKind};
use crate::*;
use bitflags::KindOfMaskType;
use math::trig::Sqrt;
use members::members;

/// What is said now holds for so many seconds, so nobody else has to shoot at him who will be dead by then.
const SECONDS_AHEAD: Real = 2.0;
/// Whoever is half as good a target as the best one is left to who shoots at him already.
const GOOD_ENOUGH: Real = 0.6;

struct Prey {
    obj: Obj,
    at: Coord3D,
    kind: usize,
    /// What he is worth, by how dangerous he is
    worth: Real,
    /// What is left of his health, and what of that is not yet spoken for
    health: Real,
    left: Real,
}

/// Each kind once: what its template says of it
#[derive(Default)]
struct Kinds(Vec<(ThingTemplateRef, Fighter)>);
impl Kinds {
    fn of(&mut self, w: &W, thing: ThingTemplateRef) -> usize {
        self.0.iter().position(|(other, _)| *other == thing).unwrap_or_else(|| {
            self.0.push((thing, fighter(w, thing)));
            self.0.len() - 1
        })
    }
}

/// This kind has the power by which one locks on to somebody who drives.
pub(crate) fn canLock(w: &W, thing: ThingTemplateRef) -> bool {
    let powers = rules(w).thing(thing).m_behaviorModuleInfo.iter().filter_map(|module| rules(w).moduleDatas.find::<SpecialPowerModuleData>(module.data));
    let mut kinds = powers.map(|data| data.m_specialPowerTemplate).filter(|power| power.is_some()).map(|power| rules(w).specialPower(power).m_type);
    kinds.any(|kind| kind == SpecialPowerType::SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES)
}
/// The power by which he locks his weapon on to somebody who drives
fn lockOf(w: &W, it: Obj) -> Option<SpecialPowerTemplateRef> {
    const LOCKS: SpecialPowerType = SpecialPowerType::SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES;
    if !w[it].m_specialPowerBits.test(LOCKS) || w[it].m_containedBy.is_some() {
        return None;
    }
    let modules = w[it].m_behaviors.iter().filter_map(|module| w.down::<BehaviorModule, SpecialPowerModule>(*module));
    let mut powers = modules.map(|module| data::<SpecialPowerModuleData>(w, module).m_specialPowerTemplate);
    powers.find(|power| power.is_some() && rules(w).specialPower(*power).m_type == LOCKS)
}

/// He locks on to somebody just now: to his AI he is idle then.
pub(crate) fn isLocking(w: &W, it: Obj) -> bool {
    Object_isUsingAbility(w, it, SpecialPowerType::SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES)
}
/// Who can lock on to a vehicle does so: he reaches farther then, and fires twice as fast.
pub(crate) fn shootAt(w: &mut Now, shooter: Obj, whom: Obj) {
    let lock = lockOf(w, shooter).filter(|_| ways::LOCK() > 0.0 && Object::isKindOf(w, whom, KindOfType::KINDOF_VEHICLE));
    match lock.filter(|power| SpecialPowerModule_isReady(w, shooter, *power)) {
        Some(power) => AIGroup_groupDoSpecialPowerAtObject(w, &[shooter], rules(w).specialPower(power).m_id, whom, 0),
        None => AIGroup_groupAttackObject(w, &[shooter], whom, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI),
    }
}

#[members(Aims)]
impl AISkirmishPlayer {
    pub(crate) fn aim(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let (player, now) = (w[this].m_player, w.getFrame());
        let mut kinds = Kinds::default();
        let mut prey: Vec<Prey> = Vec::new();
        for it in w[this].m_brutal.m_known.iter().filter(|it| it.m_frame == now) {
            let Some(obj) = w.findObjectByID(it.m_id) else { continue };
            let thing = rules(w).thing(it.m_thing);
            let share = if isSoldierKind(thing) || thing.isKindOf(KindOfType::KINDOF_FS_BASE_DEFENSE) {
                1.0
            } else if thing.isAnyKindOf(KindOfMaskType::of([KindOfType::KINDOF_DOZER, KindOfType::KINDOF_HARVESTER])) {
                0.5
            } else {
                0.1
            };
            let health = within(it.m_health, 0.05, 1.0);
            prey.push(Prey { obj, at: it.m_pos, kind: kinds.of(w, it.m_thing), worth: thing.m_buildCost as Real * share + 50.0, health, left: health })
        }
        if prey.is_empty() {
            return w[this].m_brutal.m_aims.clear();
        }
        let isGun = |it: &Obj| {
            Object::isKindOf(w, *it, KindOfType::KINDOF_FS_BASE_DEFENSE)
                && !hasStatus(w, *it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
                && w[*it].m_ai.is_some()
        };
        let brutal = &w[this].m_brutal;
        let isBusy = |it: &Obj| {
            let id = w.getID(*it);
            Self::isLed(w, this, id)
                || brutal.m_patients.contains(&id)
                || brutal.m_scout == id
                || Self::isRaider(w, this, id)
                || brutal.m_captures.iter().any(|it| it.m_id == id)
                || brutal.m_troops.iter().any(|troop| troop.m_isComingHome && troop.m_soldiers.contains(&id))
        };
        let mut shooters: Vec<Obj> = Self::soldiers(w, player).into_iter().chain(Player::objects(w, player).filter(isGun)).filter(|it| !isBusy(it)).collect();
        // Who costs more chooses first.
        shooters.sort_by_key(|it| (-(costOf(w, *it) as i32), w.getID(*it)));
        let (mut aims, mut orders): (Vec<(ObjectID, ObjectID)>, Vec<(Obj, Obj)>) = (Vec::new(), Vec::new());
        for shooter in shooters {
            let (id, at, mine) = (w.getID(shooter), *w[shooter].getPosition(), kinds.of(w, w[shooter].m_template));
            let size = w[shooter].m_geometryInfo.getBoundingCircleRadius();
            let mut best = None::<(usize, Real, Real)>;
            let mut old = None::<(usize, Real, Real)>;
            let before = w[this].m_brutal.m_aims.iter().find(|(who, _)| *who == id).map(|(_, whom)| *whom);
            for (i, it) in prey.iter().enumerate() {
                let far = Sqrt(distSqr(&it.at, &at)) - size - w[it.obj].m_geometryInfo.getBoundingCircleRadius();
                if far > 400.0 {
                    continue;
                }
                let (bite, reach) = kinds.0[mine].1.biteAndReach(w, &kinds.0[it.kind].1);
                if bite <= 0.0 || far > reach || reach < 40.0 {
                    continue;
                }
                let score = bite * it.worth / it.health;
                if before == Some(w.getID(it.obj)) {
                    old = Some((i, score, bite))
                }
                if it.left > 0.0 && best.is_none_or(|best| score > best.1) {
                    best = Some((i, score, bite))
                }
            }
            let chosen = match (old, best) {
                (Some(old), Some(best)) if old.1 > best.1 * GOOD_ENOUGH => old,
                (Some(old), None) => old,
                (_, Some(best)) => best,
                _ => continue,
            };
            let it = &mut prey[chosen.0];
            it.left -= chosen.2 * SECONDS_AHEAD;
            let whom = w.getID(it.obj);
            aims.push((id, whom));
            if before != Some(whom) {
                orders.push((shooter, it.obj))
            }
        }
        for (shooter, whom) in orders {
            shootAt(w, shooter, whom)
        }
        w[this].m_brutal.m_aims = aims
    }
}
