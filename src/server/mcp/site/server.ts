import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { PUBLIC_TOOL_ANNOTATIONS, runPublicTool } from '../publicServer';
import { MCP_SERVER_VERSION, type McpCallContext } from '../registry';
import type { SiteMcpSite } from './data';
import { siteMcpDescription, siteMcpInstructions, siteMcpName, siteMcpTitle } from './instructions';
import { type SiteMcpDeps, siteMcpTools } from './tools';

/**
 * A business's own MCP server for one request (data.ts): six read-only tools over its website, the same annotations
 * and failure handling as the Findabis MCP, and a handshake that names the business. No resources and no prompts —
 * the website is the whole of it.
 */
export function createSiteMcpServer(
    site: SiteMcpSite,
    deps: SiteMcpDeps,
    allowCall: () => Promise<boolean>,
    headers: Headers = new Headers(),
): McpServer {
    const ctx: McpCallContext = { entity: null, headers };
    const server = new McpServer(
        {
            name: siteMcpName(site),
            title: siteMcpTitle(site),
            version: MCP_SERVER_VERSION,
            description: siteMcpDescription(site),
            websiteUrl: `https://${site.host}`,
        },
        { instructions: siteMcpInstructions(site) },
    );
    for (const tool of siteMcpTools(site, deps)) {
        server.registerTool(
            tool.name,
            {
                title: tool.title,
                description: tool.description,
                inputSchema: tool.inputSchema,
                outputSchema: tool.outputSchema,
                annotations: { title: tool.title, ...PUBLIC_TOOL_ANNOTATIONS },
            },
            runPublicTool(tool, ctx, allowCall),
        );
    }
    return server;
}
