import {
  ApiError,
  configureApiClient,
  reportClientError,
  erpLogout,
  erpRefresh,
} from '@erp/api-client';
import { setErrorReporter, watchWindowErrors } from '@erp/ui';
import { QueryClient } from '@tanstack/react-query';
import { appConfig } from '@/common/config/app.config';
import { useRecordChanged } from '@/app/layouts/record-changed';
import { useAuthStore } from '@/common/store/auth-store';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: appConfig.queryStaleMs, retry: 1, refetchOnWindowFocus: false },
  },
});

const clearSession = () => {
  useAuthStore.getState().signOut();
  queryClient.clear();
};

setErrorReporter(
  (report) =>
    void reportClientError({ app: 'erp', version: null, ...report }).catch(() => undefined),
  (error) => error instanceof ApiError,
);
watchWindowErrors();

configureApiClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL,
  getAccessToken: () => useAuthStore.getState().accessToken,
  getBusinessUnitId: () => useAuthStore.getState().currentBusinessUnitId,
  refreshSession: async () => {
    const { refreshToken, setTokens } = useAuthStore.getState();
    if (!refreshToken) return false;
    try {
      setTokens(await erpRefresh({ refreshToken }));
      return true;
    } catch {
      return false;
    }
  },
  onRecordChanged: () => useRecordChanged.getState().setOpen(true),
  onUnauthorized: () => {
    if (useAuthStore.getState().refreshToken) clearSession();
  },
});

export function endSession() {
  void erpLogout().catch(() => undefined);
  clearSession();
}
