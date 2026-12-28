import { toPersianDigits } from '../../lib/digits';
import { useApp } from '../../context';

interface TileBoardProps {
  x2: number;
  x: number;
  unit: number;
  size?: number;
}

function useNum() {
  const { persian } = useApp();
  return (v: number | string) => (persian ? toPersianDigits(String(v)) : String(v));
}

/**
 * Algebra-tile model of a polynomial side: x² squares, x bars and unit squares.
 * Positive tiles are solid; negative tiles are red with a minus sign.
 */
export function TileBoard({ x2, x, unit, size = 24 }: TileBoardProps) {
  const N = useNum();
  const counts = [Math.round(x2), Math.round(x), Math.round(unit)];
  const [c2, cx, cu] = counts;
  const unitLimit = size < 22 ? 24 : 36;
  return (
    <div className="tile-board" data-testid="tile-board">
      {c2 !== 0 && (
        <div className="tile-group">
          {Array.from({ length: Math.min(Math.abs(c2), 6) }, (_, i) => (
            <span key={i} className={`tile tile-x2 ${c2 < 0 ? 'neg' : ''}`} style={{ width: size * 2.5, height: size * 2.5, fontSize: Math.max(10, size * 0.52) }}>
              {c2 < 0 ? '−' : ''}x²
            </span>
          ))}
          {Math.abs(c2) > 6 && <span className="tile-more">× {N(Math.abs(c2) - 6)}</span>}
        </div>
      )}
      {cx !== 0 && (
        <div className="tile-group">
          {Array.from({ length: Math.min(Math.abs(cx), 12) }, (_, i) => (
            <span key={i} className={`tile tile-x ${cx < 0 ? 'neg' : ''}`} style={{ width: size * 3, height: Math.max(12, size * 0.72), fontSize: Math.max(9, size * 0.46) }}>
              {cx < 0 ? '−' : ''}x
            </span>
          ))}
          {Math.abs(cx) > 12 && <span className="tile-more">× {N(Math.abs(cx) - 12)}</span>}
        </div>
      )}
      {cu !== 0 && (
        <div className="tile-group tile-units">
          {Array.from({ length: Math.min(Math.abs(cu), unitLimit) }, (_, i) => (
            <span key={i} className={`tile tile-unit ${cu < 0 ? 'neg' : ''}`} style={{ width: size, height: size, fontSize: Math.max(8, size * 0.5) }}>
              {cu < 0 ? '−' : '۱'}
            </span>
          ))}
          {Math.abs(cu) > unitLimit && <span className="tile-more">+{N(Math.abs(cu) - unitLimit)}</span>}
        </div>
      )}
      {c2 === 0 && cx === 0 && cu === 0 && <span className="tile-zero">{N(0)}</span>}
    </div>
  );
}

interface GroupedTilesProps {
  factor: number;
  x2: number;
  x: number;
  unit: number;
  size?: number;
}

/** Factor copies of a bracketed expression, e.g. 2(x + 3) as two groups. */
export function GroupedTileBoard({ factor, x2, x, unit, size = 18 }: GroupedTilesProps) {
  const N = useNum();
  const f = Math.max(1, Math.round(factor));
  return (
    <div className="tile-groups">
      {Array.from({ length: Math.min(f, 6) }, (_, i) => (
        <div key={i} className="tile-group-box">
          <TileBoard x2={x2} x={x} unit={unit} size={size} />
        </div>
      ))}
      {f > 6 && <span className="tile-more">× {N(f)}</span>}
    </div>
  );
}

/** Short Persian description of a tile model such as «۲ میله x و ۶ مربع واحد». */
export function describeTiles(x2: number, x: number, unit: number, persian: boolean): string {
  const N = (v: number) => (persian ? toPersianDigits(Math.abs(v).toLocaleString('fa-IR', { useGrouping: false })) : String(Math.abs(v)));
  if (Math.abs(x2) < 1e-9 && Math.abs(x) < 1e-9 && Math.abs(unit) < 1e-9) return 'خالی (صفر)';
  const parts: string[] = [];
  const fmt = (v: number) => {
    if (v === 0) return '';
    const n = Number.isInteger(Math.abs(v)) ? N(v) : (persian ? toPersianDigits(String(Math.abs(v))) : String(Math.abs(v)));
    return `${v < 0 ? '− ' : ''}${n} `;
  };
  if (Math.abs(x2) > 1e-9) parts.push(`${fmt(x2)}مربع x²`);
  if (Math.abs(x) > 1e-9) parts.push(`${fmt(x)}میله x`);
  if (Math.abs(unit) > 1e-9) parts.push(`${fmt(unit)}مربع واحد`);
  return parts.join(' و ');
}
