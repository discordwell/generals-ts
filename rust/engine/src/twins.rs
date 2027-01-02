//! What the page has to know behind each frame: of each thing what is another than in the last one, who has gone, and what is to be seen or heard besides. As words of 32 bits, which src/rust/logic.ts reads in the same order and gives
//! to its twins. It only looks at the rows, so whoever writes to them has nothing to do for it.

use crate::eyes::{Eyes, FORGOTTEN, isBeam, isDue, isLeftOut, isLitter, isOfCrowd, isUnasked, sleeps};
use crate::fog::Fog;
use crate::lean::{Beat, Stand};
use ai::{AIStateMachine, AIUpdateInterfaceMembers};
use air::{ChinookAIUpdate, JetAIUpdate};
use economy::{ProductionUpdate, RebuildHoleBehavior, SpawnBehavior, SupplyTruckAIUpdate, SupplyWarehouseDockUpdate, WorkerAIUpdate, waitsForWork, workOf};
use enums::{
    BattlePlanStatus, ChinookFlightStatus, DozerTask, FormationID, GUICommandType, KindOfType, Locomotor_LocoFlag, LocomotorAppearance, ModelConditionFlagType,
    ObjectID, ObjectStatusTypes, ProductionType, TransitionStatus,
};
use ground::TerrainLogic;
use line::stepsInFrame;
use logic::GameLogic;
use math::basetype::Coord3D;
use object::*;
use partition::PartitionManager;
use powers::{BattlePlanUpdate, HackInternetAIUpdate, OCLUpdate, ObjectObjectPowers, OverchargeBehavior, SpecialAbilityUpdate, StickyBombUpdate};
use text::AsciiString;
use world::{Class, Is, World};

/// Which of a thing's words follow, in this order.
mod has {
    /// Somebody new: his template, his team, who has made him
    pub const NEW: u32 = 1;
    /// 12 of his matrix
    pub const PLACE: u32 = 2;
    /// 3 of his speed
    pub const SPEED: u32 = 4;
    /// Health, and the most he can have
    pub const HEALTH: u32 = 8;
    /// 4 for the bits that go and 4 for those that come: ObjectStatusMaskType
    pub const STATUS: u32 = 16;
    /// The same of ModelConditionFlags
    pub const CONDITION: u32 = 32;
    pub const TEAM: u32 = 64;
    pub const LEVEL: u32 = 128;
    /// How far it is built, in percent, and who builds it
    pub const BUILT: u32 = 256;
    /// 4 for all bits of DisabledMaskType
    pub const DISABLED: u32 = 512;
    /// What a building makes: how many entries, and of each 8 words
    pub const PRODUCTION: u32 = 1024;
    /// 4 for all bits of UpgradeMaskType: those that are the thing's own
    pub const UPGRADES: u32 = 2048;
    /// What it is at: the bits of `deeds`
    pub const DEEDS: u32 = 4096;
    /// Inside of whom it is, or 0. These words come before those of its place.
    pub const INSIDE: u32 = 8192;
    /// How many special powers, and of each 6 words: in which frame it is ready, how often it is paused, since when, how far it was then, when it is ready for all buildings of its player that have it, and whether it is at work now (1) and has charges that lie somewhere (2)
    pub const POWERS: u32 = 1 << 20;
    /// m_weaponBonusCondition, and the first 32 of its WeaponSetFlags
    pub const BONUS: u32 = 1 << 21;
    /// What it is disguised as: the template's number and the player's, or -1 for nothing
    pub const DISGUISE: u32 = 1 << 22;
    /// Of whoever has buttons or marks for them: which weapon he has in hand, and of each of the three 5 words
    pub const WEAPONS: u32 = 1 << 23;
    /// The name of a set of buttons that is another than its template's
    pub const COMMANDS: u32 = 1 << 24;
    /// Of an airfield or a carrier: how many places it has, and who has each, 0 for nobody, or -1 for one who is being made
    pub const PARKING: u32 = 1 << 25;
    /// The angle and the pitch of each of its two turrets
    pub const TURRETS: u32 = 1 << 26;
    /// Of what leans when it drives (`drives`), 3 of its acceleration
    pub const ACCEL: u32 = 1 << 27;
    /// And what `drives` says of it
    pub const DRIVES: u32 = 1 << 28;
    /// Of a supply warehouse, a truck and a worker: how many boxes there are
    pub const BOXES: u32 = 1 << 29;
    /// Of a hole: the number of the template that rises from it, and the building that does so already. By the pro rules a button goes out for it.
    pub const HOLE: u32 = 1 << 30;
    /// What only few have: which of it in the first word, and then the words of each (`more`). Whatever else the page needs gets a bit there.
    pub const MORE: u32 = 1 << 31;
    /// Whether the page is told of it in each frame, or its twin sleeps: eyes.rs. These words come last.
    pub const AWAKE: u32 = 1 << 14;
}
/// Bits of the first word of MORE
mod more {
    /// Of a dozer: the DozerTask that it is at, and the thing for it
    pub const TASK: u32 = 1;
    /// Of whoever makes his people: how many he has, and their numbers
    pub const SPAWNED: u32 = 2;
    /// Of one of these people: whose he is
    pub const SLAVER: u32 = 4;
    /// Of whoever has been healed: in which frame last
    pub const HEALED: u32 = 8;
    /// Of what belongs to who sits at the page: which of its modules have had their upgrade, the first is bit 0. By them a button for an upgrade goes out.
    pub const EXECUTED: u32 = 16;
    /// Of a transport helicopter near the ground: its ChinookFlightStatus. Its rotor stirs up the dust.
    pub const LANDS: u32 = 32;
    /// Of a jet that a missile has locked on to: until when it gets away from it
    pub const HUNTED: u32 = 64;
    /// Of whomever a script has given a colour of his own: which
    pub const COLOR: u32 = 128;
    /// Of whoever is chosen and goes from one waypoint to the next, and of an enemy under the pointer whose way a chosen listening outpost sees: 1 for a way of waypoints, 0 for a goal alone, how many places are left, and 3 words of each
    pub const WAY: u32 = 256;
    /// Of a charge that sticks to somebody: on whom, and in which frame it goes off, or 0 if its owner says when
    pub const BOMB: u32 = 512;
    /// Of whatever makes something again and again, as a supply drop zone: when it does so next, and since when it waits for that
    pub const TIMER: u32 = 1024;
    /// Of whoever goes in a formation: its number. There is an F beside him.
    pub const FORMATION: u32 = 2048;
    /// Of whoever has been through something that is seen of it: what (`told` in rust/object/src/stories.rs)
    pub const STORY: u32 = 4096;
}

/// What the page knows of a thing.
#[derive(Clone, Default)]
struct Told {
    id: u32,
    transform: [u32; 12],
    speed: [u32; 3],
    health: [u32; 2],
    status: u128,
    condition: u128,
    /// The number of his team, and of its kind, and whose it is
    team: [u32; 3],
    level: u32,
    built: [u32; 2],
    disabled: u128,
    production: Vec<u32>,
    upgrades: u128,
    deeds: u32,
    inside: u32,
    powers: Vec<u32>,
    bonus: [u32; 2],
    /// 1 more than what goes over: 0 is nothing
    disguise: [u32; 2],
    weapons: [u32; 16],
    commands: AsciiString,
    parking: Vec<u32>,
    turrets: [u32; 2 * MAX_TURRETS],
    accel: [u32; 3],
    drives: [u32; 3],
    boxes: u32,
    more: Vec<u32>,
    hole: [u32; 2],
    isAwake: bool,
}
impl Told {
    /// Of somebody new
    fn nothing(number: u32) -> Told {
        Told { id: number, deeds: u32::MAX, isAwake: true, ..Default::default() }
    }
}
/// A thing and what it is for as long as it is there
#[derive(Clone, Default)]
struct Twin {
    template: ThingTemplateRef,
    kind: Kind,
    told: Told,
    /// This engine draws it, and the page hears of its place with `lent`.
    isLent: bool,
    /// The page has not heard of it yet, or has forgotten it: `Kind::isUnasked`, `Kind::isOfCrowd`.
    isUnknown: bool,
    /// Since which frame of the page it sleeps
    sleepsSince: u32,
}

/// Whoever stands still is looked at all the same once in so many frames of the page.
const AGAIN: u32 = 128;
/// What is left of a thing while nobody touches it: then the page knows all of it, and nobody looks at its rows. Side by side, since there are thousands of these in every frame.
#[derive(Clone, Copy, Default)]
struct Still {
    /// 0 for whoever has to be looked at
    number: u32,
    /// In which frame of this game he was looked at last
    since: u32,
    at: [f32; 2],
    how: How,
}
#[derive(Clone, Copy, PartialEq, Default)]
enum How {
    /// The page is told of it wherever it is.
    #[default]
    Always,
    /// It is told of as long as its camera, or whoever sits there, looks at it. Whether it belongs to a crowd
    Seen(bool),
    Asleep(bool),
    /// The page has no twin of it, and counts it as one of this player's.
    Unknown(Option<u8>),
}
impl Still {
    /// Whether the page would hear nothing of him either if somebody looked
    fn holds(&self, w: &World, place: usize, eyes: Option<&Eyes>) -> bool {
        let sees = |isSmall| eyes.is_none_or(|eyes| eyes.hasPlace(self.at[0], self.at[1], isSmall) || eyes.isChosen(self.number));
        !w.touchedSince(place, self.since)
            && match self.how {
                How::Always => true,
                How::Seen(isOfCrowd) => sees(isOfCrowd),
                How::Asleep(isOfCrowd) => !sees(isOfCrowd),
                How::Unknown(_) => eyes.is_some_and(|eyes| eyes.leavesOut) && !sees(true),
            }
    }
}

