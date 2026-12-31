import { useEffect, useRef, type ComponentType } from 'react';
import {
  LayoutGrid, Sigma, Scale, Shapes, LineChart, Box, Play, Bot, FileText, FolderOpen,
  Maximize, Settings, HelpCircle, GraduationCap, Users, Hash, FlaskConical, BookOpen, Presentation,
  BookMarked, Clapperboard
} from 'lucide-react';
import type { TabId } from '../types';
import { useApp } from '../context';
import { BRAND_ICON_URL } from '../lib/brand';

export const TABS: { id: TabId; label: string; icon: ComponentType<{ size?: number; strokeWidth?: number }> }[] = [
  { id: 'board', label: 'تخته ریاضی', icon: LayoutGrid },
  { id: 'textbook', label: 'کتاب درسی', icon: BookMarked },
  { id: 'lab', label: 'آزمایشگاه ریاضی', icon: FlaskConical },
  { id: 'expressions', label: 'عبارت‌ها', icon: Sigma },
  { id: 'algebra', label: 'جبر و معادله', icon: Scale },
  { id: 'geometry', label: 'هندسه', icon: Shapes },
  { id: 'graph', label: 'نمودارها', icon: LineChart },
  { id: 'three', label: 'سه‌بعدی', icon: Box },
  { id: 'animation', label: 'انیمیشن', icon: Play },
  { id: 'conceptAnim', label: 'انیمیشن مفهومی', icon: Clapperboard },
  { id: 'assistant', label: 'دستیار', icon: Bot },
  { id: 'worksheet', label: 'کاربرگ', icon: FileText },
  { id: 'library', label: 'کتابخانه', icon: BookOpen },
  { id: 'projects', label: 'پروژه‌ها', icon: FolderOpen }
];

interface TopBarProps {
  activeTab: TabId;
  onTab: (tab: TabId) => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onOpenTeaching: () => void;
}

export function TopBar({ activeTab, onTab, onOpenSettings, onOpenHelp, onOpenTeaching }: TopBarProps) {
  const { state, update, notify } = useApp();
  const { settings } = state;
  const tabbarRef = useRef<HTMLElement>(null);

  // On narrow screens the tab bar scrolls horizontally. Keep the active tab visible,
  // including on first load where the RTL scroll start can hide the first tab.
  useEffect(() => {
    const active = tabbarRef.current?.querySelector<HTMLElement>('.tab-btn.active');
    active?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeTab]);

  const toggleRole = () => {
    const role = settings.role === 'teacher' ? 'student' : 'teacher';
    update({ settings: { ...settings, role } });
    notify(role === 'teacher' ? 'حالت معلم فعال شد؛ کلید پاسخ‌ها نمایش داده می‌شود.' : 'حالت دانش‌آموز فعال شد؛ کلید پاسخ‌ها پنهان می‌شود.', 'info');
  };

  const toggleNumerals = () => {
    const numerals = settings.numerals === 'fa' ? 'en' : 'fa';
    update({ settings: { ...settings, numerals } });
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else notify('مرورگر شما تمام‌صفحه را پشتیبانی نمی‌کند.', 'info');
    } catch {
      notify('ورود به حالت تمام‌صفحه ممکن نشد.', 'error');
    }
  };

  return (
    <header className="topbar no-print">
      <div className="topbar-row">
        <div className="brand" onClick={() => onTab('board')} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onTab('board'); }} title="تخته هوشمند ریاضی — تألیف مهدی احمدی">
          <img src={BRAND_ICON_URL} alt="" className="brand-logo" />
          <div className="brand-text">
            <strong>تخته هوشمند ریاضی</strong>
            <span>پایه‌های هفتم، هشتم و نهم • مهدی احمدی</span>
          </div>
        </div>

        <nav ref={tabbarRef} className="tabbar" aria-label="بخش‌های تخته هوشمند">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`tab-btn ${activeTab === id ? 'active' : ''}`}
              onClick={() => onTab(id)}
              aria-current={activeTab === id ? 'page' : undefined}
              title={label}
            >
              <Icon size={16} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="topbar-actions">
          <button type="button" className="chip chip-teaching" onClick={onOpenTeaching} title="حالت تدریس کلاسی: نمایش تمام‌صفحه و مرحله‌به‌مرحله">
            <Presentation size={16} />
            <span>حالت تدریس</span>
          </button>
          <button
            type="button"
            className={`chip role-chip ${settings.role === 'teacher' ? 'chip-teacher' : 'chip-student'}`}
            onClick={toggleRole}
            title="جابه‌جایی بین حالت معلم و دانش‌آموز"
          >
            {settings.role === 'teacher' ? <GraduationCap size={16} /> : <Users size={16} />}
            <span className="chip-label">{settings.role === 'teacher' ? 'معلم' : 'دانش‌آموز'}</span>
          </button>
          <button type="button" className="chip" onClick={toggleNumerals} title="تغییر ارقام فرمول‌ها بین فارسی و انگلیسی">
            <Hash size={16} />
            <span className="chip-label">{settings.numerals === 'fa' ? '۱۲۳' : '123'}</span>
          </button>
          <button type="button" className="icon-btn" onClick={onOpenSettings} title="تنظیمات نمایش و دستیار" aria-label="تنظیمات">
            <Settings size={18} />
          </button>
          <button type="button" className="icon-btn" onClick={onOpenHelp} title="راهنما و کلیدهای میان‌بر" aria-label="راهنما">
            <HelpCircle size={18} />
          </button>
          <button type="button" className="icon-btn icon-btn-accent" onClick={() => { void toggleFullscreen(); }} title="تمام‌صفحه برای نمایش در کلاس" aria-label="تمام‌صفحه">
            <Maximize size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}
