// Build a self-contained preview with the platform's verified campuses.
// No paths in the platform checkout or its pinned cache are edited.
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const root =
  process.env.CAMPUS_GAMES_ROOT ||
  ['engine', '../campus-games', '../../campus-games'].find((p) =>
    existsSync(resolve(p, 'scripts/compose.mjs')),
  )
if (!root) throw Error('请设置 CAMPUS_GAMES_ROOT 指向 Campus Games 源码目录')
const script = (name) => import(pathToFileURL(resolve(root, 'scripts', name + '.mjs')))
const { compose } = await script('compose')
const { sync } = await script('sync-content')
const { officialRoot } = await script('sources')
const { copyFiles, sourcePath, inspect } = await script('content-lib')
const lock = sync()
const pinned = officialRoot(resolve(root))
const base = mkdtempSync(join(tmpdir(), 'kart-campuses-'))
try {
  const works = []
  for (const [kind, id] of [
    ['map', 'whu'],
    ['map', 'zgca'],
    ['mode', 'royale'],
  ]) {
    const pin = lock.packages.find((p) => p.kind === kind && p.id === id)
    if (!pin) throw Error('平台清单缺少 ' + id)
    const dir = join(base, pin.repository)
    const src = sourcePath(kind, id)
    copyFiles(join(pinned, src), join(dir, src))
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({
        version: pin.version,
        campusGames: { kind, id, apiVersion: 1 },
      }),
    )
    if (inspect(dir).record.sha256 !== pin.sha256) throw Error('副本与清单不匹配 ' + id)
    works.push(dir)
  }
  await compose(process.argv[2], [...works, process.cwd()])
} finally {
  rmSync(base, { recursive: true, force: true })
}
