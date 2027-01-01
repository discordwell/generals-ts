//! What is disabled for a while: it does nothing, its special powers wait for it, and with it whoever rides on it.

use contain::OpenContainMembers;
use enums::DisabledType;
use object::*;
use std::sync::Arc;
use threads::Threads;
use world::Order;

const THINGS: &str = "
SpecialPower Flood
  Enum = SPECIAL_DAISY_CUTTER
  ReloadTime = 2000
End
Object Ship
  Behavior = OverlordContain ModuleTag_01
    Slots = 1
  End
  Behavior = FireWeaponPower ModuleTag_02
    SpecialPowerTemplate = Flood
  End
End
Object Rider
End
";

#[test]
fn a_power_waits_while_its_thing_is_disabled_and_the_rider_is_disabled_too() {
    for order in [Order::Exact, Order::Fast(1)] {
        let mut rules = Rules::default();
        INI::new(THINGS.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
        rules.resolveAllNames();
        let find = |name: &[u8]| rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name).unwrap());
        let (ship, rider) = (find(b"Ship"), find(b"Rider"));
        let mut w = logic::begin(order, 7, Arc::new(rules), 2, Arc::new(Threads::new(1)));
        let begin = w.frame;
        let (ship, rider) = w.now(Obj::default(), |w| {
            let team = w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
            let (ship, rider) = (TheThingFactory_newObject(w, ship, team), TheThingFactory_newObject(w, rider, team));
            let inside = w[ship].m_contain.unwrap();
            OpenContain::addToContain(w, inside, rider);
            (ship, rider)
        });
        let power: Idx<SpecialPowerModule> = w[ship].m_behaviors.iter().find_map(|module| w.down(*module)).unwrap();
        let ready = |w: &mut world::World| w.now(ship, |w| SpecialPowerModule::isReady(w, power));
        (0..20).for_each(|_| logic::update(&mut w));
        let until = w.frame + 15;
        w.now(ship, |w| Object_setDisabledUntil(w, ship, DisabledType::DISABLED_EMP, until));
        assert!(w[rider].isDisabledByType(DisabledType::DISABLED_EMP));
        while w.frame < until {
            assert!(w[ship].m_disabledMask.any());
            logic::update(&mut w)
        }
        logic::update(&mut w);
        // Whoever is inside is held there, as before.
        assert!(!w[ship].m_disabledMask.any() && !w[rider].isDisabledByType(DisabledType::DISABLED_EMP), "both work again");

        // Two seconds are 60 frames, and for 15 of them it has waited.
        while w.frame < begin + 60 + 15 {
            assert!(!ready(&mut w), "{order:?}: ready in frame {}", w.frame);
            logic::update(&mut w)
        }
        assert!(ready(&mut w))
    }
}

/// Whoever is thrown while he is disabled comes down again: his physics go on.
#[test]
fn who_is_disabled_still_falls() {
    for order in [Order::Exact, Order::Fast(1)] {
        for kind in [DisabledType::DISABLED_EMP, DisabledType::DISABLED_PARALYZED, DisabledType::DISABLED_HACKED] {
            let mut rules = Rules::default();
            let text = b"Object Stone\n Behavior = PhysicsBehavior ModuleTag_01\n  Mass = 5.0\n End\nEnd\n";
            INI::new(text, b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
            rules.resolveAllNames();
            let stone = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(b"Stone").unwrap());
            let mut w = logic::begin(order, 7, Arc::new(rules), 2, Arc::new(Threads::new(1)));
            let stone = w.now(Obj::default(), |w| {
                let stone = TheThingFactory_newObject(w, stone, None);
                setPosition(&mut w.be(stone), &math::basetype::Coord3D { x: 0.0, y: 0.0, z: 100.0 });
                Object_setDisabledUntil(w, stone, kind, FOREVER);
                stone
            });
            (0..60).for_each(|_| logic::update(&mut w));
            assert_eq!(w[stone].getPosition().z, 0.0, "{order:?} {kind:?}")
        }
    }
}

