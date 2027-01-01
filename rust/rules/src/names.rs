//! Templates of which only the names are here yet, so that others can refer to them. Each goes from here when its file comes.

use crate::*;
use ini::Fields;
use xfer::{Pointed, Saved, Xfer};

/// `later!(FXList FXListRef TheFXListStore findFXList parseFXList {})`: a template of which there is only the name, and what stands in the braces, its reference, its store and how it is looked up.
macro_rules! later {
    ($($T:ident $R:ident $find:ident $parse:ident $store:ident { $($(#[$about:meta])* $more:ident: $Kind:ty)? };)*) => {$(
        #[derive(Clone, Default, Debug)]
        pub struct $T {
            pub m_name: AsciiString,
            $($(#[$about])* pub $more: $Kind,)?
        }
        pub type $R = Ref<$T>;
        impl Rules {
            pub fn $find(&mut self, name: &[u8]) -> $R {
                if isNone(name) { Ref::NONE } else { self.$store.find(self.TheNameKeyGenerator.nameToKey(name)) }
            }
        }
        impl Overridables<$T> {
            /// Keeps the name of the block. Its lines are gone over.
            pub fn nameOf(ini: &mut INI, rules: &mut Rules) -> Result<()> {
                let name = ini.getNextTokenOrNull();
                Self::named(ini, rules, name);
                Ok(())
            }
            fn named(ini: &INI, rules: &mut Rules, name: Option<&[u8]>) {
                // Within another block such a word stands alone, or has a = behind it.
                if let Some(name) = name
                    && !ini.getLine().contains(&b'=')
                {
                    let key = rules.TheNameKeyGenerator.nameToKey(name);
                    if rules.$store.find(key).is_none() {
                        rules.$store.put(key, $T { m_name: name.into(), $($more: <$Kind>::default())? }, ini.getLoadType() == INILoadType::INI_LOAD_CREATE_OVERRIDES);
                    }
                }
            }
        }
        pub fn $parse(ini: &mut INI, rules: &mut Rules) -> Result<$R> {
            Ok(rules.$find(ini.getNextToken()?))
        }
    )*};
}
later! {
    FXList FXListRef findFXList parseFXList TheFXListStore {
        /// One hears something of it, and that carries farther than the picture.
        m_hasSound: bool
    };
    ParticleSystemTemplate ParticleSystemTemplateRef findParticleSystemTemplate parseParticleSystemTemplate TheParticleSystemManager {
        /// So many of the original's frames it brings forth something, or 0 for as long as there is what it is on
        m_systemLifetime: u32
    };
}
impl Overridables<FXList> {
    /// `Sound` alone in a line, as it stands in the block of an effect, which is gone over line by line: it belongs to the one that was begun last.
    pub fn hasSound(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        if ini.getNextTokenOrNull().is_none()
            && let Some(last) = rules.TheFXListStore.iter_mut().last()
        {
            last.m_hasSound = true
        }
        Ok(())
    }
}
impl Overridables<ParticleSystemTemplate> {
    /// A block of ParticleSystem.ini: its name, and how long it goes on. All else of it only the picture has to know.
    pub fn parseParticleSystemDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name = ini.getNextTokenOrNull();
        Self::named(ini, rules, name);
        // Alone it stands in the block of an effect, and has lines of its own.
        let Some(at) = name.filter(|_| !ini.getLine().contains(&b'=')).map(|name| rules.findParticleSystemTemplate(name)).filter(|at| at.is_some()) else {
            return Ok(());
        };
        ini.initFromINI(&mut Lifetime(at), rules)
    }
}
struct Lifetime(ParticleSystemTemplateRef);
impl Fields<Rules> for Lifetime {
    fn field(&mut self, name: &str, ini: &mut INI, rules: &mut Rules) -> Result<bool> {
        if name.eq_ignore_ascii_case("SystemLifetime") {
            rules.TheParticleSystemManager[self.0].m_systemLifetime = INI::scanUnsignedInt(ini.getNextToken()?)?
        }
        Ok(true)
    }
}
/// Those of a map, which have no block in an INI file.
#[derive(Clone, Default, Debug)]
pub struct PolygonTrigger;
pub type PolygonTriggerRef = Ref<PolygonTrigger>;
#[derive(Clone, Default, Debug)]
pub struct Waypoint;
pub type WaypointRef = Ref<Waypoint>;
#[derive(Clone, Default, Debug)]
pub struct AttackPriorityInfo;
pub type AttackPriorityInfoRef = Ref<AttackPriorityInfo>;

/// Templates that a saved game names.
pub trait Named {
    const POINTED: Pointed;
}
macro_rules! named {
    ($($T:ident)*) => {$(
        impl Named for $T {
            const POINTED: Pointed = Pointed::$T;
        }
    )*};
}
named!(ThingTemplate WeaponTemplate UpgradeTemplate LocomotorTemplate ParticleSystemTemplate CommandButton PolygonTrigger Waypoint AttackPriorityInfo);

impl<T: Named> Saved for Ref<T> {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let mut at = self.is_some().then(|| self.index() as u32);
        xfer.xferPointer(T::POINTED, &mut at)?;
        *self = at.map_or(Ref::NONE, |at| Ref::new(at as usize));
        Ok(())
    }
}
