//! Pictures that lie side by side in one file and are drawn each by itself, as those of the buttons do.

use crate::list::Row;
use enlarge::make::Picture;

/// Left, top, width, height
pub type Cut = [usize; 4];

/// Those of the row, the largest first. One that is all of the file is none.
pub fn of(source: &Picture, row: &Row) -> Vec<Cut> {
    let mut cuts: Vec<Cut> = row.cuts.iter().copied().filter(|[.., width, height]| [*width, *height] != [source.width, source.height]).collect();
    cuts.sort_by_key(|[.., width, height]| std::cmp::Reverse(width * height));
    cuts
}

pub fn out_of(whole: &Picture, [left, top, width, height]: Cut) -> Picture {
    let rows = (top..top + height).flat_map(|y| &whole.points[y * whole.width + left..][..width]);
    Picture { width, height, points: rows.copied().collect() }
}

/// Each point `scale` times across and down
pub fn plainly(from: &Picture, scale: usize) -> Picture {
    let (width, height) = (scale * from.width, scale * from.height);
    Picture { width, height, points: (0..width * height).map(|i| from.points[i / width / scale * from.width + i % width / scale]).collect() }
}

/// Puts one that has become larger back to its place in the larger whole.
pub fn lay(whole: &mut Picture, own: &Picture, [left, top, width, _]: Cut) {
    let scale = own.width / width;
    for (y, row) in own.points.chunks_exact(own.width).enumerate() {
        whole.points[(scale * top + y) * whole.width + scale * left..][..own.width].copy_from_slice(row);
    }
}

/// The card mixes a little of what lies beside a picture into its edge. So the edge goes on there, half the way to the next one: as far as a point of the player's file.
pub fn fill_between(whole: &mut Picture, cuts: &[Cut], scale: usize) {
    let (width, height) = (whole.width, whole.height);
    let mut is_taken = vec![false; width * height];
    let places = cuts.iter().map(|cut| cut.map(|number| scale * number));
    for [left, top, wide, high] in places.clone() {
        (top..top + high).for_each(|y| is_taken[y * width + left..][..wide].fill(true));
    }
    for [left, top, wide, high] in places {
        for y in top.saturating_sub(scale)..(top + high + scale).min(height) {
            for x in left.saturating_sub(scale)..(left + wide + scale).min(width) {
                if !std::mem::replace(&mut is_taken[y * width + x], true) {
                    whole.points[y * width + x] = whole.points[y.clamp(top, top + high - 1) * width + x.clamp(left, left + wide - 1)];
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_picture_of_a_file_goes_on_beyond_its_edge_and_never_over_its_neighbour() {
        let cuts = [[1, 1, 2, 2], [5, 1, 2, 2], [3, 5, 2, 2]];
        let mut whole = Picture { width: 16, height: 16, points: vec![[0; 4]; 256] };
        for (i, cut) in cuts.into_iter().enumerate() {
            lay(&mut whole, &Picture { width: 4, height: 4, points: vec![[i as u8 + 1; 4]; 16] }, cut);
        }
        let own = whole.points.clone();
        fill_between(&mut whole, &cuts, 2);
        for (i, [left, top, ..]) in cuts.into_iter().enumerate() {
            for (x, y) in [(0, 0), (3, 3), (0, 5), (5, 0), (5, 5)].map(|(x, y)| (2 * left - 1 + x, 2 * top - 1 + y)) {
                assert_eq!(whole.points[y * 16 + x], [i as u8 + 1; 4]);
            }
        }
        assert!(own.iter().zip(&whole.points).all(|(own, now)| own[0] == 0 || own == now));
        assert_eq!(whole.points[255], [0; 4]);
    }
}
