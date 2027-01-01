//! The stores, with rules made up here.
use enums::DamageType;
use rules::*;

fn load(rules: &mut Rules, text: &str, loadType: INILoadType) -> Result<()> {
    let mut bytes = text.as_bytes().to_vec();
    INI::ready(&mut bytes);
    INI::new(&bytes, b"test", loadType, None).load(rules, theTypeTable)
}
const FILES: INILoadType = INILoadType::INI_LOAD_OVERWRITE;
const MAP: INILoadType = INILoadType::INI_LOAD_CREATE_OVERRIDES;

#[test]
fn a_map_changes_a_locomotor_until_the_game_ends() {
    let mut rules = Rules::default();
    load(&mut rules, "Locomotor Slow\n Speed = 30\n Lift = 60\nEnd\n", FILES).unwrap();
    let slow = rules.TheLocomotorStore.find(rules.TheNameKeyGenerator.nameToKey(b"Slow"));
    load(&mut rules, "Locomotor Slow\n Speed = 60\nEnd\nLocomotor New\nEnd\nLocomotor Slow\n Speed = 120\nEnd", MAP).unwrap();

    let store = &mut rules.TheLocomotorStore;
    assert_eq!((store[slow].m_maxSpeed, store[slow].m_maxSpeedDamaged), (1.0, 1.0));
    let last = store.getFinalOverride(slow);
    assert_eq!((store[last].m_maxSpeed, store[last].m_maxSpeedDamaged), (4.0, 1.0));
    assert_eq!(store.iter().count(), 4);

    store.reset();
    assert_eq!((store.getFinalOverride(slow), store.iter().count()), (slow, 1));
    assert!(store.find(rules.TheNameKeyGenerator.nameToKey(b"New")).is_none());
}

#[test]
fn of_a_weapon_a_map_changes_only_the_bonuses_that_it_has() {
    let mut rules = Rules::default();
    load(&mut rules, "Weapon Gun\n ClipSize = 3\n WeaponBonus = VETERAN DAMAGE 125%\n DelayBetweenShots = Min:100 Max:1000\nEnd\n", FILES).unwrap();
    load(&mut rules, "Weapon Gun\n ClipSize = 5\n WeaponBonus = VETERAN RANGE 150%\nEnd\n", MAP).unwrap();
    let gun = rules.findWeaponTemplate(b"Gun");
    let gun = &rules.TheWeaponStore[gun];
    assert_eq!((gun.m_clipSize, gun.m_minDelayBetweenShots, gun.m_maxDelayBetweenShots), (3, 3, 30));
    let bonus = gun.m_extraBonus.as_ref().unwrap();
    assert_eq!(bonus.m_bonus.iter().flatten().filter(|&&b| b != 1.0).copied().collect::<Vec<_>>(), [1.25, 1.5]);
}

#[test]
fn a_science_has_the_roots_of_what_it_needs() {
    let mut rules = Rules::default();
    load(&mut rules, "Science A\nEnd\nScience B\nEnd\nScience C\n PrerequisiteSciences = A B\nEnd\nScience D\n PrerequisiteSciences = C\n SciencePurchasePointCost = 2\nEnd\n", FILES).unwrap();
    let key = |rules: &mut Rules, name: &[u8]| rules.scanScience(name).unwrap();
    let (a, b, d) = (key(&mut rules, b"A"), key(&mut rules, b"B"), key(&mut rules, b"D"));
    let science = rules.TheScienceStore.findScienceInfo(d).unwrap();
    assert_eq!((&science.m_rootSciences[..], science.m_sciencePurchasePointCost), (&[a, b][..], 2));
    assert!(load(&mut rules, "Science A\nEnd\n", FILES).unwrap_err().to_string().contains("duplicate science A"));
    assert!(rules.scanScience(b"E").is_err());
}

