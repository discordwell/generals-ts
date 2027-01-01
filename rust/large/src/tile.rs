//! What a tile of the ground knows of its gates: the direction and the cost from every cell to each of them.

use crate::ground::{Ground, OPEN_GATES, PADDED, Padded, STEP_DIAGONAL, STEP_STRAIGHT, STEP_X, STEP_Y, Shape, TILE, TILE_CELLS};
use std::collections::{BTreeMap, btree_map::Entry};
use std::sync::{Arc, LazyLock, OnceLock, PoisonError, RwLock};

/// Instead of a step: here is the gate, and from here no way leads to it.
pub const HERE: u8 = 8;
const NO_WAY: u8 = 0xff;
pub const FAR: u16 = 0xffff;
const OPPOSITE: [u8; 8] = [1, 0, 3, 2, 7, 6, 5, 4];
/// More than one step can cost
const RING: usize = 256;

#[derive(Clone)]
pub enum Fields {
    /// Nobody has looked at it yet.
    Unknown,
    /// Without a gate
    Closed,
    /// In the open, as most are
    Open,
    Own(Arc<TileFields>),
}
static OPEN: LazyLock<TileFields> = LazyLock::new(|| {
    let mut padded = [0; _];
    for x in 1..=TILE as usize {
        padded[x * PADDED + 1..][..TILE as usize].fill(1)
    }
    let fields = TileFields::new(OPEN_GATES.to_vec(), &padded);
    fields.fill(&padded);
    fields
});
static CLOSED: LazyLock<TileFields> = LazyLock::new(|| {
    let fields = TileFields::new(Vec::new(), &[0; _]);
    fields.fill(&[0; _]);
    fields
});
impl Fields {
    #[inline(always)]
    pub fn get(&self) -> &TileFields {
        match self {
            Fields::Own(fields) => fields,
            Fields::Open => &OPEN,
            _ => &CLOSED,
        }
    }
    pub fn isSame(&self, other: &Fields) -> bool {
        match (self, other) {
            (Fields::Own(mine), Fields::Own(his)) => Arc::ptr_eq(mine, his),
            _ => std::mem::discriminant(self) == std::mem::discriminant(other),
        }
    }
}

