import { ExperimentDefinition, DataSample, ParamValues } from '../physics/types';

export interface MetricSummary {
  key: string;
  label: string;
  symbol: string;
  unit: string;
  min: number;
  max: number;
  mean: number;
  stdDev: number;
  count: number;
}

export function computeSummaryStats(
  exp: ExperimentDefinition,
  samples: DataSample[],
): MetricSummary[] {
  return exp.metrics.map((metric) => {
    const vals = samples
      .map((s) => s.values[metric.key])
      .filter((v) => typeof v === 'number' && Number.isFinite(v));
    if (vals.length === 0) {
      return {
        key: metric.key,
        label: metric.label,
        symbol: metric.symbol,
        unit: metric.unit,
        min: 0,
        max: 0,
        mean: 0,
        stdDev: 0,
        count: 0,
      };
    }
    let min = vals[0];
    let max = vals[0];
    let sum = 0;
    for (const v of vals) {
      if (v < min) min = v;
      if (v > max) max = v;
      sum += v;
    }
    const mean = sum / vals.length;
    let varSum = 0;
    for (const v of vals) {
      const d = v - mean;
      varSum += d * d;
    }
    const stdDev = Math.sqrt(varSum / vals.length);
    return {
      key: metric.key,
      label: metric.label,
      symbol: metric.symbol,
      unit: metric.unit,
      min,
      max,
      mean,
      stdDev,
      count: vals.length,
    };
  });
}

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function formatSamplesAsCsv(
  exp: ExperimentDefinition,
  params: ParamValues,
  samples: DataSample[],
): string {
  const lines: string[] = [];
  lines.push(`# 实验名称,${escapeCsvCell(exp.title)}`);
  lines.push(`# 适用学段,${escapeCsvCell(`${exp.stageLabel} (${exp.gradeRange})`)}`);
  lines.push(`# 核心公式,${escapeCsvCell(exp.formula)}`);

  const paramPairs = exp.parameters
    .map((p) => `${p.symbol}=${(params[p.key] ?? p.defaultValue).toFixed(p.decimals ?? 1)}${p.unit}`)
    .join('; ');
  lines.push(`# 实验参数,${escapeCsvCell(paramPairs)}`);

  const headers = [
    '时间 t (s)',
    ...exp.metrics.map((m) => `${m.label} ${m.symbol}${m.unit ? ` (${m.unit})` : ''}`),
  ];
  lines.push(headers.map(escapeCsvCell).join(','));

  for (const sample of samples) {
    const row = [
      sample.t.toFixed(3),
      ...exp.metrics.map((m) => {
        const val = sample.values[m.key];
        return typeof val === 'number' && Number.isFinite(val)
          ? val.toFixed(Math.max(m.decimals, 2))
          : '';
      }),
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  // UTF-8 BOM for seamless Excel Chinese rendering
  return '\uFEFF' + lines.join('\r\n');
}

export function formatSamplesAsJson(
  exp: ExperimentDefinition,
  params: ParamValues,
  samples: DataSample[],
): string {
  const stats = computeSummaryStats(exp, samples);
  const payload = {
    meta: {
      platform: '格物实验室',
      experimentId: exp.id,
      title: exp.title,
      stage: exp.stageLabel,
      gradeRange: exp.gradeRange,
      branch: exp.branch,
      formula: exp.formula,
      exportedAt: new Date().toISOString(),
      sampleCount: samples.length,
    },
    parameters: exp.parameters.map((p) => ({
      key: p.key,
      label: p.label,
      symbol: p.symbol,
      value: params[p.key] ?? p.defaultValue,
      unit: p.unit,
    })),
    summary: stats,
    samples,
  };
  return JSON.stringify(payload, null, 2);
}

export interface FitReportSummary {
  xLabel: string;
  yLabel: string;
  equation: string;
  rSquared: number;
  rmse: number;
}

export function formatLabReportMarkdown(
  exp: ExperimentDefinition,
  params: ParamValues,
  samples: DataSample[],
  note = '',
  fitSummary?: FitReportSummary | null,
): string {
  const stats = computeSummaryStats(exp, samples);
  const lines: string[] = [];
  lines.push(`# 物理仿真实验报告：${exp.title}`);
  lines.push('');
  lines.push(`- **适用学段**：${exp.stageLabel}（${exp.gradeRange}）`);
  lines.push(`- **物理分支**：${exp.branch}`);
  lines.push(`- **核心方程**：\`${exp.formula}\``);
  lines.push(`- **采样总数**：${samples.length} 组`);
  if (note.trim()) {
    lines.push(`- **实验备注**：${note.trim()}`);
  }
  lines.push('');
  lines.push('## 一、实验参数配置');
  lines.push('');
  lines.push('| 参数名称 | 符号 | 设定值 | 单位 |');
  lines.push('| :--- | :--- | ---: | :--- |');
  for (const p of exp.parameters) {
    const val = params[p.key] ?? p.defaultValue;
    lines.push(`| ${p.label} | ${p.symbol} | ${val.toFixed(p.decimals ?? 1)} | ${p.unit || '-'} |`);
  }
  lines.push('');
  lines.push('## 二、统计特征汇总');
  lines.push('');
  lines.push('| 物理量 | 最小值 | 最大值 | 平均值 | 标准差 | 单位 |');
  lines.push('| :--- | ---: | ---: | ---: | ---: | :--- |');
  for (const s of stats) {
    lines.push(
      `| ${s.label} (${s.symbol}) | ${s.min.toFixed(3)} | ${s.max.toFixed(3)} | ${s.mean.toFixed(3)} | ${s.stdDev.toFixed(3)} | ${s.unit || '-'} |`,
    );
  }
  lines.push('');
  lines.push('## 三、采样数据节选（前 20 条）');
  lines.push('');
  const headerCols = ['时间 t (s)', ...exp.metrics.map((m) => `${m.symbol}${m.unit ? ` (${m.unit})` : ''}`)];
  lines.push(`| ${headerCols.join(' | ')} |`);
  lines.push(`| ${headerCols.map(() => '---:').join(' | ')} |`);
  for (const sample of samples.slice(0, 20)) {
    const row = [
      sample.t.toFixed(3),
      ...exp.metrics.map((m) => (sample.values[m.key] ?? 0).toFixed(Math.max(m.decimals, 2))),
    ];
    lines.push(`| ${row.join(' | ')} |`);
  }
  lines.push('');
  if (fitSummary) {
    lines.push('## 四、在线曲线拟合结果');
    lines.push('');
    lines.push(`- **拟合变量**：${fitSummary.yLabel} 关于 ${fitSummary.xLabel}`);
    lines.push(`- **拟合方程**：\`${fitSummary.equation}\``);
    lines.push(`- **决定系数 R²**：${fitSummary.rSquared.toFixed(5)}`);
    lines.push(`- **均方根误差 RMSE**：${fitSummary.rmse.toFixed(4)}`);
    lines.push('');
    lines.push('## 五、课堂探究思考题');
  } else {
    lines.push('## 四、课堂探究思考题');
  }
  lines.push('');
  exp.inquiryQuestions.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q}`);
  });
  return lines.join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
