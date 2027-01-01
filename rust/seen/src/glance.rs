//! What a player knows, as plain arrays of numbers: for a program that sits in the same process and plays many games quickly. The same that his letters would tell him, out of the same hands, but without the line between: nothing is
//! written and read again, nothing waits for room, and nothing is rounded twice.

use crate::host::Viewer;
use crate::letter::Heard;
use crate::row::{Row, rowOf};
use crate::world::World;

/// All of it is of one fixed form. What stands in a row says `F`, in the facts `FACT`, in events `KIND`.
#[derive(Clone, Default)]
pub struct Glance {
    /// In 30ths of a second
    pub frame: i32,
    /// His name for the thing in the row at the same place. Names rise, and a name goes to somebody else when the thing has left his sight.
    pub names: Vec<u16>,
    pub rows: Vec<Row>,
    /// Is it in his sight now? If not, it is a building as he saw it last.
    pub isSeen: Vec<bool>,
    /// Of each cell 0: never seen, 1: seen once, 2: in sight. Row by row from y = 0
    pub cells: Vec<u8>,
    pub cellsWide: u32,
    /// The side of a cell
    pub cellSize: f32,
    pub facts: Vec<i32>,
    /// What he has seen and heard since the last time
    pub events: Vec<Heard>,
}
impl Glance {
    /// What he knows of a place: 2 when it is in sight. 0 outside of the map
    pub fn cellAt(&self, x: f32, y: f32) -> u8 {
        let (x, y) = ((x / self.cellSize).floor(), (y / self.cellSize).floor());
        if x < 0.0 || y < 0.0 || x >= self.cellsWide as f32 {
            0
        } else {
            self.cells.get(y as usize * self.cellsWide as usize + x as usize).copied().unwrap_or(0)
        }
    }
    /// The row of a thing by its name
    pub fn row(&self, name: u16) -> Option<&Row> {
        self.names.binary_search(&name).ok().map(|at| &self.rows[at])
    }
}

impl Viewer {
    /// In the place of a letter. Whoever gets these gets no letters. What is heard gathers until somebody looks.
    pub fn glance(&mut self, world: &World, to: &mut Glance) {
        to.frame = world.frame;
        to.names.clear();
        to.rows.clear();
        to.isSeen.clear();
        // There is no line on which somebody might still hold a name for somebody else's.
        self.ending.clear();
        let holders = |row: u32| 1 + self.byId.get(&world.things[row as usize].id).map_or(-1, |name| *name as i32);
        let mut rows = std::mem::take(&mut to.rows);
        for known in self.known.iter().flatten() {
            let row = match known.at {
                Some(at) => rowOf(world, at as usize, self.player, world.things[at as usize].holder.map_or(0, holders)),
                None => match known.sent.as_ref().or(known.memory.as_ref()) {
                    Some(row) => **row,
                    None => continue,
                },
            };
            to.names.push(known.name);
            to.isSeen.push(known.at.is_some());
            rows.push(row)
        }
        for (name, row) in to.names.iter().zip(&rows) {
            if let Some(known) = self.known[*name as usize].as_mut() {
                known.since = 0;
                if known.isBuilding {
                    known.isTold(row)
                }
            }
        }
        to.rows = rows;
        if to.cells.len() != self.cells.len() {
            to.cells = vec![0; self.cells.len()]
        }
        let turned = std::mem::take(&mut self.turned);
        for cell in turned.into_keys() {
            self.cells[cell as usize] = self.stateOf(world, cell);
            to.cells[cell as usize] = self.cells[cell as usize]
        }
        (to.cellsWide, to.cellSize) = (world.cellsWide, world.cellSize() as f32);
        to.facts.clear();
        to.facts.extend(world.facts.get(self.player as usize).into_iter().flatten());
        to.events.clear();
        to.events.append(&mut self.waiting);
        to.events.extend(self.sure.drain(..).map(|it| it.heard))
    }
}
