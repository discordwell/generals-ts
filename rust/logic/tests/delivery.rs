//! Planes that are made up here: one lets a bomb fall on the place, one lets soldiers out on parachutes, one circles there and shoots for a while, and all are gone afterwards.

#![allow(clippy::unwrap_used)]

mod field;

use field::*;
use math::basetype::Coord3D;
use object::*;
use world::Order;

const THINGS: &str = "
Weapon Bang
  PrimaryDamage = 500
  PrimaryDamageRadius = 40
  AttackRange = 100
  DamageType = EXPLOSION
  DeathType = EXPLODED
  RadiusDamageAffects = ENEMIES NEUTRALS ALLIES
  ClipSize = 1
End
Locomotor Wings
  Surfaces = AIR
  Speed = 150
  MinSpeed = 150
  Acceleration = 150
  TurnRate = 60
  Lift = 120
  PreferredHeight = 100
  PreferredHeightDamping = 1
  Appearance = WINGS
  ZAxisBehavior = SURFACE_RELATIVE_HEIGHT
  AllowAirborneMotiveForce = Yes
  Apply2DFrictionWhenAirborne = Yes
End
Locomotor Silk
  Surfaces = AIR
  Speed = 30
  Acceleration = 30
  TurnRate = 180
  Lift = 0
  Appearance = OTHER
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
  AllowAirborneMotiveForce = Yes
  Apply2DFrictionWhenAirborne = Yes
  SpeedLimitZ = 15
  CloseEnoughDist = 10
End
Object Plane
  KindOf = VEHICLE AIRCRAFT TRANSPORT
  Geometry = CYLINDER
  GeometryMajorRadius = 15
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = TransportContain ModuleTag_03
    Slots = 10
    AllowInsideKindOf = INFANTRY PROJECTILE PARACHUTE
    DoorOpenTime = 0
    ScatterNearbyOnExit = No
  End
  Behavior = DeliverPayloadAIUpdate ModuleTag_04
    DoorDelay = 200
  End
  Locomotor = SET_NORMAL Wings
End
Object Bomb
  KindOf = PROJECTILE
  TransportSlotCount = 1
  Geometry = CYLINDER
  GeometryMajorRadius = 3
  GeometryHeight = 5
  GeometryIsSmall = Yes
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
  Behavior = HeightDieUpdate ModuleTag_04
    TargetHeight = 5
    TargetHeightIncludesStructures = No
    OnlyWhenMovingDown = Yes
  End
  Behavior = FireWeaponWhenDeadBehavior ModuleTag_05
    DeathWeapon = Bang
    StartsActive = Yes
  End
  Behavior = DestroyDie ModuleTag_06
  End
  Locomotor = SET_NORMAL None
End
Object Parachute
  KindOf = PARACHUTE
  TransportSlotCount = 1
  Geometry = CYLINDER
  GeometryMajorRadius = 3
  GeometryHeight = 5
  GeometryIsSmall = Yes
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
    AerodynamicFriction = 0
  End
  Behavior = ParachuteContain ModuleTag_03
    AllowInsideKindOf = INFANTRY
    ParachuteOpenDist = 25
    LowAltitudeDamping = 0.2
  End
  Behavior = AIUpdateInterface ModuleTag_04
  End
  Behavior = DestroyDie ModuleTag_05
  End
  Locomotor = SET_NORMAL Silk
End
Object Man
  KindOf = INFANTRY SELECTABLE
  TransportSlotCount = 1
  Geometry = CYLINDER
  GeometryMajorRadius = 3
  GeometryHeight = 8
  GeometryIsSmall = Yes
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 5
  End
  Behavior = AIUpdateInterface ModuleTag_03
  End
End
Object House
  KindOf = STRUCTURE IMMOBILE
  Geometry = BOX
  GeometryMajorRadius = 20
  GeometryMinorRadius = 20
  GeometryHeight = 20
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
End
SpecialPower Circle
  Enum = SPECIAL_SPECTRE_GUNSHIP
  ReloadTime = 1000
End
Weapon Drill
  PrimaryDamage = 1
  PrimaryDamageRadius = 5
  AttackRange = 400
  DamageType = COMANCHE_VULCAN
  DeathType = NORMAL
  RadiusDamageAffects = ENEMIES NEUTRALS ALLIES
  DelayBetweenShots = 100
  ClipSize = 0
