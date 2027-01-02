/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: of GameLogic.cpp and ThingFactory.cpp how somebody comes and goes and who has his turn. This crate knows all others: it has the list of the classes of modules, and puts the functions of
//! the areas into the slots of those who call them.

mod modules;
mod thingfactory;
pub use modules::MODULES;
pub use object::GameLogic;
pub use thingfactory::*;

use economy::{BuildAssistant, SpawnBehavior};
use enums::*;
use ground::TerrainLogic;
use math::basetype::{Coord3D, Region3D};
use math::matrix3d::Matrix3D;
use object::*;
use partition::PartitionManager;
use players::{Side, VictoryConditions, updatePlayers};
use std::sync::{Arc, Once};
use thing::ObjectDisabled;
use threads::Threads;
use weapons::{ObjectWeapons, WeaponStoreState, isPossible};
use world::{Class, Difference, Done, Order, PHASE_PHYSICS, Sees, World};
use xfer::State;

fn fill() {
    static ONCE: Once = Once::new();
    ONCE.call_once(|| {
        moving::fill();
        ai::fill();
        damage::fill();
        weapons::fill();
        thing::fill();
        players::fill();
        teams::fill();
        scripts::fill();
        slots::PlayerList_update.fill(updatePlayers);
        slots::BuildAssistant_update.fill(BuildAssistant::update);
        slots::VictoryConditions_update.fill(VictoryConditions::update);
        ground::fill();
        partition::fill();
        economy::fill();
        air::fill();
        computer::fill();
        small::fill();
        contain::fill();
        powers::fill();
        paths::fill();
        large::fill();
        slots::SpawnBehavior_canAnySlavesAttack.fill(|w, hive| SpawnBehavior::slaves(w, hive).into_iter().any(|it| Object::isAbleToAttack(w, it)));
        slots::SpawnBehavior_getCanAnySlavesUseWeaponAgainstTarget.fill(|w, hive, attackType, victim, pos, source| {
            let target = victim.map_or(Target::Pos(*pos), Target::Object);
            let slaves = SpawnBehavior::slaves(w, hive).into_iter();
            let results: Vec<_> = slaves.map(|it| Object::getAbleToUseWeaponAgainstTarget(w, it, attackType, target, source, None)).collect();
            let first = |is: fn(CanAttackResult) -> bool| results.iter().copied().find(|result| is(*result));
            // Prioritize the reasonings!
            first(isPossible).or_else(|| first(|it| it == CanAttackResult::ATTACKRESULT_INVALID_SHOT)).unwrap_or(CanAttackResult::ATTACKRESULT_NOT_POSSIBLE)
        });
        slots::TheThingFactory_newObject.fill(newObject);
        slots::TheThingFactory_newObjectWithStatus.fill(newObjectWithStatus);
        slots::TheGameLogic_destroyObject.fill(destroyObject);
    })
}

/// Whether modules of this class are AIUpdateInterface or derived from it.
pub fn isAI(class: u16) -> bool {
    class == classes::AI_UPDATE_INTERFACE || MODULES.iter().any(|it| it.class.number == class && it.class.bases.contains(&classes::AI_UPDATE_INTERFACE))
}

/// The map of a world that nobody has given one, and the size of the partition manager's cells there
const FIELD: Region3D = Region3D { lo: Coord3D { x: -5000.0, y: -5000.0, z: 0.0 }, hi: Coord3D { x: 5000.0, y: 5000.0, z: 1.0 } };
const FIELD_CELLS: Real = 50.0;

/// A world by these rules, with so many players, each against all. Rules of fewer than 30 steps a second are those of macro mode (docs/macro.md).
pub fn begin(order: Order, seed: u32, rules: Arc<Rules>, players: usize, threads: Arc<Threads>) -> World {
    fill();
    let steps = rules.steps();
    let mut w = World::new(order, seed, rules, threads);
    w.setSteps(steps);
    if steps < 30 {
        w.setMacro()
    }
    w.put(ModuleClasses::new(MODULES));
    w.put(VictoryConditions::default());
    w.put(BuildAssistant::default());
    w.put(ai::TheAI::default());
    w.put(scripts::ScriptEngine::new(Default::default()));
    w.put(Shown::default());
    w.put(Stories::default());
    w.put(TerrainLogic::field(FIELD));
    w.put(PartitionManager::new(FIELD, FIELD_CELLS, order == Order::Exact));
    w.put(WeaponStoreState::default());
    w.put(GameLogic::default());
    w.put(paths::Pathfinder::default());
    w.put(large::Large::default());
    w.put(Holes::default());
    w.put(ProRules::default());
    w.knows(&[
        Object::INFO,
        ObjectMore::INFO,
        Team::INFO,
        AIPlayer::INFO,
        AISkirmishPlayer::INFO,
        computer::StandInPlayer::INFO,
        Player::INFO,
        TeamPrototype::INFO,
        Weapon::INFO,
        AIAttackState::INFO,
        AIStates::INFO,
        Path::INFO,
        LocomotorSet::INFO,
        TurretAI::INFO,
    ]);
    w.knows(&MODULES.iter().map(|module| module.class).collect::<Vec<_>>());
    players::newGame(&mut w, &vec![Side::default(); players]);
    let all = Players((1 << players) - 1);
    for (player, enemies) in w.the_mut::<PlayerList>().m_enemies.iter_mut().enumerate() {
        *enemies = Players(all.0 & !Players::of(player as u8).0)
    }
    w.next_frame();
    w
}

