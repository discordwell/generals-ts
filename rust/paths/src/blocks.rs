//! Not of the original, but of its memory: which block each node of a way lies in, as long as somebody walks along a way.
//!
//! The original takes the nodes of a way from a pool, which gives away first what it got back last. In `Pathfinder::moveAllies` a unit goes along its way from the end and asks whoever stands there to let it pass. One of them
//! may ask the unit itself to make way: then its way is thrown away under its feet, and its next one is made of the same blocks. So the original goes on along the new way from there. By the rules Original this engine does too.
//! A way is a list of its own here, so the blocks are only kept from the first who walks until he has come to his end: whatever was given back before that lies deeper in the pool, and nobody who walks gets there.

use crate::*;
use math::basetype::Coord3D;
use std::collections::BTreeMap;

#[derive(Clone, Copy, Default, Debug)]
struct Block {
    previous: Option<usize>,
    pos: Coord3D,
    layer: PathfindLayerEnum,
}
/// What Path itself says, which has a pool of its own
#[derive(Clone, Copy, Default, Debug)]
struct Head {
    first: Option<usize>,
    last: Option<usize>,
    isBlockedByAlly: bool,
}
#[derive(Clone, Default, Debug)]
pub struct Blocks {
    nodes: Vec<Block>,
    freeNodes: Vec<usize>,
    heads: Vec<Head>,
    freeHeads: Vec<usize>,
    /// Of each unit whose way somebody has asked for: its head, and its nodes from the first to the last
    ways: BTreeMap<u32, (usize, Vec<usize>)>,
}
/// What comes from deeper in the pool is a block that nobody knows yet.
fn take<T: Default>(all: &mut Vec<T>, free: &mut Vec<usize>) -> usize {
    free.pop().unwrap_or_else(|| {
        all.push(T::default());
        all.len() - 1
    })
}
impl Blocks {
    /// A way is made, from its last node to its first.
    fn make(&mut self, path: &Path) -> (usize, Vec<usize>) {
        let head = take(&mut self.heads, &mut self.freeHeads);
        let (mut all, mut behind) = (Vec::with_capacity(path.m_nodes.len()), None::<usize>);
        for node in path.m_nodes.iter().rev() {
            let at = take(&mut self.nodes, &mut self.freeNodes);
            self.nodes[at] = Block { previous: None, pos: node.m_pos, layer: node.m_layer };
            if let Some(behind) = behind.replace(at) {
                self.nodes[behind].previous = Some(at)
            }
            all.push(at)
        }
        all.reverse();
        self.heads[head] = Head { first: all.first().copied(), last: all.last().copied(), isBlockedByAlly: path.m_blockedByAlly };
        (head, all)
    }
    /// The way of this unit, which it has had before anybody walked: its blocks are not those that have been given back since.
    fn know(&mut self, unit: u32, path: &Path) {
        if !self.ways.contains_key(&unit) {
            let (nodes, heads) = (std::mem::take(&mut self.freeNodes), std::mem::take(&mut self.freeHeads));
            let way = self.make(path);
            (self.freeNodes, self.freeHeads) = (nodes, heads);
            self.ways.insert(unit, way);
        }
    }
    /// Path::deleteInstance: from the first node to the last, and then the way itself. What lay in them stays there.
    pub fn giveBack(&mut self, unit: u32, path: &Path) {
        self.know(unit, path);
        let (head, nodes) = self.ways.remove(&unit).unwrap();
        self.freeNodes.extend(nodes);
        self.freeHeads.push(head)
    }
    /// The unit gets this way in place of the one that it has: the new one is made before the old one goes.
    pub fn replace(&mut self, unit: u32, old: Option<&Path>, new: &Path) {
        if let Some(old) = old {
            self.know(unit, old)
        }
        let way = self.make(new);
        if let Some(old) = old {
            self.giveBack(unit, old)
        }
        self.ways.insert(unit, way);
    }
    pub fn walk(&mut self, unit: u32, path: &Path) -> Walk {
        self.know(unit, path);
        let head = self.ways[&unit].0;
        Walk { head, at: self.heads[head].last }
    }
}
/// Somebody goes along a way from its end, over the blocks as they are at each step.
pub struct Walk {
    head: usize,
    at: Option<usize>,
}
impl Walk {
    /// The node where he is, but for the first one
    pub fn here(&self, blocks: &Blocks) -> Option<(Coord3D, PathfindLayerEnum)> {
        let at = self.at.filter(|at| Some(*at) != blocks.heads[self.head].first)?;
        Some((blocks.nodes[at].pos, blocks.nodes[at].layer))
    }
    pub fn goOn(&mut self, blocks: &Blocks) {
        self.at = self.at.and_then(|at| blocks.nodes[at].previous)
    }
    pub fn isBlockedByAlly(&self, blocks: &Blocks) -> bool {
        blocks.heads[self.head].isBlockedByAlly
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn way(places: &[i32]) -> Path {
        let node = |x: &i32| PathNode { m_pos: Coord3D { x: *x as f32, y: 0.0, z: 0.0 }, ..Default::default() };
        Path { m_nodes: places.iter().map(node).collect(), ..Default::default() }
    }
    fn here(walk: &Walk, blocks: &Blocks) -> Option<i32> {
        walk.here(blocks).map(|it| it.0.x as i32)
    }

    /// Whoever walks along his way and gets another one meanwhile goes on along the new one, as far from its end as he was from that of the old one.
    #[test]
    fn who_gets_another_way_while_he_walks_goes_on_along_that_one() {
        let (old, second, third) = (way(&[1, 2, 3, 4, 5]), way(&[11, 12, 13]), way(&[21, 22, 23, 24, 25, 26, 27, 28]));
        let mut blocks = Blocks::default();
        let mut walk = blocks.walk(7, &old);
        assert_eq!(here(&walk, &blocks), Some(5));
        walk.goOn(&blocks);
        assert_eq!(here(&walk, &blocks), Some(4));
        // He is asked to make way, and asked again, which ends that, and asked once more.
        blocks.replace(7, Some(&old), &second);
        assert_eq!(here(&walk, &blocks), Some(4), "nobody has the blocks of the old one yet");
        blocks.giveBack(7, &second);
        blocks.replace(7, None, &third);
        // The third way has taken the three blocks of the second and then those of the old one, the last first.
        assert_eq!(here(&walk, &blocks), Some(24));
        walk.goOn(&blocks);
        assert_eq!(here(&walk, &blocks), Some(23));
        walk.goOn(&blocks);
        walk.goOn(&blocks);
        assert_eq!(here(&walk, &blocks), None, "the first node is where he stands himself")
    }
    #[test]
    fn who_keeps_his_way_walks_along_all_of_it() {
        let (mine, others) = (way(&[1, 2, 3]), way(&[11, 12]));
        let mut blocks = Blocks::default();
        let mut walk = blocks.walk(7, &mine);
        blocks.replace(8, None, &others);
        blocks.giveBack(9, &others);
        let mut met = Vec::new();
        while let Some(x) = here(&walk, &blocks) {
            met.push(x);
            walk.goOn(&blocks)
        }
        assert_eq!(met, [3, 2])
    }
}
