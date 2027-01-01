//! What a map changes with its map.ini counts for everybody who asks later.

#![allow(clippy::unwrap_used)]

use math::basetype::Coord3D;
use object::*;
use powers::*;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

const THINGS: &str = "
SpecialPower Call
  ReloadTime = 100000
End
Object Tower
  KindOf = STRUCTURE IMMOBILE
  Behavior = CashHackSpecialPower Tag_1
    SpecialPowerTemplate = Call
  End
End
";

fn readyAfter(seconds: u32, steps: u32, map: &str) -> bool {
    let mut rules = Rules::default();
    INI::new(THINGS.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    rules.loadMapText(b"map.ini", map.into()).unwrap();
    let (tower, call) = (rules.thingNamed(b"Tower"), rules.findSpecialPowerTemplate(b"Call"));
    let mut w: World = logic::begin(Order::Fast(1), 7, Arc::new(rules.finish(steps)), 2, Arc::new(Threads::new(1)));
    let team = w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
    let it = w.now_nobody(|w| {
        let it = TheThingFactory_newObject(w, tower, team);
        setPosition(&mut w.be(it), &Coord3D::default());
        it
    });
    (0..seconds * steps).for_each(|_| logic::update(&mut w));
    w.ask(|w| SpecialPowerModule::isReady(w, Object::getSpecialPowerModule(w, it, call).unwrap()))
}

#[test]
fn a_power_reloads_as_fast_as_the_map_says() {
    for steps in [30, 60] {
        assert!(!readyAfter(3, steps, ""));
        assert!(readyAfter(3, steps, "SpecialPower Call\n  ReloadTime = 2000\nEnd\n"))
    }
}
