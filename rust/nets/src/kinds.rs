//! The nets themselves, each told by the names of its weights. The names are those of the programs in which they were trained.

use crate::ops::*;
use crate::weights::Weights;

pub enum Net {
    Esrgan(Esrgan),
    Compact(Compact),
    Span(Span),
    Plksr(Plksr),
    Dat(Box<Dat>),
}
impl Net {
    pub fn read(w: &Weights) -> Net {
        if w.has("before_RG.1.weight") {
            Net::Dat(Box::new(Dat::read(w)))
        } else if w.has("feats.1.lk.conv.weight") {
            Net::Plksr(Plksr::read(w))
        } else if w.has("conv_cat.weight") {
            Net::Span(Span::read(w))
        } else if w.has("body.0.rdb1.conv1.weight") {
            Net::Esrgan(Esrgan::read(w))
        } else {
            Net::Compact(Compact::read(w))
        }
    }
    /// Red, green and blue from 0 to 1
    pub fn run(&self, picture: &T) -> T {
        match self {
            Net::Esrgan(n) => n.run(picture),
            Net::Compact(n) => n.run(picture),
            Net::Span(n) => n.run(picture),
            Net::Plksr(n) => n.run(picture),
            Net::Dat(n) => n.run(picture),
        }
    }
}

fn leak(by: f32) -> impl Fn(&mut [f32; 16]) + Sync {
    move |v| v.iter_mut().for_each(|x| *x = if *x < 0.0 { *x * by } else { *x })
}
fn bent(mut t: T, act: impl Fn(&mut [f32; 16]) + Sync) -> T {
    t.each(act);
    t
}

/// The last steps of a net, in which a picture has 16 times as many points as before and would need gigabytes, are done for some rows at a time. They look no further than two points around.
fn in_strips(from: &T, act: impl Fn(T) -> T) -> T {
    const ROWS: usize = 48;
    const RIM: usize = 4;
    let pitch = from.w * from.d;
    let mut all = T::default();
    for top in (0..from.h).step_by(ROWS) {
        let (first, last) = (top.saturating_sub(RIM), (top + ROWS + RIM).min(from.h));
        let strip = act(T { w: from.w, h: last - first, d: from.d, v: from.v[first * pitch..last * pitch].to_vec() });
        let by = strip.w / from.w;
        let row = strip.w * strip.d * by;
        all.v.extend(&strip.v[(top - first) * row..((top + ROWS).min(from.h) - first) * row]);
        (all.w, all.d) = (strip.w, strip.d);
    }
    all.h = all.v.len() / (all.w * all.d);
    all
}

pub struct Esrgan {
    first: Dense,
    body: Vec<[[Dense; 5]; 3]>,
    behind: Dense,
    up: [Dense; 2],
    fine: Dense,
    last: Dense,
}
impl Esrgan {
    fn read(w: &Weights) -> Esrgan {
        let blocks = w.count("body.#.rdb1.conv1.weight");
        assert_eq!(w.shape("conv_first.weight")[1], 3);
        Esrgan {
            first: w.dense("conv_first"),
            body: (0..blocks).map(|b| [1, 2, 3].map(|r| [1, 2, 3, 4, 5].map(|c| w.dense(&format!("body.{b}.rdb{r}.conv{c}"))))).collect(),
            behind: w.dense("conv_body"),
            up: [w.dense("conv_up1"), w.dense("conv_up2")],
            fine: w.dense("conv_hr"),
            last: w.dense("conv_last"),
        }
    }
    fn run(&self, picture: &T) -> T {
        let begun = self.first.run(picture);
        let (width, grow) = (begun.d, self.body[0][0][0].outputs);
        let mut now = begun.clone();
        let mut all = T::new(now.w, now.h, width + 4 * grow);
        for block in &self.body {
            let before = now.clone();
            for part in block {
                let (deep, pitch) = (all.d, all.w * all.d);
                rows(&mut all.v, pitch, |y, to| {
                    for (to, from) in to.chunks_exact_mut(deep).zip(now.v[y * now.w * width..].chunks_exact(width)) {
                        to[..width].copy_from_slice(from);
                    }
                });
                for (i, layer) in part[..4].iter().enumerate() {
                    let new = bent(layer.run(&all), leak(0.2));
                    let at = width + i * grow;
                    rows(&mut all.v, pitch, |y, to| {
                        for (to, from) in to.chunks_exact_mut(deep).zip(new.v[y * new.w * grow..].chunks_exact(grow)) {
                            to[at..at + grow].copy_from_slice(from);
                        }
                    });
                }
                let more = part[4].run(&all);
                now.v.iter_mut().zip(&more.v).for_each(|(a, b)| *a += 0.2 * b);
            }
            now.v.iter_mut().zip(&before.v).for_each(|(a, b)| *a = 0.2 * *a + b);
        }
        in_strips(&self.behind.run(&now).with(&begun), |mut now| {
            for up in &self.up {
                now = bent(up.run(&doubled(&now)), leak(0.2));
            }
            self.last.run(&bent(self.fine.run(&now), leak(0.2)))
        })
    }
}