#[derive(Default)]
pub struct Twins {
    /// By the place of the thing's row
    twins: Vec<Twin>,
    still: Vec<Still>,
    /// How each stood when somebody looked last, and when that was
    stood: Vec<Option<Box<(u32, Stand)>>>,
    missing: usize,
    /// By number, what the page knows of each player behind his first words
    players: Vec<Vec<u32>>,
    fog: Fog,
    /// Nobody sleeps as long as the page has not said where it looks.
    eyes: Option<Eyes>,
    /// Frames of the page so far, and how many of them are told of at once
    turn: u32,
    frames: u32,
    /// Of each player how many units the page has no twin of
    unseen: Vec<u32>,
    /// What was to be seen of things of which the page does not know yet, and lasts: it comes with them.
    held: Vec<(ObjectID, Audience, Seen)>,
    /// What was to be seen and heard in frames of which nobody was told, sifted as it was then. Only who was new then is sifted later (false).
    kept: Vec<(bool, Audience, Seen)>,
    #[cfg(test)]
    last: Vec<u32>,
}

/// A frame of this game, or how many of them, in those of the page. What never comes does not come there either.
fn frames(w: &World, frame: u32) -> u32 {
    if frame == u32::MAX { frame } else { frame.div_ceil(stepsInFrame(w)) }
}
/// What a player has: first, in every frame, his money, the power that is made and used and until when it is sabotaged. Then how many words follow, none if they are as before: his rank (5), his radars (3), whether he is beaten, the upgrades that he has and
/// those that are being made (4 and 4), what stands in the score (9), of each player how many units and buildings of his he has destroyed, what is dearer or cheaper for him (a list of 6 each), and the names of his sciences, in three lists.
fn player(w: &World, player: Idx<Player>) -> ([u32; 4], Vec<u32>) {
    let it = &w[player];
    let (energy, score) = (&it.m_energy, &it.m_scoreKeeper);
    let first = [it.m_money.m_money, energy.m_energyProduction as u32, energy.m_energyConsumption as u32, frames(w, energy.m_powerSabotagedTillFrame)];
    let mut to: Vec<u32> = [it.m_rankLevel, it.m_skillPoints, it.m_sciencePurchasePoints, it.m_levelUp, it.m_levelDown].map(|it| it as u32).into();
    to.extend([it.m_radarCount as u32, it.m_disableProofRadarCount as u32, it.m_radarDisabled as u32, it.m_isPlayerDead as u32]);
    to.extend(words(it.m_upgradesCompleted.0));
    to.extend(words(it.m_upgradesInProgress.0));
    to.extend(
        [score.m_totalMoneyEarned, score.m_totalMoneySpent, score.m_totalUnitsBuilt, score.m_totalUnitsLost, score.m_totalBuildingsBuilt].map(|it| it as u32),
    );
    to.extend(
        [score.m_totalBuildingsLost, score.m_totalTechBuildingsCaptured, score.m_totalFactionBuildingsCaptured, score.m_currentScore].map(|it| it as u32),
    );
    academy(w, &it.m_academyStats, &mut to);
    for that in 0..w.the::<PlayerList>().getPlayerCount() as u8 {
        to.extend([&score.m_totalUnitsDestroyed, &score.m_totalBuildingsDestroyed].map(|all| all.get(&that).copied().unwrap_or(0) as u32))
    }
    to.push(it.m_kindOfPercentProductionChangeList.len() as u32);
    for change in &it.m_kindOfPercentProductionChangeList {
        to.extend(words(change.m_kindOf.0));
        to.extend([change.m_percent.to_bits(), change.m_ref])
    }
    for sciences in [&it.m_sciences, &it.m_sciencesDisabled, &it.m_sciencesHidden] {
        to.push(sciences.len() as u32);
        sciences.iter().for_each(|science| text(&mut to, w.rules::<Rules>().TheNameKeyGenerator.keyToName(NameKeyType(science.0))))
    }
    (first, to)
}

/// For the advice in the score screen: the order is that of ACADEMY in src/rust/twins.ts.
fn academy(w: &World, it: &AcademyStats, to: &mut Vec<u32>) {
    to.extend([it.m_supplyCentersBuilt, it.m_peonsBuilt, it.m_structuresCaptured, it.m_generalsPointsSpent, it.m_specialPowersUsed]);
    to.extend([it.m_structuresGarrisoned, it.m_upgradesPurchased, it.m_gatherersBuilt, it.m_heroesBuilt, it.m_unitsEnteredTunnelNetwork]);
    to.extend([it.m_secondaryIncomeUnitsBuilt, it.m_clearedGarrisonedBuildings, it.m_salvageCollected, it.m_mines, it.m_minesCleared]);
    to.extend([it.m_vehiclesSniped, it.m_disguisableVehiclesBuilt, it.m_vehiclesDisguised, it.m_firestormsCreated]);
    to.extend([it.m_idleBuildingUnitsMaxFrames, it.m_lastUnitBuiltFrame, it.m_powerOutMaxFrames, it.m_maxFramesBetweenIncome].map(|it| frames(w, it)));
    let is = [it.m_spentCashBeforeBuildingSupplyCenter, it.m_researchedRadar, it.m_hadAStrategyCenter, it.m_choseAStrategyForCenter, it.m_hadATunnelNetwork];
    to.extend(is.map(u32::from));
    to.extend([it.m_builtBarracksWithinFiveMinutes, it.m_builtWarFactoryWithinTenMinutes, it.m_builtTechStructureWithinFifteenMinutes].map(u32::from))
}

