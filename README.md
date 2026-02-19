# eetswa

eetswa is a macOS-first Electron app for routing coding tasks across specialist AI agents (Manager, Architect, Builder, Reasoner), with provider-aware model catalogs, Antigravity proxy support, MCP tool integration, and a native desktop workflow.

## Highlights

- Native-feeling macOS shell with hidden inset titlebar and proper traffic-light spacing.
- Multi-provider model execution:
  - OpenRouter
  - OpenAI-compatible APIs (OpenAI, Ollama, LM Studio, etc.)
  - Antigravity Anthropic-compatible local bridge
- Role-based model routing:
  - `manager` (orchestration)
  - `architect` (planning and system-level reasoning)
  - `builder` (implementation)
  - `reasoner` (review/optimization passes)
- Provider health checks and provider model discovery.
- Antigravity runtime controls in-app:
  - start/stop proxy
  - health + status badge
  - recent runtime logs
  - dashboard opener
- MCP runtime integration:
  - filesystem MCP server
  - local terminal MCP server (`scripts/mcp-terminal-server.mjs`)
- Skills registry for loading/saving local skill files.
- Keyboard-driven workflow + native app menu command map.

## Stack

- Electron + electron-vite
- React 19
- Zustand
- TypeScript
- Framer Motion
- MCP SDK (`@modelcontextprotocol/sdk`)

## Project Structure

```text
src/
  main/        # Electron main process (menus, IPC handlers, runtimes)
  preload/     # Secure bridge exposed to renderer as window.eetswa
  renderer/    # React UI and Zustand store
  shared/      # Agent routing/types, settings schema, IPC contracts
scripts/
  mcp-terminal-server.mjs  # local MCP terminal tool server
```

## Requirements

- macOS recommended (primary UX target)
- Node.js 20+
- npm

## Quick Start

```bash
npm install
npm run dev
```

## Validate and Build

```bash
npm run typecheck
npm run test
npm run build
```

## Provider Setup

All provider settings are configured from the in-app **Settings** drawer.

### 1) OpenRouter

- Default active provider.
- Add API key in Settings, or set `OPENROUTER_API_KEY` in your environment.
- Supports model listing via `/models`.

### 2) OpenAI-Compatible

- Supports OpenAI API and compatible backends (Ollama/LM Studio/etc.).
- If Base URL contains `api.openai.com`, an API key is required.
- If using local runtimes (for example `http://127.0.0.1:11434/v1`), key can be empty.

### 3) Antigravity

- Uses Anthropic-compatible endpoints through a local proxy.
- Can auto-start proxy from app settings.
- Includes preflight reachability checks before execution.
- Requires explicit risk acknowledgement in settings for production usage.

## Current Default Model Catalogs

### OpenRouter

- manager: `anthropic/claude-haiku-4.5`
- architect: `anthropic/claude-opus-4.6`
- builder: `openai/gpt-5.2-codex`
- reasoner: `google/gemini-2.5-pro`

### Antigravity

- manager: `claude-sonnet-4-6-thinking`
- architect: `claude-opus-4-6-thinking`
- builder: `claude-sonnet-4-6-thinking`
- reasoner: `gemini-3-pro-high[1m]`

### OpenAI-Compatible

- manager: `gpt-5-mini`
- architect: `gpt-5`
- builder: `gpt-5-codex`
- reasoner: `o3`

## Settings UX Notes

The settings panel includes:

- Provider presets (`OpenRouter recommended`, `OpenAI cloud`, `Ollama local`, `Antigravity bridge`)
- Role-card model routing with:
  - availability badges
  - quick suggestions per role
  - datalist completion from provider-discovered models
  - `Apply Recommended` and `Repair Unavailable` actions
- Provider health test action
- Antigravity runtime controls and logs

## Native Command Map

Implemented in the app menu and mirrored in renderer shortcuts.

### File

- `Cmd/Ctrl+N` New Thread
- `Cmd/Ctrl+Enter` Dispatch Prompt

### App / Settings

- `Cmd/Ctrl+,` Open Settings

### View

- `Cmd/Ctrl+L` Focus Composer
- `Cmd/Ctrl+I` Toggle Inspector

### Agent

- `Cmd/Ctrl+Shift+T` Refresh Skills + MCP Tools
- `Cmd/Ctrl+Shift+M` Refresh Provider Models
- `Cmd/Ctrl+Shift+P` Test Active Provider
- Antigravity commands:
  - Refresh status
  - Start proxy
  - Stop proxy
  - Open dashboard

### Global In-App

- `Escape` closes Settings/Inspector panels (when open)

## Environment Variables

From `.env.example`:

```bash
OPENROUTER_API_KEY=
EETSWA_MCP_FS_COMMAND=npx
EETSWA_MCP_FS_ARGS=-y @modelcontextprotocol/server-filesystem .
EETSWA_MCP_TERM_COMMAND=node
EETSWA_MCP_TERM_ARGS=./scripts/mcp-terminal-server.mjs --allowed-paths .
```

## MCP Integration

At boot, the app starts MCP servers:

- `filesystem` server via `@modelcontextprotocol/server-filesystem`
- `terminal` server via `scripts/mcp-terminal-server.mjs`

The bundled terminal MCP tool:

- executes shell commands in allowed directories only
- supports command timeout bounds
- exposes a helper tool to list allowed roots

## Data and Storage

Under Electron `app.getPath('userData')`:

- `settings.json` for persisted app settings
- `skills/` for user-created skill files (`.js`, `.mjs`, `.cjs`, `.ts`)

## Execution Flow

1. User submits prompt.
2. `AgentRouter` infers intent and selects primary/supporting agents.
3. `ManagerOrchestrator` executes primary stage using active provider client.
4. Optional supporting passes run (Reasoner/Builder) based on settings.
5. Stages, warnings, raw output, and route metadata are shown in UI + Inspector.

## Security Posture

- `contextIsolation: true`
- `sandbox: true`
- `nodeIntegration: false`
- External links open via `shell.openExternal`.
- IPC exposed through explicit preload bridge methods.

## Troubleshooting

### "OpenRouter is not configured"

- Add key in Settings or set `OPENROUTER_API_KEY`.

### OpenAI-compatible key error

- If using `api.openai.com`, set `openaiCompatible.apiKey`.
- Or switch base URL to local compatible endpoint.

### Antigravity fetch / unreachable errors

- Start proxy from Settings.
- Verify Base URL and port.
- Run "Test Active Provider" before dispatch.

### No provider models displayed

- Ensure provider credentials/base URL are valid.
- Click "Refresh Models".
- Save provider changes before expecting availability checks on that provider.

## Development Notes

- Tests: `vitest` (`src/**/*.test.ts`)
- Type safety: strict TS compile via `npm run typecheck`
- Build output: `out/` via electron-vite