pub struct Compact {
    layers: Vec<(Dense, Vec<f32>)>,
    last: Dense,
}
impl Compact {
    fn read(w: &Weights) -> Compact {
        let mut layers = Vec::new();
        let mut n = 0;
        while w.has(&format!("body.{}.weight", n + 1)) {
            layers.push((w.dense(&format!("body.{n}")), w.get(&format!("body.{}.weight", n + 1)).to_vec()));
            n += 2;
        }
        Compact { layers, last: w.dense(&format!("body.{n}")) }
    }
    fn run(&self, picture: &T) -> T {
        let mut now = picture.clone();
        for (layer, slopes) in &self.layers {
            now = layer.run(&now);
            for point in now.v.chunks_exact_mut(slopes.len()) {
                point.iter_mut().zip(slopes).for_each(|(x, s)| *x = if *x < 0.0 { *x * s } else { *x });
            }
        }
        shuffle(&with_picture(self.last.run(&now), picture), scale_of(self.last.outputs))
    }
}
fn scale_of(outputs: usize) -> usize {
    ((outputs / 3) as f32).sqrt().round() as usize
}
/// The picture itself is added, each of its three numbers to all that become its points.
fn with_picture(mut large: T, picture: &T) -> T {
    let each = large.d / 3;
    for (to, from) in large.v.chunks_exact_mut(3 * each).zip(picture.v.chunks_exact(3)) {
        for (to, from) in to.chunks_exact_mut(each).zip(from) {
            to.iter_mut().for_each(|x| *x += from);
        }
    }
    large
}