/// What a thing has or not for as long as it is there, so that nobody looks for it in every frame.
#[derive(Clone, Default)]
struct Kind {
    production: Option<Idx<ProductionUpdate>>,
    isDozer: bool,
    hacker: Option<Idx<HackInternetAIUpdate>>,
    overcharge: Option<Idx<OverchargeBehavior>>,
    plans: Option<Idx<BattlePlanUpdate>>,
    dock: Option<Idx<DockUpdate>>,
    hole: Option<Idx<RebuildHoleBehavior>>,
    /// Whether the page shows what its weapons are at
    hasWeapons: bool,
    hasPlaces: bool,
    hasTurrets: bool,
    /// The picture of a vehicle goes by its physics: soldiers and shells have nothing of it.
    leans: bool,
    jet: Option<Idx<JetAIUpdate>>,
    chinook: Option<Idx<ChinookAIUpdate>>,
    warehouse: Option<Idx<SupplyWarehouseDockUpdate>>,
    truck: Option<Idx<SupplyTruckAIUpdate>>,
    worker: Option<Idx<WorkerAIUpdate>>,
    spawner: Option<Idx<SpawnBehavior>>,
    bomb: Option<Idx<StickyBombUpdate>>,
    timer: Option<Idx<OCLUpdate>>,
    isSlave: bool,
    /// Modules that an upgrade sets off
    upgrades: Vec<(IsExecuted, Idx<BehaviorModule>)>,
    /// Whether it may sleep, and whether that of the player who sits there may not
    sleeps: (bool, bool),
    /// A shell or a piece of debris: no window asks for it, so the page hears nothing of it as long as nobody can see it.
    isUnasked: bool,
    /// See there.
    isOfCrowd: bool,
    isLitter: bool,
    isBeam: bool,
    /// All that the page hears of it stands in rows of its own, and none of it is another one only because time goes by.
    isItsOwn: bool,
}
type IsExecuted = fn(&World, Idx<BehaviorModule>) -> bool;
fn kindOf(w: &World, object: Obj) -> Kind {
    let (rules, it) = (w.rules::<Rules>(), &w[object]);
    let template = &rules.TheThingFactory[it.m_template];
    fn module<T: Class + Is<BehaviorModule>>(it: &Object) -> Option<Idx<T>> {
        it.m_behaviors.iter().find_map(|module| module.down())
    }
    let buttons = rules.TheControlBar.m_commandSets.iter().find(|(_, set)| set.m_name == template.m_commandSetString);
    let isOfWeapon = |button: &CommandButtonRef| {
        button.is_some()
            && matches!(rules.commandButton(*button).m_command, GUICommandType::GUI_COMMAND_FIRE_WEAPON | GUICommandType::GUI_COMMAND_SWITCH_WEAPON)
    };
    let sharesPower = |module: &Idx<BehaviorModule>| {
        let data = w.down::<BehaviorModule, SpecialPowerModule>(*module).map(|it| rules.moduleDatas.get::<SpecialPowerModuleData>(w[it].m_moduleData));
        data.is_some_and(|data| data.m_specialPowerTemplate.is_some() && rules.specialPower(data.m_specialPowerTemplate).m_sharedNSync)
    };
    let hasMarks = |weapon: &WeaponTemplateRef| weapon.is_some() && rules.TheWeaponStore[*weapon].m_isShowsAmmoPips;
    let kind = Kind {
        production: module(it),
        isDozer: template.m_kindof.test(KindOfType::KINDOF_DOZER),
        hacker: it.m_ai.and_then(|ai| ai.down()),
        overcharge: module(it),
        plans: module(it),
        dock: it.m_behaviors.iter().find_map(|module| w.down(*module)),
        hole: module(it),
        hasWeapons: buttons.is_some_and(|(_, set)| set.m_command.iter().any(isOfWeapon))
            || template.m_weaponTemplateSets.iter().any(|set| set.m_template.iter().any(hasMarks)),
        hasPlaces: it.m_behaviors.iter().any(|module| air::hasPlaces(*module)),
        hasTurrets: it.m_ai.is_some_and(|ai| w[ai].m_turretAI.iter().any(Option::is_some)),
        leans: it.m_physics.is_some() && it.m_ai.is_some_and(|ai| leans(w, ai)),
        jet: it.m_ai.and_then(|ai| ai.down()),
        chinook: it.m_ai.and_then(|ai| w.down(ai)),
        warehouse: module(it),
        truck: it.m_ai.and_then(|ai| w.down(ai)),
        worker: it.m_ai.and_then(|ai| ai.down()),
        spawner: module(it),
        bomb: module(it),
        timer: module(it),
        isSlave: false,
        upgrades: it.m_behaviors.iter().filter_map(|module| Some((w.the::<ModuleClasses>().get(module.class()).upgradeMux?.isExecuted, *module))).collect(),
        sleeps: sleeps(template),
        isOfCrowd: isOfCrowd(w, object),
        isLitter: isLitter(template),
        isBeam: isBeam(template),
        isUnasked: isUnasked(template),
        isItsOwn: false,
    };
    let goesByOthers = kind.production.is_some()
        || kind.isDozer
        || kind.plans.is_some()
        || kind.dock.is_some()
        || kind.hole.is_some()
        || kind.hasPlaces
        || kind.jet.is_some()
        || kind.chinook.is_some()
        || kind.warehouse.is_some()
        || kind.truck.is_some()
        || kind.worker.is_some()
        || kind.spawner.is_some()
        || it.m_behaviors.iter().any(sharesPower);
    Kind { isItsOwn: !goesByOthers, ..kind }
}
/// Whether it has treads, wheels or wings, or hovers
fn leans(w: &World, ai: Idx<AIUpdateInterface>) -> bool {
    use LocomotorAppearance as On;
    let rules = w.rules::<Rules>();
    let data: &AIUpdateModuleData = rules.moduleDatas.get(w[ai].m_moduleData);
    let mut locomotors = data.m_locomotorTemplates.iter().flat_map(|(_, set)| set).filter(|it| it.is_some()).map(|it| &rules.TheLocomotorStore[*it]);
    locomotors.any(|it| [On::LOCO_WHEELS_FOUR, On::LOCO_TREADS, On::LOCO_HOVER, On::LOCO_WINGS, On::LOCO_MOTORCYCLE].contains(&it.m_appearance))
}
/// The entries of its queue: their type, the template or the upgrade, their number, how far, for how many frames, how many of how many, and the door.
fn production(w: &World, production: Idx<ProductionUpdate>) -> Vec<u32> {
    let mut to = Vec::new();
    for it in &w[production].m_productionQueue {
        let what = if it.m_type == ProductionType::PRODUCTION_UNIT { it.m_objectToProduce.index() } else { it.m_upgradeToResearch.index() };
        to.extend([
            it.m_type.0 as u32,
            what as u32,
            it.m_productionID.0 as u32,
            it.m_percentComplete.to_bits(),
            frames(w, it.m_framesUnderConstruction as u32),
        ]);
        to.extend([it.m_productionQuantityTotal, it.m_productionQuantityProduced, it.m_exitDoor.0].map(|it| it as u32))
    }
    to
}
/// A power that no building of its player shares has this in the place of its player's frame.
const NOT_SHARED: u32 = u32::MAX;
fn powers(w: &W, object: Obj) -> Vec<u32> {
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
        let frames = |frame| if frame == u32::MAX { frame } else { u32::div_ceil(frame, w.steps() / 30) };
        [frames(it.m_availableOnFrame), it.m_pausedCount as u32, frames(it.m_pausedOnFrame), it.m_pausedPercent.to_bits(), frames(shared), atWork]
    })
    .collect()
}
pub fn text(to: &mut Vec<u32>, text: &[u8]) {
    to.push(text.len() as u32);
    to.extend(text.chunks(4).map(|four| four.iter().rev().fold(0, |word, &byte| word << 8 | byte as u32)))
}
fn coord(it: &Coord3D) -> [u32; 3] {
    [it.x, it.y, it.z].map(f32::to_bits)
}
/// From the lowest bit: its AI has nothing to do; a dozer waits for work; it is moving; something is to be built, repaired, fortified by it; it hacks; it is overcharged; its one command has been given; its dock is closed; 3 bits each for
/// the battle plan that holds and the one that is wanted; 8 for m_scriptStatus; whether the engines of a jet are off; and whether he is an undetected defector, as a pilot is who has just jumped out
fn deeds(w: &W, object: Obj, kind: &Kind) -> u32 {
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
    let isQuiet = kind.jet.is_some_and(|jet| !w[jet].m_enginesOn);
    bits | plans << 10 | (it.m_scriptStatus as u32) << 16 | (isQuiet as u32) << 24 | (it.isUndetectedDefector() as u32) << 25
}
fn more(w: &W, object: Obj, kind: &Kind) -> Vec<u32> {
    let work = if kind.isDozer { workOf(w, object) } else { None };
    let healed = Object::getActiveBody(w, object).map(|body| w[body].m_lastHealingTimestamp).filter(|frame| *frame != u32::MAX);
    let isNear = |flight: &ChinookFlightStatus| !matches!(*flight, ChinookFlightStatus::CHINOOK_FLYING | ChinookFlightStatus::CHINOOK_DOING_COMBAT_DROP);
    let (lands, hunted) =
        (kind.chinook.map(|it| w[it].m_flightStatus).filter(isNear), kind.jet.map(|it| w[it].m_untargetableExpireFrame).filter(|until| *until != 0));
    let color = w[object].m_indicatorColor;
    if work.is_none() && kind.spawner.is_none() && !kind.isSlave && healed.is_none() && lands.is_none() && hunted.is_none() && color == 0 {
        return Vec::new();
    }
    let mut to = vec![0];
    if let Some(work) = work {
        to[0] |= more::TASK;
        to.extend([work.m_currentTask.0, work.getTaskTarget(work.m_currentTask).0].map(|it| it as u32))
    }
    if let Some(spawner) = kind.spawner {
        to[0] |= more::SPAWNED;
        to.push(w[spawner].m_spawnIDs.len() as u32);
        to.extend(w[spawner].m_spawnIDs.iter().map(|it| it.0 as u32))
    }
    if kind.isSlave {
        to[0] |= more::SLAVER;
        to.push(SlavedUpdate_getSlaverID(w, object).0 as u32)
    }
    if let Some(frame) = healed {
        to[0] |= more::HEALED;
        to.push(frame.div_ceil(w.steps() / 30))
    }
    if let Some(flight) = lands {
        to[0] |= more::LANDS;
        to.push(flight.0 as u32)
    }
    if let Some(until) = hunted {
        to[0] |= more::HUNTED;
        to.push(until.div_ceil(w.steps() / 30))
    }
    if color != 0 {
        to[0] |= more::COLOR;
        to.push(color as u32)
    }
    to
}
/// The same of what no turn may read. `isMine`: it belongs to who sits there.
fn moreOfAll(w: &World, object: Obj, kind: &Kind, isMine: bool, more: &mut Vec<u32>) {
    let mut put = |bit: u32, words: &[u32]| {
        if more.is_empty() {
            more.push(0)
        }
        more[0] |= bit;
        more.extend(words)
    };
    if !kind.upgrades.is_empty() && isMine {
        let bit = |(at, (isExecuted, module)): (usize, &(IsExecuted, Idx<BehaviorModule>))| (isExecuted(w, *module) as u32) << at;
        put(more::EXECUTED, &[kind.upgrades.iter().take(32).enumerate().map(bit).fold(0, |all, it| all | it)])
    }
    if let Some(bomb) = kind.bomb {
        put(more::BOMB, &[w[bomb].m_targetID.0 as u32, frames(w, w[bomb].m_dieFrame)])
    }
    if let Some(timer) = kind.timer {
        put(more::TIMER, &[w[timer].m_nextCreationFrame, w[timer].m_timerStartedFrame].map(|frame| frames(w, frame)))
    }
    if w[object].m_formationID != FormationID::NO_FORMATION_ID {
        put(more::FORMATION, &[w[object].m_formationID.0 as u32])
    }
    let story = w.the::<Stories>().of(object, w.number(object), w.frame);
    if story != 0 {
        put(more::STORY, &[story as u32])
    }
}
/// For the lines on the ground that W3DWaypointBuffer draws
fn way(w: &World, object: Obj, isMine: bool) -> Option<Vec<u32>> {
    let ai = w[object].m_ai?;
    let (left, ai) = (AIStateMachine::wayOf(w, ai), &w[ai]);
    let isGoal = left.is_empty() && !isMine && ai.m_stateMachine.m_goalPosition.length() > 1.0;
    let places = if isGoal { std::slice::from_ref(&ai.m_stateMachine.m_goalPosition) } else { left };
    (!places.is_empty()).then(|| [!isGoal as u32, places.len() as u32].into_iter().chain(places.iter().flat_map(coord)).collect())
}
/// Whether who sits there has chosen somebody who sees the ways of the others
fn seesWays(w: &World, seat: u8, eyes: &Eyes) -> bool {
    let isOne = |it: Obj| {
        let reveals = w.rules::<Rules>().TheThingFactory[w[it].m_template].m_kindof.test(KindOfType::KINDOF_REVEALS_ENEMY_PATHS);
        reveals && w[it].m_team.is_some_and(|team| w[team].m_player == seat)
    };
    eyes.chosen().iter().any(|number| w.find::<Object>(*number).is_some_and(isOne))
}
fn boxes(w: &World, kind: &Kind) -> Option<i32> {
    let carried = || kind.truck.map(|it| w[it].m_numberBoxes).or_else(|| kind.worker.map(|it| w[it].m_numberBoxes));
    kind.warehouse.map(|it| w[it].m_boxesStored).or_else(carried)
}
/// Of whoever has no button for a weapon and shows no shots: what he has in hand, and nothing of his weapons until he takes another one.
fn inHand(w: &World, object: Obj) -> [u32; 16] {
    let (mut to, set) = ([0; 16], &w[object].m_weaponSet);
    to[0] = set.m_curWeapon.0 as u32 | (set.m_curWeaponLockedStatus.0 as u32) << 8;
    to
}
/// The slot that is in hand, with its lock in the second byte, and of each weapon its state, its shots, and the frames in which it may shoot again, is ready to shoot and began to reload
fn weapons(w: &World, object: Obj) -> [u32; 16] {
    let (mut to, set) = (inHand(w, object), &w[object].m_weaponSet);
    for (words, weapon) in to[1..].chunks_mut(5).zip(&set.m_weapons) {
        if let Some(it) = weapon.map(|weapon| &w[weapon]) {
            let when = [it.m_whenWeCanFireAgain, it.m_whenPreAttackFinished, it.m_whenLastReloadStarted].map(|frame| frames(w, frame));
            words[..2].copy_from_slice(&[it.m_status.0 as u32, it.m_ammoInClip]);
            words[2..].copy_from_slice(&when)
        }
    }
    to
}
fn turrets(w: &World, object: Obj) -> [u32; 2 * MAX_TURRETS] {
    let mut to = [0; 2 * MAX_TURRETS];
    for (words, turret) in to.chunks_mut(2).zip(w[object].m_ai.map_or([None; MAX_TURRETS], |ai| w[ai].m_turretAI)) {
        if let Some(it) = turret.map(|turret| &w[turret]) {
            words.copy_from_slice(&[it.m_angle, it.m_pitch].map(f32::to_bits))
        }
    }
    to
}
/// What the picture makes its wheels, its treads and its leaning of. From the lowest bit: 2 for which way it turns (1 is not at all); whether its motor pulls; whether it drives backwards; and 1 more than its LocomotorSetType. Then whom it rolls
/// over, and whom a step before.
fn drives(w: &World, object: Obj) -> [u32; 3] {
    let Some((ai, physics)) = w[object].m_ai.zip(w[object].m_physics) else { return [0; 3] };
    let it = &w[physics];
    let locomotor = w[ai].m_locomotorSet.zip(w[ai].m_curLocomotor).and_then(|(set, at)| w[set].m_locomotors.get(at as usize));
    let isBackwards = locomotor.is_some_and(|it| it.getFlag(Locomotor_LocoFlag::MOVING_BACKWARDS));
    let bits = (it.m_turning.0 + 1) | (it.isMotive(w.frame) as i32) << 2 | (isBackwards as i32) << 3 | (w[ai].m_curLocomotorSet.0 + 1) << 4;
    [bits, it.m_currentOverlap.0, it.m_previousOverlap.0].map(|it| it as u32)
}
fn words(bits: u128) -> [u32; 4] {
    [0, 32, 64, 96].map(|shift| (bits >> shift) as u32)
}

