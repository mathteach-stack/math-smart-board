import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { AppContext } from './context';
import type { AppContextValue, AppState, BoardElement, Grade, Project, TabId } from './types';
import { createDefaultState, hydrateState, makeProject, uid } from './lib/defaults';
import { activeElements, createBoardPage, hasAnyElements, patchActiveElements } from './lib/boardPages';
import {
  deleteProject as deleteStoredProject, listProjects, loadCurrentState, saveCurrentState, saveProject
} from './lib/storage';
import { equationToTex, solveEquation } from './lib/algebra';
import { expressionToTex } from './lib/coreMath';
import { BRAND_ICON_URL } from './lib/brand';
import { TopBar } from './components/TopBar';
import { HelpModal, SettingsModal } from './components/AppModals';
import { BoardTab } from './features/board/BoardTab';
import { ExpressionsTab } from './features/expressions/ExpressionsTab';
import { AlgebraTab } from './features/algebra/AlgebraTab';
import { GeometryTab } from './features/geometry/GeometryTab';
import { GraphingTab } from './features/graphing/GraphingTab';
import { ThreeDTab } from './features/three/ThreeDTab';
import { AnimationTab } from './features/animation/AnimationTab';
import { AssistantTab } from './features/assistant/AssistantTab';
import { WorksheetTab } from './features/worksheet/WorksheetTab';
import { ProjectsTab } from './features/projects/ProjectsTab';
import { LabTab } from './features/lab/LabTab';
import { LibraryTab } from './features/library/LibraryTab';
import { TeachingMode } from './components/TeachingMode';
import { TextbookTab } from './features/textbook/TextbookTab';
import { ConceptAnimationLab } from './features/textbook/ConceptAnimationLab';

type ToastType = 'success' | 'info' | 'error';
interface Toast { id: string; message: string; type: ToastType }

