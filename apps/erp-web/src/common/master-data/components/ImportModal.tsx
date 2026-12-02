import { DownloadOutlined, UploadOutlined } from '@ant-design/icons';
import { ApiError, problemMessage, type FeatureConfig } from '@erp/api-client';
import { useText, type FieldValues, type LookupSources } from '@erp/metadata-engine';
import { AppModal, Dropzone, downloadCsv, formatNumber } from '@erp/ui';
import { Alert, Progress, Typography, type UploadFile } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCustomLookups } from '@/common/hooks/useCustomLookups';
import { importFields, parseCsv, rowValues, type CellError } from '../import';

interface Problem {
  row: number;
  cells: string[];
  message: string;
}

interface Parsed {
  headers: string[];
  ready: { row: number; cells: string[]; values: FieldValues }[];
  problems: Problem[];
}

export function ImportModal<V>({
  title,
  fileName,
  config,
  lookups,
  onSave,
  onClose,
}: {
  title: string;
  fileName: string;
  config: FeatureConfig;
  lookups: LookupSources;
  onSave: (values: V) => Promise<unknown>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const text = useText();
  const allLookups = { ...useCustomLookups(config), ...lookups };
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [parsed, setParsed] = useState<Parsed>();
  const [done, setDone] = useState<{ saved: number; failed: Problem[] }>();
  const [progress, setProgress] = useState<number>();
  const fields = importFields(config);
  const labelOf = (field: (typeof fields)[number]) => text(field.label) ?? field.key;

  const cellMessage = (error: CellError) =>
    t(`master.import.error.${error.kind}`, { field: labelOf(error.field) });

  const downloadTemplate = () =>
    downloadCsv(
      `${fileName}-template`,
      [],
      fields.map((f) => ({ header: labelOf(f), value: () => '' })),
    );

  const choose = async (next: UploadFile[]) => {
    const file = next.at(-1);
    setFiles(file ? [file] : []);
    setDone(undefined);
    if (!file?.originFileObj) return setParsed(undefined);
    const [headers = [], ...rows] = parseCsv(await file.originFileObj.text());
    const result: Parsed = { headers, ready: [], problems: [] };
    rows.forEach((cells, i) => {
      const row = i + 2;
      const { values, errors } = rowValues(config, headers, cells, allLookups, labelOf);
      if (errors.length)
        result.problems.push({ row, cells, message: errors.map(cellMessage).join(' · ') });
      else result.ready.push({ row, cells, values });
    });
    setParsed(result);
  };

  const run = async () => {
    if (!parsed) return;
    const failed: Problem[] = [...parsed.problems];
    let saved = 0;
    setProgress(0);
    for (const [i, item] of parsed.ready.entries()) {
      try {
        await onSave(item.values as V);
        saved++;
      } catch (error) {
        const fieldErrors =
          error instanceof ApiError ? Object.values(error.fieldErrors).flat() : [];
        failed.push({
          row: item.row,
          cells: item.cells,
          message: fieldErrors.length
            ? fieldErrors.join(' · ')
            : problemMessage(error, t('master.failed')),
        });
      }
      setProgress(Math.round(((i + 1) / parsed.ready.length) * 100));
    }
    setProgress(undefined);
    setDone({ saved, failed: failed.sort((a, b) => a.row - b.row) });
  };

  const downloadFailed = () =>
    done &&
    downloadCsv(`${fileName}-failed`, done.failed, [
      ...(parsed?.headers ?? []).map((header, i) => ({
        header,
        value: (p: Problem) => p.cells[i] ?? '',
      })),
      { header: t('master.import.colProblem'), value: (p: Problem) => p.message },
    ]);

  const problems = done?.failed ?? parsed?.problems ?? [];
  const running = progress !== undefined;

  return (
    <AppModal
      open
      onClose={running ? () => undefined : onClose}
      title={title}
      subtitle={t('master.import.subtitle')}
      actions={[
        {
          key: 'template',
          label: t('master.import.template'),
          icon: <DownloadOutlined />,
          variant: 'text',
          onClick: downloadTemplate,
        },
        done
          ? { key: 'close', label: t('common.close'), variant: 'primary', onClick: onClose }
          : {
              key: 'import',
              label: t('master.import.run', { count: parsed?.ready.length ?? 0 }),
              icon: <UploadOutlined />,
              variant: 'primary',
              disabled: !parsed?.ready.length,
              loading: running,
              onClick: run,
            },
      ]}
    >
      <div className="erp-stack">
        <Typography.Paragraph type="secondary">{t('master.import.steps')}</Typography.Paragraph>
        {!done && (
          <Dropzone
            value={files}
            onChange={(next) => void choose(next)}
            accept=".csv"
            multiple={false}
            hint={t('master.import.hint')}
          />
        )}
        {running && <Progress percent={progress} />}
        {parsed && !done && (
          <Alert
            type={parsed.problems.length ? 'warning' : 'success'}
            showIcon
            message={t('master.import.ready', {
              ready: formatNumber(parsed.ready.length),
              problems: formatNumber(parsed.problems.length),
            })}
          />
        )}
        {done && (
          <Alert
            type={done.failed.length ? 'warning' : 'success'}
            showIcon
            message={t('master.import.done', {
              saved: formatNumber(done.saved),
              failed: formatNumber(done.failed.length),
            })}
            action={
              done.failed.length > 0 && (
                <Typography.Link onClick={downloadFailed}>
                  {t('master.import.downloadFailed')}
                </Typography.Link>
              )
            }
          />
        )}
        {problems.length > 0 && (
          <ul className="erp-import__problems">
            {problems.map((problem) => (
              <li key={problem.row}>
                <b>{t('master.import.row', { row: problem.row })}</b> {problem.message}
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppModal>
  );
}
