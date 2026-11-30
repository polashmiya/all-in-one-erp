import type { PointerEvent as ReactPointerEvent, ThHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { COLUMN_MAX_WIDTH, COLUMN_MIN_WIDTH } from './constants';

export interface ResizeHandlers {
  onResize?: (width: number) => void;
  onResizeEnd?: (width: number) => void;
}

const stopClick = (e: MouseEvent) => e.stopPropagation();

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
    const widthAt = (x: number) =>
      Math.min(COLUMN_MAX_WIDTH, Math.max(COLUMN_MIN_WIDTH, Math.round(startWidth + x - startX)));
    const move = (ev: PointerEvent) => onResize(widthAt(ev.clientX));
    const end = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.addEventListener('click', stopClick, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', stopClick, { capture: true }));
      onResizeEnd(widthAt(ev.clientX));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
  };

  return (
    <th {...props}>
      {children}
      <span
        role="separator"
        aria-orientation="vertical"
        aria-label={t('table.resizeColumn')}
        className="erp-table__resizer"
        onPointerDown={start}
        onClick={(e) => e.stopPropagation()}
      />
    </th>
  );
}
