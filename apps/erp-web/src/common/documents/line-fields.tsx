import type { FeatureConfig } from '@erp/api-client';
import { sizes } from '@erp/ui';
import { Input, type FormRule } from 'antd';
import type { NamePath } from 'antd/es/form/interface';
import { createContext, useContext, type ReactNode } from 'react';

export const LineConfig = createContext<FeatureConfig | undefined>(undefined);

export function useTableKey(part: string) {
  return `${useContext(LineConfig)?.feature ?? ''}.${part}`;
}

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
  input: (path: LinePath, line: Partial<L> | undefined, index: number) => ReactNode;
  own?: boolean;
  checked?: boolean;
  rules?: FormRule[];
  align?: 'end';
  width?: number;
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
    width: span && span > 1 ? sizes.lineColumn.wide : sizes.lineColumn.text,
    input: () => <Input maxLength={maxLength} placeholder={placeholder} />,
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
