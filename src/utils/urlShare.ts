import { EXPERIMENT_MAP, getDefaultParams } from '../physics/catalog';
import type { ExperimentId, ParamValues } from '../physics/types';

export function encodeShareUrl(
  expId: ExperimentId,
  params: ParamValues,
  baseUrl?: string,
): string {
  const base =
    baseUrl ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://physlab3d.example/');
  const url = new URL(base);
  url.searchParams.set('exp', expId);

  const exp = EXPERIMENT_MAP[expId];
  const pairs: string[] = [];
  if (exp) {
    for (const p of exp.parameters) {
      const v = params[p.key];
      if (typeof v === 'number' && Number.isFinite(v)) {
        pairs.push(`${p.key}:${Number(v.toFixed(4))}`);
      }
    }
  } else {
    for (const [k, v] of Object.entries(params)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        pairs.push(`${k}:${Number(v.toFixed(4))}`);
      }
    }
  }

  if (pairs.length > 0) {
    url.searchParams.set('p', pairs.join(','));
  }
  return url.toString();
}

export function decodeShareParams(search: string): {
  experimentId?: ExperimentId;
  params?: ParamValues;
} {
  const sp = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const expId = sp.get('exp');
  if (!expId || !EXPERIMENT_MAP[expId]) {
    return {};
  }

  const exp = EXPERIMENT_MAP[expId];
  const defaults = getDefaultParams(expId);
  const pRaw = sp.get('p');
  if (!pRaw) {
    return { experimentId: expId, params: defaults };
  }

  const defMap = new Map(exp.parameters.map((p) => [p.key, p]));
  const params: ParamValues = { ...defaults };

  for (const part of pRaw.split(',')) {
    const colon = part.indexOf(':');
    if (colon <= 0) continue;
    const key = part.slice(0, colon).trim();
    const rawVal = Number(part.slice(colon + 1));
    const def = defMap.get(key);
    if (!def || !Number.isFinite(rawVal)) continue;
    params[key] = Math.max(def.min, Math.min(def.max, rawVal));
  }

  return { experimentId: expId, params };
}
