import React, { useMemo, useState } from 'react';
import { DataSample, MetricDef } from '../physics/types';

interface LiveChartProps {
  metrics: MetricDef[];
  samples: DataSample[];
  height?: number;
  viewBoxWidth?: number;
}

export const LiveChart: React.FC<LiveChartProps> = ({
  metrics,
  samples,
  height = 210,
  viewBoxWidth = 420,
}) => {
  const chartMetrics = useMemo(
    () => metrics.filter((m) => m.chartable !== false).slice(0, 3),
    [metrics],
  );
  const [hiddenKeys, setHiddenKeys] = useState<Record<string, boolean>>({});

  const visibleMetrics = chartMetrics.filter((m) => !hiddenKeys[m.key]);

  const toggleMetric = (key: string) => {
    setHiddenKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const width = viewBoxWidth;
  const padL = 44;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const { minT, maxT, minY, maxY, paths } = useMemo(() => {
    const slice = samples.slice(-160);
    if (slice.length < 2 || visibleMetrics.length === 0) {
      return { minT: 0, maxT: 1, minY: 0, maxY: 10, paths: [] as Array<{ key: string; color: string; d: string }> };
    }

    const t0 = slice[0].t;
    const t1 = Math.max(t0 + 0.1, slice[slice.length - 1].t);

    let yMin = Infinity;
    let yMax = -Infinity;
    for (const s of slice) {
      for (const m of visibleMetrics) {
        const v = s.values[m.key];
        if (typeof v === 'number' && Number.isFinite(v)) {
          if (v < yMin) yMin = v;
          if (v > yMax) yMax = v;
        }
      }
    }
    if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
      yMin = 0;
      yMax = 10;
    }
    if (Math.abs(yMax - yMin) < 1e-4) {
      yMin -= 1;
      yMax += 1;
    } else {
      const margin = (yMax - yMin) * 0.12;
      yMin -= margin;
      yMax += margin;
    }

    const built = visibleMetrics.map((m) => {
      const pts: string[] = [];
      for (let i = 0; i < slice.length; i++) {
        const s = slice[i];
        const v = s.values[m.key] ?? 0;
        const x = padL + ((s.t - t0) / (t1 - t0)) * plotW;
        const y = padT + (1 - (v - yMin) / (yMax - yMin)) * plotH;
        pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
      }
      return { key: m.key, color: m.color, d: pts.join(' ') };
    });

    return { minT: t0, maxT: t1, minY: yMin, maxY: yMax, paths: built };
  }, [samples, visibleMetrics, plotW, plotH]);

  return (
    <div className="w-full">
      {/* Interactive series toggles */}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {chartMetrics.map((m) => {
          const isHidden = !!hiddenKeys[m.key];
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => toggleMetric(m.key)}
              className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                isHidden
                  ? 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-400 line-through'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <span
                className="inline-block h-2 w-2 rounded-xs shrink-0"
                style={{ backgroundColor: isHidden ? '#CBD5E1' : m.color }}
                aria-hidden="true"
              />
              <span>
                {m.label} ({m.symbol})
              </span>
            </button>
          );
        })}
      </div>

      {/* SVG Plot */}
      <div className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2">
        {samples.length < 2 ? (
          <div
            style={{ height }}
            className="flex items-center justify-center text-xs text-slate-400"
          >
            点击“运行”或“单步”采集实验数据点以绘制实时曲线
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto block"
            role="img"
            aria-label="实验物理量随时间变化实时曲线图"
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const y = padT + frac * plotH;
              const val = maxY - frac * (maxY - minY);
              return (
                <g key={frac}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={width - padR}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 6}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="#64748B"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {val.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* Axes */}
            <line
              x1={padL}
              y1={padT}
              x2={padL}
              y2={height - padB}
              stroke="#94A3B8"
              strokeWidth="1"
            />
            <line
              x1={padL}
              y1={height - padB}
              x2={width - padR}
              y2={height - padB}
              stroke="#94A3B8"
              strokeWidth="1"
            />

            {/* X-axis time labels */}
            <text
              x={padL}
              y={height - 8}
              textAnchor="start"
              fill="#64748B"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {minT.toFixed(1)}s
            </text>
            <text
              x={padL + plotW / 2}
              y={height - 8}
              textAnchor="middle"
              fill="#64748B"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              时间 t (s)
            </text>
            <text
              x={width - padR}
              y={height - 8}
              textAnchor="end"
              fill="#64748B"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {maxT.toFixed(1)}s
            </text>

            {/* Data curves */}
            {paths.map((p) => (
              <path
                key={p.key}
                d={p.d}
                fill="none"
                stroke={p.color}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
          </svg>
        )}
      </div>
    </div>
  );
};
