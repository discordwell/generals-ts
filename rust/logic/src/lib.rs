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
/// Everybody can be found: before the first frame of a game that did not begin here, when all are there.
pub use partition::settle;
pub use thingfactory::*;

use economy::BuildAssistant;
use enums::*;
use math::basetype::{Coord3D, Region3D};
use math::matrix3d::Matrix3D;
use object::*;
use partition::PartitionManager;
use players::{Side, VictoryConditions, updatePlayers};
use std::sync::{Arc, Once};
use thing::ObjectDisabled;
use threads::Threads;
use weapons::{ObjectWeapons, WeaponStoreState};
use world::{Class, One, Order, Sees, World};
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
        slots::PlayerList_update.fill(updatePlayers);
        slots::BuildAssistant_update.fill(BuildAssistant::update);
        slots::VictoryConditions_update.fill(VictoryConditions::update);
        partition::fill();
        economy::fill();
        small::fill();
        contain::fill();
        paths::fill();
        slots::TheThingFactory_newObject.fill(newObject);
        slots::TheThingFactory_newObjectWithStatus.fill(newObjectWithStatus);
        slots::TheGameLogic_destroyObject.fill(destroyObject);
        // A stand-in, until the crate of the ground is there.
        slots::TerrainLogic_getLayerHeight.fill(|w, x, y, _| (w.the::<Ground>().0)(x, y));
        slots::TerrainLogic_getExtent.fill(|w| w.the::<MapExtent>().0);
        slots::TerrainLogic_getMaximumPathfindExtent.fill(|w| w.the::<MapExtent>().0);
    })
}

/// Whether modules of this class are AIUpdateInterface or derived from it.
pub fn isAI(class: u16) -> bool {
    class == classes::AI_UPDATE_INTERFACE || MODULES.iter().any(|it| it.class.number == class && it.class.bases.contains(&classes::AI_UPDATE_INTERFACE))
}

/// A ground that is a function: what TerrainLogic will be.
pub struct Ground(pub Box<dyn Fn(Real, Real) -> Real + Send + Sync>);
impl One for Ground {
    const NUMBER: usize = ones::TERRAIN_LOGIC;
}
impl State for Ground {
    fn put(&self, _: &mut Vec<u8>) {}
    fn take(&mut self, _: &mut &[u8]) -> xfer::Result<()> {
        Ok(())
    }
}

/// A stand-in too: how far the map goes, and between which heights
pub struct MapExtent(pub Region3D);
impl One for MapExtent {
    const NUMBER: usize = ones::MAP_EXTENT;
}
impl State for MapExtent {
    fn put(&self, _: &mut Vec<u8>) {}
    fn take(&mut self, _: &mut &[u8]) -> xfer::Result<()> {
        Ok(())
    }
}

/// All objects by their numbers.
#[derive(Default)]
pub struct GameLogic {
    pub objects: Vec<Obj>,
}
impl One for GameLogic {
    const NUMBER: usize = ones::GAME_LOGIC;
}
impl State for GameLogic {
    fn put(&self, to: &mut Vec<u8>) {
        self.objects.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.objects.take(from)
    }
}

/// The map of a world that nobody has given one, and the size of the partition manager's cells there
const FIELD: Region3D = Region3D { lo: Coord3D { x: -5000.0, y: -5000.0, z: 0.0 }, hi: Coord3D { x: 5000.0, y: 5000.0, z: 1.0 } };
const FIELD_CELLS: Real = 50.0;

