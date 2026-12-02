import { DatePicker } from 'antd';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { API_DATE_FORMAT, DATE_FORMAT } from '../../utils/format';
import { useDatePresets } from './date-presets';

export interface DateRangeFilterProps {
  label: string;
  from: string | null;
  to: string | null;
  onChange: (from: string | null, to: string | null) => void;
}

export function DateRangeFilter({ label, from, to, onChange }: DateRangeFilterProps) {
  const { t } = useTranslation();
  const presets = useDatePresets();

  return (
    <DatePicker.RangePicker
      className="erp-w-full"
      aria-label={label}
      placeholder={[t('filter.from'), t('filter.to')]}
      prefix={from || to ? <span className="erp-filter__label">{label}:</span> : undefined}
      value={[from ? dayjs(from) : null, to ? dayjs(to) : null]}
      allowEmpty={[true, true]}
      presets={presets}
      format={DATE_FORMAT}
      onChange={(dates) =>
        onChange(
          dates?.[0] ? dates[0].format(API_DATE_FORMAT) : null,
          dates?.[1] ? dates[1].format(API_DATE_FORMAT) : null,
        )
      }
    />
  );
}
