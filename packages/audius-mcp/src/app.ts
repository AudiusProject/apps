import { authorizationHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/authorize.js'
import { metadataHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/metadata.js'
import { clientRegistrationHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/register.js'
import { revocationHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/revoke.js'
import { tokenHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/token.js'
import { requireBearerAuth } from '@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js'
import {
  createOAuthMetadata,
  getOAuthProtectedResourceMetadataUrl
} from '@modelcontextprotocol/sdk/server/auth/router.js'
import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js'
import express from 'express'
import type { NextFunction, Request, Response } from 'express'

import type { AudiusSessionFactory } from './audius/session.js'
import { PAGE_HEADERS, renderMessagePage } from './auth/pages.js'
import {
  AudiusOAuthProvider,
  AuthFlowError,
  consentCookieName
} from './auth/provider.js'
import { basePath, type Config, mcpPath, mcpUrl } from './config.js'
import { createMcpHandler, SERVER_NAME, SERVER_VERSION } from './mcp.js'

const SWEEP_INTERVAL_MS = 60 * 1000
const RESOURCE_NAME = 'Audius'
const DOCS_URL =
  'https://github.com/AudiusProject/apps/tree/main/packages/audius-mcp'

const sendPage = (
  res: Response,
  status: number,
  title: string,
  message: string
) => {
  res.status(status).set(PAGE_HEADERS).send(renderMessagePage(title, message))
}

const MAX_FORM_BYTES = 4096

const readForm = async (req: Request) => {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_FORM_BYTES) {
      throw new AuthFlowError('The sign-in request is too large.')
    }
    chunks.push(chunk)
  }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'))
}

const readCookie = (req: Request, name: string) => {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) return value.join('=')
  }
  return undefined
}

const sendAuthFlowError = (res: Response, error: unknown) => {
  if (error instanceof AuthFlowError) {
    sendPage(res, 400, 'Sign-in could not continue', error.message)
    return
  }
  console.error('[audius-mcp] auth flow failed:', error)
  sendPage(
    res,
    500,
    'Something went wrong',
    'Audius sign-in failed. Go back to your app and try connecting again.'
  )
}

export const createApp = ({
  config,
  createSession
}: {
  config: Config
  createSession: AudiusSessionFactory
}) => {
  // Every route lives under `base`: '' when the server owns its host, or the
  // path of PUBLIC_URL (such as '/mcp') when a validator node serves it
  // alongside its own routes. Only the two .well-known documents stay at the
  // host root, with the path appended as RFC 8414 and RFC 9728 require.
  const base = basePath(config)
  const provider = new AudiusOAuthProvider(createSession, Date.now, {
    authPath: `${base}/auth`
  })
  const mcp = createMcpHandler({ provider, config })
  provider.onGrantRemoved = mcp.closeSessionsForGrant

  const resourceServerUrl = new URL(mcpUrl(config))
  const issuerUrl = new URL(base ? config.publicUrl : `${config.publicUrl}/`)
  const app = createMcpExpressApp({ host: new URL(config.publicUrl).hostname })
  app.set('trust proxy', 1)
  app.disable('x-powered-by')

  // The SDK's mcpAuthRouter puts its endpoints at the host root, so build
  // the same router here with the endpoints under `base`.
  const endpoint = (path: string) => new URL(`${base}${path}`, issuerUrl).href
  const oauthMetadata = {
    ...createOAuthMetadata({
      provider,
      issuerUrl,
      serviceDocumentationUrl: new URL(DOCS_URL)
    }),
    authorization_endpoint: endpoint('/authorize'),
    token_endpoint: endpoint('/token'),
    registration_endpoint: endpoint('/register'),
    revocation_endpoint: endpoint('/revoke')
  }
  const protectedResourceMetadata = {
    resource: resourceServerUrl.href,
    authorization_servers: [oauthMetadata.issuer],
    resource_name: RESOURCE_NAME,
    resource_documentation: DOCS_URL
  }
  app.use(
    `/.well-known/oauth-authorization-server${base}`,
    metadataHandler(oauthMetadata)
  )
  app.use(
    new URL(getOAuthProtectedResourceMetadataUrl(resourceServerUrl)).pathname,
    metadataHandler(protectedResourceMetadata)
  )

  const routes = express.Router()
  routes.use('/authorize', authorizationHandler({ provider }))
  routes.use('/token', tokenHandler({ provider }))
  routes.use(
    '/register',
    clientRegistrationHandler({ clientsStore: provider.clientsStore })
  )
  routes.use('/revoke', revocationHandler({ provider }))

  routes.get('/auth', (_req, res) => {
    sendPage(
      res,
      400,
      'Start from your MCP client',
      'This endpoint continues an Audius sign-in that an MCP client such as Claude started. Add this server as a connector in your client to begin.'
    )
  })

  routes.post('/auth', async (req: Request, res: Response) => {
    try {
      const form = await readForm(req)
      const requestId = form.get('request')
      if (!requestId) {
        throw new AuthFlowError('The sign-in request is missing.')
      }
      const browserKey = readCookie(req, consentCookieName(requestId))
      const target =
        form.get('decision') === 'approve'
          ? await provider.startAudiusLogin(requestId, browserKey)
          : provider.denyAuthorization(requestId, browserKey)
      res
        .clearCookie(consentCookieName(requestId), { path: `${base}/auth` })
        .set('Cache-Control', 'no-store')
        .redirect(303, target)
    } catch (error) {
      sendAuthFlowError(res, error)
    }
  })

  routes.get('/callback', async (req: Request, res: Response) => {
    try {
      const target = await provider.finishAudiusLogin(
        new URL(req.originalUrl, config.publicUrl).href
      )
      res.set('Cache-Control', 'no-store').redirect(302, target)
    } catch (error) {
      sendAuthFlowError(res, error)
    }
  })

  const bearerAuth = requireBearerAuth({
    verifier: provider,
    resourceMetadataUrl: getOAuthProtectedResourceMetadataUrl(resourceServerUrl)
  })
  routes.get('/health', (_req, res) => {
    res.json({ status: 'ok', name: SERVER_NAME, version: SERVER_VERSION })
  })

  // A server under a path answers MCP at that path itself, so its landing
  // page is only shown to browsers (GET without an MCP Accept header).
  routes.get('/', (req, res, next) => {
    if (
      base &&
      req.accepts(['text/html', 'text/event-stream']) !== 'text/html'
    ) {
      next()
      return
    }
    sendPage(
      res,
      200,
      'Audius MCP server',
      `Add ${mcpUrl(config)} as a custom connector in Claude to search Audius, manage your library and playlists, and manage your own tracks.`
    )
  })

  app.use(base || '/', routes)
  app.all(mcpPath(config), bearerAuth, mcp.handle)

  app.use(
    (error: unknown, _req: Request, res: Response, next: NextFunction) => {
      if (res.headersSent) {
        next(error)
        return
      }
      const status = (error as { status?: number } | null)?.status
      if (status && status >= 400 && status < 500) {
        res.status(status).json({
          jsonrpc: '2.0',
          error: { code: -32700, message: 'Invalid request body' },
          id: null
        })
        return
      }
      console.error('[audius-mcp] unhandled error:', error)
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal server error' },
        id: null
      })
    }
  )

  const sweepTimer = setInterval(() => {
    provider.sweep()
    mcp.sweep()
  }, SWEEP_INTERVAL_MS)
  sweepTimer.unref()

  return {
    app,
    provider,
    mcp,
    close: () => clearInterval(sweepTimer)
  }
}
