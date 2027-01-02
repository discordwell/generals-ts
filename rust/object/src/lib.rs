//! The things of the game: what every area looks into. A struct stands here when others ask for its fields; what the class does stands in the crate of its area, as `#[members] impl` (docs/rust.md).

mod academystats;
mod activebody;
mod ai;
mod aipathfind;
mod aiplayer;
mod aistatemachine;
mod aiupdate;
mod belongings;
mod bodymodule;
mod bones;
mod brutal;
mod calls;
mod collidemodule;
mod containmodule;
mod cratemodule;
mod createmodule;
mod damage;
mod damagemodule;
mod diemodule;
mod distance;
mod dockupdate;
mod exit;
mod gamelogic;
mod holes;
mod large;
mod locomotor;
mod machine;
mod modules;
mod object;
mod objecthelper;
mod opencontain;
mod parkingplace;
mod physics;
mod player;
mod projectile;
mod prorules;
mod radiusdecal;
mod rate;
mod shown;
mod slaved;
mod specialpowermodule;
mod specialpowerupdatemodule;
mod statemachine;
mod stealthupdate;
mod stories;
mod team;
mod turretai;
mod upgrademodule;
mod weapon;
mod weaponset;
pub use academystats::*;
pub use activebody::*;
pub use ai::*;
pub use aipathfind::*;
pub use aiplayer::*;
pub use aistatemachine::*;
pub use aiupdate::*;
pub use belongings::*;
pub use bodymodule::*;
pub use bones::*;
pub use brutal::*;
pub use calls::*;
pub use collidemodule::*;
pub use containmodule::*;
pub use cratemodule::*;
pub use createmodule::*;
pub use damage::*;
pub use damagemodule::*;
pub use diemodule::*;
pub use distance::*;
pub use dockupdate::*;
pub use exit::*;
pub use gamelogic::*;
pub use holes::*;
pub use large::*;
pub use locomotor::*;
pub use machine::*;
pub use modules::*;
pub use object::*;
pub use objecthelper::*;
pub use opencontain::*;
pub use parkingplace::*;
pub use physics::*;
pub use player::*;
pub use projectile::*;
pub use prorules::*;
pub use radiusdecal::*;
pub use rate::*;
pub use shown::*;
pub use slaved::*;
pub use specialpowermodule::*;
pub use specialpowerupdatemodule::*;
pub use statemachine::*;
pub use stealthupdate::*;
pub use stories::*;
pub use team::*;
pub use turretai::*;
pub use upgrademodule::*;
pub use weapon::*;
pub use weaponset::*;

// What every rule needs, so that one line brings it: `use object::*`.
pub use rules::*;
pub use text::{AsciiString, NameKeyType};
pub use world::{self, BehaviorModule, Idx, Mine, Now, SleepTime, UPDATE_SLEEP_FOREVER, UPDATE_SLEEP_NONE, UpdateModule, W, class, notYet};

use enums::ObjectID;
use world::{Is, Rank};

