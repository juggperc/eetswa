import path from 'node:path';
import { app, BrowserWindow, Menu, ipcMain, shell } from 'electron';
import type {
  McpToolCallRequest,
  RunTaskRequest,
  SaveSkillRequest,
  WindowCommand
} from '@shared/ipc/contracts';
import type { UpdateSettingsRequest } from '@shared/ipc/contracts';
import { IPC_CHANNELS } from '@shared/ipc/contracts';
import type { AppSettings } from '@shared/settings/types';
import {
  AntigravityProxyRuntime,
  type AntigravityProxyRuntimeConfig
} from './services/AntigravityProxyRuntime';
import { ManagerOrchestrator } from './services/ManagerOrchestrator';
import { McpRuntime } from './services/McpRuntime';
import { SettingsStore } from './services/SettingsStore';
import { SkillRegistry } from './services/SkillRegistry';

let mainWindow: BrowserWindow | null = null;
let orchestrator: ManagerOrchestrator;
let skillRegistry: SkillRegistry;
let mcpRuntime: McpRuntime;
let settingsStore: SettingsStore;
let antigravityRuntime: AntigravityProxyRuntime;

function sendWindowCommand(command: WindowCommand): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  mainWindow.webContents.send(IPC_CHANNELS.windowCommand, command);
}

function installAppMenu(): void {
  const template: Electron.MenuItemConstructorOptions[] = [
    ...(process.platform === 'darwin'
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' as const },
              { type: 'separator' },
              {
                label: 'Settings...',
                accelerator: 'CmdOrCtrl+,',
                click: () => sendWindowCommand('open-settings')
              },
              { type: 'separator' },
              { role: 'services' as const },
              { type: 'separator' },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' },
              { role: 'quit' as const }
            ]
          } as Electron.MenuItemConstructorOptions
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New Thread',
          accelerator: 'CmdOrCtrl+N',
          click: () => sendWindowCommand('new-thread')
        },
        { type: 'separator' },
        {
          label: 'Dispatch Prompt',
          accelerator: 'CmdOrCtrl+Enter',
          click: () => sendWindowCommand('send-prompt')
        },
        { type: 'separator' },
        { role: 'close' as const }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' as const },
        { role: 'redo' as const },
        { type: 'separator' },
        { role: 'cut' as const },
        { role: 'copy' as const },
        { role: 'paste' as const },
        { role: 'selectAll' as const }
      ]
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Focus Composer',
          accelerator: 'CmdOrCtrl+L',
          click: () => sendWindowCommand('focus-composer')
        },
        {
          label: 'Toggle Inspector',
          accelerator: 'CmdOrCtrl+I',
          click: () => sendWindowCommand('toggle-inspector')
        },
        { type: 'separator' },
        { role: 'reload' as const },
        { role: 'forceReload' as const },
        { role: 'toggleDevTools' as const },
        { type: 'separator' },
        { role: 'resetZoom' as const },
        { role: 'zoomIn' as const },
        { role: 'zoomOut' as const },
        { type: 'separator' },
        { role: 'togglefullscreen' as const }
      ]
    },
    {
      label: 'Agent',
      submenu: [
        {
          label: 'Dispatch Prompt',
          accelerator: 'CmdOrCtrl+Enter',
          click: () => sendWindowCommand('send-prompt')
        },
        {
          label: 'New Thread',
          accelerator: 'Shift+CmdOrCtrl+N',
          click: () => sendWindowCommand('new-thread')
        },
        { type: 'separator' },
        {
          label: 'Refresh Skills and MCP Tools',
          accelerator: 'CmdOrCtrl+Shift+T',
          click: () => sendWindowCommand('refresh-tooling')
        },
        {
          label: 'Refresh Provider Models',
          accelerator: 'CmdOrCtrl+Shift+M',
          click: () => sendWindowCommand('refresh-provider-models')
        },
        {
          label: 'Test Active Provider',
          accelerator: 'CmdOrCtrl+Shift+P',
          click: () => sendWindowCommand('test-provider')
        },
        { type: 'separator' },
        {
          label: 'Refresh Antigravity Status',
          click: () => sendWindowCommand('refresh-antigravity')
        },
        {
          label: 'Start Antigravity Proxy',
          click: () => sendWindowCommand('start-antigravity')
        },
        {
          label: 'Stop Antigravity Proxy',
          click: () => sendWindowCommand('stop-antigravity')
        },
        {
          label: 'Open Antigravity Dashboard',
          click: () => sendWindowCommand('open-antigravity-dashboard')
        }
      ]
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' as const },
        { role: 'zoom' as const },
        ...(process.platform === 'darwin'
          ? [
              { type: 'separator' as const },
              { role: 'front' as const },
              { role: 'window' as const }
            ]
          : [])
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function getAntigravityConfig(settings: AppSettings): AntigravityProxyRuntimeConfig {
  return {
    baseUrl: settings.antigravity.baseUrl,
    port: settings.antigravity.port,
    apiKey: settings.antigravity.apiKey,
    command: settings.antigravity.proxyCommand,
    args: settings.antigravity.proxyArgs
  };
}

function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#00000000',
    transparent: true,
    vibrancy: 'under-window',
    visualEffectState: 'active',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 18, y: 18 },
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true
    }
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    window.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    window.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  return window;
}

