//! A field for tests that write their things as the files have them.

use enums::*;
use math::basetype::{Coord3D, Region3D};
use object::*;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

pub const FAST: Order = Order::Fast(1);
/// The order of the original, and ours on several threads with 30 and 60 steps
#[allow(dead_code)]
pub const GAMES: [(Order, u32, usize); 3] = [(Order::Exact, 30, 1), (FAST, 30, 3), (FAST, 60, 8)];

/// A flat field with two players, whose things a test writes as the files have them
pub struct Field {
    pub w: World,
    pub steps: i32,
}
#[allow(dead_code)] // large.rs has larger ones
pub fn field(game: (Order, u32, usize), things: &str) -> Field {
    fieldOf(2000.0, game, things)
}
/// What these things say, for a game of so many steps a second
#[allow(dead_code)]
pub fn rulesOf(things: &str, steps: u32) -> Arc<Rules> {
    rulesWith(things, steps, 0)
}
/// And with so many of the repairs in the rules, though not in these things
fn rulesWith(things: &str, steps: u32, repairs: i32) -> Arc<Rules> {
    let mut rules = Rules { repairs, ..Default::default() };
    (rules.TheGlobalData.m_gravity, rules.TheGlobalData.m_baseValuePerSupplyBox, rules.TheGlobalData.m_partitionCellSize) = (-0.07, 100, 40.0);
    INI::new(things.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    WeaponStore::postProcessLoad(&mut rules);
    ObjectCreationListStore::postProcessLoad(&mut rules);
    Arc::new(rules.finish(steps))
}
#[allow(dead_code)]
pub fn fieldOf(size: Real, game: (Order, u32, usize), things: &str) -> Field {
    fieldWith(size, game, things, 0)
}
pub fn fieldWith(size: Real, (order, steps, threads): (Order, u32, usize), things: &str, repairs: i32) -> Field {
    let mut w = logic::begin(order, 7, rulesWith(things, steps, repairs), 3, Arc::new(Threads::new(threads)));
    let corner = |x: Real, z: Real| Coord3D { x, y: x, z };
    logic::newMap(&mut w, ground::TerrainLogic::field(Region3D { lo: corner(0.0, 0.0), hi: corner(size, 1.0) }));
    w.isThorough = std::env::var_os("THOROUGH").is_some();
    let list = w.the_mut::<PlayerList>();
    list.setPlayerRelationship(1, 1, Relationship::ALLIES);
    list.setPlayerRelationship(0, 1, Relationship::NEUTRAL);
    list.setPlayerRelationship(1, 0, Relationship::NEUTRAL);
    Field { w, steps: steps as i32 }
}
/// With SUMS=FILE it says at its end which sum its state has come to: machines of other kinds write such files, and .github/workflows/same.yml holds them against each other. The last word is `logic::seen`: it is the same with
/// THOROUGH=1, where nobody dozes.
impl Drop for Field {
    fn drop(&mut self) {
        thread_local!(static MADE: std::cell::Cell<u32> = const { std::cell::Cell::new(0) });
        let Some(file) = std::env::var_os("SUMS").filter(|_| !std::thread::panicking()) else { return };
        let sum = self.w.sums().into_iter().fold(0, |all: u64, (_, sum)| all.rotate_left(5) ^ sum);
        let seen = logic::seen(&mut self.w);
        let line = format!(
            "{} {} {} {} {sum:016x} {seen:016x}\n",
            module_path!(),
            std::thread::current().name().unwrap_or(""),
            MADE.replace(MADE.get() + 1),
            self.w.ask(|w| w.getFrame())
        );
        std::io::Write::write_all(&mut std::fs::OpenOptions::new().create(true).append(true).open(file).unwrap(), line.as_bytes()).unwrap()
    }
}
impl Field {
    pub fn put(&mut self, name: &[u8], player: i32, x: Real, y: Real) -> Obj {
        let rules = self.w.rules::<Rules>();
        let kind = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(name).unwrap());
        let team = self.w[self.w.the::<PlayerList>().getNthPlayer(player as u8)].m_defaultTeam;
        self.w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, kind, team);
            setPosition(&mut w.be(it), &Coord3D { x, y, z: 0.0 });
            for module in w[it].m_behaviors.clone().iter().copied() {
                if let Some(onBuildComplete) = moduleClass(w, module).onBuildComplete {
                    onBuildComplete(&mut w.be(it), module)
                }
            }
            it
        })
    }
    #[allow(dead_code)]
    #[track_caller]
    pub fn until(&mut self, seconds: i32, what: &str, is: impl Fn(&W) -> bool) {
        for _ in 0..seconds * self.steps {
            if self.w.ask(&is) {
                return;
            }
            logic::update(&mut self.w)
        }
        let all = self.w.all::<Object>().filter_map(|it| Some((*self.w[it].getPosition(), self.w[self.w[it].m_ai?].getCurrentStateID())));
        panic!("not in {seconds} seconds: {what}. {:?}", all.collect::<Vec<_>>())
    }
}
