const fs = require('fs')
const os = require('os')
const path = require('path')

const { notarize } = require('@electron/notarize')
const program = require('commander')
const builder = require('electron-builder')
const fse = require('fs-extra')

const PRODUCTION_APP_ID = 'co.audius.app'
const PRODUCTION_NAME = 'Audius'
const PRODUCTION_PACKAGE_JSON_NAME = 'audius-client'
const PRODUCTION_BUCKET = 'download.audius.co'
const PRODUCTION_ICNS = 'resources/icons/AudiusIcon.icns'
const PRODUCTION_DMG_ICNS = 'resources/icons/AudiusDmgIcon.icns'
const PRODUCTION_ICON = 'resources/icons/AudiusIcon.png'
const PRODUCTION_SCHEME = 'audius'
const PRODUCTION_BUILD_DIR = 'build-production'

program
  .option('-m, --mac', 'Build for mac')
  .option('-w, --win', 'Build for windows')
  .option('-l, --linux', 'Build for linux')
  .option('-p, --publish [rule]', 'Add publish rule', '')
  .option(
    '-e, --env [mode]',
    'Selected environment to deploy',
    /^(production)$/i
  )
  .parse(process.argv)

const writeApiKeyFile = () => {
  const rawKey = process.env.APP_STORE_CONNECT_API_KEY_KEY
  const decoded = rawKey.includes('BEGIN PRIVATE KEY')
    ? rawKey
    : Buffer.from(rawKey, 'base64').toString('utf8')

  const body = decoded
    .replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '')
    .replace(/\\r\\n|\\n/g, '')
    .replace(/\s/g, '')
  if (!body || !/^[A-Za-z0-9+/]+={0,2}$/.test(body)) {
    throw new Error(
      'APP_STORE_CONNECT_API_KEY_KEY is not a PKCS#8 private key. Expected the ' +
        'contents of the .p8 downloaded from App Store Connect (or a base64 ' +
        'encoding of it).'
    )
  }
  const key = [
    '-----BEGIN PRIVATE KEY-----',
    ...body.match(/.{1,64}/g),
    '-----END PRIVATE KEY-----',
    ''
  ].join('\n')

  const keyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'asc-api-key-'))
  const keyPath = path.join(
    keyDir,
    `AuthKey_${process.env.APP_STORE_CONNECT_API_KEY_KEY_ID}.p8`
  )
  fs.writeFileSync(keyPath, key, { mode: 0o600 })
  return keyPath
}

const notarizeFn = async (appId, params) => {
  if (process.platform !== 'darwin') {
    return
  }
  const appPath = path.join(
    params.appOutDir,
    `${params.packager.appInfo.productFilename}.app`
  )
  if (!fs.existsSync(appPath)) {
    throw new Error(`Cannot find application at: ${appPath}`)
  }

  const missing = [
    'APP_STORE_CONNECT_API_KEY_KEY',
    'APP_STORE_CONNECT_API_KEY_KEY_ID',
    'APP_STORE_CONNECT_API_KEY_ISSUER_ID'
  ].filter((name) => !process.env[name])
  if (missing.length) {
    throw new Error(`Cannot notarize, missing env vars: ${missing.join(', ')}`)
  }

  console.log(`Notarizing ${appId} at ${appPath}`)
  const keyPath = writeApiKeyFile()
  try {
    await notarize({
      tool: 'notarytool',
      appPath,
      appleApiKey: keyPath,
      appleApiKeyId: process.env.APP_STORE_CONNECT_API_KEY_KEY_ID,
      appleApiIssuer: process.env.APP_STORE_CONNECT_API_KEY_ISSUER_ID
    })
  } catch (error) {
    console.error(error)
    throw new Error(error)
  } finally {
    fs.rmSync(path.dirname(keyPath), { recursive: true, force: true })
  }
  console.log(`Finished notarizing ${appId}`)
}

const writeEnv = (isProduction) => {
  if (isProduction) {
    return fse.writeFile(
      'electronConfig.json',
      JSON.stringify({ env: 'production' })
    )
  }
  return fse.writeFile(
    'electronConfig.json',
    JSON.stringify({ env: 'localhost' })
  )
}

const makeBuildParams = (isProduction) => {
  const appId = PRODUCTION_APP_ID
  const productName = PRODUCTION_NAME
  const packageJsonName = PRODUCTION_PACKAGE_JSON_NAME

  const bucket = PRODUCTION_BUCKET
  const icns = PRODUCTION_ICNS
  const dmgIcns = PRODUCTION_DMG_ICNS
  const icon = PRODUCTION_ICON
  const buildDir = PRODUCTION_BUILD_DIR

  const scheme = PRODUCTION_SCHEME

  return {
    config: {
      appId,
      npmRebuild: false,
      productName,
      extraMetadata: {
        productName,
        name: packageJsonName
      },
      extends: null,
      directories: {
        buildResources: buildDir
      },
      files: [
        `${buildDir}/**/*`,
        'electronConfig.json',
        'src/electron.js',
        'package.json'
      ],
      protocols: {
        name: scheme,
        schemes: [scheme]
      },
      mac: {
        category: 'public.app-category.music',
        icon: icns,
        hardenedRuntime: true,
        entitlements: 'resources/entitlements.mac.plist',
        entitlementsInherit: 'resources/entitlements.mac.plist',
        target: {
          target: 'default',
          arch: 'universal'
        },
        minimumSystemVersion: '12'
      },
      dmg: {
        icon: dmgIcns,
        background: 'resources/macInstaller@2x.jpg',
        iconSize: 100,
        iconTextSize: 14,
        window: {
          height: 400,
          width: 600
        },
        contents: [
          {
            x: 94,
            y: 198,
            type: 'file'
          },
          {
            x: 492,
            y: 198,
            type: 'link',
            path: '/Applications'
          }
        ]
      },
      win: {
        target: 'nsis',
        icon,
        publisherName: 'Audius, Inc.'
      },
      linux: {
        target: 'AppImage',
        icon: icns,
        category: 'Audio'
      },
      snap: {
        publish: {
          provider: 'generic',
          url: 'https://audius.co'
        }
      },
      afterSign: async (params) => notarizeFn(appId, params),
      publish: {
        provider: 's3',
        bucket,
        region: 'us-west-1'
      }
    }
  }
}

const buildParams = makeBuildParams(program.env === 'production')

if (program.mac) {
  buildParams.mac = ['default:universal']
}
if (program.win) {
  buildParams.win = ['default']
}
if (program.linux) {
  buildParams.linux = ['AppImage']
}

if (program.publish) {
  buildParams.publish = program.publish
}

console.log('Creating distribution with the following build params:')
console.log(buildParams)

writeEnv(program.env === 'production').then(() => {
  builder.build(buildParams).catch((e) => {
    console.error(e)
    process.exit(1)
  })
})
