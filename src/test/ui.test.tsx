import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactNode } from 'react';
import { AppContext } from '../context';
import { DEFAULT_TEXTBOOK_SESSION, createDefaultState, hydrateState } from '../lib/defaults';
import { NumberSlider } from '../components/NumberSlider';
import { InfoTip } from '../components/InfoTip';
import { ActivityCard } from '../features/textbook/ActivityCard';
import { LessonWorkspace } from '../features/textbook/LessonWorkspace';
import { SceneStage } from '../features/textbook/SceneStage';
import { ALL_ITEMS, getItem } from '../data/textbook';
import { GeometryTab } from '../features/geometry/GeometryTab';
import { GraphingTab } from '../features/graphing/GraphingTab';
import type { AppState, AppContextValue } from '../types';

function wrap(state: AppState, children: ReactNode) {
  const value: AppContextValue = {
    state,
    update: () => {},
    notify: () => {},
    persian: true,
    goToTab: () => {},
    saveProjectAs: async () => {},
    projectVersion: 0,
    addBoardFormula: () => {},
    addBoardTex: () => {},
    addBoardNote: () => {},
    addBoardLessonPage: () => {},
    animateEquation: () => {},
    openConceptAnimation: () => {}
  };
  return renderToStaticMarkup(<AppContext.Provider value={value}>{children}</AppContext.Provider>);
}

