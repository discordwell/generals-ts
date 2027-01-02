# Jarmen Kell on the combat bike: turban and cloak, and the longest rifle of all across his back.
from vehicles.rider_parts import *
import jarmenkell

REPLACES = DAMAGED = 'uihero_skn rider'
def here(man):
    """One looks down on a bowed head here: his turban is smaller and stands higher over the brow, so that he has a face."""
    old = man.part('turban'); man.parts.remove(old); P = old.net.copy(); P[..., 0] = -.16 + (P[..., 0] + .10) * .90; P[..., 1] *= .92; P[..., 2] = 13.5 + (P[..., 2] - 13.5) * .92 + .26 * np.clip(P[..., 0], 0, 1) * np.clip((14.3 - P[..., 2]) / .6, 0, 1); man.add('turban', P, old.bones, old.paint, fine=1.3)
    face, dark = man.part('head'), man.part('head').paint
    def paint(c): dark(c); c.col = c.col * (1.35 + .75 * step(12.95, 13.40, c.z))[..., None]          # no longer in the shade that it has on foot
    face.paint = paint
make = ride(jarmenkell, 'UIHERO', measure(chest=(-.45, 0, 10.2), neck=(-.55, 0, 11.6), head=(-.55, 0, 11.95), shoulder=(-.55, .45, 11.6), arm=(-.55, 1.65, 11.35), forearm=(-.3, 4.1, 11.15), hand=(.15, 6.15, 11.0), **LEAN), slung=across((-1.74, -2.1, 8.7), (-.10, .62, .78), 1.45, under=True), fix=here, grasp=((.62, -.30, 0, 0, -3), (.14, .07, -.18, 0, 0)), up=26, cover=())