/// Its blocks weigh what they add by itself.
pub struct Span {
    first: Dense,
    blocks: Vec<[Dense; 3]>,
    behind: Dense,
    all: Dense,
    last: Dense,
    is_centred: bool,
}
impl Span {
    /// Three layers in a row and one beside them, as one
    fn fused(w: &Weights, name: &str) -> Dense {
        let get = |n: &str| w.get(&format!("{name}.{n}"));
        if !w.has(&format!("{name}.conv.0.weight")) {
            return w.dense(&format!("{name}.eval_conv"));
        }
        let (w1, b1, w2, b2, w3, b3) =
            (get("conv.0.weight"), get("conv.0.bias"), get("conv.1.weight"), get("conv.1.bias"), get("conv.2.weight"), get("conv.2.bias"));
        let (sk, sb) = (get("sk.weight"), get("sk.bias"));
        let (n, i, m, o) = (b1.len(), w1.len() / b1.len(), b2.len(), b3.len());
        let mut out = vec![0.0f32; o * i * 9];
        for at in 0..9 {
            let first: Vec<f64> = (0..m * i).map(|x| (0..n).map(|k| w2[(x / i * n + k) * 9 + at] as f64 * w1[k * i + x % i] as f64).sum()).collect();
            for x in 0..o * i {
                let sum: f64 = (0..m).map(|q| w3[x / i * m + q] as f64 * first[q * i + x % i]).sum();
                out[x * 9 + at] = sum as f32 + if at == 4 { sk[x] } else { 0.0 };
            }
        }
        let mid: Vec<f64> =
            (0..m).map(|q| b2[q] as f64 + (0..n).map(|k| b1[k] as f64 * (0..9).map(|at| w2[(q * n + k) * 9 + at] as f64).sum::<f64>()).sum::<f64>()).collect();
        let bias: Vec<f32> = (0..o).map(|p| ((0..m).map(|q| w3[p * m + q] as f64 * mid[q]).sum::<f64>() + b3[p] as f64 + sb[p] as f64) as f32).collect();
        Dense::new(&out, Some(&bias), i, o, 3)
    }
    fn read(w: &Weights) -> Span {
        Span {
            first: Self::fused(w, "conv_1"),
            blocks: (1..=6).map(|b| [1, 2, 3].map(|c| Self::fused(w, &format!("block_{b}.c{c}_r")))).collect(),
            behind: Self::fused(w, "conv_2"),
            all: w.dense("conv_cat"),
            last: w.dense("upsampler.0"),
            is_centred: !w.has("no_norm"),
        }
    }
    fn run(&self, picture: &T) -> T {
        let mut picture = picture.clone();
        if self.is_centred {
            for p in picture.v.chunks_exact_mut(3) {
                p.iter_mut().zip(MEAN).for_each(|(x, m)| *x = (*x - m) * 255.0);
            }
        }
        let begun = self.first.run(&picture);
        let bend = |t: T| bent(t, |v| v.iter_mut().for_each(|x| *x *= sigmoid(*x)));
        let mut now = begun.clone();
        let (mut early, mut late) = (T::default(), T::default());
        for (i, [a, b, c]) in self.blocks.iter().enumerate() {
            let one = a.run(&now);
            if i + 1 == self.blocks.len() {
                late = one.clone();
            }
            let three = c.run(&bend(b.run(&bend(one))));
            now.v.iter_mut().zip(&three.v).for_each(|(x, t)| *x = (*x + t) * (sigmoid(*t) - 0.5));
            if i == 0 {
                early = now.clone();
            }
        }
        let now = self.behind.run(&now);
        let d = now.d;
        let mut joined = T::new(now.w, now.h, 4 * d);
        for (i, p) in joined.v.chunks_exact_mut(4 * d).enumerate() {
            for (to, from) in p.chunks_exact_mut(d).zip([&begun, &now, &early, &late]) {
                to.copy_from_slice(&from.v[i * d..][..d]);
            }
        }
        shuffle(&self.last.run(&self.all.run(&joined)), scale_of(self.last.outputs))
    }
}
const MEAN: [f32; 3] = [0.4488, 0.4371, 0.4040];

