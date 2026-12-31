//! A stand-in until the locomotors and the states of moving are there: who is sent somewhere turns and drives there in a straight line, as fast as his locomotor says, through whatever stands there.

use crate::aistates::{AIAttackStateMembers, AIUpdateInterfaceMembers};
use enums::*;
use math::basetype::Coord3D;
use math::trig::{Cos, Sin, Sqrt, normalizeAngle};
use math::wwmath::WWMath;
use object::*;
use weapons::WeaponMembers;
use world::notYet;

type AI = Mine<AIUpdateInterface>;

fn setMoving(w: &mut W, moves: bool) {
    let me = w.me();
    if w[me].m_modelCondition.test(ModelConditionFlagType::MODELCONDITION_MOVING) != moves {
        w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_MOVING, moves)
    }
}
fn stop(w: &mut W, this: AI) {
    w[this].m_straightTo = None;
    w[this].m_straightAt = ObjectID::INVALID_ID;
    setMoving(w, false)
}

pub fn update(w: &mut W, this: AI) {
    let me = w.me();
    if w[this].m_straightAt != ObjectID::INVALID_ID {
        let victim = w.findObjectByID(w[this].m_straightAt).filter(|victim| !w[*victim].isEffectivelyDead());
        let (Some(victim), Some(weapon)) = (victim, w[me].getCurrentWeapon()) else { return stop(w, this) };
        if Weapon::isWithinAttackRange(w, weapon, me.idx(), victim) {
            stop(w, this);
            return AIUpdateInterface::aiAttackObject(w, this, victim);
        }
        w[this].m_straightTo = Some(*w[victim].getPosition())
    }
    let Some(goal) = w[this].m_straightTo else { return };
    let locomotor = w.the::<FromPage>().locomotors.get(w[me].m_template.index()).copied().unwrap_or_default();
    if locomotor.is_none() {
        return stop(w, this);
    }
    notYet("locomotors");
    let t = &rules(w).TheLocomotorStore[rules(w).TheLocomotorStore.getFinalOverride(locomotor)];
    let (pos, angle) = (*w[me].getPosition(), w[me].getOrientation());
    let (dx, dy) = (goal.x - pos.x, goal.y - pos.y);
    let distance = Sqrt(dx * dx + dy * dy);
    if distance < 1.0 {
        return stop(w, this);
    }
    let turn = normalizeAngle(WWMath::Atan2(dy, dx) - angle);
    let turned = if turn > t.m_maxTurnRate {
        t.m_maxTurnRate
    } else if turn < -t.m_maxTurnRate {
        -t.m_maxTurnRate
    } else {
        turn
    };
    let above = pos.z - TerrainLogic_getLayerHeight(w, pos.x, pos.y, w[me].m_layer);
    let mut mtx = w[me].m_transform;
    mtx.Rotate_Z(turned);
    if turned == turn {
        let step = if t.m_maxSpeed < distance { t.m_maxSpeed } else { distance };
        let (x, y) = (pos.x + Cos(angle + turn) * step, pos.y + Sin(angle + turn) * step);
        mtx.Set_Translation(&vector(&Coord3D { x, y, z: TerrainLogic_getLayerHeight(w, x, y, w[me].m_layer) + above }))
    }
    setTransformMatrix(w, &mtx);
    setMoving(w, true)
}

fn each(w: &mut Now, group: &[Obj], order: impl Fn(&mut W, AI)) {
    for &object in group {
        let Some(ai) = w[object].m_ai else { continue };
        let w = &mut w.be(object);
        let this = w.mine(ai);
        if let Some(attack) = w[this].m_attackState.map(|it| w.mine(it))
            && w[attack].m_isActive
        {
            AIAttackState::onExit(w, attack, StateExitType::EXIT_RESET)
        }
        stop(w, this);
        order(w, this);
        let now = w.getFrame();
        w.awaken(this, now)
    }
}
pub fn groupMoveToPosition(w: &mut Now, group: &[Obj], pos: &Coord3D, _addWaypoint: bool, _: CommandSourceType) {
    each(w, group, |w, this| w[this].m_straightTo = Some(*pos))
}
pub fn groupIdle(w: &mut Now, group: &[Obj], _: CommandSourceType) {
    each(w, group, |_, _| {})
}
pub fn groupAttackObject(w: &mut Now, group: &[Obj], victim: Obj, _maxShotsToFire: i32, _: CommandSourceType) {
    let id = w.getID(victim);
    each(w, group, |w, this| w[this].m_straightAt = id)
}
