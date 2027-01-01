# The sounds and the music of the example packs (packs/), made out of numbers: every note and every voice in here is ours. Any Python with numpy, and ffmpeg for the OGG files:
#   python3 tools/packs/sounds.py wizards packs/wizards/assets
import os, subprocess, sys
import numpy as np

RATE = 32000
rng = np.random.default_rng(7)
seconds = lambda s: np.arange(int(s * RATE)) / RATE
pitch = lambda note: 440 * 2 ** ((note - 69) / 12)          # 69 is the a above middle c, and each step is a half tone
def fade(x, a=.005, r=.02):
    """Begins and ends without a click."""
    n, m = max(1, int(a * RATE)), max(1, int(r * RATE)); x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x
def low(x, hz, times=2):
    """Lets through what lies below hz. hz may change on the way."""
    k = 1 - np.exp(-2 * np.pi * np.broadcast_to(hz, x.shape) / RATE)
    for _ in range(times):
        y, out = 0., np.empty_like(x)
        for i, (v, c) in enumerate(zip(x, k)): y += c * (v - y); out[i] = y
        x = out
    return x
def hall(x, size=1., wet=.3):
    """A large room, out of echoes that lie at no even distances."""
    out = np.concatenate([x, np.zeros(int(1.6 * size * RATE))]); dry = out.copy()
    for k, d in enumerate([.031, .047, .071, .103, .149, .211, .307, .419, .571, .787]): n = int(d * size * RATE); out[n:] += dry[:-n] * wet * .78 ** k * (-1) ** (k // 2)
    return out
# ---------------------------------------------------------------- instruments: (note, seconds) -> sound
def harp(note, s): t = seconds(s + 1.2); f = pitch(note); return fade(sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (1.9 + .9 * k)) / k ** 1.3 for k in range(1, 7)))
def flute(note, s): t = seconds(s); f = pitch(note) * (1 + .004 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t * 3, 0, 1)); p = 2 * np.pi * np.cumsum(f) / RATE; return fade((np.sin(p) + .28 * np.sin(2 * p) + .09 * np.sin(3 * p) + .03 * rng.normal(size=len(t))) * (.9 + .1 * np.sin(2 * np.pi * 5.2 * t)), .06, .09)
def strings(note, s): t = seconds(s + .3); return fade(sum(np.sin(2 * np.pi * pitch(note) * d * k * t + d * 50) / k ** 1.5 for d in (.996, 1, 1.005) for k in range(1, 8)) / 3, .35, .45)
def bell(note, s): t = seconds(s + 1.5); f = pitch(note); return fade(sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * d) for k, a, d in [(1, 1, 2), (2.76, .6, 3.4), (5.4, .35, 5), (8.93, .2, 8)]), .002)
def tuba(note, s): t = seconds(s); f = pitch(note); return fade(sum(np.sin(2 * np.pi * f * k * t) / k ** (1.1 + 1.2 * np.exp(-t * 20)) for k in range(1, 9)) * np.exp(-t * 2.2), .02, .05)
def horn(note, s): t = seconds(s); f = pitch(note) * (1 + .003 * np.sin(2 * np.pi * 5 * t)); p = 2 * np.pi * np.cumsum(f) / RATE; return fade(sum(np.sin(k * p) / k ** 1.25 for k in range(1, 10)) * (.55 + .45 * np.exp(-t * 3)), .025, .06)
def wood(note, s): t = seconds(.35); return fade(np.sin(2 * np.pi * pitch(note) * t) * np.exp(-t * 16) + .5 * np.sin(2 * np.pi * pitch(note) * 3.9 * t) * np.exp(-t * 40), .001)
def drum(note, s): t = seconds(.5); return fade(np.sin(2 * np.pi * (pitch(note) * t + 9 * (1 - np.exp(-t * 18)) / 18 * 6)) * np.exp(-t * 7), .001)
def snare(note, s): t = seconds(.16); return fade(rng.normal(size=len(t)) * np.exp(-t * 28) * .7 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * .5, .001)
def jingle(note, s): t = seconds(.25); return fade(sum(np.sin(2 * np.pi * f * t + f) for f in (5210, 6130, 7420, 8890)) * np.exp(-t * 22) * .3, .001)

class Piece:
    """Voices over each other. What rings on behind the end goes over into the beginning, so it plays round and round."""
    def __init__(s, beats, pace): s.beat = 60 / pace; s.out = np.zeros(int(beats * s.beat * RATE))
    def play(s, how, notes, loud, at=0., hold=.95):
        """notes: (note or None for silence, beats) one after the other. A list of notes sounds together."""
        for note, long in notes:
            for one in (note if isinstance(note, (list, tuple)) else [note] if note is not None else []):
                x = how(one, long * s.beat * hold) * loud; i = (int(at * s.beat * RATE) + np.arange(len(x))) % len(s.out); np.add.at(s.out, i, x)
            at += long
        return s
    def done(s, wet=.22):
        x = s.out; out = x.copy()
        for k, d in enumerate([.037, .061, .097, .151, .227, .331, .457, .613]): out += np.roll(x, int(d * RATE)) * wet * .74 ** k
        return out
