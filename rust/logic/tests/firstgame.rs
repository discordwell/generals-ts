//! Where the first game has other rules. Which game runs is the same for all threads of a program, so its tests are a program of their own.

use enums::{DisabledType, Relationship};
use math::basetype::RTS;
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