// The numbers of all classes that have rows, `classes`, stand in the crate `rules`, since a template names the classes of its modules.
/// What there is once.
pub mod ones {
    pub const MODULE_CLASSES: usize = 0;
    pub const PLAYERS: usize = 1;
    pub const WEAPON_STORE: usize = 2;
    pub const TERRAIN_LOGIC: usize = 3;
    pub const PARTITION_MANAGER: usize = 4;
    pub const GAME_LOGIC: usize = 5;
    pub const SHOWN: usize = 6;
    /// What a loaded game has that no crate knows yet: it goes into the next saved one as it was.
    pub const KEPT: usize = 9;
    pub const HOLES: usize = 10;
    pub const PATHFINDER: usize = 11;
    pub const VICTORY_CONDITIONS: usize = 20;
    pub const BUILD_ASSISTANT: usize = 21;
    pub const TEAM_FACTORY: usize = 23;
    pub const SCRIPT_ENGINE: usize = 24;
    pub const LARGE: usize = 30;
    pub const THE_AI: usize = 31;
    pub const PRO_RULES: usize = 40;
    /// What is seen of what a thing has been through: no rule asks for it.
    pub const STORIES: usize = 41;
}
/// In which order the fast order does what a batch has left: docs/fast-order.md.
pub mod rank {
    use super::Rank;
    /// He stands elsewhere now: what stands beside the rows learns of it before anybody asks
    pub const PLACE: Rank = Rank::of(5);
    /// Who gets something that only one can have: a door, a place, a dock
    pub const CLAIM: Rank = Rank::of(10);
    /// Shots: whom they hit is seen when the batch is over, and what it does to him
    pub const DAMAGE: Rank = Rank::of(20);
    /// In and out
    pub const CONTAIN: Rank = Rank::of(30);
    /// Orders and words to an AI, new owners
    pub const ORDER: Rank = Rank::of(40);
    /// Whatever is made
    pub const MAKE: Rank = Rank::ofMakers(50);
    pub const MONEY: Rank = Rank::of(60);
    /// Counts, cells and sight: what is a sum
    pub const COUNT: Rank = Rank::of(70);
    /// What is only seen or heard
    pub const SHOWN: Rank = Rank::of(80);
}

/// Whose turn it is, and the original's names for what the world knows.
pub trait Turn {
    fn me(&self) -> Mine<Object>;
    fn findObjectByID(&self, id: ObjectID) -> Option<Obj>;
    fn getID(&self, object: Obj) -> ObjectID;
    /// Optimized, with the known faults repaired (docs/repairs.md), or as the original. The two go together: who plays Optimized plays in the fast order.
    fn isOptimized(&self) -> bool;
    /// How many of the repairs this game has: Optimized the newest from its start, and a recording or a saved game those of its day. What a later number has brought asks `w.repairs() >= 4`.
    fn repairs(&self) -> i32;
}
impl Turn for W<'_> {
    #[inline(always)]
    #[track_caller]
    fn me(&self) -> Mine<Object> {
        let me = self.whose::<Object>();
        // Of a player it would be whoever lies where he lies.
        debug_assert!(me.idx().class() == classes::OBJECT, "it is the turn of {} {}, and of no thing", me.idx().class(), me.idx().place());
        me
    }
    #[inline(always)]
    fn findObjectByID(&self, id: ObjectID) -> Option<Obj> {
        self.find(id.0 as u32)
    }
    #[inline(always)]
    fn getID(&self, object: Obj) -> ObjectID {
        ObjectID(self.number(object) as i32)
    }
    #[inline(always)]
    fn isOptimized(&self) -> bool {
        !self.isExact()
    }
    #[inline(always)]
    fn repairs(&self) -> i32 {
        rules(self).repairs
    }
}

/// UpdateModule::setWakeFrame: my module sleeps for so many frames from now on. Not for its own `update`, whose answer says it.
pub fn setWakeFrame<T: world::Class + Is<UpdateModule>>(w: &mut W, this: Mine<T>, wakeDelay: SleepTime) {
    let when = w.getFrame().wrapping_add(wakeDelay);
    w.awaken(this, when)
}

/// The same in a constructor.
pub fn constructAsleep(w: &mut Now, this: Idx<BehaviorModule>, wakeDelay: SleepTime) {
    let this = w.mine(this).cast::<UpdateModule>();
    setWakeFrame(w, this, wakeDelay)
}

/// All templates: `rules(w).TheWeaponStore[weapon]`. They can be held while the world changes.
#[inline(always)]
pub fn rules<'a>(w: &W<'a>) -> &'a Rules {
    w.rules()
}
/// getModuleData: `data::<PhysicsBehaviorModuleData>(w, this)`, of the module's own class or of one above it.
pub fn data<'a, D: ModuleData>(w: &W<'a>, this: Idx<impl Is<BehaviorModule>>) -> &'a D {
    rules(w).moduleDatas.get(w.moduleData(this.up()))
}
