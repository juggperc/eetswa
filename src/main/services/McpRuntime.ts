import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

export type McpServerConfig = {
  id: string;
  command: string;
  args: string[];
  cwd?: string;
  env?: Record<string, string>;
};

export type McpToolDescriptor = {
  serverId: string;
  name: string;
  description?: string;
};

type ConnectedServer = {
  id: string;
  client: Client;
  transport: StdioClientTransport;
};

export class McpRuntime {
  private readonly servers = new Map<string, ConnectedServer>();

  constructor(private readonly configs: McpServerConfig[]) {}

  async startAll(): Promise<void> {
    for (const config of this.configs) {
      if (this.servers.has(config.id)) {
        continue;
      }

      const env = Object.fromEntries(
        Object.entries({
          ...process.env,
          ...config.env
        }).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      );

      const transport = new StdioClientTransport({
        command: config.command,
        args: config.args,
        cwd: config.cwd,
        env,
        stderr: 'pipe'
      });

      transport.stderr?.on('data', (chunk) => {
        const line = String(chunk).trim();
        if (line) {
          console.debug(`[MCP:${config.id}] ${line}`);
        }
      });

      const client = new Client(
        {
          name: `eetswa-mcp-client-${config.id}`,
          version: '0.1.0'
        },
        {
          capabilities: {}
        }
      );

      try {
        await client.connect(transport);
        this.servers.set(config.id, {
          id: config.id,
          client,
          transport
        });
      } catch (error) {
        console.warn(`Failed to connect MCP server '${config.id}':`, error);
      }
    }
  }

  async stopAll(): Promise<void> {
    for (const server of this.servers.values()) {
      await server.client.close();
    }

    this.servers.clear();
  }

  async listTools(serverId?: string): Promise<McpToolDescriptor[]> {
    const targetServers = serverId ? [this.servers.get(serverId)] : [...this.servers.values()];

    const tools: McpToolDescriptor[] = [];

    for (const server of targetServers) {
      if (!server) {
        continue;
      }

      const response = await server.client.listTools();

      for (const tool of response.tools) {
        tools.push({
          serverId: server.id,
          name: tool.name,
          description: tool.description
        });
      }
    }

    return tools;
  }

  async callTool(
    serverId: string,
    toolName: string,
    args?: Record<string, unknown>
  ): Promise<{ content: string; raw: unknown }> {
    const server = this.servers.get(serverId);
    if (!server) {
      throw new Error(`MCP server '${serverId}' is not connected.`);
    }

    const result = await server.client.callTool({
      name: toolName,
      arguments: args ?? {}
    });

    const content = Array.isArray(result.content)
      ? result.content
          .map((block) => {
            if ('text' in block) {
              return block.text;
            }

            return JSON.stringify(block);
          })
          .join('\n')
      : '';

    return {
      content,
      raw: result
    };
  }

  listRunningServerIds(): string[] {
    return [...this.servers.keys()];
  }
}
