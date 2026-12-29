import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { db } from '@/server/db';
import { resolveMcpCaller } from '@/server/mcp/callerIdentity';
import { MCP_SERVER_DESCRIPTION, MEDICAL_DISCLAIMER } from '@/server/mcp/disclaimer';
import { MCP_GUIDES } from '@/server/mcp/guides';
import { noSseStream, preflight, rateLimited, wantsSse, withCors } from '@/server/mcp/http';
import { MCP_KEYED_RATE_LIMIT, MCP_RATE_LIMIT } from '@/server/mcp/limits';
import { TEMPLATE_KINDS, templateUri } from '@/server/mcp/links';
import { PUBLIC_PROMPTS } from '@/server/mcp/prompts';
import { createPublicMcpServer } from '@/server/mcp/publicServer';
import { MCP_SERVER_VERSION, type McpCallContext } from '@/server/mcp/registry';
import { handleSiteMcp } from '@/server/mcp/site/handle';
import { publicTools } from '@/server/mcp/tools/public';
import { consumeRateLimit, sweepRateLimits } from '@/server/utils/rateLimitStore';
import { resolveHostContext } from '@/server/utils/siteSeo';
import { businessMcpMode } from '@/utils/businessMcpMode';
import { BASE_URL } from '@/utils/jsonLd/shared';
import { isPlatformRequestHost } from '@/utils/platformRequestHost';
import { requestHost } from '@/utils/requestHost';

/**
 * The public Findabis MCP endpoint (streamable HTTP).
 *
 * Only ever serves the PUBLIC tool set — the same directory data the website
 * shows anonymously. The developer tools in `scripts/mcp/` are a separate
 * module tree that this file must never import: `dev_query` is arbitrary SQL,
 * and a filter is a runtime decision where a missing import is a build error.
 *
 * Stateless: every request builds its own server and transport, because two
 * machines run and a session pinned to one of them would break on the next
 * request. So there is no SSE stream to GET and no session to DELETE.
 *
 * CORS is open (`*`, never credentials — server/mcp/http.ts): everything here
 * is public data a browser could read off the website, and a browser-based
 * MCP client needs the preflight to reach it at all.
 *
 * The same path on a business's own domain is that business's own MCP
 * (server/mcp/site, docs/MCP_PROGRAMME_PLAN.md §9): every host that is not
 * findabis.com is handed there, which answers 404 unless the site is in the
 * programme.
 */
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: Request) {
    // The Findabis MCP answers on findabis.com only — any other host is a business's own MCP, or nothing
    const context = await resolveHostContext(requestHost(request));
    if (context.kind !== 'platform') return handleSiteMcp(request, 'POST', context);
    // Anonymous by IP, or an optional entity API token for a per-token quota
    // and a kill switch; a bad token is refused, not downgraded to anonymous
    const caller = await resolveMcpCaller(request, db);
    if (!caller.ok) return withCors(Response.json({ error: caller.error }, { status: caller.status }));
    const { key, limit } = caller;
    const gate = await consumeRateLimit(db, key, limit);
    void sweepRateLimits(db);
    if (!gate.allowed) return rateLimited(gate);

    // A streamable-HTTP POST may batch several tools/call messages; the gate above paid for
    // the first, every further call in the same request buys its own token
    let callsInRequest = 0;
    const allowCall = async () => callsInRequest++ === 0 || (await consumeRateLimit(db, key, limit)).allowed;
    const ctx: McpCallContext = { entity: null, headers: new Headers(request.headers) };
    const server = createPublicMcpServer(ctx, allowCall);

    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    await server.connect(transport);
    const response = await transport.handleRequest(request);
    response.headers.set('RateLimit-Limit', String(gate.limit));
    response.headers.set('RateLimit-Remaining', String(gate.remaining));
    return withCors(response);
}

/**
 * GET has two callers. An MCP client opening the server-to-client SSE stream
 * (Accept: text/event-stream) gets 405, as the spec asks of a server that
 * offers none — this one is stateless. Anything else is a probe: say what
 * this is. On findabis.com, like POST; any other host is a business's own MCP or a 404.
 */
export async function GET(request: Request) {
    if (!isPlatformRequestHost(request)) return handleSiteMcp(request, 'GET');
    if (wantsSse(request)) return noSseStream();
    return withCors(
        Response.json({
            name: 'findabis',
            version: MCP_SERVER_VERSION,
            description: MCP_SERVER_DESCRIPTION,
            disclaimer: MEDICAL_DISCLAIMER,
            transport: 'streamable-http',
            // Absolute: a client that found this by probing has no base to resolve against
            endpoint: `${BASE_URL}/api/mcp`,
            method: 'POST',
            authentication: {
                required: false,
                scheme: 'Bearer <entity API token>',
                anonymousLimitPerMinute: MCP_RATE_LIMIT.max,
                keyedLimitPerMinute: MCP_KEYED_RATE_LIMIT.max,
            },
            tools: publicTools.map((t) => ({ name: t.name, description: t.description })),
            resources: MCP_GUIDES.map((g) => ({ uri: g.uri, title: g.title })),
            resourceTemplates: TEMPLATE_KINDS.map(templateUri),
            prompts: PUBLIC_PROMPTS.map((p) => ({ name: p.name, arguments: Object.keys(p.argsSchema) })),
            ...relatedServers(),
        }),
    );
}

/**
 * The other Findabis MCP server, for a probe that came looking for a business account: Findabis for Business
 * (docs/MCP_BUSINESS_PLAN.md A7). Named only while it is open to every business; in beta it is not advertised.
 */
function relatedServers() {
    if (businessMcpMode() !== 'on') return {};
    return {
        related: {
            business: {
                name: 'findabis-business',
                endpoint: `${BASE_URL}/api/mcp/business`,
                description:
                    "Findabis for Business: a clinic's, pharmacy's, brand's, supplier's or creator's own tools for its team. Business data only, never patients.",
                authentication: { required: true, scheme: 'OAuth 2.1: sign in with your Findabis account' },
            },
        },
    };
}

/** The CORS preflight a browser sends before its first POST */
export async function OPTIONS(request: Request) {
    if (!isPlatformRequestHost(request)) return handleSiteMcp(request, 'OPTIONS');
    return preflight();
}
