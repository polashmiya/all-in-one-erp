import type { ConfigField, ConfigSection, FeatureConfig, LocalizedLabel } from '@erp/api-client';
import { localize, useLanguageStore, type FieldColumns } from '@erp/ui';
import { useCallback } from 'react';

export type FieldValues = Record<string, unknown>;

const NUMERIC_TYPES = new Set(['number', 'decimal', 'money', 'percent', 'lookup']);

export const isNumeric = (field: ConfigField) => NUMERIC_TYPES.has(field.type);

export const isText = (field: ConfigField) => field.type === 'text' || field.type === 'textarea';

export const CUSTOM_DATA = 'customData';

export const namePath = (field: ConfigField) =>
  field.custom ? [CUSTOM_DATA, field.key] : field.key;

export const headerTabs = (config: FeatureConfig) =>
  config.tabs.map((tab) => ({
    ...tab,
    sections: tab.sections.filter((section) => !section.lines),
  }));

export const lineSection = (config: FeatureConfig): ConfigSection | undefined =>
  config.tabs.flatMap((tab) => tab.sections).find((section) => section.lines);

export const fieldsOf = (config: FeatureConfig) =>
  headerTabs(config).flatMap((tab) => tab.sections.flatMap((section) => section.fields));

export const fieldMap = (config: FeatureConfig) =>
  new Map(fieldsOf(config).map((field) => [field.key, field]));

export const displayKey = (field: ConfigField) =>
  field.type === 'lookup' && field.key.endsWith('Id') ? `${field.key.slice(0, -2)}Name` : field.key;

const WIDE_COLUMNS = 6;

export const columnsOf = (count: number): FieldColumns =>
  count >= WIDE_COLUMNS ? WIDE_COLUMNS : (Math.min(Math.max(count, 1), 4) as FieldColumns);

export const sectionColumns = (count: number): FieldColumns | undefined =>
  count > 0 ? columnsOf(count) : undefined;

export function defaultsOf(fields: ConfigField[]): FieldValues {
  const values: FieldValues = {};
  const custom: FieldValues = {};
  for (const field of fields) {
    const target = field.custom ? custom : values;
    if (field.type === 'boolean') target[field.key] = field.defaultValue === 'true';
    else if (field.defaultValue != null)
      target[field.key] = isNumeric(field) ? Number(field.defaultValue) : field.defaultValue;
  }
  if (Object.keys(custom).length > 0) values[CUSTOM_DATA] = custom;
  return values;
}

export const defaultValues = (config: FeatureConfig) => defaultsOf(fieldsOf(config));

export function useText() {
  const language = useLanguageStore((s) => s.language);
  return useCallback(
    (label: LocalizedLabel | null | undefined) =>
      label
        ? localize({ en: label.en, ...(label.bn ? { bn: label.bn } : {}) }, language)
        : undefined,
    [language],
  );
}
