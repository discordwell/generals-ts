//! A war of many hours in some seconds: whatever lives and dies again and again leaves nothing behind, in the state and in memory. Only the numbers of things go up. Alone in its file, since it counts all memory of its program.

use files::FileSystem;
use object::*;
use players::*;
use start::{GameInfo, startNewGame};
use std::sync::Arc;
use threads::Threads;
use world::{Idx, Order, World};

mod written;
use written::*;

#[global_allocator]
static MEMORY: start::memory::Watched = start::memory::Watched;

fn begin(places: usize) -> (World, Vec<Idx<Player>>) {
    let mut files = FileSystem::default();
    files.mount(b"Maps\\field", Arc::new(OneFile("field.map", map(true))));
    let mut rules = Rules::default();
    rules.TheGlobalData.m_partitionCellSize = 40.0;
    INI::new(THINGS.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    let slots: Vec<&str> = (0..8).map(|i| if i < places { "CE,-1,-1,-1,-1" } else { "X" }).collect();
    let mut game = GameInfo::parse(&format!("US=1;O=N;M=07maps/field;MC=0;MS=0;SD=5;C=100;SR=0;SC=5000;S={}:;", slots.join(":")), &rules).unwrap();
    let (w, _) = startNewGame(rules, &files, &mut game, Order::Fast(1), 30, Arc::new(Threads::new(2))).unwrap();
    let players = w.the::<VictoryConditions>().m_players.iter().map(|it| w.the::<PlayerList>().getNthPlayer(it)).collect();
    (w, players)
}
/// So often everybody loses all that he has and begins anew. Gives the bytes of the state and of all memory.
fn generations(w: &mut World, players: &[Idx<Player>], count: usize) -> [f64; 2] {
    for _ in 0..count {
        for it in players.iter().flat_map(|player| w.ask(|w| Player::objects(w, *player).collect::<Vec<_>>())).collect::<Vec<_>>() {
            w.now(it, |w| Object_kill(w, it))
        }
        (0..30).for_each(|_| logic::update(w));
        start::keepAlive(w);
        (0..10).for_each(|_| {
            w.the_mut::<Shown>().0.clear();
            logic::update(w)
        })
    }
    let mut state = Vec::new();
    w.put_state(&mut state);
    [state.len() as f64 / 1e6, start::memory::taken()]
}

#[test]
fn a_war_that_grows_old_does_not_grow_large() {
    start::memory::watch();
    let (mut w, players) = begin(8);
    start::keepAlive(&mut w);
    let young = generations(&mut w, &players, 100);
    let old = generations(&mut w, &players, 1000);
    // 16,000 things have gone. Of each the place behind his number is left, four bytes or eight, and a list grows by half of itself at once.
    assert!(
        old[0] - young[0] < 0.001 && old[1] - young[1] < 0.5,
        "megabytes of the state and of all memory: {young:?} and then {old:?}\n{}",
        start::memory::now()
    )
}
