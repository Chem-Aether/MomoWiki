import fs from 'node:fs'
import path from 'node:path'

const collator = new Intl.Collator('zh-CN', { numeric: true })

// 文件系统路径只在这里转换为站点路径，不包含部署 base。
export function toSitePath(sourcePath) {
  const relative = path.relative(process.cwd(), path.resolve(sourcePath))
  return '/' + relative.replace(/\\/g, '/')
}

function displayName(name) {
  return name.replace(/\.md$/, '').replace(/^\d+\./, '')
}

function compareEntries(a, b) {
  const order = name => Number(name.match(/^(\d+)\./)?.[1] ?? Infinity)
  const difference = order(a.name) - order(b.name)
  return difference || collator.compare(a.name, b.name)
}

// 只负责读取内容结构；每个目录读取一次，不生成 VitePress 配置。
export function readDirectoryTree(dirPath) {
  const tree = {
    text: displayName(path.basename(path.resolve(dirPath))),
    directory: toSitePath(dirPath).replace(/\/$/, '') + '/',
    items: []
  }
  const entries = fs.readdirSync(dirPath, { withFileTypes: true })
    .filter(entry => entry.isDirectory()
      ? entry.name !== 'public'
      : entry.isFile() && entry.name.endsWith('.md'))
    .sort(compareEntries)

  for (const entry of entries) {
    const sourcePath = path.join(dirPath, entry.name)
    if (entry.isDirectory()) {
      tree.items.push(readDirectoryTree(sourcePath))
    } else if (entry.name === 'index.md') {
      tree.link = toSitePath(sourcePath)
    } else {
      tree.items.push({ text: displayName(entry.name), link: toSitePath(sourcePath) })
    }
  }
  return tree
}
