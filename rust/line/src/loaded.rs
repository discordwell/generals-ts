//! What a saved game does not say, or what whoever loads it does not work out again: each field that is another one behind saving and loading.

use crate::{Words, begin, read, whole};
use line::History;
use std::collections::BTreeMap;
use world::World;

type Rows = BTreeMap<(&'static str, u32, usize), Vec<(String, Vec<u8>)>>;
fn rowsOf(w: &World) -> Rows {
    let mut all = Rows::new();
    w.eachRow(|row, fields| _ = all.insert(row, fields));
    // Of several that one has the order is chance: they are told apart by what the files say of them.
    let mut same: BTreeMap<(&'static str, u32), Vec<Vec<(String, Vec<u8>)>>> = BTreeMap::new();
    all.into_iter().for_each(|((class, whose, _), fields)| same.entry((class, whose)).or_default().push(fields));
    let which = |fields: &Vec<(String, Vec<u8>)>| {
        fields.iter().filter(|(name, _)| ["m_moduleData", "m_wslot", "m_whichTurret"].contains(&&name[..])).cloned().collect::<Vec<_>>()
    };
    same.values_mut().for_each(|rows| rows.sort_by_key(which));
    same.into_iter().flat_map(|((class, whose), rows)| rows.into_iter().enumerate().map(move |(i, fields)| ((class, whose, i), fields))).collect()
}
/// `m_states[3].m_goal` is the same field as `m_states[4].m_goal`.
fn withoutPlaces(field: &str) -> String {
    let mut isInside = false;
    field
        .chars()
        .filter(|it| {
            isInside = *it == '[' || isInside && *it != ']';
            !isInside && *it != ']'
        })
        .collect()
}
#[derive(Default)]
struct Found {
    count: usize,
    first: String,
}

/// The state of a game before it was saved, and the one behind loading: `node judge/rustsaves.ts FOLDER --states OUT` writes both.
pub fn loaded(names: [&str; 2], words: &Words) -> bool {
    let [mut game, mut other] = names.map(|name| {
        let history = History::read(&read(&format!("{name}.game"))).unwrap_or_else(|error| panic!("{name}: {}", error.0));
        let mut game = begin(&history, words);
        let state = read(&format!("{name}.state"));
        game.take(&line::unpack(&state, usize::MAX).unwrap_or_default()).unwrap_or_else(|error| panic!("{name}: {}", error.0));
        game
    });
    let (mut found, mut all) = (BTreeMap::<String, Found>::new(), BTreeMap::<&str, usize>::new());
    for (world, when) in [(&mut game.world, "before"), (&mut other.world, "behind loading")] {
        whole::faults(world, &mut whole::Owners::new()).iter().for_each(|fault| println!("{when}: {fault}"))
    }
    let (mine, mut its) = (rowsOf(&game.world), rowsOf(&other.world));
    let name = |number: u32| {
        let it = game.world.find::<object::Object>(number);
        it.map_or(String::new(), |it| game.world.rules::<object::Rules>().thing(game.world[it].m_template).m_nameString.to_string())
    };
    let mut note = |what: String, says: &dyn Fn() -> String| {
        let found = found.entry(what).or_default();
        if found.count == 0 {
            found.first = says()
        }
        found.count += 1
    };
    for (row, fields) in mine {
        *all.entry(row.0).or_default() += 1;
        let whose = || format!("{} {}", row.1, name(row.1));
        let Some(others) = its.remove(&row) else {
            note(format!("{}: is not there", row.0), &whose);
            continue;
        };
        let others: BTreeMap<String, Vec<u8>> = others.into_iter().collect();
        let hex = |bytes: &[u8]| bytes.iter().take(16).map(|it| format!("{it:02x}")).collect::<String>();
        for (field, bytes) in fields {
            let other = others.get(&field);
            if other != Some(&bytes) {
                let says = || format!("{}: {} | {}", whose(), hex(&bytes), other.map_or("nothing".into(), |it| hex(it)));
                note(format!("{}.{}", row.0, withoutPlaces(&field)), &says)
            }
        }
    }
    for row in its.keys() {
        note(format!("{}: is there only now", row.0), &|| format!("{} {}", row.1, name(row.1)))
    }
    for (what, Found { count, first }) in &found {
        let of = what.split(['.', ':']).next().and_then(|class| all.get(class)).copied().unwrap_or(0);
        println!("{what}: {count} of {of}: {first}")
    }
    found.is_empty()
}
