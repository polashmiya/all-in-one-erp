import {
  usePreviewFeatureConfiguration,
  type ConfigSection,
  type FeatureConfig,
} from '@erp/api-client';
import { lineSection, useFormSections, useText } from '@erp/metadata-engine';
import { AppDrawer, DataTable } from '@erp/ui';
import { Form } from 'antd';
import { useTranslation } from 'react-i18next';

function PreviewLines({ config, section }: { config: FeatureConfig; section: ConfigSection }) {
  const { t } = useTranslation();
  const text = useText();
  const { sections } = useFormSections({
    ...config,
    tabs: [{ key: section.key, label: section.label, sections: [{ ...section, lines: false }] }],
  });
  const labels = new Map(section.fields.map((field) => [field.key, text(field.label)]));

  return (
    <section className="erp-card erp-form-block">
      {sections[0]?.content}
      <DataTable
        settingsKey={`${config.feature}.${section.key}.preview`}
        rowKey="key"
        dataSource={[]}
        columns={config.lineColumns.map((key) => ({ key, title: labels.get(key) }))}
        empty={{ title: t('layout.previewLines') }}
      />
    </section>
  );
}

function PreviewForm({ config }: { config: FeatureConfig }) {
  const { sections } = useFormSections(config);
  const lines = lineSection(config);

  return (
    <Form layout="vertical" className="erp-form" disabled>
      <div className="erp-form-stack">
        {sections.map((section) => (
          <section key={section.key} className="erp-card erp-form-block">
            {section.content}
          </section>
        ))}
        {lines && <PreviewLines config={config} section={lines} />}
      </div>
    </Form>
  );
}

export function LayoutPreview({
  accountId,
  feature,
  businessUnitId,
  open,
  title,
  subtitle,
  onClose,
}: {
  accountId: string;
  feature: string;
  businessUnitId?: string;
  open: boolean;
  title: string;
  subtitle: string;
  onClose: () => void;
}) {
  const preview = usePreviewFeatureConfiguration(
    accountId,
    feature,
    businessUnitId ? { businessUnitId } : undefined,
    { query: { enabled: open && !!feature, staleTime: 0 } },
  );

  return (
    <AppDrawer
      open={open}
      onClose={onClose}
      size="lg"
      title={title}
      subtitle={subtitle}
      loading={preview.isFetching}
    >
      {preview.data && <PreviewForm config={preview.data} />}
    </AppDrawer>
  );
}
