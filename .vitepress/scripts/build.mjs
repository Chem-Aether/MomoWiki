import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
const vitepressRoot = path.dirname(require.resolve('vitepress/package.json'))
const env = { ...process.env }

// 本地默认使用 8 GB；尊重 CI 或用户已经设置的额度，并保留其他 Node 选项。
if (!/(?:^|\s)--max[-_]old[-_]space[-_]size(?:=|\s)/.test(env.NODE_OPTIONS ?? '')) {
  env.NODE_OPTIONS = `${env.NODE_OPTIONS ?? ''} --max-old-space-size=8192`.trim()
}

const result = spawnSync(process.execPath, [
  path.join(vitepressRoot, 'bin/vitepress.js'), 'build', ...process.argv.slice(2)
], { env, stdio: 'inherit' })

if (result.error) throw result.error
process.exit(result.status ?? 1)
