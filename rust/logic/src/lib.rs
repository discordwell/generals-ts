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
use modules::MODULES;

use bitflags::ObjectStatusMaskType;
use enums::*;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;
use object::*;
use std::sync::{Arc, Once};
use threads::Threads;
use weapons::{ObjectWeapons, WeaponStoreState};
use world::{Class, One, Order, Sees, World};
use xfer::State;

fn fill() {
    static ONCE: Once = Once::new();
    ONCE.call_once(|| {
        moving::fill();
        damage::fill();
        weapons::fill();
        ai::fill();
        slots::TheThingFactory_newObject.fill(newObject);
        slots::TheGameLogic_destroyObject.fill(destroyObject);
        // Stand-ins, until the crates of the ground and of the partition manager are there.
        slots::Object_reactToTransformChange.fill(|_, _| {});
        slots::TerrainLogic_getLayerHeight.fill(|w, x, y, _| (w.the::<Ground>().0)(x, y));
        slots::PartitionManager_objectsInRange.fill(objectsInRange);
        slots::PartitionManager_search.fill(search);
        slots::Player_scoreTheKill.fill(scoreTheKill)
    })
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

fn objectsInRange(w: &W, pos: &Coord3D, maxDist: Real) -> Vec<(Obj, Real)> {
    let hidden = ObjectStatusMaskType::of([ObjectStatusTypes::OBJECT_STATUS_DESTROYED, ObjectStatusTypes::OBJECT_STATUS_MASKED]);
    let all = w.the::<GameLogic>().objects.iter().filter(|it| w[**it].m_status.testForNone(hidden));
    let with_distance = all.map(|it| {
        let d = *w[*it].getPosition() - *pos;
        (*it, d.x * d.x + d.y * d.y)
    });
    with_distance.filter(|(_, distSqr)| *distSqr <= maxDist * maxDist).collect()
}

/// Until the players are there: who has lost and who has destroyed how much
fn scoreTheKill(w: &mut Now, killer: Obj, victim: Obj) -> bool {
    let (Some(mine), Some(his)) = (Object::getPlayerIndex(w, killer), Object::getPlayerIndex(w, victim)) else { return false };
    let isEnemy = Object::getRelationship(w, killer, victim) == Relationship::ENEMIES;
    let players = w.the_mut::<PlayerList>();
    players.lost[his as usize] += 1;
    players.destroyed[mine as usize] += isEnemy as u32;
    true
}

/// All objects one after the other, by their numbers: what the partition manager will do with its cells.
fn search(w: &W, around: Around, maxDist: Real, dc: DistanceCalculationType, each: &mut dyn FnMut(Obj, Real, &mut Real)) {
    let hidden = ObjectStatusMaskType::of([ObjectStatusTypes::OBJECT_STATUS_DESTROYED, ObjectStatusTypes::OBJECT_STATUS_MASKED]);
    let (from, me) = (around.pos(w), around.thing());
    let mut most = maxDist * maxDist;
    for &it in &w.the::<GameLogic>().objects {
        if Some(it) != me && w[it].m_status.testForNone(hidden) {
            let distSqr = distance(dc, &from, me.map(|me| &w[me].m_geometryInfo), w[it].getPosition(), Some(&w[it].m_geometryInfo)).0;
            if distSqr <= most {
                each(it, distSqr, &mut most)
            }
        }
    }
}

/// A world by these rules, with so many players, each against all.
pub fn begin(order: Order, seed: u32, rules: Arc<Rules>, players: usize, threads: Arc<Threads>) -> World {
    fill();
    let mut w = World::new(order, seed, rules, threads);
    let relation = |a, b| if a == b { Relationship::ALLIES } else { Relationship::ENEMIES };
    w.put(ModuleClasses::new(MODULES));
    w.put(PlayerList {
        relationships: (0..players).map(|a| (0..players).map(|b| relation(a, b)).collect()).collect(),
        lost: vec![0; players],
        destroyed: vec![0; players],
    });
    w.put(Shown::default());
    w.put(FromPage::default());
    w.put(Ground(Box::new(|_, _| 0.0)));
    w.put(WeaponStoreState::default());
    w.put(GameLogic::default());
    w.knows(&[Object::INFO, ObjectMore::INFO, Team::INFO, Weapon::INFO, AIAttackState::INFO, AIStates::INFO, Path::INFO, LocomotorSet::INFO, TurretAI::INFO]);
    w.knows(&MODULES.iter().map(|module| module.class).collect::<Vec<_>>());
    w.next_frame();
    w
}

/// ThingFactory::newObject: the object with its modules, in the order of the INI file. Then those that sleep and wake have their turns: GameLogic::registerObject.
fn newObject(w: &mut Now, m_template: ThingTemplateRef, m_team: Option<Idx<Team>>) -> Obj {
    let rules = rules(w);
    let template = &rules.TheThingFactory[m_template];
    let me = w.begin(Object { m_team, base: Thing { m_template, ..Default::default() }, ..Default::default() });
    let more = w.add(ObjectMore::default(), me);
    w[me].m_more = Some(more);
    for info in &template.m_behaviorModuleInfo {
        addBehavior(w, me, info.class, info.data);
    }
    w.the_mut::<GameLogic>().objects.push(me);
    let handed = w.the::<FromPage>();
    if let Some((geometry, weapons)) = handed.geometry.get(m_template.index()).cloned().zip(handed.weapons.get(m_template.index()).copied()) {
        w[me].m_geometryInfo = geometry;
        Object::makeWeapons(w, me, &weapons)
    }
    for module in w[me].m_behaviors.clone().iter().copied() {
        let class = moduleClass(w, module);
        if class.update.is_some() {
            w.enterModule(module, class.phase.unwrap_or(world::PHASE_NORMAL), 0)
        }
    }
    me
}
/// ModuleFactory::newModule and Object::addBehavior: a module of any class, by its number.
fn addBehavior(w: &mut Now, me: Obj, class: u16, data: u32) -> Idx<BehaviorModule> {
    let class = *w.the::<ModuleClasses>().get(class);
    let module = (class.new)(w, me);
    w[module].m_moduleData = data;
    w[me].m_behaviors.push(module);
    if let Some(constructor) = class.constructor {
        constructor(w, module)
    }
    // getBody, getContain, getAIUpdateInterface ...: what it is one of
    let (body, contain, ai, stealth) = (w.down(module), w.down(module), w.down(module), module.down());
    let object = &mut w[me];
    object.m_body = body.or(object.m_body);
    object.m_contain = contain.or(object.m_contain);
    object.m_ai = ai.or(object.m_ai);
    object.m_stealth = stealth.or(object.m_stealth);
    // Only of its own class: a train has no m_physics.
    object.m_physics = module.down().or(object.m_physics);
    module
}
/// WeaponSet::updateWeaponSet, for one weapon
pub fn giveWeapon(w: &mut Now, object: Obj, template: WeaponTemplateRef) {
    Object::makeWeapons(w, object, &[template, WeaponTemplateRef::NONE, WeaponTemplateRef::NONE])
}

fn destroyObject(w: &mut Now, object: Obj) {
    if !w[object].isDestroyed() {
        w[object].setStatus(ObjectStatusTypes::OBJECT_STATUS_DESTROYED, true);
        w.be(object).go()
    }
}

/// What GameLogic::update does around the `update` of a module.
fn turn(w: &mut W, module: Mine<UpdateModule>) -> SleepTime {
    let class = moduleClass(w, module.idx().up());
    let disabled = w[w.me()].m_disabledMask;
    match class.update {
        Some(update) if !disabled.any() || class.disabledTypesToProcess.is_some_and(|types| disabled.testForAny(types(w, module.idx().up()))) => {
            update(w, module)
        }
        Some(_) => UPDATE_SLEEP_NONE, // default, if it is disabled.
        None => UPDATE_SLEEP_FOREVER,
    }
}

/// GameLogic::update, as far as there is something to update.
pub fn update(w: &mut World) {
    w.update_modules(turn, [Sees::All, Sees::Themselves, Sees::All, Sees::All], |_, _| {});
    // destroy all pending objects
    for object in w.take_gone::<Object>() {
        let (modules, weapons) = (w[object].m_behaviors.clone(), w[object].m_weaponSet.m_weapons);
        w.leaveModules(object, &modules);
        for module in modules.iter() {
            if let Some(destructor) = w.the::<ModuleClasses>().get(module.class()).destructor {
                destructor(w, *module)
            }
        }
        weapons.into_iter().flatten().for_each(|weapon| w.give_back(weapon));
        w[object].m_more.take().into_iter().for_each(|more| w.give_back(more));
        modules.iter().for_each(|module| w.give_back(*module));
        w.end(object)
    }
    w.with(|logic: &mut GameLogic, w| logic.objects.retain(|object| w.isThere(*object)));
    weapons::updateWeaponStore(w);
    w.next_frame()
}

pub fn at(x: Real, y: Real, z: Real) -> Matrix3D {
    let mut mtx = Matrix3D::default();
    mtx.Make_Identity();
    mtx.Translate(x, y, z);
    mtx
}
