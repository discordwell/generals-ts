//! What a game forbids beside its rules, with things that are made up here: docs/pro-rules.md.

#![allow(clippy::unwrap_used)]

use enums::*;
use math::basetype::Coord3D;
use object::*;
use players::*;
use std::sync::Arc;
use threads::Threads;
use world::{Idx, Order, World};

const GAME: &str = "
SpecialPower BigShot
  Enum = SPECIAL_PARTICLE_UPLINK_CANNON
End
Upgrade Demo_Upgrade_SuicideBomb
  BuildCost = 100
End
Upgrade Another
  BuildCost = 100
End
Object Cannon
  KindOf = STRUCTURE IMMOBILE
  CommandSet = Buttons
  BuildCost = 100
  Behavior = CashHackSpecialPower Tag_1
    SpecialPowerTemplate = BigShot
  End
End
Object House
  KindOf = STRUCTURE IMMOBILE
  CommandSet = Buttons
  BuildCost = 100
  Body = ActiveBody Tag_1
    MaxHealth = 100
    InitialHealth = 100
  End
End
Object Hacker
  KindOf = INFANTRY
  BuildCost = 100
  Behavior = HackInternetAIUpdate Tag_1
  End
End
Object Bomber
  KindOf = INFANTRY
  TransportSlotCount = 1
  Behavior = ConvertToCarBombCrateCollide Tag_1
  End
End
Object Rider
  KindOf = INFANTRY
  TransportSlotCount = 1
End
Object Bike
  KindOf = VEHICLE
  Behavior = RiderChangeContain Tag_1
    Rider1 = Bomber RIDER1 WEAPON_RIDER1 STATUS_RIDER1 Buttons SET_NORMAL
    Rider2 = Rider RIDER2 WEAPON_RIDER2 STATUS_RIDER2 Buttons SET_NORMAL
    Slots = 1
    AllowInsideKindOf = INFANTRY
    AllowAlliesInside = Yes
    AllowNeutralInside = No
    AllowEnemiesInside = No
    InitialPayload = Bomber 1
  End
End
CommandButton One
  Command = PLAYER_UPGRADE
  Upgrade = Demo_Upgrade_SuicideBomb
End
CommandButton Two
  Command = PLAYER_UPGRADE
  Upgrade = Another
End
CommandSet Buttons
  1 = One
  2 = Two
End
";

