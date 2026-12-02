import { CloseOutlined, StarOutlined } from '@ant-design/icons';
import { Button, Dropdown, Input, Tooltip, type MenuProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import { AppModal } from '../../components/overlays/AppModal';
import { useTableSettings } from '../../components/table/table-settings';

const NAME_MAX = 50;
const PAGE_PARAM = 'page';

function viewQuery(search: string) {
  const params = new URLSearchParams(search);
  params.delete(PAGE_PARAM);
  const query = params.toString();
  return query ? `?${query}` : '';
}

export function SavedViews({
  settingsKey,
  defaultHidden,
  onOpen,
}: {
  settingsKey: string;
  defaultHidden: string[];
  onOpen: (query: string) => void;
}) {
  const { t } = useTranslation();
  const { search } = useLocation();
  const { settings, update } = useTableSettings(settingsKey, defaultHidden);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const current = viewQuery(search);
  const active = settings.views.find((view) => view.query === current);
  const trimmed = name.trim();

  const remove = (viewName: string) =>
    update({ views: settings.views.filter((view) => view.name !== viewName) });

  const save = () => {
    update({
      views: [
        ...settings.views.filter((view) => view.name !== trimmed),
        { name: trimmed, query: current },
      ],
    });
    setNaming(false);
    setName('');
  };

  const items: MenuProps['items'] = [
    ...settings.views.map((view) => ({
      key: view.name,
      label: (
        <span className="erp-savedview">
          <span className="erp-savedview__name">{view.name}</span>
          <Tooltip title={t('views.remove')}>
            <button
              type="button"
              className="erp-savedview__remove"
              aria-label={t('views.remove')}
              onClick={(event) => {
                event.stopPropagation();
                remove(view.name);
              }}
            >
              <CloseOutlined />
            </button>
          </Tooltip>
        </span>
      ),
      onClick: () => onOpen(view.query),
    })),
    ...(settings.views.length ? [{ type: 'divider' as const }] : []),
    {
      key: 'save',
      label: t('views.save'),
      disabled: !current,
      onClick: () => {
        setName(active?.name ?? '');
        setNaming(true);
      },
    },
  ];

  return (
    <>
      <Dropdown menu={{ items, selectedKeys: active ? [active.name] : [] }} trigger={['click']}>
        <Button icon={<StarOutlined />} aria-label={t('views.title')}>
          {active?.name ?? t('views.title')}
        </Button>
      </Dropdown>
      <AppModal
        open={naming}
        onClose={() => setNaming(false)}
        title={t('views.save')}
        subtitle={t('views.saveHint')}
        size="sm"
        okText={t('common.save')}
        okDisabled={!trimmed}
        onOk={save}
      >
        <Input
          autoFocus
          value={name}
          maxLength={NAME_MAX}
          placeholder={t('views.namePlaceholder')}
          aria-label={t('views.name')}
          onChange={(event) => setName(event.target.value)}
          onPressEnter={() => trimmed && save()}
        />
      </AppModal>
    </>
  );
}
