export type FitModelType = 'none' | 'linear' | 'quadratic' | 'exponential' | 'sine';

export interface Point2D {
  x: number;
  y: number;
}

export interface FitResult {
  model: Exclude<FitModelType, 'none'>;
  equation: string;
  rSquared: number;
  rmse: number;
  coefficients: number[];
  predict: (x: number) => number;
}

function solveLinearSystem(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length;
  const a = matrix.map((row, i) => [...row, rhs[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(a[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(a[r][col]);
      if (v > maxAbs) {
        maxAbs = v;
        pivotRow = r;
      }
    }
    if (maxAbs < 1e-12) return null;
    if (pivotRow !== col) {
      [a[col], a[pivotRow]] = [a[pivotRow], a[col]];
    }
    const pivot = a[col][col];
    for (let c = col; c <= n; c++) {
      a[col][c] /= pivot;
    }
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = a[r][col];
      for (let c = col; c <= n; c++) {
        a[r][c] -= factor * a[col][c];
      }
    }
  }

  return a.map((row) => row[n]);
}

function computeFitStats(points: Point2D[], predict: (x: number) => number) {
  const n = points.length;
  let meanY = 0;
  for (const p of points) meanY += p.y;
  meanY /= n;

  let sse = 0;
  let sst = 0;
  for (const p of points) {
    const err = p.y - predict(p.x);
    sse += err * err;
    const dy = p.y - meanY;
    sst += dy * dy;
  }

  const rSquared =
    sst < 1e-12 ? (sse < 1e-12 ? 1 : 0) : Math.max(0, Math.min(1, 1 - sse / sst));
  const rmse = Math.sqrt(sse / n);
  return { sse, rSquared, rmse };
}

function fmt(num: number): string {
  if (Math.abs(num) < 1e-6) return '0';
  if (Math.abs(num) >= 1000 || Math.abs(num) < 0.01) {
    return num.toExponential(2);
  }
  return num.toFixed(3).replace(/\.?0+$/, '');
}

function fmtSigned(num: number): string {
  if (Math.abs(num) < 1e-6) return '';
  return num >= 0 ? ` + ${fmt(num)}` : ` − ${fmt(Math.abs(num))}`;
}

function solveLinear(points: Point2D[]): FitResult | null {
  if (points.length < 2) return null;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
    sxx += p.x * p.x;
    sxy += p.x * p.y;
  }
  const n = points.length;
  const denom = n * sxx - sx * sx;
  if (Math.abs(denom) < 1e-12) return null;
  const a = (n * sxy - sx * sy) / denom;
  const b = (sy - a * sx) / n;
  const predict = (x: number) => a * x + b;
  const { rSquared, rmse } = computeFitStats(points, predict);
  return {
    model: 'linear',
    equation: `y = ${fmt(a)}x${fmtSigned(b)}`,
    rSquared,
    rmse,
    coefficients: [a, b],
    predict,
  };
}

function solveQuadratic(points: Point2D[]): FitResult | null {
  if (points.length < 3) return null;
  let s0 = 0;
  let s1 = 0;
  let s2 = 0;
  let s3 = 0;
  let s4 = 0;
  let sy = 0;
  let sxy = 0;
  let sx2y = 0;
  for (const p of points) {
    const x2 = p.x * p.x;
    s0 += 1;
    s1 += p.x;
    s2 += x2;
    s3 += x2 * p.x;
    s4 += x2 * x2;
    sy += p.y;
    sxy += p.x * p.y;
    sx2y += x2 * p.y;
  }
  const coeffs = solveLinearSystem(
    [
      [s4, s3, s2],
      [s3, s2, s1],
      [s2, s1, s0],
    ],
    [sx2y, sxy, sy],
  );
  if (!coeffs) return null;
  const [a, b, c] = coeffs;
  const predict = (x: number) => a * x * x + b * x + c;
  const { rSquared, rmse } = computeFitStats(points, predict);
  return {
    model: 'quadratic',
    equation: `y = ${fmt(a)}x²${fmtSigned(b)}x${fmtSigned(c)}`,
    rSquared,
    rmse,
    coefficients: [a, b, c],
    predict,
  };
}

function solveExponential(points: Point2D[]): FitResult | null {
  const pos = points.filter((p) => p.y > 0);
  if (pos.length < 2) return null;
  const logPts = pos.map((p) => ({ x: p.x, y: Math.log(p.y) }));
  const lin = solveLinear(logPts);
  if (!lin) return null;
  const b = lin.coefficients[0];
  const a = Math.exp(lin.coefficients[1]);
  const predict = (x: number) => a * Math.exp(b * x);
  const { rSquared, rmse } = computeFitStats(points, predict);
  return {
    model: 'exponential',
    equation: `y = ${fmt(a)} · e^(${fmt(b)}x)`,
    rSquared,
    rmse,
    coefficients: [a, b],
    predict,
  };
}

function solveSineForOmega(points: Point2D[], omega: number) {
  let sss = 0;
  let scc = 0;
  let ssc = 0;
  let ss1 = 0;
  let sc1 = 0;
  let syS = 0;
  let syC = 0;
  let sy1 = 0;
  const n = points.length;

  for (const p of points) {
    const s = Math.sin(omega * p.x);
    const c = Math.cos(omega * p.x);
    sss += s * s;
    scc += c * c;
    ssc += s * c;
    ss1 += s;
    sc1 += c;
    syS += p.y * s;
    syC += p.y * c;
    sy1 += p.y;
  }

  const sol = solveLinearSystem(
    [
      [sss, ssc, ss1],
      [ssc, scc, sc1],
      [ss1, sc1, n],
    ],
    [syS, syC, sy1],
  );
  if (!sol) return null;
  const [a, b, cOff] = sol;
  const predict = (x: number) => a * Math.sin(omega * x) + b * Math.cos(omega * x) + cOff;
  const stats = computeFitStats(points, predict);
  return { a, b, cOff, omega, predict, ...stats };
}

function solveSine(points: Point2D[]): FitResult | null {
  if (points.length < 5) return null;
  let minX = points[0].x;
  let maxX = points[0].x;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
  }
  const span = maxX - minX;
  if (span < 1e-6) return null;

  const wMin = Math.PI / (2 * span);
  const wMax = (10 * Math.PI) / span;
  const coarseSteps = 90;
  const dw = (wMax - wMin) / coarseSteps;

  let best: ReturnType<typeof solveSineForOmega> = null;
  for (let i = 0; i <= coarseSteps; i++) {
    const w = wMin + i * dw;
    const cand = solveSineForOmega(points, w);
    if (cand && (!best || cand.sse < best.sse)) {
      best = cand;
    }
  }
  if (!best) return null;

  // Fine local refinement around best omega
  const fMin = Math.max(wMin * 0.5, best.omega - 2 * dw);
  const fMax = best.omega + 2 * dw;
  const fineSteps = 24;
  for (let i = 0; i <= fineSteps; i++) {
    const w = fMin + (i / fineSteps) * (fMax - fMin);
    const cand = solveSineForOmega(points, w);
    if (cand && cand.sse < best.sse) {
      best = cand;
    }
  }

  const amp = Math.hypot(best.a, best.b);
  const phi = Math.atan2(best.b, best.a);
  const predict = (x: number) => amp * Math.sin(best.omega * x + phi) + best.cOff;
  return {
    model: 'sine',
    equation: `y = ${fmt(amp)} sin(${fmt(best.omega)}x${fmtSigned(phi)})${fmtSigned(best.cOff)}`,
    rSquared: best.rSquared,
    rmse: best.rmse,
    coefficients: [amp, best.omega, phi, best.cOff],
    predict,
  };
}

export function fitCurve(points: Point2D[], model: FitModelType): FitResult | null {
  if (model === 'none') return null;
  const valid = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  switch (model) {
    case 'linear':
      return solveLinear(valid);
    case 'quadratic':
      return solveQuadratic(valid);
    case 'exponential':
      return solveExponential(valid);
    case 'sine':
      return solveSine(valid);
  }
}
