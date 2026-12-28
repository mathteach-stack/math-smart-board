import { useState } from 'react';
import { Scale, Shapes, PenLine, FlaskConical, Grid3X3 } from 'lucide-react';
import { useApp } from '../../context';
import { VisualAlgebraLab } from './VisualAlgebraLab';
import { MathGeometryLab } from './MathGeometryLab';
import { HandwritingPad } from './HandwritingPad';
import { ClassTools } from './ClassTools';

export function LabTab() {
  const { addBoardFormula } = useApp();
  const [mode, setMode] = useState<'algebra' | 'geometry' | 'class'>('algebra');
  const [padOpen, setPadOpen] = useState(false);

  return (
    <div className="tab-panel lab-tab">
      <div className="page-heading">
        <div>
          <h1>آزمایشگاه ریاضی</h1>
          <p>عبارت‌ها و معادله‌ها را به مدل‌های هندسی و متحرک تبدیل کن: ترازوی معادله، کاشی‌های جبری، مدل مساحتی، کسرها و قضیه فیثاغورس؛ و در جعبه‌ابزار کلاس با کسر، محور اعداد، جدول ضرب، تاس و سکه، ساعت، تخته میخی و الگو کار کن.</p>
        </div>
        <div className="heading-stats">
          <span><FlaskConical size={16} /> مدل زنده و قابل تغییر</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPadOpen(true)}><PenLine size={16} /> دست‌نویسی ریاضی</button>
        </div>
      </div>

      <div className="card lab-tabs-card">
        <div className="segmented" role="tablist" aria-label="بخش‌های آزمایشگاه ریاضی">
          <button type="button" role="tab" aria-selected={mode === 'algebra'} className={mode === 'algebra' ? 'active' : ''} onClick={() => setMode('algebra')}><Scale size={16} /> جبر بصری: ترازو و کاشی‌ها</button>
          <button type="button" role="tab" aria-selected={mode === 'geometry'} className={mode === 'geometry' ? 'active' : ''} onClick={() => setMode('geometry')}><Shapes size={16} /> هندسه از جبر: مدل مساحتی</button>
          <button type="button" role="tab" aria-selected={mode === 'class'} className={mode === 'class' ? 'active' : ''} onClick={() => setMode('class')}><Grid3X3 size={16} /> جعبه‌ابزار کلاس: کسر، محور، احتمال</button>
        </div>
      </div>

      {mode === 'algebra' && <VisualAlgebraLab />}
      {mode === 'geometry' && <MathGeometryLab />}
      {mode === 'class' && <ClassTools />}

      {padOpen && (
        <HandwritingPad
          onClose={() => setPadOpen(false)}
          onInsert={(expr, label) => addBoardFormula(expr, label)}
        />
      )}
    </div>
  );
}
