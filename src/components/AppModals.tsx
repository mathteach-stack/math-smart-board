import { useEffect, useState, type ReactNode } from 'react';
import { X, Check, Wifi, WifiOff, ShieldCheck, Keyboard, Sparkles } from 'lucide-react';
import { useApp } from '../context';
import { checkAiHealth, type AiHealth } from '../lib/aiClient';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}

export function Modal({ title, onClose, children, wide = false }: ModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop no-print" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal-card ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="بستن"><X size={19} /></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const { state, update, notify } = useApp();
  const { settings, assistant } = state;
  const [health, setHealth] = useState<AiHealth | null>(null);
  const [checking, setChecking] = useState(false);

  const updateSettings = (patch: Partial<typeof settings>) => update({ settings: { ...settings, ...patch } });

  const checkHealth = async (announce = true) => {
    setChecking(true);
    const result = await checkAiHealth();
    setHealth(result);
    setChecking(false);
    if (announce) notify(result.available ? 'سرویس دستیار آنلاین آماده است.' : (result.message ?? 'سرویس دستیار آنلاین در دسترس نیست.'), result.available ? 'success' : 'info');
    return result;
  };

  useEffect(() => { void checkHealth(false); }, []);

  const toggleOnline = async (enabled: boolean) => {
    if (!enabled) {
      update({ assistant: { ...assistant, online: false } });
      return;
    }
    const result = await checkHealth(false);
    if (result.available) {
      update({ assistant: { ...assistant, online: true } });
      notify('دستیار آنلاین فعال شد. کلید سرویس فقط روی سرور نگه‌داری می‌شود.', 'success');
    } else {
      update({ assistant: { ...assistant, online: false } });
      notify(result.message ?? 'سرور دستیار آنلاین فعال نیست؛ دستیار آفلاین در دسترس است.', 'info');
    }
  };

  return (
    <Modal title="تنظیمات" onClose={onClose}>
      <section className="settings-section">
        <h3>حالت استفاده</h3>
        <div className="segmented">
          <button type="button" className={settings.role === 'teacher' ? 'active' : ''} onClick={() => updateSettings({ role: 'teacher' })}>
            حالت معلم
          </button>
          <button type="button" className={settings.role === 'student' ? 'active' : ''} onClick={() => updateSettings({ role: 'student' })}>
            حالت دانش‌آموز
          </button>
        </div>
        <p className="hint-text">در حالت دانش‌آموز، کلید پاسخ کاربرگ‌ها پنهان می‌شود. معلم می‌تواند پاسخ‌ها را مرحله‌به‌مرحله نمایش دهد.</p>
      </section>

      <section className="settings-section">
        <h3>نمایش فرمول‌ها و متن</h3>
        <div className="setting-row">
          <span>ارقام فرمول‌ها</span>
          <div className="segmented segmented-sm">
            <button type="button" className={settings.numerals === 'fa' ? 'active' : ''} onClick={() => updateSettings({ numerals: 'fa' })}>فارسی ۱۲۳</button>
            <button type="button" className={settings.numerals === 'en' ? 'active' : ''} onClick={() => updateSettings({ numerals: 'en' })}>انگلیسی 123</button>
          </div>
        </div>
        <div className="setting-row">
          <span>اندازه متن</span>
          <div className="segmented segmented-sm">
            <button type="button" className={settings.fontSize === 'sm' ? 'active' : ''} onClick={() => updateSettings({ fontSize: 'sm' })}>کوچک</button>
            <button type="button" className={settings.fontSize === 'md' ? 'active' : ''} onClick={() => updateSettings({ fontSize: 'md' })}>متوسط</button>
            <button type="button" className={settings.fontSize === 'lg' ? 'active' : ''} onClick={() => updateSettings({ fontSize: 'lg' })}>بزرگ</button>
          </div>
        </div>
        <label className="switch-row">
          <input type="checkbox" checked={settings.highContrast} onChange={(e) => updateSettings({ highContrast: e.target.checked })} />
          <span><strong>کنتراست بالا</strong><small>متن پررنگ‌تر و مرزهای واضح‌تر برای پروژکتور و کلاس</small></span>
        </label>
        <label className="switch-row">
          <input type="checkbox" checked={settings.colorBlind} onChange={(e) => updateSettings({ colorBlind: e.target.checked })} />
          <span><strong>پالت مناسب کوررنگی</strong><small>رنگ‌های آبی، نارنجی، سبز و صورتی با تمایز بیشتر</small></span>
        </label>
      </section>

      <section className="settings-section">
        <h3>دستیار هوشمند</h3>
        <label className="switch-row">
          <input
            type="checkbox"
            checked={assistant.online}
            disabled={checking}
            onChange={(e) => { void toggleOnline(e.target.checked); }}
          />
          <span>
            <strong>استفاده از دستیار آنلاین در صورت دسترسی</strong>
            <small>پرسش‌ها از طریق سرور محلی به مدل هوش مصنوعی می‌روند. کلید API هرگز در مرورگر قرار نمی‌گیرد.</small>
          </span>
        </label>
        <div className={`health-box ${health?.available ? 'health-ok' : 'health-off'}`}>
          {health?.available ? <Wifi size={18} /> : <WifiOff size={18} />}
          <div>
            <strong>{checking ? 'در حال بررسی…' : health?.available ? 'سرویس آنلاین آماده است' : 'دستیار آفلاین فعال است'}</strong>
            <small>
              {health?.available
                ? `مدل: ${health.model ?? '—'}`
                : (health?.message ?? 'سرور دستیار آنلاین اجرا نشده است. همه ابزارهای ریاضی و دستیار محلی بدون اینترنت کار می‌کنند.')}
            </small>
          </div>
        </div>
        <div className="inline-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { void checkHealth(true); }} disabled={checking}>
            <ShieldCheck size={16} /> بررسی دوباره اتصال
          </button>
        </div>
        <p className="hint-text">راه‌اندازی اختیاری سرور: در پوشه پروژه فایل <code dir="ltr">.env</code> را از <code dir="ltr">.env.example</code> بسازید، <code dir="ltr">OPENAI_API_KEY</code> را روی سرور بگذارید و <code dir="ltr">npm run server</code> را اجرا کنید.</p>
      </section>
    </Modal>
  );
}

