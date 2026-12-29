import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { MCP_GUIDES } from './guides';
import { publicMcpInstructions } from './instructions';
import { PUBLIC_PROMPTS } from './prompts';
import { asError, asResult, type McpCallContext, type PublicMcpTool, toolErrorReason } from './registry';
import { MCP_SERVER_INFO } from './serverInfo';
import { registerListingTemplates } from './templates';
import { publicTools } from './tools/public';

/**
 * The public MCP server for one request: the public tools, the static guides
 * as resources and the prompts. Nothing here takes a health answer, an id, an
 * email or a phone number — the inputs are text queries, enums and page slugs.
 *
 * Every public tool is advertised read-only, idempotent and closed-world: it
 * reads the Findabis directory and nothing else, so a client may call it
 * without asking the user each time.
 */
export const PUBLIC_TOOL_ANNOTATIONS = {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
} as const;

/**
 * One tool's callback: the rate gate, the handler, and every failure as an `isError` result the model can read.
 *
 * The answer is parsed against the tool's own output schema, strictly, and the PARSED value is what is sent: the
 * SDK checks `structuredContent` loosely and passes on the original, so an extra field a procedure grew would ride
 * along. Here a top-level stray fails the call, and a nested one is dropped. Only the failing paths are logged, never
 * a value.
 */
export function runPublicTool(tool: PublicMcpTool, ctx: McpCallContext, allowCall: () => Promise<boolean>) {
    const schema = z.strictObject(tool.outputSchema);
    return async (args: Record<string, unknown>) => {
        if (!(await allowCall())) return asError(`${tool.name} failed: rate limit exceeded — wait a minute and retry.`);
        try {
            const out = await tool.handler(args, ctx);
            const parsed = schema.safeParse(out.structured);
            if (!parsed.success) {
                console.error(
                    `[mcp] ${tool.name} answered outside its schema:`,
                    parsed.error.issues.map((i) => i.path.join('.')),
                );
                return asError(`${tool.name} failed: unexpected error`);
            }
            return asResult({ text: out.text, structured: parsed.data });
        } catch (error) {
            return asError(`${tool.name} failed: ${toolErrorReason(error)}`);
        }
    };
}

export function createPublicMcpServer(ctx: McpCallContext, allowCall: () => Promise<boolean>): McpServer {
    // `instructions` travels in the initialize response and clients place it in
    // the model's context — the one place the disclaimer and the tool routing
    // reach every tool call
    const server = new McpServer(MCP_SERVER_INFO, { instructions: publicMcpInstructions() });

    for (const tool of publicTools) {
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

    for (const guide of MCP_GUIDES) {
        server.registerResource(
            guide.name,
            guide.uri,
            { title: guide.title, description: guide.description, mimeType: 'text/markdown' },
            async (uri) => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: guide.text }] }),
        );
    }

    registerListingTemplates(server, ctx, allowCall);

    for (const prompt of PUBLIC_PROMPTS) {
        server.registerPrompt(
            prompt.name,
            { title: prompt.title, description: prompt.description, argsSchema: prompt.argsSchema },
            (args) => ({
                description: prompt.summary(args),
                messages: [{ role: 'user', content: { type: 'text', text: prompt.text(args) } }],
            }),
        );
    }

    // Stateless: every request builds this server afresh, so no list ever changes under a client and no
    // `list_changed` notification is ever sent. The SDK advertises `listChanged: true` on registering; say false
    server.server.registerCapabilities({
        tools: { listChanged: false },
        resources: { listChanged: false },
        prompts: { listChanged: false },
    });

    return server;
}
