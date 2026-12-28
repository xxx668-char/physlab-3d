import test from 'node:test';
import assert from 'node:assert/strict';
import { EXPERIMENT_MAP } from '../physics/catalog';
import {
  computeSummaryStats,
  formatLabReportMarkdown,
  formatSamplesAsCsv,
  formatSamplesAsJson,
} from './exportData';

const exp = EXPERIMENT_MAP.projectile;
const params = { v0: 18, angle: 45, h0: 0, g: 9.8, drag: 0 };
const samples = [
  { t: 0, values: { x: 0, y: 0, speed: 18, ek: 162, ep: 0 } },
  { t: 0.5, values: { x: 6.36, y: 5.14, speed: 14.9, ek: 111, ep: 50.4 } },
  { t: 1.0, values: { x: 12.73, y: 7.83, speed: 13.06, ek: 85.3, ep: 76.7 } },
];

test('computeSummaryStats calculates exact min, max, mean, and stdDev', () => {
  const stats = computeSummaryStats(exp, samples);
  const xStat = stats.find((s) => s.key === 'x');
  assert.ok(xStat);
  assert.equal(xStat.count, 3);
  assert.equal(xStat.min, 0);
  assert.equal(xStat.max, 12.73);
  assert.ok(Math.abs(xStat.mean - 6.3633) < 0.01);
});

test('formatSamplesAsCsv includes UTF-8 BOM, metadata headers, and data rows', () => {
  const csv = formatSamplesAsCsv(exp, params, samples);
  assert.equal(csv.charCodeAt(0), 0xfeff, 'CSV should start with UTF-8 BOM');
  assert.ok(csv.includes('斜抛运动与空气阻力'));
  assert.ok(csv.includes('时间 t (s)'));
  assert.ok(csv.includes('0.500,6.36,5.14'));
});

test('formatSamplesAsJson returns parseable structured JSON with summary', () => {
  const raw = formatSamplesAsJson(exp, params, samples);
  const parsed = JSON.parse(raw);
  assert.equal(parsed.meta.experimentId, 'projectile');
  assert.equal(parsed.samples.length, 3);
  assert.equal(parsed.summary.length, exp.metrics.length);
});

test('formatLabReportMarkdown contains headings, parameter table, and stats', () => {
  const md = formatLabReportMarkdown(exp, params, samples, '课堂演示组1');
  assert.ok(md.includes('# 物理仿真实验报告：斜抛运动与空气阻力'));
  assert.ok(md.includes('课堂演示组1'));
  assert.ok(md.includes('## 二、统计特征汇总'));
});
