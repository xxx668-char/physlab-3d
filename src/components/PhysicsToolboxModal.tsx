import React, { useMemo, useState } from 'react';
import { Calculator, Check, Copy, Ruler, X } from 'lucide-react';
import { useI18n } from '../i18n';

interface PhysicsToolboxModalProps {
  open: boolean;
  onClose: () => void;
}

const CONSTANTS = [
  { symbol: 'g', nameZh: '标准重力加速度', nameEn: 'Standard gravity', value: '9.80665', unit: 'm/s²' },
  { symbol: 'G', nameZh: '万有引力常数', nameEn: 'Gravitational constant', value: '6.67430e-11', unit: 'N·m²/kg²' },
  { symbol: 'c', nameZh: '真空光速', nameEn: 'Speed of light', value: '299792458', unit: 'm/s' },
  { symbol: 'e', nameZh: '元电荷', nameEn: 'Elementary charge', value: '1.602176634e-19', unit: 'C' },
  { symbol: 'mₑ', nameZh: '电子静质量', nameEn: 'Electron mass', value: '9.1093837e-31', unit: 'kg' },
  { symbol: 'mₚ', nameZh: '质子静质量', nameEn: 'Proton mass', value: '1.6726219e-27', unit: 'kg' },
  { symbol: 'Nₐ', nameZh: '阿伏伽德罗常数', nameEn: 'Avogadro constant', value: '6.02214076e23', unit: 'mol⁻¹' },
  { symbol: 'kᵦ', nameZh: '玻尔兹曼常数', nameEn: 'Boltzmann constant', value: '1.380649e-23', unit: 'J/K' },
  { symbol: 'R', nameZh: '摩尔气体常数', nameEn: 'Molar gas constant', value: '8.3144626', unit: 'J/(mol·K)' },
  { symbol: 'h', nameZh: '普朗克常数', nameEn: 'Planck constant', value: '6.62607015e-34', unit: 'J·s' },
  { symbol: 'ε₀', nameZh: '真空介电常数', nameEn: 'Vacuum permittivity', value: '8.8541878e-12', unit: 'F/m' },
  { symbol: 'μ₀', nameZh: '真空磁导率', nameEn: 'Vacuum permeability', value: '1.2566371e-6', unit: 'H/m' },
];

type ConvCat = 'length' | 'speed' | 'force' | 'energy' | 'pressure' | 'angle' | 'temp';

const UNIT_DEFS: Record<
  Exclude<ConvCat, 'temp'>,
  { labelZh: string; labelEn: string; units: Record<string, number> }
> = {
  length: { labelZh: '长度', labelEn: 'Length', units: { m: 1, cm: 0.01, mm: 0.001, km: 1000, nm: 1e-9, AU: 1.4959787e11 } },
  speed: { labelZh: '速度', labelEn: 'Speed', units: { 'm/s': 1, 'km/h': 1 / 3.6, 'cm/s': 0.01, 'mph': 0.44704 } },
  force: { labelZh: '力', labelEn: 'Force', units: { N: 1, kN: 1000, dyn: 1e-5, lbf: 4.44822 } },
  energy: { labelZh: '能量', labelEn: 'Energy', units: { J: 1, kJ: 1000, cal: 4.184, kcal: 4184, eV: 1.60218e-19, kWh: 3.6e6 } },
  pressure: { labelZh: '压强', labelEn: 'Pressure', units: { Pa: 1, kPa: 1000, MPa: 1e6, atm: 101325, bar: 1e5, mmHg: 133.322 } },
  angle: { labelZh: '角度', labelEn: 'Angle', units: { deg: 1, rad: 180 / Math.PI, grad: 0.9 } },
};

