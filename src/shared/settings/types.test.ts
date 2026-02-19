import { describe, expect, it } from 'vitest';
import {
  DEFAULT_APP_SETTINGS,
  decodeSettingsFromDisk,
  mergeSettings,
  sanitizeSettings
} from './types';

describe('settings types', () => {
  it('parses legacy settings format', () => {
    const decoded = decodeSettingsFromDisk({
      openRouterApiKey: 'legacy-key',
      appName: 'legacy-app',
      appUrl: 'https://legacy.local',
      modelCatalog: {
        builder: 'legacy-builder'
      }
    });

    expect(decoded.openrouter.apiKey).toBe('legacy-key');
    expect(decoded.openrouter.appName).toBe('legacy-app');
    expect(decoded.modelCatalogs.openrouter.builder).toBe('legacy-builder');
  });

  it('sanitizes invalid port and token bounds', () => {
    const merged = mergeSettings(DEFAULT_APP_SETTINGS, {
      antigravity: {
        port: 90000
      },
      defaultMaxTokens: 999999
    });

    const sanitized = sanitizeSettings(merged);

    expect(sanitized.antigravity.port).toBe(65535);
    expect(sanitized.defaultMaxTokens).toBe(8192);
  });

  it('parses openai-compatible provider fields', () => {
    const decoded = decodeSettingsFromDisk({
      activeProvider: 'openaiCompatible',
      openaiCompatible: {
        baseUrl: 'http://localhost:11434/v1',
        apiKey: 'local-key'
      },
      modelCatalogs: {
        openaiCompatible: {
          builder: 'qwen2.5-coder:14b'
        }
      }
    });

    expect(decoded.activeProvider).toBe('openaiCompatible');
    expect(decoded.openaiCompatible.baseUrl).toBe('http://localhost:11434/v1');
    expect(decoded.openaiCompatible.apiKey).toBe('local-key');
    expect(decoded.modelCatalogs.openaiCompatible.builder).toBe('qwen2.5-coder:14b');
  });
});
