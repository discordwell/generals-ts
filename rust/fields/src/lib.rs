//! One declaration of a class for the reader of the INI files, the saved game, the checksum and the dump of the judge.
//!
//! ```text
//! fields! {
//!     /// `in Rules`: what the parse functions look names up in. Without it no function of the class looks anything up.
//!     in Rules;
//!     pub struct DozerAIUpdateModuleData : AIUpdateModuleData {
//!         m_repairHealthPercentPerSecond: Real = 0.0,   "RepairHealthPercentPerSecond": INI::parsePercentToReal;
//!         m_boredTime: Real,                            "BoredTime": INI::parseDurationReal;
//!         m_fireFXs: [FXListRef; 4] = [NONE; 4],        "FireFX": parseAllVetLevelsFXList, "VeterancyFireFX": parsePerVetLevelFXList;
//!         m_dieMuxData: DieMuxData, fields;
//!         "Turret": DozerAIUpdateModuleData::parseTurret;
//!     }
//! }
//! ```
//!
//! - `: Base` is the class above, the field `base`. Its fields are read, saved and reached (`data.m_boredTime`) as if they stood here.
//! - What stands behind `=` is the value of a new one. Without it that is the type's `Default`.
//! - `"Token": function` reads a line of the block into the field. The forms of a parse function are in the crate `ini`. A line of its own, without a field, gives the function the whole struct.
//! - `fields` behind the comma: a struct whose tokens count in this block too, as after `p.add(DieMuxData::getFieldParse(), offsetof(...))`. They are asked last, those of the base first.
//!
//! ```text
//! fields! {
//!     pub struct PhysicsBehavior : UpdateModule, version 2 {
//!         m_yawRate: Real, save;
//!         m_turning: PhysicsTurningType, save(since 2);
//!         m_stateMachine: DozerStateMachine, save(snapshot);
//!         m_science: ScienceType, save(with xferScienceType);
//!         m_lastCollidee: ObjectID, state;
//!         /// By the kind of object, when it is made.
//!         m_isProjectile: bool, derived;
//!     }
//! }
//! ```
//!
//! - `version 2` writes `impl Snapshot`: the version, the base, and then all that is marked `save`, in this order, which is the order of the original's file and has nothing to do with the memory. The type says which
//!   bytes. `since 2`: only files of that version and later have it. `until 2`: only those before it, and nobody asks for it any more. `snapshot`: by its own `xfer`, or `crc` for the light checksum. `with f`: by
//!   `fn(&mut T, &mut dyn Xfer) -> xfer::Result<()>`.
//! - `version 6 (generals 4)`: the first game writes an older one. `save(zero hour)`: it does not have this field, without a word of it in the version.
//! - It also writes `impl State`, the whole state for whoever has parted or comes late, and for the sums: all that is marked `save` or `state`. `state` is what changes in a game and stands in no saved game of
//!   the original. What can be worked out again is `derived`, and its comment says from what. One of the three words stands at each field, or it does not compile.
//! - `state` in the place of `version 2` is for a class that the original does not save at all.
//! - A field that counts steps of the game, or is so much in a step, stands in the table of `xfer/src/rate.rs` too: a game in a room may go on with 30 steps a second in place of 60.
//! - Without either nothing is saved, as for what an INI file says, or the class writes `impl Snapshot` and `impl State` by hand.
//!
//! `in Rules` also writes `impl Rated`: all numbers turned from 30 frames a second into the steps of a game, by what the functions of the table read (crate `ini`, rate.rs).
//!
//! `Debug` comes with it: `{:?}` writes all fields with their names, and judge/rustrules.ts holds them against the same fields in the TypeScript engine, and `X::TOKENS`, the tokens with their fields and
//! functions, against its table.

pub use ini;
pub use xfer;

