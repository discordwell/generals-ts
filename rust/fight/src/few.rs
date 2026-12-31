//! A list that is mostly short: the first `N` lie where it is made, and what comes after them, in a crowd, elsewhere.

use std::mem::MaybeUninit;

pub struct Few<T: Copy, const N: usize> {
    n: usize,
    first: [MaybeUninit<T>; N],
    many: Vec<T>,
}
impl<T: Copy, const N: usize> Few<T, N> {
    #[inline(always)]
    pub fn new() -> Self {
        Few { n: 0, first: [MaybeUninit::uninit(); N], many: Vec::new() }
    }
    #[inline(always)]
    pub fn push(&mut self, t: T) {
        if self.n < N {
            self.first[self.n].write(t);
            self.n += 1
        } else {
            self.spill(t)
        }
    }
    #[cold]
    fn spill(&mut self, t: T) {
        if self.many.is_empty() {
            self.many = self.all().to_vec()
        }
        self.many.push(t)
    }
    #[inline(always)]
    pub fn all(&self) -> &[T] {
        // SAFETY: the first n were written. To clear all of them for everybody who looks around took a tenth of the frame.
        if self.many.is_empty() { unsafe { std::slice::from_raw_parts(self.first.as_ptr().cast(), self.n) } } else { &self.many }
    }
    #[inline(always)]
    pub fn all_mut(&mut self) -> &mut [T] {
        // SAFETY: as above.
        if self.many.is_empty() { unsafe { std::slice::from_raw_parts_mut(self.first.as_mut_ptr().cast(), self.n) } } else { &mut self.many }
    }
}
impl<T: Copy, const N: usize> Default for Few<T, N> {
    fn default() -> Self {
        Self::new()
    }
}