fn bodyOf(w: &World, object: Obj) -> Option<Idx<ActiveBody>> {
    w[object].m_body.and_then(|body| w.down(body))
}
fn disguise(w: &World, object: Obj) -> [u32; 2] {
    let stealth = w[object].m_stealth.map(|stealth| &w[stealth]).filter(|it| it.m_disguised);
    stealth.map_or([0; 2], |it| [it.m_disguiseAsTemplate.index() as u32 + 1, it.m_disguiseAsPlayerIndex as u32 + 1])
}
fn look(w: &World, object: Obj, kind: &Kind) -> Told {
    let it = &w[object];
    let m = it.getTransformMatrix();
    let mut transform = [0; 12];
    for (at, word) in transform.iter_mut().enumerate() {
        *word = m[at / 4][at % 4].to_bits()
    }
    Told {
        id: w.number(object),
        transform,
        speed: it
            .m_physics
            .map_or([0; 3], |physics| [w[physics].m_vel.x, w[physics].m_vel.y, w[physics].m_vel.z].map(|it| (it * stepsInFrame(w) as f32).to_bits())),
        health: bodyOf(w, object).map_or([0; 2], |body| [w[body].m_currentHealth, w[body].m_maxHealth].map(f32::to_bits)),
        status: it.m_status.0,
        condition: it.m_modelCondition.0,
        team: it.m_team.map_or([0, 0, u32::MAX], |team| [w[team].m_id, w[w[team].m_proto].m_id, w[team].m_player as u32]),
        level: it.m_experienceTracker.m_currentLevel.0 as u32,
        built: [it.m_constructionPercent.to_bits(), it.m_builderID.0 as u32],
        disabled: it.m_disabledMask.0,
        production: kind.production.map_or(Vec::new(), |it| production(w, it)),
        upgrades: it.m_objectUpgradesCompleted.0,
        deeds: 0,
        inside: it.m_containedBy.map_or(0, |container| w.number(container)),
        powers: Vec::new(),
        bonus: [it.m_weaponBonusCondition, it.m_curWeaponSetFlags.0 as u32],
        disguise: disguise(w, object),
        weapons: if kind.hasWeapons { weapons(w, object) } else { inHand(w, object) },
        commands: it.m_more.map_or(AsciiString::default(), |more| w[more].m_commandSetStringOverride.clone()),
        parking: if kind.hasPlaces { air::placesOf(w, object) } else { Vec::new() },
        turrets: if kind.hasTurrets { turrets(w, object) } else { Default::default() },
        // By how much the speed of a step changes in a step: with two in a frame the speed of a frame changes by four times as much.
        accel: it.m_physics.filter(|_| kind.leans).map_or([0; 3], |physics| {
            let (accel, steps) = (&w[physics].m_prevAccel, stepsInFrame(w));
            [accel.x, accel.y, accel.z].map(|it| (it * (steps * steps) as f32).to_bits())
        }),
        drives: if kind.leans { drives(w, object) } else { [0; 3] },
        boxes: boxes(w, kind).unwrap_or(0) as u32,
        more: Vec::new(),
        hole: kind.hole.map_or([0; 2], |hole| [w[hole].m_rebuildTemplate.index() as u32, w[hole].m_reconstructingID.0 as u32]),
        isAwake: true,
    }
}

impl Twins {
    /// From now on this player sits at the page. True: another one than before, so all cells have to be looked at once more.
    pub fn sit(&mut self, player: u8) -> bool {
        self.still.fill(Still::default());
        self.fog.sit(player)
    }
    /// To look at him, or to change what is known of him: so nobody takes for granted any more that it holds.
    fn of(&mut self, object: Obj) -> &mut Twin {
        let place = object.place();
        if self.twins.len() <= place {
            self.twins.resize(place + 1, Twin::default());
            self.still.resize(place + 1, Still::default())
        }
        self.still[place] = Still::default();
        &mut self.twins[place]
    }

    /// The page has lost it: with the next frame it comes as somebody new. What it is, by the number of its template.
    pub fn anew(&mut self, w: &World, id: u32) -> Option<u32> {
        let object = w.find::<Object>(id)?;
        self.of(object).told.id = 0;
        Some(w[object].m_template.index() as u32)
    }

    pub fn look(&self, w: &World, to: &mut Vec<u32>) {
        for object in w.all::<Object>() {
            let it = look(w, object, &Kind::default());
            let isAwake = self.twins.get(object.place()).is_none_or(|twin| twin.told.isAwake);
            let isUnknown = self.twins.get(object.place()).is_some_and(|twin| twin.isUnknown);
            to.extend([it.id, w[object].m_template.index() as u32, if isUnknown { 2 } else { isAwake as u32 }]);
            to.extend(it.transform);
            to.extend(it.health);
            to.extend(turrets(w, object))
        }
    }

    /// The names by which the page finds what is a number here: of all things, of the weapons, of upgrades, sciences and special powers. What an order may name has the number before it by which the order calls it here.
    pub fn names(&self, w: &World) -> Vec<u32> {
        let (things, weapons) = (&w.rules::<Rules>().TheThingFactory, &w.rules::<Rules>().TheWeaponStore);
        let mut to = vec![things.iter().count() as u32];
        for (_, thing) in things.iter() {
            to.push(thing.m_templateID as u32);
            text(&mut to, &thing.m_nameString)
        }
        to.push(weapons.iter().count() as u32);
        weapons.iter().for_each(|(_, weapon)| text(&mut to, &weapon.m_name));
        let upgrades = &w.rules::<Rules>().TheUpgradeCenter;
        to.push(upgrades.iter().count() as u32);
        for (_, upgrade) in upgrades.iter() {
            to.push(upgrade.m_nameKey.0 as u32);
            text(&mut to, &upgrade.m_name)
        }
        let (sciences, powers) = (&w.rules::<Rules>().TheScienceStore, &w.rules::<Rules>().TheSpecialPowerStore);
        to.push(sciences.iter().count() as u32);
        for (_, science) in sciences.iter() {
            to.push(science.m_science.0 as u32);
            text(&mut to, w.rules::<Rules>().TheNameKeyGenerator.keyToName(NameKeyType(science.m_science.0)))
        }
        to.push(powers.iter().count() as u32);
        for (_, power) in powers.iter() {
            to.push(power.m_id);
            text(&mut to, &power.m_name)
        }
        to
    }

