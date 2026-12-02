import type { CustomerOption } from '@erp/api-client';
import { Form } from 'antd';
import { useEffect, useState } from 'react';
import { SourcePicker } from '@/common/documents/SourcePicker';
import { useFeatureAccess } from '@/common/hooks/useFeatureAccess';
import { lookupLabel } from '@/common/master-data';
import { CUSTOMER_FEATURE } from '@/modules/system-setup/partner-management/partner-management';
import { QuickCustomerModal } from '@/modules/system-setup/partner-management/customer-profile/components/QuickCustomerModal';

export function CustomerPicker<V extends object>({
  customers,
  ...props
}: {
  id?: string;
  customers?: CustomerOption[];
  current?: { id: number; name: string };
  placeholder?: string;
  disabled?: boolean;
  toValues: (customer: CustomerOption) => Partial<V>;
  value?: number | null;
  onChange?: (value: number | null) => void;
}) {
  const form = Form.useFormInstance<V>();
  const canCreate = useFeatureAccess(CUSTOMER_FEATURE).create;
  const [creating, setCreating] = useState<string>();
  const [created, setCreated] = useState<number>();
  const { onChange, toValues } = props;

  useEffect(() => {
    const option = created ? customers?.find((c) => c.id === created) : undefined;
    if (!option) return;
    setCreated(undefined);
    onChange?.(option.id);
    form.setFieldsValue(toValues(option) as never);
  }, [created, customers, onChange, toValues, form]);

  return (
    <>
      <SourcePicker<CustomerOption, V>
        {...props}
        labelOf={lookupLabel}
        options={customers?.filter((customer) => customer.isActive)}
        onCreate={canCreate && !props.disabled ? setCreating : undefined}
      />
      {creating !== undefined && (
        <QuickCustomerModal
          name={creating}
          onClose={() => setCreating(undefined)}
          onCreated={(customer) => setCreated(customer.id)}
        />
      )}
    </>
  );
}