const SHORTCUTS: [string, string][] = [
  ['Ctrl + Z', 'واگرد در تخته و ویرایشگر عبارت'],
  ['Ctrl + Y یا Ctrl + Shift + Z', 'ازنو در تخته و ویرایشگر عبارت'],
  ['Delete / Backspace', 'حذف شیء انتخاب‌شده در تخته'],
  ['P', 'ابزار قلم'],
  ['H', 'ابزار هایلایت'],
  ['E', 'ابزار پاک‌کن'],
  ['T', 'ابزار متن'],
  ['S', 'ابزار انتخاب و جابه‌جایی'],
  ['Esc', 'لغو انتخاب یا بستن پنجره']
];

export function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="راهنما و کلیدهای میان‌بر" onClose={onClose} wide>
      <div className="help-grid">
        <section className="settings-section">
          <h3><Sparkles size={17} /> شروع سریع</h3>
          <ol className="help-list">
            <li>در <strong>تخته ریاضی</strong> با قلم، هایلایت، شکل و متن بنویس یا تصویر و PDF وارد کن. فرمول‌ها را با دکمه «افزودن به تخته» روی صفحه بگذار.</li>
            <li>در <strong>عبارت‌های ریاضی</strong> با صفحه‌کلید بصری عبارت بساز؛ کسرها به‌صورت عمودی نمایش داده می‌شوند. دکمه‌های ساده‌سازی، بسط، تجزیه، مشتق و محاسبه کار می‌کنند.</li>
            <li>در <strong>جبر و معادله</strong> معادله خطی یا درجه دوم را وارد کن و مراحل حل را مرحله‌به‌مرحله ببین. با «نمایش در انیمیشن» همان حل متحرک می‌شود.</li>
            <li>در <strong>آزمایشگاه هندسه</strong> رأس‌ها را بکش؛ طول‌ها، زاویه‌ها، خطوط موازی و عمود خودکار به‌روز می‌شوند.</li>
            <li>در <strong>نمودارها</strong> چند تابع را هم‌زمان رسم کن، ضریب‌ها را با لغزنده تغییر بده و با چرخ ماوس یا دو انگشت بزرگ‌نمایی کن.</li>
            <li>در <strong>فضای سه‌بعدی</strong> شکل را بچرخان، برش بزن و گسترده آن را ببین.</li>
            <li>در <strong>دستیار هوشمند</strong> معادله را حل کن، پاسخ خودت را بررسی کن یا تمرین پایه هفتم تا نهم بگیر.</li>
            <li>در <strong>کاربرگ و آزمون</strong> سؤال بساز، پاسخ دانش‌آموز را بررسی کن و کاربرگ را چاپ یا PDF کن.</li>
            <li>در <strong>پروژه‌های من</strong> پروژه را با فرمت JSON ذخیره، باز یا وارد کن. تغییرات به‌صورت خودکار در همین دستگاه نگه‌داری می‌شوند.</li>
          </ol>
        </section>
        <section className="settings-section">
          <h3><Keyboard size={17} /> کلیدهای میان‌بر</h3>
          <table className="shortcut-table">
            <tbody>
              {SHORTCUTS.map(([key, action]) => (
                <tr key={key}>
                  <td><kbd dir="ltr">{key}</kbd></td>
                  <td>{action}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="help-note">
            <Check size={16} />
            <p>ریاضیات همیشه چپ‌به‌راست است؛ حتی وقتی متن فارسی راست‌به‌چپ است. فرمول‌ها هرگز برعکس نمی‌شوند.</p>
          </div>
          <div className="help-note">
            <Check size={16} />
            <p>همه ابزارهای اصلی بدون اینترنت و بدون ثبت‌نام کار می‌کنند. برای نصب به‌عنوان برنامه، از منوی مرورگر گزینه «افزودن به صفحه اصلی» یا «نصب برنامه» را بزن.</p>
          </div>
          <p className="author-line">تألیف: مهدی احمدی، دبیر ریاضی، شهرستان گیلان‌غرب</p>
        </section>
      </div>
    </Modal>
  );
}