/// Token, field (empty for the whole struct) and parse function.
pub type Token = (&'static str, &'static str, &'static str);

#[macro_export]
macro_rules! fields {
    ($(#[$meta:meta])* in $cx:ty; $($rest:tt)*) => { $crate::declaration! { [$cx] [] $(#[$meta])* $($rest)* } };
    ($($rest:tt)*) => { $crate::declaration! { [C] [C: ?Sized] $($rest)* } };
}

#[doc(hidden)]
#[macro_export]
macro_rules! declaration {
    (
        [$cx:ty] [$($generic:tt)*]
        $(#[$meta:meta])*
        $vis:vis struct $class:ident $(: $base:ident)? $(, version $version:literal $((generals $generals:literal))?)? $(, state $($isState:ident)?)? {
            $(
                $(#[$fieldmeta:meta])*
                $field:ident : $type:ty $(= $value:expr)?
                $(, save $(($($how:tt)*))?)?
                $(, state $($state:ident)?)?
                $(, derived $($derived:ident)?)?
                $(, fields $($as:ident)?)?
                $(, $($token:literal : $parse:expr),+)?
                ;
            )*
            $( $whole:literal : $wholeparse:expr ; )*
        }
    ) => {
        // What is above lies first, so a reference to a row is one to its base too (crate `world`).
        #[repr(C)]
        $(#[$meta])*
        $vis struct $class {
            $(pub base: $base,)?
            $( $(#[$fieldmeta])* pub $field: $type, )*
        }
        impl Default for $class {
            fn default() -> Self {
                $class {
                    $(base: <$base>::default(),)?
                    $( $field: $crate::value!($($value)?), )*
                }
            }
        }
        impl std::fmt::Debug for $class {
            fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
                f.debug_struct(stringify!($class))
                    $(.field("base", &self.base as &$base))?
                    $(.field(stringify!($field), &self.$field))*
                    .finish()
            }
        }
        $(
            impl std::ops::Deref for $class {
                type Target = $base;
                fn deref(&self) -> &$base {
                    &self.base
                }
            }
            impl std::ops::DerefMut for $class {
                fn deref_mut(&mut self) -> &mut $base {
                    &mut self.base
                }
            }
        )?
        impl $class {
            pub const TOKENS: &'static [$crate::Token] = &[
                $( $( $( ($token, stringify!($field), stringify!($parse)), )+ )? )*
                $( ($whole, "", stringify!($wholeparse)), )*
            ];
        }
        #[allow(unused_variables, unreachable_code)]
        impl<$($generic)*> $crate::ini::Fields<$cx> for $class {
            fn field(&mut self, name: &str, ini: &mut $crate::ini::INI, cx: &mut $cx) -> $crate::ini::Result<bool> {
                $(
                    if <$base as $crate::ini::Fields<$cx>>::field(&mut self.base, name, ini, cx)? {
                        return Ok(true);
                    }
                )?
                match name {
                    $( $( $( $token => $crate::ini::Parse::parse($parse, ini, &mut self.$field, cx)?, )+ )? )*
                    $( $whole => $crate::ini::Parse::parse($wholeparse, ini, self, cx)?, )*
                    _ => {
                        $( $crate::also!([$(, fields $($as)?)?] self.$field, name, ini, cx); )*
                        return Ok(false);
                    }
                }
                Ok(true)
            }
        }
        $crate::rated! { [$($generic)*] $class [$($base)?] $( [$(, fields $($as)?)?] $field [$($(stringify!($parse), " ",)+)?]; )* }
        $crate::snapshot! { [$($version $($generals)?)?] $class [$($base)?] $( [$(, save $(($($how)*))?)?] $field; )* }
        $crate::state! {
            [$(version $version)? $(state $($isState)?)?] $class [$($base)?] $( [$(save $(($($how)*))?)? $(state $($state)?)? $(derived $($derived)?)?] $field; )*
        }
    };
}

#[doc(hidden)]
#[macro_export]
macro_rules! value {
    () => {
        Default::default()
    };
    ($value:expr) => {
        $value
    };
    ($version:literal $generals:literal) => {
        $generals
    };
}

#[doc(hidden)]
#[macro_export]
macro_rules! also {
    ([] $($rest:tt)*) => {};
    ([, fields] $field:expr, $name:ident, $ini:ident, $cx:ident) => {
        if $crate::ini::Fields::field(&mut $field, $name, $ini, $cx)? {
            return Ok(true);
        }
    };
}

/// Only for what an INI file says: `in Rules`.
#[doc(hidden)]
#[macro_export]
macro_rules! rated {
    ([] $class:ident [$($base:ident)?] $( [$($as:tt)*] $field:ident [$($parse:tt)*]; )*) => {
        impl $crate::ini::Rated for $class {
            #[allow(unused_variables, unused_imports)]
            fn rate(&mut self, steps: u32, _: &str) {
                use $crate::ini::Unrated as _;
                $( <$base as $crate::ini::Rated>::rate(&mut self.base, steps, ""); )?
                $( $crate::ini::Field(&mut self.$field).rate(steps, concat!($($parse)*)); )*
            }
        }
    };
    ($($other:tt)*) => {};
}

#[doc(hidden)]
#[macro_export]
macro_rules! snapshot {
    ([] $($rest:tt)*) => {};
    ([$version:literal $($generals:literal)?] $class:ident [$($base:ident)?] $( [$($save:tt)*] $field:ident; )*) => {
        impl $crate::xfer::Snapshot for $class {
            fn xfer(&mut self, xfer: &mut dyn $crate::xfer::Xfer) -> $crate::xfer::Result<()> {
                #[allow(unused_variables)]
                let version = $crate::xfer::xferVersion(xfer, $crate::xfer::ofGame($version, $crate::value!($version $($generals)?)))?;
                $( <$base as $crate::xfer::Snapshot>::xfer(&mut self.base, xfer)?; )?
                $( $crate::save!([$($save)*] $class self.$field, $field, version, xfer); )*
                Ok(())
            }
        }
    };
}

#[doc(hidden)]
#[macro_export]
macro_rules! save {
    ([] $($rest:tt)*) => {};
    ([, save] $class:ident $value:expr, $field:ident, $version:ident, $xfer:ident) => {
        $xfer.at(stringify!($class), stringify!($field));
        $crate::xfer::Saved::xfer(&mut $value, $xfer)?;
    };
    ([, save(since $since:literal)] $class:ident $value:expr, $field:ident, $version:ident, $xfer:ident) => {
        if $version >= $since {
            $crate::save!([, save] $class $value, $field, $version, $xfer);
        }
    };
    ([, save(until $until:literal)] $class:ident $value:expr, $field:ident, $version:ident, $xfer:ident) => {
        if $version < $until {
            $crate::save!([, save] $class $value, $field, $version, $xfer);
        }
    };
    ([, save(zero hour)] $class:ident $value:expr, $field:ident, $version:ident, $xfer:ident) => {
        if $crate::xfer::ofGame(1, 0) == 1 {
            $crate::save!([, save] $class $value, $field, $version, $xfer);
        }
    };
    ([, save(snapshot)] $class:ident $value:expr, $field:ident, $version:ident, $xfer:ident) => {
        $xfer.xferSnapshot(&mut $value)?;
    };
    ([, save(with $with:path)] $class:ident $value:expr, $field:ident, $version:ident, $xfer:ident) => {
        $xfer.at(stringify!($class), stringify!($field));
        $with(&mut $value, $xfer)?;
    };
}

#[doc(hidden)]
#[macro_export]
macro_rules! state {
    ([] $class:ident [$($base:ident)?] $( [] $field:ident; )*) => {};
    ([$($some:tt)+] $class:ident [$($base:ident)?] $( [$($word:tt)*] $field:ident; )*) => {
        impl $crate::xfer::State for $class {
            fn put(&self, to: &mut Vec<u8>) {
                $( <$base as $crate::xfer::State>::put(&self.base, to); )?
                $( $crate::one!([$($word)*] $class $field, $crate::xfer::State::put(&self.$field, to)); )*
            }
            fn put_share(&self, share: usize, of: usize, to: &mut Vec<u8>) {
                $( <$base as $crate::xfer::State>::put_share(&self.base, share, of, to); )?
                $( $crate::one!([$($word)*] $class $field, $crate::xfer::State::put_share(&self.$field, share, of, to)); )*
            }
            fn show(&self, to: &mut Vec<u8>, names: &mut $crate::xfer::Names) {
                $( <$base as $crate::xfer::State>::show(&self.base, to, names); )?
                $( $crate::one!([$($word)*] $class $field, names.field(stringify!($field), &self.$field, to)); )*
            }
            fn take(&mut self, from: &mut &[u8]) -> $crate::xfer::Result<()> {
                $( <$base as $crate::xfer::State>::take(&mut self.base, from)?; )?
                $( $crate::one!([$($word)*] $class $field, $crate::xfer::State::take(&mut self.$field, from)?); )*
                Ok(())
            }
            #[allow(unused_variables)]
            fn retime(&mut self, _: $crate::xfer::Unit, to: $crate::xfer::Retime) {
                $( <$base as $crate::xfer::State>::retime(&mut self.base, $crate::xfer::Unit::Nothing, to); )?
                $( $crate::one!([$($word)*] $class $field, {
                    const UNIT: $crate::xfer::Unit = $crate::xfer::unitOf(stringify!($class), stringify!($field));
                    $crate::xfer::State::retime(&mut self.$field, UNIT, to)
                }); )*
            }
        }
    };
}

#[doc(hidden)]
#[macro_export]
macro_rules! one {
    ([] $class:ident $field:ident, $do:expr) => {
        compile_error!(concat!(stringify!($class), "::", stringify!($field), " has to say `save`, `state` or `derived`"))
    };
    ([derived] $class:ident $field:ident, $do:expr) => {};
    ([save(until $until:literal)] $class:ident $field:ident, $do:expr) => {};
    ([$($word:tt)+] $class:ident $field:ident, $do:expr) => {
        $do
    };
}