export default function App() {
  const [state, setState] = useState<AppState>(() => createDefaultState());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('board');
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [projectVersion, setProjectVersion] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [teachingOpen, setTeachingOpen] = useState(false);
  const [animationItemId, setAnimationItemId] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const projectsRef = useRef(projects);
  projectsRef.current = projects;
  const currentIdRef = useRef<string | null>(currentProjectId);
  currentIdRef.current = currentProjectId;
  const toastCounter = useRef(0);

  const notify = useCallback((message: string, type: ToastType = 'success') => {
    const id = `toast_${++toastCounter.current}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 4200);
  }, []);

  const update = useCallback((patch: Partial<AppState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const refreshProjects = useCallback(async () => {
    const list = await listProjects();
    setProjects(list);
    return list;
  }, []);

  // Load autosaved work and stored projects once on startup.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [current, list] = await Promise.all([loadCurrentState(), listProjects()]);
        if (cancelled) return;
        if (current) setState(current);
        setProjects(list);
      } catch (error) {
        console.error('Startup load failed:', error);
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Autosave the current working state (best effort, 600 ms debounce).
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      void saveCurrentState(state).catch(() => { /* autosave must never interrupt the lesson */ });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [state, hydrated]);

  // Text size scales the whole UI through the root font size; most styles use rem units.
  useEffect(() => {
    document.documentElement.style.fontSize = state.settings.fontSize === 'lg' ? '18px' : state.settings.fontSize === 'sm' ? '14px' : '16px';
    document.documentElement.style.setProperty('color-scheme', 'light');
  }, [state.settings.fontSize]);

  const goToTab = useCallback((tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openProject = useCallback((id: string) => {
    const project = projectsRef.current.find((p) => p.id === id);
    if (!project) { notify('پروژه موردنظر پیدا نشد.', 'error'); return; }
    setState(hydrateState(project.data));
    currentIdRef.current = id;
    setCurrentProjectId(id);
    setProjectVersion((v) => v + 1);
    setActiveTab('board');
    notify(`پروژه «${project.name}» باز شد.`, 'success');
  }, [notify]);

  const saveProjectAs = useCallback(async (name: string) => {
    const latestState = stateRef.current;
    const existing = projectsRef.current.find((p) => p.id === currentIdRef.current) ?? null;
    const project = makeProject(name, latestState, existing
      ? { id: existing.id, createdAt: existing.createdAt, grade: existing.grade, subject: existing.subject }
      : undefined);
    await saveProject(project);
    await refreshProjects();
    currentIdRef.current = project.id;
    setCurrentProjectId(project.id);
    notify(`پروژه «${project.name}» ذخیره شد.`, 'success');
  }, [notify, refreshProjects]);

  const createProject = useCallback(async (name: string, data: AppState, meta?: { grade?: Grade; subject?: string }) => {
    const project = makeProject(name, data, meta ? { grade: meta.grade, subject: meta.subject } : undefined);
    await saveProject(project);
    await refreshProjects();
    setState(hydrateState(project.data));
    currentIdRef.current = project.id;
    setCurrentProjectId(project.id);
    setProjectVersion((v) => v + 1);
    setActiveTab('board');
    notify(`پروژه «${project.name}» ساخته و باز شد.`, 'success');
  }, [notify, refreshProjects]);

  const removeProject = useCallback(async (id: string) => {
    const target = projectsRef.current.find((p) => p.id === id);
    try {
      await deleteStoredProject(id);
      await refreshProjects();
      if (currentIdRef.current === id) {
        currentIdRef.current = null;
        setCurrentProjectId(null);
      }
      notify(target ? `پروژه «${target.name}» حذف شد.` : 'پروژه حذف شد.', 'info');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'حذف پروژه ممکن نشد.', 'error');
    }
  }, [notify, refreshProjects]);

  const newProject = useCallback(() => {
    const current = stateRef.current;
    const hasWork = hasAnyElements(current.board) || current.worksheet.questions.length > 0 || current.assistant.messages.length > 0 || current.algebra.solution !== null;
    if (hasWork && !window.confirm('پروژه جدید با تخته خالی ساخته شود؟ پروژه‌های ذخیره‌شده در «پروژه‌های من» پاک نمی‌شوند، اما تغییرات ذخیره‌نشده فعلی از بین می‌روند.')) return;
    const fresh = createDefaultState();
    fresh.settings = { ...current.settings };
    fresh.assistant.online = current.assistant.online;
    setState(fresh);
    currentIdRef.current = null;
    setCurrentProjectId(null);
    setProjectVersion((v) => v + 1);
    setActiveTab('board');
    notify('پروژه جدید ساخته شد. تخته آماده است.', 'success');
  }, [notify]);

  const addBoardFormula = useCallback((expr: string, label?: string) => {
    const trimmed = expr.trim();
    if (!trimmed) return;
    try {
      if (trimmed.includes('=')) equationToTex(trimmed);
      else expressionToTex(trimmed);
    } catch {
      notify('این عبارت برای قرار گرفتن روی تخته معتبر نیست.', 'error');
      return;
    }
    const current = stateRef.current;
    const currentElements = activeElements(current.board);
    const offset = (currentElements.length % 6) * 26;
    const element: BoardElement = {
      id: uid('el'), type: 'formula', color: '#312e81', strokeWidth: 2, visible: true,
      x: 110 + offset, y: 100 + offset, expr: trimmed, fontSize: 54
    };
    update({ board: patchActiveElements(current.board, [...currentElements, element]) });
    setActiveTab('board');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify(label ? `${label} روی تخته قرار گرفت.` : 'فرمول روی تخته قرار گرفت.', 'success');
  }, [notify, update]);

  const addBoardTex = useCallback((tex: string, label?: string) => {
    const trimmed = tex.trim();
    if (!trimmed) return;
    const current = stateRef.current;
    const currentElements = activeElements(current.board);
    const offset = (currentElements.length % 6) * 26;
    const element: BoardElement = {
      id: uid('el'), type: 'formula', color: '#312e81', strokeWidth: 2, visible: true,
      x: 110 + offset, y: 100 + offset, expr: `tex:${trimmed}`, fontSize: 54
    };
    update({ board: patchActiveElements(current.board, [...currentElements, element]) });
    setActiveTab('board');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify(label ? `${label} روی تخته قرار گرفت.` : 'فرمول روی تخته قرار گرفت.', 'success');
  }, [notify, update]);

  const addBoardNote = useCallback((text: string, label?: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const current = stateRef.current;
    const currentElements = activeElements(current.board);
    const offset = (currentElements.length % 4) * 24;
    // A note is a paragraph: its right edge is near the right edge of the board and
    // the text wraps to the left (see src/lib/boardText.ts).
    const element: BoardElement = {
      id: uid('el'), type: 'text', color: '#1e293b', strokeWidth: 2, visible: true,
      x: 1150 - offset, y: 100 + offset, text: trimmed, fontSize: 30, wrapWidth: 1000
    };
    update({ board: patchActiveElements(current.board, [...currentElements, element]) });
    setActiveTab('board');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify(label ? `${label} روی تخته قرار گرفت.` : 'یادداشت روی تخته قرار گرفت.', 'success');
  }, [notify, update]);

  const addBoardLessonPage = useCallback((page: {
    src: string; width: number; height: number;
    pdfId: string; pdfPage: number; pdfPages: number;
    animItemId?: string; lessonPage?: string;
  }) => {
    const current = stateRef.current;
    const board = current.board;
    const pages = board.pages.length ? board.pages : [createBoardPage()];
    const first = pages[0];
    // Fit the page on the right half of the 5:3 board (1200 × 720) so the teacher can write beside it.
    const ratio = page.width / Math.max(1, page.height) || 0.707;
    const maxH = 660;
    const maxW = 480;
    let h = maxH;
    let w = h * ratio;
    if (w > maxW) { w = maxW; h = w / ratio; }
    const element: BoardElement = {
      id: uid('el'), type: 'image', color: '#334155', strokeWidth: 0, visible: true,
      x: Math.max(20, 1200 - w - 26), y: Math.max(20, (720 - h) / 2), w, h, src: page.src,
      pdfId: page.pdfId, pdfPage: page.pdfPage, pdfPages: page.pdfPages,
      ...(page.animItemId ? { animItemId: page.animItemId } : {}),
      ...(page.lessonPage ? { lessonPage: page.lessonPage } : {})
    };
    // Replace the previous textbook page on the first page; keep everything else on it.
    const kept = (first.elements ?? []).filter((el) => !el.lessonPage);
    const nextFirst = { ...first, elements: [...kept, element] };
    update({ board: { ...board, pages: [nextFirst, ...pages.slice(1)], activePageId: first.id } });
    setActiveTab('board');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify('صفحهٔ کتاب روی صفحهٔ اول تخته هوشمند قرار گرفت.', 'success');
  }, [notify, update]);

  const openConceptAnimation = useCallback((itemId: string) => {
    setAnimationItemId(itemId);
    setActiveTab('conceptAnim');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const consumeAnimationRequest = useCallback(() => setAnimationItemId(null), []);

  const animateEquation = useCallback((equation: string) => {
    try {
      const solution = solveEquation(equation);
      const animation = stateRef.current.animation;
      update({ animation: { ...animation, templateId: 'equation', custom: solution } });
      setActiveTab('animation');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      notify('انیمیشن حل معادله آماده شد. دکمه پخش را بزن.', 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'ساختن انیمیشن از این معادله ممکن نشد.', 'error');
    }
  }, [notify, update]);

  const contextValue = useMemo<AppContextValue>(() => ({
    state,
    update,
    notify,
    persian: state.settings.numerals === 'fa',
    goToTab,
    saveProjectAs,
    projectVersion,
    addBoardFormula,
    addBoardTex,
    addBoardNote,
    addBoardLessonPage,
    animateEquation,
    openConceptAnimation
  }), [state, update, notify, goToTab, saveProjectAs, projectVersion, addBoardFormula, addBoardTex, addBoardNote, addBoardLessonPage, animateEquation, openConceptAnimation]);

  const renderTab = () => {
    switch (activeTab) {
      case 'board': return <BoardTab />;
      case 'lab': return <LabTab />;
      case 'library': return <LibraryTab />;
      case 'expressions': return <ExpressionsTab />;
      case 'algebra': return <AlgebraTab />;
      case 'geometry': return <GeometryTab />;
      case 'graph': return <GraphingTab />;
      case 'three': return <ThreeDTab />;
      case 'animation': return <AnimationTab />;
      case 'conceptAnim': return <ConceptAnimationLab openId={animationItemId} onConsumed={consumeAnimationRequest} />;
      case 'textbook': return <TextbookTab />;
      case 'assistant': return <AssistantTab />;
      case 'worksheet': return <WorksheetTab />;
      case 'projects':
        return (
          <ProjectsTab
            projects={projects}
            currentProjectId={currentProjectId}
            onOpenProject={openProject}
            onDeleteProject={(id) => { void removeProject(id); }}
            onSaveProjectAs={saveProjectAs}
            onNewProject={newProject}
            onCreateProject={createProject}
          />
        );
      default: return null;
    }
  };

  if (!hydrated) {
    return (
      <div dir="rtl" lang="fa" className="app-loading">
        <img src={BRAND_ICON_URL} alt="" className="loading-logo" />
        <h1>تخته هوشمند ریاضی</h1>
        <p>در حال آماده‌سازی تخته، ابزارها و پروژه‌های ذخیره‌شده…</p>
        <div className="loader-bar"><span /></div>
        <small>پایه‌های هفتم، هشتم و نهم • تألیف مهدی احمدی</small>
      </div>
    );
  }

  return (
    <AppContext.Provider value={contextValue}>
      <a className="skip-link" href="#main-content">رفتن به محتوای اصلی</a>
      <div
        className="app-shell"
        data-fontsize={state.settings.fontSize}
        data-contrast={state.settings.highContrast ? 'high' : 'normal'}
        data-palette={state.settings.colorBlind ? 'cb' : 'default'}
        data-role={state.settings.role}
      >
        <TopBar
          activeTab={activeTab}
          onTab={goToTab}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenHelp={() => setHelpOpen(true)}
          onOpenTeaching={() => setTeachingOpen(true)}
        />
        <main id="main-content" className={`app-main ${activeTab === 'board' ? 'app-main-board' : ''}`} tabIndex={-1}>
          {renderTab()}
        </main>
        {activeTab !== 'board' && (
          <footer className="app-footer no-print">
            <span>تخته هوشمند ریاضی • تألیف مهدی احمدی، دبیر ریاضی شهرستان گیلان‌غرب</span>
            <span>ابزارهای اصلی بدون اینترنت • ذخیره خودکار روی همین دستگاه</span>
          </footer>
        )}

        {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
        {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
        {teachingOpen && <TeachingMode onClose={() => setTeachingOpen(false)} />}

        <div className="toast-stack no-print" aria-live="polite" aria-atomic="false">
          {toasts.map((toast) => (
            <div key={toast.id} className={`toast toast-${toast.type}`} role="status">
              {toast.type === 'success' ? <CheckCircle2 size={19} /> : toast.type === 'error' ? <AlertCircle size={19} /> : <Info size={19} />}
              <span>{toast.message}</span>
              <button type="button" className="toast-close" onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))} aria-label="بستن پیام"><X size={15} /></button>
            </div>
          ))}
        </div>
      </div>
    </AppContext.Provider>
  );
}
