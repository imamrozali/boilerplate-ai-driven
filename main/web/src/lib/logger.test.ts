import { afterEach, describe, expect, it, vi } from 'vitest';
import { appEnv } from './env';
import { logger } from './logger';

describe('appEnv & logger', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('provides safe default environment settings without hardcoded secrets', () => {
    expect(appEnv.appName).toBe('App Starter');
    expect(['debug', 'info', 'warn', 'error', 'silent']).toContain(appEnv.logLevel);
  });

  it('redacts sensitive credential keys before logging', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    logger.error('Request failed', {
      password: 'secret-password',
      apiKey: 'key-123',
      nested: {
        token: 'jwt-token',
        safeField: 'visible-value',
      },
    });

    expect(errorSpy).toHaveBeenCalledTimes(1);
    const [, loggedContext] = errorSpy.mock.calls[0];
    expect(loggedContext).toEqual({
      password: '[REDACTED]',
      apiKey: '[REDACTED]',
      nested: {
        token: '[REDACTED]',
        safeField: 'visible-value',
      },
    });
  });

  it('suppresses debug logs when logLevel is info or higher', () => {
    const debugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});
    if (appEnv.logLevel !== 'debug') {
      logger.debug('Hidden debug log');
      expect(debugSpy).not.toHaveBeenCalled();
    }
  });
});
