import { promises as fs } from 'node:fs';
import path from 'node:path';
import {
  decodeSettingsFromDisk,
  mergeSettings,
  sanitizeSettings,
  type AppSettings,
  type AppSettingsPatch
} from '@shared/settings/types';

export class SettingsStore {
  private settings: AppSettings | null = null;

  constructor(private readonly filePath: string) {}

  private async ensureFileDirectory(): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
  }

  private async readDiskSettings(): Promise<AppSettings | null> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      return decodeSettingsFromDisk(parsed);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return null;
      }

      console.warn('Failed to parse settings file. Falling back to defaults.', error);
      return null;
    }
  }

  private async writeDiskSettings(settings: AppSettings): Promise<void> {
    await this.ensureFileDirectory();
    await fs.writeFile(this.filePath, JSON.stringify(settings, null, 2), 'utf8');
  }

  async load(): Promise<AppSettings> {
    if (this.settings) {
      return this.settings;
    }

    const diskSettings = await this.readDiskSettings();
    this.settings = diskSettings ?? decodeSettingsFromDisk({});

    if (!diskSettings) {
      await this.writeDiskSettings(this.settings);
    }

    return this.settings;
  }

  async get(): Promise<AppSettings> {
    return this.load();
  }

  async update(patch: AppSettingsPatch): Promise<AppSettings> {
    const current = await this.load();
    const merged = sanitizeSettings(mergeSettings(current, patch));
    this.settings = merged;
    await this.writeDiskSettings(merged);
    return merged;
  }

  async reset(): Promise<AppSettings> {
    this.settings = decodeSettingsFromDisk({});
    await this.writeDiskSettings(this.settings);
    return this.settings;
  }
}
