import type { AccountTheme } from '@erp/api-client';
import {
  CUSTOM_PRESET,
  DEFAULT_PRESET,
  DEFAULT_SIDER,
  defaultAppearance,
  siderStyles,
  themePresets,
  useThemeStore,
  type ModePreference,
  type SiderStyle,
} from '@erp/ui';

const MODES: ModePreference[] = ['light', 'dark', 'system'];

export function applyAccountTheme(theme: AccountTheme | null) {
  if (!theme) {
    const { preset, customPrimary, sider, mode, compact } = defaultAppearance;
    useThemeStore.setState({ preset, customPrimary, sider, mode, compact });
    return;
  }
  const known = theme.preset === CUSTOM_PRESET || themePresets.some((p) => p.key === theme.preset);
  useThemeStore.setState({
    preset: known ? theme.preset : DEFAULT_PRESET,
    customPrimary: theme.customPrimary ?? null,
    sider: siderStyles.includes(theme.sider as SiderStyle)
      ? (theme.sider as SiderStyle)
      : DEFAULT_SIDER,
    mode: MODES.includes(theme.mode as ModePreference) ? (theme.mode as ModePreference) : 'light',
    compact: theme.compact,
  });
}
