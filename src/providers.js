'use strict';

const own = (o, k) =>
  o != null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;

const make = (id, label, model, url, prefix, symbol, rates) =>
  Object.freeze({ id, label, model, url, prefix, symbol, rates: Object.freeze(rates) });

const PROVIDERS = Object.freeze(Object.assign(Object.create(null), {
  deepseek: make('deepseek', 'DeepSeek Flash', 'deepseek-flash', 'https://api.deepseek.com/chat/completions', 'flash', '¥', [200, 4, 800]),
  qwen: make('qwen', '千问 Flash（北京）', 'qwen-flash', 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', 'qwen', '¥', [15, 15, 150]),
  openai: make('openai', 'OpenAI GPT-6 Luna', 'gpt-6-luna', 'https://api.openai.com/v1/chat/completions', 'openai', '$', [10, 1, 50]),
}));

function provider(id) {
  const key = id === undefined ? 'deepseek' : id;
  if (typeof key !== 'string' || !Object.prototype.hasOwnProperty.call(PROVIDERS, key)) {
    throw new RangeError('Unsupported provider');
  }
  return PROVIDERS[key];
}

function buildRequest(id, instruction, text, automatic) {
  const p = provider(id);
  const messages = [{ role: 'system', content: instruction }, { role: 'user', content: text }];
  const body = p.id === 'deepseek'
    ? { model: p.model, messages, thinking: { type: 'enabled' }, reasoning_effort: 'high', max_tokens: 8192 }
    : p.id === 'qwen'
      ? { model: p.model, messages, enable_thinking: true, thinking_budget: 6144, max_tokens: 8192 }
      : { model: p.model, messages, reasoning_effort: 'high', max_completion_tokens: 8192, store: false };
  if (automatic && p.id!=='qwen') body.response_format = { type: 'json_object' };
  return { url: p.url, body };
}

function normalizeUsage(id, usage) {
  const p = provider(id);
  if (usage == null || typeof usage !== 'object') return undefined;
  const cached = p.id === 'deepseek'
    ? own(usage, 'prompt_cache_hit_tokens')
    : own(own(usage, 'prompt_tokens_details'), 'cached_tokens');
  return {
    prompt_tokens: own(usage, 'prompt_tokens'),
    completion_tokens: own(usage, 'completion_tokens'),
    prompt_cache_hit_tokens: cached == null ? 0 : cached,
  };
}

module.exports = Object.freeze({ provider, buildRequest, normalizeUsage });
