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
//! What the C++ has as virtual functions are pointers to functions in a table of the class, and a class takes over those of the class above it that it does not have itself, as in the C++:
//!
//! ```text
//! impl GarrisonContain {
//!     pub const MODULE: ModuleClass = ModuleClass { contain: Some(&Self::CONTAIN), ..OpenContain::MODULE };
//!     pub const CONTAIN: ContainModuleInterface = ContainModuleInterface { onContaining: |w, this, rider| Self::onContaining(w, this.cast(), rider), ..OpenContain::CONTAIN };
//! }
//! ```
//! Called they are like any other function: `ContainModuleInterface::onContaining(w, contain, rider)`.

use crate::*;
use bitflags::DisabledMaskType;
use enums::*;
use math::basetype::Coord3D;
use world::{ClassInfo, Is, One, PHASE_NORMAL};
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

/// A class of modules. A function that a class has nothing to say to is `None`: then nobody is asked.
#[derive(Clone, Copy)]
pub struct ModuleClass {
    pub class: &'static ClassInfo,
    /// UpdateModule::update: for how many frames it sleeps then.
    pub update: Option<fn(&mut W, Mine<UpdateModule>) -> SleepTime>,
    /// getUpdatePhase
    pub phase: u8,
    /// getDisabledTypesToProcess: it has its turn although its object is disabled in one of these ways.
    pub disabledTypesToProcess: DisabledMaskType,
    /// getInterfaceMask
    pub interfaces: i32,
    pub xfer: fn(&mut Now, Idx<BehaviorModule>, &mut dyn Xfer) -> xfer::Result<()>,
    pub onObjectCreated: Option<fn(&mut Now, Idx<BehaviorModule>)>,
    pub onDie: Option<fn(&mut Now, Idx<BehaviorModule>, &DamageInfo)>,
    pub onDamage: Option<fn(&mut Now, Idx<BehaviorModule>, &mut DamageInfo)>,
    pub onHealing: Option<fn(&mut Now, Idx<BehaviorModule>, &mut DamageInfo)>,
    pub onBodyDamageStateChange: Option<fn(&mut Now, Idx<BehaviorModule>, &DamageInfo, BodyDamageType, BodyDamageType)>,
    /// With `None` for the ground
    pub onCollide: Option<fn(&mut W, Mine<BehaviorModule>, Option<Obj>, &Coord3D, &Coord3D)>,
    pub contain: Option<&'static ContainModuleInterface>,
}
impl ModuleClass {
    /// Of a class that only saves what `fields!` says.
    pub const fn of<T: world::Class + Is<BehaviorModule> + xfer::Snapshot>() -> ModuleClass {
        ModuleClass {
            xfer: |w, this, xfer| match this.down::<T>() {
                Some(this) => w[this].xfer(xfer),
                None => Err(xfer::Error("MODULE_CLASS")),
            },
            ..Self::nothing(T::INFO)
        }
    }
    /// Of one that has nothing to say to any question yet.
    pub const fn nothing(class: &'static ClassInfo) -> ModuleClass {
        ModuleClass {
            class,
            update: None,
            phase: PHASE_NORMAL,
            disabledTypesToProcess: DisabledMaskType::NONE,
            interfaces: 0,
            xfer: |_, _, _| Err(xfer::Error("a module without xfer")),
            onObjectCreated: None,
            onDie: None,
            onDamage: None,
            onHealing: None,
            onBodyDamageStateChange: None,
            onCollide: None,
            contain: None,
        }
    }
}

/// All classes of modules by the numbers of their rows: the crate `logic` has the list.
#[derive(Default)]
pub struct ModuleClasses(Vec<Option<ModuleClass>>);
impl ModuleClasses {
    pub fn new(all: &[ModuleClass]) -> Self {
        let mut classes = vec![None; all.iter().map(|it| it.class.number as usize + 1).max().unwrap_or(0)];
        all.iter().for_each(|it| classes[it.class.number as usize] = Some(*it));
        ModuleClasses(classes)
    }
    pub fn all(&self) -> impl Iterator<Item = &ModuleClass> {
        self.0.iter().flatten()
    }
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
    match w.the::<ModuleClasses>().0.get(module.class() as usize) {
        Some(Some(class)) => *class,
        _ => panic!("{module:?} is of no class in the list of modules"),
    }
}

fn containClass(w: &W, contain: Idx<OpenContain>) -> &'static ContainModuleInterface {
    moduleClass(w, contain.up()).contain.unwrap_or_else(|| panic!("{contain:?} contains nobody"))
}
virtuals! {
    /// ContainModuleInterface
    pub struct ContainModuleInterface by containClass;
    fn isGarrisonable(w: &W, this: Idx<OpenContain>) -> bool;
    fn isEnclosingContainerFor(w: &W, this: Idx<OpenContain>, rider: Obj) -> bool;
    /// can this container contain this kind of object?
    /// and, if checkCapacity is TRUE, does this container have enough space left to hold the given unit?
    fn isValidContainerFor(w: &W, this: Idx<OpenContain>, rider: Obj, checkCapacity: bool) -> bool;
    /// object now contains 'rider'
    fn onContaining(w: &mut Now, this: Idx<OpenContain>, rider: Obj);
    /// object no longer contains 'rider'
    fn onRemoving(w: &mut Now, this: Idx<OpenContain>, rider: Obj);
    /// 'exitObj' wants a place from which it can shoot at the victim: whether there is one, it sees in its next turn.
    fn attemptBestFirePointPosition(w: &mut Now, this: Idx<OpenContain>, source: Obj, victim: Obj);
}