pub struct Plksr {
    first: Dense,
    blocks: Vec<PlkBlock>,
    last: Dense,
    sample: Option<DySample>,
}
struct PlkBlock {
    wide: Dense,
    narrow: Dense,
    far: Dense,
    weigh: Option<Dense>,
    refine: Dense,
    norm: [Vec<f32>; 2],
}
struct DySample {
    offset: Dense,
    scope: Dense,
    place: Vec<f32>,
    last: Dense,
}
impl Plksr {
    fn read(w: &Weights) -> Plksr {
        let n = (1..).take_while(|b| w.has(&format!("feats.{b}.lk.conv.weight"))).count();
        Plksr {
            first: w.dense("feats.0"),
            blocks: (1..=n)
                .map(|b| {
                    let name = |part: &str| format!("feats.{b}.{part}");
                    PlkBlock {
                        wide: w.dense(&name("channel_mixer.0")),
                        narrow: w.dense(&name("channel_mixer.2")),
                        far: w.dense(&name("lk.conv")),
                        weigh: w.has(&name("attn.f.0.weight")).then(|| w.dense(&name("attn.f.0"))),
                        refine: w.dense(&name("refine")),
                        norm: [w.get(&name("norm.weight")).to_vec(), w.get(&name("norm.bias")).to_vec()],
                    }
                })
                .collect(),
            last: w.dense(&format!("feats.{}", if w.has(&format!("feats.{}.weight", n + 2)) { n + 2 } else { n + 1 })),
            sample: w.has("to_img.init_pos").then(|| DySample {
                offset: w.dense("to_img.offset"),
                scope: w.dense("to_img.scope"),
                place: w.get("to_img.init_pos").to_vec(),
                last: w.dense("to_img.end_conv"),
            }),
        }
    }
    fn run(&self, picture: &T) -> T {
        let mut now = self.first.run(picture);
        for b in &self.blocks {
            let mut x = b.narrow.run(&bent(b.wide.run(&now), |v| v.iter_mut().for_each(|x| *x = mish(*x))));
            let far = b.far.run(&x);
            for (to, from) in x.v.chunks_exact_mut(x.d).zip(far.v.chunks_exact(far.d)) {
                to[..far.d].copy_from_slice(from);
            }
            if let Some(weigh) = &b.weigh {
                let by = bent(weigh.run(&x), |v| v.iter_mut().for_each(|x| *x = sigmoid(*x)));
                x.v.iter_mut().zip(&by.v).for_each(|(a, b)| *a *= b);
            }
            let mut x = b.refine.run(&x);
            group_norm(&mut x, 4, &b.norm);
            now = x.with(&now);
        }
        let large = with_picture(self.last.run(&now), picture);
        let by = scale_of(self.last.outputs);
        match &self.sample {
            Some(sample) => sample.run(&large, by),
            None => shuffle(&large, by),
        }
    }
}
fn group_norm(x: &mut T, groups: usize, norm: &[Vec<f32>; 2]) {
    let each = x.d / groups;
    for g in 0..groups {
        let (mut sum, mut squares) = (0.0f64, 0.0f64);
        for p in x.v.chunks_exact(x.d) {
            let (mut a, mut b) = (0.0, 0.0);
            for v in &p[g * each..][..each] {
                a += v;
                b += v * v;
            }
            sum += a as f64;
            squares += b as f64;
        }
        let n = (each * x.w * x.h) as f64;
        let mean = sum / n;
        let by = 1.0 / (squares / n - mean * mean + 1e-5).sqrt() as f32;
        let mean = mean as f32;
        for p in x.v.chunks_exact_mut(x.d) {
            for (c, v) in p[g * each..][..each].iter_mut().enumerate() {
                *v = (*v - mean) * by * norm[0][g * each + c] + norm[1][g * each + c];
            }
        }
    }
}
impl DySample {
    /// Each new point is taken from a place of its own between the old ones.
    fn run(&self, x: &T, by: usize) -> T {
        let (mut offset, scope) = (self.offset.run(x), self.scope.run(x));
        offset.v.iter_mut().zip(&scope.v).enumerate().for_each(|(i, (o, s))| *o = *o * sigmoid(*s) * 0.5 + self.place[i % self.place.len()]);
        let groups = offset.d / (2 * by * by);
        let each = x.d / groups;
        let mut to = T::new(x.w * by, x.h * by, x.d);
        let (width, pitch) = (to.w, to.w * x.d);
        rows(&mut to.v, pitch, |first, part| {
            for (y, row) in part.chunks_exact_mut(pitch).enumerate() {
                let y = first + y;
                for at in 0..width {
                    let point = offset.at(at / by, y / by);
                    let inside = (y % by) * by + at % by;
                    for g in 0..groups {
                        let px = ((at / by) as f32 + point[g * by * by + inside]).clamp(0.0, (x.w - 1) as f32);
                        let py = ((y / by) as f32 + point[(groups + g) * by * by + inside]).clamp(0.0, (x.h - 1) as f32);
                        let (x0, y0) = (px as usize, py as usize);
                        let (x1, y1) = ((x0 + 1).min(x.w - 1), (y0 + 1).min(x.h - 1));
                        let (fx, fy) = (px - x0 as f32, py - y0 as f32);
                        let four = [(x0, y0, (1.0 - fx) * (1.0 - fy)), (x1, y0, fx * (1.0 - fy)), (x0, y1, (1.0 - fx) * fy), (x1, y1, fx * fy)];
                        let to = &mut row[at * x.d + g * each..][..each];
                        for (sx, sy, by) in four {
                            to.iter_mut().zip(&x.at(sx, sy)[g * each..][..each]).for_each(|(a, b)| *a += by * b);
                        }
                    }
                }
            }
        });
        self.last.run(&to)
    }
}

