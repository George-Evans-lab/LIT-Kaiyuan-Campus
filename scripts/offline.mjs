import { createHash } from 'node:crypto'
import { copyFile, readFile, readdir, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const directory = fileURLToPath(new URL('../dist/', import.meta.url))
const generated = new Set(['offline-files.json', 'sw.js'])
const paths = []

async function collect(root) {
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const file = join(root, entry.name)
    if (entry.isDirectory()) await collect(file)
    else if (entry.isFile() && !generated.has(relative(directory, file))) paths.push(file)
  }
}

await collect(directory)
const files = []
let size = 0
for (const file of paths.sort()) {
  const contents = await readFile(file)
  const path = relative(directory, file).split(sep).map(encodeURIComponent).join('/')
  const integrity = 'sha256-' + createHash('sha256').update(contents).digest('base64')
  files.push({ path, size: contents.length, integrity })
  size += contents.length
}
if (!files.some((file) => file.path === 'index.html')) throw new Error('缺少入口文件，请先运行 Vite 构建。')
const worker = new URL('./offline-sw.js', import.meta.url)
const version = createHash('sha256')
  .update(JSON.stringify(files))
  .update(await readFile(worker))
  .digest('hex')
  .slice(0, 20)
await copyFile(worker, join(directory, 'sw.js'))
await writeFile(join(directory, 'offline-files.json'), JSON.stringify({ version, size, files }))
console.log('离线校园共 ' + files.length + ' 个文件，' + (size / 1048576).toFixed(2) + ' MiB')
