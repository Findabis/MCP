import { BASE_URL } from '@/utils/jsonLd/shared';
import { MCP_SERVER_DESCRIPTION } from './disclaimer';
import { MCP_SERVER_VERSION } from './registry';

/**
 * Who the public MCP says it is — in the initialize handshake (`serverInfo`)
 * and on the registry server card (/.well-known/mcp/server.json), which must
 * agree. No database imports: the card route reads this too.
 */
export const MCP_SERVER_TITLE = 'Findabis';

/** The PWA icons already served from /public, so a client draws the same mark the home screen does */
export const MCP_SERVER_ICONS = [
    { src: `${BASE_URL}/web-app-manifest-192x192.png`, mimeType: 'image/png', sizes: ['192x192'] },
    { src: `${BASE_URL}/web-app-manifest-512x512.png`, mimeType: 'image/png', sizes: ['512x512'] },
];

export const MCP_SERVER_INFO = {
    name: 'findabis',
    title: MCP_SERVER_TITLE,
    version: MCP_SERVER_VERSION,
    description: MCP_SERVER_DESCRIPTION,
    websiteUrl: BASE_URL,
    icons: MCP_SERVER_ICONS,
};

/**
 * What every card says of the server: the registry's (/.well-known/mcp/server.json) and SEP-2127's
 * (/.well-known/mcp/server-card.json, server/mcp/discovery.ts). The two differ in their `$schema` and nothing else,
 * so a version bump or a new title reaches both.
 *
 * `name` is the reverse-DNS namespace claimed in the registry (`com.findabis`); it must match the claim exactly.
 * `description` is capped at 100 characters by both schemas (the registry rejected the card with the disclaimer
 * appended); the disclaimer still reaches every client as the server's MCP `instructions`, which has no cap.
 */
export const MCP_CARD_FIELDS = {
    name: 'com.findabis/findabis',
    title: MCP_SERVER_INFO.title,
    description: MCP_SERVER_INFO.description,
    version: MCP_SERVER_INFO.version,
    websiteUrl: MCP_SERVER_INFO.websiteUrl,
    // Public docs repo (no source): README, changelog, security policy — scanners read maintenance from it
    repository: { url: 'https://github.com/Findabis/MCP', source: 'github' },
    icons: MCP_SERVER_INFO.icons,
    remotes: [{ type: 'streamable-http', url: `${BASE_URL}/api/mcp` }],
};
