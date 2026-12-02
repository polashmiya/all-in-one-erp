import {
  getListTableSettingsQueryKey,
  resetTableSetting,
  saveTableSetting,
  useListTableSettings,
  type TableSettingRow,
} from '@erp/api-client';
import { TableSettingsContext, type TableSettingsSource } from '@erp/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, type ReactNode } from 'react';
import { appConfig } from '@/common/config/app.config';

export function TableSettingsProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const list = useListTableSettings({ query: { staleTime: appConfig.referenceStaleMs } });

  const source = useMemo<TableSettingsSource>(() => {
    const queryKey = getListTableSettingsQueryKey();
    return {
      tables: Object.fromEntries(
        (list.data ?? []).map((row) => [
          row.tableKey,
          {
            hidden: row.hiddenColumns,
            order: row.columnOrder,
            widths: row.columnWidths,
            views: row.savedViews,
          },
        ]),
      ),
      save: (tableKey, settings) => {
        const row = settings && {
          tableKey,
          hiddenColumns: settings.hidden,
          columnOrder: settings.order,
          columnWidths: settings.widths,
          savedViews: settings.views,
        };
        queryClient.setQueryData<TableSettingRow[]>(queryKey, (rows = []) => [
          ...rows.filter((r) => r.tableKey !== tableKey),
          ...(row ? [row] : []),
        ]);
        const request = row ? saveTableSetting(row) : resetTableSetting({ tableKey });
        void request.catch(() => queryClient.invalidateQueries({ queryKey }));
      },
    };
  }, [list.data, queryClient]);

  return <TableSettingsContext.Provider value={source}>{children}</TableSettingsContext.Provider>;
}
