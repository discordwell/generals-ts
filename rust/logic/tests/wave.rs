//! A dam that is made up here, and the wave behind it: it lies still until the dam breaks, rolls along its waypoints, floods what it goes over, and is gone at the end.

#![allow(clippy::unwrap_used)]

mod field;

use enums::ModelConditionFlagType;
use field::*;
use ground::TerrainLogic;
use math::basetype::Coord3D;
use object::*;

const THINGS: &str = "
Locomotor Rolls
  Surfaces = AIR
  Speed = 100
  Acceleration = 200
  Braking = 200
  TurnRate = 180
  Appearance = HOVER
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
  AllowAirborneMotiveForce = Yes
  Apply2DFrictionWhenAirborne = Yes
End
Object Dam
  KindOf = STRUCTURE IMMOBILE
  Geometry = BOX
  GeometryMajorRadius = 20
  GeometryMinorRadius = 20
  GeometryHeight = 20
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = DamDie ModuleTag_02
  End
  Behavior = DestroyDie ModuleTag_03
  End
End
Object House
  KindOf = STRUCTURE IMMOBILE
  Geometry = BOX
  GeometryMajorRadius = 10
  GeometryMinorRadius = 10
  GeometryHeight = 20
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
End
Object Tree
  Geometry = CYLINDER
  GeometryMajorRadius = 5
  GeometryHeight = 20
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Behavior = ToppleUpdate ModuleTag_02
  End
End
Object Wave
  KindOf = WAVEGUIDE
  Geometry = CYLINDER
  GeometryMajorRadius = 5
  GeometryHeight = 5
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Behavior = WaveGuideUpdate ModuleTag_04
    WaveDelay = 1000
    YSize = 200
    LinearWaveSpacing = 20
    WaveBendMagnitude = 500
    WaterVelocity = 1
    PreferredHeight = 30
    DamageRadius = 25
    DamageAmount = 300
    ToppleForce = 0.2
    RandomSplashSoundFrequency = 50
  End
  Locomotor = SET_NORMAL Rolls
End
";

#[test]
fn a_wave_floods_what_is_on_its_way() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let at = |x: Real| Coord3D { x, y: 900.0, z: 0.0 };
        let way = |id: i32, name: &str, x: Real, next: Vec<u32>| ground::Waypoint {
            m_id: id,
            m_name: name.into(),
            m_location: at(x),
            m_links: next,
            ..Default::default()
        };
        f.w.the_mut::<TerrainLogic>().m_waypoints.0 =
            vec![way(1, "WaveGuide1", 500.0, vec![1]), way(2, "between", 1000.0, vec![2]), way(3, "end", 1600.0, vec![])];
        let (dam, wave) = (f.put(b"Dam", 1, 200.0, 200.0), f.put(b"Wave", 0, 300.0, 300.0));
        let tree = f.put(b"Tree", 2, 900.0, 860.0);
        let (near, far) = (f.put(b"House", 2, 900.0, 920.0), f.put(b"House", 2, 900.0, 1300.0));
        let health = |f: &mut Field, it: Obj| f.w.ask(|w| w[Object::getActiveBody(w, it).unwrap()].m_currentHealth);
        for _ in 0..5 * f.steps {
            logic::update(&mut f.w)
        }
        assert_eq!(*f.w[wave].getPosition(), Coord3D { x: 300.0, y: 300.0, z: 0.0 }, "{game:?}: it waits for the dam");

        f.w.now(dam, |w| Object_kill(w, dam));
        f.until(3, "it has begun at its first waypoint", |w| (w[wave].getPosition().y - 900.0).abs() < 1.0);
        f.until(12, "the tree begins to fall", |w| w[tree].m_modelCondition.test(ModelConditionFlagType::MODELCONDITION_TOPPLED));
        let begins = f.w.ask(|w| w.getFrame());
        f.until(2, "it lies", |w| w[tree].isEffectivelyDead());
        let seconds = (f.w.ask(|w| w.getFrame()) - begins) as Real / f.steps as Real;
        assert!((seconds - 0.8).abs() < 0.07, "{game:?}: the tree falls for {seconds} s");
        f.until(12, "it has passed the house", |w| w[wave].getPosition().x > 1050.0);
        // Once, however many of its points go over the house
        assert_eq!((health(&mut f, near), health(&mut f, far)), (700.0, 1000.0), "{game:?}");
        f.until(12, "it is gone", |w| allObjects(w).all(|it| it != wave));
        assert_eq!(health(&mut f, near), 700.0, "{game:?}")
    }
}