End
Object Caller
  KindOf = STRUCTURE IMMOBILE
  Geometry = BOX
  GeometryMajorRadius = 20
  GeometryMinorRadius = 20
  GeometryHeight = 20
  Body = ActiveBody ModuleTag_01
    MaxHealth = 1000
    InitialHealth = 1000
  End
  Behavior = SpecialAbility ModuleTag_02
    SpecialPowerTemplate = Circle
    UpdateModuleStartsAttack = Yes
  End
  Behavior = SpectreGunshipDeploymentUpdate ModuleTag_03
    SpecialPowerTemplate = Circle
    GunshipTemplateName = Gunship
    CreateLocation = CREATE_AT_EDGE_NEAR_SOURCE
  End
End
Object Gunship
  KindOf = VEHICLE AIRCRAFT TRANSPORT
  Geometry = CYLINDER
  GeometryMajorRadius = 15
  GeometryHeight = 10
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = PhysicsBehavior ModuleTag_02
    Mass = 50
  End
  Behavior = TransportContain ModuleTag_03
    PassengersAllowedToFire = Yes
    Slots = 1
    AllowInsideKindOf = VEHICLE
  End
  Behavior = AIUpdateInterface ModuleTag_04
  End
  Behavior = SpecialAbility ModuleTag_05
    SpecialPowerTemplate = Circle
    UpdateModuleStartsAttack = Yes
  End
  Behavior = SpectreGunshipUpdate ModuleTag_06
    SpecialPowerTemplate = Circle
    GattlingTemplateName = Gun
    OrbitTime = 15000
    AttackAreaRadius = 150
    TargetingReticleRadius = 25
    GunshipOrbitRadius = 200
    GattlingStrafeFXParticleSystem = None
  End
  Locomotor = SET_NORMAL Wings
  Locomotor = SET_PANIC Wings
End
Object Gun
  KindOf = VEHICLE
  TransportSlotCount = 1
  Geometry = CYLINDER
  GeometryMajorRadius = 3
  GeometryHeight = 5
  WeaponSet
    Conditions = None
    Weapon = PRIMARY Drill
  End
  Body = ActiveBody ModuleTag_01
    MaxHealth = 100
    InitialHealth = 100
  End
  Behavior = AIUpdateInterface ModuleTag_02
    Turret
      TurretTurnRate = 720
      TurretPitchRate = 720
      AllowsPitch = Yes
      ControlledWeaponSlots = PRIMARY
    End
  End
End
ObjectCreationList Bombs
  DeliverPayload
    Transport = Plane
    FormationSize = 2
    FormationSpacing = 60
    StartAtPreferredHeight = Yes
    StartAtMaxSpeed = Yes
    MaxAttempts = 1
    DropOffset = X:0 Y:0 Z:-5
    DeliveryDistance = 30
    DropDelay = 100
    Payload = Bomb 1
    InheritTransportVelocity = No
  End
End
ObjectCreationList Soldiers
  DeliverPayload
    Transport = Plane
    StartAtPreferredHeight = Yes
    StartAtMaxSpeed = Yes
    MaxAttempts = 4
    DropOffset = X:0 Y:0 Z:-10
    DeliveryDistance = 100
    DropDelay = 200
    PutInContainer = Parachute
    Payload = Man 3
    ParachuteDirectly = Yes
  End
End
";

fn named(w: &W, name: &[u8]) -> Vec<Obj> {
    allObjects(w).filter(|it| Object::getTemplate(w, *it).m_nameString[..] == *name).collect()
}
fn call(f: &mut Field, list: &[u8], by: Obj, to: Coord3D) {
    let rules = f.w.rules::<Rules>();
    let list = rules.TheObjectCreationListStore.find(rules.TheNameKeyGenerator.findKey(list).unwrap());
    f.w.now(by, |w| damage::createAtPosition(w, list, Some(by), &Coord3D { x: 0.0, y: 900.0, z: 0.0 }, Some(to), 0.0, 0)).unwrap();
}

#[test]
fn bombers_hit_the_place_and_go() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let (by, target) = (f.put(b"House", 1, 300.0, 300.0), f.put(b"House", 2, 1000.0, 900.0));
        call(&mut f, b"Bombs", by, Coord3D { x: 1000.0, y: 900.0, z: 0.0 });
        assert_eq!(f.w.ask(|w| (named(w, b"Plane").len(), named(w, b"Bomb").len())), (2, 2), "{game:?}");
        let healthOf = |f: &mut Field, it: Obj| f.w.ask(|w| w[Object::getActiveBody(w, it).unwrap()].m_currentHealth);
        f.until(20, "the bombs are gone", |w| named(w, b"Bomb").is_empty());
        assert!(healthOf(&mut f, target) < 1000.0 && healthOf(&mut f, by) == 1000.0, "{game:?}");
        f.until(30, "the planes are gone", |w| named(w, b"Plane").is_empty())
    }
}