/// Points look at each other in windows, and lists of numbers at each other over the whole picture, in turns.
pub struct Dat {
    first: Dense,
    norm: [Vec<f32>; 2],
    groups: Vec<(Vec<DatBlock>, Dense)>,
    behind_norm: [Vec<f32>; 2],
    behind: Dense,
    before_up: Dense,
    up: Vec<Dense>,
    last: Dense,
}
struct DatBlock {
    norm1: [Vec<f32>; 2],
    qkv: Dense,
    near: Each3,
    near_norm: Affine,
    down: Dense,
    down_norm: Affine,
    up: Dense,
    map: Dense,
    map_norm: Affine,
    map_last: Dense,
    join: Dense,
    /// For each of the two kinds of windows, for each head: what the way from one point to the other adds
    ways: Option<[Vec<Vec<f32>>; 2]>,
    is_shifted: bool,
    heat: Vec<f32>,
    norm2: [Vec<f32>; 2],
    fc1: Dense,
    gate_norm: [Vec<f32>; 2],
    gate: Each3,
    fc2: Dense,
}
struct Affine {
    by: Vec<f32>,
    more: Vec<f32>,
}
impl Affine {
    /// A BatchNorm that no longer learns
    fn read(w: &Weights, name: &str) -> Affine {
        let get = |n: &str| w.get(&format!("{name}.{n}"));
        let by: Vec<f32> = get("weight").iter().zip(get("running_var")).map(|(w, v)| w / (v + 1e-5).sqrt()).collect();
        let more = by.iter().zip(get("running_mean")).zip(get("bias")).map(|((by, m), b)| b - m * by).collect();
        Affine { by, more }
    }
    fn gelu(&self, t: &mut T) {
        let pitch = t.w * t.d;
        rows(&mut t.v, pitch, |_, part| {
            for p in part.chunks_exact_mut(self.by.len()) {
                for ((x, b), m) in p.iter_mut().zip(&self.by).zip(&self.more) {
                    *x = gelu(*x * b + m);
                }
            }
        });
    }
}
fn layer_norm(t: &mut T, norm: &[Vec<f32>; 2], at: usize) {
    let (d, n, pitch) = (t.d, norm[0].len(), t.w * t.d);
    rows(&mut t.v, pitch, |_, part| {
        for p in part.chunks_exact_mut(d) {
            let p = &mut p[at..at + n];
            let mean = p.iter().sum::<f32>() / n as f32;
            let var = p.iter().map(|x| (x - mean) * (x - mean)).sum::<f32>() / n as f32;
            let by = 1.0 / (var + 1e-5).sqrt();
            for ((x, a), b) in p.iter_mut().zip(&norm[0]).zip(&norm[1]) {
                *x = (*x - mean) * by * a + b;
            }
        }
    });
}
const WINDOW: [[usize; 2]; 2] = [[8, 32], [32, 8]];
const TOKENS: usize = 256;

