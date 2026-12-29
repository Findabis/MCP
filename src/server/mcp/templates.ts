import { type McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ErrorCode, McpError } from '@modelcontextprotocol/sdk/types.js';
import { decodeEntities } from '@/utils/searchText';
import { TEMPLATE_KINDS, type TemplateKind, templateUri } from './links';
import { type McpCallContext, type PublicMcpTool, toolErrorReason } from './registry';
import { publicTools } from './tools/public';

/** The get_ tool behind a kind's template; the registry is the one list of tools */
const toolOf = (kind: TemplateKind): PublicMcpTool | undefined => publicTools.find((t) => t.name === `get_${kind}`);

/** A page slug as the get_ tools take one: letters, digits and hyphens, never a row id (a UUID) */
const SLUG = /^[a-z0-9][a-z0-9-]{0,199}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isSlug = (value: unknown): value is string => typeof value === 'string' && SLUG.test(value) && !UUID.test(value);

/**
 * Resource templates over the get_ tools (docs/MCP_INTELLIGENCE_PLAN.md "Next" item 3): `findabis://clinic/{slug}`
 * and one per kind, so a client can attach a listing to a conversation as context without a tool call. Each read is
 * that tool's own answer, as text — the same procedures, the same projection, the same rate limit — so a template can
 * never say more than the tool would.
 */
export function registerListingTemplates(
    server: McpServer,
    ctx: McpCallContext,
    allowCall: () => Promise<boolean>,
): void {
    for (const kind of TEMPLATE_KINDS) {
        const tool = toolOf(kind);
        if (!tool) continue;
        server.registerResource(
            `${kind}-listing`,
            new ResourceTemplate(templateUri(kind), { list: undefined }),
            {
                title: tool.title,
                description: `The ${kind} page's public facts as text, by slug: the same answer as ${tool.name}.`,
                mimeType: 'text/plain',
            },
            async (uri, variables) => {
                const slug = Array.isArray(variables.slug) ? variables.slug[0] : variables.slug;
                if (!isSlug(slug))
                    throw new McpError(ErrorCode.InvalidParams, `${templateUri(kind)} takes a page slug`);
                if (!(await allowCall())) {
                    throw new McpError(ErrorCode.InvalidRequest, 'Rate limit exceeded: wait a minute and retry.');
                }
                try {
                    const out = await tool.handler({ slug }, ctx);
                    return { contents: [{ uri: uri.href, mimeType: 'text/plain', text: decodeEntities(out.text) }] };
                } catch (error) {
                    throw new McpError(ErrorCode.InvalidParams, `${tool.name} failed: ${toolErrorReason(error)}`);
                }
            },
        );
    }
}