def save(x, path, loud=.7, quality=3):
    x = np.tanh(x / np.abs(x).max() * 1.1) * loud; raw = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libvorbis', '-q:a', str(quality), '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', path], input=raw, check=True); print(path, os.path.getsize(path), f'{len(x) / RATE:.1f} s')

# ---------------------------------------------------------------- voices: somebody who has no words
VOWELS = {'a': (760, 1180, 2600), 'o': (470, 830, 2500), 'u': (320, 720, 2300), 'e': (480, 1850, 2600), 'i': (290, 2250, 3000), 'm': (250, 900, 2200)}
def voice(says, pace=.14, height=120, size=1., rough=.02, tune=None):
    """says: vowels and m one after the other, as 'mohum'. size below 1: somebody small."""
    marks = np.arange(len(says) + 1) * pace; t = seconds(pace * (len(says) + .5)); at = np.clip(t / pace - .5, 0, len(says) - 1.001); i = at.astype(int); u = np.clip((at - i - .25) * 2, 0, 1)
    tune = tune or [1, 1.12, 1, .94, 1.05, .9]; h = np.interp(t / pace, np.arange(len(says)), [tune[k % len(tune)] for k in range(len(says))]); f = height * h * (1 + rough * low(rng.normal(size=len(t)), 30, 1) * 8); p = 2 * np.pi * np.cumsum(f) / RATE; out = np.zeros(len(t))
    F = [np.array([VOWELS[c][k] for c in says]) / size for k in range(3)]; form = [fk[i] * (1 - u) + fk[np.minimum(i + 1, len(says) - 1)] * u for fk in F]
    for k in range(1, 34): fr = f * k; out += np.sin(k * p) * sum(a / (1 + ((fr - c) / (90 * w / size)) ** 2) for c, a, w in zip(form, (1, .6, .25), (1, 1.3, 1.8))) * (fr < RATE * .45)
    quiet = np.array([.45 if c == 'm' else 1. for c in says]); return fade(out * (quiet[i] * (1 - u) + quiet[np.minimum(i + 1, len(says) - 1)] * u), .03, .10)
def wail(s=1.6, top=620, end=300):
    t = seconds(s); f = np.interp(t / s, [0, .25, .6, 1], [end, top, top * .86, end * .8]) * (1 + .02 * np.sin(2 * np.pi * 6 * t)); p = 2 * np.pi * np.cumsum(f) / RATE; breath = low(rng.normal(size=len(t)), 1400, 1) * .35; return hall(fade((np.sin(p) + .35 * np.sin(2 * p) + .2 * np.sin(2.01 * p) + breath) * np.sin(np.pi * t / s) ** .7, .1, .3), 1.3, .4)

# ---------------------------------------------------------------- the three packs
def wizards(to):
    A = [(50, 57, 62, 65), (46, 53, 58, 62), (48, 55, 60, 64), (45, 52, 57, 61)]; p = Piece(64, 92)
    for bar in range(16):
        ch = A[[0, 0, 1, 2, 0, 1, 2, 3][bar % 8]]; p.play(harp, [(n + 12, .5) for n in (ch[0], ch[1], ch[2], ch[3], ch[2] + 12, ch[3], ch[2], ch[1])], .30, bar * 4); p.play(strings, [(list(ch[:3]), 4)], .085, bar * 4)
    tune = [(74, 3), (77, 1), (76, 2), (72, 2), (74, 1.5), (72, .5), (70, 2), (67, 2), (69, 2), (74, 2), (77, 1), (79, 1), (81, 2), (82, 1.5), (81, .5), (79, 1), (77, 1), (76, 2), (73, 2)]; p.play(flute, tune, .28, 32 - 32); p.play(flute, [(n + (0 if i % 7 else 12), b) for i, (n, b) in enumerate(tune)], .26, 32); p.play(bell, [(86, 8), (89, 8), (88, 8), (85, 8)], .05, 32); save(p.done(.3), f'{to}/theme.ogg', .6)
    p = Piece(64, 126)
    for bar in range(16):
        ch = A[[0, 1, 2, 0, 1, 2, 3, 0][bar % 8]]; p.play(strings, [(list(ch[:3]), 4)], .10, bar * 4); p.play(drum, [(38, 1.5), (38, .5), (38, 1), (38, 1)], .55, bar * 4); p.play(harp, [(n + (12 if k % 2 else 0), .5) for k, n in enumerate((ch[0], ch[2], ch[1], ch[2], ch[0], ch[3], ch[1], ch[2]))], .32, bar * 4)
        if bar >= 4: p.play(snare, [(None, 1), (60, 1), (None, 1), (60, .5), (60, .5)], .16, bar * 4)
    p.play(horn, [(62, 2), (65, 1), (69, 1), (70, 3), (69, 1), (67, 2), (64, 2), (62, 4), (70, 2), (69, 1), (67, 1), (72, 3), (70, 1), (69, 2), (73, 2), (74, 4)], .20, 16); p.play(flute, [(74, 1), (77, 1), (81, 2), (82, 1), (81, 1), (77, 2), (79, 1), (76, 1), (72, 2), (74, 4)], .22, 48); save(p.done(), f'{to}/battle.ogg', .6)
    for name, says, h in [('ready', 'aaomum', 105), ('yes', 'mmoum', 112), ('go', 'umae', 118), ('fire', 'aieaa', 138)]: save(hall(voice(says, .15, h), .6, .2), f'{to}/wizard-{name}.ogg', .75)
    save(hall(voice('oaaum', .22, 128, tune=[1.3, 1.2, .9, .7, .55]), .8, .25), f'{to}/wizard-dies.ogg', .7); save(wail(), f'{to}/ghost-comes.ogg', .6); save(wail(1.1, 900, 180), f'{to}/ghost-goes.ogg', .6); save(hall(voice('oaoum', .5, 62, 1.3, .05), 1.5, .5), f'{to}/king-comes.ogg', .9)
