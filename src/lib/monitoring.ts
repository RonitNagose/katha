export function reportError(error: unknown, context?: Record<string, unknown>): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (dsn && import.meta.env.PROD) {
    // Hook for @sentry/react if installed & configured in production
    console.error('[KATHA Telemetry]', error, context);
    return;
  }
  if (import.meta.env.MODE !== 'test') {
    console.error('[KATHA Error]', error, context);
  }
}