/// The ground of a game. Whoever stands somewhere already stands there now too.
pub fn newMap(w: &mut World, ground: TerrainLogic) {
    let (isExact, cellSize) = (w.isExact(), w.rules::<Rules>().TheGlobalData.m_partitionCellSize);
    let here = w.the::<PartitionManager>().registered();
    w.put(PartitionManager::on(&ground, cellSize, isExact));
    w.put(ground);
    for object in here {
        w.now(object, |w| {
            // What it has seen on the other map is forgotten with it.
            if let Some(more) = w[object].m_more {
                let more = &mut w[more];
                (more.m_partitionLastLook, more.m_partitionRevealAllLastLook, more.m_partitionLastShroud) = Default::default()
            }
            PartitionManager_registerObject(w, object)
        })
    }
}
/// Everybody can be found: before the first frame of a game that did not begin here, when all are there.
pub use partition::settle;

fn destroyObject(w: &mut Now, object: Obj) {
    deed!(w, GameLogic.destroyObject, "-", object);
    if w[object].isDestroyed() {
        return;
    }
    w[object].setStatus(ObjectStatusTypes::OBJECT_STATUS_DESTROYED, true);
    if let Some(ai) = w[object].m_ai {
        let mut him = w.be(object);
        let ai = him.mine(ai);
        him[ai].setLocomotorGoalNone();
        <AIUpdateInterface as ai::AIUpdateInterfaceMembers>::destroyPath(&mut him, ai)
    }
    w.be(object).go();
    // Object::onDestroy: This is the old cleanUpContain safeguard. Say goodbye so they don't try to look us up.
    if let Some(contain) = w[object].m_containedBy.and_then(|it| w[it].m_contain) {
        ContainModuleInterface::removeFromContain(w, contain, object, false)
    }
    // run the onDelete on all modules present so they each have an opportunity to cleanup anything they need to ... including talking to any other modules
    for module in w[object].m_behaviors.clone().iter() {
        if let Some(onDelete) = moduleClass(w, *module).onDelete {
            onDelete(&mut w.be(object), *module)
        }
    }
    // Have to remove ourself from looking as well.  RebuildHoleWorkers definately hit here.
    Object_handlePartitionCellMaintenance(w, object);
    if Object::isKindOf(w, object, KindOfType::KINDOF_WALK_ON_TOP_OF_WALL) {
        Pathfinder_removeWallPiece(w, object)
    }
}

/// What GameLogic::update does around the `update` of a module.
fn turn(w: &mut W, module: Mine<UpdateModule>) -> SleepTime {
    let class = moduleClass(w, module.idx().up());
    let disabled = w[w.me()].m_disabledMask;
    match class.update {
        Some(update) if class.hasTurns(w, module.idx().up(), disabled) => {
            if w.the::<Holes>().hasTurn(module.idx().class()) {
                let sleep = update(w, module);
                // Who only looks whether he is finished, and counts nothing: in macro mode once in half a second is enough.
                let onlyLooks = module.idx().class() == classes::GENERATE_MINEFIELD_BEHAVIOR;
                if w.isMacro() && sleep == UPDATE_SLEEP_NONE && onlyLooks { stepsOfAMove(w) } else { sleep }
            } else {
                UPDATE_SLEEP_NONE
            }
        }
        Some(_) => 0, // default, if it is disabled: the next frame, as for 1, and the judge sees that there was no turn.
        None => UPDATE_SLEEP_FOREVER,
    }
}

/// A part of the frame, unless it is a hole, and then the judge looks.
fn run(w: &mut World, (part, update): (Part, fn(&mut World))) {
    if w.the::<Holes>().parts.as_ref().is_none_or(|parts| parts.contains(&part)) {
        update(w)
    }
    if let Some(done) = w.done {
        done(w, Done::Part(part.name()))
    }
    w.mark(part.name())
}

