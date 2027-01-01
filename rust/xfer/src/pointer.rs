//! What is a pointer in the C++ and a reference here: in a file it is a name or an ID. `Xfer::xferPointer` turns one into the other; the crate `saves` has the one that knows how.

use crate::*;

/// What a pointer goes to.
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Debug)]
pub enum Pointed {
    /// By its ObjectID
    Object,
    /// By its TeamID
    Team,
    // By their names:
    ThingTemplate,
    WeaponTemplate,
    UpgradeTemplate,
    LocomotorTemplate,
    ParticleSystemTemplate,
    CommandButton,
    PolygonTrigger,
    Waypoint,
    AttackPriorityInfo,
}

/// A reference that a saved game has. In an `Option`, `None` is NULL.
pub trait Pointer: Copy {
    const POINTED: Pointed;
    fn number(self) -> u32;
    fn ofNumber(number: u32) -> Option<Self>;
}
impl<T: Pointer> Saved for Option<T> {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
        let mut at = self.map(T::number);
        xfer.xferPointer(T::POINTED, &mut at)?;
        *self = at.and_then(T::ofNumber);
        Ok(())
    }
}

/// How a list says how long it is.
pub trait Count: Saved + Copy + Default {
    fn of(length: usize) -> Self;
    fn count(self) -> usize;
}
macro_rules! counts {
    ($($t:ty),*) => {$(
        impl Count for $t {
            fn of(length: usize) -> Self {
                length as $t
            }
            fn count(self) -> usize {
                self as usize
            }
        }
    )*};
}
counts!(u8, u16, u32, i32);

/// A list behind the number of its elements: `save(with xfer::counted::<u16, _>)`. What a loaded one has had before is gone.
pub fn counted<N: Count, T: Saved + Default>(list: &mut Vec<T>, xfer: &mut dyn Xfer) -> Result<()> {
    let mut count = N::of(list.len());
    count.xfer(xfer)?;
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        list.clear();
        for _ in 0..count.count() {
            let mut element = T::default();
            element.xfer(xfer)?;
            list.push(element)
        }
        return Ok(());
    }
    // A count that has gone round says less than there is, in the C++ too, and all are written.
    list.iter_mut().try_for_each(|element| element.xfer(xfer))
}
/// The same for a list of the C++ where each one that is read goes to the front: it comes back turned around.
pub fn countedBackwards<N: Count, T: Saved + Default>(list: &mut Vec<T>, xfer: &mut dyn Xfer) -> Result<()> {
    counted::<N, T>(list, xfer)?;
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        list.reverse()
    }
    Ok(())
}
/// A list that is there already: it gets the length of the file's, and who is in it keeps what the file does not have.
pub fn resized<N: Count, T: Saved + Default>(list: &mut Vec<T>, xfer: &mut dyn Xfer) -> Result<()> {
    let mut count = N::of(list.len());
    count.xfer(xfer)?;
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        list.truncate(count.count());
        list.iter_mut().try_for_each(|element| element.xfer(xfer))?;
        // One by one: a count promises more than a file may have.
        for _ in list.len()..count.count() {
            let mut element = T::default();
            element.xfer(xfer)?;
            list.push(element)
        }
        return Ok(());
    }
    list.iter_mut().try_for_each(|element| element.xfer(xfer))
}
/// An array, element by element.
pub fn each<T: Saved, const M: usize>(all: &mut [T; M], xfer: &mut dyn Xfer) -> Result<()> {
    all.iter_mut().try_for_each(|element| element.xfer(xfer))
}
/// The same behind its length, which has to be this one.
pub fn fixed<N: Count, T: Saved, const M: usize>(all: &mut [T; M], xfer: &mut dyn Xfer) -> Result<()> {
    let mut count = N::of(M);
    count.xfer(xfer)?;
    if count.count() != M {
        return Err(Error("SC_INVALID_DATA"));
    }
    each(all, xfer)
}
/// Something that may not be there: a word for it, and then itself.
pub fn present<T: Snapshot + Default>(it: &mut Option<T>, xfer: &mut dyn Xfer) -> Result<()> {
    let mut isPresent = it.is_some();
    isPresent.xfer(xfer)?;
    if !isPresent {
        *it = None;
        return Ok(());
    }
    xfer.xferSnapshot(it.get_or_insert_default())
}
/// A table, all in one piece.
pub fn pieces<T: Plain, const N: usize, const M: usize>(all: &mut [[T; N]; M], xfer: &mut dyn Xfer) -> Result<()> {
    piece(all.as_flattened_mut(), xfer)
}

/// A map in the same way, in the order of its keys.
pub fn countedMap<N: Count, K: Saved + Default + Ord + Copy, V: Saved + Default>(
    map: &mut std::collections::BTreeMap<K, V>,
    xfer: &mut dyn Xfer,
) -> Result<()> {
    let mut count = N::of(map.len());
    count.xfer(xfer)?;
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        map.clear();
        for _ in 0..count.count() {
            let mut entry = (K::default(), V::default());
            entry.0.xfer(xfer)?;
            entry.1.xfer(xfer)?;
            map.insert(entry.0, entry.1);
        }
        return Ok(());
    }
    map.iter_mut().try_for_each(|(key, value)| {
        let mut key = *key;
        key.xfer(xfer)?;
        value.xfer(xfer)
    })
}
/// A struct inside of a class, field by field and without a version: `saved_fields!(RunwayInfo { m_inUseBy m_wasInLine })`.
#[macro_export]
macro_rules! saved_fields {
    ($($t:ident { $($field:ident)* })*) => {$(
        impl $crate::Saved for $t {
            fn xfer(&mut self, xfer: &mut dyn $crate::Xfer) -> $crate::Result<()> {
                $(xfer.at(stringify!($t), stringify!($field));
                $crate::Saved::xfer(&mut self.$field, xfer)?;)*
                Ok(())
            }
        }
    )*};
}