export const PhysicsToolboxModal: React.FC<PhysicsToolboxModalProps> = ({ open, onClose }) => {
  const { locale } = useI18n();
  const [tab, setTab] = useState<'constants' | 'units' | 'calc'>('constants');
  const [copiedSym, setCopiedSym] = useState<string | null>(null);

  // Unit converter state
  const [cat, setCat] = useState<ConvCat>('length');
  const [fromUnit, setFromUnit] = useState('m');
  const [toUnit, setToUnit] = useState('cm');
  const [inputVal, setInputVal] = useState('1');

  // Quick calculator state
  const [projV0, setProjV0] = useState(18);
  const [projDeg, setProjDeg] = useState(45);
  const [projG, setProjG] = useState(9.8);
  const [ohmE, setOhmE] = useState(12);
  const [ohmR, setOhmR] = useState(6);
  const [lensU, setLensU] = useState(4.8);
  const [lensF, setLensF] = useState(2.0);
  const [gasN, setGasN] = useState(0.2);
  const [gasT, setGasT] = useState(300);
  const [gasV, setGasV] = useState(4.5);

  const unitList = useMemo(() => {
    if (cat === 'temp') return ['K', '°C', '°F'];
    return Object.keys(UNIT_DEFS[cat].units);
  }, [cat]);

  const convertedValue = useMemo(() => {
    const val = Number(inputVal);
    if (!Number.isFinite(val)) return '—';
    if (cat === 'temp') {
      let k = val;
      if (fromUnit === '°C') k = val + 273.15;
      if (fromUnit === '°F') k = (val - 32) * (5 / 9) + 273.15;
      if (toUnit === '°C') return (k - 273.15).toFixed(4);
      if (toUnit === '°F') return ((k - 273.15) * (9 / 5) + 32).toFixed(4);
      return k.toFixed(4);
    }
    const factors = UNIT_DEFS[cat].units;
    const base = val * (factors[fromUnit] ?? 1);
    const out = base / (factors[toUnit] ?? 1);
    return Math.abs(out) >= 1e5 || (Math.abs(out) > 0 && Math.abs(out) < 1e-4)
      ? out.toExponential(4)
      : out.toFixed(5).replace(/\.?0+$/, '');
  }, [cat, fromUnit, toUnit, inputVal]);

  if (!open) return null;

  const handleCatChange = (next: ConvCat) => {
    setCat(next);
    if (next === 'temp') {
      setFromUnit('°C');
      setToUnit('K');
    } else {
      const keys = Object.keys(UNIT_DEFS[next].units);
      setFromUnit(keys[0]);
      setToUnit(keys[1] ?? keys[0]);
    }
  };

  const copyConst = async (sym: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedSym(sym);
      window.setTimeout(() => setCopiedSym(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const rad = (projDeg * Math.PI) / 180;
  const projRange = (projV0 * projV0 * Math.sin(2 * rad)) / Math.max(0.1, projG);
  const projHeight = (Math.pow(projV0 * Math.sin(rad), 2)) / (2 * Math.max(0.1, projG));
  const ohmI = ohmE / Math.max(0.05, ohmR);
  const ohmP = ohmI * ohmI * ohmR;
  const lensV = Math.abs(lensU - lensF) < 0.01 ? Infinity : (lensU * lensF) / (lensU - lensF);
  const gasP = (gasN * 8.31446 * gasT) / Math.max(0.1, gasV); // kPa

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={locale === 'en' ? 'Physics Toolbox' : '物理实用工具箱'}
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-[#1D4ED8] dark:text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {locale === 'en' ? 'Physics Reference Toolbox' : '物理常量、单位换算与公式速算'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={locale === 'en' ? 'Close' : '关闭'}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-slate-200 dark:border-slate-800 px-5 pt-2.5">
          <div className="inline-flex gap-1 rounded-t-lg bg-slate-100 dark:bg-slate-800 p-1">
            {(
              [
                { id: 'constants', label: locale === 'en' ? 'SI Constants' : '物理常量表' },
                { id: 'units', label: locale === 'en' ? 'Unit Converter' : '单位换算' },
                { id: 'calc', label: locale === 'en' ? 'Formula Calc' : '公式速算' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === item.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'constants' && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                    <th className="py-2 pr-3">{locale === 'en' ? 'Symbol' : '符号'}</th>
                    <th className="py-2 px-2">{locale === 'en' ? 'Constant' : '物理常量'}</th>
                    <th className="py-2 px-2 text-right">{locale === 'en' ? 'Value' : '数值'}</th>
                    <th className="py-2 px-2">{locale === 'en' ? 'Unit' : '单位'}</th>
                    <th className="py-2 pl-2 text-right">{locale === 'en' ? 'Copy' : '复制'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {CONSTANTS.map((c) => (
                    <tr key={c.symbol} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-2 pr-3 font-mono font-semibold text-[#1D4ED8] dark:text-sky-400">{c.symbol}</td>
                      <td className="py-2 px-2 text-slate-700 dark:text-slate-200">
                        {locale === 'en' ? c.nameEn : c.nameZh}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                        {c.value}
                      </td>
                      <td className="py-2 px-2 font-mono text-slate-500 dark:text-slate-400">{c.unit}</td>
                      <td className="py-2 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => copyConst(c.symbol, c.value)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {copiedSym === c.symbol ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'units' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {(['length', 'speed', 'force', 'energy', 'pressure', 'angle', 'temp'] as ConvCat[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => handleCatChange(k)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium ${
                      cat === k
                        ? 'border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Ruler className="h-3 w-3" />
                    {k === 'temp'
                      ? locale === 'en'
                        ? 'Temp'
                        : '温度'
                      : locale === 'en'
                        ? UNIT_DEFS[k].labelEn
                        : UNIT_DEFS[k].labelZh}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
                  <span>{locale === 'en' ? 'Input' : '输入数值'}</span>
                  <input
                    type="number"
                    value={inputVal}
                    onChange={(e) => setInputVal(e.target.value)}
                    className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-sm text-slate-900 dark:text-white"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
                  <span>{locale === 'en' ? 'From' : '源单位'}</span>
                  <select
                    value={fromUnit}
                    onChange={(e) => setFromUnit(e.target.value)}
                    className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    {unitList.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
                  <span>{locale === 'en' ? 'To' : '目标单位'}</span>
                  <select
                    value={toUnit}
                    onChange={(e) => setToUnit(e.target.value)}
                    className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    {unitList.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {inputVal || 0} {fromUnit} =
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#1D4ED8] dark:text-sky-400">
                  {convertedValue} <span className="text-base font-medium">{toUnit}</span>
                </p>
              </div>
            </div>
          )}

          {tab === 'calc' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3.5 space-y-2">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {locale === 'en' ? 'Ideal Projectile (h₀=0)' : '理想抛体射程 (h₀=0)'}
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  <input type="number" value={projV0} onChange={(e) => setProjV0(Number(e.target.value))} aria-label="v0" className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-slate-900 dark:text-white" />
                  <input type="number" value={projDeg} onChange={(e) => setProjDeg(Number(e.target.value))} aria-label="theta" className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-slate-900 dark:text-white" />
                  <input type="number" step="0.1" value={projG} onChange={(e) => setProjG(Number(e.target.value))} aria-label="g" className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-slate-900 dark:text-white" />
                </div>
                <p className="font-mono text-[#1D4ED8] dark:text-sky-400">
                  R = {projRange.toFixed(2)} m · H = {projHeight.toFixed(2)} m
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3.5 space-y-2">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {locale === 'en' ? "Ohm's Law & Power" : '欧姆定律与功率 (E, R)'}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <input type="number" value={ohmE} onChange={(e) => setOhmE(Number(e.target.value))} aria-label="E" className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-slate-900 dark:text-white" />
                  <input type="number" step="0.5" value={ohmR} onChange={(e) => setOhmR(Number(e.target.value))} aria-label="R" className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-slate-900 dark:text-white" />
                </div>
                <p className="font-mono text-[#1D4ED8] dark:text-sky-400">
                  I = {ohmI.toFixed(2)} A · P = {ohmP.toFixed(2)} W
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3.5 space-y-2">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {locale === 'en' ? 'Thin Lens (u, f)' : '薄透镜公式 (u, f)'}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <input type="number" step="0.1" value={lensU} onChange={(e) => setLensU(Number(e.target.value))} aria-label="u" className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-slate-900 dark:text-white" />
                  <input type="number" step="0.1" value={lensF} onChange={(e) => setLensF(Number(e.target.value))} aria-label="f" className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-slate-900 dark:text-white" />
                </div>
                <p className="font-mono text-[#1D4ED8] dark:text-sky-400">
                  v = {Number.isFinite(lensV) ? `${lensV.toFixed(2)} dm` : '∞'}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3.5 space-y-2">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {locale === 'en' ? 'Ideal Gas PV = nRT (n, T, V)' : '理想气体状态方程 (n, T, V)'}
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  <input type="number" step="0.05" value={gasN} onChange={(e) => setGasN(Number(e.target.value))} aria-label="n" className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-slate-900 dark:text-white" />
                  <input type="number" step="10" value={gasT} onChange={(e) => setGasT(Number(e.target.value))} aria-label="T" className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-slate-900 dark:text-white" />
                  <input type="number" step="0.2" value={gasV} onChange={(e) => setGasV(Number(e.target.value))} aria-label="V" className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono text-slate-900 dark:text-white" />
                </div>
                <p className="font-mono text-[#1D4ED8] dark:text-sky-400">
                  P = {gasP.toFixed(1)} kPa
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
