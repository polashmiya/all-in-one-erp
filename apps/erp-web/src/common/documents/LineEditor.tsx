import { PlusOutlined } from '@ant-design/icons';
import type { ConfigField, DocumentItemOption } from '@erp/api-client';
import { defaultsOf, lineSection, useText } from '@erp/metadata-engine';
import { DetailSection, StatusTag, TitleCell, usePlaceholder, sizes } from '@erp/ui';
import { Form, InputNumber, type FormRule } from 'antd';
import type { FormListFieldData } from 'antd/es/form/FormList';
import type { ColumnType } from 'antd/es/table';
import { useContext, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LINE_AMOUNT, LINE_ITEM, LINE_QUANTITY, LINES } from './documents';
import { ItemSelect } from './ItemSelect';
import { LinesTable, LinesTitle } from './LinesTable';
import { LineTotals, type LineTotal } from './LineTotals';
import {
  LineConfig,
  type BaseLine,
  type LineField,
  type LineInfo,
  type LinePath,
} from './line-fields';
import './documents.css';

const nameOf = <L,>(field: LineField<L>) => field.name ?? field.key;

export function LineEditor<L extends BaseLine>({
  description,
  fields,
  info = [],
  newLine,
  onPick,
  totals,
  fixed,
  saleable,
  repeat,
}: {
  description: string;
  fields: LineField<L>[];
  info?: LineInfo<L>[];
  newLine: () => Partial<L>;
  onPick: (option: DocumentItemOption) => Partial<L>;
  totals: (lines: L[]) => LineTotal[];
  fixed?: boolean;
  saleable?: boolean;
  repeat?: boolean;
}) {
  const { t } = useTranslation();
  const text = useText();
  const placeholder = usePlaceholder();
  const config = useContext(LineConfig);
  const section = config && lineSection(config);
  const form = Form.useFormInstance();
  const lines: L[] = Form.useWatch(LINES, form) ?? [];
  const [picks, setPicks] = useState(0);
  const [duplicate, setDuplicate] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const focusQuantity = (index: number) =>
    window.setTimeout(() =>
      ref.current
        ?.querySelector<HTMLElement>(`[id$="${LINES}_${index}_${LINE_QUANTITY}"]`)
        ?.focus(),
    );

  const pick = (option: DocumentItemOption, add: (line: Partial<L>) => void) => {
    setPicks((n) => n + 1);
    const twin = repeat ? -1 : lines.findIndex((l) => l?.itemId === option.id && !l?.isOfferItem);
    setDuplicate(twin >= 0);
    if (twin >= 0) {
      focusQuantity(twin);
      return;
    }
    add({
      ...defaultsOf(section?.fields ?? []),
      ...newLine(),
      itemId: option.id,
      itemCode: option.code,
      itemName: option.name,
      uomName: option.uomName,
      ...onPick(option),
    } as Partial<L>);
    focusQuantity(lines.length);
  };

  const builtIn: LineField<L>[] = [
    {
      key: LINE_ITEM,
      label: t('document.lines.item'),
      own: true,
      width: sizes.lineColumn.item,
      input: (path, line) => (
        <>
          <TitleCell
            title={
              <>
                {line?.itemName}
                {line?.isOfferItem && (
                  <StatusTag tone="success">{t('document.lines.free')}</StatusTag>
                )}
              </>
            }
            subtitle={line?.itemCode}
          />
          <Form.Item name={path(LINE_ITEM)} hidden noStyle />
        </>
      ),
    },
    {
      key: LINE_QUANTITY,
      label: t('document.lines.quantity'),
      align: 'end',
      rules: [
        {
          validator: async (_, value) => {
            if (!(Number(value) > 0)) throw new Error(t('document.lines.quantityRequired'));
          },
        },
      ],
      input: () => (
        <InputNumber<number>
          min={0}
          controls={false}
          className="erp-w-full"
          placeholder={placeholder('enter', t('document.lines.quantity'))}
        />
      ),
    },
  ];

  const all = [...builtIn, ...fields];
  const shown: { field: LineField<L>; config?: ConfigField }[] = section
    ? section.fields.flatMap((c) => {
        const field = all.find((f) => f.key === c.key);
        return field ? [{ field, config: c }] : [];
      })
    : all.map((field) => ({ field }));
  const labelOf = (field: LineField<L>, c?: ConfigField) => text(c?.label) ?? field.label;
  const rulesOf = (field: LineField<L>, c?: ConfigField): FormRule[] => [
    ...(field.rules ?? []),
    ...(c?.required && !field.own
      ? [
          {
            required: true,
            message: t('document.lines.fieldRequired', { field: labelOf(field, c) }),
          },
        ]
      : []),
  ];

  const columns: ColumnType<FormListFieldData>[] = [
    ...shown.map(({ field, config: c }) => ({
      key: field.key,
      title: labelOf(field, c),
      align: field.align,
      fixed: field.key === LINE_ITEM ? ('left' as const) : undefined,
      width: field.width ?? sizes.lineColumn.number,
      render: (_: unknown, row: FormListFieldData) => {
        const line = lines[row.name];
        const path: LinePath = (key) => [row.name, key];
        if (field.own) return field.input(path, line, row.name);
        return (
          <Form.Item
            name={path(nameOf(field))}
            rules={rulesOf(field, c)}
            valuePropName={field.checked ? 'checked' : undefined}
          >
            {field.input(path, line, row.name)}
          </Form.Item>
        );
      },
    })),
    ...info.map((column) => ({
      key: column.key,
      title: column.title,
      align: 'end' as const,
      className: 'erp-lines__amount',
      render: (_: unknown, row: FormListFieldData) => {
        const line = lines[row.name];
        return line && column.view(line, row.name);
      },
    })),
  ];

  const lineColumns = section && config?.lineColumns;
  const defaultHidden = lineColumns
    ? shown.map(({ field }) => field.key).filter((key) => !lineColumns.includes(key))
    : undefined;

  return (
    <DetailSection
      title={
        <LinesTitle
          title={text(section?.label) ?? t('document.lines.title')}
          count={lines.length}
        />
      }
      description={description}
    >
      <div className="erp-lines" ref={ref}>
        <Form.List
          name={LINES}
          rules={[
            {
              validator: async (_, value?: L[]) => {
                if (!value?.length) throw new Error(t('document.lines.required'));
              },
            },
          ]}
        >
          {(rows, { add, remove }, { errors }) => (
            <>
              <LinesTable
                settingsKey={`${config?.feature ?? LINES}.${LINES}`}
                defaultHidden={defaultHidden}
                lockedColumns={[LINE_QUANTITY, LINE_AMOUNT]}
                rows={rows}
                columns={columns}
                onRemove={(index) => {
                  setDuplicate(false);
                  remove(index);
                }}
                emptyText={fixed ? t('document.lines.emptyFixed') : undefined}
                add={
                  !fixed && (
                    <div className="erp-lines__adder">
                      <PlusOutlined className="erp-lines__plus" />
                      <div className="erp-lines__search">
                        <ItemSelect
                          key={picks}
                          placeholder={t('document.lines.itemPlaceholder')}
                          saleable={saleable}
                          onPick={(option) => pick(option, add)}
                        />
                      </div>
                      <span className={duplicate ? 'erp-lines__error' : 'erp-lines__hint'}>
                        {t(duplicate ? 'document.lines.duplicate' : 'document.lines.addHint')}
                      </span>
                    </div>
                  )
                }
              />
              <Form.ErrorList errors={errors} />
            </>
          )}
        </Form.List>
        <div className="erp-lines__summary">
          <LineTotals items={totals(lines)} />
        </div>
      </div>
    </DetailSection>
  );
}
