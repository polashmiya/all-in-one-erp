import { Button, Result } from 'antd';
import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { isRouteErrorResponse, useNavigate, useRouteError } from 'react-router';
import { useHomePath } from '../../layout/app-shell/ShellContext';
import { reportError } from '../../utils/error-reporting';

export function NotFoundResult() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const home = useHomePath();

  return (
    <Result
      status="404"
      title={t('result.notFoundTitle')}
      subTitle={t('result.notFoundText')}
      extra={
        <Button type="primary" onClick={() => navigate(home)}>
          {t('result.backHome')}
        </Button>
      }
    />
  );
}

export function ForbiddenResult() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const home = useHomePath();

  return (
    <Result
      status="403"
      title={t('result.forbiddenTitle')}
      subTitle={t('result.forbiddenText')}
      extra={
        <Button type="primary" onClick={() => navigate(home)}>
          {t('result.backHome')}
        </Button>
      }
    />
  );
}

export function ErrorResult({ detail }: { detail?: string }) {
  const { t } = useTranslation();

  return (
    <Result
      status="500"
      title={t('result.errorTitle')}
      subTitle={detail ?? t('result.errorText')}
      extra={
        <Button type="primary" onClick={() => window.location.reload()}>
          {t('result.reload')}
        </Button>
      }
    />
  );
}

export function RouteErrorResult() {
  const error = useRouteError();
  const reportable = !isRouteErrorResponse(error);

  useEffect(() => {
    if (reportable) reportError(error);
  }, [error, reportable]);

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) return <NotFoundResult />;
    if (error.status === 403) return <ForbiddenResult />;
  }

  return (
    <ErrorResult
      detail={import.meta.env.DEV && error instanceof Error ? error.message : undefined}
    />
  );
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled render error', error, info.componentStack);
    reportError(error);
  }

  override render() {
    if (this.state.error)
      return <ErrorResult detail={import.meta.env.DEV ? this.state.error.message : undefined} />;
    return this.props.children;
  }
}
