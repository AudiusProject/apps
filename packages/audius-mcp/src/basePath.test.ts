import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { basePath, loadConfig, mcpPath, mcpUrl } from './config.js'
import {
  beginAuthorization,
  connectMcpClient,
  registerClient,
  signIn,
  startTestServer,
  type TestServer
} from './test/harness.js'

// A validator node serves this server under /mcp on its own host, next to
// its other routes. These tests run the app that way.
describe('served under a path, as on a validator node', () => {
  let server: TestServer

  beforeEach(async () => {
    server = await startTestServer({ basePath: '/mcp' })
  })

  afterEach(async () => {
    await server.stop()
  })

  it('serves the MCP endpoint at the path itself', () => {
    expect(server.mcpUrl).toBe(`${server.origin}/mcp`)
  })

  it('publishes path-aware OAuth metadata at the host root', async () => {
    const resource = await fetch(
      `${server.origin}/.well-known/oauth-protected-resource/mcp`
    ).then((r) => r.json())
    expect(resource.resource).toBe(`${server.origin}/mcp`)
    expect(resource.authorization_servers).toEqual([`${server.origin}/mcp`])

    // RFC 8414: an issuer with a path has its metadata at
    // /.well-known/oauth-authorization-server{path}.
    const metadata = await fetch(
      `${server.origin}/.well-known/oauth-authorization-server/mcp`
    ).then((r) => r.json())
    expect(metadata.issuer).toBe(`${server.origin}/mcp`)
    expect(metadata.authorization_endpoint).toBe(
      `${server.origin}/mcp/authorize`
    )
    expect(metadata.token_endpoint).toBe(`${server.origin}/mcp/token`)
    expect(metadata.registration_endpoint).toBe(`${server.origin}/mcp/register`)
    expect(metadata.revocation_endpoint).toBe(`${server.origin}/mcp/revoke`)
  })

  it('leaves the rest of the host alone', async () => {
    for (const path of [
      '/authorize',
      '/token',
      '/register',
      '/auth',
      '/callback',
      '/health',
      '/.well-known/oauth-authorization-server'
    ]) {
      const response = await fetch(`${server.origin}${path}`)
      expect(response.status, path).toBe(404)
    }
  })

  it('challenges unauthenticated MCP requests at the path', async () => {
    const response = await fetch(server.mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream'
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
    })
    expect(response.status).toBe(401)
    expect(response.headers.get('www-authenticate')).toContain(
      `resource_metadata="${server.origin}/.well-known/oauth-protected-resource/mcp"`
    )
  })

  it('shows browsers a landing page at the path', async () => {
    const response = await fetch(server.mcpUrl, {
      headers: { Accept: 'text/html' }
    })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain(
      `Add ${server.origin}/mcp as a custom connector`
    )
  })

  it('scopes the consent form and cookie to the path', async () => {
    const clientId = await registerClient(server.baseUrl)
    const { html, response } = await beginAuthorization(
      server.baseUrl,
      clientId,
      server.mcpUrl
    )
    expect(html).toContain('action="/mcp/auth"')
    expect(response.headers.get('set-cookie')).toContain('Path=/mcp/auth')
  })

  it('signs in and runs a tool end to end', async () => {
    const { tokens } = await signIn(server.baseUrl, server.mcpUrl)
    expect(tokens.access_token).toBeTruthy()
    const { client } = await connectMcpClient(
      server.baseUrl,
      tokens.access_token,
      server.mcpUrl
    )
    const { tools } = await client.listTools()
    expect(tools.map((tool) => tool.name)).toContain('search_tracks')
    const result = await client.callTool({
      name: 'get_my_favorites',
      arguments: {}
    })
    expect(result.isError).toBeFalsy()
    await client.close()
  })
})

describe('config', () => {
  const env = { AUDIUS_API_KEY: 'key' }

  it('keeps /mcp at the root when PUBLIC_URL has no path', () => {
    const config = loadConfig({ ...env, PUBLIC_URL: 'https://mcp.example/' })
    expect(basePath(config)).toBe('')
    expect(mcpPath(config)).toBe('/mcp')
    expect(mcpUrl(config)).toBe('https://mcp.example/mcp')
  })

  it('serves MCP at the path of PUBLIC_URL', () => {
    const config = loadConfig({
      ...env,
      PUBLIC_URL: 'https://node.example/mcp/'
    })
    expect(config.publicUrl).toBe('https://node.example/mcp')
    expect(basePath(config)).toBe('/mcp')
    expect(mcpUrl(config)).toBe('https://node.example/mcp')
  })

  it('refuses a PUBLIC_URL with a query string', () => {
    expect(() =>
      loadConfig({ ...env, PUBLIC_URL: 'https://node.example/mcp?x=1' })
    ).toThrow(/query string/)
  })

  it('reads LISTEN_HOST', () => {
    expect(loadConfig({ ...env, LISTEN_HOST: '127.0.0.1' }).listenHost).toBe(
      '127.0.0.1'
    )
  })
})
