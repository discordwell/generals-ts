//! Several slices of the same length that are cut at the same rows.

use std::marker::PhantomData;

/// # Safety
/// `part` must give out no row twice when it is called with ranges that do not overlap.
pub unsafe trait Columns {
    type Whole: Sync;
    type Part;
    fn rows(&self) -> usize;
    fn whole(self) -> Self::Whole;
    /// # Safety
    /// `first + count` is within the rows, no two parts that live at the same time overlap, and what `whole` was made of is still borrowed.
    unsafe fn part(whole: &Self::Whole, first: usize, count: usize) -> Self::Part;
}

pub struct Changed<'a, T>(*mut T, PhantomData<&'a mut [T]>);
// SAFETY: it stands for a `&mut [T]` whose rows go to one thread each.
unsafe impl<T: Send> Sync for Changed<'_, T> {}

// SAFETY: ranges that do not overlap are rows that do not.
unsafe impl<'a, T: Send> Columns for &'a mut [T] {
    type Whole = Changed<'a, T>;
    type Part = &'a mut [T];
    fn rows(&self) -> usize {
        self.len()
    }
    fn whole(self) -> Self::Whole {
        Changed(self.as_mut_ptr(), PhantomData)
    }
    unsafe fn part(whole: &Self::Whole, first: usize, count: usize) -> Self::Part {
        // SAFETY: as the caller promises.
        unsafe { std::slice::from_raw_parts_mut(whole.0.add(first), count) }
    }
}

// SAFETY: what is only read may be given out as often as one likes.
unsafe impl<'a, T: Sync> Columns for &'a [T] {
    type Whole = &'a [T];
    type Part = &'a [T];
    fn rows(&self) -> usize {
        self.len()
    }
    fn whole(self) -> Self::Whole {
        self
    }
    unsafe fn part(whole: &Self::Whole, first: usize, count: usize) -> Self::Part {
        &whole[first..first + count]
    }
}

macro_rules! columns {
    ($($name:ident $at:tt),+) => {
        // SAFETY: each column keeps the promise by itself.
        unsafe impl<$($name: Columns),+> Columns for ($($name,)+) {
            type Whole = ($($name::Whole,)+);
            type Part = ($($name::Part,)+);
            fn rows(&self) -> usize {
                $(assert_eq!(self.$at.rows(), self.0.rows(), "columns of different length");)+
                self.0.rows()
            }
            fn whole(self) -> Self::Whole {
                ($(self.$at.whole(),)+)
            }
            unsafe fn part(whole: &Self::Whole, first: usize, count: usize) -> Self::Part {
                // SAFETY: as the caller promises.
                unsafe { ($($name::part(&whole.$at, first, count),)+) }
            }
        }
    };
}
columns!(A 0);
columns!(A 0, B 1);
columns!(A 0, B 1, C 2);
columns!(A 0, B 1, C 2, D 3);
columns!(A 0, B 1, C 2, D 3, E 4);
columns!(A 0, B 1, C 2, D 3, E 4, F 5);
columns!(A 0, B 1, C 2, D 3, E 4, F 5, G 6);
columns!(A 0, B 1, C 2, D 3, E 4, F 5, G 6, H 7);
