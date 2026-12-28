import React, { useMemo, useState } from 'react';
import { Copy, Download, FileJson, FileSpreadsheet, FileText, Share2, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n';
import { EXPERIMENT_MAP } from '../physics/catalog';
import { SavedExperimentRun } from '../physics/types';
import {
  computeSummaryStats,
  formatLabReportMarkdown,
  formatSamplesAsCsv,
  formatSamplesAsJson,
  triggerFileDownload,
  type FitReportSummary,
} from '../utils/exportData';
import { encodeShareUrl } from '../utils/urlShare';
import { LiveChart } from './LiveChart';
import { XYAnalysisChart } from './XYAnalysisChart';

const COMPARE_COLORS = ['#2563EB', '#10B981', '#F59E0B', '#EC4899'];

interface DataCenterProps {
  runs: SavedExperimentRun[];
  onDeleteRun: (id: string) => void;
  onOpenInWorkbench: (run: SavedExperimentRun) => void;
}

export const DataCenter: React.FC<DataCenterProps> = ({
  runs,
  onDeleteRun,
  onOpenInWorkbench,
}) => {
  const { locale, t, getExpText } = useI18n();
  const [selectedId, setSelectedId] = useState<string>(runs[0]?.id ?? '');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [chartMode, setChartMode] = useState<'time' | 'xy'>('xy');
  const [fitSummary, setFitSummary] = useState<FitReportSummary | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedRun = useMemo(() => {
    return runs.find((r) => r.id === selectedId) ?? runs[0] ?? null;
  }, [runs, selectedId]);

  const exp = selectedRun ? EXPERIMENT_MAP[selectedRun.experimentId] : null;
  const stats = useMemo(() => {
    if (!selectedRun || !exp) return [];
    return computeSummaryStats(exp, selectedRun.samples);
  }, [selectedRun, exp]);

  const overlaySeries = useMemo(() => {
    if (!selectedRun) return [];
    const primary = [
      {
        id: selectedRun.id,
        label: selectedRun.note || selectedRun.createdAt,
        color: COMPARE_COLORS[0],
        samples: selectedRun.samples,
      },
    ];
    for (const cid of compareIds) {
      if (cid === selectedRun.id) continue;
      const other = runs.find((r) => r.id === cid && r.experimentId === selectedRun.experimentId);
      if (other && primary.length < 4) {
        primary.push({
          id: other.id,
          label: other.note || other.createdAt,
          color: COMPARE_COLORS[primary.length % COMPARE_COLORS.length],
          samples: other.samples,
        });
      }
    }
    return primary;
  }, [selectedRun, compareIds, runs]);

  const notify = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3200);
  };

  const toggleCompare = (run: SavedExperimentRun) => {
    if (!selectedRun || run.experimentId !== selectedRun.experimentId) {
      notify(locale === 'en' ? 'Can only compare runs of the same experiment' : '仅支持叠加对比同一实验的历史记录');
      return;
    }
    setCompareIds((prev) => {
      if (prev.includes(run.id)) return prev.filter((id) => id !== run.id);
      if (prev.length >= 3) return prev;
      return [...prev, run.id];
    });
  };

  const handleExportCsv = () => {
    if (!selectedRun || !exp) return;
    const csv = formatSamplesAsCsv(exp, selectedRun.params, selectedRun.samples);
    triggerFileDownload(`${exp.id}_data_${selectedRun.id.slice(-6)}.csv`, csv, 'text/csv;charset=utf-8;');
    notify(`已导出 CSV 数据表（共 ${selectedRun.samples.length} 行）`);
  };

  const handleExportJson = () => {
    if (!selectedRun || !exp) return;
    const json = formatSamplesAsJson(exp, selectedRun.params, selectedRun.samples);
    triggerFileDownload(
      `${exp.id}_dataset_${selectedRun.id.slice(-6)}.json`,
      json,
      'application/json;charset=utf-8;',
    );
    notify('已导出结构化 JSON 数据集');
  };

  const handleExportMarkdown = () => {
    if (!selectedRun || !exp) return;
    const md = formatLabReportMarkdown(
      exp,
      selectedRun.params,
      selectedRun.samples,
      selectedRun.note,
      fitSummary,
    );
    triggerFileDownload(
      `${exp.id}_report_${selectedRun.id.slice(-6)}.md`,
      md,
      'text/markdown;charset=utf-8;',
    );
    notify('已导出 Markdown 实验报告文档（含拟合分析）');
  };

  const handleCopyCsv = async () => {
    if (!selectedRun || !exp) return;
    const csv = formatSamplesAsCsv(exp, selectedRun.params, selectedRun.samples);
    try {
      await navigator.clipboard.writeText(csv);
      notify('已复制完整 CSV 数据到剪贴板');
    } catch {
      notify('剪贴板受限，请直接点击 CSV 下载按钮');
    }
  };

  const handleCopyLink = async () => {
    if (!selectedRun) return;
    const url = encodeShareUrl(selectedRun.experimentId, selectedRun.params);
    try {
      await navigator.clipboard.writeText(url);
      notify(t('shareCopied'));
    } catch {
      notify(t('shareFallback'));
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-6 py-8">
      <div className="mb-6 flex flex-col gap-3 border-b border-slate-200 dark:border-slate-800 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8] dark:text-sky-400">
            {locale === 'en' ? 'Experiment Data & Analysis Center' : '实验数据采集与分析中心'}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t('dataCenterTitle')}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {t('compareLimitHint')}
          </p>
        </div>
        {feedback && (
          <div
            role="status"
            className="rounded-md border border-emerald-200 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-300"
          >
            {feedback}
          </div>
        )}
      </div>

      {runs.length === 0 || !selectedRun || !exp ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-16 text-center">
          <p className="text-base font-medium text-slate-800 dark:text-slate-100">暂无已保存的实验记录</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            请在“实验台”中运行任意 3D 仿真，并点击右侧“保存本次记录”按钮
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <aside className="lg:col-span-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
              <span>{locale === 'en' ? `Saved (${runs.length})` : `已保存记录 (${runs.length})`}</span>
              <span>localStorage</span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              {runs.map((run) => {
                const isSelected = run.id === selectedRun.id;
                const isCompared = compareIds.includes(run.id);
                const sameExp = run.experimentId === selectedRun.experimentId;
                return (
                  <div
                    key={run.id}
                    className={`flex items-start justify-between gap-2 p-3.5 transition-colors ${
                      isSelected
                        ? 'bg-[#1D4ED8]/6 dark:bg-sky-500/15'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    {!isSelected && sameExp && (
                      <input
                        type="checkbox"
                        checked={isCompared}
                        onChange={() => toggleCompare(run)}
                        title={t('compareOverlay')}
                        aria-label={`${t('compareOverlay')} ${run.note}`}
                        className="mt-1 accent-[#1D4ED8]"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(run.id);
                        setCompareIds([]);
                      }}
                      className="flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{run.stageLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{run.createdAt}</span>
                      </div>
                      <p
                        className={`mt-0.5 text-sm font-semibold ${
                          isSelected ? 'text-[#1D4ED8] dark:text-sky-400' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {run.experimentTitle}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-1">
                        {run.note || '标准实验记录'}
                      </p>
                      <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                        {run.samples.length} samples
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRun(run.id)}
                      aria-label={`删除记录 ${run.experimentTitle}`}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </aside>

          <section className="lg:col-span-8 space-y-6">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex flex-col gap-4 border-b border-slate-100 dark:border-slate-800 pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{getExpText(exp).stageLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getExpText(exp).branch}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{selectedRun.createdAt}</span>
                  </div>
                  <h2 className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">
                    {getExpText(exp).title}
                  </h2>
                  {selectedRun.note && (
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{selectedRun.note}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{t('copyShareLink')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenInWorkbench(selectedRun)}
                    className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    {locale === 'en' ? 'Open in 3D' : '在3D实验台复现'}
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>CSV (Excel)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  <FileJson className="h-3.5 w-3.5" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>{locale === 'en' ? 'Report (.md)' : '实验报告 (.md)'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyCsv}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{locale === 'en' ? 'Copy CSV' : '复制表格数据'}</span>
                </button>
              </div>

              <div className="mt-5 border-t border-slate-100 dark:border-slate-800 pt-4">
                <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {exp.parameters.map((p) => (
                    <div key={p.key} className="font-mono tabular-nums">
                      <span className="font-sans text-slate-500 dark:text-slate-400 mr-1">{p.label}</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {p.symbol} = {(selectedRun.params[p.key] ?? p.defaultValue).toFixed(p.decimals ?? 1)}{' '}
                        {p.unit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {overlaySeries.length > 1
                    ? `${t('compareOverlay')} (${overlaySeries.length})`
                    : locale === 'en'
                      ? 'Analysis Plot'
                      : '物理量曲线分析'}
                </h3>
                <div className="inline-flex rounded-md bg-slate-100 dark:bg-slate-800 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setChartMode('time')}
                    className={`rounded px-2.5 py-1 font-medium ${
                      chartMode === 'time'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {t('chartTime')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('xy')}
                    className={`rounded px-2.5 py-1 font-medium ${
                      chartMode === 'xy'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {t('chartXY')}
                  </button>
                </div>
              </div>
              {chartMode === 'time' ? (
                <LiveChart metrics={exp.metrics} samples={selectedRun.samples} height={220} viewBoxWidth={760} />
              ) : (
                <XYAnalysisChart
                  metrics={exp.metrics}
                  series={overlaySeries}
                  height={240}
                  viewBoxWidth={760}
                  onFitChange={setFitSummary}
                />
              )}
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                {locale === 'en' ? 'Summary Statistics' : '统计特征分析'}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3 font-medium">物理量</th>
                      <th className="py-2 px-3 font-medium text-right">最小值</th>
                      <th className="py-2 px-3 font-medium text-right">最大值</th>
                      <th className="py-2 px-3 font-medium text-right">算术均值</th>
                      <th className="py-2 pl-3 font-medium text-right">标准差</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                    {stats.map((s) => (
                      <tr key={s.key}>
                        <td className="py-2.5 pr-3 font-sans font-medium text-slate-800 dark:text-slate-200">
                          {s.label} ({s.symbol}
                          {s.unit ? `, ${s.unit}` : ''})
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-300">{s.min.toFixed(3)}</td>
                        <td className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-300">{s.max.toFixed(3)}</td>
                        <td className="py-2.5 px-3 text-right text-slate-900 dark:text-white font-semibold">
                          {s.mean.toFixed(3)}
                        </td>
                        <td className="py-2.5 pl-3 text-right text-slate-600 dark:text-slate-400">{s.stdDev.toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {locale === 'en'
                    ? `Raw Samples (first 40 of ${selectedRun.samples.length})`
                    : `原始采样数据明细（展示前 40 行，共 ${selectedRun.samples.length} 行）`}
                </h3>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] dark:text-sky-400 hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{locale === 'en' ? 'Download All' : '下载全部'}</span>
                </button>
              </div>
              <div className="max-h-72 overflow-auto border border-slate-100 dark:border-slate-800 rounded-md">
                <table className="w-full border-collapse text-right font-mono text-xs tabular-nums">
                  <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-2 text-left font-sans font-medium">t (s)</th>
                      {exp.metrics.map((m) => (
                        <th key={m.key} className="px-3 py-2 font-sans font-medium whitespace-nowrap">
                          {m.symbol}
                          {m.unit ? ` (${m.unit})` : ''}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                    {selectedRun.samples.slice(0, 40).map((sample, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                        <td className="px-3 py-1.5 text-left text-slate-500 dark:text-slate-400">
                          {sample.t.toFixed(3)}
                        </td>
                        {exp.metrics.map((m) => (
                          <td key={m.key} className="px-3 py-1.5">
                            {(sample.values[m.key] ?? 0).toFixed(Math.max(m.decimals, 2))}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