impl Dat {
    fn read(w: &Weights) -> Dat {
        let pair = |name: &str| [w.get(&format!("{name}.weight")).to_vec(), w.get(&format!("{name}.bias")).to_vec()];
        let groups = w.count("layers.#.conv.weight");
        Dat {
            first: w.dense("conv_first"),
            norm: pair("before_RG.1"),
            groups: (0..groups)
                .map(|g| {
                    let blocks = w.count(&format!("layers.{g}.blocks.#.norm1.weight"));
                    (
                        (0..blocks)
                            .map(|b| {
                                let name = |part: &str| format!("layers.{g}.blocks.{b}.{part}");
                                let near = [0, 1].map(|kind| {
                                    w.has(&name(&format!("attn.attns.{kind}.pos.pos_proj.weight")))
                                        .then(|| Self::ways(w, &name(&format!("attn.attns.{kind}.pos")), WINDOW[kind]))
                                });
                                let [a, c] = near;
                                DatBlock {
                                    norm1: pair(&name("norm1")),
                                    qkv: w.dense(&name("attn.qkv")),
                                    near: w.each3(&name("attn.dwconv.0")),
                                    near_norm: Affine::read(w, &name("attn.dwconv.1")),
                                    down: w.dense(&name("attn.channel_interaction.1")),
                                    down_norm: Affine::read(w, &name("attn.channel_interaction.2")),
                                    up: w.dense(&name("attn.channel_interaction.4")),
                                    map: w.dense(&name("attn.spatial_interaction.0")),
                                    map_norm: Affine::read(w, &name("attn.spatial_interaction.1")),
                                    map_last: w.dense(&name("attn.spatial_interaction.3")),
                                    join: w.dense(&name("attn.proj")),
                                    ways: a.zip(c).map(|(a, c)| [a, c]),
                                    is_shifted: if g % 2 == 0 { b > 0 && (b + 2) % 4 == 0 } else { b % 4 == 0 },
                                    heat: if w.has(&name("attn.temperature")) { w.get(&name("attn.temperature")).to_vec() } else { vec![] },
                                    norm2: pair(&name("norm2")),
                                    fc1: w.dense(&name("ffn.fc1")),
                                    gate_norm: pair(&name("ffn.sg.norm")),
                                    gate: w.each3(&name("ffn.sg.conv")),
                                    fc2: w.dense(&name("ffn.fc2")),
                                }
                            })
                            .collect(),
                        w.dense(&format!("layers.{g}.conv")),
                    )
                })
                .collect(),
            behind_norm: pair("norm"),
            behind: w.dense("conv_after_body"),
            before_up: w.dense("conv_before_upsample.0"),
            up: [0, 2].iter().filter(|n| w.has(&format!("upsample.{n}.weight"))).map(|n| w.dense(&format!("upsample.{n}"))).collect(),
            last: w.dense("conv_last"),
        }
    }
    /// A small net of its own says, for each way within a window, what it is worth to each head.
    fn ways(w: &Weights, name: &str, [high, wide]: [usize; 2]) -> Vec<Vec<f32>> {
        let layers =
            [w.dense(&format!("{name}.pos_proj")), w.dense(&format!("{name}.pos1.2")), w.dense(&format!("{name}.pos2.2")), w.dense(&format!("{name}.pos3.2"))];
        let norms = [1, 2, 3].map(|n| [w.get(&format!("{name}.pos{n}.0.weight")).to_vec(), w.get(&format!("{name}.pos{n}.0.bias")).to_vec()]);
        let mut t = T::new(2 * wide - 1, 2 * high - 1, 2);
        for y in 0..t.h {
            for x in 0..t.w {
                t.at_mut(x, y).copy_from_slice(&[y as f32 - (high - 1) as f32, x as f32 - (wide - 1) as f32]);
            }
        }
        t = layers[0].run(&t);
        for (norm, layer) in norms.iter().zip(&layers[1..]) {
            layer_norm(&mut t, norm, 0);
            t = layer.run(&bent(t, leak(0.0)));
        }
        (0..t.d)
            .map(|head| {
                (0..TOKENS * TOKENS)
                    .map(|i| {
                        let (a, b) = (i / TOKENS, i % TOKENS);
                        t.at(a % wide + wide - 1 - b % wide, a / wide + high - 1 - b / wide)[head]
                    })
                    .collect()
            })
            .collect()
    }
    fn run(&self, picture: &T) -> T {
        let mut picture = picture.clone();
        for p in picture.v.chunks_exact_mut(3) {
            p.iter_mut().zip(MEAN).for_each(|(x, m)| *x -= m);
        }
        let begun = self.first.run(&picture);
        let mut now = begun.clone();
        layer_norm(&mut now, &self.norm, 0);
        for (blocks, conv) in &self.groups {
            let mut x = now.clone();
            for block in blocks {
                x = block.run(x);
            }
            now = conv.run(&x).with(&now);
        }
        layer_norm(&mut now, &self.behind_norm, 0);
        let mut large = in_strips(&self.behind.run(&now).with(&begun), |now| {
            let mut now = bent(self.before_up.run(&now), leak(0.01));
            for up in &self.up {
                now = shuffle(&up.run(&now), 2);
            }
            self.last.run(&now)
        });
        for p in large.v.chunks_exact_mut(3) {
            p.iter_mut().zip(MEAN).for_each(|(x, m)| *x += m);
        }
        large
    }
}
impl DatBlock {
    fn run(&self, x: T) -> T {
        let mut y = x.clone();
        layer_norm(&mut y, &self.norm1, 0);
        let qkv = self.qkv.run(&y);
        let mut near = self.near.run(&qkv, 2 * y.d);
        self.near_norm.gelu(&mut near);
        let mut seen = if let Some(ways) = &self.ways { self.windows(&qkv, ways) } else { self.lists(&qkv) };
        // Each of the two says how much of the other counts: one for each number, one for each point.
        let (by_number, by_point) = if self.ways.is_some() { (&near, &seen) } else { (&seen, &near) };
        let mut mean = T::new(1, 1, by_number.d);
        for p in by_number.v.chunks_exact(by_number.d) {
            mean.v.iter_mut().zip(p).for_each(|(a, b)| *a += b);
        }
        mean.v.iter_mut().for_each(|x| *x /= (y.w * y.h) as f32);
        let mut mean = self.down.run(&mean);
        self.down_norm.gelu(&mut mean);
        let mean: Vec<f32> = self.up.run(&mean).v.iter().map(|x| sigmoid(*x)).collect();
        let mut map = self.map.run(by_point);
        self.map_norm.gelu(&mut map);
        let map = bent(self.map_last.run(&map), |v| v.iter_mut().for_each(|x| *x = sigmoid(*x)));
        let is_near = self.ways.is_some();
        let d = seen.d;
        let pitch = seen.w * d;
        rows(&mut seen.v, pitch, |first, part| {
            for (i, to) in part.chunks_exact_mut(d).enumerate() {
                let i = first * y.w + i;
                let (near, m) = (&near.v[i * d..][..d], map.v[i]);
                if is_near {
                    for ((a, b), c) in to.iter_mut().zip(near).zip(&mean) {
                        *a = *a * c + b * m;
                    }
                } else {
                    for ((a, b), c) in to.iter_mut().zip(near).zip(&mean) {
                        *a = *a * m + b * c;
                    }
                }
            }
        });
        let x = self.join.run(&seen).with(&x);
        let mut y = x.clone();
        layer_norm(&mut y, &self.norm2, 0);
        let mut wide = self.fc1.run(&y);
        wide.each(|v| v.iter_mut().for_each(|x| *x = gelu(*x)));
        let half = wide.d / 2;
        layer_norm(&mut wide, &self.gate_norm, half);
        let mut gate = self.gate.run(&wide, half);
        rows(&mut gate.v, x.w * half, |first, part| {
            for (i, to) in part.chunks_exact_mut(half).enumerate() {
                to.iter_mut().zip(&wide.v[(first * x.w + i) * 2 * half..][..half]).for_each(|(a, b)| *a *= b);
            }
        });
        self.fc2.run(&gate).with(&x)
    }

