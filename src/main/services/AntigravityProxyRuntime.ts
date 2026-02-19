import { spawn, type ChildProcess } from 'node:child_process';

export interface AntigravityProxyRuntimeConfig {
  baseUrl: string;
  port: number;
  apiKey: string;
  command: string;
  args: string;
}

export interface AntigravityProxyStatus {
  running: boolean;
  healthy: boolean;
  pid?: number;
  baseUrl: string;
  port: number;
  startedAt?: string;
  lastError?: string;
  recentLogs: string[];
}

const HEALTHCHECK_TIMEOUT_MS = 15_000;

export class AntigravityProxyRuntime {
  private process: ChildProcess | null = null;
  private startedAt: string | undefined;
  private lastError: string | undefined;
  private readonly logBuffer: string[] = [];

  private async sleep(ms: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async checkHealth(baseUrl: string): Promise<boolean> {
    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/health`);
      return response.ok;
    } catch {
      return false;
    }
  }

  private pushLog(line: string): void {
    this.logBuffer.push(`${new Date().toISOString()} ${line}`);

    if (this.logBuffer.length > 160) {
      this.logBuffer.splice(0, this.logBuffer.length - 160);
    }
  }

  private buildStatus(config: AntigravityProxyRuntimeConfig, healthy: boolean): AntigravityProxyStatus {
    const activeProcess = this.process;
    return {
      running: activeProcess?.killed === false,
      healthy,
      pid: activeProcess?.pid,
      baseUrl: config.baseUrl,
      port: config.port,
      startedAt: this.startedAt,
      lastError: this.lastError,
      recentLogs: [...this.logBuffer]
    };
  }

  async getStatus(config: AntigravityProxyRuntimeConfig): Promise<AntigravityProxyStatus> {
    const healthy = this.process ? await this.checkHealth(config.baseUrl) : false;
    return this.buildStatus(config, healthy);
  }

  async start(config: AntigravityProxyRuntimeConfig): Promise<AntigravityProxyStatus> {
    if (this.process && !this.process.killed) {
      return this.getStatus(config);
    }

    this.lastError = undefined;

    const env = {
      ...process.env,
      PORT: String(config.port),
      API_KEY: config.apiKey
    };

    const command = `${config.command} ${config.args}`.trim();

    this.process = spawn(command, {
      shell: true,
      env,
      cwd: process.cwd(),
      stdio: 'pipe'
    });

    this.startedAt = new Date().toISOString();
    this.pushLog(`proxy launch: ${command}`);

    this.process.stdout?.on('data', (chunk) => {
      const line = String(chunk).trim();
      if (line) {
        this.pushLog(`[stdout] ${line}`);
        console.debug(`[Antigravity] ${line}`);
      }
    });

    this.process.stderr?.on('data', (chunk) => {
      const line = String(chunk).trim();
      if (line) {
        this.lastError = line;
        this.pushLog(`[stderr] ${line}`);
        console.warn(`[Antigravity] ${line}`);
      }
    });

    this.process.on('exit', (code, signal) => {
      this.lastError = `Proxy process exited (${code ?? 'null'}, ${signal ?? 'null'})`;
      this.pushLog(this.lastError);
      this.process = null;
    });

    const start = Date.now();

    while (Date.now() - start < HEALTHCHECK_TIMEOUT_MS) {
      const healthy = await this.checkHealth(config.baseUrl);
      if (healthy) {
        return this.buildStatus(config, true);
      }

      if (!this.process) {
        break;
      }

      await this.sleep(400);
    }

    return this.getStatus(config);
  }

  async stop(config: AntigravityProxyRuntimeConfig): Promise<AntigravityProxyStatus> {
    if (!this.process) {
      return this.getStatus(config);
    }

    const active = this.process;
    this.pushLog('stop requested: SIGTERM');
    active.kill('SIGTERM');

    const timeout = setTimeout(() => {
      if (this.process === active && !active.killed) {
        this.pushLog('force stop: SIGKILL');
        active.kill('SIGKILL');
      }
    }, 3_000);

    await new Promise<void>((resolve) => {
      active.once('exit', () => {
        clearTimeout(timeout);
        resolve();
      });

      if (active.killed) {
        clearTimeout(timeout);
        resolve();
      }
    });

    this.process = null;
    return this.getStatus(config);
  }
}
