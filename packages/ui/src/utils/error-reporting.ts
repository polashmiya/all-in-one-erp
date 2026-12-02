export interface ErrorReport {
  message: string;
  stack: string | null;
  url: string;
}

const MAX_REPORTS = 20;
const sent = new Set<string>();
let reporter: ((report: ErrorReport) => void) | undefined;
let ignore: (error: unknown) => boolean = () => false;

export function setErrorReporter(
  next: (report: ErrorReport) => void,
  skip?: (error: unknown) => boolean,
) {
  reporter = next;
  if (skip) ignore = skip;
}

export function reportError(error: unknown) {
  if (!reporter || ignore(error) || sent.size >= MAX_REPORTS) return;
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  if (sent.has(message)) return;
  sent.add(message);
  reporter({
    message,
    stack: error instanceof Error ? (error.stack ?? null) : null,
    url: window.location.pathname,
  });
}

export function watchWindowErrors() {
  window.addEventListener('error', (event) => reportError(event.error ?? event.message));
  window.addEventListener('unhandledrejection', (event) => reportError(event.reason));
}
