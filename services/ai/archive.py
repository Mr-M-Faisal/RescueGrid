"""Recreate the frozen research models locally from synthetic histories only."""
import json
import sys
from pathlib import Path
import joblib
from demand import END, TRAIN, VALID, evaluate, history, sklearn, stamp

root = Path(__file__).resolve().parents[2]
fixture = json.loads((root / "services/simulation/fixtures/faisalabad.json").read_text())
seed = 42
fitted = []
zones = [evaluate(history(seed, i), seed, fitted=fitted)
         for i in range(len(fixture["forecast"][0]))]
selected = [[zone["estimates"][zone["winner"]][h] for zone in zones]
            for h in range(END - VALID + 1)]
if selected != fixture["forecast"]:
    raise RuntimeError("Model outputs differ from the frozen research input")
version = "rg-hourly-v1"
out = root / ".local" / "models" / version
out.mkdir(parents=True, exist_ok=True)
joblib.dump(fitted, out / "seed-42.joblib", compress=3)
print(json.dumps(dict(version=version, seed=seed, sklearn=sklearn.__version__,
                      python=sys.version.split()[0], hours=len(selected),
                      boundaries=[stamp(t) for t in (0, TRAIN, VALID, END)],
                      zones=[dict(winner=z["winner"], validation=z["validation"],
                                  test=z["test"]) for z in zones])))
