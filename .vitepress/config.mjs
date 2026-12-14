import { defineConfig } from 'vitepress'
import { withMermaid } from 'vitepress-plugin-mermaid'
import { buildCourseSidebars, buildSectionSidebar } from './scripts/sidebar.mjs'
import { setIndexNavigation } from './scripts/index-navigation.mjs'
import { abcjsPlugin } from './scripts/markdown-abcjs.js'
import { mathBlocksPlugin } from './scripts/markdown-math-blocks.mjs'
import { lowMemoryBuildPlugin } from './scripts/low-memory-build.mjs'

// npm run docs:dev

export default withMermaid(defineConfig({
  base: '/MomoWiki/',
  metaChunk: true,
  // 页面预渲染和本地搜索索引串行处理，以时间换取更低的内存峰值。
  buildConcurrency: 1,
  transformPageData(pageData, { siteConfig }) {
    setIndexNavigation(pageData, siteConfig.site.themeConfig.sidebar)
  },

  vite: {
    plugins: [lowMemoryBuildPlugin()],
    build: {
      // 不再为每个产物额外压缩一次来计算日志中的 gzip 大小。
      reportCompressedSize: false,
      sourcemap: false,
      rollupOptions: {
        maxParallelFileOps: 2,
      },
    },
    resolve: {
      alias: {
        '@theme': __dirname + '/theme',
      },
    },
  },

  title: 'MomoWiki',
  description: '医药与计算机交叉学课资料站',
  themeConfig: {
    nav: [
      { text: 'Home', link: '/' },
    ],

    sidebar: {
      ...buildCourseSidebars('./计算化学与分子模拟'),
      ...buildCourseSidebars('./人工智能'),
      ...buildSectionSidebar('./系统配置'),
      ...buildCourseSidebars('./计算机体系基础'),
      ...buildCourseSidebars('./数理知识'),
      ...buildSectionSidebar('./天文物理'),
      ...buildCourseSidebars('./电子信息'),
      ...buildCourseSidebars('./科普知识'),
    },
    
    socialLinks: [
      { icon: 'github', link: 'https://github.com/Chem-Aether/MomoWiki' }
    ],
    search: {
      provider: 'local'
    },
    outline: {
      level: [2, 3],
    },
    lastUpdated: {
      text: '最新更新于',
      formatOptions: {
        dateStyle: 'full',
        timeStyle: 'medium'
      }
    }

  },

  markdown: {
    config: (md) => {
      md.use(abcjsPlugin)
      md.use(mathBlocksPlugin)
    },
    math: true
  },
}))