/// A world by these rules, with so many players, each against all.
pub fn begin(order: Order, seed: u32, rules: Arc<Rules>, players: usize, threads: Arc<Threads>) -> World {
    fill();
    let steps = rules.steps();
    let mut w = World::new(order, seed, rules, threads);
    w.setSteps(steps);
    w.put(ModuleClasses::new(MODULES));
    w.put(VictoryConditions::default());
    w.put(BuildAssistant::default());
    w.put(Shown::default());
    w.put(Ground(Box::new(|_, _| 0.0)));
    w.put(MapExtent(EVERYWHERE));
    w.put(PartitionManager::new(FIELD, FIELD_CELLS, order == Order::Exact));
    w.put(WeaponStoreState::default());
    w.put(contain::CaveSystem::default());
    w.put(GameLogic::default());
    w.put(paths::Pathfinder::default());
    w.put(Holes::default());
    w.knows(&[
        Object::INFO,
        ObjectMore::INFO,
        Team::INFO,
        Player::INFO,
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

/// WeaponSet::updateWeaponSet, for one weapon
pub fn giveWeapon(w: &mut Now, object: Obj, template: WeaponTemplateRef) {
    Object::makeWeapons(w, object, &[template, WeaponTemplateRef::NONE, WeaponTemplateRef::NONE])
}

fn destroyObject(w: &mut Now, object: Obj) {
    deed!(w, GameLogic.destroyObject, "-", object);
    if !w[object].isDestroyed() {
        w[object].setStatus(ObjectStatusTypes::OBJECT_STATUS_DESTROYED, true);
        w.be(object).go()
    }
}

/// What GameLogic::update does around the `update` of a module.
fn turn(w: &mut W, module: Mine<UpdateModule>) -> SleepTime {
    let class = moduleClass(w, module.idx().up());
    if !w.the::<Holes>().hasTurn(module.idx().class()) {
        return UPDATE_SLEEP_NONE;
    }
    let disabled = w[w.me()].m_disabledMask;
    match class.update {
        Some(update) if !disabled.any() || class.disabledTypesToProcess.is_some_and(|types| disabled.testForAny(types(w, module.idx().up()))) => {
            update(w, module)
        }
        Some(_) => UPDATE_SLEEP_NONE, // default, if it is disabled.
        None => UPDATE_SLEEP_FOREVER,
    }
}

/// GameLogic::update, in the order of docs/fast-order.md, which is the original's. The orders of the players come before it, from whoever has them.
pub fn update(w: &mut World) {
    let parts = w.the::<Holes>().parts.clone();
    let runs = |part: Part| parts.as_ref().is_none_or(|parts| parts.contains(&part));
    // HEAD. TerrainLogic update needs to happen after ScriptEngine update, but before object updates.  jba.
    let head: [(Part, fn(&mut World)); 2] = [(Part::scripts, ScriptEngine_update), (Part::terrain, TerrainLogic_update)];
    head.into_iter().filter(|(part, _)| runs(*part)).for_each(|(_, update)| update(w));
    w.update_modules(turn, [Sees::All, Sees::Themselves, Sees::All, Sees::All], |_, _| {});
    let behind: [(Part, fn(&mut World)); 7] = [
        (Part::paths, Pathfinder_processPathfindQueue),
        (Part::players, PlayerList_update),
        (Part::build, BuildAssistant_update),
        (Part::touch, PartitionManager_update),
        (Part::destroy, processDestroyList),
        (Part::delayed, weapons::updateWeaponStore),
        (Part::victory, VictoryConditions_update),
    ];
    behind.into_iter().filter(|(part, _)| runs(*part)).for_each(|(_, update)| update(w));
    // Handle disabled statii (and re-enable objects once frame matches). The C++ begins with who came last.
    let disabled: Vec<Obj> = w.the::<GameLogic>().objects.iter().rev().copied().filter(|object| w[*object].m_disabledMask.any()).collect();
    for object in disabled {
        w.now(object, |w| Object::checkDisabledStatus(w, object))
    }
    w.next_frame()
}
/// GameLogic::processDestroyList: whoever is destroyed goes for good.
fn processDestroyList(w: &mut World) {
    for object in w.take_gone::<Object>() {
        w.now(object, |w| PartitionManager_unRegisterObject(w, object));
        let (modules, weapons) = (w[object].m_behaviors.clone(), w[object].m_weaponSet.m_weapons);
        for module in modules.iter() {
            if let Some(onDelete) = w.the::<ModuleClasses>().get(module.class()).onDelete {
                w.now(object, |w| onDelete(w, *module))
            }
        }
        w.now(object, |w| {
            Pathfinder_removeObjectFromPathfindMap(w, object);
            Object_setTeam(w, object, None)
        });
        w.leaveModules(object, &modules);
        weapons.into_iter().flatten().for_each(|weapon| w.give_back(weapon));
        w[object].m_more.take().into_iter().for_each(|more| w.give_back(more));
        modules.iter().for_each(|module| deleteModule(w, *module));
        w.end(object)
    }
    w.with(|logic: &mut GameLogic, w| logic.objects.retain(|object| w.isThere(*object)))
}

pub fn at(x: Real, y: Real, z: Real) -> Matrix3D {
    let mut mtx = Matrix3D::default();
    mtx.Make_Identity();
    mtx.Translate(x, y, z);
    mtx
}
