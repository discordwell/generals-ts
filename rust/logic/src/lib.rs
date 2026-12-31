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

use ai::AIUpdateInterfaceMembers;
use bitflags::ObjectStatusMaskType;
use contain::{GarrisonContain, OpenContainMembers};
use damage::ActiveBodyMembers;
use enums::*;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;
use moving::PhysicsBehaviorMembers;
use object::*;
use std::sync::{Arc, Once};
use threads::Threads;
use weapons::{HistoricDamage, WeaponMembers};
use world::{Class, One, Order, Sees, World};
use xfer::State;

/// Every class of modules that there is. A new one is a line here.
const MODULES: &[ModuleClass] = &[PhysicsBehavior::MODULE, ActiveBody::MODULE, OpenContain::MODULE, GarrisonContain::MODULE, AIUpdateInterface::MODULE];

fn fill() {
    static ONCE: Once = Once::new();
    ONCE.call_once(|| {
        moving::fill();
        damage::fill();
        slots::TheThingFactory_newObject.fill(newObject);
        slots::TheGameLogic_destroyObject.fill(destroyObject);
        // Stand-ins, until the crates of the ground and of the partition manager are there.
        slots::Object_reactToTransformChange.fill(|_, _| {});
        slots::TerrainLogic_getLayerHeight.fill(|w, x, y, _| (w.the::<Ground>().0)(x, y));
        slots::PartitionManager_objectsInRange.fill(objectsInRange)
    })
}

/// A ground that is a function: what TerrainLogic will be.
pub struct Ground(pub fn(Real, Real) -> Real);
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
    w.put(HistoricDamage::default());
    w.put(Ground(|_, _| 0.0));
    w.put(GameLogic::default());
    w.knows(&[Object::INFO, Team::INFO, Weapon::INFO, AIAttackState::INFO]);
    w.knows(&MODULES.iter().map(|module| module.class).collect::<Vec<_>>());
    w.next_frame();
    w
}

/// ThingFactory::newObject: the object with its modules, in the order of the INI file. Then those that sleep and wake have their turns: GameLogic::registerObject.
fn newObject(w: &mut Now, m_template: ThingTemplateRef, m_team: Option<Idx<Team>>) -> Obj {
    let (rules, template) = (rules(w), &rules(w).TheThingFactory[m_template]);
    let me = w.begin(Object { m_team, base: Thing { m_template, ..Default::default() }, ..Default::default() });
    for info in &template.m_behaviorModuleInfo {
        let base = || BehaviorModule { m_moduleData: info.data, ..Default::default() };
        let update = || UpdateModule { base: base(), ..Default::default() };
        let datas = &rules.moduleDatas;
        // Each class has its constructor; ModuleFactory's list of them comes with the piece that makes it whole.
        let module: Idx<BehaviorModule> = match info.class {
            PhysicsBehavior::NUMBER => {
                let physics = w.add(PhysicsBehavior { base: update(), ..PhysicsBehavior::new(datas.get(info.data)) }, me);
                w[me].m_physics = Some(physics);
                physics.up()
            }
            ActiveBody::NUMBER => {
                let body = w.add(ActiveBody { base: base(), ..ActiveBody::new(datas.get(info.data)) }, me);
                w[me].m_body = Some(body);
                body.up()
            }
            GarrisonContain::NUMBER => {
                let contain = w.add(GarrisonContain { base: OpenContain { base: update(), ..Default::default() }, ..Default::default() }, me);
                w[me].m_contain = Some(contain.up());
                contain.up()
            }
            AIUpdateInterface::NUMBER => {
                let attack = w.add(AIAttackState::default(), me);
                let ai = w.add(AIUpdateInterface { base: update(), m_attackState: Some(attack), m_canTurnInPlace: true, ..Default::default() }, me);
                w[me].m_ai = Some(ai);
                ai.up()
            }
            class => panic!("no module has the class {class}"),
        };
        w[me].m_behaviors.push(module)
    }
    w.the_mut::<GameLogic>().objects.push(me);
    for module in w[me].m_behaviors.clone() {
        let class = moduleClass(w, module);
        if class.update.is_some() {
            w.enterModule(module, class.phase, 0)
        }
    }
    me
}
/// WeaponSet::updateWeaponSet, for one weapon
pub fn giveWeapon(w: &mut Now, object: Obj, template: WeaponTemplateRef) {
    let weapon = Weapon::new(template, &rules(w).TheWeaponStore[template]);
    let weapon = w.add(weapon, object);
    w[object].m_weapons[0] = Some(weapon)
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
        Some(update) if !disabled.any() || disabled.testForAny(class.disabledTypesToProcess) => update(w, module),
        Some(_) => UPDATE_SLEEP_NONE, // default, if it is disabled.
        None => UPDATE_SLEEP_FOREVER,
    }
}

/// GameLogic::update, as far as there is something to update.
pub fn update(w: &mut World) {
    w.update_modules(turn, [Sees::All, Sees::Themselves, Sees::All, Sees::All], |_, _| {});
    // destroy all pending objects
    for object in w.take_gone::<Object>() {
        let (modules, weapons) = (w[object].m_behaviors.clone(), w[object].m_weapons);
        w.leaveModules(object, &modules);
        let attack = w[object].m_ai.and_then(|ai| w[ai].m_attackState);
        attack.into_iter().for_each(|attack| w.give_back(attack));
        weapons.into_iter().flatten().for_each(|weapon| w.give_back(weapon));
        modules.into_iter().for_each(|module| w.give_back(module));
        w.end(object)
    }
    w.with(|logic: &mut GameLogic, w| logic.objects.retain(|object| w.isThere(*object)));
    w.next_frame()
}

pub fn at(x: Real, y: Real, z: Real) -> Matrix3D {
    let mut mtx = Matrix3D::default();
    mtx.Make_Identity();
    mtx.Translate(x, y, z);
    mtx
}
