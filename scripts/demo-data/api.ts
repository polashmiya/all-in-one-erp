const baseUrl = `${process.env.ERP_API_URL ?? 'http://localhost:5000'}/api/erp`;
const credentials = {
  login: process.env.ERP_DEMO_LOGIN ?? 'admin@demopharma.com',
  password: process.env.ERP_DEMO_PASSWORD ?? 'Demo@12345',
};

export const pendingTail = 2;

export type Unit = { id: string; code: string; name: string };

type Session = { accessToken: string; businessUnits: Unit[] };

async function send<T>(
  method: string,
  path: string,
  headers: Record<string, string>,
  body?: unknown,
) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path} -> ${response.status} ${text}`);
  return (text ? JSON.parse(text) : undefined) as T;
}

export const signIn = () => send<Session>('POST', '/auth/login', {}, credentials);

export type Api = ReturnType<typeof connect>;

export function connect(unit: Unit, token: string) {
  let bearer = token;
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers = () => ({ Authorization: `Bearer ${bearer}`, 'X-Business-Unit': unit.id });
    try {
      return await send<T>(method, path, headers(), body);
    } catch (error) {
      if (!String(error).includes('-> 401')) throw error;
      bearer = (await signIn()).accessToken;
      return send<T>(method, path, headers(), body);
    }
  }
  return {
    unit,
    get: <T>(path: string) => call<T>('GET', path),
    post: <T = { id: number }>(path: string, body: unknown = {}) => call<T>('POST', path, body),
    put: <T = unknown>(path: string, body: unknown) => call<T>('PUT', path, body),
  };
}

type Page<T> = { items: T[]; total?: number };

const sized = (path: string, size: number) =>
  `${path}${path.includes('?') ? '&' : '?'}pageSize=${size}`;

export async function all<T>(api: Api, path: string) {
  const result = await api.get<Page<T> | T[]>(sized(path, 1000));
  const id = (row: T) => Number((row as { id?: unknown }).id);
  return (Array.isArray(result) ? result : result.items).sort((a, b) => id(a) - id(b) || 0);
}

export async function total(api: Api, path: string) {
  const result = await api.get<Page<unknown> | unknown[]>(sized(path, 1));
  return Array.isArray(result) ? result.length : (result.total ?? result.items.length);
}

export async function ensure(
  api: Api,
  label: string,
  path: string,
  target: number,
  create: (index: number) => Promise<unknown>,
) {
  const count = await total(api, path).catch((error: unknown) => {
    if (String(error).includes('-> 403')) return null;
    throw error;
  });
  if (count === null) return console.log(`  ${label}: skipped, the feature is not enabled here`);
  let made = 0;
  for (let index = count; index < target; index++) {
    if ((await create(index)) === false) break;
    made++;
  }
  console.log(`  ${label}: ${count + made} (${made} new)`);
}

export async function submit(api: Api, path: string, body: unknown, index: number, target: number) {
  const { id } = await api.post(path, body);
  if (index < target - pendingTail) await api.post(`${path}/${id}/approve`, { comment: null });
  return id;
}

const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const today = iso(new Date());

export function daysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - Math.round(days));
  return iso(date);
}

export function after(date: string, days: number) {
  const next = new Date(`${date}T00:00:00`);
  next.setDate(next.getDate() + days);
  const value = iso(next);
  return value > today ? today : value;
}

export const spread = (index: number, target: number, from: number, to: number) =>
  daysAgo(from - ((from - to) * index) / Math.max(1, target - 1));

export const pick = <T>(list: readonly T[], index: number) => list[index % list.length]!;

export const round = (value: number) => Math.round(value * 100) / 100;
