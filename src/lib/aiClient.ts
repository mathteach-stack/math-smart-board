import type { ChatMessage } from '../types';

export interface AiHealth {
  available: boolean;
  model?: string;
  message?: string;
}

const FILE_MODE_MESSAGE = 'دستیار آنلاین در حالت فایل مستقل (file://) در دسترس نیست، چون به سرور نیاز دارد. دستیار آفلاین در دسترس است.';

function isFileProtocol(): boolean {
  return typeof location !== 'undefined' && location.protocol === 'file:';
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 12000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Ask the optional local proxy whether an upstream model is configured. Never sends a key from the browser. */
export async function checkAiHealth(): Promise<AiHealth> {
  if (isFileProtocol()) return { available: false, message: FILE_MODE_MESSAGE };
  try {
    const response = await fetchWithTimeout('/api/ai/health', { headers: { Accept: 'application/json' } }, 4000);
    if (!response.ok) return { available: false, message: 'سرویس دستیار آنلاین در دسترس نیست.' };
    const data = (await response.json()) as AiHealth;
    return data;
  } catch {
    return { available: false, message: 'سرویس دستیار آنلاین اجرا نشده است. حالت آفلاین فعال است.' };
  }
}

/** Send a chat turn to the server-side proxy. The API key stays in the server environment. */
export async function askOnlineAI(history: ChatMessage[], message: string): Promise<{ ok: boolean; text?: string; error?: string }> {
  if (isFileProtocol()) return { ok: false, error: FILE_MODE_MESSAGE };
  const recent = history
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .slice(-8)
    .map((m) => ({ role: m.role, content: m.text }));
  try {
    const response = await fetchWithTimeout('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history: recent })
    }, 45000);
    const data = (await response.json().catch(() => ({}))) as { text?: string; error?: string };
    if (!response.ok) {
      return { ok: false, error: data.error ?? 'دستیار آنلاین پاسخ نداد. لطفاً بعداً دوباره تلاش کن.' };
    }
    if (!data.text) return { ok: false, error: 'پاسخ خالی از سرویس آنلاین دریافت شد.' };
    return { ok: true, text: data.text };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return { ok: false, error: 'زمان پاسخ دستیار آنلاین تمام شد. لطفاً دوباره تلاش کن.' };
    }
    return { ok: false, error: 'ارتباط با دستیار آنلاین برقرار نشد. حالت آفلاین در دسترس است.' };
  }
}
