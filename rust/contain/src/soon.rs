//! What others write at this hour and this crate calls already. Each goes as soon as theirs is there.

use crate::opencontain::order;
use ai::*;
use damage::*;
use enums::*;
use math::basetype::Coord3D;
use object::*;

/// The name of a sound of the thing, by what it is for
pub fn voice(w: &W, this: Obj, what: ThingTemplateAudioType) -> AsciiString {
    Object::getTemplate(w, this).m_audioarray[what.0 as usize].clone()
}
pub fn soundOf(w: &mut Now, from: Obj, name: &AsciiString) {
    if !name.is_empty() {
        let (who, pos) = (w.getID(from), *w[from].getPosition());
        show(w, Audience::Thing, Seen::Sound { name: name.clone(), who, pos })
    }
}
/// DieMuxData::isDieApplicable (rust-fighting: damage/src/dieapplicable.rs)
pub fn isDieApplicable(w: &W, d: &DieMuxData, obj: Obj, damageInfo: &DamageInfo) -> bool {
    let (status, level) = (w[obj].m_status, w[obj].m_experienceTracker.m_currentLevel);
    // The original shifts by one less than the number, and for 0 its processor takes 31.
    let has = |mask: u32, number: i32| mask & 1u32.wrapping_shl(number.wrapping_sub(1) as u32) != 0;
    has(d.m_deathTypes, damageInfo.in_.m_deathType.0)
        && has(d.m_veterancyLevels, level.0)
        && status.testForNone(d.m_exemptStatus)
        && status.testForAll(d.m_requiredStatus)
}
/// StealthUpdate::markAsDetected
pub fn markAsDetected(w: &mut Now, this: Obj) {
    if w[this].m_stealth.is_some() {
        StealthUpdate_markAsDetected(w, this, 0)
    }
}
/// AIUpdateInterface::getEnterTarget: where he wants in
pub fn getEnterTarget(w: &W, ai: Idx<AIUpdateInterface>) -> Option<Obj> {
    let states = [AIStateType::AI_ENTER, AIStateType::AI_GUARD_TUNNEL_NETWORK, AIStateType::AI_GET_REPAIRED];
    if states.iter().any(|state| w[ai].isInState(*state)) { AIStateMachine::getGoalObject(w, ai) } else { None }
}
/// How long somebody may take to get out of the way before he goes on with what he was at
const QUICK_EXIT: i32 = 10 * LOGICFRAMES_PER_SECOND;
/// AIUpdateInterface::doQuickExit: out, and then on with what he was at.
pub fn doQuickExit(w: &mut W, ai: Ai, path: Vec<Coord3D>) {
    let locked = std::mem::take(&mut w[ai].m_stateMachine.m_locked);
    let (states, limit) = (AIStateMachine::states(w, ai), frames(w, QUICK_EXIT));
    w[states].m_goalPath = path;
    AIStateMachine::setTemporaryState(w, ai, AIStateType::AI_FOLLOW_EXITPRODUCTION_PATH, limit);
    w[ai].m_stateMachine.m_locked = locked
}
pub fn wakeUpAndAttemptToTarget(w: &mut Now, ai: Ai) {
    if AIInterface::isIdle(w, ai.idx()) {
        let now = w.getFrame();
        (w[ai].m_nextMoodCheckTime, w[ai].m_randomlyOffsetMoodCheck) = (now, true)
    }
}
/// Object::isUsingAirborneLocomotor
pub fn isUsingAirborneLocomotor(w: &mut Now, this: Obj) -> bool {
    let mut isFlying = false;
    order(w, this, |w, ai| {
        let air = LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 as u32;
        isFlying = AIUpdateInterface::getCurLocomotor(w, ai).is_some_and(|loco| rules(w).TheLocomotorStore[loco.m_template].m_surfaces & air != 0)
    });
    isFlying
}
pub fn setPitchRate(physics: &mut PhysicsBehavior, pitch: Real) {
    physics.m_pitchRate = pitch;
    physics.setFlag(PhysicsBehavior_PhysicsFlagsType::HAS_PITCHROLLYAW, physics.m_pitchRate != 0.0 || physics.m_rollRate != 0.0 || physics.m_yawRate != 0.0)
}
pub fn setDamageState(w: &mut Now, this: Obj, newState: BodyDamageType) {
    if let Some(body) = Object::getActiveBody(w, this) {
        ActiveBody::setDamageState(w, this, body, newState)
    }
}
pub fn setCommandSetStringOverride(w: &mut Now, this: Obj, set: &AsciiString) {
    if let Some(more) = w[this].m_more {
        w[more].m_commandSetStringOverride = set.clone()
    }
}
const OFF_MAP: u8 = 8;
pub fn isOffMap(w: &W, this: Obj) -> bool {
    w[this].m_privateStatus & OFF_MAP != 0
}
/// ExitInterface::useSpawnRallyPoint: of a building that calls planes
pub fn useSpawnRallyPoint(w: &W, exit: Idx<BehaviorModule>) -> bool {
    exit.class() == classes::DEFAULT_PRODUCTION_EXIT_UPDATE && data::<DefaultProductionExitUpdateModuleData>(w, exit).m_useSpawnRallyPoint
}
/// Whether one of his modules does something by touching the other: rust-small's CrateCollideInterface
pub fn wouldLikeToCollideWith(_: &W, _: Obj, _: Obj) -> bool {
    false
}
pub fn aiHunt(w: &mut Now, it: Obj) {
    order(w, it, |w, ai| AIInterface::aiDoCommand(w, ai, &AICommandParms::new(AICommandType::AICMD_HUNT, CommandSourceType::CMD_FROM_AI)))
}
pub fn aiHackInternet(w: &mut Now, ai: Ai, source: CommandSourceType) {
    AIInterface::aiDoCommand(w, ai, &AICommandParms::new(AICommandType::AICMD_HACK_INTERNET, source))
}
pub fn aiGetHealed(w: &mut W, ai: Ai, healUnit: Obj, source: CommandSourceType) {
    AIInterface::aiDoCommand(w, ai, &AICommandParms { m_obj: Some(healUnit), ..AICommandParms::new(AICommandType::AICMD_GET_HEALED, source) })
}
/// Object::defect with a time of 0 (rust-powers: powers/src/objectpowers.rs)
pub fn defect(w: &mut Now, this: Obj, newTeam: Option<Idx<Team>>) {
    if w[this].m_team != newTeam {
        Object_setTeam(w, this, newTeam)
    }
}
/// TheCaveSystem, which rust-things keeps in GameLogic
#[derive(Default)]
pub struct CaveSystem(Vec<Option<TunnelTracker>>);
impl world::One for CaveSystem {
    const NUMBER: usize = ones::CAVE_SYSTEM;
}
impl xfer::State for CaveSystem {
    fn put(&self, _: &mut Vec<u8>) {}
    fn take(&mut self, _: &mut &[u8]) -> xfer::Result<()> {
        Ok(())
    }
}
pub fn caves<'a>(w: &'a W) -> &'a [Option<TunnelTracker>] {
    &w.the::<CaveSystem>().0
}
pub fn caves_mut<'a>(w: &'a mut Now) -> &'a mut Vec<Option<TunnelTracker>> {
    &mut w.the_mut::<CaveSystem>().0
}
/// All Caves are born with a default index, which could be new
pub fn registerNewCave(w: &mut Now, theIndex: i32) {
    const MOST: usize = 1 << 16;
    let Some(index) = usize::try_from(theIndex).ok().filter(|index| *index < MOST) else { return };
    let all = caves_mut(w);
    if all.len() <= index {
        all.resize_with(index + 1, || None)
    }
    all[index].get_or_insert_default();
}
