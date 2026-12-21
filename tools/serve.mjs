// Read-only static file server for looking at a folder of web pages on this machine.
// It only reads files from the root given as an argument and never runs anything from it.
//   node serve.mjs <root dir> [port] [--pack <pack.json>]...
// Each --pack file is shown by the Lane defense page as if it were one of the game's own stages:
// its id is added to the answer for packs/index.json and the file itself is served under packs/.
// Nothing is written into the root folder.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join, extname, resolve, sep } from 'node:path'

const args = process.argv.slice(2), folders = []
const extraPacks = []
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--pack' && args[i + 1]) {
    const file = resolve(args[++i])
    extraPacks.push({ file, id: JSON.parse(await readFile(file, 'utf8')).id })
  } else if (!args[i].startsWith('--')) folders.push(args[i])
}
const root = resolve(folders[0] || '.'), port = Number(folders[1] || 8842)
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.mid': 'audio/midi', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' }
const send = (req, res, body, type) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Content-Length': body.length }); res.end(req.method === 'HEAD' ? undefined : body) }

createServer(async (req, res) => {
  try {
    const asked = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    // the added packs, answered in place of files without touching the folder
    if (extraPacks.length && asked === '/packs/index.json') {
      const ids = JSON.parse(await readFile(join(root, 'packs', 'index.json'), 'utf8'))
      for (const p of extraPacks) if (!ids.includes(p.id)) ids.push(p.id)
      return send(req, res, Buffer.from(JSON.stringify(ids)), MIME['.json'])
    }
    const extra = extraPacks.find((p) => asked === `/packs/${p.id}.json`)
    if (extra) return send(req, res, await readFile(extra.file), MIME['.json'])
    const file = resolve(join(root, asked === '/' ? 'index.html' : asked))
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403); return res.end('outside the root') }
    send(req, res, await readFile(file), MIME[extname(file)] || 'application/octet-stream')
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found')
  }
}).listen(port, '127.0.0.1', () => console.log(`serving ${root} at http://127.0.0.1:${port}/${extraPacks.length ? ` (+ stage ${extraPacks.map((p) => p.id).join(', ')} from ${extraPacks.map((p) => p.file).join(', ')})` : ''}`))
