import { getGetPricingTargetOptionsQueryKey, useGetPricingTargetOptions } from '@erp/api-client';
import { useDebouncedValue } from '@erp/ui';
import { keepPreviousData } from '@tanstack/react-query';
import { Select } from 'antd';
import { useState } from 'react';
import { lookupLabel, useUnitKey } from '@/common/master-data';

export function TargetSelect({
  id,
  kind,
  names,
  placeholder,
  value,
  onChange,
}: {
  id?: string;
  kind: string;
  names: Record<string, string>;
  placeholder: string;
  value?: number[];
  onChange?: (value: number[]) => void;
}) {
  const [search, setSearch] = useState('');
  const params = { kind, search: useDebouncedValue(search).trim() || undefined };
  const query = useGetPricingTargetOptions(params, {
    query: {
      queryKey: useUnitKey(getGetPricingTargetOptionsQueryKey(params)),
      placeholderData: keepPreviousData,
    },
  });

  const found = query.data ?? [];
  const options = found.map((option) => ({ value: option.id, label: lookupLabel(option) }));
  for (const chosen of value ?? []) {
    if (!found.some((option) => option.id === chosen)) {
      options.push({ value: chosen, label: names[`${kind}:${chosen}`] ?? String(chosen) });
    }
  }

  return (
    <Select<number[]>
      id={id}
      mode="multiple"
      allowClear
      showSearch
      filterOption={false}
      loading={query.isFetching}
      className="erp-w-full"
      placeholder={placeholder}
      value={value}
      options={options}
      onSearch={setSearch}
      onChange={onChange}
    />
  );
}
