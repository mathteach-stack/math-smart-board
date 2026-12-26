import { useEffect, useMemo, useRef } from 'react';
import { expressionToTex, mathErrorMessage, renderKatex } from '../lib/coreMath';
import { equationToTex } from '../lib/algebra';
import { toPersianDigits } from '../lib/digits';
import { useApp } from '../context';

interface MathTextProps {
  /** mathjs-style expression, e.g. "2/3 + x^2" or an equation "2x + 3 = 11". */
  expr?: string;
  /** Raw LaTeX from the solver, animation engine, or LaTeX editor. */
  tex?: string;
  block?: boolean;
  className?: string;
}

/**
 * Renders math with KaTeX ALWAYS inside an LTR container.
 * Persian digits are applied only to visible KaTeX-html text nodes, after rendering.
 */
export function MathText({ expr, tex, block = false, className = '' }: MathTextProps) {
  const { state } = useApp();
  const persian = state.settings.numerals === 'fa';
  const hostRef = useRef<HTMLSpanElement>(null);

  const { html, error } = useMemo(() => {
    let source = tex;
    if (source === undefined && expr !== undefined) {
      try {
        source = expr.includes('=') ? equationToTex(expr) : expressionToTex(expr);
      } catch (err) {
        return { html: '', error: mathErrorMessage(err) };
      }
    }
    if (source === undefined) return { html: '', error: 'عبارتی برای نمایش وجود ندارد.' };
    return { html: renderKatex(source, block), error: null };
  }, [expr, tex, block]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.innerHTML = html;
    if (!persian) return;
    host.querySelectorAll('.katex-html').forEach((root) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      while (walker.nextNode()) nodes.push(walker.currentNode as Text);
      for (const node of nodes) {
        if (node.nodeValue && /[0-9]/.test(node.nodeValue)) node.nodeValue = toPersianDigits(node.nodeValue);
      }
    });
  }, [html, persian]);

  if (error) {
    return <span className={`math-text math-invalid ${className}`} dir="rtl">{error}</span>;
  }
  return (
    <span
      ref={hostRef}
      className={`math-text ${block ? 'math-block' : ''} ${className}`}
      dir="ltr"
      lang="en"
      aria-label={expr ?? 'فرمول ریاضی'}
    />
  );
}
