use crate::{INI, Result};

/// The function for a kind of block, entered in theTypeTable.
pub type INIBlockParse<C> = fn(&mut INI, &mut C) -> Result<()>;

/// What stands in a block, and where it goes. The macro `fields!` writes it from the declaration of the struct.
pub trait Fields<C: ?Sized> {
    /// Reads the rest of the line into the field of this name. False when there is none.
    fn field(&mut self, name: &str, ini: &mut INI, cx: &mut C) -> Result<bool>;
}

/// A parse function, whichever of its four forms it has. `How` tells them apart.
pub trait Parse<T, C: ?Sized, How> {
    fn parse(self, ini: &mut INI, store: &mut T, cx: &mut C) -> Result<()>;
}

pub struct Gives;
impl<T, C: ?Sized, F: FnOnce(&mut INI) -> Result<T>> Parse<T, C, Gives> for F {
    fn parse(self, ini: &mut INI, store: &mut T, _: &mut C) -> Result<()> {
        *store = self(ini)?;
        Ok(())
    }
}
pub struct Changes;
impl<T, C: ?Sized, F: FnOnce(&mut INI, &mut T) -> Result<()>> Parse<T, C, Changes> for F {
    fn parse(self, ini: &mut INI, store: &mut T, _: &mut C) -> Result<()> {
        self(ini, store)
    }
}
pub struct LooksUp;
impl<T, C: ?Sized, F: FnOnce(&mut INI, &mut C) -> Result<T>> Parse<T, C, LooksUp> for F {
    fn parse(self, ini: &mut INI, store: &mut T, cx: &mut C) -> Result<()> {
        *store = self(ini, cx)?;
        Ok(())
    }
}
pub struct ChangesAndLooksUp;
impl<T, C: ?Sized, F: FnOnce(&mut INI, &mut T, &mut C) -> Result<()>> Parse<T, C, ChangesAndLooksUp> for F {
    fn parse(self, ini: &mut INI, store: &mut T, cx: &mut C) -> Result<()> {
        self(ini, store, cx)
    }
}
