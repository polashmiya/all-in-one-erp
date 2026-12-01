import { PlusOutlined } from '@ant-design/icons';
import {
  getGetCustomerOptionsQueryKey,
  getGetSupplierOptionsQueryKey,
  useGetCustomerOptions,
  useGetSupplierOptions,
} from '@erp/api-client';
import { selectOptions, type LookupItem } from '@erp/metadata-engine';
import { DetailSection, formatMoney, MoneyInput, usePlaceholder, sizes } from '@erp/ui';
import { Button, Form, Input, Select, type TableColumnsType } from 'antd';
import type { FormListFieldData } from 'antd/es/form/FormList';
import { useTranslation } from 'react-i18next';
import { LinesTable, LinesTitle } from '@/common/documents/LinesTable';
import { LineTotals } from '@/common/documents/LineTotals';
import { useUnitKey } from '@/common/master-data';
import '@/common/documents/documents.css';
import { useAccountOptions } from '../../../accounting';
import { JOURNAL_FEATURE, LINE_REMARKS_MAX, MIN_LINES } from '../constants';
import { journalTotals, type JournalLineValue, type JournalValues } from '../journal-form';

const SIDES = ['debit', 'credit'] as const;

export function JournalLines() {
  const { t } = useTranslation();
  const placeholder = usePlaceholder();
  const form = Form.useFormInstance<JournalValues>();
  const lines: JournalLineValue[] = Form.useWatch('lines', form) ?? [];
  const totals = journalTotals(lines);
  const accounts = useAccountOptions();
  const suppliers = useGetSupplierOptions({
    query: { queryKey: useUnitKey(getGetSupplierOptionsQueryKey()) },
  });
  const customers = useGetCustomerOptions({
    query: { queryKey: useUnitKey(getGetCustomerOptionsQueryKey()) },
  });
  const postable = accounts?.filter((a) => !a.isGroup && !a.postingKeys.includes('inventory'));

  const side = (key: (typeof SIDES)[number]) => ({
    key,
    title: t(`accounting.${key}`),
    width: sizes.lineColumn.money,
    align: 'end' as const,
    render: (_: unknown, field: FormListFieldData) => {
      const other = key === 'debit' ? 'credit' : 'debit';
      return (
        <Form.Item
          name={[field.name, key]}
          dependencies={[['lines', field.name, other]]}
          rules={[
            {
              validator: async () => {
                const line = form.getFieldValue(['lines', field.name]) as JournalLineValue;
                if (key === 'debit' && !line?.debit === !line?.credit) {
                  throw new Error(t('journal.lines.oneSide'));
                }
              },
            },
          ]}
        >
          <MoneyInput
            compact
            className="erp-w-full"
            placeholder={placeholder('enter', t(`accounting.${key}`))}
          />
        </Form.Item>
      );
    },
  });

  const party = (
    name: 'supplierId' | 'customerId',
    key: 'supplier' | 'customer',
    options: LookupItem[] | undefined,
    requiredFor: string[],
  ) => ({
    key,
    title: t(`journal.lines.${key}`),
    width: sizes.lineColumn.money,
    render: (_: unknown, field: FormListFieldData) => (
      <Form.Item
        name={[field.name, name]}
        dependencies={[['lines', field.name, 'chartOfAccountId']]}
        rules={[
          {
            validator: async (_rule, value) => {
              const id = form.getFieldValue(['lines', field.name, 'chartOfAccountId']);
              const account = accounts?.find((a) => a.id === id);
              if (!value && account?.postingKeys.some((k) => requiredFor.includes(k))) {
                throw new Error(t(`journal.lines.${key}Required`));
              }
            },
          },
        ]}
      >
        <Select<number>
          allowClear
          showSearch
          optionFilterProp="label"
          popupMatchSelectWidth={false}
          className="erp-w-full"
          placeholder={placeholder('select', t(`journal.lines.${key}`))}
          options={selectOptions(options, lines[field.name]?.[name])}
        />
      </Form.Item>
    ),
  });

  const columns: TableColumnsType<FormListFieldData> = [
    {
      key: 'account',
      title: t('accounting.account'),
      width: sizes.lineColumn.item,
      render: (_, field) => (
        <div className="erp-lines__cell">
          <Form.Item
            name={[field.name, 'chartOfAccountId']}
            rules={[{ required: true, message: t('journal.lines.accountRequired') }]}
          >
            <Select<number>
              showSearch
              optionFilterProp="label"
              placeholder={placeholder('select', t('accounting.account'))}
              options={selectOptions(postable, lines[field.name]?.chartOfAccountId)}
            />
          </Form.Item>
          <Form.Item name={[field.name, 'remarks']}>
            <Input
              size="small"
              variant="filled"
              maxLength={LINE_REMARKS_MAX}
              placeholder={t('journal.lines.remarks')}
            />
          </Form.Item>
        </div>
      ),
    },
    party('supplierId', 'supplier', suppliers.data, ['accounts-payable']),
    party('customerId', 'customer', customers.data, ['accounts-receivable', 'customer-advance']),
    ...SIDES.map(side),
  ];

  return (
    <DetailSection
      title={<LinesTitle title={t('journal.lines.title')} count={lines.length} />}
      description={t('journal.lines.description')}
    >
      <Form.List
        name="lines"
        rules={[
          {
            validator: async (_, value?: JournalLineValue[]) => {
              if (journalTotals(value ?? []).difference !== 0) {
                throw new Error(t('journal.lines.unbalanced'));
              }
            },
          },
        ]}
      >
        {(fields, { add, remove }, { errors }) => (
          <div className="erp-lines">
            <LinesTable
              settingsKey={`${JOURNAL_FEATURE}.lines`}
              rows={fields}
              columns={columns}
              onRemove={remove}
              canRemove={lines.length > MIN_LINES}
              add={
                <Button type="text" icon={<PlusOutlined />} onClick={() => add({})}>
                  {t('journal.lines.add')}
                </Button>
              }
            />
            <Form.ErrorList errors={errors} />
            <div className="erp-lines__summary">
              <LineTotals
                items={[
                  {
                    key: 'debit',
                    label: t('journal.totals.debit'),
                    value: formatMoney(totals.debit),
                  },
                  {
                    key: 'credit',
                    label: t('journal.totals.credit'),
                    value: formatMoney(totals.credit),
                  },
                  {
                    key: 'difference',
                    label: t('journal.totals.difference'),
                    value: formatMoney(totals.difference),
                    strong: true,
                  },
                ]}
              />
            </div>
          </div>
        )}
      </Form.List>
    </DetailSection>
  );
}
