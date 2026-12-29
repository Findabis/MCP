import { type NextRequest, NextResponse } from 'next/server';
import { MCP_CARD_FIELDS } from '@/server/mcp/serverInfo';
import { resolveHostContext } from '@/server/utils/siteSeo';
import { requestHost } from '@/utils/requestHost';

export const dynamic = 'force-dynamic';

/**
 * The registry's server.json schema. Pinned to the version the installed
 * `mcp-publisher` (1.8.1) writes; the registry validates the card against it
 * on publish. Bump it with the publisher, not on its own.
 */
const SERVER_SCHEMA = 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json';

/**
 * MCP server card — what the official registry and client directories read
 * to describe this server. Platform host only: a customer's domain and a
 * portal subdomain are not the Findabis MCP and must not claim to be.
 *
 * The fields are MCP_CARD_FIELDS (server/mcp/serverInfo), shared with SEP-2127's
 * card beside this one (`server-card.json`). Title, version, icons and the
 * website are the handshake's own `serverInfo`, so the card and the server
 * never describe two different things. A version bump there is a re-publish
 * (docs/MCP_PLAN.md, the end).
 */
export async function GET(request: NextRequest) {
    const context = await resolveHostContext(requestHost(request));
    if (context.kind !== 'platform') return new NextResponse('Not Found', { status: 404 });

    return NextResponse.json(
        { $schema: SERVER_SCHEMA, ...MCP_CARD_FIELDS },
        { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' } },
    );
}
