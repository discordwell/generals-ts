# The flag of the SCUD storm, which waves on the mast of the crew's house: a model of its own in the game. Burnt red cloth with a pale rocket that flies out of a dark ring, the sign that is also daubed on the roof of the tower.
from buildings.scud_parts import *

REPLACES = {'whole': ['ubscudstrm_f'], 'damaged': ['ubscudstrm_df'], 'ruin': ['ubscudstrm_ef']}
# The bones one behind the other from the mast on, and where the cloth ends; in the damaged one and in the ruin the mast leans
BONES = {'whole': [(-3.71, 48.82, 37.46), (-3.97, 54.17, 35.94), (-3.25, 58.79, 34.4), (-3.5, 62.3, 33.9)], 'damaged': [(-3.81, 46.1, 41.4), (-4.06, 51.6, 40.6), (-3.34, 56.39, 39.68), (-3.5, 60, 39.2)], 'ruin': [(-4, 42.43, 37.66), (-4.03, 47.96, 37.08), (-3.1, 52.77, 36.5), (-3.5, 56.6, 36)]}

def make(state='whole'):
    b = Building(mud(), state); at = np.array(BONES[state]); b.look |= dict(dusty=0)
    def paint(c):
        u, v = c.y - at[0, 1] - 6.7, c.z - np.interp(c.y, at[:, 1], at[:, 2]); c.lay(c.all, rgb(176, 78, 42), .95); blotch(c, 1.12, .84, .2, 4); c.col = c.col * (1 + .25 * np.sin(c.y * 1.1 + 1) * step(-6, 2, u))[:, None]; way = math.radians(34); x, y = (u + .3) / .56, v / .56; rocket, ring = rocket_sign(x * math.cos(way) - y * math.sin(way), x * math.sin(way) + y * math.cos(way), 4)          # its nose up and ahead; a pale ring on red would be a traffic sign
        c.lay(.9 * ring, rgb(58, 32, 26)); c.lay(rocket, CREAM * 1.04); c.lay(step(4.05, 4.2, np.abs(v)) + step(-6.4, -6.6, u), rgb(96, 46, 28)); c.bare = c.all
        if b.hurt: q = np.hypot(u - 5, v + 2.4) / (2.8 if state == 'damaged' else 3.8) + 1.2 * (cloud(c.P, .5, 9, 2) - .5); c.lay(step(1.4, .9, q), SOOT)
    b.flag({**dict(zip(('FLAG01A', 'FLAG01B', 'FLAG01C'), BONES[state][:3])), None: BONES[state][3]}, 9, paint, 15, .55); return b
