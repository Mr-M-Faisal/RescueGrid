"""Generate reproducible fictional inputs without submitting reports."""
from random import Random


def generate(seed, count=500):
    rng = Random(seed)
    minute = 0
    for index in range(count):
        minute += rng.randint(0, 6)
        yield dict(simulated=True, sequence=index, minute=minute,
                   landmark=rng.choice(["Canal Road", "Clock Tower", "D Ground", "University Road"]),
                   casualties=rng.randint(1, 4))
