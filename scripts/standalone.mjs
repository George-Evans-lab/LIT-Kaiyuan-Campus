import { build } from 'vite'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const assets = join(root, 'public')
const target = join(root, 'Kaiyuan-V1.0.html')

// Render the same source modules as the hosted version, collapsing the game
// import into the main script so a local file never loads a module over CORS.
const { output } = await build({
  configFile: false,
  root,
  base: '/',
  logLevel: 'error',
  plugins: [
    {
      name: 'local-campus',
      enforce: 'pre',
      load(id) {
        if (id.endsWith('/src/offline.js')) {
          return [
            'export async function offlineInfo() { return { ready: true, supported: false, size: 0 } }',
            'export async function installOffline() {}',
          ].join('\n')
        }
      },
    },
  ],
  build: {
    write: false,
    copyPublicDir: false,
    modulePreload: false,
    cssCodeSplit: false,
    target: 'es2022',
    rollupOptions: {
      input: join(root, 'src', 'main.js'),
      output: { format: 'iife', inlineDynamicImports: true },
    },
  },
})

const scripts = output.filter((file) => file.type === 'chunk')
const styles = output.filter((file) => file.fileName.endsWith('.css'))
if (scripts.length !== 1 || !styles.length || scripts[0].imports.length || scripts[0].dynamicImports.length) {
  throw new Error('单文件构建需要合并所有脚本、模块与样式。')
}

const mime = {
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain;charset=utf-8',
}
function data(name, bytes) {
  return 'data:' + mime[extname(name)] + ';base64,' + bytes.toString('base64')
}
const files = {}
const names = (await readdir(assets)).filter((name) => mime[extname(name)] && name !== 'icon-512.png')
const contents = await Promise.all(names.map((name) => readFile(join(assets, name))))
for (const [i, name] of names.entries()) files[name] = data(name, contents[i])

// Download the complete license texts together with the credits in file mode.
const licenses = ['credits.txt', 'OFL-ink.txt', 'OFL-cinzel.txt']
const combined = licenses.map((name) => contents[names.indexOf(name)].toString('utf8')).join('\r\n\r\n')
files['credits.txt'] = data('credits.txt', Buffer.from('\uFEFF' + combined, 'utf8'))
for (const name of licenses.slice(1)) delete files[name]

const embedded = new Set()
function inline(url) {
  if (url.startsWith('data:')) return url
  const name = url.replace(/^\.?\//, '')
  if (!files[name]) throw new Error('无法内嵌资源 ' + url)
  embedded.add(name)
  return files[name]
}
const style = styles
  .map((file) => file.source)
  .join('\n')
  .replace(/url\(\s*['"]?([^'"()\s]+)['"]?\s*\)/g, (_, url) => 'url("' + inline(url) + '")')
const entry = /<script\b[^>]*src="\/src\/main\.js"[^>]*><\/script>/
const template = (await readFile(join(root, 'index.html'), 'utf8'))
  .replace(/^\s*<link rel="(?:preload|manifest|apple-touch-icon)"[^>]*>\s*$/gm, '')
  .replace(/(<(?:img|link)\b[^>]*?\b(?:src|href)=")([^"]+)"/g, (_, prefix, url) => prefix + inline(url) + '"')
  .replace('</head>', () => '<style>' + style + '</style>\n</head>')
if (!entry.test(template)) throw new Error('找不到应用入口。')
for (const name of embedded) delete files[name]

const script = 'globalThis.KAIYUAN_FILES=' + JSON.stringify(files) + ';\n' + scripts[0].code
const html = template.replace(
  entry,
  () => '<script>' + script.replace(/<\/script/gi, '<\\/script') + '</script>',
)
await writeFile(target, html, 'utf8')
console.log('Kaiyuan-V1.0.html · ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB')
