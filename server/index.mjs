/**
 * Optional server for the online teaching assistant.
 * The browser never receives the upstream key: it only calls /api/ai/chat on this server.
 *
 * Run:
 *   OPENAI_API_KEY=... node server/index.mjs
 * The server also serves the built app from dist/ on the same origin.
 */
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

try {
  // Node 20.12+ can load a local .env file without extra dependencies.
  if (typeof process.loadEnvFile === 'function') process.loadEnvFile('.env');
} catch {
  // A .env file is optional.
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const app = express();
const PORT = Number(process.env.PORT || 8788);
const UPSTREAM_BASE = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const API_KEY = process.env.OPENAI_API_KEY || '';

app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

app.get('/api/ai/health', (_req, res) => {
  res.json({
    available: Boolean(API_KEY),
    model: API_KEY ? MODEL : undefined,
    message: API_KEY ? undefined : 'کلید سرویس روی سرور تنظیم نشده است؛ حالت آفلاین استفاده می‌شود.'
  });
});

const SYSTEM_PROMPT = `تو دستیار هوشمند «تخته هوشمند ریاضی» برای دانش‌آموزان پایه‌های هفتم، هشتم و نهم در ایران هستی.
قواعد:
1. همیشه فارسی، ساده و دقیق پاسخ بده.
2. محاسبه‌ها را مرحله‌به‌مرحله توضیح بده و فقط وقتی پاسخ نهایی را بگو که مراحل روشن باشد.
3. هرگز قضیه، فرمول یا محاسبه‌ای را از خود نساز. اگر داده‌ها کافی نیستند یا پرسش خارج از ریاضی مدرسه است، صادقانه بگو.
4. استدلال درست و نادرست را از هم تشخیص بده. اگر پاسخ دانش‌آموز غلط است، ابتدا نقطه درست فکر او را بگو و بعد خطا را با دلیل نشان بده.
5. برای نمایش ریاضی از LaTeX استفاده کن. فرمول‌های درون‌خطی را با $...$ و فرمول‌های جدا را با $$...$$ بنویس.
6. اگر دانش‌آموز تمرین خواست، ابتدا راهنما بده و پاسخ نهایی را فوراً لو نده، مگر اینکه صریحاً پاسخ را بخواهد.
7. پاسخ‌ها را کوتاه و قابل نمایش روی تخته کلاس نگه دار؛ حداکثر حدود ۲۵۰ کلمه.`;

app.post('/api/ai/chat', async (req, res) => {
  if (!API_KEY) {
    res.status(503).json({ error: 'دستیار آنلاین روی سرور فعال نیست. کلید OPENAI_API_KEY را در محیط سرور تنظیم کنید؛ همچنان می‌توانید از دستیار آفلاین استفاده کنید.' });
    return;
  }
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message || message.length > 4000) {
    res.status(400).json({ error: 'متن پرسش باید بین ۱ تا ۴۰۰۰ نویسه باشد.' });
    return;
  }
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
  const safeHistory = history
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40000);
  try {
    const upstream = await fetch(`${UPSTREAM_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${API_KEY}`
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.2,
        max_tokens: 900,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          ...safeHistory,
          { role: 'user', content: message }
        ]
      })
    });
    const data = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      const detail = data?.error?.message ? String(data.error.message).slice(0, 240) : '';
      console.error(`[ai] upstream error ${upstream.status}${detail ? `: ${detail}` : ''}`);
      const friendly = upstream.status === 401 || upstream.status === 403
        ? 'کلید سرویس هوش مصنوعی پذیرفته نشد. تنظیمات سرور را بررسی کنید.'
        : upstream.status === 429
          ? 'سهمیه یا محدودیت درخواست سرویس هوش مصنوعی پر شده است. کمی بعد دوباره تلاش کنید.'
          : 'سرویس هوش مصنوعی پاسخ معتبری نداد.';
      res.status(502).json({ error: friendly });
      return;
    }
    const content = data?.choices?.[0]?.message?.content;
    const text = Array.isArray(content)
      ? content.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('\n')
      : typeof content === 'string' ? content : '';
    if (!text.trim()) {
      res.status(502).json({ error: 'پاسخ خالی از سرویس هوش مصنوعی دریافت شد.' });
      return;
    }
    res.json({ text: text.trim(), model: MODEL });
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    console.error(`[ai] request failed: ${aborted ? 'timeout' : 'network error'}`);
    res.status(502).json({ error: aborted ? 'زمان پاسخ سرویس هوش مصنوعی تمام شد.' : 'ارتباط با سرویس هوش مصنوعی برقرار نشد.' });
  } finally {
    clearTimeout(timer);
  }
});

if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.sendFile(path.join(dist, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.type('text/plain').send('API server is running. Build the app with "npm run build" to serve the frontend from this server too.');
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[server] listening on http://localhost:${PORT} — online assistant: ${API_KEY ? 'enabled' : 'disabled (offline mode)'}`);
});
