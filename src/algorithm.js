// Pure linear algebra: no DOM, no rendering. Vectors are plain arrays and are
// treated as the COLUMNS of A, so that A = QR holds exactly as written.

export const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
export const scale = (a, s) => a.map((value) => value * s);
export const subtract = (a, b) => a.map((value, i) => value - b[i]);
export const add = (a, b) => a.map((value, i) => value + b[i]);
export const length = (a) => Math.sqrt(dot(a, a));

const RELATIVE_TOLERANCE = 1e-9;

/**
 * Runs Gram-Schmidt and records every teaching step.
 *
 * Step types: start, project, subtract, normalize, finish.
 * `k` is the vector being processed, `j` the basis direction it is measured on.
 * `uCount` / `eCount` say how many columns of U and Q are known after the step.
 */
export function gramSchmidt(vectors) {
  const n = vectors.length;
  const u = [];
  const e = [];
  const r = vectors.map((_, row) => vectors.map((__, col) => (row > col ? 0 : null)));
  const steps = [];
  let rank = 0;

  const push = (step) => steps.push({
    ...step,
    r: r.map((row) => [...row]),
    uCount: u.length,
    eCount: e.length,
  });

  vectors.forEach((v, k) => {
    const tolerance = RELATIVE_TOLERANCE * length(v);
    const usable = e.map((_, j) => j).filter((j) => length(e[j]) > 0);
    let rest = [...v];

    // A direction that collapsed earlier has no shadow to measure.
    e.forEach((_, j) => {
      if (!usable.includes(j)) r[j][k] = 0;
    });

    if (usable.length === 0) {
      const dependent = length(v) === 0;
      u.push([...v]);
      push({ type: 'start', k, rest: [...v], dependent });
    }

    usable.forEach((j, index) => {
      const before = rest;
      const coefficient = dot(v, e[j]);
      const shadow = scale(e[j], coefficient);
      const last = index === usable.length - 1;
      r[j][k] = coefficient;
      push({ type: 'project', k, j, index, before, shadow, coefficient });

      rest = subtract(before, shadow);
      const dependent = last && length(rest) <= tolerance;
      if (dependent) rest = rest.map(() => 0);
      if (last) u.push(rest);
      push({
        type: 'subtract', k, j, index, before, shadow, coefficient, rest, last, dependent,
        next: last ? null : usable[index + 1],
      });
    });

    const norm = length(u[k]);
    const dependent = norm === 0;
    if (!dependent) rank += 1;
    e.push(dependent ? u[k].map(() => 0) : scale(u[k], 1 / norm));
    r[k][k] = norm;
    push({ type: 'normalize', k, rest: u[k], norm, dependent });
  });

  push({ type: 'finish', k: n - 1, rank, dependent: rank < n });
  return { steps, u, e, r, rank };
}

export function formatNumber(value) {
  if (!Number.isFinite(value) || Math.abs(value) < 1e-9) return '0';
  if (Math.abs(value) < 0.001 || Math.abs(value) >= 1e5) return String(Number(value.toPrecision(3)));
  return String(Number(value.toFixed(3)));
}
