// Small exercise fleets allow an exact search over moves and a unit-mask dispatch DP.
export const limits = { target: 360, minimum: 720, cap: 2, penalty: 0.08 };
export function coverage(units, weights, rules = limits) {
  let covered = 0;
  const gaps = [];
  const rows = weights.map((demand, z) => {
    let seconds = null,
      unit = null;
    for (const u of units) {
      const value = u.times[z];
      if (value != null && (seconds === null || value < seconds)) {
        seconds = value;
        unit = u.name;
      }
    }
    if (seconds === null || seconds > rules.minimum) gaps.push(z);
    if (seconds !== null && seconds <= rules.target) covered += demand;
    return { unit, seconds, demand };
  });
  return { rows, covered, gaps };
}
export function optimize(units, weights, rules = limits) {
  const before = coverage(units, weights, rules);
  let best = null;
  const trial = [];
  function search(i, meters) {
    if (i === units.length) {
      const after = coverage(trial, weights, rules);
      if (after.gaps.length) return;
      const score = after.covered - (meters / 1000) * rules.penalty;
      if (
        !best ||
        score > best.score ||
        (score === best.score && meters < best.meters)
      )
        best = { score, meters, after, choices: [...trial] };
      return;
    }
    const u = units[i];
    const choices =
      u.fixed !== undefined
        ? [u.fixed]
        : [null, ...u.options.map((o) => o.site)];
    for (const site of choices) {
      const move =
        site === null ? null : u.options.find((o) => o.site === site);
      if (site !== null && (!move || u.moves >= rules.cap)) continue;
      trial.push({ name: u.name, times: move ? move.times : u.times, move });
      search(i + 1, meters + (move?.meters || 0));
      trial.pop();
    }
  }
  search(0, 0);
  return {
    before,
    feasible: !!best,
    after: best?.after ?? before,
    moves: (best?.choices || [])
      .filter((u) => u.move)
      .map(({ name, move }) => ({
        name,
        site: move.site,
        meters: move.meters,
        seconds: move.seconds,
      })),
  };
}

// A state captures the cheapest matching for each used fleet subset.
// Serve distinct calls first, then maximize filled slots, then minimize cost.
export function joint(units, jobs, weights, rules = limits) {
  const initial = coverage(units, weights, rules).covered;
  let states = new Map([[0, { served: 0, cost: 0, pairs: [] }]]);
  for (const [j, job] of jobs.entries()) {
    const next = new Map(states);
    for (const [mask, state] of states) {
      const add = (start, used, cost, pairs) => {
        if (pairs.length) {
          const prev = next.get(used),
            served = state.served + 1;
          if (
            !prev ||
            served > prev.served ||
            (served === prev.served && cost < prev.cost)
          )
            next.set(used, { served, cost, pairs: state.pairs.concat(pairs) });
        }
        if (pairs.length === job.slots) return;
        for (let i = start; i < units.length; i++) {
          const seconds = job.times[i];
          if (used & (1 << i) || seconds == null) continue;
          add(i + 1, used | (1 << i), cost + seconds, [
            ...pairs,
            { i, j, seconds },
          ]);
        }
      };
      add(0, mask, state.cost, []);
    }
    states = next;
  }
  let best;
  for (const [mask, state] of states) {
    const remaining = coverage(
      units.filter((_, i) => !(mask & (1 << i))),
      weights,
      rules,
    );
    const lost = Math.max(0, initial - remaining.covered);
    const score = state.cost + 60 * lost;
    if (
      !best ||
      state.served > best.served ||
      (state.served === best.served &&
        (state.pairs.length > best.pairs.length ||
          (state.pairs.length === best.pairs.length && score < best.score)))
    )
      best = { ...state, lost, score, remaining };
  }
  return best;
}
