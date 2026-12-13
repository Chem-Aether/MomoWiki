import container from 'markdown-it-container'

const blocks = {
  definition: 'MathDefinition',
  theorem: 'MathTheorem',
  corollary: 'MathCorollary',
  proof: 'MathProof'
}

// 复用标准 Markdown 容器解析，正文继续由原有公式、列表等规则处理。
export function mathBlocksPlugin(md) {
  for (const [name, component] of Object.entries(blocks)) {
    md.use(container, name, {
      render(tokens, index) {
        const token = tokens[index]
        if (token.nesting === -1) return `</${component}>\n`
        const title = token.info.trim().slice(name.length).trim()
        const attribute = title ? ` title="${md.utils.escapeHtml(title)}"` : ''
        return `<${component}${attribute}>\n`
      }
    })
  }
}
