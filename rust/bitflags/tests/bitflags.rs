use bitflags::*;
use enums::{DisabledType, KindOfType};
use ini::{INI, INILoadType, Result};
use xfer::{Saved, State, XferCRC, XferLoad, XferSave};

fn read<T>(line: &str, parse: impl FnOnce(&mut INI) -> Result<T>) -> Result<T> {
    // The first word of a line is its name, and what stands behind it the value.
    let mut ini = INI::new(line.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None);
    ini.nextLine();
    ini.getNextToken()?;
    parse(&mut ini)
}

#[test]
fn a_line_of_names_replaces_or_changes_a_set() {
    let mut kinds = KindOfMaskType::of([KindOfType::KINDOF_VEHICLE]);
    read("KindOf = INFANTRY selectable", |ini| KindOfMaskType::parseFromINI(ini, &mut kinds)).unwrap();
    assert_eq!(kinds, KindOfMaskType::of([KindOfType::KINDOF_INFANTRY, KindOfType::KINDOF_SELECTABLE]));
    read("KindOf = -INFANTRY +VEHICLE", |ini| KindOfMaskType::parseFromINI(ini, &mut kinds)).unwrap();
    assert!(kinds.test(KindOfType::KINDOF_VEHICLE) && !kinds.test(KindOfType::KINDOF_INFANTRY) && kinds.count() == 2);
    assert!(read("KindOf = VEHICLE +INFANTRY", |ini| KindOfMaskType::parseFromINI(ini, &mut kinds)).is_err());
    let damage = read("DamageTypes = NONE +SNIPER", DamageTypeFlags::parseFlags).unwrap();
    assert_eq!(damage.iter().collect::<Vec<_>>(), [enums::DamageType::DAMAGE_SNIPER.0]);
    assert_eq!(DamageTypeFlags::ALL.count(), 38);
}

#[test]
fn a_saved_game_has_the_names() {
    let mut disabled = DisabledMaskType::of([DisabledType::DISABLED_EMP, DisabledType::DISABLED_HELD]);
    let mut save = XferSave::default();
    disabled.xfer(&mut save).unwrap();
    assert_eq!(save.data[..5], [1, 2, 0, 0, 0]);
    let mut loaded = DisabledMaskType::ALL;
    loaded.xfer(&mut XferLoad::new(&save.data)).unwrap();
    assert_eq!(loaded, disabled);
    let mut bytes = Vec::new();
    disabled.put(&mut bytes);
    loaded.clear();
    loaded.take(&mut &bytes[..]).unwrap();
    assert_eq!((loaded, bytes.len()), (disabled, 16));
    let mut crc = XferCRC::new();
    disabled.xfer(&mut crc).unwrap();
    assert_ne!(crc.getCRC(), 0);
}

#[test]
fn sets_are_compared() {
    let of = |bits: &[i32]| ObjectStatusMaskType::of(bits.iter().copied());
    let set = of(&[1, 7, 44]);
    assert!(set.testForAny(of(&[7, 8])) && !set.testForAll(of(&[7, 8])) && set.testForAll(of(&[1, 44])) && set.testForNone(of(&[0])));
    assert!(set.testSetAndClear(of(&[7]), of(&[8])) && !set.testSetAndClear(of(&[7]), of(&[1])));
    assert_eq!((set.countIntersection(of(&[1, 7, 9])), set.countInverseIntersection(of(&[1, 7, 9]))), (2, 1));
    let mut turned = set;
    turned.flip();
    assert_eq!(turned.count(), 42);
}