/// Who has lost his parachute does nothing until he is down, in all the frames of his fall: between two steps of his physics he was his own master, and looked for enemies.
#[test]
fn who_falls_does_nothing_until_he_is_down() {
    for order in [Order::Exact, Order::Fast(1)] {
        let mut rules = Rules::default();
        let text = b"Object Man\n Behavior = PhysicsBehavior ModuleTag_01\n  Mass = 5.0\n End\nEnd\n";
        INI::new(text, b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
        rules.resolveAllNames();
        let man = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(b"Man").unwrap());
        let mut w = logic::begin(order, 7, Arc::new(rules), 2, Arc::new(Threads::new(1)));
        let man = w.now(Obj::default(), |w| {
            let man = TheThingFactory_newObject(w, man, None);
            setPosition(&mut w.be(man), &math::basetype::Coord3D { x: 0.0, y: 0.0, z: 100.0 });
            let physics = w[man].m_physics.unwrap();
            w[physics].setFlag(enums::PhysicsBehavior_PhysicsFlagsType::IS_IN_FREEFALL, true);
            man
        });
        let falls = |w: &world::World| w[man].isDisabledByType(DisabledType::DISABLED_FREEFALL);
        let mut frames = 0;
        while w[man].getPosition().z == 100.0 {
            logic::update(&mut w)
        }
        while w[man].getPosition().z > 0.0 {
            assert!(falls(&w), "{order:?}: after {frames} frames at {}", w[man].getPosition().z);
            logic::update(&mut w);
            frames += 1
        }
        logic::update(&mut w);
        assert!(frames > 5 && !falls(&w), "{order:?}: {frames}")
    }
}

/// Whoever is destroyed says goodbye at once, and whoever sits in him goes in the same moment. He used to wait for the end of the frame: until then the rider stood there alone with what belonged to his bike, and the engine stopped.
#[test]
fn who_is_destroyed_takes_his_rider_with_him() {
    for order in [Order::Exact, Order::Fast(1)] {
        let mut rules = Rules::default();
        INI::new(THINGS.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
        rules.resolveAllNames();
        let find = |name: &[u8]| rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name).unwrap());
        let (ship, rider) = (find(b"Ship"), find(b"Rider"));
        let mut w = logic::begin(order, 7, Arc::new(rules), 2, Arc::new(Threads::new(1)));
        let (ship, rider) = w.now(Obj::default(), |w| {
            let team = w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
            let (ship, rider) = (TheThingFactory_newObject(w, ship, team), TheThingFactory_newObject(w, rider, team));
            let inside = w[ship].m_contain.unwrap();
            OpenContain::addToContain(w, inside, rider);
            (ship, rider)
        });
        logic::update(&mut w);
        let id = w.number(rider);
        w.now(ship, |w| TheGameLogic_destroyObject(w, ship));
        assert!(w[rider].isDestroyed() && w[rider].m_containedBy.is_none(), "{order:?}: at once");
        logic::update(&mut w);
        assert!(w.find::<Object>(id).is_none(), "{order:?}: both are gone at the end of the frame")
    }
}

/// Whoever falls without a parachute does nothing until he is down, and then his powers go on as if nothing had been. They were switched on again at the end of each frame of his fall, once more often than off, and never loaded any more.
#[test]
fn who_falls_freely_is_disabled_until_he_is_down() {
    const THINGS: &str = "
SpecialPower Flood
  Enum = SPECIAL_DAISY_CUTTER
  ReloadTime = 1000
End
Object Man
  Behavior = PhysicsBehavior ModuleTag_01
    Mass = 5.0
  End
  Behavior = FireWeaponPower ModuleTag_02
    SpecialPowerTemplate = Flood
  End
End
";
    for (order, steps) in [(Order::Exact, 30), (Order::Fast(1), 30), (Order::Fast(1), 60)] {
        let mut rules = Rules { TheGlobalData: GlobalData { m_gravity: -0.07, ..Default::default() }, ..Default::default() };
        INI::new(THINGS.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
        rules.resolveAllNames();
        let man = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(b"Man").unwrap());
        let mut w = logic::begin(order, 7, Arc::new(rules.finish(steps)), 2, Arc::new(Threads::new(1)));
        let man = w.now(Obj::default(), |w| {
            let team = w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
            let man = TheThingFactory_newObject(w, man, team);
            setPosition(&mut w.be(man), &math::basetype::Coord3D { x: 0.0, y: 0.0, z: 100.0 });
            let physics = w[man].m_physics.unwrap();
            w[physics].setFlag(enums::PhysicsBehavior_PhysicsFlagsType::ALLOW_TO_FALL, true);
            w[physics].setFlag(enums::PhysicsBehavior_PhysicsFlagsType::IS_IN_FREEFALL, true);
            man
        });
        let power: Idx<SpecialPowerModule> = w[man].m_behaviors.iter().find_map(|module| w.down(*module)).unwrap();
        // The first turns are those of frame 1.
        (0..2).for_each(|_| logic::update(&mut w));
        let mut falls = 0;
        while w[man].getPosition().z > 0.0 {
            assert!(w[man].isDisabledByType(DisabledType::DISABLED_FREEFALL), "{order:?} at {steps}: after {falls} steps he could do something");
            logic::update(&mut w);
            falls += 1
        }
        assert!(falls > steps as i32 && !w[man].isDisabled(), "{order:?} at {steps}: {falls}");
        (0..2 * steps).for_each(|_| logic::update(&mut w));
        assert!(w.now(man, |w| SpecialPowerModule::isReady(w, power)), "{order:?} at {steps}: his power has loaded")
    }
}
