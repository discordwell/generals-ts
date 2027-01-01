//! Edges of holes that were painted upon another colour. The points there are half seen and half of that colour: in the player's picture one hardly notices, but beside an edge that became sharp it is a pale or a dark rim.

use enlarge::make::Picture;

/// Seen so much, a point has its own colour.
const WHOLE: u8 = 200;
/// Below this nobody sees it.
const UNSEEN: u8 = 16;

fn is_half_seen(point: &[u8; 4]) -> bool {
    (UNSEEN..WHOLE).contains(&point[3])
}

/// The mean colour of the whole points around one that is half seen, if it lies between these and a hole. Glass is half seen all over, and is no edge.
fn beside(picture: &Picture, at: usize) -> Option<[f32; 3]> {
    let (x, y) = ((at % picture.width) as i32, (at / picture.width) as i32);
    let (mut sum, mut weight, mut is_at_hole) = ([0.0; 3], 0.0, false);
    for (i, j) in (-2..=2).flat_map(|j| (-2..=2).map(move |i| (i, j))) {
        let (x, y) = (x + i, y + j);
        if x < 0 || y < 0 || x >= picture.width as i32 || y >= picture.height as i32 {
            continue;
        }
        let point = picture.points[y as usize * picture.width + x as usize];
        is_at_hole |= point[3] < UNSEEN && i * i + j * j <= 2;
        if point[3] >= WHOLE {
            let near = 1.0 / (i * i + j * j) as f32;
            sum.iter_mut().zip(point).for_each(|(sum, part)| *sum += near * part as f32);
            weight += near;
        }
    }
    (is_at_hole && weight > 0.0).then(|| sum.map(|part| part / weight))
}

/// Do the edges have quite another colour than what is beside them? Where it is only a little other one sees no rim.
pub fn has_rim(picture: &Picture) -> bool {
    let off =
        |(at, point): (usize, &[u8; 4])| beside(picture, at).map(|own| own.iter().zip(point).map(|(own, part)| (own - *part as f32).abs()).sum::<f32>() / 3.0);
    let all: Vec<f32> = picture.points.iter().enumerate().filter(|(_, point)| is_half_seen(point)).filter_map(off).collect();
    all.len() > 16 && all.iter().sum::<f32>() / all.len() as f32 > 50.0
}

/// The same picture, but what is half seen has the colour of the whole points beside it.
pub fn without_rim(picture: &Picture) -> Picture {
    let own = |(at, point): (usize, &[u8; 4])| {
        let own = is_half_seen(point).then(|| beside(picture, at)).flatten();
        own.map_or(*point, |[r, g, b]| [(r + 0.5) as u8, (g + 0.5) as u8, (b + 0.5) as u8, point[3]])
    };
    Picture { width: picture.width, height: picture.height, points: picture.points.iter().enumerate().map(own).collect() }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn brown_painted_upon_white() {
        let point = |at: usize| match at % 16 {
            0..6 => [90, 60, 20, 255],
            6 => [170, 155, 140, 128],
            _ => [255, 255, 255, 0],
        };
        let picture = Picture { width: 16, height: 32, points: (0..512).map(point).collect() };
        let glass = |at: usize| if at % 16 < 6 { [90, 60, 20, 255] } else { [20, 40, 90, 128] };
        assert!(!has_rim(&Picture { width: 16, height: 16, points: (0..256).map(glass).collect() }));
        assert!(has_rim(&picture));
        let mended = without_rim(&picture);
        assert!(!has_rim(&mended));
        assert_eq!([mended.points[6], mended.points[7]], [[90, 60, 20, 128], [255, 255, 255, 0]]);
    }
}