    /// Where the page looks from now on. In the next frame all are told who come into sight by it, and `near` tells them at once.
    pub fn look_at(&mut self, eyes: Option<Eyes>) {
        self.eyes = eyes
    }
    fn unknownCrowd<'a>(&'a self, w: &'a World) -> impl Iterator<Item = (Obj, &'a Twin)> {
        let crowd = self.twins.iter().filter(|it| it.told.id != 0 && it.isUnknown && it.kind.isOfCrowd);
        crowd.filter_map(|twin| w.find::<Object>(twin.told.id).map(|who| (who, twin)))
    }
    /// Units of the others of which the page has no twin: how many, and of each its place, its template, its player, and its status.
    pub fn far(&self, w: &World, to: &mut Vec<u32>) {
        let count = to.len();
        to.push(0);
        for (who, _) in self.unknownCrowd(w) {
            let (it, at) = (&w[who], w[who].getPosition());
            let Some(team) = it.m_team else { continue };
            to.extend([at.x.to_bits(), at.y.to_bits(), it.m_template.index() as u32, w[team].m_player as u32]);
            to.extend(words(it.m_status.0));
            to[count] += 1
        }
    }
    /// Between two frames the camera has gone somewhere else: who is there now, and has slept.
    pub fn near(&mut self, w: &mut World, to: &mut Vec<u32>) {
        self.things(w, to, true);
        let due = self.due(w);
        self.put_all(w, to, &due)
    }
    /// What was held back of those of whom the page knows by now
    fn due(&mut self, w: &World) -> Vec<(Audience, Seen)> {
        let (due, held): (Vec<_>, Vec<_>) = std::mem::take(&mut self.held).into_iter().partition(|(who, ..)| !self.isUnknown(w, *who));
        self.held = held;
        due.into_iter().filter(|(who, ..)| w.find::<Object>(who.0 as u32).is_some()).map(|(_, audience, seen)| (audience, seen)).collect()
    }
    fn isUnknown(&self, w: &World, who: ObjectID) -> bool {
        self.twinOf(w, who).is_some_and(|twin| twin.isUnknown)
    }
    fn twinOf(&self, w: &World, who: ObjectID) -> Option<&Twin> {
        w.find::<Object>(who.0 as u32).and_then(|it| self.twins.get(it.place())).filter(|twin| twin.told.id == who.0 as u32)
    }
    /// Without what nobody can see: the flash of a gun far away, and whatever becomes of a shell of which the page does not know. What lasts waits for it.
    pub fn sift(&mut self, w: &World, (audience, seen): (Audience, Seen)) -> Option<(Audience, Seen)> {
        let Some((who, lasts)) = seen.about() else {
            // A voice from somebody whom the page does not know comes from where he stands.
            return Some((
                audience,
                match seen {
                    Seen::Sound { name, who, pos, owner: 0 } if self.isUnknown(w, who) => {
                        let team = w.find::<Object>(who.0 as u32).and_then(|it| w[it].m_team);
                        Seen::Sound { name, who: ObjectID::INVALID_ID, pos, owner: team.map_or(0, |team| w[team].m_player) }
                    }
                    seen => seen,
                },
            ));
        };
        match self.twinOf(w, who) {
            // The camera that looks for a fight by itself goes there.
            Some(twin)
                if twin.isUnknown && twin.kind.isOfCrowd && matches!(seen, Seen::Shot { .. }) && self.eyes.as_ref().is_some_and(|eyes| eyes.hearsAll) =>
            {
                Some((audience, seen))
            }
            Some(twin) if twin.isUnknown && lasts => {
                self.held.push((who, audience, seen));
                None
            }
            Some(twin) if twin.isUnknown || !twin.told.isAwake && !lasts && !self.eyes.as_ref().is_some_and(|eyes| eyes.hearsAll) => self.heard(w, who, &seen),
            _ => Some((audience, seen)),
        }
    }
    /// What one hears of it all the same beside the picture. Many weapons have their only sound in the effect of the shot.
    fn heard(&self, w: &World, who: ObjectID, seen: &Seen) -> Option<(Audience, Seen)> {
        use ObjectStatusTypes as S;
        let it = w.find::<Object>(who.0 as u32)?;
        let (rules, gun, place) = (w.rules::<Rules>(), &w[it], *w[it].getPosition());
        match seen {
            Seen::Shot { weapon, pos, .. } => {
                let t = &rules.TheWeaponStore[*weapon];
                let fx = t.m_fireFXs[gun.m_experienceTracker.m_currentLevel.0 as usize];
                // isHiddenShot in src/rust/logic.ts
                let isHidden = gun.testStatus(S::OBJECT_STATUS_STEALTHED)
                    && !gun.testStatus(S::OBJECT_STATUS_DETECTED)
                    && !gun.testStatus(S::OBJECT_STATUS_DISGUISED)
                    && gun.m_team.is_none_or(|team| w[team].m_player != self.fog.seat)
                    && !rules.TheThingFactory[gun.m_template].m_kindof.test(KindOfType::KINDOF_MINE)
                    && !t.m_playFXWhenStealthed;
                let isHeard = fx.is_some() && rules.TheFXListStore[fx].m_hasSound && !isHidden;
                let pos = if t.isContactWeapon() { *pos } else { place };
                isHeard.then(|| (Audience::Place, Seen::Effect { fx: rules.TheFXListStore.keyOf(fx), who: ObjectID::INVALID_ID, pos }))
            }
            Seen::Flash { .. } => Some((Audience::Thing, Seen::MiscSound { what: "m_defectorTimerTickSound", who, pos: place })),
            _ => None,
        }
    }
    /// How many, and of each first how many words it has: who does not read all of them goes on at the right place all the same. What has no words, a shot that only tools count, is no line for the page: it would read the next one in its place.
    fn put_all(&self, w: &World, to: &mut Vec<u32>, shown: &[(Audience, Seen)]) {
        let count = to.len();
        to.push(0);
        for (audience, seen) in shown {
            let at = to.len();
            to.push(0);
            put_seen(to, w, *audience, seen);
            if to.len() == at + 1 {
                to.pop();
                continue;
            }
            to[at] = (to.len() - at - 1) as u32;
            to[count] += 1
        }
    }

    /// From now on the page hears of his place by `stands`, or no longer. A house that is moved all the same is told of, and the page takes it back.
    pub fn lent(&mut self, w: &World, number: u32, isLent: bool) {
        if let Some(who) = w.find::<Object>(number) {
            self.of(who).isLent = isLent
        }
    }
    /// What the picture has to know of all who may be lent: who is awake
    pub fn stands(&mut self, w: &mut World) -> Vec<Stand> {
        let awake = self.twins.iter().filter(|it| it.told.id != 0 && !it.isUnknown && it.told.isAwake);
        let mut all: Vec<(u32, bool, Obj)> = awake.filter_map(|it| Some((it.told.id, it.isLent, w.find::<Object>(it.told.id)?))).collect();
        all.sort_unstable_by_key(|(number, ..)| *number);
        let beat = Beat { steps: stepsInFrame(w), frame: w.frame };
        let (stood, turn, now) = (&mut self.stood, self.turn, w.frame);
        stood.resize_with(self.twins.len(), || None);
        // Who stands still was not touched, and stands as he did. The ground below him can be another all the same.
        let isSame = |place: usize, (since, stand): &(u32, Stand), number| {
            stand.number == number && stand.stands_still() && !w.touchedSince(place, *since) && number.wrapping_add(turn) % AGAIN != 0
        };
        let old: Vec<bool> = all.iter().map(|(number, _, who)| stood[who.place()].as_deref().is_some_and(|it| isSame(who.place(), it, *number))).collect();
        w.ask_all(|w| {
            let each = all.into_iter().zip(old).map(|((number, isLent, who), isOld)| {
                let known = &mut stood[who.place()];
                if !isOld {
                    *known = Some(Box::new((now, Stand::of(w, who, number, isLent, beat))))
                }
                let mut stand = known.as_ref()?.1.clone();
                stand.isLent = isLent;
                Some(stand)
            });
            each.flatten().collect()
        })
    }

    /// Of a frame of which the page is not told. Of all things it hears with the next one what has become of them; but who has shot now may be gone by then, or be seen where he is not now.
    pub fn keep(&mut self, w: &mut World) {
        for (audience, seen) in std::mem::take(&mut w.the_mut::<Shown>().0) {
            let isNew = seen.about().is_some_and(|(who, _)| self.twinOf(w, who).is_none() && w.find::<Object>(who.0 as u32).is_some());
            if isNew {
                self.kept.push((false, audience, seen))
            } else if let Some((audience, seen)) = self.sift(w, (audience, seen)) {
                self.kept.push((true, audience, seen))
            }
        }
    }

    /// `frames`: so many have gone by since the page was told last.
    pub fn write(&mut self, w: &mut World, to: &mut Vec<u32>, frames: u32) {
        (self.turn, self.frames) = (self.turn + frames, frames);
        let mut spoken = Vec::new();
        self.kept.iter().for_each(|(.., seen)| seen.names(&mut spoken));
        spoken.sort_unstable();
        // First who has gone: his row may be somebody else's by now. But who has done something meanwhile goes behind that.
        let (count, mut behind) = (to.len(), Vec::new());
        to.push(0);
        // Or it is another one now, or has another row: a state of another machine has come.
        let isAnother = |place: usize, twin: &Twin| w.find::<Object>(twin.told.id).is_none_or(|it| it.place() != place || w[it].m_template != twin.template);
        let stands = |place: usize, still: &Still| still.number != 0 && !w.touchedSince(place, still.since);
        let moved = (0..self.twins.len()).filter(|place| !stands(*place, &self.still[*place])).collect::<Vec<_>>();
        for place in moved {
            let twin = &mut self.twins[place];
            if twin.told.id == 0 || !isAnother(place, twin) {
                continue;
            }
            self.still[place] = Still::default();
            if !twin.isUnknown && spoken.binary_search(&twin.told.id).is_ok() && w.find::<Object>(twin.told.id).is_none() {
                behind.push(twin.told.id)
            } else if !twin.isUnknown {
                to.push(twin.told.id);
                to[count] += 1
            }
            twin.told.id = 0
        }
        // Then whom it has not seen for long, with all that are in him. It does not know of them any more, as if they had gone.
        if let Some(eyes) = self.eyes.as_ref().filter(|eyes| eyes.leavesOut && self.turn % 32 < frames) {
            let hasSlept = |it: &&Twin| it.told.id != 0 && !it.isUnknown && !it.told.isAwake && self.turn - it.sleepsSince > FORGOTTEN;
            let mut left: Vec<Obj> =
                self.twins.iter().filter(hasSlept).filter_map(|it| w.find::<Object>(it.told.id)).filter(|it| isLeftOut(w, *it, self.fog.seat, eyes)).collect();
            while let Some(who) = left.pop() {
                left.extend(w[who].m_contain.iter().flat_map(|it| &w[*it].m_containList));
                let twin = self.of(who);
                if !twin.isUnknown && twin.told.id == w.number(who) {
                    to.push(twin.told.id);
                    to[count] += 1;
                    twin.isUnknown = true;
                    twin.told = Told::nothing(twin.told.id)
                }
            }
        }
        self.things(w, to, false);

        let players = w.the::<PlayerList>().m_players.clone();
        // Of each player how many units that live the page does not know of: as long as he has one he has not lost.
        to.push(players.len() as u32);
        to.extend((0..players.len()).map(|at| self.unseen.get(at).copied().unwrap_or(0)));
        // A saved game says it, and some whom the page does not know have the last ones.
        to.push(w.nextObjectID());
        self.players.resize(players.len(), Vec::new());
        to.push(players.len() as u32);
        for (row, told) in players.iter().zip(&mut self.players) {
            let (first, rest) = player(w, *row);
            to.extend(first);
            if *told == rest {
                to.push(0)
            } else {
                to.push(rest.len() as u32);
                to.extend(&rest);
                *told = rest
            }
        }

        let mut shown = self.due(w);
        for (isSifted, audience, seen) in std::mem::take(&mut self.kept) {
            shown.extend(if isSifted { Some((audience, seen)) } else { self.sift(w, (audience, seen)) })
        }
        let all = std::mem::take(&mut w.the_mut::<Shown>().0);
        shown.extend(all.into_iter().filter_map(|it| self.sift(w, it)));
        let count = to.len();
        self.put_all(w, to, &shown);
        let missing = world::missing();
        if missing.len() != self.missing {
            self.missing = missing.len();
            to[count] += 1;
            let at = to.len();
            to.extend([0, Says::MISSING as u32, 0, 0]);
            text(to, missing.join("\n").as_bytes());
            to[at] = (to.len() - at - 1) as u32
        }

        // Which part of the map is the whole of it, and the cells that the one who sits at the page sees otherwise than before
        let (border, fog) = (w.the::<TerrainLogic>().m_activeBoundary as u32, &mut self.fog);
        fog.within(border);
        let count = to.len() + 1;
        to.extend([border, 0]);
        w.the_mut::<PartitionManager>().sight.takeChanged(|cell, clear, explored| {
            if let Some(word) = fog.tells(cell, clear.has(fog.seat), explored.has(fog.seat)) {
                to.push(word)
            }
        });
        to[count] = (to.len() - count - 1) as u32;
        // Nobody can go there any more, and it is still in the picture at the edge of the map.
        let beyond = std::mem::take(&mut w.the_mut::<PartitionManager>().sight.beyond);
        to.push(beyond.len() as u32);
        to.extend(beyond.iter().map(|(x, y, clear, explored)| x | y << 12 | (clear.has(fog.seat) as u32) << 30 | (explored.has(fog.seat) as u32) << 31));
        to.push(behind.len() as u32);
        to.extend(behind)
    }

    fn things(&mut self, w: &mut World, to: &mut Vec<u32>, isBetween: bool) {
        #[cfg(test)]
        let mut last = Vec::new();
        let count = to.len();
        to.push(0);
        // Whoever came last is the last, so they come by their numbers, and the page makes them in this order.
        let all = std::mem::take(&mut w.the_mut::<GameLogic>().objects);
        let (eyes, turn, frames, seat) = (self.eyes.take(), self.turn, self.frames, self.fog.seat);
        let mut unseen = Vec::new();
        let seesWays = eyes.as_ref().is_some_and(|eyes| seesWays(w, seat, eyes));
        for object in all.iter().copied() {
            let (number, row) = (w.number(object), object.place());
            if let Some(still) = self.still.get(row).filter(|still| still.number == number)
                && (isBetween || number.wrapping_add(turn) % AGAIN >= frames)
                && still.holds(w, row, eyes.as_ref())
            {
                if let How::Unknown(Some(player)) = still.how {
                    count_of(&mut unseen, player)
                }
                continue;
            }
            let twin = self.of(object);
            let isOther = twin.told.id != number;
            if isBetween && (isOther || twin.told.isAwake && !twin.isUnknown) {
                // Who was beside the picture stands where he was some frames ago, and may be in it now.
                let at = w[object].getPosition();
                let isLate = !isOther && twin.kind.isOfCrowd && !twin.isLent && eyes.as_ref().is_some_and(|eyes| eyes.isInPicture(at.x, at.y));
                if !isLate || w[object].getTransformMatrix().Row.as_flattened().iter().map(|it| it.to_bits()).eq(twin.told.transform) {
                    continue;
                }
            }
            if isOther {
                *twin = Twin { template: w[object].m_template, kind: kindOf(w, object), told: Told::nothing(number), ..Default::default() };
                twin.kind.isSlave = w.ask(|w| Object::getSlavedUpdate(w, object).is_some())
            }
            let isNew = isOther || twin.isUnknown;
            let Twin { kind, told, isLent, isUnknown, sleepsSince, .. } = twin;
            // Of somebody new no place has been told yet.
            let at = w[object].getPosition();
            let place = if isNew { [at.x, at.y] } else { [3, 7].map(|at| f32::from_bits(told.transform[at])) };
            // Of thousands whom nobody sees hardly one comes into sight in a frame, and whoever becomes his who sits there waits half a second.
            let isFar = *isUnknown
                && !isOther
                && (kind.isOfCrowd || kind.isLitter)
                && !isDue(number, turn, frames)
                && eyes.as_ref().is_some_and(|eyes| eyes.leavesOut && !eyes.hasPlace(at.x, at.y, kind.isOfCrowd));
            // A shot of light that begins so far away does not reach into the picture, and nobody waits for the end of a longer one: once it is here it never sleeps.
            let isBeam = kind.isBeam && isNew && (at.x, at.y) != (0.0, 0.0);
            let isAwake = !isFar
                && (!kind.sleeps.0 && !isBeam
                    || eyes.as_ref().is_none_or(|eyes| eyes.sees(w, object, number, place, kind.isOfCrowd, kind.sleeps.1.then_some(seat))));
            *isUnknown = isFar || isNew && (!isAwake && (kind.isUnasked || isBeam) || eyes.as_ref().is_some_and(|eyes| isLeftOut(w, object, seat, eyes)));
            let isInside = w[object].m_containedBy.is_some();
            if *isUnknown {
                let player = w[object].m_team.filter(|_| kind.isOfCrowd && !w[object].isEffectivelyDead()).map(|team| w[team].m_player);
                player.into_iter().for_each(|player| count_of(&mut unseen, player));
                if kind.isOfCrowd && !isInside {
                    self.still[row] = Still { number, since: w.frame, at: [at.x, at.y], how: How::Unknown(player) }
                }
                continue;
            }
            if isAwake || isNew || told.isAwake {
                *sleepsSince = turn
            }
            // Who falls asleep is told once more, or he would be seen where he stood last.
            if !isAwake && !isNew && !told.isAwake && (isBetween || !isDue(number, turn, frames)) {
                continue;
            }
            let isBeside = kind.isOfCrowd && isAwake && !isNew && told.isAwake && number.wrapping_add(turn) % 4 >= frames;
            if isBeside && eyes.as_ref().is_some_and(|eyes| !eyes.isInPicture(at.x, at.y) && !eyes.isChosen(number)) {
                continue;
            }
            let (deeds, powers, mut more) = w.ask(|w| (deeds(w, object, kind), powers(w, object), more(w, object, kind)));
            let isMine = w[object].m_team.is_some_and(|team| w[team].m_player == seat);
            moreOfAll(w, object, kind, isMine, &mut more);
            if (isMine || seesWays)
                && eyes.as_ref().is_some_and(|eyes| eyes.isChosen(number))
                && let Some(way) = way(w, object, isMine)
            {
                if more.is_empty() {
                    more.push(0)
                }
                more[0] |= more::WAY;
                more.extend(way)
            }
            let mut now = Told { deeds, powers, more, isAwake, ..look(w, object, kind) };
            if *isLent {
                now.transform = told.transform;
                // It leans here. The page asks how fast it is for its dust alone.
                now.accel = told.accel;
                if !kind.leans || number.wrapping_add(turn) % 4 >= frames {
                    now.speed = told.speed
                }
            }
            let at = to.len();
            to.extend([now.id, 0]);
            let mut mask = 0;
            let mut put = |is: bool, bit: u32, words: &[u32]| {
                if is {
                    mask |= bit;
                    to.extend(words)
                }
            };
            put(isNew, has::NEW, &[&[w[object].m_template.index() as u32], &now.team[..], &[w[object].m_producerID.0 as u32]].concat());
            put(isNew || now.inside != told.inside, has::INSIDE, &[now.inside]);
            // Whoever goes into something is put where that stands by the page, also when he goes from one tunnel to the next and has not moved here.
            put(isNew || now.transform != told.transform || now.inside != told.inside, has::PLACE, &now.transform);
            put(isNew || now.speed != told.speed, has::SPEED, &now.speed);
            // A new level gives a twin another health by itself.
            put(isNew || now.health != told.health || now.level != told.level, has::HEALTH, &now.health);
            let (statuses, conditions) = (ObjectStatusTypes::OBJECT_STATUS_COUNT.0, ModelConditionFlagType::MODELCONDITION_COUNT.0);
            for (bit, now, told, count) in [(has::STATUS, now.status, told.status, statuses), (has::CONDITION, now.condition, told.condition, conditions)] {
                // Whoever is new at the page has made himself some bits there.
                let gone = if isNew { !now & ((1 << count) - 1) } else { told & !now };
                put(isNew || now != told, bit, &[words(gone), words(now & !told)].concat())
            }
            put(!isNew && now.team != told.team, has::TEAM, &now.team);
            put(isNew || now.level != told.level, has::LEVEL, &[now.level]);
            put(isNew || now.built != told.built, has::BUILT, &now.built);
            put(isNew || now.disabled != told.disabled, has::DISABLED, &words(now.disabled));
            put(now.production != told.production, has::PRODUCTION, &[&[now.production.len() as u32 / 8], &now.production[..]].concat());
            put(isNew || now.upgrades != told.upgrades, has::UPGRADES, &words(now.upgrades));
            put(now.deeds != told.deeds, has::DEEDS, &[now.deeds]);
            put(now.powers != told.powers, has::POWERS, &[&[now.powers.len() as u32 / 6], &now.powers[..]].concat());
            put(isNew || now.bonus != told.bonus, has::BONUS, &now.bonus);
            put(now.disguise != told.disguise, has::DISGUISE, &now.disguise.map(|it| it.wrapping_sub(1)));
            let isArmed = isNew || now.weapons != told.weapons;
            put(isArmed, has::WEAPONS, &if isArmed { weapons(w, object) } else { now.weapons });
            put(kind.hasTurrets && (isNew || now.turrets != told.turrets), has::TURRETS, &now.turrets);
            put(now.accel != told.accel, has::ACCEL, &now.accel);
            put(now.drives != told.drives, has::DRIVES, &now.drives);
            put(now.more != told.more, has::MORE, if now.more.is_empty() { &[0] } else { &now.more });
            put(now.boxes != told.boxes || isNew && boxes(w, kind).is_some(), has::BOXES, &[now.boxes]);
            if now.commands != told.commands {
                mask |= has::COMMANDS;
                text(to, &now.commands)
            }
            if now.parking != told.parking {
                mask |= has::PARKING;
                to.push(now.parking.len() as u32);
                to.extend_from_slice(&now.parking)
            }
            if now.hole != told.hole {
                mask |= has::HOLE;
                to.extend(now.hole)
            }
            if isNew && !isAwake || !isNew && now.isAwake != told.isAwake {
                mask |= has::AWAKE;
                to.push(now.isAwake as u32)
            }
            if mask == 0 {
                to.truncate(at)
            } else {
                to[at + 1] = mask;
                to[count] += 1;
                #[cfg(test)]
                last.push(number);
                *told = now
            }
            // While the page draws a tank itself it hears of its speed only in each fourth frame, and whether its motor pulls is over after a while.
            let goesOn = kind.leans && (*isLent || told.drives[0] & 4 != 0);
            let stands = w[object].getPosition();
            let isWhereItWas = [3, 7].map(|at| f32::from_bits(told.transform[at])) == [stands.x, stands.y];
            if kind.isItsOwn && !isInside && !goesOn && isWhereItWas {
                let isOwn = kind.sleeps.1 && w[object].m_team.is_some_and(|team| w[team].m_player == seat);
                let how = match isAwake {
                    true if !kind.sleeps.0 || isOwn => How::Always,
                    true => How::Seen(kind.isOfCrowd),
                    false => How::Asleep(kind.isOfCrowd),
                };
                self.still[row] = Still { number, since: w.frame, at: [stands.x, stands.y], how }
            }
        }
        w.the_mut::<GameLogic>().objects = all;
        #[cfg(test)]
        {
            self.last = last
        }
        if !isBetween {
            self.unseen = unseen
        }
        self.eyes = eyes
    }
}

