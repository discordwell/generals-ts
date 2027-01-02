# The second half of the Asian towns as it stands in snow (asia2_falls.py, `seasons`): the same programs, each state with `_snow`. A family of its own for make.py, so that a map in snow has one picture with the roofs of winter on it, and a map in summer does not carry them. Four houses have no winter in the game either (UNLIT): their files of summer serve for both.
from houses.asia2_parts import HOUSES as ALL, UNLIT

HOUSES = {house: how.split()[0] + ''.join(f' {state}_snow' for state in how.split()[1:] or ('whole', 'damaged', 'ruin', 'rubble')) for house, how in ALL.items() if house not in UNLIT}