#[test]
fn armor_takes_its_part_of_the_damage() {
    let mut rules = Rules::default();
    load(&mut rules, "Armor Tin\n Armor = DEFAULT 50%\n Armor = CRUSH 200%\n Armor = SNIPER -10%\nEnd\n", FILES).unwrap();
    let tin = &rules.TheArmorStore[rules.TheArmorStore.find(rules.TheNameKeyGenerator.nameToKey(b"Tin"))];
    let damage = |t| tin.adjustDamage(t, 8.0);
    assert_eq!(
        [damage(DamageType::DAMAGE_FLAME), damage(DamageType::DAMAGE_CRUSH), damage(DamageType::DAMAGE_SNIPER), damage(DamageType::DAMAGE_UNRESISTABLE)],
        [4.0, 16.0, 0.0, 8.0]
    );
}

/// A step of macro mode is longer than many a pause: then each shot does more, and it is as much in a minute.
#[test]
fn a_gun_does_as_much_in_a_minute_with_long_steps() {
    let guns = ["DelayBetweenShots = 40", "DelayBetweenShots = 250\n ClipSize = 3\n ClipReloadTime = 1100", "DelayBetweenShots = 2000"];
    for (gun, pause) in guns.iter().zip([2.0 / 30.0, (8.0 + 8.0 + 33.0) / 3.0 / 30.0, 2.0]) {
        for steps in [5u32, 10, 15] {
            let mut rules = Rules::default();
            load(&mut rules, &format!("Weapon Gun\n {gun}\nEnd\n"), FILES).unwrap();
            let rules = rules.finish(steps);
            let (gun, usual) = (rules.TheWeaponStore.iter().next().unwrap().1, WeaponBonus::default());
            let (delay, shots) = (gun.getDelay(gun.m_minDelayBetweenShots, &usual), gun.m_clipSize.max(1));
            let last = if gun.m_clipSize > 0 { gun.getClipReloadTime(&usual) } else { delay };
            assert!(delay > 0 && last > 0);
            let between = ((shots - 1) * delay + last) as f32 / (shots as u32 * steps) as f32;
            assert!((gun.macroShare(&usual) / between * pause - 1.0).abs() < 1e-5, "{steps} steps, {delay} and {last}: {}", gun.macroShare(&usual))
        }
    }
}

#[test]
fn everything_stays_the_same_in_seconds() {
    let mut rules = Rules::default();
    let text = "Weapon Gun\n DelayBetweenShots = 110\n ClipReloadTime = 2000\n WeaponSpeed = 600\n AttackRange = 150\nEnd\n\
        Locomotor Treads\n Speed = 60\n Acceleration = 90\n TurnRate = 180\n Extra2DFriction = 3\nEnd\n\
        Object Hut\n Behavior = DozerAIUpdate ModuleTag_01\n  BoredTime = 5000\n  Turret\n   TurretTurnRate = 60\n   RecenterTime = 1000\n  End\n End\n OcclusionDelay = 1000\nEnd\n";
    load(&mut rules, text, FILES).unwrap();
    let rules = rules.finish(60);
    let gun = rules.TheWeaponStore.iter().next().unwrap().1;
    // 110 ms are 3.3 frames, which the original rounds up to 4.
    let usual = WeaponBonus::default();
    assert_eq!((gun.getDelay(gun.m_minDelayBetweenShots, &usual), gun.getClipReloadTime(&usual), gun.m_attackRange), (8, 120, 150.0));
    let about = |a: f32, b: f32| assert!((a - b).abs() < 1e-5 * b.abs(), "{a} {b}");
    about(gun.m_weaponSpeed, 10.0);
    assert_eq!((gun.m_minWeaponSpeed, gun.m_continuousFireOneShotsNeeded), (999999.0, i32::MAX));
    let treads = rules.TheLocomotorStore.iter().next().unwrap().1;
    about(treads.m_maxSpeed, 1.0);
    about(treads.m_acceleration, 0.025);
    about((1.0 - treads.m_extra2DFriction) * (1.0 - treads.m_extra2DFriction), 0.9);
    let hut = rules.TheThingFactory.iter().next().unwrap().1;
    let ai = rules.moduleDatas.get::<DozerAIUpdateModuleData>(hut.m_behaviorModuleInfo[0].data);
    let turret = ai.m_turretData[0].as_ref().unwrap();
    assert_eq!((hut.m_occlusionDelay, turret.m_recenterTime, ai.m_moodAttackCheckRate), (60, 60, 120));
    about(ai.m_boredTime, 300.0);
    about(turret.m_turnRate, 1.0f32.to_radians());
}

