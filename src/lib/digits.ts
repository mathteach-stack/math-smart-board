const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Convert Persian/Arabic digits and common Persian math signs to Latin input. */
export function normalizeDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .replace(/[٫]/g, '.')
    .replace(/[،]/g, ',')
    .replace(/[−–—]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/[÷∕]/g, '/')
    .replace(/π/g, 'pi')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≠/g, '!=')
    .replace(/\u200c/g, '');
}

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

export function toEnglishDigits(input: string): string {
  return String(input)
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}

export function localizeDigits(input: string | number, persian: boolean): string {
  return persian ? toPersianDigits(input) : String(input);
}

/** Format a measurement for the UI with Persian digits by default. */
export function formatMeasure(value: number, persian = true, maxFraction = 2): string {
  if (!Number.isFinite(value)) return persian ? 'تعریف‌نشده' : 'undefined';
  const rounded = Number(value.toFixed(maxFraction));
  const text = new Intl.NumberFormat('en-US', { maximumFractionDigits: maxFraction, useGrouping: false }).format(rounded);
  return persian ? toPersianDigits(text) : text;
}

/** Replace digits only inside visible KaTeX HTML nodes, never in its TeX annotation. */
export function persianizeKatexHtml(html: string): string {
  return html.replace(/(<span class="katex-html"[^>]*>)([\s\S]*?)(<\/span><\/span>)$/, (_m, open, body, close) => {
    const converted = body.replace(/>([^<]*)</g, (_x: string, text: string) => `>${toPersianDigits(text)}<`);
    return `${open}${converted}${close}`;
  });
}
