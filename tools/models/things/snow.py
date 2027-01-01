# What the snowmen of packs/hill throw.
from things.rocks import *

def ball():
    v = Thing(size=128, side=.66, deep=.2, rim=.05, dusty=0.); v.on('ball')
    def skin(c): c.lay(c.all, SNOW * (.92 + .16 * cloud(c.P, .9, 2, 2))[:, None]); c.rough[:] = .95
    v.add(stone(2.1, 2.0, 1.9, 5, blunt=.95), skin, put((0, 0, 0), turned(('z', 20)))); return v
ALL = {'snowball': ball}