/// A plane that comes to a hill is as high before it as it will be above its target. By Original it drops its load into the slope.
#[test]
fn a_plane_does_not_come_to_a_hill_from_below() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let (side, hill) = (204, 92);
        let heights = (0..side * side).map(|at| if at % side >= hill { 128 } else { 0 }).collect();
        logic::newMap(&mut f.w, ground::TerrainLogic::new(ground::WorldHeightMap::of(side, side, 2, heights)));
        let by = f.put(b"House", 1, 300.0, 300.0);
        call(&mut f, b"Bombs", by, Coord3D { x: 1000.0, y: 900.0, z: 80.0 });
        let plane = f.w.ask(|w| named(w, b"Plane")[0]);
        f.until(20, "before the hill", |w| w[plane].getPosition().x > 800.0);
        let height = f.w[plane].getPosition().z;
        assert_eq!(height > 150.0, game.0 != Order::Exact, "{game:?}: {height}")
    }
}

/// On the ground they are their own masters again, and their parachutes lie down: who falls hears that he has met the ground.
#[test]
fn soldiers_come_down_on_parachutes() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let by = f.put(b"House", 1, 300.0, 300.0);
        call(&mut f, b"Soldiers", by, Coord3D { x: 1000.0, y: 900.0, z: 0.0 });
        let men = f.w.ask(|w| named(w, b"Man"));
        assert_eq!(men.len(), 3, "{game:?}");
        f.until(20, "all have jumped", |w| men.iter().all(|it| w[*it].getPosition().z < 80.0 && w[*it].getPosition().x > 700.0));
        f.until(30, "all stand", |w| men.iter().all(|it| w[*it].m_containedBy.is_none()));
        for man in men {
            let at = *f.w[man].getPosition();
            assert!(at.z < 1.0 && (at.x - 1000.0).abs() < 150.0 && (at.y - 900.0).abs() < 100.0 && !f.w[man].isDisabled(), "{game:?}: {at:?}")
        }
        f.until(30, "nothing is left of it", |w| named(w, b"Plane").is_empty() && named(w, b"Parachute").is_empty())
    }
}

/// It shoots only at what lies under the cross of its player, and only as long as it circles.
#[test]
fn a_gunship_circles_for_a_while() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let caller = f.put(b"Caller", 1, 300.0, 300.0);
        let (near, far) = (f.put(b"House", 2, 1000.0, 900.0), f.put(b"House", 2, 1000.0, 1000.0));
        let rules = f.w.rules::<Rules>();
        let circle = rules.TheSpecialPowerStore.iter().find(|(_, it)| it.m_name[..] == *b"Circle").unwrap().0;
        let middle = Coord3D { x: 1000.0, y: 900.0, z: 0.0 };
        f.w.now(caller, |w| {
            SpecialPowerModule_setReadyFrame(w, caller, circle, 0);
            Object_doSpecialPowerAtLocation(w, caller, circle, &middle, 0.0, 0, false)
        });
        let ship = f.w.ask(|w| named(w, b"Gunship")[0]);
        let health = |w: &W, it: Obj| w[Object::getActiveBody(w, it).unwrap()].m_currentHealth;
        f.until(15, "it shoots", |w| health(w, near) < 1000.0);
        for _ in 0..8 * f.steps {
            logic::update(&mut f.w);
            let away = (*f.w[ship].getPosition() - middle).length();
            assert!(away < 400.0, "{game:?}: {away}")
        }
        assert_eq!(f.w.ask(|w| health(w, far)), 1000.0, "{game:?}");
        f.until(30, "it is gone with its gun", |w| named(w, b"Gunship").is_empty() && named(w, b"Gun").is_empty());
        let left = f.w.ask(|w| health(w, near));
        f.until(2, "nobody shoots any more", |w| w.getFrame().is_multiple_of(50) && health(w, near) == left)
    }
}

/// Whoever is gone while he hangs on his parachute hangs there no more: a crate that somebody fetched out of the air stopped every battle with a drop zone.
#[test]
fn a_parachute_forgets_who_is_gone() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let by = f.put(b"House", 1, 300.0, 300.0);
        call(&mut f, b"Soldiers", by, Coord3D { x: 1000.0, y: 900.0, z: 0.0 });
        let men = f.w.ask(|w| named(w, b"Man"));
        f.until(20, "they hang on their parachutes", |w| {
            men.iter().all(|it| w[*it].m_containedBy.is_some_and(|it| Object::getTemplate(w, it).m_nameString[..] == *b"Parachute"))
        });
        let parachute = f.w[men[0]].m_containedBy.unwrap();
        f.w.now(men[0], |w| TheGameLogic_destroyObject(w, men[0]));
        logic::update(&mut f.w);
        assert!(!f.w.isThere(parachute) || f.w[f.w[parachute].m_contain.unwrap()].m_containList.is_empty(), "{game:?}");
        f.until(40, "the others stand", |w| men[1..].iter().all(|it| w[*it].m_containedBy.is_none() && w[*it].getPosition().z < 1.0));
        f.until(30, "nothing is left of it", |w| named(w, b"Parachute").is_empty())
    }
}

