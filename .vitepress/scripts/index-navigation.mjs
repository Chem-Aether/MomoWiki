function firstPage(items, directory) {
  for (const item of items) {
    // 返回入口位于书本目录之外，无须依赖名称或数组位置来识别。
    if (item.link?.startsWith(directory) && item.link !== directory + 'index.md') {
      return { text: item.text, link: item.link }
    }
    const child = firstPage(item.items ?? [], directory)
    if (child) return { text: item.text, link: child.link }
  }
}

// 只修正文档首页的上下页导航，原生 home 布局和手写配置优先。
export function setIndexNavigation(pageData, sidebar) {
  if (pageData.frontmatter.layout === 'home') return
  if (!pageData.relativePath.endsWith('/index.md')) return

  const directory = '/' + pageData.relativePath.slice(0, -'index.md'.length)
  const items = sidebar[directory]
  if (!Array.isArray(items) || items.length === 0) return

  if (pageData.frontmatter.next === undefined) {
    pageData.frontmatter.next = firstPage(items, directory) ?? false
  }
  if (pageData.frontmatter.prev === undefined) pageData.frontmatter.prev = false
}
