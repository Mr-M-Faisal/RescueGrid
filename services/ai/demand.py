"""One-hour rolling forecasts for isolated fictional histories. No database access."""
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from random import Random
from statistics import fmean

for variable in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[variable] = "1"

import sklearn
from sklearn.ensemble import HistGradientBoostingRegressor

WEEK = 7 * 24
TRAIN = 8 * WEEK
VALID = 10 * WEEK
END = 11 * WEEK
START = datetime(2026, 1, 5, tzinfo=timezone(timedelta(hours=5)))


def stamp(hour):
    return (START + timedelta(hours=hour)).isoformat()


def history(seed, zone):
    """Generate counts in completed hours, including hours with no calls."""
    rng = Random(seed * 100 + zone)
    counts = []
    for t in range(END):
        hour, weekday = t % 24, (t // 24) % 7
        peak = (8, 13, 18, 21)[zone % 4]
        rate = 0.025 + 0.012 * (zone % 5)
        if abs(hour - peak) <= 2:
            rate += 0.19
        if weekday >= 5:
            rate *= 1.5 if zone % 2 else 0.65
        if counts and counts[-1] >= 4:
            rate += 0.07
        counts.append(sum(rng.random() < rate for _ in range(16)))
    return counts


def features(counts, t):
    # At the beginning of hour t only observations strictly before t exist.
    return [t % 24, (t // 24) % 7, counts[t-1], counts[t-24],
            counts[t-WEEK], fmean(counts[t-6:t])]


def mae(actual, estimates):
    return fmean(abs(a-b) for a, b in zip(actual, estimates, strict=True))


def evaluate(counts, seed, *, fitted=None):
    means = [fmean(counts[h:TRAIN:WEEK]) for h in range(WEEK)]
    model = HistGradientBoostingRegressor(
        max_iter=60, max_leaf_nodes=10, learning_rate=0.08,
        early_stopping=False, random_state=seed)
    model.fit([features(counts, t) for t in range(WEEK, TRAIN)],
              counts[WEEK:TRAIN])
    if fitted is not None:
        fitted.append({"average": means, "boost": model})
    times = range(TRAIN, END + 1)
    predictions = {
        "average": [means[t % WEEK] for t in times],
        "boost": model.predict([features(counts, t) for t in times]).clip(min=0).tolist()
    }
    cut = VALID - TRAIN
    validation = {k: mae(counts[TRAIN:VALID], v[:cut]) for k, v in predictions.items()}
    winner = min(validation, key=validation.get)
    test = {k: mae(counts[VALID:], v[cut:-1]) for k, v in predictions.items()}
    return dict(counts=counts, validation=validation, test=test, winner=winner,
                estimates={k: [round(x, 4) for x in v[cut:]] for k, v in predictions.items()})


def run(seed, size):
    return dict(simulated=True, sklearn=sklearn.__version__,
                periods=[stamp(t) for t in (0, TRAIN, VALID, END)],
                zones=[evaluate(history(seed, i), seed) for i in range(size)])


if __name__ == "__main__":
    print(json.dumps(run(int(sys.argv[1]), int(sys.argv[2])), allow_nan=False))
