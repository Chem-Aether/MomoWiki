import { defineConfig } from 'vitepress'
import { withMermaid } from 'vitepress-plugin-mermaid'
import { buildCourseSidebars } from './scripts/meun.mjs'
import { abcjsPlugin } from './scripts/markdown-abcjs.js'

// npm run docs:dev

export default withMermaid(defineConfig({
  base: '/MomoWiki/',
  metaChunk: true,

  vite: {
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
      ...buildCourseSidebars('./系统配置'),
      ...buildCourseSidebars('./计算机体系基础'),
      ...buildCourseSidebars('./数理知识'),
      ...buildCourseSidebars('./天文物理'),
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
    },
    math: true
  },
}))
