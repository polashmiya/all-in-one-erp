import { PlusOutlined } from '@ant-design/icons';
import { DetailSection, sizes, usePlaceholder } from '@erp/ui';
import { Button, Form, InputNumber, Select, Switch } from 'antd';
import type { FormListFieldData } from 'antd/es/form/FormList';
import type { ColumnType } from 'antd/es/table';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ItemSelect } from '@/common/documents/ItemSelect';
import { LinesTable, LinesTitle } from '@/common/documents/LinesTable';
import {
  FREE_ITEM,
  ON_ORDER,
  ORDER_REWARDS,
  PERCENT,
  PERCENT_MAX,
  PRICING_RULE_FEATURE,
  REWARDS,
  SLABS,
  SLABS_MAX,
} from '../constants';
import { emptySlab, type SlabValue } from '../pricing-rule-form';

export function RuleSlabs() {
  const { t } = useTranslation();
  const placeholder = usePlaceholder();
  const form = Form.useFormInstance();
  const slabs: SlabValue[] = Form.useWatch(SLABS, form) ?? [];
  const onOrder = Form.useWatch('appliesOn', form) === ON_ORDER;
  const rewards = REWARDS.filter((reward) => !onOrder || ORDER_REWARDS.includes(reward));

  const column = (
    key: string,
    width: number,
    render: (row: FormListFieldData, slab: SlabValue | undefined) => ReactNode,
    align?: 'end',
  ): ColumnType<FormListFieldData> => ({
    key,
    title: t(`pricingRule.slabs.${key}`),
    width,
    align,
    render: (_, row) => render(row, slabs[row.name]),
  });
  const number = (label: string, props: { max?: number; disabled?: boolean } = {}) => (
    <InputNumber<number>
      min={0}
      controls={false}
      className="erp-w-full"
      placeholder={placeholder('enter', label)}
      {...props}
    />
  );

  const columns = [
    column(
      'from',
      sizes.lineColumn.number,
      (row) => (
        <Form.Item name={[row.name, 'fromValue']}>{number(t('pricingRule.slabs.from'))}</Form.Item>
      ),
      'end',
    ),
    column('reward', sizes.lineColumn.text, (row) => (
      <Form.Item name={[row.name, 'reward']}>
        <Select
          aria-label={t('pricingRule.slabs.reward')}
          options={rewards.map((reward) => ({
            value: reward,
            label: t(`pricingRule.reward.${reward}`),
          }))}
        />
      </Form.Item>
    )),
    column(
      'value',
      sizes.lineColumn.number,
      (row, slab) => (
        <Form.Item name={[row.name, 'value']}>
          {number(t('pricingRule.slabs.value'), {
            max: slab?.reward === PERCENT ? PERCENT_MAX : undefined,
            disabled: slab?.reward === FREE_ITEM,
          })}
        </Form.Item>
      ),
      'end',
    ),
    column('freeItem', sizes.lineColumn.item, (row, slab) =>
      slab?.reward === FREE_ITEM ? (
        <Form.Item name={[row.name, 'freeItemId']}>
          <ItemSelect
            saleable
            placeholder={t('pricingRule.slabs.sameItem')}
            picked={
              slab.freeItemId
                ? {
                    id: slab.freeItemId,
                    code: slab.freeItemCode ?? undefined,
                    name: slab.freeItemName ?? undefined,
                  }
                : undefined
            }
            onPick={(option) =>
              form.setFieldValue([SLABS, row.name], {
                ...slab,
                freeItemId: option.id,
                freeItemCode: option.code,
                freeItemName: option.name,
              })
            }
          />
        </Form.Item>
      ) : (
        '—'
      ),
    ),
    column(
      'freeQuantity',
      sizes.lineColumn.number,
      (row, slab) => (
        <Form.Item name={[row.name, 'freeQuantity']}>
          {number(t('pricingRule.slabs.freeQuantity'), { disabled: slab?.reward !== FREE_ITEM })}
        </Form.Item>
      ),
      'end',
    ),
    column('forEvery', sizes.lineColumn.number, (row, slab) => (
      <Form.Item name={[row.name, 'forEvery']} valuePropName="checked">
        <Switch
          aria-label={t('pricingRule.slabs.forEvery')}
          disabled={slab?.reward !== FREE_ITEM}
        />
      </Form.Item>
    )),
  ];

  return (
    <DetailSection
      title={<LinesTitle title={t('pricingRule.slabs.title')} count={slabs.length} />}
      description={t('pricingRule.slabs.description')}
    >
      <div className="erp-lines">
        <Form.List name={SLABS}>
          {(rows, { add, remove }, { errors }) => (
            <>
              <LinesTable
                settingsKey={`${PRICING_RULE_FEATURE}.${SLABS}`}
                rows={rows}
                columns={columns}
                onRemove={rows.length > 1 ? remove : undefined}
                add={
                  rows.length < SLABS_MAX && (
                    <Button type="dashed" icon={<PlusOutlined />} onClick={() => add(emptySlab())}>
                      {t('pricingRule.slabs.add')}
                    </Button>
                  )
                }
              />
              <Form.ErrorList errors={errors} />
            </>
          )}
        </Form.List>
      </div>
    </DetailSection>
  );
}