describe('shared controls and lesson workspace render without errors', () => {
  it('renders a slider with negative decimals, a numeric input, limits and reset', () => {
    const html = renderToStaticMarkup(<NumberSlider label="ضریب a" value={-2.5} min={-10} max={10} step={0.1} resetValue={0} onChange={() => {}} />);
    expect(html).toContain('type="range"');
    expect(html).toContain('value="-2.5"');
    expect(html).toContain('aria-label="مقدار عددی ضریب a"');
    expect(html).toContain('بازگشت ضریب a به مقدار پیش‌فرض');
  });

  it('renders the contextual help button', () => {
    const html = renderToStaticMarkup(<InfoTip label="راهنما">متن راهنما</InfoTip>);
    expect(html).toContain('aria-label="راهنما"');
    expect(html).toContain('aria-expanded="false"');
  });

  it('renders an activity card with its saved steps', () => {
    const activity = ALL_ITEMS.find((i) => i.type === 'activity')!;
    const state = createDefaultState();
    state.textbook = { ...DEFAULT_TEXTBOOK_SESSION, activityProgress: { [activity.id]: [0] } };
    const html = wrap(state, <ActivityCard item={activity} />);
    expect(html).toContain('۱ / ۴');
    expect(html).toContain('مراحل انجام فعالیت');
    expect(html).toContain('نتیجهٔ مورد انتظار');
    expect(html).toContain('type="checkbox" checked=""');
    expect((html.match(/type="checkbox"/g) ?? []).length).toBe((activity.solution ?? []).length);
  });

  it('renders the lesson workspace hidden and with the return button', () => {
    const activity = ALL_ITEMS.find((i) => i.type === 'activity')!;
    const html = renderToStaticMarkup(
      <AppContext.Provider value={{
        state: createDefaultState(), update: () => {}, notify: () => {}, persian: true, goToTab: () => {},
        saveProjectAs: async () => {}, projectVersion: 0, addBoardFormula: () => {}, addBoardTex: () => {},
        addBoardNote: () => {}, addBoardLessonPage: () => {}, animateEquation: () => {}, openConceptAnimation: () => {}
      }}>
        <LessonWorkspace item={activity} items={[activity]} open={false} onClose={() => {}} onSelect={() => {}} />
      </AppContext.Provider>
    );
    expect(html).toContain('بازگشت به تدریس');
    expect(html).toContain('hidden');
    expect(html).toContain('میز کار تعاملی');
  });

  it('renders a compact scene player for an animation item', () => {
    const animation = ALL_ITEMS.find((i) => i.type === 'animation' && i.scene)!;
    const state = createDefaultState();
    const html = wrap(state, <SceneStage item={animation} />);
    expect(html).toContain('<svg');
    expect(html).toContain('مرحلهٔ');
    expect(html).toContain('سرعت پخش');
  });

  it('renders the independent vector tool with its components and coordinates', () => {
    const state = createDefaultState();
    state.geometry.shape = 'vector';
    state.geometry.vector = { P: { x: -4, y: -1 }, Q: { x: 1, y: -3 } };
    const html = wrap(state, <GeometryTab />);
    expect(html).toContain('مشخصات بردار');
    expect(html).toContain('مؤلفهٔ افقی dx');
    expect(html).toContain('مؤلفهٔ عمودی dy');
    expect(html).toContain('اندازهٔ بردار |v|');
    expect(html).toContain('جهت θ');
    expect(html).toContain('geo-vector-head');
    expect(html).toContain('geo-vector-component');
    // dy = -2 is shown with a negative sign; dx = 5 and the length sqrt(29) are shown too.
    expect(html).toContain('−۲');
    expect(html).toContain('P(−۴, −۱)');
    expect(html).toContain('Q(۱, −۳)');
    expect(html).toContain('تغییر عددی بردار');
    expect(html).toContain('aria-label="مقدار عددی جهت بردار θ (درجه)"');
  });

  it('offers the geometry lab and graph tab inside the lesson workspace', () => {
    const activity = ALL_ITEMS.find((i) => i.type === 'activity')!;
    const html = wrap(createDefaultState(), <LessonWorkspace item={activity} items={[activity]} open onClose={() => {}} onSelect={() => {}} />);
    expect(html).toContain('role="tablist" aria-label="ابزارهای میز کار"');
    expect(html).toContain('محتوای درس');
    expect(html).toContain('آزمایشگاه هندسه');
    expect(html).toContain('نمودارها');
    expect(html).toContain('بدون ترک میز کار');
  });

  it('renders the multi-shape board tools (selection, copy, cut, paste, delete)', () => {
    const state = createDefaultState();
    state.geometry.shape = 'multi';
    state.geometry.objects = [
      { id: 'o1', kind: 'triangle', points: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 3 }] },
      { id: 'o2', kind: 'circle', points: [{ x: 7, y: 2 }, { x: 9, y: 2 }] }
    ];
    const html = wrap(state, <GeometryTab />);
    expect(html).toContain('چند شکل با هم');
    expect(html).toContain('افزودن شکل');
    expect(html).toContain('انتخاب همه');
    expect(html).toContain('لغو انتخاب');
    expect(html).toContain('کپی');
    expect(html).toContain('کات');
    expect(html).toContain('چسباندن');
    expect(html).toContain('حذف انتخاب');
    expect(html).toContain('فهرست شکل‌ها');
    expect(html).toContain('مثلث ۱');
    expect(html).toContain('دایره ۲');
    expect(html).toContain('geo-multi');
    expect(html).toContain('multi-obj');
  });

  it('renders the embedded labs without their own page headings', () => {
    const state = createDefaultState();
    const geo = wrap(state, <GeometryTab embedded />);
    const graph = wrap(state, <GraphingTab embedded />);
    expect(geo).toContain('geo-tab embedded');
    expect(geo).not.toContain('page-heading');
    expect(geo).toContain('نوع شکل هندسی');
    expect(graph).toContain('graph-tab embedded');
    expect(graph).not.toContain('page-heading');
    expect(graph).toContain('ضریب‌های پویا');
    // The standalone tabs keep their headings.
    expect(wrap(state, <GeometryTab />)).toContain('page-heading');
    expect(wrap(state, <GraphingTab />)).toContain('page-heading');
  });

  it('keeps the teaching session when a state is saved and hydrated again', () => {
    const state = createDefaultState();
    const bookItem = ALL_ITEMS.find((i) => i.type === 'activity')!;
    state.textbook = {
      ...state.textbook, view: 'lesson', grade: bookItem.grade, bookId: bookItem.book,
      chapterNo: bookItem.chapterNo, lesson: bookItem.lesson, section: 'activity',
      itemId: bookItem.id, workspaceOpen: true, scrollTop: 320,
      activityProgress: { [bookItem.id]: [0, 2] }
    };
    state.geometry.view = { cx: -3.5, cy: 7, scale: 85 };
    state.geometry.gridStep = 0.5;
    const roundTrip = hydrateState(JSON.parse(JSON.stringify(state)));
    expect(roundTrip.textbook).toEqual(state.textbook);
    expect(roundTrip.geometry.view).toEqual({ cx: -3.5, cy: 7, scale: 85 });
    expect(roundTrip.geometry.gridStep).toBe(0.5);
    expect(getItem(roundTrip.textbook.itemId)?.id).toBe(bookItem.id);
    // Old saves without the new fields still open safely.
    const old = hydrateState({ version: 1, geometry: { shape: 'triangle' } });
    expect(old.textbook.view).toBe('library');
    expect(old.geometry.view.scale).toBeGreaterThan(0);
    expect(old.geometry.gridStep).toBe('auto');
  });
});
