import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { SaveSkillRequest, SkillDescriptor } from '@shared/ipc/contracts';

const SKILL_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.ts']);

export class SkillRegistry {
  constructor(private readonly skillsDir: string) {}

  async ensureDirectory(): Promise<void> {
    await fs.mkdir(this.skillsDir, { recursive: true });
  }

  async list(): Promise<SkillDescriptor[]> {
    await this.ensureDirectory();

    const entries = await fs.readdir(this.skillsDir, { withFileTypes: true });

    return entries
      .filter((entry) => entry.isFile())
      .filter((entry) => SKILL_EXTENSIONS.has(path.extname(entry.name)))
      .map((entry) => ({
        name: path.basename(entry.name, path.extname(entry.name)),
        fileName: entry.name,
        absolutePath: path.join(this.skillsDir, entry.name)
      }));
  }

  async save(request: SaveSkillRequest): Promise<SkillDescriptor> {
    await this.ensureDirectory();

    const fileName = request.fileName.trim();
    if (!fileName) {
      throw new Error('Skill filename is required.');
    }

    const ext = path.extname(fileName);
    if (!SKILL_EXTENSIONS.has(ext)) {
      throw new Error(`Unsupported skill extension: ${ext || 'none'}`);
    }

    const absolutePath = path.join(this.skillsDir, fileName);
    await fs.writeFile(absolutePath, request.code, 'utf8');

    return {
      name: path.basename(fileName, ext),
      fileName,
      absolutePath
    };
  }
}
