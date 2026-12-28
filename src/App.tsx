import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bot, Calculator, Download, Globe, Menu, Moon, SlidersHorizontal, Sun, X } from 'lucide-react';
import { AiTutorDrawer } from './components/AiTutorDrawer';
import { CurriculumLibrary } from './components/CurriculumLibrary';
import { DataCenter } from './components/DataCenter';
import { LabTheoryView } from './components/LabTheoryView';
import { PhysicsToolboxModal } from './components/PhysicsToolboxModal';
import { PhysicsViewport3D } from './components/PhysicsViewport3D';
import { DeckTab, WorkbenchDeck } from './components/WorkbenchDeck';
import { useI18n } from './i18n';
import { EXPERIMENT_MAP, EXPERIMENTS, getDefaultParams } from './physics/catalog';
import { loadCompletedChallenges, saveCompletedChallenges } from './physics/challenges';
import { extractMetrics } from './physics/engines';
import {
  DataSample,
  EducationStage,
  ExperimentId,
  ParamValues,
  SavedExperimentRun,
  SimState,
} from './physics/types';
import { loadSavedRuns, saveRuns } from './utils/storage';
import { applyTheme, loadTheme, saveTheme, type ThemeMode } from './utils/theme';
import { decodeShareParams } from './utils/urlShare';

type AppPage = 'workbench' | 'curriculum' | 'data' | 'theory';

const MAX_LIVE_SAMPLES = 400;

