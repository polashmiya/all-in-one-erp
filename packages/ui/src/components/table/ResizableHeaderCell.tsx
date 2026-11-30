import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ThHTMLAttributes,
} from 'react';
import { useTranslation } from 'react-i18next';
import { clampWidth } from './table-settings';

export interface ResizeHandlers {
  onResize?: (width: number) => void;
  onResizeEnd?: (width: number) => void;
}

const BODY_ROWS = '.ant-table-tbody > tr.ant-table-row';

const stopClick = (e: MouseEvent) => e.stopPropagation();

function fitWidth(th: HTMLTableCellElement) {
  const rows = th.closest('.ant-table')?.querySelectorAll<HTMLTableRowElement>(BODY_ROWS) ?? [];
  const cells = [th, ...Array.from(rows, (r) => r.cells.item(th.cellIndex))].filter(
    (c) => c !== null,
  );
  const styles = cells.map((c) => c.style.cssText);
  cells.forEach((c) => {
    c.style.display = 'inline-block';
    c.style.width = 'max-content';
  });
  const width = Math.max(...cells.map((c) => c.getBoundingClientRect().width));
  cells.forEach((c, i) => (c.style.cssText = styles[i]!));
  return clampWidth(Math.ceil(width));
}

export function ResizableHeaderCell({
  onResize,
  onResizeEnd,
  children,
  ...props
}: ThHTMLAttributes<HTMLTableCellElement> & ResizeHandlers) {
  const { t } = useTranslation();
  if (!onResize || !onResizeEnd) return <th {...props}>{children}</th>;

  const start = (e: ReactPointerEvent<HTMLSpanElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = e.currentTarget.parentElement!.offsetWidth;
    const widthAt = (x: number) => clampWidth(Math.round(startWidth + x - startX));
    let moved = false;
    const move = (ev: PointerEvent) => {
      moved = true;
      onResize(widthAt(ev.clientX));
    };
    const end = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.addEventListener('click', stopClick, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', stopClick, { capture: true }));
      if (moved) onResizeEnd(widthAt(ev.clientX));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
  };

  const fit = (e: ReactMouseEvent<HTMLSpanElement>) => {
    e.stopPropagation();
    onResizeEnd(fitWidth(e.currentTarget.parentElement as HTMLTableCellElement));
  };

  return (
    <th {...props}>
      {children}
      <span
        role="separator"
        aria-orientation="vertical"
        aria-label={t('table.resizeColumn')}
        title={t('table.resizeColumn')}
        className="erp-table__resizer"
        onPointerDown={start}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={fit}
      />
    </th>
  );
}
