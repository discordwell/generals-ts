//! Small things of a map that the logic does not know and that never move: lamps, benches, stalls (W3DPropBuffer). Their rows come once, and again when one is built over or comes out of the shroud, and stand in each frame behind all
//! that the logic has. So they are drawn as everything else is, all of a kind together and as simply as they are far away.

use crate::enhance_men::LEFT_SLOT;
use crate::format::{Head, Unit, rows, words};

/// Their slot: behind that of all others, and before what somebody leaves behind, which the crate adds itself.
const SLOT: u32 = LEFT_SLOT - 1;

#[derive(Default)]
pub struct Standing {
    /// As they stand in a frame
    rows: Vec<u32>,
    count: u32,
    /// The frame with them in it
    frame: Vec<u32>,
}

impl Standing {
    /// How many they are, and a `Unit` for each, in the order of their numbers. All those of before are gone.
    pub fn tell(&mut self, block: &[u32]) -> Option<()> {
        let (&count, rest) = block.split_first()?;
        let (units, _) = rows::<Unit>(rest, count as usize)?;
        let units: Vec<Unit> = units.iter().map(|unit| Unit { slot: SLOT, controls: 0, ..*unit }).collect();
        (self.rows, self.count) = (words(&units).to_vec(), count);
        Some(())
    }

    /// A frame (`Frame::read`) with them behind its units
    pub fn among<'a>(&'a mut self, block: &'a [u32]) -> &'a [u32] {
        let Some((&[head], rest)) = rows::<Head>(block, 1).filter(|_| self.count > 0) else { return block };
        let Some((_, behind)) = rows::<Unit>(rest, head.units as usize) else { return block };
        self.frame.clear();
        self.frame.extend_from_slice(words(&[Head { units: head.units + self.count, ..head }]));
        self.frame.extend_from_slice(&rest[..rest.len() - behind.len()]);
        self.frame.extend_from_slice(&self.rows);
        self.frame.extend_from_slice(behind);
        &self.frame
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::format::{Control, Frame, write};

    #[test]
    fn what_stands_on_the_map_is_told_once_and_is_in_each_frame_until_it_is_told_anew() {
        let unit = |id: u32| Unit { id, look: id as u16, ..Unit::default() };
        let (mut standing, block) = (Standing::default(), write(1, &[unit(3), unit(9)], &[Control::default()], &[]));
        let ids = |block: &[u32]| {
            let frame = Frame::read(block).unwrap();
            assert_eq!(frame.controls.len(), 1);
            frame.units.iter().map(|unit| (unit.slot, unit.id)).collect::<Vec<_>>()
        };
        assert_eq!(ids(standing.among(&block)), [(0, 3), (0, 9)]);
        // A prop may have the number of a unit.
        standing.tell(&[&[2], words(&[unit(1), unit(3)])].concat()).unwrap();
        for _ in 0..2 {
            assert_eq!(ids(standing.among(&block)), [(0, 3), (0, 9), (SLOT, 1), (SLOT, 3)]);
        }
        standing.tell(&[0]).unwrap();
        assert_eq!(ids(standing.among(&block)), [(0, 3), (0, 9)]);
        assert!(standing.tell(&[2, 0]).is_none());
    }
}
