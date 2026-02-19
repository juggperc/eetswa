import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_APP_SETTINGS } from '@shared/settings/types';
import { SettingsStore } from './SettingsStore';

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe('SettingsStore', () => {
  it('loads defaults when no settings file exists', async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'eetswa-settings-'));
    tempDirs.push(tempDir);

    const store = new SettingsStore(path.join(tempDir, 'settings.json'));
    const settings = await store.load();

    expect(settings.modelCatalogs.openrouter.builder).toBe(DEFAULT_APP_SETTINGS.modelCatalogs.openrouter.builder);
    expect(settings.defaultMaxTokens).toBe(DEFAULT_APP_SETTINGS.defaultMaxTokens);
  });

  it('persists nested model catalog updates', async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), 'eetswa-settings-'));
    tempDirs.push(tempDir);

    const filePath = path.join(tempDir, 'settings.json');
    const store = new SettingsStore(filePath);
    await store.load();

    const updated = await store.update({
      modelCatalogs: {
        openrouter: {
          builder: 'custom/builder-v2'
        }
      },
      enableReasonerReview: false
    });

    expect(updated.modelCatalogs.openrouter.builder).toBe('custom/builder-v2');
    expect(updated.modelCatalogs.openrouter.architect).toBe(
      DEFAULT_APP_SETTINGS.modelCatalogs.openrouter.architect
    );
    expect(updated.enableReasonerReview).toBe(false);

    const reloaded = new SettingsStore(filePath);
    const fromDisk = await reloaded.load();

    expect(fromDisk.modelCatalogs.openrouter.builder).toBe('custom/builder-v2');
    expect(fromDisk.enableReasonerReview).toBe(false);
  });
});
