import { readDirectoryTree } from './directory-tree.mjs'

// 转换时去掉扫描模型的 directory 字段，只输出主题需要的属性。
function sidebarItem(node) {
  const item = { text: node.text }
  if (node.link) item.link = node.link
  if (node.items) {
    item.collapsed = true
    item.items = node.items.map(sidebarItem)
  }
  return item
}

function readingSidebar(tree, returnLink, homeText = '引言') {
  return [
    { text: '返回首页', link: returnLink },
    ...(tree.link ? [{ text: homeText, link: tree.link }] : []),
    ...tree.items.map(sidebarItem)
  ]
}

// 子书架由手写 features 展示；每本书使用独立的章节侧边栏。
export function buildCourseSidebars(dirPath) {
  const category = readDirectoryTree(dirPath)
  const sidebars = { [category.directory]: [] }
  for (const book of category.items.filter(item => item.directory)) {
    sidebars[book.directory] = readingSidebar(book, category.link ?? category.directory)
  }
  return sidebars
}

// 独立栏目保留完整章节结构，所有子页面共用一份侧边栏。
export function buildSectionSidebar(dirPath) {
  const section = readDirectoryTree(dirPath)
  return { [section.directory]: readingSidebar(section, '/', '栏目首页') }
}
