interface Context {
  request: Request;
  env: { API_ORIGIN: string };
}

export function onRequest({ request, env }: Context) {
  const url = new URL(request.url);
  const target = env.API_ORIGIN + url.pathname.replace(/^\/api/, '') + url.search;
  return fetch(new Request(target, request));
}
