//! A net draws more than it should where a picture was sharpened before: rims beside dark lines, grain on what is even. This takes it back.

use crate::make::Picture;
use crate::net::Goes;
use crate::plain;

/// `share` of the plain way comes into it, and no point leaves the colours of the nine around it in the small picture by more than a tenth of their spread. So a line is sharper than it was, and nothing bright or dark comes beside it.
pub fn soften(large: &mut Picture, small: &Picture, goes: Goes, share: f32) {
    let scale = large.width / small.width;
    let own = small.colours();
    let (plain, [least, most]) = (plain::bicubic(&own, scale, goes), plain::limits(&own, goes));
    for (at, point) in large.points.iter_mut().enumerate() {
        let (x, y) = (at % large.width, at / large.width);
        let [plain, least, most] = [plain.point(x, y), least.point(x / scale, y / scale), most.point(x / scale, y / scale)];
        for part in 0..3 {
            let was = point[part] as f32 / 255.0;
            let more = 0.008 + 0.1 * (most[part] - least[part]);
            let now = (was + share * (plain[part] - was)).clamp(least[part] - more, most[part] + more);
            point[part] = (255.0 * now + 0.5).clamp(0.0, 255.0) as u8;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_rim_beside_a_line_goes_and_the_line_stays() {
        // Grey with a dark line, which a net has given white rims
        let small = Picture { width: 8, height: 8, points: (0..64).map(|i| if i % 8 == 4 { [20, 20, 20, 255] } else { [120, 120, 120, 9] }).collect() };
        let line = |x: usize| {
            if (16..20).contains(&x) {
                20
            } else if (14..22).contains(&x) {
                255
            } else {
                120
            }
        };
        let mut large = Picture { width: 32, height: 32, points: (0..1024).map(|i| [line(i % 32), line(i % 32), line(i % 32), 7]).collect() };
        soften(&mut large, &small, [false; 2], 0.25);
        let row = &large.points[512..544];
        assert!(row.iter().all(|point| point[0] <= 134 && point[3] == 7));
        assert!(row[16..20].iter().all(|point| point[0] < 60));
        assert!(row[..8].iter().all(|point| (115..=125).contains(&point[0])));
    }
}
