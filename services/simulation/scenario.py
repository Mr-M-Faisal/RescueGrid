"""Generate reproducible fictional inputs without submitting reports."""
from random import Random


def generate(seed, count=500):
    rng = Random(seed)
    minute = 0
    for index in range(count):
        minute += rng.randint(0, 6)
        yield dict(simulated=True, sequence=index, minute=minute,
                   landmark=rng.choice(["Canal Road", "Clock Tower", "D Ground", "University Road"] +
                                       [f"Sector {n}" for n in range(1, 7)]),
                   casualties=rng.randint(1, 4))


if __name__ == "__main__":
    import json
    import sys

    seed, count = map(int, sys.argv[1:])
    service = Random(seed + 1)
    print(json.dumps([dict(call, service=service.randint(6, 20),
                           category=service.choice(["Road collision", "Injury", "Medical emergency"]))
                      for call in generate(seed, count)]))