/// GameLogic::update, in the order of docs/fast-order.md, which is the original's. The orders of the players come before it, from whoever has them.
pub fn update(w: &mut World) {
    updateWith(w, |_| {});
}
/// The same with the orders of the players, which come behind the scripts and the ground. Whether time has gone on: while a script has stopped it, nobody asks for the orders.
pub fn updateWith(w: &mut World, orders: impl FnOnce(&mut World)) -> bool {
    w.mark("between frames");
    w.step(|w| step(w, orders))
}
/// More than this nobody has to see at once. Where no page fetches it, it would pile up as long as the game goes on.
const MOST_SHOWN: usize = 1 << 18;
fn step(w: &mut World, orders: impl FnOnce(&mut World)) -> bool {
    if w.the::<Shown>().0.len() > MOST_SHOWN {
        w.the_mut::<Shown>().0.clear()
    }
    // Whoever has taken the state of another machine makes the ground of large battles anew. It is the one that the other has, since that was made to fit the cells at the end of the last step, and nothing has changed them yet.
    Large_beforeWays(w);
    w.mark("the ground");
    // HEAD. TerrainLogic update needs to happen after ScriptEngine update, but before object updates.  jba.
    let head: [(Part, fn(&mut World)); 2] = [(Part::scripts, ScriptEngine_update), (Part::terrain, TerrainLogic_update)];
    for part in head {
        run(w, part);
        if part.0 == Part::scripts && w.ask(ScriptEngine_isTimeFrozen) {
            return false;
        }
    }
    orders(w);
    Large_beginFrame(w);
    w.mark("who is seen");
    w.update_modules(turn, [Sees::All, Sees::Themselves, Sees::All, Sees::All], |w, phase| {
        if phase == PHASE_PHYSICS {
            // Each factory asks how many like it there are.
            players::countAll(w)
        }
    });
    let behind: [(Part, fn(&mut World)); 7] = [
        (Part::paths, Pathfinder_processPathfindQueue),
        (Part::players, PlayerList_update),
        (Part::build, BuildAssistant_update),
        (Part::touch, PartitionManager_update),
        (Part::destroy, processDestroyList),
        (Part::delayed, weapons::updateWeaponStore),
        (Part::victory, VictoryConditions_update),
    ];
    behind.into_iter().for_each(|part| run(w, part));
    // Handle disabled statii (and re-enable objects once frame matches). The C++ begins with who came last.
    let disabled = whoIsDisabled(w);
    let isOver = |it: &Obj| (0..DISABLED_COUNT).any(|i| w[*it].isDisabledByType(DisabledType(i as i32)) && w.frame >= w[*it].m_disabledTillFrame[i]);
    let disabled: Vec<Obj> = disabled.into_iter().filter(isOver).collect();
    for object in disabled.into_iter().rev() {
        w.now(object, |w| Object::checkDisabledStatus(w, object))
    }
    w.mark("disabled");
    Large_beforeWays(w);
    w.mark("the ground");
    w.next_frame();
    settleTruce(w);
    true
}
/// GameLogic::processDestroyList: whoever is destroyed goes for good, and with him those inside: their turn comes in the same pass.
fn processDestroyList(w: &mut World) {
    w.take_gone::<Weapon>().into_iter().for_each(|weapon| w.give_back(weapon));
    let mut gone = w.take_gone::<Object>();
    if gone.is_empty() {
        return;
    }
    // What Pathfinder::classifyFence finds in a variable that nobody has set: docs/order.md.
    w.the_mut::<paths::Pathfinder>().m_classifyFenceZeroInit = w.isExact();
    while !gone.is_empty() {
        for object in gone {
            goForGood(w, object);
            w.the_mut::<paths::Pathfinder>().m_classifyFenceZeroInit = false
        }
        gone = w.take_gone::<Object>()
    }
    w.with(|logic: &mut GameLogic, w| logic.objects.retain(|object| w.isThere(*object)))
}
/// Object's destructor
fn goForGood(w: &mut World, object: Obj) {
    // Say goodbye to whoever he sits in, so they don't try to look us up. That one may be gone already.
    if let Some(around) = w[object].m_containedBy {
        let contain = if w.isThere(around) { w[around].m_contain } else { None };
        w.now(object, |w| match contain {
            Some(contain) => ContainModuleInterface::removeFromContain(w, contain, object, false),
            None => Object::onRemovedFrom(w, object),
        })
    }
    w.now(object, |w| PartitionManager_unRegisterObject(w, object));
    let (modules, weapons) = (w[object].m_behaviors.clone(), w[object].m_weaponSet.m_weapons);
    for module in modules.iter() {
        if let Some(onEnd) = w.the::<ModuleClasses>().get(module.class()).onEnd {
            w.now(object, |w| onEnd(w, *module))
        }
    }
    // Nobody goes on believing that he sits in it: the original would read freed memory.
    if w[object].m_contain.is_some() {
        let isLeft = |it: &Obj| w.isThere(*it) && w[*it].m_containedBy == Some(object);
        for left in w.the::<GameLogic>().objects.iter().copied().filter(isLeft).collect::<Vec<_>>() {
            notYet("somebody is left inside of what is gone");
            w.now(left, |w| Object::onRemovedFrom(w, left))
        }
    }
    w.now(object, |w| {
        Pathfinder_removeObjectFromPathfindMap(w, object);
        tellScripts(w, object);
        ScriptEngine_notifyOfObjectDestruction(w, object);
        Object_setTeam(w, object, None)
    });
    w.leaveModules(object, &modules);
    weapons.into_iter().flatten().for_each(|weapon| w.give_back(weapon));
    w[object].m_more.take().into_iter().for_each(|more| w.give_back(more));
    modules.iter().for_each(|module| deleteModule(w, *module));
    w.end(object)
}

