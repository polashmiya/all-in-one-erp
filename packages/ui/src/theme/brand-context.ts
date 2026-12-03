import { createContext, useContext } from 'react';
import { buildBrand, DEFAULT_SIDER, type Brand } from './brand';
import { findPreset } from './presets';

export const BrandContext = createContext<Brand>(
  buildBrand(findPreset(undefined), 'light', DEFAULT_SIDER),
);

export function useBrand() {
  return useContext(BrandContext);
}
