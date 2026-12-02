import {
  applyFieldErrors,
  problemMessage,
  useCreateCustomer,
  type CustomerDetail,
  type FeatureConfig,
  type SaveCustomerRequest,
} from '@erp/api-client';
import { ConfigFields, defaultValues } from '@erp/metadata-engine';
import { FormModal } from '@erp/ui';
import { App, Form } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useCustomLookups } from '@/common/hooks/useCustomLookups';
import { useFeatureConfig } from '@/common/hooks/useFeatureConfig';
import { CUSTOMER_FEATURE, useRefreshPartners } from '../../partner-management';
import { toRequest, useCustomerLookups } from '../customer-form';

interface QuickCustomerProps {
  name: string;
  onClose: () => void;
  onCreated: (customer: CustomerDetail) => void;
}

export function QuickCustomerModal(props: QuickCustomerProps) {
  const config = useFeatureConfig(CUSTOMER_FEATURE);
  return config.data ? <QuickCustomerForm config={config.data} {...props} /> : null;
}

function QuickCustomerForm({
  config,
  name,
  onClose,
  onCreated,
}: QuickCustomerProps & { config: FeatureConfig }) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<SaveCustomerRequest>();
  const lookups = useCustomerLookups();
  const customLookups = useCustomLookups(config);
  const create = useCreateCustomer();
  const refresh = useRefreshPartners();
  const initialValues = useMemo(
    () => ({ ...defaultValues(config), name }) as Partial<SaveCustomerRequest>,
    [config, name],
  );

  const submit = async (values: SaveCustomerRequest) => {
    try {
      const customer = await create.mutateAsync({ data: toRequest(values) });
      await refresh();
      void message.success(t('customer.form.saved', { code: customer.code }));
      onCreated(customer);
    } catch (error) {
      void message.error(
        applyFieldErrors(form, error)
          ? t('master.fixFields')
          : problemMessage(error, t('master.failed')),
      );
      throw error;
    }
  };

  return (
    <FormModal<SaveCustomerRequest>
      open
      onClose={onClose}
      title={t('customer.form.newTitle')}
      size="lg"
      form={form}
      initialValues={initialValues}
      submitText={t('customer.form.save')}
      onSubmit={submit}
    >
      <ConfigFields config={config} lookups={{ ...customLookups, ...lookups }} />
    </FormModal>
  );
}
