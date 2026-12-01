import { DeleteOutlined, EditOutlined } from '@ant-design/icons';
import type { ConfigField, DocumentItemOption } from '@erp/api-client';
import { defaultsOf, lineSection, sectionColumns, useText } from '@erp/metadata-engine';
import {
  DataTable,
  DetailSection,
  Field,
  FieldGrid,
  RowActions,
  rowActionsWidth,
  StatusTag,
  TitleCell,
  usePlaceholder,
  type RowAction,
} from '@erp/ui';
import { Button, Form, InputNumber, type FormRule } from 'antd';
import type { FormListFieldData } from 'antd/es/form/FormList';
import type { ColumnType } from 'antd/es/table';
import { useContext, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { LINE_AMOUNT, LINE_ENTRY, LINE_ITEM, LINE_QUANTITY, LINES } from './documents';
import { ItemSelect } from './ItemSelect';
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

const spanClass = (span: number) => (span > 1 ? `erp-field-span-${span}` : undefined);

export function LineEditor<L extends BaseLine>({
  description,
  fields,
  info = [],
  newLine,
  onPick,
  totals,
  fixed,
  saleable,
}: {
  description: string;
  fields: LineField<L>[];
  info?: LineInfo<L>[];
  newLine: () => Partial<L>;
  onPick: (option: DocumentItemOption) => Partial<L>;
  totals: (lines: L[]) => LineTotal[];
  fixed?: boolean;
  saleable?: boolean;
}) {
  const { t } = useTranslation();
  const text = useText();
  const placeholder = usePlaceholder();
  const config = useContext(LineConfig);
  const section = config && lineSection(config);
  const form = Form.useFormInstance();
  const [entry] = Form.useForm();
  const lines: L[] = Form.useWatch(LINES, form) ?? [];
  const picked: Partial<L> = Form.useWatch([], { form: entry, preserve: true }) ?? {};
  const [editing, setEditing] = useState<number>();
  const entryRef = useRef<HTMLDivElement>(null);

  const blank = () => ({ ...defaultsOf(section?.fields ?? []), ...newLine() }) as Partial<L>;
  const focus = (key: string) =>
    window.setTimeout(() =>
      entryRef.current?.querySelector<HTMLElement>(`[id="${LINE_ENTRY}_${key}"]`)?.focus(),
    );

  const pick = (option: DocumentItemOption) => {
    entry.setFieldsValue({
      itemId: option.id,
      itemCode: option.code,
      itemName: option.name,
      uomName: option.uomName,
      ...onPick(option),
    } as Partial<L>);
    focus(LINE_QUANTITY);
  };

  const builtIn: LineField<L>[] = [
    {
      key: LINE_ITEM,
      label: t('document.lines.item'),
      span: 2,
      rules: [{ required: true, message: t('document.lines.itemRequired') }],
      input: (_path, line) => (
        <ItemSelect
          picked={
            line?.itemId ? { id: line.itemId, code: line.itemCode, name: line.itemName } : undefined
          }
          placeholder={t('document.lines.itemPlaceholder')}
          saleable={saleable}
          onPick={pick}
        />
      ),
      view: (line) => (
        <TitleCell
          title={
            <>
              {line.itemName}
              {line.isOfferItem && <StatusTag tone="success">{t('document.lines.free')}</StatusTag>}
            </>
          }
          subtitle={line.itemCode}
        />
      ),
    },
    {
      key: LINE_QUANTITY,
      label: t('document.lines.quantity'),
      inline: true,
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
      view: (line) => line.quantity,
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
    ...(c?.required && !field.own && field.key !== LINE_ITEM
      ? [
          {
            required: true,
            message: t('document.lines.fieldRequired', { field: labelOf(field, c) }),
          },
        ]
      : []),
  ];

  const reset = () => {
    setEditing(undefined);
    entry.resetFields();
    entry.setFieldsValue(blank());
  };

  const save = async () => {
    try {
      await entry.validateFields();
    } catch {
      return;
    }
    const line = entry.getFieldsValue(true) as L;
    const twin = lines.findIndex(
      (l, i) =>
        i !== editing && l?.itemId === line.itemId && !!l?.isOfferItem === !!line.isOfferItem,
    );
    if (twin >= 0) {
      entry.setFields([{ name: LINE_ITEM, errors: [t('document.lines.duplicate')] }]);
      return;
    }
    const next = [...lines];
    if (editing === undefined) next.push(line);
    else next[editing] = { ...lines[editing], ...line };
    form.setFieldValue(LINES, next);
    reset();
    focus(LINE_ITEM);
  };

  const edit = (index: number) => {
    setEditing(index);
    entry.resetFields();
    entry.setFieldsValue(lines[index] as Partial<L>);
    focus(LINE_QUANTITY);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' || (event.target as HTMLElement).closest('.ant-select, textarea'))
      return;
    event.preventDefault();
    void save();
  };

  const showForm = !fixed || editing !== undefined;
  const entryForm = showForm && (
    <div className="erp-lines__entry" ref={entryRef} onKeyDown={onKeyDown}>
      <Form
        form={entry}
        name={LINE_ENTRY}
        component={false}
        layout="vertical"
        initialValues={blank()}
      >
        <FieldGrid columns={sectionColumns(section?.columns ?? 0)}>
          {shown
            .filter(({ field }) => !(fixed && field.key === LINE_ITEM))
            .map(({ field, config: c }) => (
              <Field
                key={field.key}
                label={labelOf(field, c)}
                required={c?.required || field.key === LINE_ITEM || field.key === LINE_QUANTITY}
                className={spanClass(c?.colSpan ?? field.span ?? 1)}
                {...(field.own
                  ? {}
                  : {
                      name: nameOf(field),
                      rules: rulesOf(field, c),
                      valuePropName: field.checked ? 'checked' : undefined,
                    })}
              >
                {field.input((key) => key, picked)}
              </Field>
            ))}
        </FieldGrid>
        <div className="erp-lines__entry-actions">
          {editing !== undefined && (
            <span className="erp-lines__editing">
              {t('document.lines.editing', { line: editing + 1 })}
            </span>
          )}
          {editing !== undefined && <Button onClick={reset}>{t('common.cancel')}</Button>}
          <Button type="primary" onClick={() => void save()}>
            {editing === undefined ? t('document.lines.add') : t('document.lines.update')}
          </Button>
        </div>
      </Form>
    </div>
  );

  const rowActions = (index: number, remove: (index: number) => void): RowAction[] => [
    {
      key: 'edit',
      label: t('document.lines.edit'),
      icon: <EditOutlined />,
      onClick: () => edit(index),
    },
    {
      key: 'remove',
      label: t('document.lines.remove'),
      icon: <DeleteOutlined />,
      danger: true,
      onClick: () => {
        if (editing === index) reset();
        else if (editing !== undefined && editing > index) setEditing(editing - 1);
        remove(index);
      },
    },
  ];

  const errorsOf = (index: number) =>
    form
      .getFieldsError(shown.map(({ field }) => [LINES, index, nameOf(field)]))
      .flatMap((entry) => entry.errors);

  const columns = (remove: (index: number) => void): ColumnType<FormListFieldData>[] => [
    ...shown.map(({ field, config: c }) => {
      const inline = field.inline && field.key !== LINE_ITEM;
      return {
        key: field.key,
        title: labelOf(field, c),
        align: field.align,
        fixed: field.key === LINE_ITEM ? ('left' as const) : undefined,
        className: inline ? (field.className ?? 'erp-lines__number') : undefined,
        render: (_: unknown, row: FormListFieldData) => {
          const line = lines[row.name];
          const path: LinePath = (key) => [row.name, key];
          if (inline && field.own) return field.input(path, line);
          if (inline)
            return (
              <Form.Item
                name={path(nameOf(field))}
                rules={rulesOf(field, c)}
                valuePropName={field.checked ? 'checked' : undefined}
              >
                {field.input(path, line)}
              </Form.Item>
            );
          return (
            <>
              {line && field.view(line, row.name)}
              <Form.Item name={path(nameOf(field))} hidden noStyle />
              {field.key === LINE_ITEM && (
                <Form.Item noStyle shouldUpdate>
                  {() => {
                    const errors = errorsOf(row.name);
                    return errors.length > 0 && <Form.ErrorList errors={errors} />;
                  }}
                </Form.Item>
              )}
            </>
          );
        },
      };
    }),
    ...info.map((column) => ({
      key: column.key,
      title: column.title,
      align: 'end' as const,
      render: (_: unknown, row: FormListFieldData) => {
        const line = lines[row.name];
        return line && column.view(line, row.name);
      },
    })),
    {
      key: 'actions',
      title: t('table.actions'),
      align: 'end',
      fixed: 'right',
      width: rowActionsWidth(rowActions(0, remove)),
      render: (_, row) => <RowActions actions={rowActions(row.name, remove)} />,
    },
  ];

  const lineColumns = section && config?.lineColumns;
  const defaultHidden = lineColumns
    ? shown.map(({ field }) => field.key).filter((key) => !lineColumns.includes(key))
    : undefined;

  return (
    <DetailSection
      title={text(section?.label) ?? t('document.lines.title')}
      description={description}
    >
      <div className="erp-lines">
        {entryForm}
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
          {(rows, { remove }, { errors }) => (
            <>
              <DataTable<FormListFieldData>
                settingsKey={`${config?.feature ?? LINES}.${LINES}`}
                defaultHidden={defaultHidden}
                lockedColumns={[LINE_QUANTITY, LINE_AMOUNT]}
                rowKey="key"
                dataSource={rows}
                columns={columns(remove)}
                rowClassName={(row) => (row.name === editing ? 'is-editing' : '')}
                empty={{ title: t(fixed ? 'document.lines.emptyFixed' : 'document.lines.empty') }}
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
