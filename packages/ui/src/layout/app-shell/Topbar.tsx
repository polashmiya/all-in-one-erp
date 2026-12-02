import { BellOutlined, MenuOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { Empty, Popover, Tooltip } from 'antd';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useLanguageStore } from '../../i18n/i18n';
import { localize } from '../../i18n/language';
import { ProfileMenu, type ShellUser } from './ProfileMenu';
import { useShell } from './ShellContext';
import { ThemePopover } from './ThemePopover';

const MAX_COUNT = 99;

function Breadcrumbs({ crumbs }: { crumbs: string[] }) {
  const { t } = useTranslation();
  const { trail } = useShell();
  const language = useLanguageStore((s) => s.language);
  const icon = trail[0]?.icon;
  const items = [
    ...trail.map((node, index) => ({
      key: node.key,
      label: localize(node.label, language),
      to: node.path && (index < trail.length - 1 || crumbs.length > 0) ? node.path : undefined,
    })),
    ...crumbs.map((crumb, index) => ({ key: `crumb-${index}`, label: crumb, to: undefined })),
  ];

  if (items.length === 0) return <nav className="erp-crumbs" aria-label={t('shell.breadcrumb')} />;

  return (
    <nav className="erp-crumbs" aria-label={t('shell.breadcrumb')}>
      {icon && (
        <span className="erp-crumbs__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <ol>
        {items.map((item, index) => (
          <li key={item.key}>
            {item.to ? (
              <Link to={item.to}>{item.label}</Link>
            ) : (
              <span aria-current={index === items.length - 1 ? 'page' : undefined}>
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export interface ShellNotification {
  key: string;
  title: ReactNode;
  description?: ReactNode;
  to: string;
}

export interface ShellNotifications {
  count: number;
  items: ShellNotification[];
  viewAllTo?: string;
}

function NotificationList({
  notifications,
  onNavigate,
}: {
  notifications?: ShellNotifications;
  onNavigate: () => void;
}) {
  const { t } = useTranslation();
  if (!notifications?.items.length) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={t('shell.noNotifications')}
        className="erp-notifications-empty"
      />
    );
  }
  return (
    <div className="erp-notifications">
      {notifications.items.map((item) => (
        <Link key={item.key} to={item.to} className="erp-notification" onClick={onNavigate}>
          <span className="erp-notification__title">{item.title}</span>
          {item.description && <span className="erp-notification__text">{item.description}</span>}
        </Link>
      ))}
      {notifications.viewAllTo && (
        <Link to={notifications.viewAllTo} className="erp-notifications__all" onClick={onNavigate}>
          {t('shell.notificationsAll', { count: notifications.count })}
        </Link>
      )}
    </div>
  );
}

export interface TopbarProps {
  crumbs: string[];
  user: ShellUser;
  businessUnit?: ReactNode;
  notifications?: ShellNotifications;
  themeOpen: boolean;
  onThemeOpenChange: (open: boolean) => void;
  onShortcuts: () => void;
  onProfile?: () => void;
  onChangePassword?: () => void;
  onResetPassword?: () => void;
  onLogout?: () => void;
  onOpenMenu?: () => void;
}

export function Topbar({
  crumbs,
  user,
  businessUnit,
  notifications,
  themeOpen,
  onThemeOpenChange,
  onShortcuts,
  onProfile,
  onChangePassword,
  onResetPassword,
  onLogout,
  onOpenMenu,
}: TopbarProps) {
  const { t } = useTranslation();
  const [bellOpen, setBellOpen] = useState(false);
  const unread = notifications?.count ?? 0;

  return (
    <header className="erp-topbar">
      {onOpenMenu && (
        <button
          type="button"
          className="erp-tbtn"
          aria-label={t('shell.openMenu')}
          onClick={onOpenMenu}
        >
          <MenuOutlined />
        </button>
      )}
      <Breadcrumbs crumbs={crumbs} />
      <span className="erp-spacer" />
      {businessUnit}
      {businessUnit && <span className="erp-tdiv" />}
      <ThemePopover open={themeOpen} onOpenChange={onThemeOpenChange} />
      <Popover
        trigger="click"
        placement="bottomRight"
        arrow={false}
        open={bellOpen}
        onOpenChange={setBellOpen}
        title={t('shell.notifications')}
        content={
          <NotificationList notifications={notifications} onNavigate={() => setBellOpen(false)} />
        }
      >
        <button
          type="button"
          className="erp-tbtn"
          aria-label={
            unread ? t('shell.notificationsUnread', { count: unread }) : t('shell.notifications')
          }
        >
          <BellOutlined />
          {unread > 0 && (
            <span className="erp-tbtn__count">{unread > MAX_COUNT ? `${MAX_COUNT}+` : unread}</span>
          )}
        </button>
      </Popover>
      <Tooltip title={t('shell.help')}>
        <button
          type="button"
          className="erp-tbtn"
          aria-label={t('shell.help')}
          onClick={onShortcuts}
        >
          <QuestionCircleOutlined />
        </button>
      </Tooltip>
      <span className="erp-tdiv" />
      <ProfileMenu
        user={user}
        onProfile={onProfile}
        onChangePassword={onChangePassword}
        onResetPassword={onResetPassword}
        onPreferences={() => onThemeOpenChange(true)}
        onShortcuts={onShortcuts}
        onLogout={onLogout}
      />
    </header>
  );
}