#[test]
fn players_change_a_number_of_one_thing() {
    let mut rules = Rules::default();
    let text = "Weapon Gun\n DelayBetweenShots = 1000\nEnd\n\
        Object Tank\n BuildCost = 500\n Body = ActiveBody ModuleTag_Body\n  MaxHealth = 300\n  InitialHealth = 300\n End\nEnd\n\
        ObjectReskin BlueTank Tank\nEnd\n";
    load(&mut rules, text, FILES).unwrap();
    let change = |kind, name: &str, module: &str, field: &str, value: &str| Change::Line {
        kind,
        name: name.into(),
        module: module.into(),
        field: field.into(),
        value: value.into(),
    };
    rules
        .change(&[
            change(Kind::Object, "Tank", "ActiveBody", "MaxHealth", "450"),
            change(Kind::Object, "Tank", "", "BuildCost", "700"),
            change(Kind::Weapon, "Gun", "", "DelayBetweenShots", "500"),
        ])
        .unwrap();
    for wrong in [
        change(Kind::Weapon, "Gunn", "", "AttackRange", "1"),
        change(Kind::Weapon, "Gun", "", "AttackRage", "1"),
        change(Kind::Object, "Tank", "Wings", "MaxHealth", "1"),
        change(Kind::Weapon, "Gun", "", "AttackRange", "1\nEnd\nWeapon Other"),
        // Farther than a set can say, no number, and a word of the files that no set knows
        change(Kind::Weapon, "Gun", "", "AttackRange", "100000000"),
        change(Kind::Weapon, "Gun", "", "AttackRange", "nan"),
        change(Kind::Weapon, "Gun", "", "HistoricBonusCount", "1"),
        change(Kind::Object, "Tank", "ActiveBody", "MaxHealth", "0"),
        // The engine reads 0 of the first one, and the second one has its longest time before its shortest.
        change(Kind::Weapon, "Gun", "", "ClipSize", "0.99"),
        change(Kind::Weapon, "Gun", "", "DelayBetweenShots", "Min:500 Max:100"),
    ] {
        assert!(rules.change(std::slice::from_ref(&wrong)).is_err(), "{wrong:?}")
    }
    let rules = rules.finish(60);
    let of = |name: &[u8]| rules.TheThingFactory.iter().find(|(_, it)| it.m_nameString.as_bytes() == name).unwrap().1;
    let health = |it: &ThingTemplate| rules.moduleDatas.get::<ActiveBodyModuleData>(it.m_behaviorModuleInfo[0].data).m_maxHealth;
    assert_eq!((of(b"Tank").m_buildCost, health(of(b"Tank"))), (700, 450.0));
    assert_eq!((of(b"BlueTank").m_buildCost, health(of(b"BlueTank"))), (500, 300.0));
    let gun = rules.TheWeaponStore.iter().next().unwrap().1;
    assert_eq!(gun.getDelay(gun.m_maxDelayBetweenShots, &WeaponBonus::default()), 30);
}

