# 0035. The Audius MCP server runs on validator nodes

- Status: Proposed
- Date: 2026-12-05

## Context

`packages/audius-mcp` was written as a standalone server on its own host. Ray asked for Open Audio Validator Nodes to run it instead, so there is no separate service to deploy and keep up. Nodes are built from OpenAudio/go-openaudio (Go, debian bookworm-slim), and the server is TypeScript on `@audius/sdk`.

## Decisions

- Nodes run the TypeScript server as a sidecar rather than a Go port. A port would mean rewriting every tool, the OAuth authorization server and the tests, and keeping two copies of the SDK's behaviour in step.
- The server ships as one file, `bundle/audius-mcp.mjs`, built by `scripts/bundle.mjs` with esbuild. The node image then needs only a Node 24 runtime: no `node_modules` (about 1 GB for this package) and nothing built against one libc. `bufferutil` and `utf-8-validate` stay external because the packages that load them fall back to plain JavaScript. The bundle banner defines `require`, `__filename` and `__dirname` because some dependencies are CommonJS.
- CI publishes the file as `audius/mcp-bundle`, an image built from the Dockerfile's `bundle` target that holds only that file. The node Dockerfile copies it in.
- The node serves the server at `https://<node>/mcp`, so it needs no port, certificate or DNS name of its own. `PUBLIC_URL` may carry a path, and every route moves under it: the MCP endpoint is `PUBLIC_URL` itself, and the OAuth endpoints, consent form and its cookie live under it too. The SDK's `mcpAuthRouter` pins its endpoints to the host root, so `src/app.ts` builds the same router from the SDK's exported handlers. Only the two discovery documents stay at the host root, with the path appended as RFC 8414 and RFC 9728 require (`/.well-known/oauth-authorization-server/mcp`).
- Under a path, a GET to the MCP endpoint shows the landing page only to browsers (an Accept header that prefers HTML over an event stream). Everything else goes to MCP.
- `LISTEN_HOST` keeps the sidecar on `127.0.0.1` behind the node's proxy.
- Nodes share one "Audius MCP" developer app and its public API key, and each enabled node registers `https://<node>/mcp/callback` as a redirect URI (the API allows 50). Leaving the app's redirect URIs empty is ruled out: the API then accepts any https URL, which would let anyone phish a grant.

## Consequences

- Sign-in and session state are in memory on each node, so a client must keep talking to the node it signed in on. The directory listing points at one node or a sticky load balancer until there is a shared store.
- The node image depends on this package's image: `audius/mcp-bundle` has to be published before a node image that copies it can build.
