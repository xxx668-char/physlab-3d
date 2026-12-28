import type { ExperimentDefinition, ParamValues } from '../physics/types';

export type AiProviderType = 'ollama' | 'openai' | 'gemini';

export interface AiTutorConfig {
  provider: AiProviderType;
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const AI_CONFIG_KEY = 'physlab_ai_config_v1';

export const DEFAULT_AI_CONFIG: AiTutorConfig = {
  provider: 'ollama',
  baseUrl: 'http://localhost:11434',
  model: 'qwen2.5:7b',
  apiKey: '',
};

export function loadAiConfig(): AiTutorConfig {
  try {
    const raw = window.localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_AI_CONFIG };
    const parsed = JSON.parse(raw) as Partial<AiTutorConfig>;
    return {
      provider:
        parsed.provider === 'openai' || parsed.provider === 'gemini' || parsed.provider === 'ollama'
          ? parsed.provider
          : DEFAULT_AI_CONFIG.provider,
      baseUrl: typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim() ? parsed.baseUrl : DEFAULT_AI_CONFIG.baseUrl,
      model: typeof parsed.model === 'string' && parsed.model.trim() ? parsed.model : DEFAULT_AI_CONFIG.model,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
    };
  } catch {
    return { ...DEFAULT_AI_CONFIG };
  }
}

export function saveAiConfig(config: AiTutorConfig): void {
  try {
    window.localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore quota errors
  }
}

export function clearAiConfig(): void {
  try {
    window.localStorage.removeItem(AI_CONFIG_KEY);
  } catch {
    // ignore
  }
}

export function buildExperimentContextPrompt(
  exp: ExperimentDefinition,
  params: ParamValues,
  latestMetrics: Record<string, number>,
  sampleCount: number,
  locale: 'zh' | 'en',
): string {
  const paramLines = exp.parameters
    .map((p) => `${p.symbol} (${p.label}) = ${(params[p.key] ?? p.defaultValue).toFixed(p.decimals ?? 1)} ${p.unit}`.trim())
    .join('; ');
  const metricLines = exp.metrics
    .map((m) => `${m.symbol} (${m.label}) = ${(latestMetrics[m.key] ?? 0).toFixed(m.decimals)} ${m.unit}`.trim())
    .join('; ');

  if (locale === 'en') {
    return [
      `You are the AI Physics Tutor for PhysLab 3D.`,
      `Current experiment: ${exp.title} (${exp.id}), stage: ${exp.stageLabel}.`,
      `Core formula: ${exp.formula}`,
      `Parameters: ${paramLines}`,
      `Live metrics (${sampleCount} samples collected): ${metricLines}`,
      `Answer concisely, accurately, and pedagogically in English.`,
    ].join('\n');
  }

  return [
    `你是「格物实验室 PhysLab 3D」的 AI 物理助教。`,
    `当前实验：${exp.title}（${exp.stageLabel} · ${exp.branch}）`,
    `核心公式：${exp.formula}`,
    `当前参数：${paramLines}`,
    `实时测量值（已采集 ${sampleCount} 组样本）：${metricLines}`,
    `请结合当前实验数据用简洁、严谨、启发式的中文回答学生问题。`,
  ].join('\n');
}

export async function sendAiTutorMessage(
  config: AiTutorConfig,
  systemContext: string,
  history: AiChatMessage[],
  userPrompt: string,
): Promise<string> {
  const cleanUrl = config.baseUrl.replace(/\/+$/, '');
  const messages = [...history, { role: 'user' as const, content: userPrompt }];

  if (config.provider === 'ollama') {
    const res = await fetch(`${cleanUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model || 'qwen2.5:7b',
        stream: false,
        messages: [{ role: 'system', content: systemContext }, ...messages],
      }),
    });
    if (!res.ok) {
      throw new Error(`Ollama request failed (HTTP ${res.status})`);
    }
    const data = (await res.json()) as { message?: { content?: string } };
    return data.message?.content?.trim() || '(Empty response)';
  }

  if (config.provider === 'openai') {
    if (!config.apiKey.trim()) {
      throw new Error('请先填写 API Key');
    }
    const endpoint = cleanUrl.endsWith('/chat/completions') ? cleanUrl : `${cleanUrl}/chat/completions`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: config.model || 'gpt-4o-mini',
        messages: [{ role: 'system', content: systemContext }, ...messages],
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI-compatible request failed (HTTP ${res.status})`);
    }
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return data.choices?.[0]?.message?.content?.trim() || '(Empty response)';
  }

  // Gemini REST API
  if (!config.apiKey.trim()) {
    throw new Error('请先填写 Gemini API Key');
  }
  const model = encodeURIComponent(config.model || 'gemini-2.5-flash');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(config.apiKey.trim())}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemContext }] },
      contents: messages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
    }),
  });
  if (!res.ok) {
    throw new Error(`Gemini request failed (HTTP ${res.status})`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '(Empty response)';
}