/// A list as src/engine/changes.ts writes it
#[test]
fn a_list_makes_new_things_out_of_those_that_are_there() {
    let mut rules = Rules::default();
    let text = "Weapon Gun\n PrimaryDamage = 10\nEnd\nArmor Skin\n Armor = FLAME 50%\nEnd\n\
        Locomotor Feet\n Speed = 30\nEnd\n\
        Object Hut\nEnd\n\
        Object Soldier\n BuildCost = 500\n Body = ActiveBody Body_1\n  MaxHealth = 300\n End\n\
        Behavior = AIUpdateInterface AI_1\n End\n Locomotor = SET_NORMAL Feet\n\
        WeaponSet\n Conditions = None\n Weapon = PRIMARY Gun\n End\n ArmorSet\n Conditions = None\n Armor = Skin\n End\nEnd\n\
        CommandButton Button_1\n Command = UNIT_BUILD\n Object = Soldier\nEnd\nCommandSet Buttons\n 1 = Button_1\nEnd\n";
    load(&mut rules, text, FILES).unwrap();
    let list = "B1*A test %2A %7C*2|@*somebody/wizards*1.2*0123|~*what its author has written|+*Object*Mage*Soldier|^*Object*Mage*model*mage.glb|+*Weapon*Gun.1*Gun|=*Weapon*Gun.1**PrimaryDamage*25|>*Weapon*Mage*Gun*Gun.1|+*Armor*Skin.1*Skin|\
        =*Armor*Skin.1**Armor*FLAME 10%25|>*Armor*Mage*Skin*Skin.1|+*Locomotor*Feet.1*Feet|=*Locomotor*Feet.1**Speed*60|>*Locomotor*Mage*Feet*Feet.1|#*Mage*AutoHealBehavior*Heals|\
        =*Object*Mage*Heals*HealingAmount*5|=*Object*Mage**Prerequisites*Object = Hut,Object = Soldier Hut|+*CommandButton*Button_2*Button_1|=*CommandButton*Button_2**Object*Mage|\
        =*CommandSet*Buttons**2*Button_2|'*Name%3AMage*M%C3%A4ge|-*Object*Hut|<*2*Mage*Soldier";
    let changes = Changes::read(list.as_bytes()).unwrap();
    assert_eq!((&changes.name[..], &changes.version[..], changes.all.len()), ("A test * |", "2", 19));
    rules.change(&changes.all).unwrap();
    let (mage, soldier, hut) = (rules.knownTemplate(b"Mage"), rules.knownTemplate(b"Soldier"), rules.knownTemplate(b"Hut"));
    let damage = |it| rules.TheWeaponStore[rules.thing(it).m_weaponTemplateSets[0].m_template[0]].m_primaryDamage;
    let flame = |it| rules.TheArmorStore[rules.thing(it).m_armorTemplateSets[0].m_template].adjustDamage(enums::DamageType::DAMAGE_FLAME, 100.0);
    let speed = |it| {
        let ai = rules.moduleDatas.get::<AIUpdateModuleData>(rules.thing(it).friend_getAIModuleInfo(&rules).unwrap());
        rules.TheLocomotorStore[ai.getLocomotorSet(enums::LocomotorSetType::LOCOMOTORSET_NORMAL).unwrap()[0]].m_maxSpeed
    };
    assert_eq!([damage(mage), damage(soldier), flame(mage), flame(soldier)], [25.0, 10.0, 10.0, 50.0]);
    assert_eq!(speed(mage), speed(soldier) * 2.0);
    assert_eq!(
        (rules.thing(mage).m_behaviorModuleInfo.len(), rules.thing(soldier).m_behaviorModuleInfo.len(), rules.thing(mage).m_prereqInfo.len()),
        (3, 2, 2)
    );
    assert_ne!(rules.thing(mage).m_templateID, rules.thing(soldier).m_templateID);
    assert_eq!(rules.TheGameText.find(b"Name:Mage"), None, "there are no texts at all in this test");
    assert!(rules.TheBans.things == [hut] && rules.TheBans.limits == [(2, vec![mage, soldier])]);
}

