import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  Circle,
  Copy,
  FileJson,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  Share2,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { EXPERIMENT_MAP } from '../physics/catalog';
import { getChallengesForExperiment } from '../physics/challenges';
import { DataSample, ExperimentId, ParamValues } from '../physics/types';
import {
  formatLabReportMarkdown,
  formatSamplesAsCsv,
  formatSamplesAsJson,
  triggerFileDownload,
  type FitReportSummary,
} from '../utils/exportData';
import { encodeShareUrl } from '../utils/urlShare';
import { LiveChart } from './LiveChart';
import { XYAnalysisChart } from './XYAnalysisChart';

export type DeckTab = 'params' | 'chart' | 'challenges' | 'export';

interface WorkbenchDeckProps {
  experimentId: ExperimentId;
  params: ParamValues;
  latestMetrics: Record<string, number>;
  samples: DataSample[];
  activeTab: DeckTab;
  completedChallenges: string[];
  onTabChange: (tab: DeckTab) => void;
  onParamChange: (key: string, value: number) => void;
  onApplyPreset: (values: ParamValues) => void;
  onClearSamples: () => void;
  onSaveRun: (note: string) => void;
  onCompleteChallenge: (id: string) => void;
}

export const WorkbenchDeck: React.FC<WorkbenchDeckProps> = ({
  experimentId,
  params,
  latestMetrics,
  samples,
  activeTab,
  completedChallenges,
  onTabChange,
  onParamChange,
  onApplyPreset,
  onClearSamples,
  onSaveRun,
  onCompleteChallenge,
}) => {
  const { locale, t, getExpText } = useI18n();
  const exp = EXPERIMENT_MAP[experimentId];
  const expText = getExpText(exp);
  const [note, setNote] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<'time' | 'xy'>('time');
  const [fitSummary, setFitSummary] = useState<FitReportSummary | null>(null);
  const [openHints, setOpenHints] = useState<Record<string, boolean>>({});

  const challenges = useMemo(() => getChallengesForExperiment(experimentId), [experimentId]);
  const evaluations = useMemo(
    () =>
      challenges.map((ch) => ({
        challenge: ch,
        result: ch.evaluate({ params, metrics: latestMetrics, samples }),
      })),
    [challenges, params, latestMetrics, samples],
  );

  // Persist newly passed challenges safely inside an effect
  useEffect(() => {
    for (const item of evaluations) {
      if (item.result.passed && !completedChallenges.includes(item.challenge.id)) {
        onCompleteChallenge(item.challenge.id);
      }
    }
  }, [evaluations, completedChallenges, onCompleteChallenge]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (samples.length === 0) {
      showToast(locale === 'en' ? 'No samples yet; run the simulation first' : '当前无采样数据，请先运行仿真');
      return;
    }
    onSaveRun(note.trim() || `${expText.title} 实验记录`);
    setNote('');
    showToast(
      locale === 'en'
        ? `Saved to Data Center (${samples.length} samples)`
        : `已保存至数据中心（共 ${samples.length} 组采样点）`,
    );
  };

  const handleCsv = () => {
    const csv = formatSamplesAsCsv(exp, params, samples);
    triggerFileDownload(`${exp.id}_samples.csv`, csv, 'text/csv;charset=utf-8;');
    showToast(`CSV (${samples.length} rows)`);
  };

  const handleJson = () => {
    const json = formatSamplesAsJson(exp, params, samples);
    triggerFileDownload(`${exp.id}_samples.json`, json, 'application/json;charset=utf-8;');
    showToast('JSON exported');
  };

  const handleMd = () => {
    const md = formatLabReportMarkdown(exp, params, samples, note, fitSummary);
    triggerFileDownload(`${exp.id}_lab_report.md`, md, 'text/markdown;charset=utf-8;');
    showToast('Markdown report exported');
  };

  const handleCopy = async () => {
    const csv = formatSamplesAsCsv(exp, params, samples);
    try {
      await navigator.clipboard.writeText(csv);
      showToast(locale === 'en' ? 'CSV copied to clipboard' : '已复制 CSV 数据至剪贴板');
    } catch {
      showToast(locale === 'en' ? 'Clipboard restricted; use Download CSV' : '剪贴板访问受限，请直接点击 CSV 下载');
    }
  };

  const handleCopyShareLink = async () => {
    const url = encodeShareUrl(experimentId, params);
    try {
      await navigator.clipboard.writeText(url);
      showToast(t('shareCopied'));
    } catch {
      showToast(t('shareFallback'));
    }
  };

  const passedCount = challenges.filter((c) => completedChallenges.includes(c.id)).length;

  return (
    <aside className="flex min-h-0 h-full w-full flex-col border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 lg:w-[372px] lg:shrink-0 lg:border-t-0 lg:border-l">
      {/* 4-Tab Segmented Switch */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-3 py-2.5">
        <div
          className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1"
          role="tablist"
          aria-label="实验控制面板切换"
        >
          {(
            [
              { id: 'params', label: t('tabParams') },
              { id: 'chart', label: t('tabChart') },
              { id: 'challenges', label: `${t('tabChallenges')} ${passedCount}/${challenges.length}` },
              { id: 'export', label: `${t('tabExport')}` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={activeTab === item.id}
              onClick={() => onTabChange(item.id)}
              className={`rounded-md px-1.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap truncate ${
                activeTab === item.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Numeric Readout Strip */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/50 px-4 py-2.5">
        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
          {exp.metrics.slice(0, 4).map((m) => {
            const val = latestMetrics[m.key] ?? 0;
            return (
              <div key={m.key} className="flex items-baseline justify-between gap-1">
                <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {m.label} <span className="font-mono">{m.symbol}</span>
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                  {val.toFixed(m.decimals)}
                  {m.unit ? <span className="ml-0.5 text-[10px] font-normal text-slate-500 dark:text-slate-400">{m.unit}</span> : null}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="mx-4 mt-3 rounded-md border border-emerald-200 dark:border-emerald-700/50 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-300"
        >
          {toast}
        </div>
      )}

      {/* Scrollable Tab Body */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {activeTab === 'params' && (
          <div className="space-y-6">
            <div className="space-y-4">
              {exp.parameters.map((param) => {
                const value = params[param.key] ?? param.defaultValue;
                const inputId = `param-${experimentId}-${param.key}`;
                return (
                  <div key={param.key}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <label htmlFor={inputId} className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {param.label}{' '}
                        <span className="font-mono text-slate-500 dark:text-slate-400">({param.symbol})</span>
                      </label>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#1D4ED8] dark:text-sky-400">
                        {value.toFixed(param.decimals ?? 1)} {param.unit}
                      </span>
                    </div>
                    <input
                      id={inputId}
                      type="range"
                      min={param.min}
                      max={param.max}
                      step={param.step}
                      value={value}
                      onChange={(e) => onParamChange(param.key, parseFloat(e.target.value))}
                      className="w-full"
                    />
                    <div className="mt-0.5 flex justify-between font-mono text-[10px] tabular-nums text-slate-400">
                      <span>{param.min} {param.unit}</span>
                      <span>{param.max} {param.unit}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
              <h2 className="text-xs font-semibold text-slate-900 dark:text-white mb-2.5">
                {t('presetsTitle')}
              </h2>
              <div className="space-y-2">
                {exp.presets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyPreset(preset.values)}
                    className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-left hover:border-[#1D4ED8]/50 hover:bg-[#1D4ED8]/4 dark:hover:bg-sky-500/10 transition-colors"
                  >
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">{preset.name}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{preset.description}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
              <h2 className="text-xs font-semibold text-slate-900 dark:text-white mb-1.5">
                {t('labNoteTitle')}
              </h2>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{exp.summary}</p>
              <p className="mt-2 text-[11px] text-slate-400">{t('labHint')}</p>
            </div>
          </div>
        )}

        {activeTab === 'chart' && (
          <div className="space-y-4">
            <div className="inline-flex w-full rounded-md bg-slate-100 dark:bg-slate-800 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setChartMode('time')}
                className={`flex-1 rounded py-1 font-medium ${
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
                className={`flex-1 rounded py-1 font-medium ${
                  chartMode === 'xy'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {t('chartXY')}
              </button>
            </div>

            {chartMode === 'time' ? (
              <LiveChart metrics={exp.metrics} samples={samples} height={220} />
            ) : (
              <XYAnalysisChart
                metrics={exp.metrics}
                series={[{ id: 'live', label: expText.title, color: '#2563EB', samples }]}
                height={220}
                viewBoxWidth={360}
                onFitChange={setFitSummary}
              />
            )}

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
              <h2 className="text-xs font-semibold text-slate-900 dark:text-white mb-2">
                {t('liveMonitorTitle')}
              </h2>
              <table className="w-full border-collapse text-xs">
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {exp.metrics.map((m) => (
                    <tr key={m.key}>
                      <td className="py-2 text-slate-600 dark:text-slate-300">
                        {m.label} <span className="font-mono text-slate-400">({m.symbol})</span>
                      </td>
                      <td className="py-2 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        {(latestMetrics[m.key] ?? 0).toFixed(m.decimals)}{' '}
                        <span className="font-normal text-slate-500 dark:text-slate-400">{m.unit}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'challenges' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{t('challengeProgress')}</span>
              <span className="font-mono font-semibold text-[#1D4ED8] dark:text-sky-400">
                {passedCount} / {challenges.length}
              </span>
            </div>
            {evaluations.map(({ challenge, result }) => {
              const isCompleted = completedChallenges.includes(challenge.id) || result.passed;
              const hintOpen = Boolean(openHints[challenge.id]);
              return (
                <div
                  key={challenge.id}
                  className={`rounded-lg border p-3.5 transition-colors ${
                    isCompleted
                      ? 'border-emerald-300 dark:border-emerald-700/60 bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {isCompleted ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate-300 dark:text-slate-600 shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {locale === 'en' ? challenge.titleEn : challenge.titleZh}
                        </p>
                        <span
                          className={`text-[10px] font-medium px-1.5 py-0.5 rounded whitespace-nowrap ${
                            isCompleted
                              ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                              : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                          }`}
                        >
                          {isCompleted ? t('challengePassed') : t('challengePending')}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                        {locale === 'en' ? challenge.goalEn : challenge.goalZh}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono text-slate-500 dark:text-slate-400 truncate">
                          {locale === 'en' ? result.statusEn : result.statusZh}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenHints((prev) => ({ ...prev, [challenge.id]: !prev[challenge.id] }))
                          }
                          className="inline-flex items-center gap-0.5 text-[#1D4ED8] dark:text-sky-400 hover:underline shrink-0"
                        >
                          <HelpCircle className="h-3 w-3" />
                          <span>{t('challengeHintToggle')}</span>
                        </button>
                      </div>
                      {hintOpen && (
                        <p className="mt-2 rounded bg-slate-100 dark:bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                          {locale === 'en' ? challenge.hintEn : challenge.hintZh}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'export' && (
          <div className="space-y-5">
            <form onSubmit={handleSave} className="space-y-2.5">
              <label htmlFor="run-note-input" className="block text-xs font-semibold text-slate-900 dark:text-white">
                {locale === 'en'
                  ? `Archive Run (${samples.length} samples)`
                  : `归档当前实验数据（共 ${samples.length} 组采样点）`}
              </label>
              <input
                id="run-note-input"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={locale === 'en' ? 'Optional note…' : '输入实验备注，如：高一(3)班 45° 无阻力对照'}
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1D4ED8] px-3 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  <span>{locale === 'en' ? 'Save Run' : '保存本次记录'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClearSamples}
                  aria-label="清空当前采样缓存"
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{locale === 'en' ? 'Clear' : '清空'}</span>
                </button>
              </div>
            </form>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2">
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-[#1D4ED8]/40 bg-[#1D4ED8]/6 dark:bg-sky-500/10 px-3 py-2 text-xs font-medium text-[#1D4ED8] dark:text-sky-300 hover:bg-[#1D4ED8]/12"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{t('copyShareLink')}</span>
              </button>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
              <h2 className="text-xs font-semibold text-slate-900 dark:text-white mb-2.5">
                {locale === 'en' ? 'Export Files' : '一键导出文件'}
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCsv}
                  disabled={samples.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-45 whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleJson}
                  disabled={samples.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-45 whitespace-nowrap"
                >
                  <FileJson className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-sky-400" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleMd}
                  disabled={samples.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-45 whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                  <span>{locale === 'en' ? 'Report .md' : '实验报告 .md'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={samples.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-45 whitespace-nowrap"
                >
                  <Copy className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
                  <span>{locale === 'en' ? 'Copy CSV' : '复制表格'}</span>
                </button>
              </div>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xs font-semibold text-slate-900 dark:text-white">
                  {locale === 'en' ? 'Live Sample Preview' : '实时数据表预览'}
                </h2>
                <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {samples.length}
                </span>
              </div>
              {samples.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  {locale === 'en' ? 'No samples collected yet' : '尚无采集样本'}
                </p>
              ) : (
                <div className="max-h-56 overflow-auto rounded-md border border-slate-200 dark:border-slate-700">
                  <table className="w-full border-collapse text-right font-mono text-[11px] tabular-nums">
                    <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="px-2 py-1.5 text-left font-sans">t (s)</th>
                        {exp.metrics.slice(0, 3).map((m) => (
                          <th key={m.key} className="px-2 py-1.5 font-sans">
                            {m.symbol}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                      {samples
                        .slice(-12)
                        .reverse()
                        .map((s, idx) => (
                          <tr key={idx}>
                            <td className="px-2 py-1 text-left text-slate-500 dark:text-slate-400">
                              {s.t.toFixed(2)}
                            </td>
                            {exp.metrics.slice(0, 3).map((m) => (
                              <td key={m.key} className="px-2 py-1">
                                {(s.values[m.key] ?? 0).toFixed(m.decimals)}
                              </td>
                            ))}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
