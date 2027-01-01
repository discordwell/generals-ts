//! Where the first game has other rules. Which game runs is the same for all threads of a program, so its tests are a program of their own.

use enums::{DisabledType, Relationship};
use math::basetype::{Coord3D, RTS};
use object::*;
use powers::SpyVisionUpdate;
use std::sync::Arc;
use threads::Threads;
use world::Order;

/// A building that spies goes on with it when it has been disabled for a moment. Only Zero Hour has somebody who listens to that.
#[test]
fn who_is_disabled_spies_on_in_the_first_game() {
    RTS::setGenerals(true);
    for order in [Order::Exact, Order::Fast(1)] {
        let mut rules = Rules::default();
        INI::new(b"Object Ear\n Behavior = SpyVisionUpdate ModuleTag_01\n End\nEnd\n", b"test", INILoadType::INI_LOAD_OVERWRITE, None)
            .load(&mut rules, theTypeTable)
            .unwrap();
        rules.resolveAllNames();
        let ear = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(b"Ear").unwrap());
        let mut w = logic::begin(order, 7, Arc::new(rules), 3, Arc::new(Threads::new(1)));
        w.the_mut::<PlayerList>().setPlayerRelationship(1, 2, Relationship::ENEMIES);
        let enemy = w.the::<PlayerList>().getNthPlayer(2);
        let ear = w.now(Obj::default(), |w| {
            let team = w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
            let ear = TheThingFactory_newObject(w, ear, team);
            let spies = Object::findModule::<SpyVisionUpdate>(w, ear).unwrap();
            SpyVisionUpdate::activateSpyVision(w, spies, 90);
            ear
        });
        let isSpied = |w: &world::World| w[enemy].m_visionSpiedMask.has(1);
        assert!(isSpied(&w));
        (0..10).for_each(|_| logic::update(&mut w));
        let until = w.frame + 10;
        w.now(ear, |w| Object_setDisabledUntil(w, ear, DisabledType::DISABLED_EMP, until));
        (0..40).for_each(|_| {
            assert!(isSpied(&w), "{order:?}: frame {}", w.frame);
            logic::update(&mut w)
        });
        (0..60).for_each(|_| logic::update(&mut w));
        assert!(!isSpied(&w), "{order:?}: its three seconds are over")
    }
}

/// A plane of a mission that has the power itself flies with its own bomb to the place that a script says. In Zero Hour another plane comes from the edge of the map, and so it was here in the first game too.
#[test]
fn a_plane_with_a_power_carries_the_bomb_itself() {
    const THINGS: &[u8] = b"
SpecialPower Strike
  Enum = SPECIAL_DAISY_CUTTER
  ReloadTime = 1000
End
Locomotor Wings
  Surfaces = AIR
  Speed = 150
  Acceleration = 150
  TurnRate = 60
  Appearance = WINGS
  ZAxisBehavior = NO_Z_MOTIVE_FORCE
End
ObjectCreationList Bombs
  DeliverPayload
    Transport = Plane
    Payload = Bomb 1
  End
End
Object Bomb
  KindOf = PROJECTILE
  TransportSlotCount = 1
End
Object Plane
  KindOf = VEHICLE AIRCRAFT TRANSPORT
  Behavior = PhysicsBehavior ModuleTag_01
    Mass = 50
  End
  Behavior = TransportContain ModuleTag_02
    Slots = 10
    AllowInsideKindOf = PROJECTILE
  End
  Behavior = DeliverPayloadAIUpdate ModuleTag_03
  End
  Behavior = OCLSpecialPower ModuleTag_04
    SpecialPowerTemplate = Strike
    OCL = Bombs
    CreateLocation = USE_OWNER_OBJECT
  End
  Locomotor = SET_NORMAL Wings
End
";
    RTS::setGenerals(true);
    for order in [Order::Exact, Order::Fast(1)] {
        let mut rules = Rules::default();
        let mut text = THINGS.to_vec();
        INI::ready(&mut text);
        INI::new(&text, b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
        rules.resolveAllNames();
        let find = |name: &[u8]| rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name).unwrap());
        let plane = find(b"Plane");
        let power = rules.TheSpecialPowerStore.iter().next().unwrap().0;
        let mut w = logic::begin(order, 7, Arc::new(rules), 3, Arc::new(Threads::new(1)));
        let there = w.now(Obj::default(), |w| {
            let team = w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
            let it = TheThingFactory_newObject(w, plane, team);
            Object_doSpecialPowerAtLocation(w, it, power, &Coord3D { x: 800.0, y: 0.0, z: 0.0 }, 0.0, 0, true);
            let (planes, bombs): (Vec<_>, Vec<_>) = allObjects(w).partition(|it| w[*it].m_template == plane);
            (planes == [it], bombs.iter().map(|bomb| w[*bomb].m_containedBy == Some(it)).collect::<Vec<_>>())
        });
        assert_eq!(there, (true, vec![true]), "{order:?}")
    }
}
