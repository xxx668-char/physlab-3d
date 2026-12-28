import React, { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import type { DataSample, MetricDef } from '../physics/types';
import { fitCurve, type FitModelType } from '../utils/curveFit';
import type { FitReportSummary } from '../utils/exportData';

export interface XYSeriesItem {
  id: string;
  label: string;
  color: string;
  samples: DataSample[];
}

interface XYAnalysisChartProps {
  metrics: MetricDef[];
  series: XYSeriesItem[];
  height?: number;
  viewBoxWidth?: number;
  onFitChange?: (summary: FitReportSummary | null) => void;
}

export const XYAnalysisChart: React.FC<XYAnalysisChartProps> = ({
  metrics,
  series,
  height = 230,
  viewBoxWidth = 480,
  onFitChange,
}) => {
  const { locale } = useI18n();
  const [xKey, setXKey] = useState<string>('t');
  const [yKey, setYKey] = useState<string>(metrics[1]?.key ?? metrics[0]?.key ?? 't');
  const [fitModel, setFitModel] = useState<FitModelType>('none');

  // Keep axis keys valid when experiment changes
  useEffect(() => {
    const validKeys = new Set(['t', ...metrics.map((m) => m.key)]);
    if (!validKeys.has(xKey)) setXKey('t');
    if (!validKeys.has(yKey) || yKey === 't') {
      setYKey(metrics[1]?.key ?? metrics[0]?.key ?? 't');
    }
  }, [metrics, xKey, yKey]);

  const axisOptions = useMemo(
    () => [
      { key: 't', label: locale === 'en' ? 'Time t (s)' : '时间 t (s)' },
      ...metrics.map((m) => ({
        key: m.key,
        label: `${m.symbol}${m.unit ? ` (${m.unit})` : ''} · ${m.label}`,
      })),
    ],
    [metrics, locale],
  );

  const getVal = (s: DataSample, key: string): number =>
    key === 't' ? s.t : (s.values[key] ?? NaN);

  const primarySeries = series[0];
  const fitResult = useMemo(() => {
    if (!primarySeries || fitModel === 'none') return null;
    const pts = primarySeries.samples
      .map((s) => ({ x: getVal(s, xKey), y: getVal(s, yKey) }))
      .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    return fitCurve(pts, fitModel);
  }, [primarySeries, xKey, yKey, fitModel]);

  useEffect(() => {
    if (!onFitChange) return;
    if (!fitResult) {
      onFitChange(null);
      return;
    }
    const xLabel = axisOptions.find((o) => o.key === xKey)?.label ?? xKey;
    const yLabel = axisOptions.find((o) => o.key === yKey)?.label ?? yKey;
    onFitChange({
      xLabel,
      yLabel,
      equation: fitResult.equation,
      rSquared: fitResult.rSquared,
      rmse: fitResult.rmse,
    });
  }, [fitResult, xKey, yKey, axisOptions, onFitChange]);

  const padL = 48;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = viewBoxWidth - padL - padR;
  const plotH = height - padT - padB;

  const { minX, maxX, minY, maxY, renderedSeries, fitPath } = useMemo(() => {
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;

    const extracted = series.map((item) => {
      const pts = item.samples
        .slice(-240)
        .map((s) => ({ x: getVal(s, xKey), y: getVal(s, yKey) }))
        .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
      for (const p of pts) {
        if (p.x < x0) x0 = p.x;
        if (p.x > x1) x1 = p.x;
        if (p.y < y0) y0 = p.y;
        if (p.y > y1) y1 = p.y;
      }
      return { ...item, pts };
    });

    if (!Number.isFinite(x0) || !Number.isFinite(y0)) {
      return {
        minX: 0,
        maxX: 1,
        minY: 0,
        maxY: 1,
        renderedSeries: [],
        fitPath: '',
      };
    }

    if (Math.abs(x1 - x0) < 1e-6) {
      x0 -= 1;
      x1 += 1;
    }
    if (Math.abs(y1 - y0) < 1e-6) {
      y0 -= 1;
      y1 += 1;
    } else {
      const margin = (y1 - y0) * 0.12;
      y0 -= margin;
      y1 += margin;
    }

    const toPx = (x: number, y: number) => ({
      px: padL + ((x - x0) / (x1 - x0)) * plotW,
      py: padT + (1 - (y - y0) / (y1 - y0)) * plotH,
    });

    const mapped = extracted.map((item) => {
      const pathD = item.pts
        .map((p, idx) => {
          const { px, py } = toPx(p.x, p.y);
          return `${idx === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`;
        })
        .join(' ');
      // Downsample scatter dots for visual clarity
      const stride = Math.max(1, Math.floor(item.pts.length / 45));
      const dots = item.pts
        .filter((_, idx) => idx % stride === 0)
        .map((p) => toPx(p.x, p.y));
      return { id: item.id, label: item.label, color: item.color, pathD, dots };
    });

    let curveD = '';
    if (fitResult) {
      const steps = 80;
      const parts: string[] = [];
      for (let i = 0; i <= steps; i++) {
        const xv = x0 + (i / steps) * (x1 - x0);
        const yv = fitResult.predict(xv);
        if (!Number.isFinite(yv)) continue;
        const { px, py } = toPx(xv, Math.max(y0 - (y1 - y0), Math.min(y1 + (y1 - y0), yv)));
        parts.push(`${parts.length === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`);
      }
      curveD = parts.join(' ');
    }

    return {
      minX: x0,
      maxX: x1,
      minY: y0,
      maxY: y1,
      renderedSeries: mapped,
      fitPath: curveD,
    };
  }, [series, xKey, yKey, plotW, plotH, fitResult]);

  const totalPoints = series.reduce((acc, s) => acc + s.samples.length, 0);

  return (
    <div className="w-full space-y-2.5">
      {/* Axis & Curve Fit Controls */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <span>{locale === 'en' ? 'X Axis' : '横轴 (X)'}</span>
          <select
            value={xKey}
            onChange={(e) => setXKey(e.target.value)}
            className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
          >
            {axisOptions.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <span>{locale === 'en' ? 'Y Axis' : '纵轴 (Y)'}</span>
          <select
            value={yKey}
            onChange={(e) => setYKey(e.target.value)}
            className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
          >
            {metrics.map((m) => (
              <option key={m.key} value={m.key}>
                {m.symbol}
                {m.unit ? ` (${m.unit})` : ''} · {m.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <span>{locale === 'en' ? 'Regression Fit' : '最小二乘拟合'}</span>
          <select
            value={fitModel}
            onChange={(e) => setFitModel(e.target.value as FitModelType)}
            className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
          >
            <option value="none">{locale === 'en' ? 'None' : '无拟合'}</option>
            <option value="linear">{locale === 'en' ? 'Linear (ax+b)' : '线性拟合'}</option>
            <option value="quadratic">{locale === 'en' ? 'Quadratic (ax²+bx+c)' : '二次多项式'}</option>
            <option value="exponential">{locale === 'en' ? 'Exponential (ae^bx)' : '指数拟合'}</option>
            <option value="sine">{locale === 'en' ? 'Sine (A sin(ωx+φ)+C)' : '正弦拟合'}</option>
          </select>
        </label>
      </div>

      {/* Series Legend */}
      {series.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {series.map((s) => (
            <span
              key={s.id}
              className="inline-flex items-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 text-slate-700 dark:text-slate-200"
            >
              <span className="h-2 w-2 rounded-xs" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}

      {/* Plot Surface */}
      <div className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2">
        {totalPoints < 2 ? (
          <div
            style={{ height }}
            className="flex items-center justify-center text-xs text-slate-400"
          >
            {locale === 'en'
              ? 'Run simulation to collect data points for X-Y plotting'
              : '请先运行仿真采集数据点以绘制 X-Y 相图与拟合曲线'}
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${viewBoxWidth} ${height}`}
            className="w-full h-auto block"
            role="img"
            aria-label="X-Y analysis chart with curve fit"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const y = padT + frac * plotH;
              const val = maxY - frac * (maxY - minY);
              return (
                <g key={frac}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={viewBoxWidth - padR}
                    y2={y}
                    stroke="#CBD5E1"
                    strokeOpacity="0.45"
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
              x2={viewBoxWidth - padR}
              y2={height - padB}
              stroke="#94A3B8"
              strokeWidth="1"
            />

            <text
              x={padL}
              y={height - 10}
              textAnchor="start"
              fill="#64748B"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {minX.toFixed(1)}
            </text>
            <text
              x={padL + plotW / 2}
              y={height - 10}
              textAnchor="middle"
              fill="#64748B"
              fontSize="10"
            >
              {xKey}
            </text>
            <text
              x={viewBoxWidth - padR}
              y={height - 10}
              textAnchor="end"
              fill="#64748B"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {maxX.toFixed(1)}
            </text>

            {renderedSeries.map((s) => (
              <g key={s.id}>
                {s.pathD && (
                  <path
                    d={s.pathD}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2"
                    strokeOpacity="0.85"
                  />
                )}
                {s.dots.map((d, idx) => (
                  <circle key={idx} cx={d.px} cy={d.py} r="2.2" fill={s.color} opacity="0.8" />
                ))}
              </g>
            ))}

            {fitPath && (
              <path
                d={fitPath}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2.4"
                strokeDasharray="6 4"
              />
            )}
          </svg>
        )}
      </div>

      {/* Fit Stats Bar */}
      {fitResult && (
        <div className="rounded-md border border-amber-300/60 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs">
          <div className="font-mono font-semibold text-amber-900 dark:text-amber-200 break-all">
            {fitResult.equation}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 font-mono text-[11px] text-amber-800 dark:text-amber-300 tabular-nums">
            <span>R² = {fitResult.rSquared.toFixed(4)}</span>
            <span>RMSE = {fitResult.rmse.toFixed(4)}</span>
          </div>
        </div>
      )}
    </div>
  );
};
