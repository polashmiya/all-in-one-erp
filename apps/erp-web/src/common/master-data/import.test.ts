import type { ConfigField, FeatureConfig } from '@erp/api-client';
import { describe, expect, it } from 'vitest';
import { parseCsv, rowValues } from './import';

const field = (key: string, type: string, extra: Partial<ConfigField> = {}): ConfigField => ({
  key,
  type,
  label: { en: key, bn: key },
  help: null,
  placeholder: null,
  required: false,
  readOnly: false,
  colSpan: 1,
  defaultValue: null,
  maxLength: null,
  min: null,
  max: null,
  precision: null,
  lookup: null,
  parentField: null,
  ...extra,
});

const config = (fields: ConfigField[]) =>
  ({
    feature: 'test',
    version: 1,
    tabs: [{ key: 'general', sections: [{ key: 'details', fields }] }],
    columns: [],
    filters: [],
    lineColumns: [],
  }) as unknown as FeatureConfig;

const label = (f: ConfigField) => f.label.en;

describe('parseCsv', () => {
  it('reads quotes, commas, new lines and skips empty rows', () => {
    expect(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\n\n1,\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['1', ''],
    ]);
  });
});

describe('rowValues', () => {
  const lookups = {
    category: [
      { id: 1, code: 'MED', name: 'Medicine', isActive: true },
      { id: 2, code: 'FOOD', name: 'Food', isActive: true },
    ],
    sub: [
      { id: 10, name: 'Tablet', parentId: 1, isActive: true },
      { id: 11, name: 'Tablet', parentId: 2, isActive: true },
    ],
  };
  const fields = [
    field('name', 'text', { required: true }),
    field('price', 'money'),
    field('active', 'boolean', { defaultValue: 'true' }),
    field('since', 'date'),
    field('categoryId', 'lookup', { lookup: 'category' }),
    field('subId', 'lookup', { lookup: 'sub', parentField: 'categoryId' }),
    field('note', 'text', { custom: true }),
  ];

  it('maps text, numbers, switches, dates, lookups by code or name and custom fields', () => {
    const { values, errors } = rowValues(
      config(fields),
      ['name', 'price', 'active', 'since', 'categoryId', 'subId', 'note'],
      ['Napa', '1,250.50', 'no', '15/7/2026', 'food', 'Tablet', 'hello'],
      lookups,
      label,
    );
    expect(errors).toEqual([]);
    expect(values).toEqual({
      name: 'Napa',
      price: 1250.5,
      active: false,
      since: '2026-07-15',
      categoryId: 2,
      subId: 11,
      customData: { note: 'hello' },
    });
  });

  it('reports a missing required value and values it cannot read', () => {
    const { errors } = rowValues(
      config(fields),
      ['name', 'price', 'since', 'categoryId'],
      ['', 'abc', '31/31/2026', 'Toys'],
      lookups,
      label,
    );
    expect(errors.map((e) => `${e.field.key}:${e.kind}`)).toEqual([
      'name:required',
      'price:number',
      'since:date',
      'categoryId:lookup',
    ]);
  });
});
