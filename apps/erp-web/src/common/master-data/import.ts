import type { ConfigField, FeatureConfig } from '@erp/api-client';
import {
  CUSTOM_DATA,
  defaultValues,
  fieldsOf,
  isNumeric,
  type FieldValues,
  type LookupItem,
  type LookupSources,
} from '@erp/metadata-engine';
import { API_DATE_FORMAT } from '@erp/ui';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);

const SKIPPED_TYPES = new Set(['image', 'multiSelect']);
const TRUE_TEXT = new Set(['1', 'true', 'yes', 'y', 'হ্যাঁ']);
const FALSE_TEXT = new Set(['0', 'false', 'no', 'n', 'না']);
const BOM = new RegExp('^\uFEFF');
const DATE_INPUTS = ['YYYY-MM-DD', 'D/M/YYYY', 'D-M-YYYY', 'D MMM YYYY'];

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const source = text.replace(BOM, '');
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += char;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

export const importFields = (config: FeatureConfig) =>
  fieldsOf(config).filter((field) => !field.readOnly && !SKIPPED_TYPES.has(field.type));

export type CellError = {
  field: ConfigField;
  kind: 'required' | 'number' | 'date' | 'lookup' | 'boolean';
};

function matchLookup(items: LookupItem[], text: string, parentId: unknown) {
  const needle = text.trim().toLocaleLowerCase();
  return items.filter(
    (item) =>
      (parentId == null || item.parentId === parentId) &&
      [item.code, item.name, item.nameBn].some((v) => v?.trim().toLocaleLowerCase() === needle),
  );
}

export function rowValues(
  config: FeatureConfig,
  headers: string[],
  cells: string[],
  lookups: LookupSources,
  labelOf: (field: ConfigField) => string,
): { values: FieldValues; errors: CellError[] } {
  const values: FieldValues = defaultValues(config);
  const custom: FieldValues = { ...((values[CUSTOM_DATA] as FieldValues | undefined) ?? {}) };
  const errors: CellError[] = [];
  const index = new Map(headers.map((h, i) => [h.trim().toLocaleLowerCase(), i]));
  const fields = importFields(config);
  const ordered = [...fields.filter((f) => !f.parentField), ...fields.filter((f) => f.parentField)];

  for (const field of ordered) {
    const at =
      index.get(labelOf(field).toLocaleLowerCase()) ?? index.get(field.key.toLocaleLowerCase());
    const text = at === undefined ? '' : (cells[at] ?? '').trim();
    const target = field.custom ? custom : values;
    if (text === '') {
      if (field.required && target[field.key] == null) errors.push({ field, kind: 'required' });
      continue;
    }
    if (field.type === 'lookup') {
      const parentId = field.parentField ? values[field.parentField] : undefined;
      const found = matchLookup(lookups[field.lookup ?? ''] ?? [], text, parentId);
      if (found.length === 1) target[field.key] = found[0]!.id;
      else errors.push({ field, kind: 'lookup' });
    } else if (field.type === 'boolean') {
      const lower = text.toLocaleLowerCase();
      if (TRUE_TEXT.has(lower)) target[field.key] = true;
      else if (FALSE_TEXT.has(lower)) target[field.key] = false;
      else errors.push({ field, kind: 'boolean' });
    } else if (field.type === 'date' || field.type === 'datetime') {
      const date = dayjs(text, DATE_INPUTS, true);
      if (date.isValid()) target[field.key] = date.format(API_DATE_FORMAT);
      else errors.push({ field, kind: 'date' });
    } else if (isNumeric(field)) {
      const number = Number(text.replace(/,/g, ''));
      if (Number.isFinite(number)) target[field.key] = number;
      else errors.push({ field, kind: 'number' });
    } else target[field.key] = text;
  }

  if (Object.keys(custom).length > 0) values[CUSTOM_DATA] = custom;
  return { values, errors };
}