fn world(pro: &str) -> World {
    worldWith(pro, "")
}
fn worldWith(pro: &str, balance: &str) -> World {
    let mut rules = Rules::default();
    let mut text = GAME.as_bytes().to_vec();
    INI::ready(&mut text);
    INI::new(&text, b"game", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    if !balance.is_empty() {
        rules.change(&Changes::read(format!("B1*a*1|{balance}").as_bytes()).unwrap().all).unwrap()
    }
    let rules = Arc::new(rules);
    let mut w = logic::begin(Order::Fast(1), 7, rules.clone(), 3, Arc::new(Threads::new(1)));
    enforceProRules(&mut w, ProRules::read(pro, &rules).unwrap());
    w
}
fn thing(w: &World, name: &str) -> ThingTemplateRef {
    let rules = w.rules::<Rules>();
    rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name.as_bytes()).unwrap())
}
fn put(w: &mut World, name: &str, player: u8) -> Obj {
    let (template, team) = (thing(w, name), w[w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam);
    w.now_nobody(|w| {
        let it = TheThingFactory_newObject(w, template, team);
        setPosition(&mut w.be(it), &Coord3D { x: 50.0 * f32::from(player), y: 0.0, z: 0.0 });
        it
    })
}
fn may(w: &mut World, name: &str) -> bool {
    let (me, thing): (Idx<Player>, _) = (w.the::<PlayerList>().getNthPlayer(1), thing(w, name));
    w.now_nobody(|w| Player::canBuild(w, me, thing))
}

#[test]
fn a_text_says_them() {
    let rules = Rules::default();
    let same = |text: &str| ProRules::read(text, &rules).map(|it| it.write());
    assert_eq!(same("").as_deref(), Some(""));
    assert_eq!(same("combatChinooks2,noSuperweapons,silos1").as_deref(), Some("noSuperweapons,silos1,combatChinooks2"), "in the order of the table");
    for wrong in ["noSuperweapon", "noSuperweapons1", "silos", "silos3", "silos0", "humvees100", "truce-1", "noSuperweapons,", "truce 5"] {
        assert!(same(wrong).is_none(), "{wrong}")
    }
}

#[test]
fn nobody_builds_what_is_forbidden() {
    assert!(may(&mut world(""), "Cannon"));
    let mut w = world("noSuperweapons,oneCannon");
    assert!(!may(&mut w, "Cannon") && may(&mut w, "House"));
    // That general may have one, and only one.
    let me = w.the::<PlayerList>().getNthPlayer(1);
    w[me].m_side = "AmericaSuperWeaponGeneral".into();
    assert!(may(&mut w, "Cannon"));
    let mine = put(&mut w, "Cannon", 1);
    assert!(!may(&mut w, "Cannon"));
    let power = {
        let rules = w.rules::<Rules>();
        rules.TheSpecialPowerStore.find(rules.TheNameKeyGenerator.findKey(b"BigShot").unwrap())
    };
    let other = put(&mut w, "Cannon", 1);
    assert!(w.now_nobody(|w| !isPowerForbidden(w, mine, power) && isPowerForbidden(w, other, power)), "only the oldest fires")
}

#[test]
fn there_are_so_many_and_no_more() {
    let mut w = world("hackers2");
    put(&mut w, "Hacker", 1);
    put(&mut w, "Hacker", 2);
    assert!(may(&mut w, "Hacker"), "those of others do not count");
    put(&mut w, "Hacker", 1);
    assert!(!may(&mut w, "Hacker"))
}

#[test]
fn an_upgrade_is_forbidden() {
    for (pro, holds) in [("", true), ("noDemolitions", false)] {
        let mut w = world(pro);
        let house = put(&mut w, "House", 1);
        let upgrade = |w: &World, name: &[u8]| w.rules::<Rules>().TheUpgradeCenter.find(w.rules::<Rules>().TheNameKeyGenerator.findKey(name).unwrap());
        let (one, other) = (upgrade(&w, b"Demo_Upgrade_SuicideBomb"), upgrade(&w, b"Another"));
        let can = w.now_nobody(|w| (economy::canProduceUpgrade(w, house, one), economy::canProduceUpgrade(w, house, other)));
        assert_eq!(can, (holds, true), "{pro}")
    }
}

/// A bike that would come with a bomber comes with another, and no bomber may take it.
#[test]
fn nobody_rides_with_a_bomb() {
    for (pro, who) in [("", "Bomber"), ("noDemoBikes", "Rider")] {
        let mut w = world(pro);
        let bike = put(&mut w, "Bike", 1);
        logic::update(&mut w);
        let riders = |w: &World| w[w[bike].m_contain.unwrap()].m_containList.iter().map(|it| w[*it].m_template).collect::<Vec<_>>();
        assert_eq!(riders(&w), [thing(&w, who)], "{pro}");
        let bomber = put(&mut w, "Bomber", 1);
        let may = w.now_nobody(|w| ContainModuleInterface::isValidContainerFor(w, w[bike].m_contain.unwrap(), bomber, false));
        assert_eq!(may, pro.is_empty(), "{pro}")
    }
}

#[test]
fn a_truce_ends() {
    let mut w = world("truce1");
    let (mine, his) = (put(&mut w, "House", 1), put(&mut w, "House", 2));
    let hit = |w: &mut World| {
        w.now_nobody(|w| {
            let in_ = DamageInfoInput { m_amount: 10.0, m_sourceID: w.getID(mine), m_damageType: DamageType::DAMAGE_UNRESISTABLE, ..Default::default() };
            Object_attemptDamage(w, his, &mut DamageInfo { in_, ..Default::default() });
            let body = Object::getActiveBody(w, his).unwrap();
            (Object::getRelationship(w, mine, his), w[body].m_currentHealth)
        })
    };
    let first = w.frame;
    assert_eq!(hit(&mut w), (Relationship::NEUTRAL, 100.0));
    (first..1799).for_each(|_| logic::update(&mut w));
    assert_eq!(hit(&mut w), (Relationship::NEUTRAL, 100.0), "in frame {}", w.frame);
    logic::update(&mut w);
    assert_eq!(hit(&mut w), (Relationship::ENEMIES, 90.0), "in frame {}", w.frame)
}

#[test]
fn a_balance_set_bans_and_limits_whatever_it_names() {
    let mut w = worldWith("", "<*2*Hacker*House|-*SpecialPower*BigShot|-*Object*Rider");
    assert!(may(&mut w, "Hacker") && may(&mut w, "Cannon") && !may(&mut w, "Rider"));
    put(&mut w, "Hacker", 1);
    put(&mut w, "House", 2);
    assert!(may(&mut w, "House"));
    put(&mut w, "House", 1);
    assert!(!may(&mut w, "Hacker") && !may(&mut w, "House"), "both count together");
    let cannon = put(&mut w, "Cannon", 1);
    let power = {
        let rules = w.rules::<Rules>();
        rules.TheSpecialPowerStore.find(rules.TheNameKeyGenerator.findKey(b"BigShot").unwrap())
    };
    assert!(w.now_nobody(|w| isPowerForbidden(w, cannon, power)))
}
