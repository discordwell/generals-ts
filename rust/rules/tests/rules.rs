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
    assert_eq!((gun.m_minDelayBetweenShots, gun.m_clipReloadTime, gun.m_attackRange), (8, 120, 150.0));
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
    let change = |kind, name: &str, module: &str, field: &str, value: &str| Change {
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
    ] {
        assert!(rules.change(std::slice::from_ref(&wrong)).is_err(), "{wrong:?}")
    }
    let rules = rules.finish(60);
    let of = |name: &[u8]| rules.TheThingFactory.iter().find(|(_, it)| it.m_nameString.as_bytes() == name).unwrap().1;
    let health = |it: &ThingTemplate| rules.moduleDatas.get::<ActiveBodyModuleData>(it.m_behaviorModuleInfo[0].data).m_maxHealth;
    assert_eq!((of(b"Tank").m_buildCost, health(of(b"Tank"))), (700, 450.0));
    assert_eq!((of(b"BlueTank").m_buildCost, health(of(b"BlueTank"))), (500, 300.0));
    assert_eq!(rules.TheWeaponStore.iter().next().unwrap().1.m_maxDelayBetweenShots, 30);
}
