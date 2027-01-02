# What the old palace has in common, its wall and its gate: the red of its walls, the dark gold of its tiles, the pale carved stone of its foot, so that they join the game's own corner tower
from houses.asia_faces import *
from buildings.china_parts import post

CRIMSON, TILES_, RIDGE_, STONE, GREEN_, GILT = rgb(150, 26, 21), rgb(140, 93, 25), rgb(160, 110, 34), rgb(190, 186, 176), rgb(44, 86, 74), rgb(204, 156, 62)
def glazed_tiles(pitch=1.75, row=2.7, seed=3):
    """Half-round tiles in straight rows down the slope, dark between them, each of its own gold"""
    def paint(c): q = one(np.floor(c.t / pitch + .5), np.floor(c.s / row), seed); c.lay(c.all, TILES_, .55); c.col = c.col * (.5 + .72 * ridges(c.t, pitch) ** .8 * (.84 + .32 * q))[:, None]; c.lay(.5 * (one(np.floor(c.t / pitch + .5), np.floor(c.s / row), seed + 5) > .86), rgb(126, 66, 20)); joints(c, (row, c.s, 0), dark=.26, wide=.34); blotch(c, 1.08, .84, .09, seed)
    return paint
def red(c): c.lay(c.all, CRIMSON, .85); blotch(c, 1.1, .84, .08, 4); streaks(c, c.z.max(), .35, CRIMSON * .5, 8)
def carved(z0, z1, wide=5.2):
    """Pale stone in plates, a frame cut into each, a ledge above and below"""
    def paint(c): plaster(STONE, 5)(c); up = np.abs(c.N[:, 2]) < .5; k = (c.z - z0) / (z1 - z0); u = np.abs((c.t / wide) % 1 - .5) * wide; c.lay(.5 * up * band(.26, .3, k, .01), DARK); c.lay(.7 * up * band(.8, .85, k, .01), DARK); frame = band(.36, .74, k, .01) * step(wide * .42, wide * .4, u); c.lay(.28 * up * frame, DARK); c.lay(.5 * up * band(.43, .67, k, .01) * step(wide * .35, wide * .33, u), STONE * 1.12); joints(c, (wide, c.t, wide / 2), dark=.3)
    return paint