export default function App() {
  const { locale, toggleLocale, t, getExpText } = useI18n();

  const initialShared = useMemo(
    () => (typeof window !== 'undefined' ? decodeShareParams(window.location.search) : {}),
    [],
  );

  const [page, setPage] = useState<AppPage>('workbench');
  const [experimentId, setExperimentId] = useState<ExperimentId>(
    initialShared.experimentId ?? 'projectile',
  );
  const [params, setParams] = useState<ParamValues>(() =>
    initialShared.params ?? getDefaultParams(initialShared.experimentId ?? 'projectile'),
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1);
  const [resetToken, setResetToken] = useState<number>(0);
  const [stepToken, setStepToken] = useState<number>(0);

  const [railStage, setRailStage] = useState<'all' | EducationStage>('all');
  const [deckTab, setDeckTab] = useState<DeckTab>('params');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [toolboxOpen, setToolboxOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [completedChallenges, setCompletedChallenges] = useState<string[]>(() =>
    loadCompletedChallenges(),
  );

  const [latestMetrics, setLatestMetrics] = useState<Record<string, number>>({});
  const [samples, setSamples] = useState<DataSample[]>([]);
  const [savedRuns, setSavedRuns] = useState<SavedExperimentRun[]>(() => loadSavedRuns());

  useEffect(() => {
    applyTheme(theme);
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveRuns(savedRuns);
  }, [savedRuns]);

  useEffect(() => {
    saveCompletedChallenges(completedChallenges);
  }, [completedChallenges]);

  const handleCompleteChallenge = useCallback((id: string) => {
    setCompletedChallenges((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const railExperiments = useMemo(() => {
    if (railStage === 'all') return EXPERIMENTS;
    return EXPERIMENTS.filter((e) => e.stage === railStage);
  }, [railStage]);

  const handleSelectExperiment = useCallback((id: ExperimentId, customParams?: ParamValues) => {
    setExperimentId(id);
    setParams(customParams ? { ...customParams } : getDefaultParams(id));
    setSamples([]);
    setIsPlaying(true);
    setPage('workbench');
    setMobileRailOpen(false);
  }, []);

  const handleParamChange = useCallback(
    (key: string, value: number) => {
      setParams((prev) => {
        const next = { ...prev, [key]: value };
        const resetRule = EXPERIMENT_MAP[experimentId]?.autoResetParams;
        if (
          resetRule === 'all' ||
          (Array.isArray(resetRule) && resetRule.includes(key))
        ) {
          setSamples([]);
          setResetToken((n) => n + 1);
        }
        return next;
      });
    },
    [experimentId],
  );

  const handleApplyPreset = useCallback((presetValues: ParamValues) => {
    setParams({ ...presetValues });
    setSamples([]);
    setIsPlaying(true);
    setResetToken((n) => n + 1);
  }, []);

  const handleReset = useCallback(() => {
    setSamples([]);
    setResetToken((n) => n + 1);
  }, []);

  const handleStepOnce = useCallback(() => {
    setIsPlaying(false);
    setStepToken((n) => n + 1);
  }, []);

  const handleTelemetryUpdate = useCallback(
    (emittedExpId: ExperimentId, state: SimState, newSample?: DataSample) => {
      if (emittedExpId !== experimentId) return;
      setLatestMetrics(extractMetrics(experimentId, state, params));
      if (newSample) {
        setSamples((prev) => {
          if (prev.length > 0) {
            const last = prev[prev.length - 1];
            if (newSample.t < last.t) {
              return [newSample];
            }
            if (last.t === newSample.t) {
              return prev;
            }
          }
          if (prev.length >= MAX_LIVE_SAMPLES) {
            return [...prev.slice(prev.length - MAX_LIVE_SAMPLES + 1), newSample];
          }
          return [...prev, newSample];
        });
      }
    },
    [experimentId, params],
  );

  const handleSaveRun = useCallback(
    (note: string) => {
      const exp = EXPERIMENT_MAP[experimentId];
      const now = new Date();
      const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate(),
      ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes(),
      ).padStart(2, '0')}`;

      const newRun: SavedExperimentRun = {
        id: `run-${Date.now()}`,
        experimentId,
        experimentTitle: exp.title,
        stageLabel: exp.stageLabel,
        createdAt: stamp,
        params: { ...params },
        samples: [...samples],
        note,
      };
      setSavedRuns((prev) => [newRun, ...prev]);
    },
    [experimentId, params, samples],
  );

  const handleDeleteRun = useCallback((id: string) => {
    setSavedRuns((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const handleOpenRunInWorkbench = useCallback(
    (run: SavedExperimentRun) => {
      handleSelectExperiment(run.experimentId, run.params);
    },
    [handleSelectExperiment],
  );

  const handlePrimaryExportAction = () => {
    if (page === 'workbench') {
      setDeckTab('export');
    } else {
      setPage('data');
    }
    setMobileMenuOpen(false);
  };

  const navItems: Array<{ id: AppPage; label: string }> = [
    { id: 'workbench', label: t('navWorkbench') },
    { id: 'curriculum', label: t('navCurriculum') },
    { id: 'data', label: t('navData') },
    { id: 'theory', label: t('navTheory') },
  ];

  const activeExp = EXPERIMENT_MAP[experimentId];
  const activeExpText = getExpText(activeExp);

  return (
    <div
      className={`${
        page === 'workbench' ? 'min-h-screen lg:h-screen lg:overflow-hidden' : 'min-h-screen'
      } flex flex-col bg-[#F7F8FA] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100`}
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 lg:px-5 flex items-center justify-between gap-4">
        <a
          href="#workbench"
          onClick={(e) => {
            e.preventDefault();
            setPage('workbench');
          }}
          className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          {t('brand')}
        </a>

        <nav className="hidden md:flex items-center gap-6" aria-label="主导航">
          {navItems.map((item) => {
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPage(item.id)}
                className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[#1D4ED8] dark:text-sky-400'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#1D4ED8] dark:bg-sky-400"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setToolboxOpen(true)}
            title={t('toolboxBtn')}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">{t('toolboxBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => setAiOpen(true)}
            title={t('aiTutorBtn')}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">{t('aiTutorBtn')}</span>
          </button>

          <button
            type="button"
            onClick={toggleLocale}
            title="Switch Language (中/EN)"
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locale === 'zh' ? 'EN' : '中'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            aria-label={theme === 'light' ? '切换深色主题' : '切换浅色主题'}
            className="inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={handlePrimaryExportAction}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('exportBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? '关闭菜单' : '打开导航菜单'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="移动端导航"
          className="md:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 flex flex-col gap-1"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setPage(item.id);
                setMobileMenuOpen(false);
              }}
              className={`rounded-md px-3 py-2 text-left text-sm font-medium ${
                page === item.id
                  ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-sky-400'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 flex flex-col">
        {page === 'workbench' && (
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row lg:overflow-hidden">
            {/* Mobile compact experiment selector trigger */}
            <div className="lg:hidden flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5">
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeExpText.stageLabel} · {activeExpText.branch}
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {activeExpText.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileRailOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{mobileRailOpen ? t('collapseDir') : t('switchLab')}</span>
              </button>
            </div>

            {/* Left Compact Curriculum Rail */}
            <aside
              aria-label="全学段物理实验目录"
              className={`${
                mobileRailOpen ? 'flex' : 'hidden'
              } lg:flex w-full lg:w-[252px] lg:shrink-0 min-h-0 flex-col border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900`}
            >
              <div className="border-b border-slate-200 dark:border-slate-800 p-3">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
                  {t('filterByStage')}
                </p>
                <div
                  className="grid grid-cols-5 gap-1 rounded-md bg-slate-100 dark:bg-slate-800 p-1"
                  role="group"
                  aria-label="学段切换"
                >
                  {(
                    [
                      { id: 'all', label: t('stageAll') },
                      { id: 'elementary', label: t('stageElem') },
                      { id: 'middle', label: t('stageMid') },
                      { id: 'high', label: t('stageHigh') },
                      { id: 'university', label: t('stageUni') },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setRailStage(st.id)}
                      className={`rounded py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        railStage === st.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {railExperiments.map((exp) => {
                  const active = exp.id === experimentId;
                  const txt = getExpText(exp);
                  return (
                    <button
                      key={exp.id}
                      type="button"
                      onClick={() => handleSelectExperiment(exp.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`w-full px-3.5 py-3 text-left transition-colors ${
                        active
                          ? 'bg-[#1D4ED8]/8 dark:bg-sky-500/15'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className={active ? 'font-semibold text-[#1D4ED8] dark:text-sky-400' : ''}>
                          {txt.stageLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{txt.branch}</span>
                      </div>
                      <p
                        className={`mt-0.5 text-sm font-medium leading-snug ${
                          active ? 'text-[#1D4ED8] dark:text-sky-300 font-semibold' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {txt.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {txt.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {t('totalLabsPrefix')} {EXPERIMENTS.length} {t('totalLabsSuffix')}
                </span>
                <button
                  type="button"
                  onClick={() => setPage('curriculum')}
                  className="font-medium text-[#1D4ED8] dark:text-sky-400 hover:underline whitespace-nowrap"
                >
                  {t('allSyllabusLink')}
                </button>
              </div>
            </aside>

            {/* Center 3D Interactive Stage */}
            <div className="flex-1 min-h-[420px] lg:min-h-0 flex flex-col">
              <PhysicsViewport3D
                experimentId={experimentId}
                params={params}
                isPlaying={isPlaying}
                speedMultiplier={speedMultiplier}
                resetToken={resetToken}
                stepToken={stepToken}
                onTogglePlay={() => setIsPlaying((p) => !p)}
                onReset={handleReset}
                onStepOnce={handleStepOnce}
                onSpeedChange={setSpeedMultiplier}
                onTelemetryUpdate={handleTelemetryUpdate}
                onParamChange={handleParamChange}
              />
            </div>

            {/* Right Control, Chart, Challenges & Export Deck */}
            <WorkbenchDeck
              experimentId={experimentId}
              params={params}
              latestMetrics={latestMetrics}
              samples={samples}
              activeTab={deckTab}
              completedChallenges={completedChallenges}
              onTabChange={setDeckTab}
              onParamChange={handleParamChange}
              onApplyPreset={handleApplyPreset}
              onClearSamples={() => setSamples([])}
              onSaveRun={handleSaveRun}
              onCompleteChallenge={handleCompleteChallenge}
            />
          </div>
        )}

        {page === 'curriculum' && (
          <CurriculumLibrary
            activeExperimentId={experimentId}
            onSelectExperiment={(id) => handleSelectExperiment(id)}
          />
        )}

        {page === 'data' && (
          <DataCenter
            runs={savedRuns}
            onDeleteRun={handleDeleteRun}
            onOpenInWorkbench={handleOpenRunInWorkbench}
          />
        )}

        {page === 'theory' && (
          <LabTheoryView
            experimentId={experimentId}
            onSelectExperiment={(id) => {
              setExperimentId(id);
              setParams(getDefaultParams(id));
              setSamples([]);
            }}
            onBackToWorkbench={() => setPage('workbench')}
          />
        )}
      </main>

      <PhysicsToolboxModal open={toolboxOpen} onClose={() => setToolboxOpen(false)} />
      <AiTutorDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        experiment={activeExp}
        params={params}
        latestMetrics={latestMetrics}
        sampleCount={samples.length}
      />
    </div>
  );
}