def hill(to):
    p = Piece(64, 148); roots = [55, 55, 60, 55, 57, 62, 55, 62]
    for bar in range(16): r = roots[bar % 8]; p.play(tuba, [(r - 12, 1), (None, 1), (r - 5, 1), (None, 1)], .34, bar * 4); p.play(wood, [(None, 1), ([r + 12, r + 16 if r != 57 else r + 15], 1), (None, 1), ([r + 12, r + 16 if r != 57 else r + 15], 1)], .22, bar * 4); p.play(jingle, [(0, .5)] * 8, .30, bar * 4)
    tune = [(79, 1), (74, .5), (74, .5), (79, 1), (83, 1), (81, 1), (79, .5), (81, .5), (83, 2), (84, 1), (79, .5), (79, .5), (84, 1), (88, 1), (86, 1.5), (84, .5), (83, 2), (81, 1), (76, .5), (76, .5), (81, 1), (84, 1), (86, 1), (78, 1), (81, 1), (86, 1), (83, 1), (79, 1), (81, 1), (78, 1), (79, 2), (None, 2)]
    p.play(wood, tune, .5, 0); p.play(flute, tune, .22, 32); p.play(bell, tune, .09, 32); save(p.done(.18), f'{to}/theme.ogg', .6)
    t = seconds(.35); save(fade(low(rng.normal(size=len(t)), 2400 * np.exp(-t * 9) + 300) * np.exp(-t * 12), .002), f'{to}/snow.ogg', .8)
    for name, says, h in [('hello', 'momo', 210), ('hop', 'uoa', 240), ('throw', 'aei', 260)]: save(voice(says, .11, h, .8), f'{to}/snowman-{name}.ogg', .75)
    save(voice('aaoum', .16, 250, .8, tune=[1.4, 1.1, .9, .7, .5]), f'{to}/snowman-falls.ogg', .7)
def towers(to):
    p = Piece(64, 116); roots = [48, 48, 53, 48, 50, 55, 48, 55]
    for bar in range(16): r = roots[bar % 8]; minor = r == 50; p.play(tuba, [(r, 1), (None, 1), (r - 5, 1), (None, 1)], .42, bar * 4); p.play(horn, [(None, 1), ([r + 12, r + (15 if minor else 16), r + 19], .5), (None, .5), (None, 1), ([r + 12, r + (15 if minor else 16), r + 19], .5), (None, .5)], .07, bar * 4, .6); p.play(drum, [(36, 2), (36, 2)], .5, bar * 4); p.play(snare, [(None, 1), (60, .5), (60, .25), (60, .25), (None, 1), (60, 1)], .18, bar * 4)
    tune = [(72, .75), (72, .25), (76, 1), (79, 1), (76, 1), (77, .75), (76, .25), (74, 1), (72, 2), (77, .75), (77, .25), (81, 1), (84, 1), (81, 1), (79, 1.5), (76, .5), (72, 2), (74, .75), (74, .25), (77, 1), (81, 1), (77, 1), (79, 1), (83, 1), (86, 1), (83, 1), (84, 1), (79, 1), (76, 1), (79, 1), (83, 1), (79, 1), (84, 2)]
    p.play(horn, tune, .18, 0, .8); p.play(flute, [(n + 12, b) for n, b in tune], .20, 32, .8); save(p.done(.15), f'{to}/theme.ogg', .6)
    for name, says, h, size in [('radish', 'iei', 420, .55), ('carrot', 'ieaei', 340, .62), ('pumpkin', 'omoum', 70, 1.35)]: save(voice(says, .10 if size < 1 else .24, h, size), f'{to}/{name}-comes.ogg', .65)
    save(voice('ieou', .09, 520, .55, tune=[1.3, 1, .7, .4]), f'{to}/radish-falls.ogg', .6); save(hall(voice('oaom', .3, 84, 1.35, .05, tune=[1.2, 1, .7, .5]), 1, .3), f'{to}/pumpkin-falls.ogg', .8)

if __name__ == '__main__': globals()[sys.argv[1]](sys.argv[2])
