const fs = require('fs')
const path = require('path')

const read = (request) =>
  fs
    .readFileSync(require.resolve(request), 'utf8')
    .replace(/<\/script/gi, '<\\/script')

const output = path.resolve(
  __dirname,
  '../src/components/now-playing-panel/visualizerLibs.ts'
)

fs.writeFileSync(
  output,
  [
    `export const butterchurnSource = ${JSON.stringify(read('butterchurn/lib/butterchurn.min.js'))}`,
    '',
    `export const butterchurnPresetsSource = ${JSON.stringify(read('butterchurn-presets/lib/butterchurnPresetsMinimal.min.js'))}`,
    ''
  ].join('\n')
)
