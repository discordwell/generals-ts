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