function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.routeTask, (_event, request: RunTaskRequest) => {
    return orchestrator.routeTask(request);
  });

  ipcMain.handle(IPC_CHANNELS.runTask, (_event, request: RunTaskRequest) => {
    return orchestrator.runTask(request);
  });

  ipcMain.handle(IPC_CHANNELS.testProvider, () => {
    return orchestrator.testProvider();
  });

  ipcMain.handle(IPC_CHANNELS.listProviderModels, async () => {
    const settings = await settingsStore.get();
    return {
      provider: settings.activeProvider,
      models: await orchestrator.listProviderModels()
    };
  });

  ipcMain.handle(IPC_CHANNELS.getAntigravityProxyStatus, async () => {
    const settings = await settingsStore.get();
    return antigravityRuntime.getStatus(getAntigravityConfig(settings));
  });

  ipcMain.handle(IPC_CHANNELS.startAntigravityProxy, async () => {
    const settings = await settingsStore.get();
    return antigravityRuntime.start(getAntigravityConfig(settings));
  });

  ipcMain.handle(IPC_CHANNELS.stopAntigravityProxy, async () => {
    const settings = await settingsStore.get();
    return antigravityRuntime.stop(getAntigravityConfig(settings));
  });

  ipcMain.handle(IPC_CHANNELS.openAntigravityDashboard, async () => {
    const settings = await settingsStore.get();
    const dashboardUrl = settings.antigravity.baseUrl.replace(/\/$/, '');
    await shell.openExternal(dashboardUrl);
  });

  ipcMain.handle(IPC_CHANNELS.listSkills, () => {
    return skillRegistry.list();
  });

  ipcMain.handle(IPC_CHANNELS.saveSkill, (_event, request: SaveSkillRequest) => {
    return skillRegistry.save(request);
  });

  ipcMain.handle(IPC_CHANNELS.getSettings, async () => {
    return {
      settings: await settingsStore.get()
    };
  });

  ipcMain.handle(IPC_CHANNELS.updateSettings, async (_event, request: UpdateSettingsRequest) => {
    const settings = await settingsStore.update(request.patch);
    const proxyConfig = getAntigravityConfig(settings);

    if (settings.activeProvider === 'antigravity' && settings.antigravity.autoStartProxy) {
      await antigravityRuntime.start(proxyConfig);
    } else if (!settings.antigravity.autoStartProxy) {
      await antigravityRuntime.stop(proxyConfig);
    }

    return {
      settings
    };
  });

  ipcMain.handle(IPC_CHANNELS.resetSettings, async () => {
    const settings = await settingsStore.reset();
    await antigravityRuntime.stop(getAntigravityConfig(settings));

    return {
      settings
    };
  });

  ipcMain.handle(IPC_CHANNELS.listMcpTools, () => {
    return mcpRuntime.listTools();
  });

  ipcMain.handle(IPC_CHANNELS.callMcpTool, (_event, request: McpToolCallRequest) => {
    return mcpRuntime.callTool(request.serverId, request.toolName, request.args);
  });
}

async function bootstrap(): Promise<void> {
  const skillsDir = path.join(app.getPath('userData'), 'skills');
  skillRegistry = new SkillRegistry(skillsDir);
  await skillRegistry.ensureDirectory();

  const settingsPath = path.join(app.getPath('userData'), 'settings.json');
  settingsStore = new SettingsStore(settingsPath);
  const settings = await settingsStore.load();
  antigravityRuntime = new AntigravityProxyRuntime();

  const terminalServerScript = path.join(app.getAppPath(), 'scripts', 'mcp-terminal-server.mjs');

  mcpRuntime = new McpRuntime([
    {
      id: 'filesystem',
      command: process.env.EETSWA_MCP_FS_COMMAND ?? 'npx',
      args:
        process.env.EETSWA_MCP_FS_ARGS?.split(' ') ?? [
          '-y',
          '@modelcontextprotocol/server-filesystem',
          process.cwd()
        ]
    },
    {
      id: 'terminal',
      command: process.env.EETSWA_MCP_TERM_COMMAND ?? 'node',
      args:
        process.env.EETSWA_MCP_TERM_ARGS?.split(' ') ?? [
          terminalServerScript,
          '--allowed-paths',
          process.cwd()
        ]
    }
  ]);
  await mcpRuntime.startAll();

  if (settings.activeProvider === 'antigravity' && settings.antigravity.autoStartProxy) {
    await antigravityRuntime.start(getAntigravityConfig(settings));
  }

  orchestrator = new ManagerOrchestrator(() => settingsStore.get(), process.env.OPENROUTER_API_KEY);
  registerIpcHandlers();
  installAppMenu();

  mainWindow = createMainWindow();

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(bootstrap);

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    mainWindow = createMainWindow();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', async () => {
  if (mcpRuntime) {
    await mcpRuntime.stopAll();
  }

  if (antigravityRuntime) {
    const settings = await settingsStore.get();
    await antigravityRuntime.stop(getAntigravityConfig(settings));
  }
});
