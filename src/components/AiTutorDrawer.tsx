import React, { useState } from 'react';
import { Bot, Send, Settings, Trash2, X } from 'lucide-react';
import { useI18n } from '../i18n';
import type { ExperimentDefinition, ParamValues } from '../physics/types';
import {
  buildExperimentContextPrompt,
  clearAiConfig,
  DEFAULT_AI_CONFIG,
  loadAiConfig,
  saveAiConfig,
  sendAiTutorMessage,
  type AiChatMessage,
  type AiProviderType,
  type AiTutorConfig,
} from '../utils/aiTutor';

interface AiTutorDrawerProps {
  open: boolean;
  onClose: () => void;
  experiment: ExperimentDefinition;
  params: ParamValues;
  latestMetrics: Record<string, number>;
  sampleCount: number;
}

export const AiTutorDrawer: React.FC<AiTutorDrawerProps> = ({
  open,
  onClose,
  experiment,
  params,
  latestMetrics,
  sampleCount,
}) => {
  const { locale, getExpText } = useI18n();
  const [config, setConfig] = useState<AiTutorConfig>(() => loadAiConfig());
  const [showSettings, setShowSettings] = useState(false);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const expText = getExpText(experiment);

  const handleSaveConfig = () => {
    saveAiConfig(config);
    setShowSettings(false);
    setError(null);
  };

  const handleClearConfig = () => {
    clearAiConfig();
    setConfig({ ...DEFAULT_AI_CONFIG });
    setError(null);
  };

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || loading) return;
    setError(null);
    setInput('');
    const nextHistory: AiChatMessage[] = [...messages, { role: 'user', content: text }];
    setMessages(nextHistory);
    setLoading(true);
    try {
      const sysPrompt = buildExperimentContextPrompt(
        experiment,
        params,
        latestMetrics,
        sampleCount,
        locale,
      );
      const reply = await sendAiTutorMessage(config, sysPrompt, messages, text);
      setMessages([...nextHistory, { role: 'assistant', content: reply }]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : locale === 'en'
            ? 'Failed to reach AI provider'
            : '无法连接所选 AI 服务',
      );
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts =
    locale === 'en'
      ? ['Explain current phenomenon', 'Suggest parameter test', 'Summarize lab conclusion']
      : ['解释当前实验现象', '给我一个参数探究建议', '帮我总结当前实验结论'];

  return (
    <div
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl"
      role="dialog"
      aria-label={locale === 'en' ? 'AI Physics Tutor' : 'AI 物理助教'}
    >
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="h-4 w-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {locale === 'en' ? 'AI Physics Tutor (Optional BYOK)' : 'AI 物理助教（可选本地/自填密钥）'}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {expText.title} · {config.provider}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            aria-label={locale === 'en' ? 'Settings' : '配置'}
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Settings className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setMessages([])}
            aria-label={locale === 'en' ? 'Clear chat' : '清空对话'}
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={locale === 'en' ? 'Close' : '关闭'}
            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {showSettings && (
        <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2.5 text-xs">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {locale === 'en'
              ? 'Privacy: API keys are saved ONLY in your browser localStorage. Default runs offline with zero backend.'
              : '隐私说明：配置与密钥仅保存于您的浏览器 localStorage，本站无后端服务器，默认完全离线可用。'}
          </p>
          <label className="block">
            <span className="text-slate-600 dark:text-slate-300">Provider</span>
            <select
              value={config.provider}
              onChange={(e) => {
                const provider = e.target.value as AiProviderType;
                setConfig((prev) => ({
                  ...prev,
                  provider,
                  baseUrl:
                    provider === 'ollama'
                      ? 'http://localhost:11434'
                      : provider === 'openai'
                        ? 'https://api.openai.com/v1'
                        : 'https://generativelanguage.googleapis.com',
                  model:
                    provider === 'ollama'
                      ? 'qwen2.5:7b'
                      : provider === 'openai'
                        ? 'gpt-4o-mini'
                        : 'gemini-2.5-flash',
                }));
              }}
              className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-white"
            >
              <option value="ollama">Local Ollama (Free / Offline)</option>
              <option value="openai">OpenAI-Compatible API (BYOK)</option>
              <option value="gemini">Google Gemini REST (BYOK)</option>
            </select>
          </label>
          {config.provider !== 'gemini' && (
            <label className="block">
              <span className="text-slate-600 dark:text-slate-300">Base URL</span>
              <input
                type="text"
                value={config.baseUrl}
                onChange={(e) => setConfig({ ...config, baseUrl: e.target.value })}
                className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-slate-900 dark:text-white"
              />
            </label>
          )}
          <label className="block">
            <span className="text-slate-600 dark:text-slate-300">Model</span>
            <input
              type="text"
              value={config.model}
              onChange={(e) => setConfig({ ...config, model: e.target.value })}
              className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-slate-900 dark:text-white"
            />
          </label>
          {config.provider !== 'ollama' && (
            <label className="block">
              <span className="text-slate-600 dark:text-slate-300">API Key</span>
              <input
                type="password"
                value={config.apiKey}
                onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
                placeholder="sk-..."
                className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-slate-900 dark:text-white"
              />
            </label>
          )}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleSaveConfig}
              className="flex-1 rounded bg-[#1D4ED8] py-1.5 font-medium text-white hover:bg-[#1E40AF]"
            >
              {locale === 'en' ? 'Save Locally' : '保存配置'}
            </button>
            <button
              type="button"
              onClick={handleClearConfig}
              className="rounded border border-slate-300 dark:border-slate-600 px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {locale === 'en' ? 'Clear' : '清除'}
            </button>
          </div>
        </div>
      )}

      {/* Quick Prompt Chips */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-100 dark:border-slate-800 px-4 py-2.5">
        {quickPrompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => void handleSend(p)}
            disabled={loading}
            className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-200 hover:border-[#1D4ED8] hover:text-[#1D4ED8] disabled:opacity-50"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 p-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {locale === 'en'
              ? 'Connect local Ollama or enter your own API key in Settings, then ask about the live 3D simulation data.'
              : '点击右上角齿轮图标可连接本地 Ollama 或填写您自己的 API Key。助手会自动读取当前实验参数与实时测量值为您答疑。'}
          </div>
        ) : (
          messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-lg px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'ml-8 bg-[#1D4ED8] text-white'
                  : 'mr-4 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
              }`}
            >
              {m.content}
            </div>
          ))
        )}
        {loading && (
          <p className="text-xs text-slate-400 animate-pulse">
            {locale === 'en' ? 'Thinking…' : '思考中…'}
          </p>
        )}
        {error && (
          <div className="rounded-md border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
      </div>

      {/* Input Area */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="border-t border-slate-200 dark:border-slate-800 p-3 flex items-end gap-2"
      >
        <textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={locale === 'en' ? 'Ask a physics question…' : '输入关于当前实验的问题…'}
          className="flex-1 resize-none rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-[#1D4ED8] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-40"
          aria-label={locale === 'en' ? 'Send' : '发送'}
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