/// To most kinds of movers a tile looks as it does to some other kind: then they have one together. By a sum of its cells and gates.
#[derive(Default)]
pub struct Known {
    all: RwLock<BTreeMap<u64, Vec<(Padded, Arc<TileFields>)>>>,
    /// Where `forget` goes on
    next: u64,
}
impl Known {
    pub fn fields(&self, gate: Vec<u8>, padded: &Padded) -> Arc<TileFields> {
        let key = xfer::sum(padded) ^ xfer::sum(&gate).rotate_left(17);
        let isSame = |(cells, fields): &&(Padded, Arc<TileFields>)| cells == padded && fields.gate == gate;
        if let Some((_, fields)) = self.all.read().unwrap_or_else(PoisonError::into_inner).get(&key).and_then(|all| all.iter().find(isSame)) {
            return fields.clone();
        }
        let fields = Arc::new(TileFields::new(gate, padded));
        self.all.write().unwrap_or_else(PoisonError::into_inner).entry(key).or_default().push((*padded, fields.clone()));
        fields
    }
    pub fn room(&self) -> [(&'static str, usize); 2] {
        let all = self.all.read().unwrap_or_else(PoisonError::into_inner);
        let of = |it: &(Padded, Arc<TileFields>)| (size_of_val(it) + size_of::<TileFields>() + 128, it.1.ways.get().map_or(0, |ways| ways.step.len() * 3));
        let sums = all.values().flatten().map(of).fold((0, 0), |sum, it| (sum.0 + it.0, sum.1 + it.1));
        [("tiles", sums.0), ("fields of tiles", sums.1)]
    }
    /// While nobody else is at work. Each house makes new ones of those around it, and nobody asks for the old ones again. To look at all of them at once took up to a tenth of a second, so each time some have their turn.
    pub fn forget(&mut self) {
        const AT_ONCE: usize = 300;
        let all = self.all.get_mut().unwrap_or_else(PoisonError::into_inner);
        let keys: Vec<u64> = all.range(self.next..).take(AT_ONCE).map(|(key, _)| *key).collect();
        self.next = if keys.len() < AT_ONCE { 0 } else { keys[AT_ONCE - 1].wrapping_add(1) };
        for key in keys {
            if let Entry::Occupied(mut same) = all.entry(key) {
                same.get_mut().retain(|(_, fields)| Arc::strong_count(fields) > 1);
                if same.get().is_empty() {
                    same.remove();
                }
            }
        }
    }
}

/// Of slot s the numbers stand from s << 8 on, and a cell of the tile is x << 4 | y. They are worked out when somebody asks for them: most tiles of a large map never see anybody.
pub struct TileFields {
    /// The place of each gate
    pub gate: Vec<u8>,
    /// For each gate the first one from which a way inside of the tile leads to it, perhaps itself
    pub part: Vec<u8>,
    between: OnceLock<Box<[u16]>>,
    ways: OnceLock<Ways>,
}
pub struct Ways {
    /// The step that leads from a cell to the gate, HERE or NO_WAY
    pub step: Box<[u8]>,
    /// What the way from a cell to the gate costs, or FAR
    pub cost: Box<[u16]>,
}
/// On a map with more tiles than this only those keep their steps through which somebody has gone, and not all that a search has met: 6,000 bytes for each tile and each kind of mover are a gigabyte on 1,800 by 1,800 cells.
const KEPT_TILES: usize = 2500;

impl TileFields {
    pub fn new(gate: Vec<u8>, padded: &Padded) -> TileFields {
        TileFields { part: partsOf(&gate, padded), gate, between: OnceLock::new(), ways: OnceLock::new() }
    }
    fn fill(&self, padded: &Padded) -> &Ways {
        self.ways.get_or_init(|| flowInto(&self.gate, padded))
    }
    fn betweenOf(&self, cost: &[u16]) -> Box<[u16]> {
        (0..self.gate.len()).flat_map(|slot| self.gate.iter().map(move |from| cost[slot << 8 | *from as usize])).collect()
    }
}
impl Ground {
    /// The cells of a tile are as they were when its gates were counted: when they change it gets other fields.
    #[inline]
    pub fn ways(&self, tile: u32) -> &Ways {
        let fields = self.fields(tile);
        fields.ways.get().unwrap_or_else(|| fields.fill(&self.pad(tile)))
    }
    /// Is there nothing of this tile that somebody would have to wait for?
    pub fn isReady(&self, tile: u32) -> bool {
        self.fields(tile).between.get().is_some()
    }
    /// From gate to gate: to slot s from slot t at s * (number of gates) + t
    #[inline]
    pub fn between(&self, shape: &Shape, tile: u32) -> &[u16] {
        let fields = self.fields(tile);
        fields.between.get_or_init(|| {
            if shape.tileCount() <= KEPT_TILES || fields.ways.get().is_some() {
                fields.betweenOf(&self.ways(tile).cost)
            } else {
                fields.betweenOf(&flowInto(&fields.gate, &self.pad(tile)).cost)
            }
        })
    }
}

/// Which gates of the tile hang together. A step across needs both cells beside it open, so the straight steps alone say it.
fn partsOf(gate: &[u8], padded: &Padded) -> Vec<u8> {
    const COUNT: usize = TILE as usize;
    // One bit for each cell, one number for each x
    let open: [u32; COUNT] = std::array::from_fn(|x| (0..COUNT).map(|y| ((padded[(x + 1) * PADDED + y + 1] != 0) as u32) << y).sum());
    let mut part = vec![NO_WAY; gate.len()];
    for slot in 0..gate.len() {
        if part[slot] != NO_WAY {
            continue;
        }
        let mut reached = [0u32; COUNT];
        reached[(gate[slot] >> 4) as usize] = 1 << (gate[slot] & 15);
        loop {
            let before = reached;
            // Up and down the rows in turn
            for x in (0..COUNT).chain((0..COUNT).rev()) {
                let beside = if x > 0 { reached[x - 1] } else { 0 } | if x + 1 < COUNT { reached[x + 1] } else { 0 };
                let mut row = (reached[x] | beside) & open[x];
                loop {
                    let wider = (row | row << 1 | row >> 1) & open[x];
                    if wider == row {
                        break;
                    }
                    row = wider
                }
                reached[x] = row
            }
            if reached == before {
                break;
            }
        }
        for other in slot..gate.len() {
            if reached[(gate[other] >> 4) as usize] >> (gate[other] & 15) & 1 != 0 {
                part[other] = slot as u8
            }
        }
    }
    part
}

fn flowInto(gate: &[u8], padded: &Padded) -> Ways {
    let mut ways = Ways { step: vec![NO_WAY; gate.len() * TILE_CELLS].into(), cost: vec![FAR; gate.len() * TILE_CELLS].into() };
    for (slot, gate) in gate.iter().enumerate() {
        let here = slot * TILE_CELLS..(slot + 1) * TILE_CELLS;
        flow(*gate, padded, &mut ways.step[here.clone()], &mut ways.cost[here])
    }
    ways
}
/// The ways from all cells of the tile to one of them
fn flow(gate: u8, padded: &Padded, step: &mut [u8], cost: &mut [u16]) {
    const NONE: u16 = u16::MAX;
    let steps: [i32; 8] = std::array::from_fn(|i| STEP_X[i] * PADDED as i32 + STEP_Y[i]);
    let mut best = [FAR as u32; PADDED * PADDED];
    // A queue with a list for each cost. It holds a cell again each time that a cheaper way to it is found.
    let mut first = [NONE; RING];
    let mut entries: Vec<(u16, u16)> = Vec::with_capacity(2 * TILE_CELLS);
    let mut waiting = 0;
    let push = |first: &mut [u16; RING], entries: &mut Vec<(u16, u16)>, cell: usize, cost: u32| {
        let list = &mut first[cost as usize % RING];
        entries.push((cell as u16, std::mem::replace(list, entries.len() as u16)))
    };
    let start = ((gate >> 4) as usize + 1) * PADDED + (gate & 15) as usize + 1;
    best[start] = 0;
    (step[gate as usize], cost[gate as usize]) = (HERE, 0);
    push(&mut first, &mut entries, start, 0);
    waiting += 1;
    let mut now = 0;
    while waiting > 0 {
        while first[now as usize % RING] != NONE {
            let (cell, next) = entries[first[now as usize % RING] as usize];
            first[now as usize % RING] = next;
            waiting -= 1;
            let cell = cell as usize;
            if best[cell] != now {
                continue;
            }
            // Whoever comes from beside pays for the step onto this cell.
            let base = now + padded[cell] as u32 - 1;
            let isOpen = |by: i32| padded[(cell as i32 + by) as usize] != 0;
            for i in 0..8 {
                // Not between two closed corners, and not around one
                if !isOpen(steps[i]) || i >= 4 && !(isOpen(STEP_X[i] * PADDED as i32) && isOpen(STEP_Y[i])) {
                    continue;
                }
                let from = (cell as i32 + steps[i]) as usize;
                let all = base + if i < 4 { STEP_STRAIGHT } else { STEP_DIAGONAL } as u32;
                if all >= best[from] {
                    continue;
                }
                best[from] = all;
                let at = (from / PADDED - 1) << 4 | (from % PADDED - 1);
                (cost[at], step[at]) = (all as u16, OPPOSITE[i]);
                push(&mut first, &mut entries, from, all);
                waiting += 1
            }
        }
        now += 1
    }
}
