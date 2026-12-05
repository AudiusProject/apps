// Builds the server into one file, bundle/audius-mcp.mjs, with every
// dependency inlined. An Open Audio Validator Node runs this file with its
// own Node.js runtime, so the node image needs no node_modules (about 1 GB
// for this package's tree) and nothing built for one libc or the other.
//
// Run `npm run build` first: this bundles dist/, the compiled output.
import { build } from 'esbuild'

await build({
  entryPoints: ['dist/index.js'],
  outfile: 'bundle/audius-mcp.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  minify: false,
  sourcemap: false,
  legalComments: 'external',
  // Optional native speedups. Each package that loads them falls back to
  // plain JavaScript when they are absent, so leave them out.
  external: ['bufferutil', 'utf-8-validate'],
  // Some dependencies are CommonJS and use require(), __filename and
  // __dirname, which an ES module does not have; give the bundle them.
  banner: {
    js: [
      "import { createRequire as __createRequire } from 'node:module'",
      "import { fileURLToPath as __fileURLToPath } from 'node:url'",
      "import { dirname as __pathDirname } from 'node:path'",
      'const require = __createRequire(import.meta.url)',
      'const __filename = __fileURLToPath(import.meta.url)',
      'const __dirname = __pathDirname(__filename)'
    ].join('\n')
  },
  logLevel: 'info'
})
