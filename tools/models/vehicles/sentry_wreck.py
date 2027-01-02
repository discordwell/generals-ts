# What is left of the Sentry drone when it is dead.
from vehicles import sentry

REPLACES = DAMAGED = 'avsentry_d1'
def make(hurt=False): return sentry.make(wreck=True)
def various(hurt=False): from vehicles import brought; return brought.sentry_wreck(make(hurt))
