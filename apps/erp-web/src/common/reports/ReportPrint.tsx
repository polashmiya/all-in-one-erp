import { formatDate, DATE_TIME_FORMAT, type StatGridItem } from '@erp/ui';
import { useEffect, type Key, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { selectCurrentUnit, useAuthStore } from '@/common/store/auth-store';
import './report-print.css';

export interface PrintColumn<T> {
  key: string;
  title: string;
  end: boolean;
  cell: (row: T) => ReactNode;
}

export interface ReportPrintProps<T> {
  title: string;
  period?: { from?: string | null; to?: string | null };
  stats?: StatGridItem[];
  columns: PrintColumn<T>[];
  rows: T[];
  rowKey: (row: T) => Key;
  onDone: () => void;
}

export function ReportPrint<T>({
  title,
  period,
  stats,
  columns,
  rows,
  rowKey,
  onDone,
}: ReportPrintProps<T>) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const unit = useAuthStore(selectCurrentUnit);

  useEffect(() => {
    const timer = window.setTimeout(() => window.print());
    window.addEventListener('afterprint', onDone);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', onDone);
    };
  }, [onDone]);

  const range =
    period && (period.from || period.to)
      ? `${period.from ? formatDate(period.from) : '…'} – ${period.to ? formatDate(period.to) : '…'}`
      : undefined;

  return createPortal(
    <div className="erp-report-print">
      <header className="erp-report-print__head">
        <h2>{user?.accountName}</h2>
        <p>{unit?.name}</p>
        <h3>{title}</h3>
        {range && <p>{t('report.printPeriod', { range })}</p>}
        <p className="erp-report-print__muted">
          {t('report.printedBy', {
            name: user?.fullName ?? '',
            at: formatDate(new Date(), DATE_TIME_FORMAT),
          })}
        </p>
      </header>
      {stats && stats.length > 0 && (
        <dl className="erp-report-print__stats">
          {stats.map((stat) => (
            <div key={stat.key}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <table className="erp-report-print__table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={column.end ? 'is-end' : undefined}>
                {column.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => (
                <td key={column.key} className={column.end ? 'is-end' : undefined}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="erp-report-print__muted">{t('report.printRows', { count: rows.length })}</p>
    </div>,
    document.body,
  );
}
