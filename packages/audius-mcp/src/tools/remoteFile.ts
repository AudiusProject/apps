import { lookup } from 'node:dns/promises'
import type { IncomingMessage } from 'node:http'
import { request } from 'node:https'
import { BlockList, isIP, type LookupFunction } from 'node:net'

const MAX_REDIRECTS = 3
const FETCH_TIMEOUT_MS = 120_000

const blocked = new BlockList()
blocked.addSubnet('0.0.0.0', 8, 'ipv4')
blocked.addSubnet('10.0.0.0', 8, 'ipv4')
blocked.addSubnet('100.64.0.0', 10, 'ipv4')
blocked.addSubnet('127.0.0.0', 8, 'ipv4')
blocked.addSubnet('169.254.0.0', 16, 'ipv4')
blocked.addSubnet('172.16.0.0', 12, 'ipv4')
blocked.addSubnet('192.0.0.0', 24, 'ipv4')
blocked.addSubnet('192.168.0.0', 16, 'ipv4')
blocked.addSubnet('198.18.0.0', 15, 'ipv4')
blocked.addSubnet('224.0.0.0', 3, 'ipv4')
blocked.addSubnet('::', 96, 'ipv6')
blocked.addSubnet('64:ff9b::', 96, 'ipv6')
blocked.addSubnet('fc00::', 7, 'ipv6')
blocked.addSubnet('fe80::', 10, 'ipv6')
blocked.addSubnet('ff00::', 8, 'ipv6')

export const isPublicAddress = (address: string) => {
  const family = isIP(address)
  if (family === 0) return false
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)
  if (mapped?.[1]) return !blocked.check(mapped[1], 'ipv4')
  return !blocked.check(address, family === 4 ? 'ipv4' : 'ipv6')
}

const NOT_PUBLIC = 'File URLs must point to a public host'

export const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { family: options.family ?? 0, all: true })
    .then((entries) => {
      if (
        entries.length === 0 ||
        !entries.every((entry) => isPublicAddress(entry.address))
      ) {
        throw new Error(NOT_PUBLIC)
      }
      if (options.all) {
        callback(null, entries)
      } else {
        callback(null, entries[0]!.address, entries[0]!.family)
      }
    })
    .catch((error: NodeJS.ErrnoException) => callback(error, '', 0))
}

const get = (url: URL, signal: AbortSignal) =>
  new Promise<IncomingMessage>((resolve, reject) => {
    request(url, { lookup: publicLookup, signal }, resolve)
      .on('error', reject)
      .end()
  })

const fileName = (url: URL) => {
  try {
    return decodeURIComponent(url.pathname.split('/').pop() ?? '') || 'upload'
  } catch {
    return 'upload'
  }
}

const assertPublicUrl = async (url: URL) => {
  if (url.protocol !== 'https:') {
    throw new Error('File URLs must use https')
  }
  if (url.username || url.password) {
    throw new Error('File URLs must not contain credentials')
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, '')
  const addresses = isIP(hostname)
    ? [hostname]
    : (await lookup(hostname, { all: true })).map((entry) => entry.address)
  if (addresses.length === 0 || !addresses.every(isPublicAddress)) {
    throw new Error(NOT_PUBLIC)
  }
}

export type RemoteFile = {
  buffer: Buffer
  name: string
  type: string
}

export const fetchRemoteFile = async ({
  url: rawUrl,
  maxBytes,
  accept
}: {
  url: string
  maxBytes: number
  accept: (contentType: string) => boolean
}): Promise<RemoteFile> => {
  let url = new URL(rawUrl)
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS)

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicUrl(url)
    const response = await get(url, signal)
    const status = response.statusCode ?? 0

    if (status >= 300 && status < 400) {
      response.destroy()
      const { location } = response.headers
      if (!location) throw new Error('File URL redirected without a location')
      url = new URL(location, url)
      continue
    }
    if (status < 200 || status >= 300) {
      response.destroy()
      throw new Error(`Could not download file (HTTP ${status})`)
    }

    const type = (response.headers['content-type'] ?? '')
      .split(';')[0]!
      .trim()
      .toLowerCase()
    if (!accept(type)) {
      response.destroy()
      throw new Error(`Unsupported file type "${type || 'unknown'}"`)
    }
    if (Number(response.headers['content-length']) > maxBytes) {
      response.destroy()
      throw new Error('File is larger than the upload limit')
    }

    const chunks: Buffer[] = []
    let received = 0
    for await (const chunk of response as AsyncIterable<Buffer>) {
      received += chunk.byteLength
      if (received > maxBytes) {
        response.destroy()
        throw new Error('File is larger than the upload limit')
      }
      chunks.push(chunk)
    }
    return { buffer: Buffer.concat(chunks), name: fileName(url), type }
  }
  throw new Error('File URL redirected too many times')
}
