import Icon, { HolderOutlined, SearchOutlined } from '@ant-design/icons';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button, Checkbox, Input, Popover, Tooltip } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableSettings } from './table-settings';

const DRAG_START_DISTANCE = 4;

const ColumnsSvg = () => (
  <svg
    viewBox="0 0 16 16"
    width="1em"
    height="1em"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
  >
    <rect x="1.7" y="1.7" width="12.6" height="12.6" rx="2" />
    <path d="M6.1 1.7v12.6M9.9 1.7v12.6" />
  </svg>
);

export interface PickerColumn {
  key: string;
  title: string;
}

function PickerRow({
  column,
  visible,
  draggable,
  onToggle,
}: {
  column: PickerColumn;
  visible: boolean;
  draggable: boolean;
  onToggle: (visible: boolean) => void;
}) {
  const { t } = useTranslation();
  const sortable = useSortable({ id: column.key, disabled: !draggable });
  return (
    <div
      ref={sortable.setNodeRef}
      className={`erp-colpicker__row${sortable.isDragging ? ' is-dragging' : ''}`}
      style={{
        transform: CSS.Translate.toString(sortable.transform),
        transition: sortable.transition,
      }}
    >
      {draggable && (
        <span
          className="erp-colpicker__handle"
          aria-label={t('table.dragColumn', { name: column.title })}
          {...sortable.attributes}
          {...sortable.listeners}
        >
          <HolderOutlined />
        </span>
      )}
      <Checkbox checked={visible} onChange={(e) => onToggle(e.target.checked)}>
        {column.title}
      </Checkbox>
    </div>
  );
}

export function ColumnPicker({
  columns,
  hidden,
  customized,
  onChange,
  onReset,
}: {
  columns: PickerColumn[];
  hidden: string[];
  customized: boolean;
  onChange: (patch: Partial<TableSettings>) => void;
  onReset: () => void;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: DRAG_START_DISTANCE } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const term = query.trim().toLowerCase();
  const shown = columns.filter((c) => c.title.toLowerCase().includes(term));
  const visibleCount = columns.filter((c) => !hidden.includes(c.key)).length;
  const keys = columns.map((c) => c.key);

  const toggle = (key: string, visible: boolean) =>
    onChange({ hidden: visible ? hidden.filter((k) => k !== key) : [...hidden, key] });

  const drop = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onChange({
      order: arrayMove(keys, keys.indexOf(String(active.id)), keys.indexOf(String(over.id))),
    });
  };

  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      arrow={false}
      onOpenChange={(open) => !open && setQuery('')}
      content={
        <div className="erp-colpicker">
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder={t('table.searchColumns')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={drop}>
            <SortableContext items={keys} strategy={verticalListSortingStrategy}>
              <div className="erp-colpicker__list">
                {shown.map((c) => (
                  <PickerRow
                    key={c.key}
                    column={c}
                    visible={!hidden.includes(c.key)}
                    draggable={!term}
                    onToggle={(visible) => toggle(c.key, visible)}
                  />
                ))}
                {!shown.length && (
                  <span className="erp-colpicker__empty">{t('field.noMatches')}</span>
                )}
              </div>
            </SortableContext>
          </DndContext>
          <div className="erp-colpicker__foot">
            <span>{t('table.columnsShown', { shown: visibleCount, total: columns.length })}</span>
            {customized && (
              <button type="button" className="erp-linkbtn" onClick={onReset}>
                {t('common.reset')}
              </button>
            )}
          </div>
        </div>
      }
    >
      <Tooltip title={t('table.columns')}>
        <Button
          type="text"
          size="small"
          icon={<Icon component={ColumnsSvg} />}
          aria-label={t('table.columns')}
        />
      </Tooltip>
    </Popover>
  );
}
