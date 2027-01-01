//! What the page knows of what the one who sits there sees.

/// The page has heard nothing of this cell yet.
const NOT_TOLD: u8 = u8::MAX;

#[derive(Default)]
pub struct Fog {
    /// The player who sits at the page, or who watches there. Only what he sees of the map is told.
    pub seat: u8,
    /// Which part of the map is the whole of it, and so where its cells lie
    border: u32,
    /// Of each cell: whether he looks at it (1) and knows it (2)
    cells: Vec<u8>,
}

impl Fog {
    /// From now on this player sits at the page. True: another one than before, so all cells have to be looked at once more.
    pub fn sit(&mut self, player: u8) -> bool {
        let isOther = std::mem::replace(&mut self.seat, player) != player;
        if isOther {
            self.cells.clear()
        }
        isOther
    }
    /// Behind a new border each cell has another number, and the page begins with none that is known.
    pub fn within(&mut self, border: u32) {
        if std::mem::replace(&mut self.border, border) != border {
            self.cells.clear()
        }
    }
    /// The word for the page when he sees this cell otherwise than it knows: its number, above it a bit for whether he looks at it, and one for whether he knows it.
    pub fn tells(&mut self, cell: usize, isLookedAt: bool, isKnown: bool) -> Option<u32> {
        let now = isLookedAt as u8 | (isKnown as u8) << 1;
        if self.cells.len() <= cell {
            self.cells.resize(cell + 1, NOT_TOLD)
        }
        (std::mem::replace(&mut self.cells[cell], now) != now).then_some(cell as u32 | (now as u32) << 30)
    }
}