    /// The points of a window look at each other: one half of the numbers in windows that are wide, the other in high ones.
    fn windows(&self, qkv: &T, ways: &[Vec<Vec<f32>>; 2]) -> T {
        let (w, h, d) = (qkv.w, qkv.h, qkv.d / 3);
        let (pw, ph) = (w.next_multiple_of(32), h.next_multiple_of(32));
        let mut out = T::new(w, h, d);
        let heads = ways[0].len();
        let each = d / 2 / heads;
        let scale = (each as f32).powf(-0.5);
        let to = Shared(out.v.as_mut_ptr());
        let mut turns = vec![0.0; ph / 32];
        rows(&mut turns, 1, |first, part| {
            let to = &to;
            let deep = each.next_multiple_of(O);
            let (mut q, mut k) = (vec![0.0f32; TOKENS * each], vec![0.0f32; TOKENS * each]);
            let (mut v, mut look, mut sum) = (vec![0.0f32; TOKENS * deep], vec![0.0f32; TOKENS * TOKENS + O], vec![0.0f32; TOKENS * deep]);
            for turn in first..first + part.len() {
                for (kind, [high, wide]) in WINDOW.into_iter().enumerate() {
                    let (dy, dx) = if self.is_shifted { (high / 2, wide / 2) } else { (0, 0) };
                    for top in (turn * 32..turn * 32 + 32).step_by(high) {
                        for left in (0..pw).step_by(wide) {
                            let place = |t: usize| ((left + t % wide + dx) % pw, (top + t / wide + dy) % ph);
                            // What came around the edge does not look at what was there.
                            let is_edge = self.is_shifted && (top + high == ph || left + wide == pw);
                            let part_of =
                                |t: usize| ((top + high == ph && t / wide >= high - dy) as u8) * 2 + (left + wide == pw && t % wide >= wide - dx) as u8;
                            for (head, ways) in ways[kind].iter().enumerate() {
                                let at = kind * d / 2 + head * each;
                                for t in 0..TOKENS {
                                    let (x, y) = place(t);
                                    if x < w && y < h {
                                        let p = &qkv.v[(y * w + x) * 3 * d + at..];
                                        for i in 0..each {
                                            q[t * each + i] = p[i] * scale;
                                            k[t * each + i] = p[d + i];
                                        }
                                        v[t * deep..][..each].copy_from_slice(&p[2 * d..][..each]);
                                    } else {
                                        q[t * each..][..each].fill(0.0);
                                        k[t * each..][..each].fill(0.0);
                                        v[t * deep..][..each].fill(0.0);
                                    }
                                }
                                let mut turned = vec![0.0f32; each * O];
                                for b in 0..TOKENS / O {
                                    for i in 0..each {
                                        for o in 0..O {
                                            turned[i * O + o] = k[(b * O + o) * each + i];
                                        }
                                    }
                                    product(TOKENS, &q, each, &turned, each, &mut look[b * O..], TOKENS);
                                }
                                for (t, row) in look.as_chunks_mut::<TOKENS>().0.iter_mut().enumerate() {
                                    row.iter_mut().zip(&ways[t * TOKENS..][..TOKENS]).for_each(|(a, b)| *a += b);
                                    if is_edge {
                                        let mine = part_of(t);
                                        for (s, a) in row.iter_mut().enumerate() {
                                            if part_of(s) != mine {
                                                *a -= 100.0
                                            }
                                        }
                                    }
                                    softmax(row);
                                }
                                for b in (0..deep).step_by(O) {
                                    let mut weights = vec![0.0f32; TOKENS * O];
                                    for t in 0..TOKENS {
                                        weights[t * O..][..O].copy_from_slice(&v[t * deep + b..][..O]);
                                    }
                                    product(TOKENS, &look, TOKENS, &weights, TOKENS, &mut sum[b..], deep);
                                }
                                for t in 0..TOKENS {
                                    let (x, y) = place(t);
                                    if x < w && y < h {
                                        // SAFETY: each point lies in one window of each kind, and each head writes its own numbers.
                                        unsafe { std::ptr::copy_nonoverlapping(sum[t * deep..].as_ptr(), to.0.add((y * w + x) * d + at), each) };
                                    }
                                }
                            }
                        }
                    }
                }
            }
        });
        out
    }