fn count_of(all: &mut Vec<u32>, player: u8) {
    let at = player as usize;
    all.resize(all.len().max(at + 1), 0);
    all[at] += 1
}

/// What tests ask
#[cfg(test)]
impl Twins {
    /// Who has changed, of whom the last frame has told
    pub fn told_last(&self) -> Vec<u32> {
        self.last.clone()
    }
    pub fn place_told(&self, w: &World, who: Obj) -> Option<[f32; 2]> {
        self.twinOf(w, ObjectID(w.number(who) as i32)).map(|twin| [3, 7].map(|at| f32::from_bits(twin.told.transform[at])))
    }
    pub fn more_told(&self, w: &World, who: Obj) -> Vec<u32> {
        self.twinOf(w, ObjectID(w.number(who) as i32)).map(|twin| twin.told.more.clone()).unwrap_or_default()
    }
    pub fn is_awake(&self, w: &World, who: Obj) -> bool {
        self.twinOf(w, ObjectID(w.number(who) as i32)).is_some_and(|twin| twin.told.isAwake)
    }
    pub fn held(&self) -> usize {
        self.held.len()
    }
}

/// What a row says. src/rust has the same names and numbers (test/rustkinds.test.ts). Two with one number do not compile.
#[allow(non_camel_case_types, clippy::upper_case_acronyms)]
#[derive(Clone, Copy)]
#[repr(u32)]
enum Says {
    SHOT = 1,
    BURST = 2,
    HIT = 3,
    DIED = 4,
    EFFECT = 5,
    SOUND = 6,
    MESSAGE = 7,
    EVA = 8,
    /// The names of what was asked for and is not written yet: all of them, when there is one more
    MISSING = 9,
    FLOATING = 10,
    LASER = 11,
    STREAM = 19,
    PARTICLES = 12,
    LOOP = 13,
    ANIMATION = 14,
    ANIMATION_AT = 22,
    FLASH = 15,
    SCRIPT = 16,
    NAMED = 20,
    UPLINK = 17,
    GRID = 21,
    RADAR = 18,
    // src/rust/dying.ts
    SMOKE = 30,
    SMOKE_ENDS = 31,
    SCORCH = 32,
    TINT = 33,
    OFFSET = 34,
    DESELECTED = 35,
    /// Done of object/src/shown.rs
    DONE = 40,
    // src/rust/air.ts
    DECAL = 60,
    DECAL_ENDS = 61,
    DECAL_MOVES = 62,
    SELECTED = 63,
    STRAFED = 64,
    PARTICLES_AT = 65,
    WAVE = 66,
    ROPE = 67,
    ROPES_FALL = 68,
    LAUNCH = 69,
    // What src/rust/small.ts shows
    MISC_SOUND = 23,
    HEALED = 24,
    DETECTED = 25,
    PING = 26,
    ICON = 27,
    SUB_OBJECTS = 28,
    DEBRIS = 36,
    FADE = 37,
    GUNS = 29,
    SWAY = 38,
    HIDDEN = 50,
    ONCE = 51,
}
/// Its kind, for whom it is (two words), and what it says.
fn put_seen(to: &mut Vec<u32>, w: &World, audience: Audience, seen: &Seen) {
    let begin = |to: &mut Vec<u32>, kind: Says| {
        let whom = match audience {
            Audience::All => [0, 0],
            Audience::Place => [1, 0],
            Audience::Thing => [2, 0],
            Audience::Player(player) => [3, player as u32],
        };
        to.push(kind as u32);
        to.extend(whom)
    };
    match seen {
        Seen::Shot { who, weapon, slot, barrel, victim, pos } => {
            begin(to, Says::SHOT);
            to.extend([who.0 as u32, weapon.index() as u32, slot.0 as u32, *barrel as u32, victim.0 as u32]);
            to.extend(coord(pos))
        }
        Seen::SilentShot { .. } => {}
        Seen::Burst { who, weapon, pos } => {
            begin(to, Says::BURST);
            to.extend([who.0 as u32, weapon.index() as u32]);
            to.extend(coord(pos))
        }
        Seen::Hit { victim, source, damageType, amount, isOwn } => {
            begin(to, Says::HIT);
            to.extend([victim.0 as u32, source.0 as u32, damageType.0 as u32, amount.to_bits()]);
            // Whose he is: the page may not know him.
            to.push(w.find::<Object>(source.0 as u32).and_then(|it| w[it].m_team).map_or(u32::MAX, |team| w[team].m_player as u32));
            to.push(*isOwn as u32)
        }
        Seen::Died { who, killer, damageType, deathType } => {
            begin(to, Says::DIED);
            to.extend([who.0 as u32, killer.0 as u32, damageType.0 as u32, deathType.0 as u32])
        }
        Seen::Effect { fx, who, pos } => {
            begin(to, Says::EFFECT);
            to.push(who.0 as u32);
            to.extend(coord(pos));
            text(to, w.rules::<Rules>().TheNameKeyGenerator.keyToName(*fx))
        }
        Seen::Sound { name, who, pos, owner } => {
            begin(to, Says::SOUND);
            to.push(who.0 as u32);
            to.extend(coord(pos));
            text(to, name);
            to.push(*owner as u32)
        }
        Seen::Smoke { system, who, pos, slot, .. } => {
            begin(to, Says::SMOKE);
            to.extend([who.0 as u32, *slot]);
            to.extend(coord(pos));
            text(to, w.rules::<Rules>().TheNameKeyGenerator.keyToName(*system))
        }
        Seen::SmokeEnds { who, slots } => {
            begin(to, Says::SMOKE_ENDS);
            to.extend([who.0 as u32, slots.start, slots.end])
        }
        Seen::Scorch { pos, size } => {
            begin(to, Says::SCORCH);
            to.extend(coord(pos));
            to.push(size.to_bits())
        }
        Seen::Tint { who, tint, isOn } => {
            begin(to, Says::TINT);
            to.extend([who.0 as u32, tint.0 as u32, *isOn as u32])
        }
        Seen::Deselected { who } => {
            begin(to, Says::DESELECTED);
            to.push(who.0 as u32)
        }
        Seen::Offset { who, offset } => {
            begin(to, Says::OFFSET);
            to.push(who.0 as u32);
            to.extend(coord(offset))
        }
        Seen::Message { label } => {
            begin(to, Says::MESSAGE);
            text(to, label)
        }
        Seen::Eva { message } => {
            begin(to, Says::EVA);
            to.push(*message as u32)
        }
        Seen::Floating { label, amount, pos, color } => {
            begin(to, Says::FLOATING);
            to.extend([*amount as u32, *color]);
            to.extend(coord(pos));
            text(to, label)
        }
        Seen::Stream { stream, source, projectile, victim, pos } => {
            begin(to, Says::STREAM);
            to.extend([stream, source, projectile, victim].map(|id| id.0 as u32));
            to.extend(coord(pos))
        }
        Seen::Laser { laser, from, to: target, start, end, bone } => {
            begin(to, Says::LASER);
            to.extend([laser.0 as u32, from.0 as u32, target.0 as u32]);
            to.extend(coord(start));
            to.extend(coord(end));
            text(to, bone)
        }
        Seen::Particles { system, who, offset, frames: long } => {
            begin(to, Says::PARTICLES);
            to.extend([who.0 as u32, frames(w, *long)]);
            to.extend(coord(offset));
            text(to, w.rules::<Rules>().TheNameKeyGenerator.keyToName(*system))
        }
        Seen::Loop { name, who, isOn, again } => {
            begin(to, Says::LOOP);
            to.extend([who.0 as u32, *isOn as u32 * (1 + *again as u32)]);
            text(to, name)
        }
        Seen::Animation { who, frames: long, isLoop } => {
            begin(to, Says::ANIMATION);
            to.extend([who.0 as u32, frames(w, *long), *isLoop as u32])
        }
        Seen::AnimationAt { who, frame } => {
            begin(to, Says::ANIMATION_AT);
            to.extend([who.0 as u32, frames(w, *frame)])
        }
        Seen::Debris { who, look } => {
            begin(to, Says::DEBRIS);
            to.extend([who.0 as u32, look.isColored as u32, look.shadowType]);
            text(to, &look.model);
            look.animations.iter().for_each(|name| text(to, name));
            text(to, w.rules::<Rules>().TheNameKeyGenerator.keyToName(look.fxFinal))
        }
        Seen::Fade { who, frames: long, isIn } => {
            begin(to, Says::FADE);
            to.extend([who.0 as u32, frames(w, *long), *isIn as u32])
        }
        Seen::Flash { who, by } => {
            begin(to, Says::FLASH);
            to.extend([who.0 as u32, by.0 as u32])
        }
        Seen::Grid { who, isOn, range, whole, frames } => {
            begin(to, Says::GRID);
            to.extend([who.0 as u32, *isOn as u32, range.to_bits(), whole.to_bits(), *frames])
        }
        Seen::Uplink { who, status, laser, at, scorch } => {
            begin(to, Says::UPLINK);
            to.extend([who.0 as u32, status.0 as u32, laser.0 as u32, *scorch as u32]);
            to.extend(coord(at))
        }
        Seen::Hidden { who, isHidden } => {
            begin(to, Says::HIDDEN);
            to.extend([who.0 as u32, *isHidden as u32])
        }
        Seen::Once { name, who } => {
            begin(to, Says::ONCE);
            to.push(who.0 as u32);
            text(to, name)
        }
        Seen::Radar { event, who, pos } => {
            begin(to, Says::RADAR);
            to.extend([*event as u32, who.0 as u32]);
            to.extend(coord(pos))
        }
        Seen::Done { what, who, by, number } => {
            begin(to, Says::DONE);
            to.extend([*what as u32, who.0 as u32, by.0 as u32, *number as u32])
        }
        Seen::MiscSound { what, who, .. } => {
            begin(to, Says::MISC_SOUND);
            to.push(who.0 as u32);
            text(to, what.as_bytes())
        }
        Seen::Healed { who } => {
            begin(to, Says::HEALED);
            to.push(who.0 as u32)
        }
        Seen::Detected { who, isMine } => {
            begin(to, Says::DETECTED);
            to.extend([who.0 as u32, *isMine as u32])
        }
        Seen::Ping { who, found } => {
            begin(to, Says::PING);
            to.extend([who.0 as u32, found.len() as u32]);
            to.extend(found.iter().map(|it| it.0 as u32))
        }
        Seen::Icon { name, pos, seconds, risePerSecond } => {
            begin(to, Says::ICON);
            to.extend(coord(pos));
            to.extend([seconds.to_bits(), risePerSecond.to_bits()]);
            text(to, name)
        }
        Seen::Decal { decal } => {
            let (who, t) = (decal.who.0 as u32, &decal.template);
            begin(to, Says::DECAL);
            to.extend([who, decal.place as u32, decal.player as u32]);
            to.extend(coord(&decal.pos));
            to.extend([decal.radius, t.m_minOpacity, t.m_maxOpacity].map(Real::to_bits));
            to.extend([t.m_shadowType, frames(w, t.m_opacityThrobTime), t.m_color as u32, t.m_onlyVisibleToOwningPlayer as u32]);
            text(to, &t.m_name)
        }
        Seen::DecalMoves { who, place, pos } => {
            begin(to, Says::DECAL_MOVES);
            to.extend([who.0 as u32, *place as u32]);
            to.extend(coord(pos))
        }
        Seen::Rope { who, number, pos, length, most } => {
            begin(to, Says::ROPE);
            to.extend([who.0 as u32, *number as u32]);
            to.extend(coord(pos));
            to.extend([length, most].map(|it| it.to_bits()))
        }
        Seen::RopesFall { who, frames } => {
            begin(to, Says::ROPES_FALL);
            to.extend([who.0 as u32, *frames])
        }
        Seen::Wave { who, isOver } => {
            begin(to, Says::WAVE);
            to.extend([who.0 as u32, *isOver as u32])
        }
        Seen::Launch { player, pos } => {
            begin(to, Says::LAUNCH);
            to.extend(coord(pos));
            to.push(u32::from(*player))
        }
        Seen::ParticlesAt { system, at } => {
            begin(to, Says::PARTICLES_AT);
            to.extend(at.Row.iter().flatten().map(|it| it.to_bits()));
            text(to, w.rules::<Rules>().TheNameKeyGenerator.keyToName(*system))
        }
        Seen::Strafed { system, pos } => {
            begin(to, Says::STRAFED);
            to.extend(coord(pos));
            text(to, w.rules::<Rules>().TheNameKeyGenerator.keyToName(*system))
        }
        Seen::Selected { who } => {
            begin(to, Says::SELECTED);
            to.push(who.0 as u32)
        }
        Seen::DecalEnds { who, place } => {
            begin(to, Says::DECAL_ENDS);
            to.extend([who.0 as u32, *place as u32])
        }
        Seen::SubObjects { who, show, hide } => {
            begin(to, Says::SUB_OBJECTS);
            to.push(who.0 as u32);
            for names in [show, hide] {
                to.push(names.len() as u32);
                names.iter().for_each(|name| text(to, name))
            }
        }
        Seen::Sway { who, pitch, roll } => {
            begin(to, Says::SWAY);
            to.extend([who.0 as u32, pitch.to_bits(), roll.to_bits()])
        }
        Seen::Guns { who, guns } => {
            begin(to, Says::GUNS);
            to.extend([who.0 as u32, guns.len() as u32]);
            for gun in guns {
                to.extend([gun.place as u32, gun.isFiring as u32, gun.angle.to_bits()]);
                to.extend(coord(&gun.pos))
            }
        }
        Seen::Script { script, isFalse, place, whom, .. } => {
            begin(to, Says::SCRIPT);
            to.extend([*script, *isFalse as u32, *place as u32, whom.callingTeam, whom.conditionTeam, whom.object.0 as u32, whom.player as u32])
        }
        Seen::Named { who, name } => {
            begin(to, Says::NAMED);
            to.push(who.0 as u32);
            text(to, name)
        }
    }
}
