import { z } from 'zod'

const EnvSchema = z.object({
  AUDIUS_API_KEY: z
    .string({ required_error: 'AUDIUS_API_KEY is required' })
    .min(1, 'AUDIUS_API_KEY is required'),
  PUBLIC_URL: z.string().url().optional(),
  PORT: z.coerce.number().int().positive().default(3333),
  LISTEN_HOST: z.string().min(1).optional(),
  AUDIUS_ENVIRONMENT: z
    .enum(['development', 'production'])
    .default('production'),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(100)
})

export type Config = {
  apiKey: string
  /**
   * Where clients reach this server. It may carry a path, such as
   * `https://node.example/mcp` when an Open Audio Validator Node serves the
   * server under `/mcp`; every route then lives under that path.
   */
  publicUrl: string
  port: number
  listenHost?: string
  environment: 'development' | 'production'
  maxUploadBytes: number
}

export const loadConfig = (
  env: Record<string, string | undefined> = process.env
): Config => {
  const parsed = EnvSchema.safeParse(env)
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(`Invalid configuration — ${problems}`)
  }
  const { data } = parsed
  const publicUrl = (
    data.PUBLIC_URL ?? `http://localhost:${data.PORT}`
  ).replace(/\/+$/, '')
  const parsedUrl = new URL(publicUrl)
  if (parsedUrl.search || parsedUrl.hash) {
    throw new Error(
      'Invalid configuration — PUBLIC_URL: must not have a query string or fragment'
    )
  }
  return {
    apiKey: data.AUDIUS_API_KEY,
    publicUrl,
    port: data.PORT,
    listenHost: data.LISTEN_HOST,
    environment: data.AUDIUS_ENVIRONMENT,
    maxUploadBytes: Math.floor(data.MAX_UPLOAD_MB * 1024 * 1024)
  }
}

/**
 * The path every route is served under: `''` when the server owns its host,
 * or the path of `PUBLIC_URL` (such as `/mcp`) when it shares one.
 */
export const basePath = (config: Pick<Config, 'publicUrl'>) =>
  new URL(config.publicUrl).pathname.replace(/\/+$/, '')

/**
 * The MCP endpoint's path. A server under a path serves MCP at that path
 * itself (`https://node.example/mcp`), so the URL people paste into Claude
 * stays short; a server at the root keeps `/mcp`.
 */
export const mcpPath = (config: Pick<Config, 'publicUrl'>) =>
  basePath(config) || '/mcp'

export const callbackUrl = (config: Pick<Config, 'publicUrl'>) =>
  `${config.publicUrl}/callback`

export const mcpUrl = (config: Pick<Config, 'publicUrl'>) =>
  new URL(mcpPath(config), config.publicUrl).href
