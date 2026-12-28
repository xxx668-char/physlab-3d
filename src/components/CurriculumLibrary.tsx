import React, { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { getExperimentPlugin } from '../experiments';
import { useI18n } from '../i18n';
import { EXPERIMENTS, FULL_SYLLABUS, STAGE_META } from '../physics/catalog';
import { EducationStage, ExperimentId } from '../physics/types';

interface CurriculumLibraryProps {
  activeExperimentId: ExperimentId;
  onSelectExperiment: (id: ExperimentId) => void;
}

function DefaultDiagramFallback() {
  return (
    <svg viewBox="0 0 220 96" className="w-full h-24 text-slate-400" aria-hidden="true">
      <rect x="28" y="18" width="164" height="60" rx="6" fill="none" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="4 4" />
      <circle cx="110" cy="48" r="14" fill="#E2E8F0" />
    </svg>
  );
}

export const CurriculumLibrary: React.FC<CurriculumLibraryProps> = ({
  activeExperimentId,
  onSelectExperiment,
}) => {
  const { locale, t, getExpText } = useI18n();
  const [stageFilter, setStageFilter] = useState<'all' | EducationStage>('all');
  const [branchFilter, setBranchFilter] = useState<string>('全部');
  const [query, setQuery] = useState('');

  const branches = useMemo(() => {
    const set = new Set<string>(['全部']);
    EXPERIMENTS.forEach((e) => set.add(e.branch));
    return Array.from(set);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXPERIMENTS.filter((exp) => {
      if (stageFilter !== 'all' && exp.stage !== stageFilter) return false;
      if (branchFilter !== '全部' && exp.branch !== branchFilter) return false;
      if (!q) return true;
      return (
        exp.title.toLowerCase().includes(q) ||
        exp.summary.toLowerCase().includes(q) ||
        exp.branch.toLowerCase().includes(q) ||
        exp.stageLabel.toLowerCase().includes(q) ||
        exp.formula.toLowerCase().includes(q)
      );
    });
  }, [stageFilter, branchFilter, query]);

  return (
    <div className="mx-auto max-w-[1280px] px-6 py-8">
      {/* Page header */}
      <div className="mb-8 flex flex-col gap-4 border-b border-slate-200 dark:border-slate-800 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8] dark:text-sky-400">
            {locale === 'en' ? '3D Physics Curriculum Library' : '全学段物理仿真课程目录'}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t('curriculumTitle')}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            按义务教育科学课标、普通高中物理课标及理工科大学物理教学大纲编排，支持自由切换学段与分支，点击任意实验即可进入 3D 仿真台进行定量测量。
          </p>
        </div>

        {/* Search input */}
        <div className="relative w-full md:w-72">
          <label htmlFor="curriculum-search" className="sr-only">
            搜索物理实验或公式
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="curriculum-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索实验名称、学段或公式…"
            className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
          />
        </div>
      </div>

      {/* Filter Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 p-1"
          role="group"
          aria-label="按学段筛选"
        >
          {(
            [
              { id: 'all', label: `全部学段 (${EXPERIMENTS.length})` },
              { id: 'elementary', label: '小学科学' },
              { id: 'middle', label: '初中物理' },
              { id: 'high', label: '高中物理' },
              { id: 'university', label: '大学物理' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStageFilter(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                stageFilter === item.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="按物理分支筛选">
          {branches.map((br) => (
            <button
              key={br}
              type="button"
              onClick={() => setBranchFilter(br)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                branchFilter === br
                  ? 'border-[#1D4ED8] bg-[#1D4ED8]/8 dark:bg-sky-500/15 text-[#1D4ED8] dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300'
              }`}
            >
              {br}
            </button>
          ))}
        </div>
      </div>

      {/* Experiment Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-12 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">未找到匹配的物理仿真实验</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">请尝试清除搜索词或切换“全部学段”</p>
          <button
            type="button"
            onClick={() => {
              setStageFilter('all');
              setBranchFilter('全部');
              setQuery('');
            }}
            className="mt-4 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            重置筛选条件
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {filtered.map((exp) => {
            const isCurrent = exp.id === activeExperimentId;
            const txt = getExpText(exp);
            return (
              <article
                key={exp.id}
                className={`flex flex-col justify-between rounded-lg border bg-white dark:bg-slate-900 p-5 transition-colors ${
                  isCurrent
                    ? 'border-[#1D4ED8] ring-1 ring-[#1D4ED8]/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-700 dark:text-slate-200">{txt.stageLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{txt.branch}</span>
                  </div>

                  <h2 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-white">{txt.title}</h2>

                  <div className="my-3 rounded-md bg-slate-50 dark:bg-slate-800/70 p-2">
                    {getExperimentPlugin(exp.id).renderDiagram?.() ?? <DefaultDiagramFallback />}
                  </div>

                  <p className="font-mono text-[11px] text-[#1D4ED8] dark:text-sky-400 truncate" title={exp.formula}>
                    {exp.formula}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-3">
                    {exp.summary}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-400">
                    {exp.parameters.length} {locale === 'en' ? 'params' : '个可调参数'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectExperiment(exp.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] dark:text-sky-400 hover:text-[#1E40AF] whitespace-nowrap shrink-0"
                  >
                    <span>{isCurrent ? (locale === 'en' ? 'Current Lab' : '返回当前实验台') : locale === 'en' ? 'Open 3D' : '进入3D实验'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Full Elementary -> University Progression Syllabus Table */}
      <section className="mt-12">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            四学段物理知识进阶路线图（小学 → 大学）
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            展示从直观定性观察到微积分动力学建模的完整教学衔接结构
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="px-4 py-3">教学学段</th>
                <th className="px-4 py-3">对应年级</th>
                <th className="px-4 py-3">核心知识模块</th>
                <th className="px-4 py-3">数学与实验方法</th>
                <th className="px-4 py-3 text-right">直达 3D 仿真</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs text-slate-700 dark:text-slate-300">
              {FULL_SYLLABUS.map((row) => (
                <tr key={row.stage} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {row.stageLabel}
                    <div className="mt-0.5 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                      {STAGE_META[row.stage].description}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {row.gradeRange}
                  </td>
                  <td className="px-4 py-3.5 leading-relaxed">{row.coreTopics}</td>
                  <td className="px-4 py-3.5 leading-relaxed text-slate-600 dark:text-slate-400">{row.mathTools}</td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex flex-col items-end gap-1">
                      {row.linkedExperimentIds.map((id) => {
                        const target = EXPERIMENTS.find((e) => e.id === id);
                        if (!target) return null;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onSelectExperiment(id)}
                            className="text-xs font-medium text-[#1D4ED8] dark:text-sky-400 hover:underline"
                          >
                            {getExpText(target).title}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
