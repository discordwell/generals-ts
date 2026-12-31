//! One declaration, and what the reader, the saved game and the judge make of it.
use fields::fields;
use ini::{INI, INILoadType, Result, error};
use xfer::{Snapshot, XferCRC, XferJudge, XferLoad, XferSave};

type Names = Vec<String>;

fields! {
    in Names;
    pub struct Vehicle {
        m_wheels: i32 = 4, "Wheels": INI::parseInt;
        m_owner: usize = usize::MAX, "Owner": owner;
    }
}
fields! {
    pub struct Load {
        m_weight: f32, "Weight": INI::parseReal, "WeightInTons": tons;
    }
}
fields! {
    in Names;
    pub struct Wagon : Vehicle {
        m_speed: f32 = 2.5, "Speed": INI::parseReal;
        m_stops: Vec<i32>, "Stop": stop;
        m_load: Load, fields;
        "Empty": |_: &mut INI, wagon: &mut Wagon| -> Result<()> { wagon.m_load.m_weight = 0.0; Ok(()) };
    }
}

fn owner(ini: &mut INI, names: &mut Names) -> Result<usize> {
    let name = ini.getNextAsciiString().to_string();
    names.iter().position(|known| *known == name).map_or_else(|| error("INI_INVALID_DATA", name), Ok)
}
fn tons(ini: &mut INI, weight: &mut f32) -> Result<()> {
    *weight = INI::parseReal(ini)? * 1000.0;
    Ok(())
}
fn stop(ini: &mut INI, stops: &mut Vec<i32>) -> Result<()> {
    stops.push(INI::parseInt(ini)?);
    Ok(())
}

fn read(text: &str) -> Result<Wagon> {
    let mut wagon = Wagon::default();
    let mut names = vec!["Anna".to_string(), "Berta".to_string()];
    INI::new(text.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).initFromINI(&mut wagon, &mut names)?;
    Ok(wagon)
}

#[test]
fn a_block_fills_the_struct_its_base_and_its_parts() {
    let wagon = read("Speed = 7.5 ; fast\n\n Owner Berta\nStop=3\nStop = 5\nWeightInTons = 2\n END").unwrap();
    assert_eq!((wagon.m_speed, wagon.m_owner, wagon.m_wheels, &wagon.m_stops[..], wagon.m_load.m_weight), (7.5, 1, 4, &[3, 5][..], 2000.0));
    assert_eq!(read("Weight = 2\nEmpty\nEnd").unwrap().m_load.m_weight, 0.0);
}

#[test]
fn what_is_wrong_says_where() {
    let wrong = |text| read(text).err().unwrap().to_string();
    assert_eq!(wrong("Wheels = 4\nWings = 2\nEnd"), "INI_UNKNOWN_TOKEN: [LINE: 2 - FILE: 'test'] Unknown field 'Wings'");
    assert_eq!(wrong("Owner = Carla\nEnd"), "INIException: [LINE: 1 - FILE: 'test'] Error reading field 'Owner'\nINI_INVALID_DATA: Carla");
    assert_eq!(wrong("Wheels = 4\n"), "INI_MISSING_END_TOKEN: test");
}

#[test]
fn the_table_can_be_listed() {
    assert_eq!(Load::TOKENS, [("Weight", "m_weight", "INI::parseReal"), ("WeightInTons", "m_weight", "tons")]);
}

fields! {
    pub struct Module, version 1 {
        m_wake: u32, save;
    }
}
fields! {
    pub struct Engine, version 1 {
        m_running: bool, save;
    }
}
fields! {
    pub struct Tractor : Module, version 3 {
        m_place: [f32; 3], save;
        m_name: text::AsciiString, save;
        m_old: i32 = 9, save(until 2);
        m_new: i32 = 8, save(since 3);
        m_seats: [bool; 3], save;
        m_followers: Vec<i32>, save;
        m_engine: Engine, save(snapshot);
        m_color: u8, save(with as_int);
        m_way: Vec<(i32, bool)>, state;
        m_cache: i32 = 5, derived;
    }
}

fn as_int(color: &mut u8, xfer: &mut dyn xfer::Xfer) -> xfer::Result<()> {
    let mut wide = *color as i32;
    xfer::Saved::xfer(&mut wide, xfer)?;
    *color = wide as u8;
    Ok(())
}

fn tractor() -> Tractor {
    let mut tractor = Tractor {
        m_place: [1.0, -2.0, f32::NAN],
        m_name: "Old".into(),
        m_seats: [true, false, true],
        m_followers: vec![7],
        m_color: 3,
        m_cache: 1,
        ..Default::default()
    };
    tractor.m_wake = 0x01020304;
    tractor.m_engine.m_running = true;
    tractor
}

