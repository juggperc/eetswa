#!/usr/bin/env node

import { spawn } from 'node:child_process';
import path from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import * as z from 'zod/v4';

const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_TIMEOUT_MS = 120_000;

function parseAllowedPaths(argv) {
  const paths = [];

  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] !== '--allowed-paths') {
      continue;
    }

    const raw = argv[i + 1] ?? '';
    for (const entry of raw.split(',')) {
      const trimmed = entry.trim();
      if (trimmed.length > 0) {
        paths.push(path.resolve(trimmed));
      }
    }

    i += 1;
  }

  if (paths.length === 0) {
    paths.push(process.cwd());
  }

  return paths;
}

function isWithinAllowedRoots(targetPath, allowedRoots) {
  const normalized = path.resolve(targetPath);

  return allowedRoots.some((root) => {
    const normalizedRoot = path.resolve(root);
    return normalized === normalizedRoot || normalized.startsWith(`${normalizedRoot}${path.sep}`);
  });
}

function runShellCommand({ command, cwd, timeoutMs }) {
  return new Promise((resolve, reject) => {
    const shell = process.env.SHELL || '/bin/zsh';
    const child = spawn(shell, ['-lc', command], {
      cwd,
      env: process.env,
      stdio: 'pipe'
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });

    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });

    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`Command timed out after ${timeoutMs}ms.`));
    }, timeoutMs);

    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });

    child.on('exit', (code, signal) => {
      clearTimeout(timer);
      resolve({
        code,
        signal,
        stdout: stdout.trimEnd(),
        stderr: stderr.trimEnd()
      });
    });
  });
}

const allowedRoots = parseAllowedPaths(process.argv.slice(2));

const mcpServer = new McpServer({
  name: 'eetswa-terminal-server',
  version: '0.1.0'
});

mcpServer.registerTool(
  'execute_command',
  {
    description: 'Execute a shell command in an allowed directory.',
    inputSchema: {
      command: z.string().min(1),
      cwd: z.string().optional(),
      timeoutMs: z.number().int().min(1000).max(MAX_TIMEOUT_MS).optional()
    }
  },
  async ({ command, cwd, timeoutMs }) => {
    const targetCwd = path.resolve(cwd ?? process.cwd());

    if (!isWithinAllowedRoots(targetCwd, allowedRoots)) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: `Denied. '${targetCwd}' is outside allowed paths.`
          }
        ]
      };
    }

    try {
      const result = await runShellCommand({
        command,
        cwd: targetCwd,
        timeoutMs: timeoutMs ?? DEFAULT_TIMEOUT_MS
      });

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(result, null, 2)
          }
        ],
        structuredContent: result
      };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: error instanceof Error ? error.message : 'Command failed.'
          }
        ]
      };
    }
  }
);

mcpServer.registerTool(
  'list_allowed_paths',
  {
    description: 'List directories this terminal server can access.'
  },
  async () => {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(allowedRoots, null, 2)
        }
      ],
      structuredContent: {
        allowedRoots
      }
    };
  }
);

const transport = new StdioServerTransport();

await mcpServer.connect(transport);
console.error(`[eetswa-terminal-server] ready. allowed roots: ${allowedRoots.join(', ')}`);
