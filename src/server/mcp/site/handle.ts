import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { db } from '@/server/db';
import { consumeRateLimit, sweepRateLimits } from '@/server/utils/rateLimitStore';
import type { HostContext } from '@/server/utils/siteHostContext';
import { resolveHostContext } from '@/server/utils/siteSeo';
import { clientIp } from '@/utils/clientIp';
import { requestHost } from '@/utils/requestHost';
import { addressKey } from '../addressKey';
import { isConnectorIp } from '../connectorRanges';
import { noSseStream, notFound, preflight, rateLimited, wantsSse, withCors } from '../http';
import { MCP_CONNECTOR_RATE_LIMIT, MCP_RATE_LIMIT } from '../limits';
import { MCP_SERVER_VERSION } from '../registry';
import { type SiteMcpSite, siteMcpSiteOf } from './data';
import { FINDABIS_MCP_URL, siteMcpDescription, siteMcpDisclaimer, siteMcpName, siteMcpTitle } from './instructions';
import { createSiteMcpServer } from './server';
import { siteMcpDeps, siteMcpTools } from './tools';

/**
 * `/api/mcp` on a business's own domain (the route hands every host that is not findabis.com here): the business's
 * own MCP while it is in the programme, a 404 anywhere else — a portal host, a domain still being verified, a site
 * that has not joined. Stateless like the Findabis MCP (two machines run), anonymous by address at the public limit
 * (the connector limit for an AI provider's published addresses), one window per site and one across all sites. GET is the card a probing client reads; it also says where the fuller Findabis MCP is.
 */
export type SiteMcpMethod = 'POST' | 'GET' | 'OPTIONS';

/**
 * One address across every site's server: the Host a request names is the client's to choose, so without this one
 * address could take the per-site limit on every site in the programme (audit 2026-12-09). Three sites' worth.
 */
export const SITE_MCP_ADDRESS_LIMIT = { windowMs: 60_000, max: MCP_RATE_LIMIT.max * 3 } as const;
export const SITE_MCP_CONNECTOR_ADDRESS_LIMIT = { windowMs: 60_000, max: MCP_CONNECTOR_RATE_LIMIT.max * 3 } as const;

/**
 * The two buckets a call pays into: this site's, and the address's across all sites. An AI provider's published MCP
 * address (connectorRanges.ts) is many people, so it gets the connector bucket, as on the Findabis MCP; anyone else
 * is keyed by `addressKey` (an IPv6 address by its /64).
 */
export function siteMcpBuckets(siteId: string, ip: string) {
    if (isConnectorIp(ip)) {
        return {
            site: { key: `mcp-site:${siteId}:connector:${ip}`, limit: MCP_CONNECTOR_RATE_LIMIT },
            address: { key: `mcp-site-any:connector:${ip}`, limit: SITE_MCP_CONNECTOR_ADDRESS_LIMIT },
        };
    }
    const who = addressKey(ip);
    return {
        site: { key: `mcp-site:${siteId}:${who}`, limit: MCP_RATE_LIMIT },
        address: { key: `mcp-site-any:${who}`, limit: SITE_MCP_ADDRESS_LIMIT },
    };
}

export function siteMcpCard(site: SiteMcpSite) {
    return {
        name: siteMcpName(site),
        title: siteMcpTitle(site),
        version: MCP_SERVER_VERSION,
        description: siteMcpDescription(site),
        disclaimer: siteMcpDisclaimer(site),
        transport: 'streamable-http',
        endpoint: `https://${site.host}/api/mcp`,
        method: 'POST',
        authentication: { required: false, anonymousLimitPerMinute: MCP_RATE_LIMIT.max },
        tools: siteMcpTools(site, siteMcpDeps(db, site)).map((t) => ({ name: t.name, description: t.description })),
        business: { name: site.name, kind: site.kind, website: `https://${site.host}` },
        findabis: {
            mcp: FINDABIS_MCP_URL,
            covers: "The whole UK directory: every clinic, pharmacy, product and strain, with this business's articles cited to its own pages.",
        },
    };
}

export async function handleSiteMcp(request: Request, method: SiteMcpMethod, context?: HostContext): Promise<Response> {
    const host = context ?? (await resolveHostContext(requestHost(request)));
    const site = await siteMcpSiteOf(db, host);
    if (!site) return notFound();
    if (method === 'OPTIONS') return preflight();
    if (method === 'GET') return wantsSse(request) ? noSseStream() : withCors(Response.json(siteMcpCard(site)));

    const buckets = siteMcpBuckets(site.siteId, clientIp(request.headers));
    const pay = async () => {
        const gate = await consumeRateLimit(db, buckets.site.key, buckets.site.limit);
        if (!gate.allowed) return gate;
        const across = await consumeRateLimit(db, buckets.address.key, buckets.address.limit);
        return across.allowed ? gate : across;
    };
    const gate = await pay();
    void sweepRateLimits(db);
    if (!gate.allowed) return rateLimited(gate);
    // A streamable-HTTP POST may batch several tools/call messages; the gate above paid for the first, every further
    // call in the same request buys its own token
    let callsInRequest = 0;
    const allowCall = async () => callsInRequest++ === 0 || (await pay()).allowed;
    const server = createSiteMcpServer(site, siteMcpDeps(db, site), allowCall, new Headers(request.headers));
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    await server.connect(transport);
    const response = await transport.handleRequest(request);
    response.headers.set('RateLimit-Limit', String(gate.limit));
    response.headers.set('RateLimit-Remaining', String(gate.remaining));
    return withCors(response);
}
