# The houses of villages and farms that stand on maps with snow, as they are there (village_parts.py, `seasons`): the same programs, each state with `_snow`. They are a family of their own for make.py, so that a map in snow has one picture with the roofs of winter on it, and a map in summer does not carry them.
from houses import village_parts

HOUSES = {house: how.split()[0] + ''.join(f' {state}_snow' for state in how.split()[1:]) for house in village_parts.SNOWED for how in [village_parts.HOUSES[house]]}
