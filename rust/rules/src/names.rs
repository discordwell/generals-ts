//! References to templates whose stores are not here yet, so that modules can have them. Each goes from here when its store comes.

use crate::*;
use xfer::{Pointed, Saved, Xfer};

macro_rules! later {
    ($($T:ident $R:ident),*) => {$(
        #[derive(Clone, Default, Debug)]
        pub struct $T;
        pub type $R = Ref<$T>;
    )*};
}
later!(UpgradeTemplate UpgradeTemplateRef, ParticleSystemTemplate ParticleSystemTemplateRef, CommandButton CommandButtonRef, ArmorTemplateSet ArmorTemplateSetRef);
later!(DamageFX DamageFXRef, ObjectCreationList ObjectCreationListRef, FXList FXListRef, PolygonTrigger PolygonTriggerRef, AttackPriorityInfo AttackPriorityInfoRef);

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
named!(ThingTemplate WeaponTemplate UpgradeTemplate LocomotorTemplate ParticleSystemTemplate CommandButton PolygonTrigger AttackPriorityInfo);

impl<T: Named> Saved for Ref<T> {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let mut at = self.is_some().then(|| self.index() as u32);
        xfer.xferPointer(T::POINTED, &mut at)?;
        *self = at.map_or(Ref::NONE, |at| Ref::new(at as usize));
        Ok(())
    }
}
