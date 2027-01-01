/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: BehaviorModule.h, UpdateModule.h, DieModule.h, DamageModule.h, CollideModule.h and ContainModule.h: what a module can be asked, whatever class it is of.
//!
//! What the C++ has as virtual functions are pointers to functions in a table of the class. In [`ModuleClass`] a class says only what it has itself, and takes over the rest from the class above it when the list
//! is made. An interface written with [`virtuals!`] says so itself, `..OpenContain::CONTAIN`, and is called like any other function: `ContainModuleInterface::onContaining(w, contain, rider)`.

use crate::*;
use bitflags::DisabledMaskType;
use enums::*;
use math::basetype::Coord3D;
use world::{ClassInfo, Is, One, World, notYet};
use xfer::{State, Xfer};

/// Makes the table of an interface, with a function for each entry that looks up the class of the module and calls the function of that class. `by` finds the table for a row.
#[macro_export]
macro_rules! virtuals {
    ($(#[$meta:meta])* pub struct $Interface:ident by $find:expr; $( $(#[$fnmeta:meta])* fn $name:ident($w:ident : $W:ty, $this:ident : $This:ty $(, $a:ident : $t:ty)* $(,)?) $(-> $r:ty)?; )*) => {
        $(#[$meta])*
        #[derive(Clone, Copy)]
        pub struct $Interface {
            $( $(#[$fnmeta])* pub $name: fn($W, $This $(, $t)*) $(-> $r)?, )*
        }
        impl $Interface {
            $(
                $(#[$fnmeta])*
                pub fn $name($w: $W, $this: $This $(, $a: $t)*) $(-> $r)? {
                    let class: &'static $Interface = $find(&*$w, $this.into());
                    (class.$name)($w, $this $(, $a)*)
                }
            )*
        }
    };
}

/// A class of modules. A function that a class does not have itself is `None`: then it is that of the class above it, and if none has it, nobody is asked.
///
/// ```text
/// impl TunnelContain {
///     pub const MODULE: ModuleClass = ModuleClass { onDie: Some(|w, this, info| Self::onDie(w, cast(this), info)), ..ModuleClass::of::<Self>() };
/// }
/// ```
#[derive(Clone, Copy)]
pub struct ModuleClass {
    pub class: &'static ClassInfo,
    /// A new row with what `fields!` says. `constructor` does the rest.
    pub new: fn(&mut Now, Obj) -> Idx<BehaviorModule>,
    /// What the C++'s constructor does with its data. As in the C++ those of the classes above it have been called before it.
    pub constructor: Option<fn(&mut Now, Idx<BehaviorModule>)>,
    pub xfer: fn(&mut Now, Idx<BehaviorModule>, &mut dyn Xfer) -> xfer::Result<()>,
    /// For a class with rows beside its own: they come into its own (`true`) before `xfer`, and go back behind it.
    pub rows: Option<fn(&mut Now, Idx<BehaviorModule>, bool)>,
    /// When all of a saved game is there.
    pub loadPostProcess: Option<fn(&mut Now, Idx<BehaviorModule>)>,
    /// The rows that it has beside its own go back: what a destructor deletes. Those of the classes above it are called behind it.
    pub destructor: Option<fn(&mut World, Idx<BehaviorModule>)>,

    /// UpdateModule::update: for how many frames it sleeps then.
    pub update: Option<fn(&mut W, Mine<UpdateModule>) -> SleepTime>,
    /// getUpdatePhase: PHASE_NORMAL if nobody says something else
    pub phase: Option<u8>,
    /// getDisabledTypesToProcess: it has its turn although its object is disabled in one of these ways.
    pub disabledTypesToProcess: Option<fn(&W, Idx<BehaviorModule>) -> DisabledMaskType>,

    pub onObjectCreated: Option<fn(&mut Now, Idx<BehaviorModule>)>,
    pub onDelete: Option<fn(&mut Now, Idx<BehaviorModule>)>,
    /// Who owned it, and who owns it now
    pub onCapture: Option<fn(&mut Now, Idx<BehaviorModule>, u8, u8)>,
    /// It has just been disabled in the first way, or in no way any more.
    pub onDisabledEdge: Option<fn(&mut Now, Idx<BehaviorModule>, bool)>,
    /// CreateModuleInterface
    pub onCreate: Option<fn(&mut Now, Idx<BehaviorModule>)>,
    pub onBuildComplete: Option<fn(&mut Now, Idx<BehaviorModule>)>,
    pub onDie: Option<fn(&mut Now, Idx<BehaviorModule>, &DamageInfo)>,
    pub onDamage: Option<fn(&mut Now, Idx<BehaviorModule>, &mut DamageInfo)>,
    pub onHealing: Option<fn(&mut Now, Idx<BehaviorModule>, &mut DamageInfo)>,
    pub onBodyDamageStateChange: Option<fn(&mut Now, Idx<BehaviorModule>, &DamageInfo, BodyDamageType, BodyDamageType)>,
    /// With `None` for the ground
    pub onCollide: Option<fn(&mut W, Mine<BehaviorModule>, Option<Obj>, &Coord3D, &Coord3D)>,
    /// UpgradeMux
    pub upgradeImplementation: Option<fn(&mut Now, Idx<BehaviorModule>)>,
    pub upgradeMux: Option<UpgradeMuxOf>,
    pub contain: Option<&'static ContainModuleInterface>,
    /// Of what flies a projectile
    pub projectile: Option<&'static ProjectileUpdateInterface>,
    pub ai: Option<&'static AIInterface>,
    /// getUpdateExitInterface, getContainExitInterface
    pub exit: Option<&'static ExitInterface>,
    /// getDockUpdateInterface
    pub dock: Option<&'static DockInterface>,
    /// getSupplyTruckAIInterface
    pub truck: Option<&'static SupplyTruckInterface>,
}
impl ModuleClass {
    /// Of a class that saves what `fields!` says.
    pub const fn of<T: world::Class + Is<BehaviorModule> + xfer::Snapshot>() -> ModuleClass {
        // The row is out of the world meanwhile: what it points to may be asked there.
        ModuleClass {
            xfer: |w, this, xfer| {
                let rows = w.the::<ModuleClasses>().0[this.class() as usize].as_ref().map_or(&[][..], |class| &class.rows).to_vec();
                rows.iter().for_each(|rows| rows(w, this, true));
                let mut row = std::mem::take(&mut w[own::<T>(this)]);
                let result = row.xfer(xfer);
                w[own::<T>(this)] = row;
                rows.iter().for_each(|rows| rows(w, this, false));
                result
            },
            ..Self::unsaved::<T>()
        }
    }
    /// Of one that nobody can save yet.
    pub const fn unsaved<T: world::Class + Is<BehaviorModule>>() -> ModuleClass {
        ModuleClass {
            class: T::INFO,
            new: |w, owner| w.add(T::default(), owner).up(),
            constructor: None,
            xfer: |_, _, _| Err(xfer::Error(T::NAME)),
            rows: None,
            loadPostProcess: None,
            destructor: None,
            update: None,
            phase: None,
            disabledTypesToProcess: None,
            onObjectCreated: None,
            onDelete: None,
            onCapture: None,
            onDisabledEdge: None,
            onCreate: None,
            onBuildComplete: None,
            onDie: None,
            onDamage: None,
            onHealing: None,
            onBodyDamageStateChange: None,
            onCollide: None,
            upgradeImplementation: None,
            upgradeMux: None,
            contain: None,
            projectile: None,
            ai: None,
            exit: None,
            dock: None,
            truck: None,
        }
    }
    /// What it does not have itself it takes over from the class above it.
    fn inherit(&mut self, above: &ModuleClass) {
        macro_rules! take { ($me:ident $($function:ident)*) => { $($me.$function = $me.$function.or(above.$function));* } }
        take!(self loadPostProcess update phase disabledTypesToProcess onObjectCreated onDelete onCapture onDisabledEdge onCreate onBuildComplete onDie onDamage onHealing onBodyDamageStateChange onCollide upgradeImplementation contain ai upgradeMux projectile exit dock truck);
    }
}
/// `this` as a row of a class of which the table says that it is one.
#[inline(always)]
pub fn own<T: world::Class + Is<BehaviorModule>>(this: Idx<BehaviorModule>) -> Idx<T> {
    debug_assert!(!T::FINAL || this.class() == T::NUMBER);
    this.cast()
}
/// Stands for an `update` that nobody has written yet: the module has no turn any more.
pub fn later(what: &'static str) -> SleepTime {
    notYet(what);
    UPDATE_SLEEP_FOREVER
}

/// The same where the class above, H, does the larger part of it: a dozer whose own `update` is not there yet drives like any other unit.
pub fn laterThan<H: world::Class>(w: &mut W, this: Mine<UpdateModule>, what: &'static str) -> SleepTime {
    notYet(what);
    let above = w.the::<ModuleClasses>().get(H::NUMBER).update;
    above.map_or(UPDATE_SLEEP_FOREVER, |update| update(w, this))
}

/// All classes of modules by the numbers of their rows: the crate `logic` has the list.
#[derive(Default)]
pub struct ModuleClasses(Vec<Option<Whole>>);
/// A class with what it has from those above it
struct Whole {
    class: ModuleClass,
    /// From the top down, as the C++ calls them
    constructors: Vec<fn(&mut Now, Idx<BehaviorModule>)>,
    /// From here up
    destructors: Vec<fn(&mut World, Idx<BehaviorModule>)>,
    rows: Vec<fn(&mut Now, Idx<BehaviorModule>, bool)>,
}
impl ModuleClasses {
    pub fn new(all: &[ModuleClass]) -> Self {
        let mut classes: Vec<Option<Whole>> = Vec::new();
        classes.resize_with(all.iter().map(|it| it.class.number as usize + 1).max().unwrap_or(0), || None);
        for it in all {
            // Itself, then what is above it, one after the other
            let line: Vec<&ModuleClass> =
                [it.class.number].iter().chain(it.class.bases).filter_map(|number| all.iter().find(|it| it.class.number == *number)).collect();
            let mut class = *it;
            line.iter().for_each(|above| class.inherit(above));
            let whole = Whole {
                class,
                constructors: line.iter().rev().filter_map(|it| it.constructor).collect(),
                destructors: line.iter().filter_map(|it| it.destructor).collect(),
                rows: line.iter().filter_map(|it| it.rows).collect(),
            };
            assert!(classes[it.class.number as usize].replace(whole).is_none(), "{} has the number of somebody else", it.class.name)
        }
        ModuleClasses(classes)
    }
    pub fn all(&self) -> impl Iterator<Item = &ModuleClass> {
        self.0.iter().flatten().map(|it| &it.class)
    }
    #[inline]
    fn whole(&self, class: u16) -> &Whole {
        match self.0.get(class as usize) {
            Some(Some(class)) => class,
            _ => panic!("class {class} is not in the list of modules"),
        }
    }
    #[inline]
    pub fn get(&self, class: u16) -> &ModuleClass {
        &self.whole(class).class
    }
}
/// A new module of this class for `owner`, as its constructor makes it.
pub fn newModule(w: &mut Now, owner: Obj, class: u16, data: u32) -> Idx<BehaviorModule> {
    let whole = w.the::<ModuleClasses>().whole(class);
    let (new, constructors) = (whole.class.new, whole.constructors.clone());
    let module = new(w, owner);
    w[module].m_moduleData = data;
    constructors.into_iter().for_each(|constructor| constructor(&mut w.be(owner), module));
    module
}
/// The module and all rows that belong to it go back.
pub fn deleteModule(w: &mut World, module: Idx<BehaviorModule>) {
    let destructors = w.the::<ModuleClasses>().whole(module.class()).destructors.clone();
    destructors.into_iter().for_each(|destructor| destructor(w, module));
    w.give_back(module)
}
impl One for ModuleClasses {
    const NUMBER: usize = ones::MODULE_CLASSES;
}
impl State for ModuleClasses {
    fn put(&self, _: &mut Vec<u8>) {}
    fn take(&mut self, _: &mut &[u8]) -> xfer::Result<()> {
        Ok(())
    }
}
/// The class of a module.
#[inline]
pub fn moduleClass(w: &W, module: Idx<BehaviorModule>) -> ModuleClass {
    *w.the::<ModuleClasses>().get(module.class())
}

fn containClass(w: &W, contain: Idx<OpenContain>) -> &'static ContainModuleInterface {
    w.the::<ModuleClasses>().get(contain.class()).contain.unwrap_or_else(|| panic!("{contain:?} contains nobody"))
}
virtuals! {
    /// ContainModuleInterface
    pub struct ContainModuleInterface by containClass;
    fn isGarrisonable(w: &W, this: Idx<OpenContain>) -> bool;
    fn isEnclosingContainerFor(w: &W, this: Idx<OpenContain>, rider: Obj) -> bool;
    /// can this container contain this kind of object?
    /// and, if checkCapacity is TRUE, does this container have enough space left to hold the given unit?
    fn isValidContainerFor(w: &W, this: Idx<OpenContain>, rider: Obj, checkCapacity: bool) -> bool;
    /// Neither flash bangs nor clearing weapons touch those inside.
    fn isImmuneToClearBuildingAttacks(w: &W, this: Idx<OpenContain>) -> bool;
    /// Hey, can I shoot out of this container? `None` stands for whoever might be inside.
    fn isPassengerAllowedToFire(w: &W, this: Idx<OpenContain>, who: Option<Obj>) -> bool;
    /// return the player that *appears* to control this unit, as this one sees it. With `None` it is whose it is.
    fn getApparentControllingPlayer(w: &W, this: Idx<OpenContain>, observingPlayer: u8) -> Option<u8>;
    /// the garrison point that is closest to the target
    fn calcBestGarrisonPosition(w: &W, this: Idx<OpenContain>, targetPos: &Coord3D) -> Option<Coord3D>;
    /// Who rides on it for all to see, and is disabled with it
    fn friend_getRider(w: &W, this: Idx<OpenContain>) -> Option<Obj>;
    /// object now contains 'rider'
    fn onContaining(w: &mut Now, this: Idx<OpenContain>, rider: Obj);
    /// object no longer contains 'rider'
    fn onRemoving(w: &mut Now, this: Idx<OpenContain>, rider: Obj);
    /// 'exitObj' wants a place from which it can shoot at the victim: whether there is one, it sees in its next turn.
    fn attemptBestFirePointPosition(w: &mut Now, this: Idx<OpenContain>, source: Obj, victim: Obj);
}
