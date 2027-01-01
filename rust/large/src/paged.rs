//! A number for each of very many, of which only a few that lie near each other have another one than all the rest: what a search has reached of a map.

const PAGE: usize = 64;

pub struct Paged<T> {
    /// Where the page of each PAGE numbers lies. Those of which nobody has written anything share the first one.
    pages: Box<[u16]>,
    data: Vec<T>,
    none: T,
}
impl<T: Copy> Paged<T> {
    pub fn new(count: usize, none: T) -> Paged<T> {
        assert!(count <= PAGE * u16::MAX as usize);
        Paged { pages: vec![0; count.div_ceil(PAGE)].into(), data: vec![none; PAGE], none }
    }
    #[inline(always)]
    pub fn get(&self, at: u32) -> T {
        self.data[self.pages[at as usize / PAGE] as usize * PAGE + at as usize % PAGE]
    }
    #[inline(always)]
    pub fn set(&mut self, at: u32, it: T) {
        let page = &mut self.pages[at as usize / PAGE];
        if *page == 0 {
            *page = (self.data.len() / PAGE) as u16;
            self.data.resize(self.data.len() + PAGE, self.none)
        }
        self.data[*page as usize * PAGE + at as usize % PAGE] = it
    }
    /// How much room it takes
    pub fn room(&self) -> usize {
        self.data.len()
    }
}