    /// The lists of numbers look at each other, over all points.
    fn lists(&self, qkv: &T) -> T {
        let (d, heads) = (qkv.d / 3, self.heat.len());
        let each = d / heads;
        let points = qkv.w * qkv.h;
        let mut long = vec![0.0f64; 2 * d];
        for p in qkv.v.chunks_exact(3 * d) {
            for (l, x) in long.iter_mut().zip(p) {
                *l += (x * x) as f64;
            }
        }
        let long: Vec<f32> = long.iter().map(|x| 1.0 / (x.sqrt() as f32).max(1e-12)).collect();
        // For each head: its q by its k
        let mut looks = vec![0.0f32; d * each];
        rows(&mut looks, each * each, |first, part| {
            for (head, look) in part.chunks_exact_mut(each * each).enumerate() {
                let head = first + head;
                for p in 0..points {
                    let p = &qkv.v[p * 3 * d..][..2 * d];
                    let (q, k) = (&p[head * each..][..each], &p[d + head * each..][..each]);
                    for (row, q) in look.chunks_exact_mut(each).zip(q) {
                        row.iter_mut().zip(k).for_each(|(a, k)| *a += q * k);
                    }
                }
                for (a, row) in look.chunks_exact_mut(each).enumerate() {
                    for (b, x) in row.iter_mut().enumerate() {
                        *x *= long[head * each + a] * long[d + head * each + b] * self.heat[head];
                    }
                    softmax(row);
                }
            }
        });
        let mut out = T::new(qkv.w, qkv.h, d);
        for head in 0..heads {
            let layer = Dense::new(&looks[head * each * each..][..each * each], None, each, each, 1);
            layer.run_from(qkv, 2 * d + head * each, &mut out, head * each);
        }
        out
    }
}
struct Shared(*mut f32);
// SAFETY: who writes through it writes to places of his own.
unsafe impl Sync for Shared {}

fn softmax(row: &mut [f32]) {
    let most = row.iter().fold(f32::MIN, |a, b| a.max(*b));
    let mut sums = [0.0f32; 16];
    let (whole, rest) = row.as_chunks_mut::<16>();
    for v in whole {
        for (x, s) in v.iter_mut().zip(&mut sums) {
            *x = exp(*x - most);
            *s += *x;
        }
    }
    for x in rest.iter_mut() {
        *x = exp(*x - most);
        sums[0] += *x;
    }
    let by = 1.0 / sums.iter().sum::<f32>();
    row.iter_mut().for_each(|x| *x *= by);
}
