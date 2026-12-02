import { AppModal } from '@erp/ui';
import { Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { useRecordChanged } from './record-changed';

export function RecordChangedModal() {
  const { t } = useTranslation();
  const { open, setOpen } = useRecordChanged();
  const close = () => setOpen(false);

  return (
    <AppModal
      open={open}
      onClose={close}
      title={t('master.changedTitle')}
      size="sm"
      actions={[
        { key: 'keep', label: t('master.changedKeep'), variant: 'text', onClick: close },
        {
          key: 'reload',
          label: t('result.reload'),
          variant: 'primary',
          onClick: () => window.location.reload(),
        },
      ]}
    >
      <Typography.Paragraph>{t('master.changedText')}</Typography.Paragraph>
    </AppModal>
  );
}
