//! Bit by bit against the PhysicsBehavior of the TypeScript engine, in states by chance: judge/rustphysics.ts writes them and names the file in PHYSICS.

use enums::*;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;
use moving::PhysicsBehaviorMembers;
use object::*;
use std::sync::Arc;
use threads::Threads;
use world::{Class, Order};

#[test]
fn physics_as_in_the_typescript_engine() {
    let Ok(file) = std::env::var("PHYSICS") else { return };
    let words: Vec<u32> = std::fs::read(file).unwrap().as_chunks().0.iter().map(|it| u32::from_le_bytes(*it)).collect();
    let (begin, frames, each) = (23, 200, 23);
    let things = words.chunks_exact(begin + frames * each);
    assert_eq!(things.len() * (begin + frames * each), words.len());
    for (n, words) in things.enumerate() {
        let (first, then) = words.split_at(begin);
        let f = |i: usize| f32::from_bits(first[i]);
        let mut rules = Rules { TheGlobalData: GlobalData { m_gravity: -0.1, m_groundStiffness: 0.5, ..Default::default() }, ..Default::default() };
        let physics = PhysicsBehaviorModuleData {
            m_mass: f(0),
            m_forwardFriction: f(1),
            m_lateralFriction: f(2),
            m_aerodynamicFriction: f(3),
            m_centerOfMassOffset: f(4),
            m_pitchRollYawFactor: 2.0,
            m_allowBouncing: n % 2 == 0,
            m_allowCollideForce: false,
            m_fallHeightDamageFactor: 0.0,
            ..Default::default()
        };
        let data = rules.moduleDatas.add(physics);
        let template =
            ThingTemplate { m_behaviorModuleInfo: vec![ModuleInfo { class: PhysicsBehavior::NUMBER, data, ..Default::default() }], ..Default::default() };
        let template = rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(b"thing"), template, false);

        let mut w = logic::begin(Order::Exact, 7, Arc::new(rules), 1, Arc::new(Threads::new(1)));
        slots::TerrainLogic_getLayerHeight.fill(|_, x, _, _| x * 0.05);
        let it = w.now(Obj::default(), |w| {
            let team = w.add_free(Team { m_id: 1, ..Default::default() });
            TheThingFactory_newObject(w, template, Some(team))
        });
        w.now(it, |w| {
            let this = w.mine(w[it].m_physics.unwrap());
            let row = &mut w[this];
            (row.m_yawRate, row.m_rollRate, row.m_pitchRate, row.m_vel) = (f(5), f(6), f(7), Coord3D { x: f(8), y: f(9), z: f(10) });
            row.setFlag(PhysicsBehavior_PhysicsFlagsType::HAS_PITCHROLLYAW, true);
            let mut start = Matrix3D::default();
            for i in 0..12 {
                start.Row[i / 4][i % 4] = f(11 + i)
            }
            setTransformMatrix(w, &start);
            for (frame, should) in then.chunks_exact(each).enumerate() {
                let sleep = PhysicsBehavior::update(w, this);
                let row = &w[this];
                let mut is: Vec<u32> = w[it].getTransformMatrix().Row.iter().flatten().map(|x| x.to_bits()).collect();
                is.extend(
                    [row.m_vel.x, row.m_vel.y, row.m_vel.z, row.m_accel.x, row.m_accel.y, row.m_accel.z, row.m_yawRate, row.m_rollRate, row.m_pitchRate]
                        .map(f32::to_bits),
                );
                is.extend([row.m_flags as u32, sleep]);
                assert_eq!(is, should, "thing {n}, frame {frame}")
            }
        });
    }
    println!("{} words the same as in the TypeScript engine", words.len())
}
