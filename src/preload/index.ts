import { contextBridge, ipcRenderer } from 'electron';
import type { IpcRendererEvent } from 'electron';
import { IPC_CHANNELS } from '@shared/ipc/contracts';
import type {
  AntigravityProxyStatus,
  McpToolCallRequest,
  McpToolCallResult,
  McpToolDescriptor,
  ProviderHealthCheckResult,
  ProviderModelsResult,
  RunTaskRequest,
  RunTaskResult,
  SaveSkillRequest,
  SettingsEnvelope,
  SkillDescriptor,
  UpdateSettingsRequest,
  WindowCommand
} from '@shared/ipc/contracts';
import type { RouteDecision } from '@shared/agent/types';

const bridge = {
  routeTask: (request: RunTaskRequest): Promise<RouteDecision> =>
    ipcRenderer.invoke(IPC_CHANNELS.routeTask, request),

  runTask: (request: RunTaskRequest): Promise<RunTaskResult> =>
    ipcRenderer.invoke(IPC_CHANNELS.runTask, request),

  testProvider: (): Promise<ProviderHealthCheckResult> =>
    ipcRenderer.invoke(IPC_CHANNELS.testProvider),

  listProviderModels: (): Promise<ProviderModelsResult> =>
    ipcRenderer.invoke(IPC_CHANNELS.listProviderModels),

  getAntigravityProxyStatus: (): Promise<AntigravityProxyStatus> =>
    ipcRenderer.invoke(IPC_CHANNELS.getAntigravityProxyStatus),

  startAntigravityProxy: (): Promise<AntigravityProxyStatus> =>
    ipcRenderer.invoke(IPC_CHANNELS.startAntigravityProxy),

  stopAntigravityProxy: (): Promise<AntigravityProxyStatus> =>
    ipcRenderer.invoke(IPC_CHANNELS.stopAntigravityProxy),

  openAntigravityDashboard: (): Promise<void> => ipcRenderer.invoke(IPC_CHANNELS.openAntigravityDashboard),

  listSkills: (): Promise<SkillDescriptor[]> => ipcRenderer.invoke(IPC_CHANNELS.listSkills),

  saveSkill: (request: SaveSkillRequest): Promise<SkillDescriptor> =>
    ipcRenderer.invoke(IPC_CHANNELS.saveSkill, request),

  getSettings: (): Promise<SettingsEnvelope> => ipcRenderer.invoke(IPC_CHANNELS.getSettings),

  updateSettings: (request: UpdateSettingsRequest): Promise<SettingsEnvelope> =>
    ipcRenderer.invoke(IPC_CHANNELS.updateSettings, request),

  resetSettings: (): Promise<SettingsEnvelope> => ipcRenderer.invoke(IPC_CHANNELS.resetSettings),

  listMcpTools: (): Promise<McpToolDescriptor[]> => ipcRenderer.invoke(IPC_CHANNELS.listMcpTools),

  callMcpTool: (request: McpToolCallRequest): Promise<McpToolCallResult> =>
    ipcRenderer.invoke(IPC_CHANNELS.callMcpTool, request),

  onWindowCommand: (listener: (command: WindowCommand) => void): (() => void) => {
    const wrapped = (_event: IpcRendererEvent, command: WindowCommand) => listener(command);
    ipcRenderer.on(IPC_CHANNELS.windowCommand, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.windowCommand, wrapped);
    };
  }
};

contextBridge.exposeInMainWorld('eetswa', bridge);

export type EetswaBridge = typeof bridge;