/// What test/spoil.test.ts has written down, made by chance: whoever plays for a room refuses what the pages of the others refuse.
#[test]
fn both_engines_take_the_same_lists_of_events() {
    for row in include_str!("eventlists.txt").lines() {
        let (is, list) = row.split_once(' ').unwrap();
        let taken = Changes::read(list.as_bytes()).and_then(|changes| Rules::default().change(&changes.all));
        assert_eq!(taken.is_ok(), is == "yes", "{:?}: {list}", taken.err().map(|error| error.to_string()))
    }
}

#[test]
fn a_short_list_cannot_fill_the_memory() {
    let changed = |changes: &[Change]| {
        let mut rules = Rules::default();
        load(&mut rules, "Object Tank\nEnd\n", FILES).unwrap();
        rules.change(changes).is_ok()
    };
    let module = |i: usize| Change::Module { thing: "Tank".into(), class: "AutoHealBehavior".into(), tag: format!("t{i}").as_str().into(), like: None };
    let copy = |name: &str, like: &str| Change::New { kind: Kind::Object, name: name.into(), like: like.into() };
    assert!(!changed(&(0..1000).map(module).collect::<Vec<_>>()));
    assert!(!changed(&[copy("A", "Tank"), copy("B", "A")]));
    assert!(changed(&[copy("A", "Tank"), copy("B", "Tank"), module(0)]));
}

#[test]
fn a_list_that_is_broken_is_refused_and_stops_nothing() {
    for list in [
        "",
        "B2*a*1",
        "B1*a",
        "B1*a*1|",
        "B1*a*1|=*Object*x",
        "B1*a*1|+*Wings*a*b",
        "B1*a*1|'*a*%G",
        "B1*a*1|'*a*%2",
        // The settings of a game would end here.
        "B1*a*1|'*a*b:c",
        "B1*a*1|<*many*a",
        "B1*a*1|^*Wings*a*model*b.glb",
        "P1",
    ] {
        assert!(Changes::read(list.as_bytes()).is_err(), "{list}")
    }
    let text = "Object Tank\nEnd\nWeapon Gun\nEnd\n";
    for line in [
        "+*Object*Tank*Tank",
        "+*Object*New*Nobody",
        "-*Weapon*Gun",
        "-*Object*Nobody",
        "#*Tank*NoSuchClass*a",
        // One that the engine has and that no set gives anybody
        "#*Tank*ActiveBody*a",
        "#*Tank*AutoHealBehavior*a*Tank*b",
        ">*Weapon*Tank*Gun*Nobody",
        ">*Locomotor*Tank*Gun*Gun",
        "=*Object*Tank**Prerequisites*Object = Tank,End,End,Object X",
    ] {
        let mut rules = Rules::default();
        load(&mut rules, text, FILES).unwrap();
        let changes = Changes::read(format!("B1*a*1|{line}").as_bytes()).unwrap();
        assert!(rules.change(&changes.all).is_err(), "{line}")
    }
}

#[test]
fn a_repair_gives_no_man_two_modules_of_one_name() {
    let mut rules = Rules::default();
    let man = |name: &str, body: &str| format!("Object {name}\n KindOf = INFANTRY SELECTABLE\n CrushableLevel = 0\n{body}End\n");
    let rank = " Behavior = VeterancyGainCreate ModuleTag_02\n  StartingLevel = ELITE\n End\n";
    let text = man("Flat", " Behavior = SquishCollide ModuleTag_02\n End\n") + &man("Gunner", rank);
    load(&mut rules, &text, FILES).unwrap();
    rules.repairFiles(REPAIRS);
    let gunner = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(b"Gunner").unwrap());
    let modules = &rules.TheThingFactory[gunner].m_behaviorModuleInfo;
    assert_eq!(modules.iter().filter(|it| it.first == "SquishCollide").count(), 1);
    // A saved game finds each of them by its tag.
    for (at, it) in modules.iter().enumerate() {
        assert!(modules[..at].iter().all(|other| other.m_moduleTag != it.m_moduleTag))
    }
}
