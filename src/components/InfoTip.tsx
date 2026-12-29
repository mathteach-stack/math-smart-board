import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';

interface Props {
  /** Accessible name of the info button. */
  label: string;
  children: ReactNode;
  className?: string;
}

/**
 * Compact contextual help: a small info icon that opens a short popover next to it.
 * It never covers the page permanently and closes with Escape or an outside click.
 */
export function InfoTip({ label, children, className }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span className={`infotip ${className ?? ''}`} ref={rootRef}>
      <button
        type="button" className="infotip-btn" aria-label={label} title={label}
        aria-expanded={open} onClick={(event) => { event.stopPropagation(); setOpen((v) => !v); }}
      >
        <Info size={15} />
      </button>
      {open && <span className="infotip-pop" role="note">{children}</span>}
    </span>
  );
}