/// Those inside follow the plane side by side with everything else. Whoever gets out in the step in which it moves stays at the door: put back to the middle of the plane, the bombs of a carpet fell too far on and too soon.
#[test]
fn who_has_got_out_of_a_plane_is_not_carried_on() {
    for game in GAMES {
        let mut f = field(game, THINGS);
        let (plane, man) = (f.put(b"Plane", 1, 600.0, 600.0), f.put(b"Man", 1, 500.0, 600.0));
        let inside = f.w[plane].m_contain.unwrap();
        f.w.now(plane, |w| ContainModuleInterface::addToContain(w, inside, man));
        let door = Coord3D { x: 580.0, y: 600.0, z: 0.0 };
        f.w.now(plane, |w| {
            setPosition(&mut w.be(plane), &Coord3D { x: 605.0, y: 600.0, z: 0.0 });
            ContainModuleInterface::removeFromContain(w, inside, man, false);
            setPosition(&mut w.be(man), &door)
        });
        assert_eq!(*f.w[man].getPosition(), door, "{game:?}")
    }
}

/// Bombers, soldiers on parachutes and a gunship at once: after each second everything is at the same place to the last bit and has the same health, on 1, 3 and 8 threads.
#[test]
fn the_same_on_any_number_of_threads() {
    for steps in [30, 60] {
        let [one, three, eight] = [1, 3, 8].map(|threads| {
            let mut f = field((FAST, steps, threads), THINGS);
            let caller = f.put(b"Caller", 1, 300.0, 300.0);
            for i in 0..12 {
                f.put(if i % 2 == 0 { b"House" } else { b"Man" }, 2, 900.0 + 30.0 * i as f32, 860.0 + 20.0 * (i % 5) as f32);
            }
            let circle = f.w.rules::<Rules>().TheSpecialPowerStore.iter().find(|(_, it)| it.m_name[..] == *b"Circle").unwrap().0;
            let middle = Coord3D { x: 1000.0, y: 900.0, z: 0.0 };
            f.w.now(caller, |w| {
                SpecialPowerModule_setReadyFrame(w, caller, circle, 0);
                Object_doSpecialPowerAtLocation(w, caller, circle, &middle, 0.0, 0, false)
            });
            for list in [&b"Bombs"[..], b"Soldiers", b"Bombs"] {
                call(&mut f, list, caller, middle)
            }
            let mut seen = Vec::new();
            for step in 0..25 * f.steps {
                logic::update(&mut f.w);
                if step % f.steps == 0 {
                    let all = f.w.ask(|w| {
                        let state = |it: Obj| {
                            let (at, health) = (*w[it].getPosition(), Object::getActiveBody(w, it).map_or(0.0, |body| w[body].m_currentHealth));
                            (w.getID(it).0, [at.x, at.y, at.z, w[it].getOrientation(), health].map(f32::to_bits))
                        };
                        allObjects(w).map(state).collect::<Vec<_>>()
                    });
                    seen.push(all)
                }
            }
            assert!(seen.iter().any(|all| all.len() > 20), "much is in the air");
            seen
        });
        for (other, threads) in [(three, 3), (eight, 8)] {
            let first = one.iter().zip(&other).position(|(a, b)| a != b);
            assert_eq!(first, None, "{steps} steps, {threads} threads: another state after so many seconds")
        }
    }
}

/// The doors wait a frame longer than the file says, and with 60 steps a second as long: else ten bombs fell on a shorter way.
#[test]
fn what_a_plane_drops_falls_as_far_apart_with_60_steps() {
    let apart = GAMES.map(|game| {
        let mut f = field(game, THINGS);
        let by = f.put(b"House", 1, 300.0, 300.0);
        call(&mut f, b"Soldiers", by, Coord3D { x: 1000.0, y: 900.0, z: 0.0 });
        let loads = f.w.ask(|w| named(w, b"Parachute"));
        let [first, last] = [1, 3].map(|count| {
            f.until(20, "they have jumped", |w| loads.iter().filter(|it| w[**it].m_containedBy.is_none()).count() == count);
            f.w.frame as Real / f.steps as Real
        });
        last - first
    });
    // By Original the first one goes a frame later.
    assert!((apart[1] - 14.0 / 30.0).abs() < 0.001 && (apart[2] - apart[1]).abs() < 0.001, "{apart:?} s")
}
