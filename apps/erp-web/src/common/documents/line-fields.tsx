import type { FeatureConfig } from '@erp/api-client';
import { Input, type FormRule } from 'antd';
import type { NamePath } from 'antd/es/form/interface';
import { createContext, type ReactNode } from 'react';

export const LineConfig = createContext<FeatureConfig | undefined>(undefined);

export type LinePath = (key: string) => NamePath;

export interface BaseLine {
  itemId?: number | null;
  itemCode?: string;
  itemName?: string;
  uomName?: string;
  quantity?: number | null;
  isOfferItem?: boolean;
}

export interface LineField<L> {
  key: string;
  name?: string;
  label: string;
  input: (path: LinePath, line: Partial<L> | undefined) => ReactNode;
  view: (line: L, index: number) => ReactNode;
  own?: boolean;
  inline?: boolean;
  checked?: boolean;
  span?: number;
  rules?: FormRule[];
  align?: 'end';
  className?: string;
}

export interface LineInfo<L> {
  key: string;
  title: string;
  view: (line: L, index: number) => ReactNode;
}

export function textLine<L>(
  key: Extract<keyof L, string>,
  label: string,
  placeholder: string,
  maxLength: number,
  span?: number,
): LineField<L> {
  return {
    key,
    label,
    span,
    input: () => <Input maxLength={maxLength} placeholder={placeholder} />,
    view: (line) => (line[key] as ReactNode) || '—',
  };
}

export const LINE_REMARKS = 'lineRemarks';

export function remarksLine<L>(
  label: string,
  placeholder: string,
  maxLength: number,
): LineField<L> {
  return {
    ...textLine<L>('remarks' as Extract<keyof L, string>, label, placeholder, maxLength, 2),
    key: LINE_REMARKS,
    name: 'remarks',
  };
}
