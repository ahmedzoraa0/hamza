// No disk log, filenames, URLs or raw bridge payloads. Repeated failures of
// an optional API should not flood the console or interrupt playback.
const last = new Map();
let handler;
export function report(context, error) {
  if (error?.name === 'AbortError') return;
  const now = Date.now();
  if (now - (last.get(context) || 0) < 10000) return;
  last.set(context, now);
  const kind = error instanceof Error ? error.name : 'Operation failed';
  if (handler) handler.log(context, kind);
  else console.warn('[Hamza]', context, kind);
}
export function useErrorHandler(value) {
  handler = value;
}
export function watchFailures(win) {
  let warnedAt = 0;
  const warn = (context, error) => {
    if (error?.name === 'AbortError') return;
    report(context, error);
    if (handler && Date.now() - warnedAt > 15000) {
      warnedAt = Date.now();
      handler.notify('unexpected');
    }
  };
  win.addEventListener('unhandledrejection', e => warn('promise', e.reason));
  win.addEventListener('error', e => {
    if (e.error) warn('interface', e.error);
  });
}
