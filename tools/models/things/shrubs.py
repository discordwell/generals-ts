# What grows low in the deserts and gardens of the first game: a creeper that lies on the ground, tumbleweeds, cacti (low.py). Zero Hour counts them among its trees and finds no picture for them, so nobody sees them there, and nobody should see ours.
from things.low import *

def creeper(f, tones, ground, bare=.1):
    """Leaves of a plant that lies on the ground: ragged at its border, open here and there."""
    f.hole[:] = 1; f.col[:] = ground; d = np.minimum(np.minimum(f.u, f.w - f.u), np.minimum(f.v, f.h - f.v)); keep = (d / 34 + 1.5 * (f.noise(26, 9, 3) - .5) > .36) & (f.patch(bare, 15, 4, .01) < .5); g = np.random.default_rng(f.seed); mine = np.ones((f.h, f.w)); under = f.col * (1 + .5 * (f.noise(7, 2) - .5))[..., None]; f.hole[:] = 1
    f.leaves(tones, 8, int(f.w * f.h / 17), long=1.7); f.hole = np.where(keep, f.hole, 1); deep = keep & (f.hole > .5); f.col = np.where(deep[..., None], under, f.col); f.hole = np.where(deep, 0, f.hole); f.dim(f.noise(34, 7, 2) * 2 - .8, .74); f.lies[:] = .55
def vines(f): creeper(f, [rgb(30, 50, 13), rgb(52, 79, 22), rgb(75, 106, 31), rgb(106, 133, 47)], rgb(34, 48, 16))
def tangle(f):
    """A ball of dry twigs."""
    f.hole[:] = 1; f.col[:] = rgb(112, 84, 52); g = np.random.default_rng(6); c = f.w / 2
    for i in range(150):
        r, a, o, e = f.w * g.uniform(.24, .485), g.uniform(0, 6.3), g.uniform(-.2, .2, 2) * f.w * .5, g.uniform(.45, 1); x, y = f.u - c - o[0], f.v - c - o[1]; p, q = (x * np.cos(a) + y * np.sin(a)) , (-x * np.sin(a) + y * np.cos(a)) / e; d = np.abs(np.hypot(p, q) - r); way = (np.arctan2(q, p) - g.uniform(0, 6.3)) % (2 * np.pi); on = step(1.5, .7, d) * (way < g.uniform(1.2, 3.6)) * (np.hypot(f.u - c, f.v - c) < c - 2); f.lay(on, rgb(206, 166, 106) * g.uniform(.6, 1.15)); f.hole *= 1 - (on > .5)
def cactus(f): t = (f.u / f.w * 9) % 1; f.fill(rgb(74, 98, 44), .1, 14); f.dim(f.all, .45 + .75 * np.sin(np.pi * t)); f.lay(.85 * np.exp(-((t - .5) / .1) ** 2), rgb(196, 186, 92)); f.lay(step(.07, .0, f.v / f.h), rgb(206, 166, 66)); f.foot(.6, .12)

FIELDS = packed({}, 0, 256, vines=(192, 144), cactus=(64, 128), tangle=(112, 112))
PAGE = Page('shrubs', 256, FIELDS, {n: globals()[n] for n in FIELDS}, holes=('vines', 'tangle'))

def mat(b): X, Y = np.meshgrid(np.linspace(-16.9, 16.9, 4), np.linspace(-12.5, 12.5, 3)); b.net(np.dstack([X, Y, V((.2, .3, .9, .3), (.3, .9, .5, 1.1), (.9, .4, 1.1, .3))]), 'vines', round_=80)
def ball(b):
    """Three upright sheets that cross each other and one that lies, lit as the round thing that they are."""
    b.up = .8
    for a in np.radians((20, 80, 140)): c, s = np.cos(a) * 7.8, np.sin(a) * 7.8; b.face([(-c, -s, 1.6), (c, s, 1.6), (c, s, 13.4), (-c, -s, 13.4)], 'tangle', whole=True, both=True)
    b.face([(-7.6, -7.6, 7.8), (7.6, -7.6, 7.8), (7.6, 7.6, 7.8), (-7.6, 7.6, 7.8)], 'tangle', whole=True)
def cacti(b):
    for x, y, r, h in ((.3, .2, 1.25, 15.), (-2.2, -.4, .9, 5.), (1.2, -1.5, .7, 2.6)):
        with b.placed(x, y): b.lathe([(r, -.3), (r, h * .94), (.02, h)], 6, 'cactus', round_=70)

ALL = {'pmvines01': mat, 'pmtmbweed02': ball, 'pmcactus': cacti}