/// A sum over who is where, how he is and whether he counts as alive, what he is at, and how much everybody has. The sums of the state say too when who has his next turn, which is another frame for whoever dozes (`W::dozes`): this one is the same.
pub fn seen(w: &mut World) -> u64 {
    w.ask(|w| {
        let mut all = Vec::new();
        for it in w.the::<GameLogic>().objects.iter().copied() {
            let (me, state) = (&w[it], w[it].m_ai.map_or(0, |ai| w[ai].getCurrentStateID()));
            ((w.getID(it), *me.getPosition()), me.getOrientation()).put(&mut all);
            (Object::getActiveBody(w, it).map_or(0.0, |body| w[body].m_currentHealth), state).put(&mut all);
            ((me.m_modelCondition, me.m_status), (me.m_disabledMask, me.isEffectivelyDead())).put(&mut all)
        }
        w.the::<PlayerList>().m_players.iter().for_each(|player| w[*player].m_money.countMoney().put(&mut all));
        all.iter().fold(0, |sum: u64, byte| (sum ^ *byte as u64).wrapping_mul(0x100_0000_01b3))
    })
}

/// What is another where somebody dozes: when he has his next turn; what a hacker counts, as the frame in which he is done in place of the turns until then; when he would brake, which each order to walk sets anew; and a speed that is worked
/// out when somebody asks for it
const MAY_DIFFER: [&str; 5] = ["nextCallFrame", "sleepTill", "framesRemaining", "donutTimer", "velMag"];
/// In what one game is another than the same one in which nobody dozes (`World::isThorough`): in nothing, in the whole state
pub fn partedFrom(one: &World, thorough: &World) -> Vec<Difference> {
    let mut state = Vec::new();
    thorough.put_state(&mut state);
    one.differencesBut(&state, 100_000, &MAY_DIFFER).unwrap_or_default()
}

/// Somebody shows this game who has not seen it so far, since it came as the state of another machine: what was said once of the looks of a thing, and holds, is said once more.
pub fn showAgain(w: &mut World) {
    small::SubObjectsUpgrade::showAllAgain(w);
    small::RailroadBehavior::showAllAgain(w);
    contain::GarrisonContain::showAllAgain(w);
    damage::TransitionDamageFX::showAllAgain(w);
    damage::BoneFXUpdate::showAllAgain(w);
    damage::FlammableUpdate::showAllAgain(w);
    damage::PoisonedBehavior::showAllAgain(w);
    damage::FirestormDynamicGeometryInfoUpdate::showAllAgain(w);
    <object::TurretAI as ai::TurretAIMembers>::showAllAgain(w);
    air::DeliverPayloadAIUpdate::showAllAgain(w);
    air::SpectreGunshipUpdate::showAllAgain(w);
    weapons::MissileLauncherBuildingUpdate::showAllAgain(w);
    weapons::NeutronMissileUpdate::showAllAgain(w);
    powers::SpecialAbilityUpdate::showAllAgain(w);
    powers::BattlePlanUpdate::showAllAgain(w);
    powers::ParticleUplinkCannonUpdate::showAllAgain(w)
}

pub fn at(x: Real, y: Real, z: Real) -> Matrix3D {
    let mut mtx = Matrix3D::default();
    mtx.Make_Identity();
    mtx.Translate(x, y, z);
    mtx
}
