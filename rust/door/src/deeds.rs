//! What a thing is at, as the buttons and the pointer ask it: words whose meaning src/rust/twins.ts has too.

use ai::{AIStateMachine, AIUpdateInterfaceMembers};
use air::{ChinookAIUpdate, JetAIUpdate};
use economy::{ProductionUpdate, RebuildHoleBehavior, SpawnBehavior, SupplyTruckAIUpdate, SupplyWarehouseDockUpdate, WorkerAIUpdate, waitsForWork, workOf};
use enums::*;
use object::*;
use powers::{BattlePlanUpdate, HackInternetAIUpdate, OCLUpdate, ObjectObjectPowers, OverchargeBehavior, SpecialAbilityUpdate, StickyBombUpdate};
use world::{Class, Idx, Is, W, World};

/// A frame of this game, or how many of them, in 30ths of a second. What never comes does not come there either.
pub fn frames(steps: u32, frame: u32) -> u32 {
    if frame == u32::MAX { frame } else { (frame as u64 * 30).div_ceil(steps as u64) as u32 }
}

/// What a thing has or not for as long as it is there, so that nobody looks for it in every frame.
#[derive(Clone, Default)]
pub struct Kind {
    pub production: Option<Idx<ProductionUpdate>>,
    isDozer: bool,
    hacker: Option<Idx<HackInternetAIUpdate>>,
    overcharge: Option<Idx<OverchargeBehavior>>,
    plans: Option<Idx<BattlePlanUpdate>>,
    dock: Option<Idx<DockUpdate>>,
    /// An airfield, or a carrier
    pub hasPlaces: bool,
    pub hole: Option<Idx<RebuildHoleBehavior>>,
    warehouse: Option<Idx<SupplyWarehouseDockUpdate>>,
    truck: Option<Idx<SupplyTruckAIUpdate>>,
    worker: Option<Idx<WorkerAIUpdate>>,
    spawner: Option<Idx<SpawnBehavior>>,
    bomb: Option<Idx<StickyBombUpdate>>,
    timer: Option<Idx<OCLUpdate>>,
    isSlave: bool,
    chinook: Option<Idx<ChinookAIUpdate>>,
    jet: Option<Idx<JetAIUpdate>>,
    /// Modules that an upgrade sets off
    upgrades: Vec<(IsExecuted, Idx<BehaviorModule>)>,
    /// Whether the page shows what its weapons are at
    pub hasWeapons: bool,
}
type IsExecuted = fn(&World, Idx<BehaviorModule>) -> bool;
pub fn kindOf(w: &W, object: Obj) -> Kind {
    let (rules, it) = (rules(w), &w[object]);
    let template = &rules.TheThingFactory[it.m_template];
    fn module<T: Class + Is<BehaviorModule>>(it: &Object) -> Option<Idx<T>> {
        it.m_behaviors.iter().find_map(|module| module.down())
    }
    let buttons = rules.TheControlBar.m_commandSets.iter().find(|(_, set)| set.m_name == template.m_commandSetString);
    let isOfWeapon = |button: &CommandButtonRef| {
        button.is_some()
            && matches!(rules.commandButton(*button).m_command, GUICommandType::GUI_COMMAND_FIRE_WEAPON | GUICommandType::GUI_COMMAND_SWITCH_WEAPON)
    };
    let hasMarks = |weapon: &WeaponTemplateRef| weapon.is_some() && rules.TheWeaponStore[*weapon].m_isShowsAmmoPips;
    Kind {
        production: module(it),
        isDozer: template.m_kindof.test(KindOfType::KINDOF_DOZER),
        hacker: it.m_ai.and_then(|ai| ai.down()),
        overcharge: module(it),
        plans: module(it),
        dock: it.m_behaviors.iter().find_map(|module| w.down(*module)),
        hole: module(it),
        warehouse: module(it),
        truck: it.m_ai.and_then(|ai| w.down(ai)),
        worker: it.m_ai.and_then(|ai| ai.down()),
        spawner: module(it),
        bomb: module(it),
        timer: module(it),
        isSlave: Object::getSlavedUpdate(w, object).is_some(),
        chinook: it.m_ai.and_then(|ai| w.down(ai)),
        jet: it.m_ai.and_then(|ai| ai.down()),
        upgrades: it.m_behaviors.iter().filter_map(|module| Some((w.the::<ModuleClasses>().get(module.class()).upgradeMux?.isExecuted, *module))).collect(),
        hasPlaces: it.m_behaviors.iter().any(|module| air::hasPlaces(*module)),
        hasWeapons: buttons.is_some_and(|(_, set)| set.m_command.iter().any(isOfWeapon))
            || template.m_weaponTemplateSets.iter().any(|set| set.m_template.iter().any(hasMarks)),
    }
}
/// The entries of its queue: their type, the template (`isByID`: as orders name it) or the upgrade, their number, how far in percent, for how many frames, how many of how many, and the door.
pub fn production(w: &W, production: Idx<ProductionUpdate>) -> Vec<i32> {
    let mut to = Vec::new();
    for it in &w[production].m_productionQueue {
        let isUnit = it.m_type == ProductionType::PRODUCTION_UNIT;
        let what = if isUnit { rules(w).thing(it.m_objectToProduce).m_templateID as i32 } else { it.m_upgradeToResearch.index() as i32 };
        to.extend([it.m_type.0, what, it.m_productionID.0, it.m_percentComplete as i32]);
        to.push(frames(w.steps(), it.m_framesUnderConstruction as u32) as i32);
        to.extend([it.m_productionQuantityTotal, it.m_productionQuantityProduced, it.m_exitDoor.0])
    }
    to
}
/// A power that no building of its player shares has this in the place of its player's frame.
const NOT_SHARED: u32 = u32::MAX;
pub fn powers(w: &W, object: Obj) -> Vec<i32> {
    let (it, rules) = (&w[object], rules(w));
    let player = it.m_team.map(|team| w.the::<PlayerList>().getNthPlayer(w[team].m_player)).filter(|_| it.m_specialPowerBits.any());
    let Some(player) = player else { return Vec::new() };
    let all = it.m_behaviors.iter().filter_map(|module| w.down::<BehaviorModule, SpecialPowerModule>(*module));
    all.flat_map(|module| {
        let data: &SpecialPowerModuleData = rules.moduleDatas.get(w[module].m_moduleData);
        let power = Some(data.m_specialPowerTemplate).filter(|it| it.is_some()).map(|it| rules.specialPower(it));
        let it = &w[module];
        let shared = power.filter(|it| it.m_sharedNSync).map_or(NOT_SHARED, |power| w[player].getSpecialPowerReadyFrame(power).unwrap_or(0));
        let update = power.and_then(|power| Object::findSpecialAbilityUpdate(w, object, power.m_type));
        let atWork = update.map_or(0, |it| SpecialAbilityUpdate::isInUse(&w[it], power) as u32 | ((w[it].m_specialObjectEntries != 0) as u32) << 1);
        let frames = |frame| frames(w.steps(), frame);
        [frames(it.m_availableOnFrame), it.m_pausedCount as u32, frames(it.m_pausedOnFrame), it.m_pausedPercent.to_bits(), frames(shared), atWork]
            .map(|it| it as i32)
    })
    .collect()
}
/// How many boxes of supplies there are, and whether everybody can count them: a pile gets smaller, and what a truck has loaded is its owner's affair.
pub fn boxes(w: &World, kind: &Kind) -> Option<(i32, bool)> {
    let carried = || kind.truck.map(|it| w[it].m_numberBoxes).or_else(|| kind.worker.map(|it| w[it].m_numberBoxes));
    kind.warehouse.map(|it| (w[it].m_boxesStored, true)).or_else(|| carried().map(|count| (count, false)))
}
/// Which of its modules have had their upgrade: the first is bit 0.
fn executed(w: &World, kind: &Kind) -> u32 {
    let bit = |(at, (isExecuted, module)): (usize, &(IsExecuted, Idx<BehaviorModule>))| (isExecuted(w, *module) as u32) << at;
    kind.upgrades.iter().take(32).enumerate().map(bit).fold(0, |all, it| all | it)
}
/// What only few have (NOTE::MORE): which of it, as `more` in rust/engine/src/twins.rs counts them, and then the task of a dozer, what a transport helicopter does near the ground, until when a missile is locked on to a jet, which of its modules have
/// had their upgrade, when a charge goes off, when something is made the next time and since when it waits for that, its formation, and how many words of the way that it goes from waypoint to waypoint follow, 2 for each place. And the things that belong to
/// it: what the dozer's task is about, whose it is as one of a mob or a nest, on whom the charge sticks, and its own people. Without these a pointer over an enemy says nothing for a mob, and the button of an upgrade that a thing has stays lit.
pub fn more(w: &W, world: &World, object: Obj, kind: &Kind) -> Option<(Vec<i32>, Vec<ObjectID>)> {
    const TASK: i32 = 1;
    const SPAWNED: i32 = 2;
    const SLAVER: i32 = 4;
    const EXECUTED: i32 = 16;
    const LANDS: i32 = 32;
    const HUNTED: i32 = 64;
    const WAY: i32 = 256;
    const BOMB: i32 = 512;
    const TIMER: i32 = 1024;
    const FORMATION: i32 = 2048;
    let work = if kind.isDozer { workOf(w, object) } else { None };
    let isNear = |flight: &ChinookFlightStatus| !matches!(*flight, ChinookFlightStatus::CHINOOK_FLYING | ChinookFlightStatus::CHINOOK_DOING_COMBAT_DROP);
    let lands = kind.chinook.map(|it| w[it].m_flightStatus).filter(isNear);
    let hunted = kind.jet.map(|it| w[it].m_untargetableExpireFrame).filter(|until| *until != 0);
    let (bomb, timer, formation) = (kind.bomb.map(|it| &world[it]), kind.timer.map(|it| &world[it]), w[object].m_formationID);
    let way = w[object].m_ai.map_or(&[][..], |ai| AIStateMachine::wayOf(world, ai));
    let all = [
        (TASK, work.is_some()),
        (SPAWNED, kind.spawner.is_some()),
        (SLAVER, kind.isSlave),
        (EXECUTED, !kind.upgrades.is_empty()),
        (LANDS, lands.is_some()),
        (HUNTED, hunted.is_some()),
        (WAY, !way.is_empty()),
        (BOMB, bomb.is_some()),
        (TIMER, timer.is_some()),
        (FORMATION, formation != FormationID::NO_FORMATION_ID),
    ];
    let has = all.iter().filter(|(_, is)| *is).fold(0, |has, (bit, _)| has | bit);
    if has == 0 {
        return None;
    }
    let when = |frame: u32| frames(w.steps(), frame) as i32;
    let mut words = vec![
        has,
        work.map_or(0, |work| work.m_currentTask.0),
        lands.map_or(0, |flight| flight.0),
        hunted.map_or(0, |until| frames(w.steps(), until)) as i32,
        executed(world, kind) as i32,
        bomb.map_or(0, |bomb| when(bomb.m_dieFrame)),
        timer.map_or(0, |timer| when(timer.m_nextCreationFrame)),
        timer.map_or(0, |timer| when(timer.m_timerStartedFrame)),
        formation.0,
        2 * way.len() as i32,
    ];
    words.extend(way.iter().flat_map(|at| [at.x, at.y]).map(|at| at.round() as i32));
    let mut things = vec![
        work.map_or(ObjectID::INVALID_ID, |work| work.getTaskTarget(work.m_currentTask)),
        if kind.isSlave { SlavedUpdate_getSlaverID(w, object) } else { ObjectID::INVALID_ID },
        bomb.map_or(ObjectID::INVALID_ID, |bomb| bomb.m_targetID),
    ];
    things.extend(kind.spawner.iter().flat_map(|it| &w[*it].m_spawnIDs));
    Some((words, things))
}
/// From the lowest bit: its AI has nothing to do; a dozer waits for work; it is moving; something is to be built, repaired, fortified by it; it hacks; it is overcharged; its one command has been given; its dock is closed; 3 bits each for
/// the battle plan that holds and the one that is wanted; 8 for m_scriptStatus; and whether the engines of a jet are off
pub fn deeds(w: &W, object: Obj, kind: &Kind) -> u32 {
    let it = &w[object];
    let work = if kind.isDozer { workOf(w, object) } else { None };
    let isPending = |task| work.is_some_and(|work| work.isTaskPending(task));
    let all = [
        it.m_ai.is_some_and(|ai| AIInterface::isIdle(w, ai)),
        kind.isDozer && waitsForWork(w, object),
        it.m_ai.is_some_and(|ai| AIUpdateInterface::isMoving(w, ai)),
        isPending(DozerTask::DOZER_TASK_BUILD),
        isPending(DozerTask::DOZER_TASK_REPAIR),
        isPending(DozerTask::DOZER_TASK_FORTIFY),
        kind.hacker.is_some_and(|ai| w[ai].isHackingPackingOrUnpacking()),
        kind.overcharge.is_some_and(|it| w[it].m_overchargeActive),
        it.m_singleUseCommandUsed,
        kind.dock.is_some_and(|dock| !w[dock].m_dockOpen),
    ];
    let bits = all.iter().enumerate().fold(0, |bits, (at, is)| bits | (*is as u32) << at);
    let plans = kind.plans.map_or(0, |it| {
        let it = &w[it];
        let holds = if it.m_status == TransitionStatus::TRANSITIONSTATUS_ACTIVE { it.m_planAffectingArmy } else { BattlePlanStatus::PLANSTATUS_NONE };
        holds.0 as u32 | (it.m_desiredPlan.0 as u32) << 3
    });
    bits | plans << 10 | (it.m_scriptStatus as u32) << 16 | (kind.jet.is_some_and(|jet| !w[jet].m_enginesOn) as u32) << 24
}
/// A plane that has something to do: in its place on the ground nobody sees that yet.
pub(crate) fn hasOrder(w: &W, object: Obj, kind: &Kind) -> bool {
    kind.jet.is_some() && w[object].m_ai.is_some_and(|ai| !AIInterface::isIdle(w, ai))
}
/// The slot that is in hand, and of each weapon its state, its shots, and the frames in which it may shoot again, is ready to shoot and began to reload
pub fn weapons(w: &World, object: Obj) -> [u32; 16] {
    let (mut to, set) = ([0; 16], &w[object].m_weaponSet);
    to[0] = set.m_curWeapon.0 as u32;
    for (words, weapon) in to[1..].chunks_mut(5).zip(&set.m_weapons) {
        if let Some(it) = weapon.map(|weapon| &w[weapon]) {
            let when = [it.m_whenWeCanFireAgain, it.m_whenPreAttackFinished, it.m_whenLastReloadStarted].map(|frame| frames(w.steps(), frame));
            words[..2].copy_from_slice(&[it.m_status.0 as u32, it.m_ammoInClip]);
            words[2..].copy_from_slice(&when)
        }
    }
    to
}
