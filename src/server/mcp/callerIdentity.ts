import { createHash } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { consumeRateLimit } from '@/server/utils/rateLimitStore';
import { clientIp } from '@/utils/clientIp';
import { addressKey } from './addressKey';
import { isConnectorIp } from './connectorRanges';
import { MCP_BEARER_ADDRESS_LIMIT, MCP_CONNECTOR_RATE_LIMIT, MCP_KEYED_RATE_LIMIT, MCP_RATE_LIMIT } from './limits';

export type McpCaller =
    | {
          ok: true;
          key: string;
          limit: typeof MCP_RATE_LIMIT | typeof MCP_KEYED_RATE_LIMIT | typeof MCP_CONNECTOR_RATE_LIMIT;
          keyed: boolean;
      }
    | { ok: false; status: 401 | 403 | 429; error: string };

/**
 * Who is calling the public MCP, for rate limiting only.
 *
 * The endpoint stays open: with no `Authorization` header the caller is its
 * IP at the anonymous limit. An entity API token (the same one the SDK
 * takes, minted in entity settings) is OPTIONAL and buys two things — a
 * per-token quota that does not share a NAT with strangers, and a kill
 * switch (revoke the token). It buys no data: the token's entity is
 * deliberately not returned, so a keyed caller sees exactly what an
 * anonymous one does. Entity-scoped tools are a separate namespace gated on
 * the data-protection review (docs/AI_VISIBILITY_PLAN.md, point 6).
 *
 * Monthly SDK usage is not counted here: that budget is for entity data, and
 * this is a read of the public directory.
 *
 * An anonymous caller from an AI provider's own published MCP addresses (connectorRanges.ts) is many people behind
 * one address, so that address gets its own, larger bucket. The address is `clientIp`'s, which no header a caller
 * types can change; the bucket buys room, never data.
 *
 * An anonymous caller is keyed by `addressKey`: an IPv6 caller by its /64, so rotating addresses inside one subscriber's
 * block buys no extra buckets. A token is looked up only after its address has paid into a bucket of its own
 * (MCP_BEARER_ADDRESS_LIMIT), so random tokens cannot buy unlimited database lookups.
 */
export async function resolveMcpCaller(request: Request, db: PrismaClient): Promise<McpCaller> {
    const auth = request.headers.get('authorization');
    const raw = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : null;
    const ip = clientIp(request.headers);
    if (!raw) {
        return isConnectorIp(ip)
            ? { ok: true, key: `mcp:connector:${ip}`, limit: MCP_CONNECTOR_RATE_LIMIT, keyed: false }
            : { ok: true, key: `mcp:public:${addressKey(ip)}`, limit: MCP_RATE_LIMIT, keyed: false };
    }

    const gate = await consumeRateLimit(db, `mcp:bearer:${addressKey(ip)}`, MCP_BEARER_ADDRESS_LIMIT);
    if (!gate.allowed) return { ok: false, status: 429, error: 'Too many requests' };

    const tokenHash = createHash('sha256').update(raw).digest('hex');
    const token = await db.apiToken.findUnique({
        where: { tokenHash },
        select: { id: true, isActive: true, expiresAt: true, user: { select: { isSuspended: true } } },
    });
    if (!token || !token.isActive) return { ok: false, status: 401, error: 'Invalid or revoked token' };
    if (token.expiresAt && token.expiresAt < new Date()) return { ok: false, status: 401, error: 'Token expired' };
    if (token.user?.isSuspended) return { ok: false, status: 403, error: 'Account suspended' };

    void db.apiToken.update({ where: { id: token.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
    return { ok: true, key: `mcp:token:${token.id}`, limit: MCP_KEYED_RATE_LIMIT, keyed: true };
}