const BYTES: &[u8] = &[
    3, 1, 4, 3, 2, 1, // version, that of the base and its field
    0, 0, 0x80, 0x3f, 0, 0, 0, 0xc0, 0, 0, 0xc0, 0xff, // three floats, the last one the NaN of an x86
    3, b'O', b'l', b'd', 8, 0, 0, 0, 1, 0, 1, // the name, m_new and the seats
    1, 1, 0, 7, 0, 0, 0, 1, 1, 3, 0, 0, 0, // the list with version and count, the engine with its version, the color
];

#[test]
fn it_is_saved_and_loaded_in_the_order_of_the_declaration() {
    let mut save = XferSave::default();
    tractor().xfer(&mut save).unwrap();
    assert_eq!(save.data, BYTES);

    let mut loaded = Tractor::default();
    loaded.xfer(&mut XferLoad::new(BYTES)).unwrap();
    assert_eq!(
        (loaded.m_wake, loaded.m_place[1], &loaded.m_followers[..], loaded.m_seats, loaded.m_engine.m_running, loaded.m_cache),
        (0x01020304, -2.0, &[7][..], [true, false, true], true, 5)
    );
    assert_eq!(loaded.m_name, "Old");
}

#[test]
fn an_old_file_has_other_fields_and_a_newer_one_is_refused() {
    let mut old = BYTES.to_vec();
    old[0] = 1;
    old[22..26].copy_from_slice(&[6, 0, 0, 0]);
    let mut loaded = Tractor::default();
    loaded.xfer(&mut XferLoad::new(&old)).unwrap();
    assert_eq!((loaded.m_old, loaded.m_new), (6, 8));
    old[0] = 4;
    assert_eq!(loaded.xfer(&mut XferLoad::new(&old)), Err(xfer::Error("XFER_INVALID_VERSION")));
}

#[test]
fn the_judge_names_the_fields() {
    let mut judge = XferJudge::new(true);
    tractor().xfer(&mut judge).unwrap();
    let detail = judge.detail.unwrap();
    assert!(detail.contains(". Module.m_wake raw 04030201\n"), "{detail}");
    assert!(detail.contains(". Tractor.m_name raw 4f6c64\n"), "{detail}");
}

#[test]
fn the_checksum_goes_by_words_from_the_start_of_each_piece() {
    let mut crc = XferCRC::new();
    let mut seats = [true, false, true];
    xfer::Saved::xfer(&mut seats, &mut crc).unwrap();
    xfer::Saved::xfer(&mut 2i32, &mut crc).unwrap();
    // 0x00010001 for the three bytes, turned left by one, and 2 with its bytes the other way round
    assert_eq!(crc.getCRC(), (0x00020002u32 + 0x02000000).swap_bytes());
}

fields! {
    /// Something that the original never saves.
    pub struct Target, state {
        m_who: Option<i32>, state;
        m_since: std::collections::BTreeMap<i32, u32>, state;
        m_distance: f32, derived;
    }
}

#[test]
fn the_whole_state_has_what_the_saved_game_lacks() {
    let mut one = tractor();
    one.m_way = vec![(4, true), (-5, false)];
    let mut bytes = Vec::new();
    xfer::State::put(&one, &mut bytes);
    let mut other = Tractor::default();
    let mut rest = &bytes[..];
    xfer::State::take(&mut other, &mut rest).unwrap();
    assert!(rest.is_empty());
    assert_eq!((&other.m_way, &other.m_name, other.m_wake, other.m_engine.m_running, other.m_new), (&one.m_way, &one.m_name, one.m_wake, true, 8));
    // What is worked out again stays, and what only old files have is no state.
    assert_eq!((other.m_cache, other.m_old), (5, 9));
    let mut again = Vec::new();
    xfer::State::put(&other, &mut again);
    assert_eq!(xfer::sum(&bytes), xfer::sum(&again));
    other.m_way[1].1 = true;
    again.clear();
    xfer::State::put(&other, &mut again);
    assert_ne!(xfer::sum(&bytes), xfer::sum(&again));
    assert_eq!(xfer::State::take(&mut other, &mut &bytes[..bytes.len() - 1]), Err(xfer::Error("STATE_ENDS")));
}

#[test]
fn a_class_that_is_never_saved_has_a_state() {
    let target = Target { m_who: Some(3), m_since: [(1, 2), (5, 6)].into(), m_distance: 9.0 };
    let mut bytes = Vec::new();
    xfer::State::put(&target, &mut bytes);
    let mut other = Target::default();
    xfer::State::take(&mut other, &mut &bytes[..]).unwrap();
    assert_eq!((other.m_who, other.m_since, other.m_distance), (target.m_who, target.m_since, 0.0));
}
