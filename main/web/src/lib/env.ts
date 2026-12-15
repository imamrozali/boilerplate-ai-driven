export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

const VALID_LOG_LEVELS = new Set<LogLevel>(['debug', 'info', 'warn', 'error', 'silent']);

function parseLogLevel(raw: string | undefined, isProd: boolean): LogLevel {
  const normalized = raw?.trim().toLowerCase() as LogLevel | undefined;
  if (normalized && VALID_LOG_LEVELS.has(normalized)) {
    return normalized;
  }
  return isProd ? 'warn' : 'info';
}

export interface AppEnv {
  appName: string;
  apiBaseUrl: string;
  logLevel: LogLevel;
  isProd: boolean;
}

const isProd = Boolean(import.meta.env.PROD);

export const appEnv: AppEnv = {
  appName: import.meta.env.PUBLIC_APP_NAME?.trim() || 'App Starter',
  apiBaseUrl: import.meta.env.PUBLIC_API_BASE_URL?.trim() || '',
  logLevel: parseLogLevel(import.meta.env.PUBLIC_LOG_LEVEL, isProd),
  isProd,
};

/** Throws early if any required public environment variable is missing. */
export function assertRequiredPublicEnv(keys: readonly (keyof ImportMetaEnv)[]): void {
  const missing = keys.filter((key) => !import.meta.env[key]?.trim());
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}
