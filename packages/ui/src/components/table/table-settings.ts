import { createContext, useContext } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { COLUMN_MAX_WIDTH, COLUMN_MIN_WIDTH } from './constants';

export interface SavedView {
  name: string;
  query: string;
}

export interface TableSettings {
  hidden: string[];
  order: string[];
  widths: Record<string, number>;
  views: SavedView[];
}

export interface TableSettingsSource {
  tables: Record<string, Partial<TableSettings>>;
  save: (key: string, settings: TableSettings | null) => void;
}

export const TableSettingsContext = createContext<TableSettingsSource | null>(null);

const useLocalTableSettings = create<TableSettingsSource>()(
  persist(
    (set) => ({
      tables: {},
      save: (key, settings) =>
        set((s) => {
          const { [key]: _removed, ...rest } = s.tables;
          return { tables: settings ? { ...rest, [key]: settings } : rest };
        }),
    }),
    { name: 'erp.ui.tables' },
  ),
);

export function useTableSettings(key: string, defaultHidden: string[] = []) {
  const local = useLocalTableSettings();
  const source = useContext(TableSettingsContext) ?? local;
  const saved = source.tables[key];
  const settings: TableSettings = {
    hidden: defaultHidden,
    order: [],
    widths: {},
    views: [],
    ...saved,
  };
  const columnsChanged =
    !!saved &&
    (settings.hidden.join() !== defaultHidden.join() ||
      settings.order.length > 0 ||
      Object.keys(settings.widths).length > 0);
  return {
    settings,
    customized: columnsChanged,
    update: (patch: Partial<TableSettings>) => source.save(key, { ...settings, ...patch }),
    reset: () =>
      source.save(
        key,
        settings.views.length
          ? { hidden: defaultHidden, order: [], widths: {}, views: settings.views }
          : null,
      ),
  };
}

export function arrange<T extends { key: string }>(
  items: T[],
  movable: (item: T) => boolean,
  order: string[],
): T[] {
  if (!order.length) return items;
  const moving = items.filter(movable);
  const rank = (item: T) => {
    const index = order.indexOf(item.key);
    return index < 0 ? order.length + moving.indexOf(item) : index;
  };
  const sorted = [...moving].sort((a, b) => rank(a) - rank(b));
  let next = 0;
  return items.map((item) => (movable(item) ? sorted[next++]! : item));
}

export const clampWidth = (width: number) =>
  Math.min(COLUMN_MAX_WIDTH, Math.max(COLUMN_MIN_WIDTH, width));
