import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useI18n } from '../i18n';
import { EXPERIMENT_MAP, EXPERIMENTS } from '../physics/catalog';
import { ExperimentId } from '../physics/types';

interface LabTheoryViewProps {
  experimentId: ExperimentId;
  onSelectExperiment: (id: ExperimentId) => void;
  onBackToWorkbench: () => void;
}

export const LabTheoryView: React.FC<LabTheoryViewProps> = ({
  experimentId,
  onSelectExperiment,
  onBackToWorkbench,
}) => {
  const { t, getExpText } = useI18n();
  const exp = EXPERIMENT_MAP[experimentId];
  const txt = getExpText(exp);

  return (
    <div className="mx-auto max-w-[1100px] px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-[#1D4ED8] dark:text-sky-400">{txt.stageLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{exp.gradeRange}</span>
            <span aria-hidden="true">·</span>
            <span>{txt.branch}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {txt.title}
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackToWorkbench}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{t('theoryBackBtn')}</span>
        </button>
      </div>

      <div className="mb-8 flex flex-wrap items-center gap-1.5" role="group" aria-label="切换实验讲义">
        {EXPERIMENTS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectExperiment(item.id)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              item.id === experimentId
                ? 'border-[#1D4ED8] bg-[#1D4ED8]/8 dark:bg-sky-500/15 text-[#1D4ED8] dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300'
            }`}
          >
            {getExpText(item).title}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-8">
          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">01. 核心物理模型与控制方程</h2>
            <p className="mt-3 rounded-md bg-slate-900 dark:bg-slate-950 px-4 py-3 font-mono text-sm text-sky-300 overflow-x-auto">
              {exp.formula}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{exp.summary}</p>
          </section>

          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">02. 课堂实验操作步骤</h2>
            <ol className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300 list-decimal pl-5">
              {exp.procedureSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </section>

          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">03. 探究思考题</h2>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300 list-disc pl-5">
              {exp.inquiryQuestions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="lg:col-span-4 space-y-6">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">教学目标</h2>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 list-disc pl-4">
              {exp.learningObjectives.map((obj, idx) => (
                <li key={idx}>{obj}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">实验物理量与国际单位 (SI)</h2>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                  <th className="py-1.5 font-medium">符号</th>
                  <th className="py-1.5 font-medium">物理量</th>
                  <th className="py-1.5 font-medium text-right">单位</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {exp.parameters.map((p) => (
                  <tr key={p.key}>
                    <td className="py-2 font-mono font-semibold text-[#1D4ED8] dark:text-sky-400">{p.symbol}</td>
                    <td className="py-2">{p.label}</td>
                    <td className="py-2 text-right font-mono text-slate-500 dark:text-slate-400">{p.unit || '-'}</td>
                  </tr>
                ))}
                {exp.metrics.map((m) => (
                  <tr key={m.key}>
                    <td className="py-2 font-mono font-semibold text-slate-900 dark:text-white">{m.symbol}</td>
                    <td className="py-2">{m.label}</td>
                    <td className="py-2 text-right font-mono text-slate-500 dark:text-slate-400">{m.unit || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </aside>
      </div>
    </div>
  );
};
